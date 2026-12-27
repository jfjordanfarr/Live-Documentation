/** Keep Structure branches on stable bearings relative to the resting eye as folders unfold. */
import type { Placed } from "./forceGraphLayout";

type Axis = readonly [number, number, number];

/** The resting eye looks from where the World Map is seen from, 45 degrees off +Z, so that a room stands as its building does. Sharing this constant keeps placement independent of Three.js. */
export const SPATIAL_REST_AZIMUTH = Math.PI / 4;
const sin = Math.sin(SPATIAL_REST_AZIMUTH), cos = Math.cos(SPATIAL_REST_AZIMUTH);
/** World vertical, unchanged while the eye turns. */
export const SPATIAL_FRAME_UP: Axis = [0, 1, 0];
/** Horizontal direction toward the resting eye. */
export const SPATIAL_FRAME_FORWARD: Axis = [sin, 0, cos];
/** Horizontal right vector U × F. */
export const SPATIAL_FRAME_RIGHT: Axis = [cos, 0, -sin];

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
type RootPlaces = { rests: Map<string, number>; places: Map<string, Placed>; extent: number };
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
