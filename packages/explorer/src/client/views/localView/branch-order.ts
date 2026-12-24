/**
 * Orders files within 2D Local Map columns and symbol rows within cards to
 * minimize wire crossings while respecting directory-band containment, bundling
 * multi-column wires by offering pin into shared lanes.
 *
 * Pure DOM-free graph ordering: runs barycenter sweeps over an immutable band
 * tree, places each bundle's lane inside the deepest directory holding an end
 * of every wire in it, and counts crossings in O(n log n) via merge sort.
 */

import { computeDirectoryBands, type DirectoryBand, type FlowNode } from "./directory-bands";

/** A reference that reads forward, from a provider's column to a consumer's column to its right. */
export interface ForwardReference {
  /** The edge's key, by which the renderer finds its lanes. */
  key: string;
  provider: string;
  consumer: string;
  /** The offering pin the wire leaves, the provider's symbol row; the wires of one pin bundle. */
  pin: string;
  /** The row on the provider's card the wire leaves, by name, as `OrderInput.rows` lists it. */
  providerRow: string;
  /** The row on the consumer's card the wire arrives at, by name. */
  consumerRow: string;
}

/** What the ordering takes: the ranked columns, each file's directory, and the forward references with their heights on the cards. */
export interface OrderInput {
  /** The files of each column, left to right, in any order. */
  columns: readonly (readonly string[])[];
  directoryOf: (id: string) => string;
  /** The rows each card shows, top to bottom as given; a wire's height on its card is its row's place in this list. */
  rows: ReadonlyMap<string, readonly string[]>;
  /** Which rows may move to where their wires lead; a row refused keeps its place. Omitted, every row stays as given. */
  movable?: (row: string) => boolean;
  edges: readonly ForwardReference[];
  /**
   * Each card's own references, as pairs of its row names, provider first. They break ties among rows whose
   * wires lead alike, drawing the two rows of a reference together; a wire to another card always outweighs them.
   */
  internal?: ReadonlyMap<string, readonly (readonly [string, string])[]>;
  /**
   * Items that keep the head of their column's list in their directory, in alphabetical order among themselves,
   * whatever the start and the sweeps ask: an opened directory's closed boxes under the directory flow trial
   * (2026-11-12), which stand as a band above its files. Omitted, no item is held.
   */
  leading?: ReadonlySet<string>;
  /** How many left-and-right sweeps to try; the best order seen is kept. Zero keeps the starting order. */
  sweeps?: number;
  /** A seed for a shuffled starting order of each column, so that the sweep starts elsewhere; omitted, the columns start as given. */
  seed?: number;
  /**
   * A starting order of each column, its files top to bottom as a previous picture stood them; it outranks the seed. A file
   * a column's start does not name follows the named ones in the column's given order, so a start taken from a picture
   * that showed fewer files still begins where that picture stood.
   */
  start?: readonly (readonly string[])[];
  /** How far down each item stood in a previous picture; it outranks the start, and what it does not name starts by its place in the column. */
  heights?: ReadonlyMap<string, number>;
}

/** The wires of one offering pin that pass one column together, sharing a slot in its lane. */
export interface Bundle {
  pin: string;
  /** The keys of the wires still in the bundle here: those whose consumer stands further right. */
  edges: string[];
}

/** A gap through which threaded wires pass, inside a directory that holds an end of every wire in it. */
export interface Lane {
  key: string;
  column: number;
  /** The directory whose box holds the lane, "" at the root: of the directories spanning the column, the deepest that holds an end of every wire here. */
  host: string;
  /** In a directory's stack of files: the file the lane follows, or null above the first. Null in a directory of directories. */
  after: string | null;
  /** In a directory of directories: the lane's row among the sibling directories' rows. Null in a stack of files. */
  row: number | null;
  /** The bundles passing here, top to bottom; each takes one slot. */
  bundles: Bundle[];
}

/** The chosen order: the bands as rows and lists, the columns top to bottom, the lanes, each threaded reference's passages, and the crossings. */
export interface BranchOrder {
  /** The bands, their rows and their file lists in the chosen order. */
  bands: DirectoryBand[];
  /** The files of each column, top to bottom. */
  columns: string[][];
  /** The rows of each card, top to bottom, in the chosen order. */
  rows: Map<string, string[]>;
  /** The lanes, keyed as `Lane.key`. */
  lanes: Map<string, Lane>;
  /** For each wire and each column it passes (`${edge}\0${column}`), its lane and its bundle's slot in it. */
  passages: Map<string, { lane: string; index: number }>;
  /** Wire crossings between adjacent columns in the chosen order, counting a bundle's shared run once. */
  crossings: number;
}

interface Segment {
  a: string;
  b: string;
  aRow: number;
  bRow: number;
  /** The row names at each end, null at a bundle's stand-in. */
  aName: string | null;
  bName: string | null;
  column: number;
}

/** A bundle's stand-in in one column it passes. */
interface Virtual {
  id: string;
  column: number;
  pin: string;
  provider: string;
  /** The wires passing this column in the bundle, with their consumers. */
  members: Array<{ key: string; consumer: string }>;
}

const LANE_FRACTION = 0.5;

/** Cached default collator matching `String.prototype.localeCompare` without per-comparison locale lookup overhead. */
const DEFAULT_COLLATOR = new Intl.Collator();
const compareStrings = (a: string, b: string): number => DEFAULT_COLLATOR.compare(a, b);

