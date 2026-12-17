/** Deterministic resting bearings and cold starts for the Local Map. No camera or simulation state. */
import type { Placed } from "./forceGraphLayout";

/** Build selection for the resting geometry and field. */
export type SpatialLayoutVariant = "control" | "var-a" | "var-b";
type Axis = readonly [number, number, number];

/** The resting eye is 35 degrees off +Z. Sharing this constant keeps placement independent of Three.js. */
export const SPATIAL_REST_AZIMUTH = (35 * Math.PI) / 180;
const sin = Math.sin(SPATIAL_REST_AZIMUTH), cos = Math.cos(SPATIAL_REST_AZIMUTH);
/** World vertical, unchanged while the eye turns. */
export const SPATIAL_FRAME_UP: Axis = [0, 1, 0];
/** Horizontal direction toward the resting eye. */
export const SPATIAL_FRAME_FORWARD: Axis = [sin, 0, cos];
/** Horizontal right vector U × F. */
export const SPATIAL_FRAME_RIGHT: Axis = [cos, 0, -sin];
/** Unit ordering axis with a rightward component and an upward component. */
export const VARIANT_A_HINGE_AXIS: Axis = [.6 * cos, .8, -.6 * sin];

/** Resolve a world offset into right, up and forward components. */
export function projectOnSpatialFrame(p: Placed): Placed {
  return { x: cos * p.x - sin * p.z, y: p.y, z: sin * p.x + cos * p.z };
}

/** Expand right, up and forward components into world coordinates. */
export function fromSpatialFrame(x: number, y: number, z: number): Placed {
  return { x: cos * x + sin * z, y, z: cos * z - sin * x };
}

/** Parallel transport of a hand's transverse axis through the next containment spoke. */
export function transverseOf(hub: Placed, parent: Placed, inherited: Axis = SPATIAL_FRAME_RIGHT): Axis {
  const x = hub.x - parent.x, y = hub.y - parent.y, z = hub.z - parent.z;
  const length2 = x*x + y*y + z*z;
  if (length2 < 1e-18) return inherited;
  for (const [a, b, c] of [inherited, SPATIAL_FRAME_UP, SPATIAL_FRAME_FORWARD]) {
    const t = (a*x + b*y + c*z) / length2;
    const u = a - t*x, v = b - t*y, w = c - t*z;
    const length = Math.hypot(u, v, w);
    if (length > 1e-8) return [u / length, v / length, w / length];
  }
  return inherited;
}

type Branch = { id: string; radius: number };
type RootPlaces = { rests?: Map<string, number>; places: Map<string, Placed>; extent: number };
const byId = (a: Branch, b: Branch): number => a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

/** Distribute packed diameters over the visible upper arc. Reserve actual chord clearance as well as arc length. */
export function variantAStructureRootPlaces(children: readonly Branch[], hubRadius: number, gap: number): RootPlaces {
  const ordered = [...children].sort(byId);
  const total = ordered.reduce((s, b) => s + 2 * b.radius + gap, 0);
  const places = new Map<string, Placed>();
  // The arc keeps the birth pose collision-free. Only a branch's own extent
  // determines its spring length once the field begins to move.
  const rests = new Map(ordered.map(b => [b.id, hubRadius + gap + b.radius]));
  let reach = total / Math.PI, extent = hubRadius, cursor = 0;
  const angles = ordered.map(({ radius }, i) => {
    const width = total ? Math.PI * (2 * radius + gap) / total : Math.PI / ordered.length;
    const angle = cursor + width / 2;
    cursor += width;
    reach = Math.max(reach, hubRadius + gap + radius);
    if (i && total) {
      const distance = ordered[i - 1].radius + radius + gap;
      if (distance) reach = Math.max(reach, distance / (2 * Math.sin(Math.PI * distance / (2 * total))));
    }
    return angle;
  });
  ordered.forEach(({ id, radius }, i) => {
    places.set(id, fromSpatialFrame(-reach * Math.cos(angles[i]), reach * Math.sin(angles[i]), 0));
    extent = Math.max(extent, reach + radius);
  });
  return { places, extent, rests };
}

