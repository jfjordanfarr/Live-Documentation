/**
 * The World Map's camera.
 *
 * @remarks
 * An orthographic projection of a board seen from an azimuth and an elevation,
 * so that nothing changes size as the camera turns, and a pan-and-zoom applied
 * to the projected picture. Pure functions over numbers; the renderer applies
 * them to SVG. The board plane is z = 0 and z grows upward, off the board.
 */

/** Where the camera looks from: an azimuth about the pivot and an elevation above the board, in radians. */
export interface Camera {
  theta: number;
  phi: number;
}

/** The board point the camera turns about. */
export interface Pivot {
  x: number;
  y: number;
}

/** Pan and zoom applied to the projected picture, in screen pixels. */
export interface Screen {
  x: number;
  y: number;
  k: number;
}

/** The drawing surface's size in CSS pixels. */
export interface Viewport {
  width: number;
  height: number;
}

/** A point in the board's space: x and y on the plane, z above it. */
export type Point3 = [number, number, number];
/** A point on the board plane, or on the screen, in whichever units the caller says. */
export type Point2 = [number, number];
/** Four screen-space corners in clockwise order: `[topLeft, topRight, bottomRight, bottomLeft]`. */
export type ScreenQuad = [Point2, Point2, Point2, Point2];

/** A 3D board point anchored to a fixed screen coordinate during camera orbit or tilt. */
export interface OrbitPivot3D {
  /** Screen CSS-pixel point that remains stationary while turning or tilting. */
  s: Point2;
  /** 3D board point `[x, y, z]` anchored at `s`. */
  w: Point3;
}

/** Projected geometry of a vertical wall aperture in viewport/client CSS pixels and board coordinates. */
export interface WallApertureProjection {
  /** Exact screen-space center of the aperture. */
  center: Point2;
  /** Exact 4 screen-space corners `[topLeft, topRight, bottomRight, bottomLeft]` lying in the building wall plane. */
  corners: ScreenQuad;
  /** Exact 4 screen-space corners `[topLeft, topRight, bottomRight, bottomLeft]` of the axis-aligned fixed-size port glyph. */
  glyphCorners: ScreenQuad;
  /** Normalized horizontal outward normal of the wall in 3D board coordinates (`[nx, ny, 0]`). */
  wallNormal: Point3;
}

/** The elevation the board is seen at when nothing has moved it. */
export const REST_ELEVATION = Math.PI / 6;
/** The lowest the camera may go; below it the board is a line. */
export const MIN_ELEVATION = (8 * Math.PI) / 180;
/** Straight down: the board is a plain two-dimensional canvas. */
export const TOP_DOWN = Math.PI / 2;

const K = Math.SQRT1_2;

/** A board point turned about the pivot by the camera's azimuth. */
export function rotate(camera: Camera, pivot: Pivot, x: number, y: number): Point2 {
  const c = Math.cos(camera.theta);
  const s = Math.sin(camera.theta);
  const dx = x - pivot.x;
  const dy = y - pivot.y;
  return [pivot.x + dx * c - dy * s, pivot.y + dx * s + dy * c];
}

/** The inverse of {@link rotate}. */
export function unrotate(camera: Camera, pivot: Pivot, xr: number, yr: number): Point2 {
  const c = Math.cos(camera.theta);
  const s = Math.sin(camera.theta);
  const dx = xr - pivot.x;
  const dy = yr - pivot.y;
  return [pivot.x + dx * c + dy * s, pivot.y - dx * s + dy * c];
}

/** A board point, at height z, on the picture plane. */
export function project(camera: Camera, pivot: Pivot, x: number, y: number, z = 0): Point2 {
  const [xr, yr] = rotate(camera, pivot, x, y);
  return [(xr - yr) * K, (xr + yr) * K * Math.sin(camera.phi) - z * Math.cos(camera.phi)];
}

/** How near the camera a board point is; larger is nearer, so a larger depth draws later. */
export function depthOf(camera: Camera, pivot: Pivot, x: number, y: number, z = 0): number {
  const [xr, yr] = rotate(camera, pivot, x, y);
  return (xr + yr) * K * Math.cos(camera.phi) + z * Math.sin(camera.phi);
}