/** The directory of a lane's own band in a directory of directories; never a real directory's name. */
const LANE_BAND = "\0lane";

/**
 * Orders a ranked exploration and reserves its lanes: the band rows and the
 * files within them by a barycenter sweep that keeps the fewest crossings, and
 * a lane through every column a bundle passes. See the module note.
 */
export function orderBranches(input: OrderInput): BranchOrder {
  const columnOf = new Map<string, number>();
  input.columns.forEach((files, column) => files.forEach(id => columnOf.set(id, column)));
  const columnCount = input.columns.length;
  const given = new Map([...input.rows].map(([id, rows]) => [id, [...rows]]));
  const { virtuals, segments } = bundleWires(input.edges, columnOf, fractionsOf(given));
  const virtualById = new Map(virtuals.map(virtual => [virtual.id, virtual]));

  const flow = new Map<string, FlowNode>();
  input.columns.forEach((files, column) => files.forEach(id => flow.set(id, { id, column, directory: input.directoryOf(id) })));

  // Precompute integer node indices and exact localeCompare ranks once so hot sweep loops use O(1) typed arrays.
  const index = buildNodeIndex(input.columns, virtuals, input.leading);
  const compareId = (a: string, b: string): number => {
    const ia = index.idToInt.get(a), ib = index.idToInt.get(b);
    return ia !== undefined && ib !== undefined ? index.localeRank[ia] - index.localeRank[ib] : compareStrings(a, b);
  };

  // The starting order: each column as a previous picture stood it, or shuffled by the seed, or as the ranking gave it; each stand-in at the mean place of its wires' ends.
  const start = new Map<string, number>();
  const startColumns = input.start ? alignedStart(input.columns, input.start) : input.seed === undefined ? input.columns : shuffledColumns(input.columns, input.seed);
  startColumns.forEach(files => files.forEach((id, idx) => start.set(id, idx + 0.5)));
  if (input.heights) for (const [id, height] of input.heights) if (start.has(id)) start.set(id, height);
  for (const virtual of virtuals) {
    let sum = 0;
    sum += start.get(virtual.provider) ?? 0;
    for (const member of virtual.members) sum += start.get(member.consumer) ?? 0;
    start.set(virtual.id, sum / (virtual.members.length + 1));
  }
  const startKey = (id: string): number => start.get(id) ?? 0;
  let bands = placeVirtuals(computeDirectoryBands(flow), virtuals, input.directoryOf);
  for (let column = 0; column < columnCount; column++) bands = reorderColumn(bands, column, startKey, input.leading, compareId);
  bands = repackRows(bands, startKey, compareId);

  const sweeps = input.sweeps ?? 4;
  let best = sweepColumns(bands, segments, columnCount, sweeps, index, compareId);
  let rows = given;
  if (input.movable && hasMovableRows(given, input.movable)) {
    // The rows of each card, by where their wires lead at the settled order; then the columns once more at the new heights.
    const merged = walkColumns(best.bands, columnCount);
    const { rows: moved, changed } = orderRows(given, merged, positionsOf(merged), segments, input.movable, input.internal ?? new Map());
    if (changed) {
      const resegmented = bundleWires(input.edges, columnOf, fractionsOf(moved)).segments;
      const next = sweepColumns(best.bands, resegmented, columnCount, sweeps, index, compareId);
      if (next.crossings <= best.crossings) { best = next; rows = moved; }
    }
  }

  const lanes = new Map<string, Lane>();
  const passages = new Map<string, { lane: string; index: number }>();
  const reserve = (key: string, column: number, host: string, after: string | null, row: number | null, ids: readonly string[]): void => {
    const bundles = ids.map(id => { const virtual = virtualById.get(id)!; return { pin: virtual.pin, edges: virtual.members.map(member => member.key) }; });
    lanes.set(key, { key, column, host, after, row, bundles });
    ids.forEach((id, idx) => { for (const member of virtualById.get(id)!.members) passages.set(`${member.key}\0${column}`, { lane: key, index: idx }); });
  };
  const collect = (siblings: readonly DirectoryBand[], host: string): void => {
    for (const band of siblings) {
      if (band.directory === LANE_BAND) {
        const column = band.minColumn;
        reserve(`${column}\0${host}\0row:${band.bandRow}`, column, host, null, band.bandRow, band.nodesByColumn.get(column) ?? []);
      } else if (band.children.length) {
        collect(band.children, band.directory);
      } else {
        for (const [column, ids] of band.nodesByColumn) {
          let after: string | null = null;
          let run: string[] = [];
          const flush = (): void => {
            if (run.length) reserve(`${column}\0${band.directory}\0after:${after ?? ""}`, column, band.directory, after, null, run);
            run = [];
          };
          for (const id of ids) {
            if (virtualById.has(id)) run.push(id);
            else { flush(); after = id; }
          }
          flush();
        }
      }
    }
  };
  collect(best.bands, "");

  const strip = (siblings: readonly DirectoryBand[]): DirectoryBand[] => siblings
    .filter(band => band.directory !== LANE_BAND)
    .map(band => ({
      ...band,
      nodesByColumn: new Map([...band.nodesByColumn].map(([column, ids]) => [column, ids.filter(id => !virtualById.has(id))])),
      allNodeIds: band.allNodeIds.filter(id => !virtualById.has(id)),
      children: strip(band.children)
    }));
  const stripped = strip(best.bands);
  return { bands: stripped, columns: walkColumns(stripped, columnCount), rows, lanes, passages, crossings: best.crossings };
}

