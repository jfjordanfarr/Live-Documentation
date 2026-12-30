/**
 * @file nest.ts
 * @description Packs a system's files folder within folder, once and for good: each folder's own files and folders stand in
 * a ball of their own, those that use one another beside each other, and a folder is one body to the folder that holds it.
 * Nothing depends on what is looked at, so that whatever is opened stands where it stood (a trial, 2026-12-30).
 */
/** A file to pack: how large its ball is. */
export interface Leaf { path: string; radius: number }

/** One thing in a folder, where it stands in that folder and how large it is there. */
export interface Unit { x: number; y: number; z: number; radius: number; file?: string; folder?: Folder }

/** A folder as a body: what stands in it, about its middle. A chain of folders that hold nothing else is one folder. */
export interface Folder { path: string; name: string; radius: number; files: number; units: Unit[]; ties: Tie[] }

/** How often what one body in a folder holds uses, or is used by, what another holds: `up` when the first mostly uses the second. */
export interface Tie { a: number; b: number; count: number; up: number }

/** Room between two bodies, and between them and the skin round them; and how much of it more for larger ones. */
const GAP = 0.5, MARGIN = 0.9, WIDER = 0.03;
/** How much wider the gap is between bodies that nothing in the folder ties together: a folder that is really two things looks like two. */
const APART = 6;
/** What the packing takes into account, for measuring one thing at a time. */
export const PLAN = { ties: true, rim: true, parts: true, lobes: true };

type Uses = ReadonlyMap<string, ReadonlyMap<string, number>>;
/**
 * The folder that holds these files. `uses` gives how often one file uses another; `cloudOf` which of the clouds a file belongs
 * to that the references alone make of the whole system (`inspect --communities`). A folder that lies over several of them is
 * not one thing: what belongs together in it stands together, a little apart from the rest, and its skin shows as many lobes.
 */