/** A picture-plane point back onto the board plane. */
export function unproject(camera: Camera, pivot: Pivot, px: number, py: number): Point2 {
  const u = px / K;
  const v = py / (K * Math.max(0.12, Math.sin(camera.phi)));
  return unrotate(camera, pivot, (u + v) / 2, (v - u) / 2);
}

/** A picture-plane point back onto the horizontal board plane at height `z`. */
export function unprojectAtHeight(camera: Camera, pivot: Pivot, px: number, py: number, z = 0): Point3 {
  const [x, y] = unproject(camera, pivot, px, py + z * Math.cos(camera.phi));
  return [x, y, z];
}

/**
 * Adjusts `screen` pan after changing `camera` so the 3D board point `anchor.w` stays pinned at screen coordinate
 * `anchor.s` with zero drift across azimuth (`theta`) and elevation (`phi`) changes.
 */
export function turnScreenAroundPivot(camera: Camera, pivot: Pivot, screen: Screen, anchor: OrbitPivot3D): Screen {
  const projected = toScreen(screen, project(camera, pivot, anchor.w[0], anchor.w[1], anchor.w[2]));
  return {
    ...screen,
    x: screen.x + anchor.s[0] - projected[0],
    y: screen.y + anchor.s[1] - projected[1]
  };
}

/** A picture-plane point on the screen. */
export function toScreen(screen: Screen, point: Point2): Point2 {
  return [point[0] * screen.k + screen.x, point[1] * screen.k + screen.y];
}

/** A screen point on the picture plane. */
export function fromScreen(screen: Screen, sx: number, sy: number): Point2 {
  return [(sx - screen.x) / screen.k, (sy - screen.y) / screen.k];
}

/** The pan and zoom that shows every given board point with a margin, room for labels above and shadows below. */
export function fitScreen(camera: Camera, pivot: Pivot, corners: Point2[], viewport: Viewport, margin = 50, above = 70, below = 40): Screen {
  const points = corners.map(([x, y]) => project(camera, pivot, x, y, 0));
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys) - above;
  const maxY = Math.max(...ys) + below;
  const k = Math.min((viewport.width - 2 * margin) / Math.max(1, maxX - minX), (viewport.height - 2 * margin) / Math.max(1, maxY - minY));
  return { k, x: viewport.width / 2 - (k * (minX + maxX)) / 2, y: viewport.height / 2 - (k * (minY + maxY)) / 2 };
}

/** Interpolate the board centre's position on screen. Its projection changes nonlinearly with elevation. */
export function orbitFrame(
  pivot: Pivot,
  from: Camera,
  to: Camera,
  start: Screen,
  end: Screen | null,
  progress: number
): { camera: Camera; screen?: Screen } {
  const between = (a: number, b: number): number => a + progress * (b - a);
  const camera = { theta: between(from.theta, to.theta), phi: between(from.phi, to.phi) };
  if (!end) return { camera };
  const centre = (view: Camera): Point2 => project(view, pivot, pivot.x, pivot.y);
  const a = toScreen(start, centre(from));
  const b = toScreen(end, centre(to));
  const [x, y] = centre(camera);
  const k = between(start.k, end.k);
  return { camera, screen: { k, x: between(a[0], b[0]) - k * x, y: between(a[1], b[1]) - k * y } };
}

/** The lowest zoom scale allowed on the World Map, wide enough to fit 50–200 piece enterprise boards. */
export const WORLD_MIN_ZOOM = 0.08;
/** The highest zoom scale allowed on the World Map. */
export const WORLD_MAX_ZOOM = 12;
/** Reference board-pixel width of a standard cube piece, used to compute screen-space piece span (`84 * k`). */
export const WORLD_LOD_BASE_PIECE_PX = 84;

/** Continuous semantic zoom level-of-detail bands on the World Map. */
export type WorldZoomLodBand = "L0" | "L1" | "L2" | "L3";

/** Reference viewport width below which narrow phone screens normalize LOD span so small boards stay legible. */
export const WORLD_LOD_PHONE_REF_WIDTH = 760;

/**
 * Normalizes projected piece screen span for narrow viewports (`< 760 px`): desktop screens (`>= 760 px`) keep
 * exact `1.0x` piece span, while phones avoid dropping resting small boards into dense-enterprise `L0` macro culling.
 */
