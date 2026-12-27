/**
 * How near is this place to the outside? One rough light for a 3D room, worked out once when its files have come to
 * rest, which the files, the skins, the walls and the floor all read.
 *
 * The sky stands behind every window. A window lights what it faces, the sun that comes through it falls on the file
 * that carries the opening and goes on to the floor or a wall, and what is lit lights the rest of the room in turn,
 * twice over. Files pass on a little of their own colour, and those that carry an opening more. The answer is kept for
 * a few thousand places in the room: how much light there is, and from which side most of it comes.
 *
 * It says one thing only and is never moved by a pointer: a file that is hovered or dimmed gives what it gave before.
 * Pure arithmetic: no DOM, no Three.
 */

/** Shape primitive of the World Map piece this 3D Local Map inhabits (matching `board.ts` shapes). */
export type ChamberShape = "cube" | "tile" | "drum";

/** Computed architectural room dimensions in world coordinates. */
export interface ChamberBounds {
  shape: ChamberShape;
  cx: number;
  cz: number;
  /** Half-width along `X` (equals `radius` for `"drum"`). */
  halfW: number;
  /** Half-depth along `Z` (equals `radius` for `"drum"`). */
  halfD: number;
  /** Horizontal radius for `"drum"` (equals `Math.max(halfW, halfD)` for cuboids). */
  radius: number;
  floorY: number;
  ceilingY: number;
  height: number;
}

/** An opening in a wall, and the file its light falls on. */
export interface RoomWindow {
  anchor: readonly [number, number, number];
  /** Horizontal, into the room. */
  normal: readonly [number, number, number];
  target: readonly [number, number, number];
  width: number;
  height: number;
  /** How many openings this window stands for. */
  count: number;
}

/** A thing in the room that passes light on. Its colour is linear. */
export interface RoomBody {
  x: number;
  y: number;
  z: number;
  radius: number;
  r: number;
  g: number;
  b: number;
  doorway: boolean;
}

/** The answer, over a box that holds the room. */
export interface RoomLight {
  min: readonly [number, number, number];
  size: readonly [number, number, number];
  cells: readonly [number, number, number];
  /** Red, green and blue from 0 to 1 at each place, and a fourth value that is unused. */
  fill: Float32Array;
  /** Which way the light comes from: a direction whose length, 0 to 1, says how one-sided it is, and an unused value. */
  lean: Float32Array;
}

/** Places across, up and deep. The picture interpolates between them, so a coarse grid shows no steps. */
export const ROOM_CELLS = [14, 10, 14] as const;

/** Share of light a wall, the floor and the closed ceiling pass on. */
const BOUNCE = 0.5;
/** The sun's strength through a window beside the sky's, on a surface it strikes. */
const SUN = 3.2;
/** How strongly the whole is exposed, as an eye that has got used to the room. */
const EXPOSURE = 46;
/** What a file gives off for its size, and one that carries an opening. */
const FILE_GLOW = 0.05;
const DOOR_GLOW = 0.5;
/** Files are gathered into so many places before they light the room. */
const MAX_GLOWS = 160;

interface Patch { x: number; y: number; z: number; nx: number; ny: number; nz: number; area: number }