export function packFolder(files: readonly Leaf[], uses: Uses, cloudOf: ReadonlyMap<string, number> = new Map(), base = ""): Folder {
  const parts = files.map(file => file.path.slice(base ? base.length + 1 : 0).split("/"));
  let shared = 0;
  while (files.length > 1 && parts.every(part => part.length > shared + 1 && part[shared] === parts[0][shared])) shared++;
  const chain = parts[0].slice(0, shared), path = [base, ...chain].filter(Boolean).join("/"), groups = new Map<string, Leaf[]>(), units: Unit[] = [];
  files.forEach((file, i) => {
    const rest = parts[i].slice(shared);
    if (rest.length === 1) units.push({ x: 0, y: 0, z: 0, radius: file.radius, file: file.path });
    else (groups.get(rest[0]) ?? groups.set(rest[0], []).get(rest[0])!).push(file);
  });
  for (const [name, group] of [...groups].sort(([a], [b]) => a < b ? -1 : 1)) {
    if (group.length === 1) units.push({ x: 0, y: 0, z: 0, radius: group[0].radius, file: group[0].path });
    else { const folder = packFolder(group, uses, cloudOf, [path, name].filter(Boolean).join("/")); units.push({ x: 0, y: 0, z: 0, radius: folder.radius, folder }); }
  }
  return assemble(path, [...(base ? [base.split("/").pop()!] : []), ...chain].join("/"), units, uses, cloudOf);
}
/** Files that belong together by use alone, as one body with no folder in it: `partOf` gives the smaller clouds in it, which stand as its lobes. */
export function packTogether(files: readonly Leaf[], uses: Uses, partOf: ReadonlyMap<string, number>): Folder {
  const body = assemble("", "", files.map(file => ({ x: 0, y: 0, z: 0, radius: file.radius, file: file.path })), uses, partOf); turnFolders(body, uses, []); return body;
}
function assemble(path: string, name: string, units: Unit[], uses: Uses, cloudOf: ReadonlyMap<string, number>): Folder {
  const lobes = PLAN.lobes ? lobesOf(units, uses, cloudOf) : null;
  if (!lobes) return stand(path, name, units, uses);
  const whole = stand(path, name, lobes.map((list): Unit => { if (list.length === 1) return list[0]; const folder = stand(largestOf(list), "", list, uses); return { x: 0, y: 0, z: 0, radius: folder.radius, folder }; }), uses);
  return closeUp(whole, lobes, uses);
}
/** Brings the lobes of a folder together until the bodies in them nearly touch, and lets them go: what was in them is in the folder itself. */
function closeUp(whole: Folder, lobes: readonly Unit[][], uses: Uses): Folder {
  const sets = whole.units.map((unit, i) => lobes[i].length === 1 ? [unit] : unit.folder!.units.map(inner => ({ ...inner, x: inner.x + unit.x, y: inner.y + unit.y, z: inner.z + unit.z }))), order = sets.map((_, i) => i).sort((a, b) => whole.units[b].radius - whole.units[a].radius);
  const free = (i: number, dx: number, dy: number, dz: number): boolean => sets.every((other, j) => i === j || other.every(b => sets[i].every(a => { const least = a.radius + b.radius + GAP + WIDER * APART * Math.min(a.radius, b.radius); return (a.x + dx - b.x) ** 2 + (a.y + dy - b.y) ** 2 + (a.z + dz - b.z) ** 2 >= least * least; })));
  // The heaviest stays; each of the others comes toward the middle of what stands, as far as there is room.
  for (let round = 0; round < 3; round++) for (const i of order) {
    const others = sets.flatMap((set, j) => j === i ? [] : set), mass = others.reduce((sum, u) => sum + u.radius ** 3, 0) || 1, to = [0, 1, 2].map(k => others.reduce((sum, u) => sum + [u.x, u.y, u.z][k] * u.radius ** 3, 0) / mass), own = sets[i].reduce((sum, u) => sum + u.radius ** 3, 0), at = [0, 1, 2].map(k => sets[i].reduce((sum, u) => sum + [u.x, u.y, u.z][k] * u.radius ** 3, 0) / own);
    for (let part = 0.5; part > 0.01; part /= 2) for (let n = 0; n < 2; n++) { const d = [0, 1, 2].map(k => (to[k] - at[k]) * part); if (!free(i, d[0], d[1], d[2])) break; for (const u of sets[i]) { u.x += d[0]; u.y += d[1]; u.z += d[2]; } for (let k = 0; k < 3; k++) at[k] += d[k]; }
  }
  const units = sets.flat(); center(units);
  return { ...whole, units, ties: tiesOf(units, uses).ties, radius: Math.max(...units.map(unit => Math.hypot(unit.x, unit.y, unit.z) + unit.radius)) * (1 + WIDER) + MARGIN };
}
/** Puts the middle of the ball that holds them all at nought. */
function center(units: readonly Unit[]): void {
  for (let round = 0; round < 60; round++) {
    let most: Unit = units[0], reach = -1;
    for (const unit of units) { const r = Math.hypot(unit.x, unit.y, unit.z) + unit.radius; if (r > reach) { reach = r; most = unit; } }
    const far = Math.hypot(most.x, most.y, most.z) || 1, by = 0.03 * reach * (1 - round / 60) / far, [x, y, z] = [most.x * by, most.y * by, most.z * by];
    for (const unit of units) { unit.x -= x; unit.y -= y; unit.z -= z; }
  }
}
/** A lobe goes by the name of the largest thing in it, since that is the last to change. */
const largestOf = (units: readonly Unit[]): string => { const { file, folder } = units.reduce((a, b) => b.radius > a.radius ? b : a); return file ?? folder!.path; };
const filesIn = (unit: Unit): string[] => unit.file ? [unit.file] : unit.folder!.units.flatMap(filesIn);
/** Packs these bodies into one. */
function stand(path: string, name: string, units: Unit[], uses: Uses): Folder {
  const { ties, beyond } = tiesOf(units, uses); settle(units, ties, beyond);
  const held = Math.max(...units.map(unit => Math.hypot(unit.x, unit.y, unit.z) + unit.radius));
  return { path, name, radius: held * (1 + WIDER) + MARGIN, files: units.reduce((sum, unit) => sum + (unit.folder?.files ?? 1), 0), units, ties };
}
/** The same uses, by what is used. */
const ROUND = new WeakMap<Uses, Map<string, Map<string, number>>>();
function turnedRound(uses: Uses): Map<string, Map<string, number>> {
  const known = ROUND.get(uses); if (known) return known;
  const usedBy = new Map<string, Map<string, number>>(); for (const [from, others] of uses) for (const [to, count] of others) (usedBy.get(to) ?? usedBy.set(to, new Map()).get(to)!).set(from, count);
  ROUND.set(uses, usedBy); return usedBy;
}
/** How strongly each two of these bodies are tied, by the uses between all that they hold, and what share of its ties leads each beyond them all. */
function tiesOf(units: readonly Unit[], uses: Uses): { ties: Tie[]; beyond: number[] } {
  const ownerOf = new Map<string, number>(); units.forEach((unit, i) => { for (const file of filesIn(unit)) ownerOf.set(file, i); });
  const ties = new Map<string, { count: number; up: number }>(), all = units.map(() => 0), beyond = units.map(() => 0);
  const usedBy = turnedRound(uses);
  for (const [file, a] of ownerOf) for (const [from, count] of usedBy.get(file) ?? []) { all[a] += count; if (!ownerOf.has(from)) beyond[a] += count; }
  for (const [from, a] of ownerOf) for (const [to, count] of uses.get(from) ?? []) {
    const b = ownerOf.get(to); all[a] += count; if (b === undefined) { beyond[a] += count; continue; }
    if (a !== b) { const key = a < b ? `${a} ${b}` : `${b} ${a}`, tie = ties.get(key) ?? { count: 0, up: 0 }; tie.count += count; tie.up += a < b ? count : -count; ties.set(key, tie); }
  }
  return { ties: [...ties].map(([key, { count, up }]) => { const [a, b] = key.split(" ").map(Number); return { a, b, count, up }; }), beyond: units.map((_, i) => PLAN.rim && all[i] ? beyond[i] / all[i] : 0) };
}
/** What of a folder belongs together, where its bodies lie over several clouds with at least two of them in each; null where it is one thing. */
function lobesOf(units: readonly Unit[], uses: Uses, cloudOf: ReadonlyMap<string, number>): Unit[][] | null {
  const cloudIn = (unit: Unit): number => { const counts = new Map<number, number>(); for (const file of filesIn(unit)) { const cloud = cloudOf.get(file); if (cloud !== undefined) counts.set(cloud, (counts.get(cloud) ?? 0) + 1); } return [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? -1; };
  const clouds = units.map(cloudIn), sizes = new Map<number, number>(); for (const cloud of clouds) sizes.set(cloud, (sizes.get(cloud) ?? 0) + 1);
  const large = [...sizes].filter(([cloud, size]) => cloud >= 0 && size >= 2).map(([cloud]) => cloud).sort((a, b) => a - b); if (large.length < 2) return null;
  // One that is alone of its cloud here goes with those it is most tied to; one that nothing here is tied to stays by itself.
  const drawn = units.map(() => new Map<number, number>()); for (const { a, b, count } of tiesOf(units, uses).ties) { drawn[a].set(clouds[b], (drawn[a].get(clouds[b]) ?? 0) + count); drawn[b].set(clouds[a], (drawn[b].get(clouds[a]) ?? 0) + count); }
  const lobes = new Map<number, Unit[]>(large.map(cloud => [cloud, []])), alone: Unit[][] = [];
  units.forEach((unit, i) => { const to = lobes.has(clouds[i]) ? clouds[i] : [...drawn[i]].filter(([cloud]) => lobes.has(cloud)).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0]; if (to === undefined) alone.push([unit]); else lobes.get(to)!.push(unit); });
  return [...lobes.values(), ...alone];
}
/** Stands the bodies apart, those tied together beside each other, all as near the middle as they get. */
function settle(units: Unit[], given: readonly Tie[], outward: readonly number[]): void {
  const ties = PLAN.ties ? given.map(({ a, b, count }) => ({ a, b, pull: Math.log2(1 + count) })) : [], part = partsOf(units.length, given);
  if (units.length === 1) return;
  scatter(units);
  const tied = new Float64Array(units.length);
  for (const { a, b, pull } of ties) { tied[a] += pull; tied[b] += pull; }
  const mass = units.map(unit => unit.radius ** 3), order = units.map((_, i) => i), low = new Float64Array(units.length), reach = new Float64Array(units.length);
  // Pushes apart what stands too close, and says whether anything did. Along one line only the near ones are compared.
  const apart = (share: number, size = 1): boolean => {
    let any = false; units.forEach((unit, i) => { reach[i] = unit.radius * size + (GAP + WIDER * APART * unit.radius) / 2; low[i] = unit.x - reach[i]; });
    for (let n = 1; n < order.length; n++) { const own = order[n]; let at = n - 1; while (at >= 0 && low[order[at]] > low[own]) { order[at + 1] = order[at]; at--; } order[at + 1] = own; }
    for (let n = 0; n < order.length; n++) for (let m = n + 1; m < order.length; m++) {
      const i = order[n], j = order[m], both = reach[i] + reach[j]; if (low[j] > low[i] + 2 * reach[i]) break;
      const a = units[i], b = units[j], dy = b.y - a.y, dz = b.z - a.z; if (dy > both || dy < -both || dz > both || dz < -both) continue;
      const dx = b.x - a.x, least = (a.radius + b.radius) * size + GAP + WIDER * Math.min(a.radius, b.radius) * (PLAN.parts && part[i] !== part[j] && part[i] >= 0 && part[j] >= 0 ? APART : 1), far = Math.hypot(dx, dy, dz) || 1e-6;
      if (far >= least) continue; if (least - far > 0.001 * least) any = true;
      const push = share * (least - far) / far, ofA = mass[j] / (mass[i] + mass[j]);
      a.x -= dx * push * ofA; a.y -= dy * push * ofA; a.z -= dz * push * ofA;
      b.x += dx * push * (1 - ofA); b.y += dy * push * (1 - ofA); b.z += dz * push * (1 - ofA);
    }
    return any;
  };
  // Small at first, the bodies can pass one another on the way to what they are tied to; then they grow to their own size.
  for (let round = 0; round < 160; round++) {
    const size = 0.12 + 0.88 * (round / 160) ** 1.5, dx = new Float64Array(units.length), dy = new Float64Array(units.length), dz = new Float64Array(units.length);
    for (const { a: i, b: j, pull } of ties) { const a = units[i], b = units[j], x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, far = Math.hypot(x, y, z) || 1e-6, slack = Math.max(0, far - (a.radius + b.radius) * size - GAP) / far; const k = 0.5 * slack, forA = k * pull / tied[i], forB = k * pull / tied[j]; dx[i] += x * forA; dy[i] += y * forA; dz[i] += z * forA; dx[j] -= x * forB; dy[j] -= y * forB; dz[j] -= z * forB; }
    units.forEach((unit, i) => { const inward = 1 - 0.02 * (1 - 0.9 * outward[i]); unit.x = (unit.x + dx[i]) * inward; unit.y = (unit.y + dy[i]) * inward; unit.z = (unit.z + dz[i]) * inward; }); apart(0.7, size);
  }
  for (let round = 0; round < 40; round++) {
    const heat = 1 - round / 40;
    for (const { a: i, b: j, pull } of ties) {
      const a = units[i], b = units[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, far = Math.hypot(dx, dy, dz) || 1e-6, slack = far - a.radius - b.radius - GAP;
      if (slack <= 0) continue;
      const step = 0.22 * heat * slack / far, ofA = mass[j] / (mass[i] + mass[j]);
      const forA = step * ofA * pull / tied[i], forB = step * (1 - ofA) * pull / tied[j];
      a.x += dx * forA; a.y += dy * forA; a.z += dz * forA; b.x -= dx * forB; b.y -= dy * forB; b.z -= dz * forB;
    }
    // What is tied to things outside the folder stands toward its rim, what is tied within it toward its middle.
    units.forEach((unit, i) => { const inward = 1 - 0.025 * heat * (1 - 0.9 * outward[i]); unit.x *= inward; unit.y *= inward; unit.z *= inward; });
    apart(0.6);
  }
  for (let round = 0; round < 80 && apart(1); round++);
  center(units);
}

/** Stands each body somewhere in the ball they will fill, by its name alone, so that nobody's place hangs on who else is there. */
function scatter(units: readonly Unit[]): void {
  const reach = Math.cbrt(units.reduce((sum, unit) => sum + unit.radius ** 3, 0)) * 1.2;
  for (const unit of units) { let hash = 2166136261; for (const letter of unit.file ?? unit.folder!.path) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619); const next = (): number => { hash = Math.imul(hash ^ hash >>> 15, 0x2c1b3c6d); hash ^= hash >>> 13; return (hash >>> 0) / 4294967296; }, y = 2 * next() - 1, a = 2 * Math.PI * next(), r = Math.cbrt(next()) * reach, w = Math.sqrt(1 - y * y); unit.x = Math.cos(a) * w * r; unit.y = y * r; unit.z = Math.sin(a) * w * r; }
}
/** Which connected part of a folder each body belongs to; -1 for a body that nothing here is tied to. */
function partsOf(count: number, ties: readonly Tie[]): number[] {
  const parent = Array.from({ length: count }, (_, i) => i), root = (i: number): number => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; }, alone = parent.map(() => true);
  for (const { a, b } of ties) { parent[root(a)] = root(b); alone[a] = alone[b] = false; }
  return parent.map((_, i) => alone[i] ? -1 : root(i));
}