/** Compact integer table of every node and virtual stand-in for O(1) sweep lookups with exact localeCompare tie-breaking. */
interface NodeIndex {
  readonly count: number;
  readonly idToInt: Map<string, number>;
  readonly localeRank: Int32Array;
  readonly follows: Uint8Array;
}

function buildNodeIndex(columns: readonly (readonly string[])[], virtuals: readonly Virtual[], leading?: ReadonlySet<string>): NodeIndex {
  const unique = new Set<string>();
  for (const files of columns) for (const id of files) unique.add(id);
  for (const virtual of virtuals) unique.add(virtual.id);
  const sorted = [...unique].sort(compareStrings);
  const count = sorted.length;
  const idToInt = new Map<string, number>();
  const localeRank = new Int32Array(count);
  const follows = new Uint8Array(count);
  let rank = 0;
  for (let i = 0; i < count; i++) {
    const id = sorted[i];
    if (i > 0 && compareStrings(sorted[i - 1], id) !== 0) rank = i;
    idToInt.set(id, i);
    localeRank[i] = rank;
    follows[i] = leading?.has(id) ? 0 : 1;
  }
  return { count, idToInt, localeRank, follows };
}

function hasMovableRows(rows: ReadonlyMap<string, readonly string[]>, movable: (row: string) => boolean): boolean {
  for (const list of rows.values()) {
    let movableCount = 0;
    for (let i = 0; i < list.length; i++) {
      if (movable(list[i])) {
        movableCount++;
        if (movableCount > 1) return true;
      }
    }
  }
  return false;
}

/** Deep-clone a band tree (including each column's node array) so in-place sweep sorting never aliases saved best snapshots. */
function cloneBands(siblings: readonly DirectoryBand[]): DirectoryBand[] {
  return siblings.map(band => ({
    ...band,
    nodesByColumn: new Map([...band.nodesByColumn].map(([column, ids]) => [column, [...ids]])),
    children: band.children.length ? cloneBands(band.children) : []
  }));
}

/** Pre-indexed numeric segments per column pair for O(1) barycenter and crossing evaluation. */
interface ColumnSegments {
  readonly a: Int32Array;
  readonly b: Int32Array;
  readonly aRow: Float64Array;
  readonly bRow: Float64Array;
  readonly length: number;
}

function indexSegmentsByColumn(segments: readonly Segment[], columnCount: number, idToInt: ReadonlyMap<string, number>): ColumnSegments[] {
  const buckets: Segment[][] = Array.from({ length: columnCount }, () => []);
  for (const segment of segments) {
    if (segment.column >= 0 && segment.column < columnCount) buckets[segment.column].push(segment);
  }
  return buckets.map(list => {
    const len = list.length;
    const a = new Int32Array(len);
    const b = new Int32Array(len);
    const aRow = new Float64Array(len);
    const bRow = new Float64Array(len);
    for (let i = 0; i < len; i++) {
      const s = list[i];
      a[i] = idToInt.get(s.a) ?? -1;
      b[i] = idToInt.get(s.b) ?? -1;
      aRow[i] = s.aRow;
      bRow[i] = s.bRow;
    }
    return { a, b, aRow, bRow, length: len };
  });
}

/** Collect mutable references to each cloned band's column lists in exact `walkColumns` DFS bandRow order. */
function collectColumnLists(bands: readonly DirectoryBand[], columnCount: number): string[][][] {
  const lists: string[][][] = Array.from({ length: columnCount }, () => []);
  const walk = (siblings: readonly DirectoryBand[]): void => {
    const ordered = siblings.length > 1 ? [...siblings].sort((x, y) => x.bandRow - y.bandRow) : siblings;
    for (const band of ordered) {
      if (band.children.length) walk(band.children);
      for (const [column, ids] of band.nodesByColumn) lists[column]?.push(ids as string[]);
    }
  };
  walk(bands);
  return lists;
}

/** Each column in the order its start names its files, the files it does not name after them as given. */
function alignedStart(columns: readonly (readonly string[])[], start: readonly (readonly string[])[]): string[][] {
  return columns.map((files, column) => {
    const rank = new Map((start[column] ?? []).map((id, index) => [id, index]));
    const at = (id: string): number => rank.get(id) ?? files.length;
    return [...files].sort((a, b) => at(a) - at(b));
  });
}

/** Each column shuffled by a small deterministic generator (mulberry32) from the seed, the same every time for a seed. */
function shuffledColumns(columns: readonly (readonly string[])[], seed: number): string[][] {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return columns.map(files => {
    const list = [...files];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  });
}

/** Reusable scratch buffers for zero-allocation indexed bilayer crossing counting. */
interface CrossingScratch {
  l0: Float64Array;
  r0: Float64Array;
  l1: Float64Array;
  r1: Float64Array;
}

function ensureScratch(scratch: CrossingScratch, needed: number): void {
  if (scratch.l0.length >= needed) return;
  const cap = Math.max(needed, scratch.l0.length * 2, 64);
  scratch.l0 = new Float64Array(cap);
  scratch.r0 = new Float64Array(cap);
  scratch.l1 = new Float64Array(cap);
  scratch.r1 = new Float64Array(cap);
}