export function worldEffectivePiecePx(piecePx: number, viewportWidth?: number): number {
  const span = Number.isFinite(piecePx) ? Math.max(0, piecePx) : 0;
  if (viewportWidth === undefined || !Number.isFinite(viewportWidth) || viewportWidth <= 0 || viewportWidth >= WORLD_LOD_PHONE_REF_WIDTH) {
    return span;
  }
  return span * (WORLD_LOD_PHONE_REF_WIDTH / Math.max(240, viewportWidth));
}

/**
 * Classifies projected piece screen span (`piecePx = 84 * screen.k`) into a continuous zoom LOD band
 * (`L0` Macro `< 26 px`, `L1` Neighborhood `26–39 px`, `L2` Building `39–150 px`, `L3` Close-up `>= 150 px`)
 * with hysteresis around each boundary so slow wheel scrubbing never chatters.
 */
export function worldZoomLodBand(piecePx: number, previousBand?: WorldZoomLodBand): WorldZoomLodBand {
  const span = Number.isFinite(piecePx) ? Math.max(0, piecePx) : 0;
  if (previousBand === "L0") {
    if (span <= 29) return "L0";
    if (span < 39) return "L1";
    if (span < 150) return "L2";
    return "L3";
  }
  if (previousBand === "L1") {
    if (span < 23) return "L0";
    if (span <= 42) return "L1";
    if (span < 150) return "L2";
    return "L3";
  }
  if (previousBand === "L2") {
    if (span < 23) return "L0";
    if (span < 36) return "L1";
    if (span <= 160) return "L2";
    return "L3";
  }
  if (previousBand === "L3") {
    if (span < 23) return "L0";
    if (span < 36) return "L1";
    if (span < 140) return "L2";
    return "L3";
  }
  if (span < 26) return "L0";
  if (span < 39) return "L1";
  if (span < 150) return "L2";
  return "L3";
}

/**
 * Continuous rendered CSS-pixel half-size of a building wall door port for the active zoom LOD band:
 * compact (`3.5 → 5 px`) across `L1`, standard (`5 px`) across `L2`, and scaling physically with the building
 * wall (`5 * piecePx / 150`, capped at `28 px`) across `L3` so close-up wall openings grow seamlessly with zoom.
 */
export function worldDoorPortRadiusPx(piecePx: number, band: WorldZoomLodBand, baseRadius = 5): number {
  const span = Number.isFinite(piecePx) ? Math.max(0, piecePx) : 0;
  if (band === "L0") {
    return baseRadius * 0.7;
  }
  if (band === "L1") {
    const t = Math.max(0, Math.min(1, (span - 26) / (39 - 26)));
    return baseRadius * (0.7 + 0.3 * t);
  }
  if (band === "L3") {
    return Math.min(28, Math.max(baseRadius, baseRadius * (span / 150)));
  }
  return baseRadius;
}

/**
 * Decides whether a camera update needs to rescale `[data-fixed]` glyphs or re-run synchronous label settling.
 * Pure pan moves (`isPanning && prevK === nextK`) skip both so 50–200 piece boards pan with zero DOM reflows.
 */
export function cameraUpdateNeedsSettle(
  prevK: number,
  nextK: number,
  isPanning: boolean
): { updateFixed: boolean; settleLabels: boolean } {
  const scaleChanged = !Number.isFinite(prevK) || Math.abs(prevK - nextK) >= 1e-9;
  if (isPanning && !scaleChanged) {
    return { updateFixed: false, settleLabels: false };
  }
  return { updateFixed: scaleChanged, settleLabels: true };
}

/** The pan and zoom after zooming by a factor about a screen point, within limits. */
export function zoomAt(screen: Screen, factor: number, px: number, py: number, min = WORLD_MIN_ZOOM, max = WORLD_MAX_ZOOM): Screen {
  const k = Math.max(min, Math.min(max, screen.k * factor));
  const f = k / screen.k;
  return { k, x: px - (px - screen.x) * f, y: py - (py - screen.y) * f };
}

/** Whether the camera looks straight down. */
export function isTopDown(camera: Camera): boolean {
  return Math.abs(camera.phi - TOP_DOWN) < 0.02;
}

/**
 * The azimuth nearest a given one at which the board, seen from straight above, stands squared to the screen, so that
 * looking down turns it the least it can. At azimuth 0 the board's edges run at 45° on the screen; it stands squared an
 * eighth turn either side of every resting azimuth the quarter turns reach. A resting azimuth lies halfway between two
 * of them, and from there the one an eighth turn back is taken, as it was before any other azimuth was considered. The
 * answer keeps the given azimuth's winding, so the turn to it is never more than an eighth, whatever full turns lie
 * behind it. Until 2026-11-13 looking down always turned back an eighth, which left the board askew after a free turn.
 */