/** The inside of the room cut into patches: floor, ceiling and walls. */
function patchesOf(bounds: ChamberBounds): Patch[] {
  const { cx, cz, halfW, halfD, floorY, height } = bounds, patches: Patch[] = [];
  const across = 8, up = 6, drum = bounds.shape === "drum";
  const w = 2 * halfW / across, d = 2 * halfD / across, h = height / up;
  for (let i = 0; i < across; i++) for (let k = 0; k < across; k++) {
    const x = cx - halfW + (i + 0.5) * w, z = cz - halfD + (k + 0.5) * d;
    if (drum && Math.hypot(x - cx, z - cz) > bounds.radius) continue;
    patches.push({ x, y: floorY, z, nx: 0, ny: 1, nz: 0, area: w * d }, { x, y: floorY + height, z, nx: 0, ny: -1, nz: 0, area: w * d });
  }
  for (let j = 0; j < up; j++) {
    const y = floorY + (j + 0.5) * h;
    if (drum) {
      const around = 24;
      for (let i = 0; i < around; i++) {
        const a = (i + 0.5) / around * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a);
        patches.push({ x: cx + c * bounds.radius, y, z: cz + s * bounds.radius, nx: -c, ny: 0, nz: -s, area: 2 * Math.PI * bounds.radius / around * h });
      }
      continue;
    }
    for (let i = 0; i < across; i++) {
      const x = cx - halfW + (i + 0.5) * w, z = cz - halfD + (i + 0.5) * d;
      patches.push(
        { x, y, z: cz - halfD, nx: 0, ny: 0, nz: 1, area: w * h }, { x, y, z: cz + halfD, nx: 0, ny: 0, nz: -1, area: w * h },
        { x: cx - halfW, y, z, nx: 1, ny: 0, nz: 0, area: d * h }, { x: cx + halfW, y, z, nx: -1, ny: 0, nz: 0, area: d * h }
      );
    }
  }
  return patches;
}

/** Where a ray from inside the room meets the floor, the ceiling or a wall. */
export function strikes(from: readonly [number, number, number], way: readonly [number, number, number], bounds: ChamberBounds): [number, number, number] {
  let t = Infinity;
  if (way[1] < -1e-6) t = Math.min(t, (bounds.floorY - from[1]) / way[1]);
  if (way[1] > 1e-6) t = Math.min(t, (bounds.floorY + bounds.height - from[1]) / way[1]);
  if (bounds.shape === "drum") {
    const x = from[0] - bounds.cx, z = from[2] - bounds.cz, a = way[0] ** 2 + way[2] ** 2;
    if (a > 1e-12) {
      const b = x * way[0] + z * way[2], c = x * x + z * z - bounds.radius ** 2;
      t = Math.min(t, (-b + Math.sqrt(Math.max(0, b * b - a * c))) / a);
    }
  } else {
    for (const [axis, middle, half] of [[0, bounds.cx, bounds.halfW], [2, bounds.cz, bounds.halfD]] as const) {
      if (Math.abs(way[axis]) > 1e-6) t = Math.min(t, (middle + Math.sign(way[axis]) * half - from[axis]) / way[axis]);
    }
  }
  t = Number.isFinite(t) ? Math.max(0, t) : 0;
  return [from[0] + way[0] * t, from[1] + way[1] * t, from[2] + way[2] * t];
}

/** The way the sun comes through a window: to the file that carries the opening. */
export function sunWay(window: RoomWindow): [number, number, number] {
  const x = window.target[0] - window.anchor[0], y = window.target[1] - window.anchor[1], z = window.target[2] - window.anchor[2];
  const length = Math.hypot(x, y, z);
  return length > 1e-6 ? [x / length, y / length, z / length] : [window.normal[0], window.normal[1], window.normal[2]];
}

/** Carry the light shown some of the way to the light aimed at, so that it swells and sinks and never jumps. True once it is there. */
export function easeRoomLight(shown: RoomLight, aim: RoomLight, share: number): boolean {
  let far = 0;
  for (const part of ["fill", "lean"] as const) {
    const from = shown[part], to = aim[part];
    for (let i = 0; i < from.length; i++) {
      const left = to[i] - from[i];
      from[i] += left * share;
      if (Math.abs(left) > far) far = Math.abs(left);
    }
  }
  // What is left is under a hundredth, which nobody sees come at once.
  return far * (1 - share) < 0.01;
}