/** Count crossings directly from pre-indexed numeric column segments and Int32Array positions. */
function countCrossingsIndexed(byColumn: readonly ColumnSegments[], positions: Int32Array, scratch: CrossingScratch): number {
  let crossings = 0;
  for (let c = 0; c < byColumn.length; c++) {
    const segs = byColumn[c];
    if (segs.length < 2) continue;
    ensureScratch(scratch, segs.length);
    const { a, b, aRow, bRow, length } = segs;
    let n = 0;
    const l0 = scratch.l0, r0 = scratch.r0;
    for (let i = 0; i < length; i++) {
      const ia = a[i], ib = b[i];
      if (ia < 0 || ib < 0) continue;
      const pa = positions[ia], pb = positions[ib];
      if (pa < 0 || pb < 0) continue;
      l0[n] = pa + aRow[i];
      r0[n] = pb + bRow[i];
      n++;
    }
    if (n < 2) continue;
    // Bottom-up stable merge sort of (l, r) lexicographically by (l, r), then count strict inversions in r.
    let srcL = l0, srcR = r0, dstL = scratch.l1, dstR = scratch.r1;
    for (let width = 1; width < n; width *= 2) {
      for (let low = 0; low < n; low += 2 * width) {
        const mid = Math.min(low + width, n), high = Math.min(low + 2 * width, n);
        let left = low, right = mid, out = low;
        while (left < mid && right < high) {
          const dl = srcL[left] - srcL[right];
          if (dl < 0 || (dl === 0 && srcR[left] <= srcR[right])) {
            dstL[out] = srcL[left]; dstR[out] = srcR[left]; out++; left++;
          } else {
            dstL[out] = srcL[right]; dstR[out] = srcR[right]; out++; right++;
          }
        }
        while (left < mid) { dstL[out] = srcL[left]; dstR[out] = srcR[left]; out++; left++; }
        while (right < high) { dstL[out] = srcL[right]; dstR[out] = srcR[right]; out++; right++; }
      }
      const tl = srcL; srcL = dstL; dstL = tl;
      const tr = srcR; srcR = dstR; dstR = tr;
    }
    // Count strict inversions on srcR[0..n-1] using dstR as scratch.
    let vals = srcR, tmp = dstR;
    for (let width = 1; width < n; width *= 2) {
      for (let low = 0; low < n; low += 2 * width) {
        const mid = Math.min(low + width, n), high = Math.min(low + 2 * width, n);
        let left = low, right = mid, out = low;
        while (left < mid && right < high) {
          if (vals[right] < vals[left]) { crossings += mid - left; tmp[out++] = vals[right++]; }
          else tmp[out++] = vals[left++];
        }
        while (left < mid) tmp[out++] = vals[left++];
        while (right < high) tmp[out++] = vals[right++];
      }
      const tv = vals; vals = tmp; tmp = tv;
    }
  }
  return crossings;
}

/** A barycenter sweep from a starting band tree: the order with the fewest crossings seen, the start included; the leading items keep their columns' heads. */
function sweepColumns(
  start: readonly DirectoryBand[],
  segments: readonly Segment[],
  columnCount: number,
  sweeps: number,
  index: NodeIndex,
  compareId: (a: string, b: string) => number
): { bands: DirectoryBand[]; crossings: number } {
  const { count, idToInt, localeRank, follows } = index;
  const byColumn = indexSegmentsByColumn(segments, columnCount, idToInt);
  const positions = new Int32Array(count);
  const keys = new Float64Array(count);
  const sums = new Float64Array(count);
  const counts = new Int32Array(count);
  const scratch: CrossingScratch = { l0: new Float64Array(64), r0: new Float64Array(64), l1: new Float64Array(64), r1: new Float64Array(64) };

  const compareInColumn = (a: string, b: string): number => {
    const ia = idToInt.get(a)!, ib = idToInt.get(b)!;
    const fa = follows[ia], fb = follows[ib];
    return fa - fb || (fa ? keys[ia] - keys[ib] : 0) || localeRank[ia] - localeRank[ib];
  };

  let bands = cloneBands(start);
  let columnLists = collectColumnLists(bands, columnCount);
  const syncPositions = (): void => {
    positions.fill(-1);
    for (let c = 0; c < columnCount; c++) {
      let pos = 0;
      const lists = columnLists[c];
      for (let li = 0; li < lists.length; li++) {
        const ids = lists[li];
        for (let i = 0; i < ids.length; i++) {
          const idx = idToInt.get(ids[i]);
          if (idx !== undefined) positions[idx] = pos;
          pos++;
        }
      }
    }
  };
  syncPositions();
  let best = { bands: cloneBands(bands), crossings: countCrossingsIndexed(byColumn, positions, scratch) };
  if (sweeps <= 0) return best;

  const leftOrder = Array.from({ length: Math.max(0, columnCount - 1) }, (_, i) => i + 1);
  const rightOrder = Array.from({ length: Math.max(0, columnCount - 1) }, (_, i) => columnCount - 2 - i);
  const touched: number[] = [];

  for (let sweep = 0; sweep < sweeps; sweep++) {
    for (let s = 0; s < 2; s++) {
      const isLeft = s === 0;
      const order = isLeft ? leftOrder : rightOrder;
      for (let oi = 0; oi < order.length; oi++) {
        const column = order[oi];
        const lists = columnLists[column];
        if (!lists.length) continue;
        // Accumulate barycenters from only the adjacent column's segments.
        const segs = byColumn[isLeft ? column - 1 : column];
        touched.length = 0;
        if (segs && segs.length) {
          const { a, b, aRow, bRow, length } = segs;
          for (let i = 0; i < length; i++) {
            const node = isLeft ? b[i] : a[i];
            const neighbour = isLeft ? a[i] : b[i];
            if (node < 0 || neighbour < 0) continue;
            const pos = positions[neighbour];
            if (pos < 0) continue;
            if (counts[node] === 0) touched.push(node);
            sums[node] += pos + (isLeft ? aRow[i] : bRow[i]);
            counts[node]++;
          }
        }
        // Set sorting keys for all nodes in this column and sort each band's list in place.
        for (let li = 0; li < lists.length; li++) {
          const ids = lists[li];
          for (let i = 0; i < ids.length; i++) {
            const idx = idToInt.get(ids[i])!;
            keys[idx] = counts[idx] > 0 ? sums[idx] / counts[idx] : (positions[idx] >= 0 ? positions[idx] : 0);
          }
          if (ids.length > 1) ids.sort(compareInColumn);
        }
        // Clear only touched accumulators.
        for (let ti = 0; ti < touched.length; ti++) {
          const idx = touched[ti];
          sums[idx] = 0;
          counts[idx] = 0;
        }
        // Refresh positions for this column in place.
        let pos = 0;
        for (let li = 0; li < lists.length; li++) {
          const ids = lists[li];
          for (let i = 0; i < ids.length; i++) {
            positions[idToInt.get(ids[i])!] = pos++;
          }
        }
      }
      // Band rows are shared by every column, so they are settled once per pass, from where every member's wires lead.
      sums.fill(0);
      counts.fill(0);
      for (let c = 0; c < byColumn.length; c++) {
        const segs = byColumn[c];
        const { a, b, aRow, bRow, length } = segs;
        for (let i = 0; i < length; i++) {
          const ia = a[i], ib = b[i];
          if (ia < 0 || ib < 0) continue;
          const pa = positions[ia], pb = positions[ib];
          if (pb >= 0) { sums[ia] += pb + bRow[i]; counts[ia]++; }
          if (pa >= 0) { sums[ib] += pa + aRow[i]; counts[ib]++; }
        }
      }
      for (let i = 0; i < count; i++) {
        keys[i] = counts[i] > 0 ? sums[i] / counts[i] : (positions[i] >= 0 ? positions[i] : 0);
      }
      sums.fill(0);
      counts.fill(0);
      bands = repackRows(bands, id => {
        const idx = idToInt.get(id);
        return idx !== undefined ? keys[idx] : 0;
      }, compareId);
      columnLists = collectColumnLists(bands, columnCount);
      syncPositions();
      const crossings = countCrossingsIndexed(byColumn, positions, scratch);
      if (crossings < best.crossings) best = { bands: cloneBands(bands), crossings };
    }
  }
  return best;
}