export function squaredAzimuth(theta: number): number {
  const quarter = Math.PI / 2;
  // Squared azimuths are an eighth turn short of whole quarters; a hair's tolerance keeps a resting azimuth reached by
  // quarter turns, a sum that is never exact, on the side an eighth turn back.
  const quarters = Math.ceil((theta + Math.PI / 4) / quarter - 0.5 - 1e-9);
  return quarters * quarter - Math.PI / 4;
}

/** Where "look straight down" takes the camera from where it is: above the board, squared to the screen. */
export function lookDown(camera: Camera): Camera {
  return { theta: squaredAzimuth(camera.theta), phi: TOP_DOWN };
}

/**
 * Whether the camera stands where "look straight down" leaves it: straight above, the board squared to the screen. A
 * camera dragged to straight above at another azimuth is not; the tool shows unpressed there, and squares the board
 * where it stands (decided 2026-11-13).
 */
export function looksDown(camera: Camera): boolean {
  return isTopDown(camera) && Math.abs(camera.theta - squaredAzimuth(camera.theta)) < 1e-6;
}

/**
 * Where the camera goes when it leaves the view from above: back to the view it looked down from, when it has not
 * turned since it arrived above and that view was not itself from above; otherwise on by an eighth turn, to the resting
 * elevation, which from a squared azimuth is the resting azimuth beside it.
 */
export function lookUp(camera: Camera, arrived?: { from: Camera; above: Camera }): Camera {
  const unturned = arrived !== undefined && Math.abs(camera.theta - arrived.above.theta) < 1e-6 && Math.abs(camera.phi - arrived.above.phi) < 1e-6;
  return unturned && !isTopDown(arrived.from) ? { ...arrived.from } : { theta: camera.theta + Math.PI / 4, phi: REST_ELEVATION };
}

/** Whether the viewer sees a wall with this outward normal on the board plane. */
export function facing(camera: Camera, normal: Point2): number {
  const c = Math.cos(camera.theta);
  const s = Math.sin(camera.theta);
  return normal[0] * c - normal[1] * s + (normal[0] * s + normal[1] * c);
}

/** How light a face with this normal is, from a light that sits off the front-left of the board: 0 dark to 1 light. */
export function shade(camera: Camera, normal: Point3): number {
  if (normal[2] > 0.5) {
    return 1;
  }
  if (normal[2] < -0.5) {
    return 0.15;
  }
  const c = Math.cos(camera.theta);
  const s = Math.sin(camera.theta);
  const nx = normal[0] * c - normal[1] * s;
  const ny = normal[0] * s + normal[1] * c;
  return 0.5 + 0.3 * (nx * -0.8 + ny * 0.6);
}

/** A box on the board: its top-left corner, its footprint, the height it floats at and its own height. */
export interface Box {
  x: number;
  y: number;
  w: number;
  d: number;
  z0: number;
  h: number;
}

/** One face of a solid: its corners, its outward normal and its depth. */
export interface Face {
  points: Point3[];
  normal: Point3;
  depth: number;
}

/** The six faces of a box, sorted far to near, so that drawing them in order paints the visible ones last. */
export function cuboidFaces(camera: Camera, pivot: Pivot, box: Box): Face[] {
  const { x, y, w, d, z0 } = box;
  const X = x + w;
  const Y = y + d;
  const top = z0 + box.h;
  const faces: Face[] = [
    { points: [[x, y, z0], [X, y, z0], [X, Y, z0], [x, Y, z0]], normal: [0, 0, -1], depth: 0 },
    { points: [[x, y, z0], [X, y, z0], [X, y, top], [x, y, top]], normal: [0, -1, 0], depth: 0 },
    { points: [[X, y, z0], [X, Y, z0], [X, Y, top], [X, y, top]], normal: [1, 0, 0], depth: 0 },
    { points: [[X, Y, z0], [x, Y, z0], [x, Y, top], [X, Y, top]], normal: [0, 1, 0], depth: 0 },
    { points: [[x, Y, z0], [x, y, z0], [x, y, top], [x, Y, top]], normal: [-1, 0, 0], depth: 0 },
    { points: [[x, y, top], [X, y, top], [X, Y, top], [x, Y, top]], normal: [0, 0, 1], depth: 0 }
  ];
  for (const face of faces) {
    const center = face.points.reduce<Point3>((sum, p) => [sum[0] + p[0] / 4, sum[1] + p[1] / 4, sum[2] + p[2] / 4], [0, 0, 0]);
    face.depth = depthOf(camera, pivot, center[0], center[1], center[2]);
  }
  return faces.sort((a, b) => a.depth - b.depth);
}