type Point = [number, number, number];
/** A file that has a way out of its system, and where that way leads as seen from the system's middle. */
export interface Door { file: string; toward: Point }
/** How much each reason to turn counts: a tie to something outside the folder, one user above what it uses, a way out. */
const OUTSIDE = 1, ABOVE = 0.35, DOOR = 4, SWEEPS = 6;

/**
 * Turns every folder, as one body about its middle, until what it holds faces what that is tied to elsewhere, what uses
 * something stands above it, and what has a way out faces it. Nothing in a folder moves against anything else in it.
 */
export function turnFolders(root: Folder, uses: ReadonlyMap<string, ReadonlyMap<string, number>>, doors: readonly Door[]): void {
  interface Leaf { at: Point; chain: Body[] } interface Body { folder: Folder; at: Point; within: Body[]; inner: { at: Point }[]; leaves: Leaf[]; ties: { leaf: Leaf; other: Leaf; count: number }[]; doors: { leaf: Leaf; toward: Point }[] }
  const leaves = new Map<string, Leaf>(), bodies: Body[] = [];
  const lay = (folder: Folder, at: Point, chain: Body[]): void => {
    const body: Body = { folder, at, within: chain, inner: [], leaves: [], ties: [], doors: [] }, now = [...chain, body]; bodies.push(body);
    for (const unit of folder.units) { const there: Point = [at[0] + unit.x, at[1] + unit.y, at[2] + unit.z]; body.inner.push({ at: there }); if (unit.folder) lay(unit.folder, there, now); else { const leaf = { at: there, chain: now }; leaves.set(unit.file!, leaf); for (const each of now) each.leaves.push(leaf); } }
  };
  lay(root, [0, 0, 0], []);
  for (const [from, others] of uses) for (const [to, count] of others) {
    const a = leaves.get(from), b = leaves.get(to); if (!a || !b) continue;
    for (const body of a.chain) if (!b.chain.includes(body)) body.ties.push({ leaf: a, other: b, count });
    for (const body of b.chain) if (!a.chain.includes(body)) body.ties.push({ leaf: b, other: a, count });
  }
  for (const { file, toward } of doors) { const leaf = leaves.get(file); if (leaf) for (const body of leaf.chain) body.doors.push({ leaf, toward }); }
  // The places in a body are shared with the bodies in it, so that turning one carries all it holds.
  const points = new Map<Body, Point[]>(); for (const body of bodies) { const held: Point[] = body.leaves.map(leaf => leaf.at); for (const other of bodies) if (other.within.includes(body)) held.push(other.at); points.set(body, held); }
  for (let sweep = 0; sweep < SWEEPS; sweep++) for (const body of bodies) {
    const m = new Float64Array(9), add = (from: Point, to: Point, weight: number): void => { const a = Math.hypot(...from), b = Math.hypot(...to); if (a < 1e-6 || b < 1e-6) return; const k = weight / (a * b); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) m[3 * r + c] += k * to[r] * from[c]; };
    const off = (p: Point): Point => [p[0] - body.at[0], p[1] - body.at[1], p[2] - body.at[2]], outer = body.folder.radius;
    // A place near the rim turns the folder more than one near its middle.
    for (const { leaf, other, count } of body.ties) { const arm = off(leaf.at); add(arm, off(other.at), OUTSIDE * Math.log2(1 + count) * Math.hypot(...arm) / outer); }
    for (const { leaf, toward } of body.doors) { const arm = off(leaf.at); add(arm, toward, DOOR * Math.hypot(...arm) / outer); }
    const units = body.folder.units; for (const { a, b, count, up } of body.folder.ties) { const from: Point = [units[a].x - units[b].x, units[a].y - units[b].y, units[a].z - units[b].z]; add(from, [0, Math.sign(up), 0], ABOVE * Math.log2(1 + count) * Math.abs(up) / count); }
    const turn = bestTurn(m); if (!turn) continue;
    for (const p of points.get(body)!) { const [x, y, z] = off(p); p[0] = body.at[0] + turn[0] * x + turn[1] * y + turn[2] * z; p[1] = body.at[1] + turn[3] * x + turn[4] * y + turn[5] * z; p[2] = body.at[2] + turn[6] * x + turn[7] * y + turn[8] * z; }
    for (const each of bodies) if (each === body || each.within.includes(body)) for (const unit of each.folder.units) { const { x, y, z } = unit; unit.x = turn[0] * x + turn[1] * y + turn[2] * z; unit.y = turn[3] * x + turn[4] * y + turn[5] * z; unit.z = turn[6] * x + turn[7] * y + turn[8] * z; }
  }
}

/** The turn that brings a set of directions nearest to where each should point (Davenport's answer to Wahba's question). */
function bestTurn(m: Float64Array): Float64Array | null {
  const size = Math.hypot(...m); if (size < 1e-9) return null;
  const [a, b, c, d, e, f, g, h, i] = m.map(v => v / size), k = [[a - e - i, d + b, g + c, h - f], [d + b, e - a - i, h + f, c - g], [g + c, h + f, i - a - e, d - b], [h - f, c - g, d - b, a + e + i]];
  let q = [0.01, 0.02, 0.03, 1]; for (let n = 0; n < 160; n++) { const next = k.map((row, r) => row[0] * q[0] + row[1] * q[1] + row[2] * q[2] + row[3] * q[3] + 3 * q[r]), l = Math.hypot(...next); q = next.map(v => v / l); }
  const [x, y, z, w] = q;
  return Float64Array.from([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]);
}