/** A wire's height on a card: its row's place among the card's rows, from the top; the middle when the row is unknown. */
function fractionsOf(rows: ReadonlyMap<string, readonly string[]>): (id: string, row: string) => number {
  const byCard = new Map<string, Map<string, number>>();
  for (const [id, list] of rows) {
    if (!list.length) continue;
    const map = new Map<string, number>();
    for (let i = 0; i < list.length; i++) {
      if (!map.has(list[i])) map.set(list[i], (i + 0.5) / list.length);
    }
    byCard.set(id, map);
  }
  return (id, row) => byCard.get(id)?.get(row) ?? 0.5;
}

/**
 * Each card's rows sorted by the mean height of their wires' far ends: the
 * rows that may move take the places of one another in that order, wired
 * rows first and unwired ones after them, while a row that may not move
 * keeps its place. Rows whose wires lead alike, and the unwired rows among
 * themselves, are ordered by the file's own references: such a row moves
 * halfway from where it stands toward the rows it refers to or is built on,
 * so the two rows of a self-reference draw together, and a row with none
 * keeps its place. The cards are settled one at a time, left to right and
 * then right to left, each against its neighbours' rows as they stand, so
 * that two cards wired crosswise do not both turn over and cross again.
 */
function orderRows(
  rows: ReadonlyMap<string, readonly string[]>,
  merged: readonly (readonly string[])[],
  positions: ReadonlyMap<string, number>,
  segments: readonly Segment[],
  movable: (row: string) => boolean,
  internal: ReadonlyMap<string, readonly (readonly [string, string])[]>
): { rows: Map<string, string[]>; changed: boolean } {
  const current = new Map<string, string[]>();
  const fractions = new Map<string, Map<string, number>>();
  let changed = false;
  const rebuildFraction = (id: string, list: readonly string[]): void => {
    const map = new Map<string, number>();
    for (let i = 0; i < list.length; i++) {
      if (!map.has(list[i])) map.set(list[i], (i + 0.5) / list.length);
    }
    fractions.set(id, map);
  };
  for (const [id, list] of rows) {
    const copy = [...list];
    current.set(id, copy);
    rebuildFraction(id, copy);
  }
  const partnersOf = new Map<string, string[]>();
  for (const [id, pairs] of internal) for (const [provider, consumer] of pairs) {
    for (const [name, partner] of [[provider, consumer], [consumer, provider]]) {
      const key = `${id}\0${name}`;
      (partnersOf.get(key) ?? partnersOf.set(key, []).get(key)!).push(partner);
    }
  }
  const fraction = (id: string, name: string | null): number => {
    if (name === null) return LANE_FRACTION;
    return fractions.get(id)?.get(name) ?? 0.5;
  };
  const touching = new Map<string, Array<{ neighbour: string; name: string | null }>>();
  const touch = (id: string, name: string | null, neighbour: string, neighbourName: string | null): void => {
    if (name === null) return;
    const key = `${id}\0${name}`;
    (touching.get(key) ?? touching.set(key, []).get(key)!).push({ neighbour, name: neighbourName });
  };
  for (const segment of segments) { touch(segment.a, segment.aName, segment.b, segment.bName); touch(segment.b, segment.bName, segment.a, segment.aName); }
  const settle = (id: string): void => {
    const list = current.get(id);
    if (!list) return;
    const ownMap = fractions.get(id)!;
    const keyOf = (name: string): number | undefined => {
      const raw = touching.get(`${id}\0${name}`);
      if (!raw) return undefined;
      let sum = 0, cnt = 0;
      for (let i = 0; i < raw.length; i++) {
        const end = raw[i];
        const pos = positions.get(end.neighbour);
        if (pos === undefined) continue;
        sum += pos + fraction(end.neighbour, end.name);
        cnt++;
      }
      return cnt ? sum / cnt : undefined;
    };
    const tieOf = (name: string): number => {
      const raw = partnersOf.get(`${id}\0${name}`);
      let sum = ownMap.get(name) ?? 0.5;
      let cnt = 1;
      if (raw) {
        for (let i = 0; i < raw.length; i++) {
          const partner = raw[i];
          if (partner !== name && ownMap.has(partner)) {
            sum += ownMap.get(partner)!;
            cnt++;
          }
        }
      }
      return sum / cnt;
    };
    const wired: Array<{ name: string; index: number; key: number; tie: number }> = [];
    const unwired: Array<{ name: string; index: number; tie: number }> = [];
    for (let i = 0; i < list.length; i++) {
      const name = list[i];
      if (!movable(name)) continue;
      const k = keyOf(name);
      const tie = tieOf(name);
      if (k !== undefined) wired.push({ name, index: i, key: k, tie });
      else unwired.push({ name, index: i, tie });
    }
    wired.sort((x, y) => x.key - y.key || x.tie - y.tie || x.index - y.index);
    unwired.sort((x, y) => x.tie - y.tie || x.index - y.index);
    let wi = 0, ui = 0;
    const next = list.map((name, idx) => {
      const picked = !movable(name) ? name : (wi < wired.length ? wired[wi++].name : unwired[ui++].name);
      if (picked !== list[idx]) changed = true;
      return picked;
    });
    current.set(id, next);
    rebuildFraction(id, next);
  };
  for (const sweep of [merged, [...merged].reverse()]) for (const column of sweep) for (const id of column) settle(id);
  return { rows: current, changed };
}