/**
 * structureSpokes supplies the enclosing radius of each entire descendant hand, bottom up.
 * Put the widest separated branches on opposite bearings and the next nearest the eye.
 */
export function variantBStructureRootPlaces(children: readonly Branch[], hubRadius: number, gap: number): RootPlaces {
  const ordered = [...children].sort((a,b) => b.radius - a.radius || byId(a,b));
  const places = new Map<string, Placed>();
  const slots = [Math.PI, 0, Math.PI / 2, -Math.PI / 2];
  // Subdivide each quadrant evenly, leaving the three primary bearings exact.
  const extra = Math.max(0, ordered.length - 4);
  let extent = hubRadius;
  for (let q = 0; q < 4; q++) {
    const n = Math.floor((extra + 3 - q) / 4);
    for (let i = 1; i <= n; i++) slots.push((q + i / (n + 1)) * Math.PI / 2);
  }
  const branches = ordered.slice(0, 3).concat(ordered.slice(3).sort(byId));
  // Expand only the current spoke to clear previously seated branches.
  branches.forEach(({ id, radius }, i) => {
    const direction = fromSpatialFrame(Math.cos(slots[i]), .25, Math.sin(slots[i]));
    const length = Math.hypot(1, .25);
    const x = direction.x / length, y = direction.y / length, z = direction.z / length;
    let r = hubRadius + radius + gap;
    const blocked: [number,number][] = [];
    for (let j = 0; j < i; j++) {
      const p = places.get(branches[j].id)!;
      const along = x*p.x + y*p.y + z*p.z;
      const room = (radius + branches[j].radius + gap)**2 + along**2 - p.x**2 - p.y**2 - p.z**2;
      if (room > 0) blocked.push([along - Math.sqrt(room), along + Math.sqrt(room)]);
    }
    for (const [from, to] of blocked.sort((a,b) => a[0] - b[0])) if (r > from && r < to) r = to;
    places.set(id, { x: x*r, y: y*r, z: z*r });
    extent = Math.max(extent, r + radius);
  });
  return { places, extent };
}

/** A pulling link resolved to canonical endpoint IDs and a positive spring rest length. */
export interface LandmarkEdge {
  source: string;
  target: string;
  rest: number;
  count: number;
  forward?: number;
  backward?: number;
  kind?: string;
}

/** Positive when the source uses the target. A citation carries distance but no runtime direction. */
export function referenceBalance(edge: Pick<LandmarkEdge, "kind" | "forward" | "backward" | "count">): number {
  if (edge.kind === "related-doc" || edge.kind === "cited-by") return 0;
  return edge.forward === undefined && edge.backward === undefined ? edge.count
    : Math.max(0, edge.forward ?? 0) - Math.max(0, edge.backward ?? 0);
}

interface Vertex {
  id: string;
  degree: number;
  balance: number;
  arcs: { to: Vertex; cost: number }[];
}

/** Heap Dijkstra. Stale entries are cheaper than maintaining a second index for decrease-key. */
function sweep(start: Vertex): Map<Vertex, number> {
  const distances = new Map([[start, 0]]);
  const heap = [{ v: start, d: 0 }];
  while (heap.length) {
    const { v, d } = heap[0], tail = heap.pop()!;
    if (heap.length) {
      let i = 0;
      while (2*i + 1 < heap.length) {
        let j = 2*i + 1;
        if (j + 1 < heap.length && heap[j + 1].d < heap[j].d) j++;
        if (heap[j].d >= tail.d) break;
        heap[i] = heap[j];
        i = j;
      }
      heap[i] = tail;
    }
    if (d !== distances.get(v)) continue;
    for (const { to, cost } of v.arcs) {
      const next = d + cost;
      if (next >= (distances.get(to) ?? Infinity)) continue;
      distances.set(to, next);
      let i = heap.length;
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (heap[parent].d <= next) break;
        heap[i] = heap[parent];
        i = parent;
      }
      heap[i] = { v: to, d: next };
    }
  }
  return distances;
}

function median(values: number[]): number {
  values.sort((a,b) => a-b);
  const mid = values.length >> 1;
  return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
}