/** Files that stand together give light as one, so that thousands cost no more than a few. */
function gather(bodies: readonly RoomBody[], bounds: ChamberBounds): RoomBody[] {
  const cell = Math.max(bounds.halfW, bounds.halfD, bounds.height / 2) / 6, places = new Map<string, RoomBody & { weight: number }>();
  for (const body of bodies) {
    if (!(body.radius > 0) || !Number.isFinite(body.x + body.y + body.z)) continue;
    const key = `${Math.floor(body.x / cell)},${Math.floor(body.y / cell)},${Math.floor(body.z / cell)},${body.doorway}`;
    const weight = body.radius ** 2, place = places.get(key);
    if (!place) { places.set(key, { ...body, x: body.x * weight, y: body.y * weight, z: body.z * weight, r: body.r * weight, g: body.g * weight, b: body.b * weight, weight }); continue; }
    place.x += body.x * weight; place.y += body.y * weight; place.z += body.z * weight;
    place.r += body.r * weight; place.g += body.g * weight; place.b += body.b * weight; place.weight += weight;
  }
  return [...places.values()].sort((a, b) => b.weight - a.weight).slice(0, MAX_GLOWS).map(place => ({
    x: place.x / place.weight, y: place.y / place.weight, z: place.z / place.weight, radius: Math.sqrt(place.weight),
    r: place.r / place.weight, g: place.g / place.weight, b: place.b / place.weight, doorway: place.doorway
  }));
}

/** Each place mixed with its neighbours along one side after another, so that the patches the walls were cut into do not show. */
function soften(values: Float32Array<ArrayBuffer>): Float32Array<ArrayBuffer> {
  const [nx, ny, nz] = ROOM_CELLS;
  let from = values;
  for (const [step, length] of [[4, nx], [4 * nx, ny], [4 * nx * ny, nz]] as const) {
    const to = new Float32Array(from.length);
    for (let at = 0; at < from.length; at++) {
      const along = Math.floor(at / step) % length;
      to[at] = 0.5 * from[at] + 0.25 * (from[along > 0 ? at - step : at] + from[along < length - 1 ? at + step : at]);
    }
    from = to;
  }
  return from;
}