/** The points of a circle on the board at a height, for a drum. */
export function ring(cx: number, cy: number, r: number, z: number, count = 40): Point3[] {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a), z];
  });
}

/** A cubic Bezier through four points at a parameter. */
export function bezierAt(curve: [Point3, Point3, Point3, Point3], t: number): Point3 {
  const u = 1 - t;
  return [0, 1, 2].map((i) => u * u * u * curve[0][i] + 3 * u * u * t * curve[1][i] + 3 * u * t * t * curve[2][i] + t * t * t * curve[3][i]) as Point3;
}

/** Whether a point lies inside a polygon, by ray casting. */
export function pointInPolygon(polygon: Point2[], point: Point2): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if (yi > point[1] !== yj > point[1] && point[0] < ((xj - xi) * (point[1] - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** A smooth step from 0 to 1. */
export function smooth(t: number): number {
  return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
}

/** Projects a 3D board-space point directly to viewport/client CSS pixels using the active camera, screen transform, and SVG origin. */
export function screenPointOf3D(
  camera: Camera,
  pivot: Pivot,
  screen: Screen,
  point: Point3,
  origin: Point2 = [0, 0]
): Point2 {
  const projected = toScreen(screen, project(camera, pivot, point[0], point[1], point[2]));
  return [projected[0] + origin[0], projected[1] + origin[1]];
}

/**
 * Projects a rectangular door aperture centered at `anchor` on a vertical building wall with horizontal outward
 * normal `outwardNormal` onto the screen.
 *
 * The wall's right tangent `R = [ny, -nx, 0]` satisfies `dpx / K = facing(camera, outwardNormal)`, so `topLeft → topRight`
 * runs left-to-right on screen whenever the wall faces the viewer, while `U = [0, 0, 1]` runs bottom-to-top.
 * `halfPx` is the rendered CSS-pixel half-size of the fixed-size port glyph (`5` for a 10×10 px door); its board-space
 * equivalent `halfPx / screen.k` keeps the wall-plane quad co-centered with and scaled to the drawn door opening.
 */
export function projectWallAperture(
  camera: Camera,
  pivot: Pivot,
  screen: Screen,
  anchor: Point3,
  outwardNormal: Point2,
  halfPx: number,
  origin: Point2 = [0, 0]
): WallApertureProjection {
  const length = Math.hypot(outwardNormal[0], outwardNormal[1]);
  const nx = length > 1e-12 ? outwardNormal[0] / length : 1;
  const ny = length > 1e-12 ? outwardNormal[1] / length : 0;
  // Horizontal wall tangent pointing right when standing outside looking into the building along -normal.
  const rx = ny;
  const ry = -nx;
  const halfBoard = halfPx / Math.max(1e-6, screen.k);
  const [ax, ay, az] = anchor;
  const center = screenPointOf3D(camera, pivot, screen, anchor, origin);
  const topLeft = screenPointOf3D(camera, pivot, screen, [ax - rx * halfBoard, ay - ry * halfBoard, az + halfBoard], origin);
  const topRight = screenPointOf3D(camera, pivot, screen, [ax + rx * halfBoard, ay + ry * halfBoard, az + halfBoard], origin);
  const bottomRight = screenPointOf3D(camera, pivot, screen, [ax + rx * halfBoard, ay + ry * halfBoard, az - halfBoard], origin);
  const bottomLeft = screenPointOf3D(camera, pivot, screen, [ax - rx * halfBoard, ay - ry * halfBoard, az - halfBoard], origin);
  const [cx, cy] = center;
  const glyphCorners: ScreenQuad = [
    [cx - halfPx, cy - halfPx],
    [cx + halfPx, cy - halfPx],
    [cx + halfPx, cy + halfPx],
    [cx - halfPx, cy + halfPx]
  ];
  return {
    center,
    corners: [topLeft, topRight, bottomRight, bottomLeft],
    glyphCorners,
    wallNormal: [nx, ny, 0]
  };
}

/**
 * Clamps a door port half-size against its owning wall's projected vertical height (so ports on thin flat slabs such
 * as `tile` never overhang top or bottom lips), against the per-port horizontal pitch on dense walls (`wallCount >= 5`)
 * so adjacent ports keep a clear gap instead of shingling, and against the outer corner inset on walls with
 * `wallCount >= 6` so the outermost port never straddles the vertical wall edge.
 */
export function clampDoorPortRadiusPx(
  halfPx: number,
  wallHeightPx: number,
  wallSpanPx: number,
  wallCount: number,
  minHalfPx = 1.5
): number {
  let limit = halfPx;
  if (Number.isFinite(wallHeightPx) && wallHeightPx > 0) {
    limit = Math.min(limit, wallHeightPx * 0.36);
  }
  if (wallCount >= 5 && Number.isFinite(wallSpanPx) && wallSpanPx > 0) {
    limit = Math.min(limit, wallSpanPx / (wallCount * 2.25));
  }
  if (wallCount >= 6 && Number.isFinite(wallSpanPx) && wallSpanPx > 0) {
    const edge = Math.max(0.10, 0.18 - (wallCount - 5) * 0.015);
    limit = Math.min(limit, wallSpanPx * edge * 0.85);
  }
  return Math.max(Math.min(minHalfPx, halfPx), limit);
}

/**
 * Computes the SVG `transform` attribute in camera-group coordinates for a building wall door port.
 * Across `L0`–`L2` this keeps a uniform screen-pixel port size; across `L3` (`piecePx >= 150`), it smoothly grows
 * and shears the port into the building wall plane using {@link projectWallAperture} screen geometry whenever the
 * wall is viewed front-on (falling back cleanly to uniform scaling when viewed edge-on or straight top-down).
 * An optional `maxHalfPx` bounds the `L3` half-size for thin slabs and dense multi-door walls.
 */
export function doorPortSvgTransform(
  camera: Camera,
  pivot: Pivot,
  screen: Screen,
  anchor: Point3,
  outwardNormal: Point2,
  band: WorldZoomLodBand,
  baseRadius = 5,
  maxHalfPx?: number
): string {
  const piecePx = WORLD_LOD_BASE_PIECE_PX * screen.k;
  const rawHalfPx = worldDoorPortRadiusPx(piecePx, band, baseRadius);
  const halfPx = band === "L3" && maxHalfPx !== undefined ? Math.min(rawHalfPx, maxHalfPx) : rawHalfPx;
  const s = project(camera, pivot, anchor[0], anchor[1], anchor[2]);
  const denom = Math.max(1e-6, baseRadius * screen.k);
  if (band !== "L3") {
    return `translate(${s[0]} ${s[1]}) scale(${halfPx / denom})`;
  }
  const aperture = projectWallAperture(camera, pivot, screen, anchor, outwardNormal, halfPx);
  const [tl, tr, , bl] = aperture.corners;
  const wallRightX = (tr[0] - tl[0]) / 2;
  const wallRightY = (tr[1] - tl[1]) / 2;
  const wallDownX = (bl[0] - tl[0]) / 2;
  const wallDownY = (bl[1] - tl[1]) / 2;
  const det = wallRightX * wallDownY - wallRightY * wallDownX;
  const rightRatio = Math.hypot(wallRightX, wallRightY) / Math.max(1e-6, halfPx);
  const downRatio = Math.hypot(wallDownX, wallDownY) / Math.max(1e-6, halfPx);
  const visibility = det > 0 ? Math.max(0, Math.min(1, (Math.min(rightRatio, downRatio) - 0.35) / 0.25)) : 0;
  const zoomBlend = Math.max(0, Math.min(1, (piecePx - 150) / 80));
  const t = zoomBlend * visibility;
  const rx = halfPx * (1 - t) + wallRightX * t;
  const ry = wallRightY * t;
  const dx = wallDownX * t;
  const dy = halfPx * (1 - t) + wallDownY * t;
  return `matrix(${rx / denom} ${ry / denom} ${dx / denom} ${dy / denom} ${s[0]} ${s[1]})`;
}