/**
 * One stand-in per offering pin per column it passes: the wires of a pin run
 * together, and each leaves the bundle in the gutter before its consumer's
 * column. A bundle's shared run is one segment, so the sweep counts it once.
 */
function bundleWires(edges: readonly ForwardReference[], columnOf: ReadonlyMap<string, number>, fraction: (id: string, row: string) => number): { virtuals: Virtual[]; segments: Segment[] } {
  const byPin = new Map<string, ForwardReference[]>();
  for (const edge of edges) {
    const a = columnOf.get(edge.provider), b = columnOf.get(edge.consumer);
    if (a === undefined || b === undefined || b <= a) continue;
    (byPin.get(edge.pin) ?? byPin.set(edge.pin, []).get(edge.pin)!).push(edge);
  }
  const byKey = (x: ForwardReference, y: ForwardReference): number => compareStrings(x.key, y.key);
  const virtuals: Virtual[] = [];
  const segments: Segment[] = [];
  for (const [pin, wires] of [...byPin].sort(([x], [y]) => compareStrings(x, y))) {
    // Pre-sort once by key so per-column arriving and passing slices preserve exact key order without re-sorting.
    wires.sort(byKey);
    const provider = wires[0].provider;
    const a = columnOf.get(provider)!;
    let far = a;
    for (let i = 0; i < wires.length; i++) {
      const col = columnOf.get(wires[i].consumer)!;
      if (col > far) far = col;
    }
    let previous = provider, previousRow = fraction(provider, wires[0].providerRow), previousName: string | null = wires[0].providerRow;
    for (let column = a + 1; column <= far; column++) {
      let passingCount = 0;
      for (let i = 0; i < wires.length; i++) {
        const wire = wires[i];
        const col = columnOf.get(wire.consumer)!;
        if (col === column) {
          segments.push({ a: previous, b: wire.consumer, aRow: previousRow, bRow: fraction(wire.consumer, wire.consumerRow), aName: previousName, bName: wire.consumerRow, column: column - 1 });
        } else if (col > column) {
          passingCount++;
        }
      }
      if (!passingCount) break;
      const members: Array<{ key: string; consumer: string }> = [];
      for (let i = 0; i < wires.length; i++) {
        const wire = wires[i];
        if (columnOf.get(wire.consumer)! > column) members.push({ key: wire.key, consumer: wire.consumer });
      }
      const id = `\0${pin}\0${column}`;
      virtuals.push({ id, column, pin, provider, members });
      segments.push({ a: previous, b: id, aRow: previousRow, bRow: LANE_FRACTION, aName: previousName, bName: null, column: column - 1 });
      previous = id;
      previousRow = LANE_FRACTION;
      previousName = null;
    }
  }
  return { virtuals, segments };
}