/** Work the light of a room out. `sky` is the linear colour of what stands outside its windows, and `strength` 1 by day and less by night. */
export function lightRoom(bounds: ChamberBounds, windows: readonly RoomWindow[], bodies: readonly RoomBody[], sky: readonly [number, number, number], strength = 1): RoomLight {
  const [nx, ny, nz] = ROOM_CELLS, count = nx * ny * nz;
  const min = [bounds.cx - bounds.halfW, bounds.floorY, bounds.cz - bounds.halfD] as const;
  const size = [2 * bounds.halfW, bounds.height, 2 * bounds.halfD] as const;
  let fill = new Float32Array(4 * count), lean = new Float32Array(4 * count);

  const patches = patchesOf(bounds), n = patches.length;
  const received = new Float32Array(n), given = new Float32Array(n);
  // A room is lit by its windows' share of its walls, not by their size in units: a large scan is no darker for it.
  const reach = 2 * Math.max(bounds.halfW, bounds.halfD);
  const panes = windows.map(window => ({
    window, way: sunWay(window), area: 0.0084 * reach * bounds.height * (1 + 0.45 * Math.log2(Math.max(1, window.count)))
  }));
  for (const { window, way, area } of panes) {
    const [ax, ay, az] = window.anchor, [wx, , wz] = window.normal;
    for (let j = 0; j < n; j++) {
      const patch = patches[j], x = patch.x - ax, y = patch.y - ay, z = patch.z - az, far = x * x + y * y + z * z;
      const out = x * wx + z * wz, into = -(x * patch.nx + y * patch.ny + z * patch.nz);
      if (out > 0 && into > 0) received[j] += area * out * into / (far * (Math.PI * far + area));
    }
    // The sun's light lands in one place, spread over the patches round it.
    const at = strikes(window.anchor, way, bounds), spread = (reach / 8) ** 2;
    const weights = patches.map(patch => Math.exp(-((patch.x - at[0]) ** 2 + (patch.y - at[1]) ** 2 + (patch.z - at[2]) ** 2) / spread));
    const total = weights.reduce((sum, weight, j) => sum + weight * patches[j].area, 0);
    if (total > 0) for (let j = 0; j < n; j++) received[j] += SUN * area * weights[j] / total;
  }
  // Twice round the room. Every patch sees the others by the angle they fill, which adds up to the whole room.
  const direct = received.slice();
  for (let round = 0; round < 2; round++) {
    for (let j = 0; j < n; j++) given[j] = BOUNCE * received[j];
    for (let j = 0; j < n; j++) {
      const to = patches[j];
      let light = 0, seen = 0;
      for (let i = 0; i < n; i++) {
        const from = patches[i], x = to.x - from.x, y = to.y - from.y, z = to.z - from.z;
        const out = x * from.nx + y * from.ny + z * from.nz, into = -(x * to.nx + y * to.ny + z * to.nz);
        if (out <= 0 || into <= 0) continue;
        const far = x * x + y * y + z * z, angle = from.area * out * into / (far * (far + from.area));
        seen += angle; light += given[i] * angle;
      }
      received[j] = direct[j] + (seen > 0 ? light / seen : 0);
    }
  }
  for (let j = 0; j < n; j++) given[j] = BOUNCE * received[j];

  const glows = gather(bodies, bounds);
  for (let k = 0, at = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, at += 4) {
    const x = min[0] + (i + 0.5) / nx * size[0], y = min[1] + (j + 0.5) / ny * size[1], z = min[2] + (k + 0.5) / nz * size[2];
    let light = 0, seen = 0, lx = 0, ly = 0, lz = 0;
    for (let p = 0; p < n; p++) {
      const patch = patches[p], dx = patch.x - x, dy = patch.y - y, dz = patch.z - z, out = -(dx * patch.nx + dy * patch.ny + dz * patch.nz);
      if (out <= 0) continue;
      const far = dx * dx + dy * dy + dz * dz, near = 1 / Math.sqrt(far), angle = patch.area * out * near / (far + patch.area), part = given[p] * angle;
      seen += angle; light += part; lx += part * dx * near; ly += part * dy * near; lz += part * dz * near;
    }
    if (seen > 0) { light /= seen; lx /= seen; ly /= seen; lz /= seen; }
    for (const { window, area } of panes) {
      const dx = window.anchor[0] - x, dy = window.anchor[1] - y, dz = window.anchor[2] - z, out = -(dx * window.normal[0] + dz * window.normal[2]);
      if (out <= 0) continue;
      const far = dx * dx + dy * dy + dz * dz, near = 1 / Math.sqrt(far), part = area * out * near / (4 * Math.PI * far + area);
      light += part; lx += part * dx * near; ly += part * dy * near; lz += part * dz * near;
    }
    let red = sky[0] * light, green = sky[1] * light, blue = sky[2] * light, all = light;
    for (const glow of glows) {
      const dx = glow.x - x, dy = glow.y - y, dz = glow.z - z, far = dx * dx + dy * dy + dz * dz + (reach / nx) ** 2 * 0.5;
      const part = (glow.doorway ? DOOR_GLOW : FILE_GLOW) * glow.radius ** 2 / far / EXPOSURE, near = 1 / Math.sqrt(far);
      const own = glow.doorway ? 0.25 : 1;
      red += part * (own * glow.r + (1 - own) * sky[0]); green += part * (own * glow.g + (1 - own) * sky[1]); blue += part * (own * glow.b + (1 - own) * sky[2]);
      all += part; lx += part * dx * near; ly += part * dy * near; lz += part * dz * near;
    }
    fill[at] = red; fill[at + 1] = green; fill[at + 2] = blue; fill[at + 3] = all;
    lean[at] = lx; lean[at + 1] = ly; lean[at + 2] = lz;
  }
  fill = soften(fill); lean = soften(lean);
  for (let at = 0; at < fill.length; at += 4) {
    // A soft ceiling: ten windows light a room better than three, and never blind it.
    const all = fill[at + 3], most = Math.max(fill[at], fill[at + 1], fill[at + 2]), scale = most > 0 ? strength * (1 - Math.exp(-EXPOSURE * most)) / most : 0;
    for (let c = 0; c < 3; c++) { fill[at + c] *= scale; if (all > 0) lean[at + c] /= all; }
    fill[at + 3] = 1;
  }
  return { min, size, cells: ROOM_CELLS, fill, lean };
}