interface LandmarkComponent {
  a: string;
  b: string;
  c?: string;
  places: Map<string, Placed>;
}

/** Each component is centred locally. The caller owns inter-component translations and all isolates. */
export function computeFlowLandmarkSeeds(edges: readonly LandmarkEdge[], verticalOf?: (id: string) => number): LandmarkComponent[] {
  const vertices = new Map<string, Vertex>();
  function vertex(id: string): Vertex {
    const existing = vertices.get(id);
    if (existing) return existing;
    const v: Vertex = { id, degree: 0, balance: 0, arcs: [] };
    vertices.set(id, v);
    return v;
  }
  for (const edge of edges) {
    if (edge.source === edge.target) continue;
    if (!(Number.isFinite(edge.rest) && edge.rest > 0)) throw new Error("Landmark costs must be finite and positive.");
    const s = vertex(edge.source), t = vertex(edge.target);
    s.arcs.push({ to: t, cost: edge.rest });
    t.arcs.push({ to: s, cost: edge.rest });
    s.degree += edge.count;
    t.degree += edge.count;
    s.balance += referenceBalance(edge);
    t.balance -= referenceBalance(edge);
  }
  const seen = new Set<Vertex>(), result: LandmarkComponent[] = [];
  for (const id of [...vertices.keys()].sort()) {
    const first = vertices.get(id)!;
    if (seen.has(first)) continue;
    const members = [first];
    seen.add(first);
    for (const v of members) for (const { to } of v.arcs) {
      if (!seen.has(to)) { members.push(to); seen.add(to); }
    }
    members.sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    const best = (value: (v: Vertex) => number): Vertex => members.reduce((a,b) => value(a) >= value(b) ? a : b);
    const initial = sweep(best(v => v.degree));
    let a = best(v => initial.get(v)!);
    let da = sweep(a);
    let b = best(v => da.get(v)!);
    let db = sweep(b);
    if (b.balance < a.balance || (a.balance === b.balance && b.id < a.id)) {
      [a,b] = [b,a];
      [da,db] = [db,da];
    }
    const excess = (v: Vertex): number => da.get(v)! + db.get(v)! - da.get(b)!;
    const c = best(excess);
    const dc = excess(c) > 1e-6 ? sweep(c) : undefined;
    const mid = dc ? median([...dc.values()]) : 0;
    const rest = median(members.flatMap(v => v.arcs.map(e => e.cost)));
    const places = new Map<string, Placed>();
    const coincident = new Map<string, Placed[]>();
    for (const v of members) {
      const p = fromSpatialFrame((da.get(v)! - db.get(v)!) / 2,
        members.length === 2 ? 0 : rest * (verticalOf?.(v.id) ?? 0), dc ? mid - dc.get(v)! : 0);
      places.set(v.id, p);
      const key = [p.x,p.y,p.z].join(",");
      const group = coincident.get(key) ?? [];
      group.push(p);
      coincident.set(key, group);
    }
    for (const group of coincident.values()) if (group.length > 1) {
      group.forEach((p,i) => {
        const angle = 2 * Math.PI * i / group.length;
        const offset = fromSpatialFrame(0, .001 * rest * Math.cos(angle), .001 * rest * Math.sin(angle));
        p.x += offset.x; p.y += offset.y; p.z += offset.z;
      });
    }
    const lengths: number[] = [];
    const mean = { x: 0, y: 0, z: 0 };
    for (const v of members) {
      const p = places.get(v.id)!;
      mean.x += p.x / members.length;
      mean.y += p.y / members.length;
      mean.z += p.z / members.length;
      for (const { to } of v.arcs) if (v.id < to.id) {
        const q = places.get(to.id)!;
        lengths.push(Math.hypot(p.x-q.x, p.y-q.y, p.z-q.z));
      }
    }
    const scale = rest / median(lengths);
    for (const p of places.values()) {
      p.x = scale * (p.x - mean.x);
      p.y = scale * (p.y - mean.y);
      p.z = scale * (p.z - mean.z);
    }
    result.push({ a: a.id, b: b.id, c: dc ? c.id : undefined, places });
  }
  return result;
}