/**
 * Puts each bundle's stand-ins into the band tree: into the deepest band
 * spanning their column that holds an end of every wire in the bundle, else
 * the root. In a band of files a stand-in joins the column's list; in a band
 * of bands, the stand-ins of one column share a lane band of their own. Among
 * siblings a named directory is preferred to the root's loose files.
 */
function placeVirtuals(bands: readonly DirectoryBand[], virtuals: readonly Virtual[], directoryOf: (id: string) => string): DirectoryBand[] {
  const holds = (directory: string, virtual: Virtual): boolean => {
    const under = (file: string): boolean => directory === "" || directoryOf(file) === directory || directoryOf(file).startsWith(`${directory}/`);
    return under(virtual.provider) || virtual.members.every(member => under(member.consumer));
  };
  const place = (siblings: readonly DirectoryBand[], pending: readonly Virtual[]): { bands: DirectoryBand[]; left: Virtual[] } => {
    const taken = new Map<DirectoryBand, Virtual[]>();
    const left: Virtual[] = [];
    for (const virtual of pending) {
      const fits = (band: DirectoryBand): boolean => virtual.column >= band.minColumn && virtual.column <= band.maxColumn && holds(band.directory, virtual);
      const holder = siblings.find(band => band.directory !== "" && fits(band)) ?? siblings.find(fits);
      if (holder) (taken.get(holder) ?? taken.set(holder, []).get(holder)!).push(virtual);
      else left.push(virtual);
    }
    const placed = siblings.map(band => {
      const mine = taken.get(band);
      if (!mine) return band;
      const allNodeIds = [...band.allNodeIds, ...mine.map(virtual => virtual.id)];
      if (band.children.length) {
        const inner = place(band.children, mine);
        return { ...band, children: [...inner.bands, ...laneBands(inner.left)], allNodeIds };
      }
      const nodesByColumn = new Map(band.nodesByColumn);
      for (const virtual of mine) nodesByColumn.set(virtual.column, [...(nodesByColumn.get(virtual.column) ?? []), virtual.id]);
      return { ...band, nodesByColumn, allNodeIds };
    });
    return { bands: placed, left };
  };
  const { bands: placed, left } = place(bands, virtuals);
  return [...placed, ...laneBands(left)];
}

/** A lane band per stand-in that sits beside a directory's subdirectories; `repackRows` joins those that stand together. */
function laneBands(virtuals: readonly Virtual[]): DirectoryBand[] {
  return virtuals.map(virtual => laneBand(virtual.column, [virtual.id]));
}

function laneBand(column: number, ids: string[]): DirectoryBand {
  return { directory: LANE_BAND, minColumn: column, maxColumn: column, bandRow: -1, nodesByColumn: new Map([[column, ids]]), allNodeIds: ids, children: [] };
}

/** The files of every column, top to bottom, as the bands' rows and lists lay them. */
export function walkColumns(bands: readonly DirectoryBand[], columnCount: number): string[][] {
  const columns: string[][] = Array.from({ length: columnCount }, () => []);
  const walk = (siblings: readonly DirectoryBand[]): void => {
    for (const band of [...siblings].sort((x, y) => x.bandRow - y.bandRow)) {
      if (band.children.length) walk(band.children);
      for (const [column, ids] of band.nodesByColumn) columns[column]?.push(...ids);
    }
  };
  walk(bands);
  return columns;
}

/**
 * The bands with one column's lists sorted by key, ties alphabetical; rows untouched. The leading items, when any are
 * given, stand before every other item of their list, alphabetical among themselves whatever their keys.
 */
function reorderColumn(
  bands: readonly DirectoryBand[],
  column: number,
  key: (id: string) => number | undefined,
  leading?: ReadonlySet<string>,
  compareId: (a: string, b: string) => number = compareStrings
): DirectoryBand[] {
  const value = (id: string): number => key(id) ?? 0;
  const follows = (id: string): number => (leading?.has(id) ? 0 : 1);
  const compare = (a: string, b: string): number =>
    follows(a) - follows(b) || (follows(a) ? value(a) - value(b) : 0) || compareId(a, b);
  return bands.map(band => {
    const ids = band.nodesByColumn.get(column);
    return {
      ...band,
      children: band.children.length ? reorderColumn(band.children, column, key, leading, compareId) : band.children,
      nodesByColumn: ids
        ? new Map([...band.nodesByColumn, [column, [...ids].sort(compare)]])
        : band.nodesByColumn
    };
  });
}

/**
 * Sorts every level of the band tree by the mean key of its members and packs
 * the siblings into rows in that order; bands whose columns do not overlap may
 * share a row. Ties keep the directories' alphabetical order. Lane stand-ins
 * are sorted one by one, and those of one column that stand together, with no
 * directory spanning that column between them, share one lane band, so that a
 * lane goes where its wires lead and no row is spent that another lane can
 * share.
 */
