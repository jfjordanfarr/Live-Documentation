/**
 * Whether a change of the 3D picture's places is one a person can see (2026-12-04): the motion moves its spheres by less
 * and less as it comes to rest, and the last tens of seconds of a large picture's settle move nothing by a quarter of a
 * pixel, yet each frame drew the picture again. A still 3D picture is already held to no draws
 * (`tests/e2e/force-graph-rest-draws.spec.ts`); this holds a picture still to the eye to none either. A change is drawn
 * once some sphere stands `VISIBLE_SHIFT_PX` or more from where it was last drawn, measured on the screen with the
 * camera in force, so that small moves add up and none is lost; and once more when the motion comes to rest, so that the
 * picture at rest is exactly where the motion left it.
 *
 * Measured before (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/3d-in-software/README.md`): the
 * owner's picture with `tests` opened in Flow, 1,307 spheres, moved under half a pixel in every half second from 53.6 s
 * and was said at rest at 63.4 s, drawing some twelve times a second between.
 *
 * Pure: the view hands it the places and a projection to the screen.
 */

/** The least move on the screen, in CSS pixels, that a person can see: a quarter of a pixel. */
export const VISIBLE_SHIFT_PX = 0.25;

/** Where the spheres stood when the picture was last drawn for a change of place. */
export interface ShownPlaces {
  /** The very array of spheres drawn then; another array is another membership, always drawn. */
  readonly nodes: readonly Place[];
  /** Their places, x, y and z in turn. */
  readonly xyz: Float64Array;
}

/** A sphere's place, as the simulation holds it. */
export interface Place {
  x?: number;
  y?: number;
  z?: number;
}

/** A projection of a place in the picture to the screen, in CSS pixels. */
export type ToScreen = (x: number, y: number, z: number) => { x: number; y: number };

/** The places of the spheres now, to compare later changes against. */
export function shownPlaces(nodes: readonly Place[]): ShownPlaces {
  const xyz = new Float64Array(nodes.length * 3);
  nodes.forEach((node, i) => { xyz[3 * i] = node.x ?? NaN; xyz[3 * i + 1] = node.y ?? NaN; xyz[3 * i + 2] = node.z ?? NaN; });
  return { nodes, xyz };
}

/**
 * Whether any sphere now stands `least` pixels or more on the screen from where it was shown, or the spheres are not the
 * ones shown. Spheres that did not move are not projected, so a picture of which a few still drift costs little.
 */
export function visiblyMoved(shown: ShownPlaces | null, nodes: readonly Place[], toScreen: ToScreen, least = VISIBLE_SHIFT_PX): boolean {
  if (!shown || shown.nodes !== nodes || shown.xyz.length !== nodes.length * 3) return true;
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i], ax = shown.xyz[3 * i], ay = shown.xyz[3 * i + 1], az = shown.xyz[3 * i + 2];
    const x = node.x ?? NaN, y = node.y ?? NaN, z = node.z ?? NaN;
    if (Object.is(x, ax) && Object.is(y, ay) && Object.is(z, az)) continue;
    if (!(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z) && Number.isFinite(ax) && Number.isFinite(ay) && Number.isFinite(az))) return true;
    const before = toScreen(ax, ay, az), now = toScreen(x, y, z);
    if (Math.hypot(now.x - before.x, now.y - before.y) >= least) return true;
  }
  return false;
}