export function repackRows(
  bands: readonly DirectoryBand[],
  key: (id: string) => number,
  compareId: (a: string, b: string) => number = compareStrings
): DirectoryBand[] {
  const meanOf = (ids: readonly string[]): number => {
    let sum = 0;
    for (let i = 0; i < ids.length; i++) sum += key(ids[i]);
    return sum / Math.max(1, ids.length);
  };
  const byKey = (a: string, b: string): number => key(a) - key(b) || compareId(a, b);
  const expanded: Array<{ band: DirectoryBand; mean: number; first: string }> = [];
  for (let i = 0; i < bands.length; i++) {
    const band = bands[i];
    if (band.directory === LANE_BAND) {
      for (let j = 0; j < band.allNodeIds.length; j++) {
        const id = band.allNodeIds[j];
        expanded.push({ band: laneBand(band.minColumn, [id]), mean: key(id), first: id });
      }
    } else {
      const nextBand = band.children.length ? { ...band, children: repackRows(band.children, key, compareId) } : band;
      expanded.push({ band: nextBand, mean: meanOf(nextBand.allNodeIds), first: nextBand.allNodeIds[0] ?? "" });
    }
  }
  expanded.sort((x, y) => x.mean - y.mean || compareStrings(x.band.directory, y.band.directory) || compareId(x.first, y.first));

  const ordered: DirectoryBand[] = [];
  const open = new Map<number, number>();
  const mergedLanes = new Map<number, string[]>();
  for (let i = 0; i < expanded.length; i++) {
    const band = expanded[i].band;
    if (band.directory !== LANE_BAND) {
      for (let column = band.minColumn; column <= band.maxColumn; column++) open.delete(column);
      ordered.push(band);
      continue;
    }
    const column = band.minColumn;
    const at = open.get(column);
    if (at === undefined) {
      open.set(column, ordered.length);
      ordered.push(band);
    } else {
      let bucket = mergedLanes.get(at);
      if (!bucket) {
        bucket = [...ordered[at].allNodeIds];
        mergedLanes.set(at, bucket);
      }
      bucket.push(...band.allNodeIds);
    }
  }
  for (const [at, ids] of mergedLanes) {
    ids.sort(byKey);
    ordered[at] = laneBand(ordered[at].minColumn, ids);
  }
  const rows: Array<Array<[number, number]>> = [];
  return ordered.map(band => {
    let row = rows.findIndex(taken => taken.every(([min, max]) => band.minColumn > max || band.maxColumn < min));
    if (row < 0) { row = rows.length; rows.push([]); }
    rows[row].push([band.minColumn, band.maxColumn]);
    return { ...band, bandRow: row };
  });
}

function positionsOf(merged: readonly (readonly string[])[]): Map<string, number> {
  const positions = new Map<string, number>();
  for (const sequence of merged) sequence.forEach((id, index) => positions.set(id, index));
  return positions;
}

/**
 * Crossings between the wires of each adjacent column pair, by endpoint order: two wires cross where their left ends
 * and their right ends stand in strictly opposite orders. Counted as the inversions of the right ends once the wires
 * are sorted by their left ends (ties by the right end, so that wires sharing a left end never count), in n log n by a
 * merge sort, after Barth, Jünger and Mutzel, "Simple and efficient bilayer cross counting" (2002). Until 2026-12-03
 * every pair was compared, and a hub's fan of 700 wires cost 6 ms a call; the number is the same, `branch-order.test.ts`
 * holding it to that comparison.
 */
export function countCrossings(segments: readonly Segment[], positions: ReadonlyMap<string, number>): number {
  const byColumn = new Map<number, Array<[number, number]>>();
  for (const segment of segments) {
    const a = positions.get(segment.a), b = positions.get(segment.b);
    if (a === undefined || b === undefined) continue;
    (byColumn.get(segment.column) ?? byColumn.set(segment.column, []).get(segment.column)!).push([a + segment.aRow, b + segment.bRow]);
  }
  let crossings = 0;
  for (const wires of byColumn.values()) {
    wires.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    crossings += strictInversions(wires.map(wire => wire[1]));
  }
  return crossings;
}

/** The pairs i < j with values[i] > values[j], strictly, by a merge sort that sorts `values` in place. */
function strictInversions(values: number[]): number {
  if (values.length < 2) return 0;
  const scratch = new Array<number>(values.length);
  let inversions = 0;
  for (let width = 1; width < values.length; width *= 2) {
    for (let low = 0; low < values.length - width; low += 2 * width) {
      const middle = low + width, high = Math.min(low + 2 * width, values.length);
      let left = low, right = middle, out = low;
      while (left < middle && right < high) {
        // An equal pair is not an inversion: the left one goes first.
        if (values[right] < values[left]) { inversions += middle - left; scratch[out++] = values[right++]; }
        else scratch[out++] = values[left++];
      }
      while (left < middle) scratch[out++] = values[left++];
      while (right < high) scratch[out++] = values[right++];
      for (let index = low; index < high; index++) values[index] = scratch[index];
    }
  }
  return inversions;
}

/** The crossings among the wires between adjacent columns of an order, at the given rows, for a scope whose wires skip no column. */
export function crossingsOf(order: readonly (readonly string[])[], rows: ReadonlyMap<string, readonly string[]>, edges: readonly ForwardReference[]): number {
  const columnOf = new Map<string, number>();
  order.forEach((files, column) => files.forEach(id => columnOf.set(id, column)));
  const positions = positionsOf(order);
  const fraction = fractionsOf(rows);
  const segments: Segment[] = [];
  for (const edge of edges) {
    const a = columnOf.get(edge.provider), b = columnOf.get(edge.consumer);
    if (a !== undefined && b === a + 1) {
      segments.push({ a: edge.provider, b: edge.consumer, aRow: fraction(edge.provider, edge.providerRow), bRow: fraction(edge.consumer, edge.consumerRow), aName: edge.providerRow, bName: edge.consumerRow, column: a });
    }
  }
  return countCrossings(segments, positions);
}
