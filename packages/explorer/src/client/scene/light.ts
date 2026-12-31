/**
 * @file light.ts
 * @description The light of the trial, worked out once, since nothing in it moves. The sky and the ground outside come in by
 * a system's windows and light its room. What reaches a folder's skin is handed on to what is in it, less what the skin and
 * its neighbours keep, and so on inward. What gives light of its own, a file with a way out, is handed the other way, so
 * that every skin round it glows a little and one sees from outside that there is something in it. And every file gives a
 * little in its own colour, so that many together are bright, and what stands beside them is lit by them. Plain arithmetic.
 */
export type Rgb = [number, number, number];
/** A place in the scene. */
export type Point = [number, number, number];
/** What reaches a place: from all sides, from one side, and which way that side is. */
export interface Lit { all: Rgb; side: Rgb; way: Point }
/**
 * A window: a neighbour's way in, or our way out to it, on the wall that faces it. Square where others call in and round
 * where we call out, the shapes the two have on every map; a pane for each thing behind it. `out` points away from the room, and `to` names who is there: nobody on the board, or several where a wall has no room for one each.
 */
export interface Window { at: Point; out: Point; wide: number; high: number; round: boolean; count: number; /** Of these, how many come in, and how many go out. */ ins: number; outs: number; panes: number; files: string[]; to: string[] }
/**
 * How large a window is, as shares of its wall's shorter side. One way is a hole whose shape can still be told, and pressed,
 * when the building stands no larger than a hand's breadth; four hundred and more never open a wall by more than two fifths of
 * its height. Between the two it grows by the count's logarithm: what a person can take from a size is one, a few, many.
 */
export const LEAST = 0.15, MOST = 0.38, MANY = 400, GLAZED = 0.30, PANES = 5;
/** How far from the middle of its room to the nearest wall what grows in there may reach. The rest is air, to go round it in. */
export const FILLS = 0.38;
/** How wide a window is, as a share of its wall, by how many files look out of it. */
export const sideOf = (count: number): number => LEAST + (MOST - LEAST) * Math.min(1, Math.log(Math.max(1, count)) / Math.log(MANY));
/** Panes across and down: one for each way as long as a pane can be told apart, and then as many as can. */
export const panesOf = (count: number): number => Math.max(1, Math.min(PANES, Math.ceil(Math.sqrt(count)), Math.floor(sideOf(count) / 0.075)));
/** The day or the night: the sun or the moon as it comes through a window, the sky, and how much there is of both. */
export interface Sky { sun: Rgb; sky: Rgb; ground: number }
/** The light by day. */
export const DAY: Sky = { sun: [1.0, 0.86, 0.62], sky: [0.80, 0.90, 1.0], ground: 0.9 };
/** The light by night. */
export const NIGHT: Sky = { sun: [0.34, 0.46, 0.74], sky: [0.16, 0.21, 0.32], ground: 0.8 };
/** Another building, as a window sees it: it takes some of the sky away and gives back its own colour. */
export interface Neighbour { at: Point; size: Point; colour: Rgb }
/** What stands in the light: a folder or a file, with those inside it. */
export interface Body { at: Point; r: number; file: boolean; glow: Rgb; lit: Lit; inner: Body[] }

const add = (a: Rgb, b: Rgb, k = 1): Rgb => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], times = (a: Rgb, k: number): Rgb => [a[0] * k, a[1] * k, a[2] * k], by = (a: Rgb, b: Rgb): Rgb => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
const clamp = (v: number): number => Math.max(0, Math.min(1, v)), smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** How light a colour is to the eye. */
export const lightness = (c: Rgb): number => 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2];
/** What a skin lets through, and what a folder and a file that stand in the light's way keep of it. */
const PASS = 0.90, KEEPS = 0.34, FILE_KEEPS = 0.72;
/**
 * What there is where nothing comes in and nothing stands below: a system without a window and without a package. No room is
 * darker, and in this one the files must still find each other by the little light each has of its own.
 */
const DARKEST: Rgb = [0.0020, 0.0022, 0.0027];
/** As far as an eye opens. Past that a dark room stays dark: how dark says how little it has to do with anything else. */
export const WIDEST = 0.017;
/** How strongly a file with a way out shines, how strongly the light bounces about in a room, and how much a window lets in. */
const SHINE = 7, BOUNCE = 1.5, PANE = 2.4;
/** How much a package is used, from 0 to 1 at a thousand files, by the logarithm: its height in the room and its light, on one scale for every system. */
export const reachOf = (used: number): number => Math.min(1, Math.log2(1 + used) / Math.log2(1001));
/** The light a package gives: none where no file uses it by name. */
export const shineOf = (used: number): number => used ? 0.2 + 0.8 * reachOf(used) : 0;
/** The light of what a system stands on: midway between the map's two connector colours, `offers` and `uses`, and a fifth paler. Of `uses` alone it is the green of a toxic swamp, and too near that of the tests. */
export const PALE: Rgb = [0.277, 0.824, 0.728];
/** How much each file gives of its own, how much of that reaches what stands beside it, and how much the walls. */
const EMIT = 0.026, NEAR = 1.9, LAMP = 0.16;

/** The walls round a building, and the light that comes in by its windows. */
export interface Room { middle: Point; half: Point; round: boolean; windows: { window: Window; sky: Rgb; ground: Rgb }[]; about: Rgb; bodies: Body[]; /** What gives light in the room itself, as its walls see it. */ lamps: Body[] }

/** A room and what comes in by its windows: the sky above, the coloured ground of its region below, less what its neighbours hide. */
export function openRoom(middle: Point, half: Point, round: boolean, windows: readonly Window[], floor: Rgb, neighbours: readonly Neighbour[], sky: Sky, bodies: Body[]): Room {
  let about: Rgb = [...DARKEST];
  const seen = windows.map(window => {
    let above = sky.sky, hidden = 0;
    for (const { at, size, colour } of neighbours) {
      const d: Point = [at[0] - window.at[0], at[1] - window.at[1], at[2] - window.at[2]], far = Math.hypot(...d), facing = (d[0] * window.out[0] + d[2] * window.out[2]) / far; if (facing <= 0) continue;
      const share = clamp(size[0] * size[1] * facing * facing / (Math.PI * far * far)) * 1.6; hidden += share; above = add(times(above, 1 - clamp(share)), by(colour, sky.sky), clamp(share) * 0.6);
    }
    const pane = { window, sky: above, ground: times(by(floor, sky.sky), sky.ground) };
    about = add(about, add(times(pane.sky, 0.5), pane.ground, 0.5), BOUNCE * window.wide * window.high / (8 * (half[0] * half[1] + half[1] * half[2] + half[0] * half[2])) * 1.4); void hidden;
    return pane;
  });
  return { middle, half, round, windows: seen, about, bodies, lamps: [] };
}

/** What reaches a place in a room, facing any way or, with `normal`, one way. `not` is a body one is in, which hides nothing from it. */
export function reaches(room: Room, p: Point, normal: Point | null, not: Body | null): Lit {
  let side: Rgb = [0, 0, 0]; const way: Point = [0, 0, 0];
  for (const { window, sky, ground } of room.windows) {
    const d: Point = [window.at[0] - p[0], window.at[1] - p[1], window.at[2] - p[2]], far = Math.hypot(...d) || 1e-6, out = (d[0] * window.out[0] + d[2] * window.out[2]) / far; if (out <= 0) continue;
    const face = normal ? Math.max(0, (d[0] * normal[0] + d[1] * normal[1] + d[2] * normal[2]) / far) : 1; if (face <= 0) continue;
    let through = 1;
    for (const body of room.bodies) { if (body === not) continue; const c: Point = [body.at[0] - p[0], body.at[1] - p[1], body.at[2] - p[2]], along = (c[0] * d[0] + c[1] * d[1] + c[2] * d[2]) / far; if (along <= 0 || along >= far) continue; const off = Math.sqrt(Math.max(0, c[0] ** 2 + c[1] ** 2 + c[2] ** 2 - along * along)); through *= 1 - (body.file ? 0.8 : 0.62) * smooth(body.r * 1.2, body.r * 0.5, off); }
    // From below a window one looks up at the sky, from above it down at the ground.
    const area = window.wide * window.high * PANE, up = clamp(0.5 + 0.9 * d[1] / far), part = area * out * face * through / (Math.PI * far * far + area), light = add(times(sky, up), ground, 1 - up);
    side = add(side, light, part); const k = lightness(light) * part; way[0] += d[0] / far * k; way[1] += d[1] / far * k; way[2] += d[2] / far * k;
  }
  if (normal) for (const lamp of room.lamps) { const d: Point = [lamp.at[0] - p[0], lamp.at[1] - p[1], lamp.at[2] - p[2]], far2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, face = (d[0] * normal[0] + d[1] * normal[1] + d[2] * normal[2]) / Math.sqrt(far2); if (face > 0) side = add(side, lamp.glow, LAMP * face * lamp.r ** 2 / (far2 + lamp.r ** 2)); }
  const l = Math.hypot(...way) || 1; return { all: room.about, side, way: [way[0] / l, way[1] / l, way[2] / l] };
}

/** What a body gets of the light that those beside it give, and from which side. */
export function beside(unit: Body, others: readonly Body[]): { near: Rgb; from: Point } {
  let near: Rgb = [0, 0, 0]; const from: Point = [0, 0, 0];
  for (const other of others) { if (other === unit || lightness(other.glow) < 0.002) continue; const d: Point = [other.at[0] - unit.at[0], other.at[1] - unit.at[1], other.at[2] - unit.at[2]], far = Math.hypot(...d) || 1e-6, k = Math.min(1, (other.r / far) ** 2) * NEAR; if (k < 0.002) continue; near = add(near, other.glow, k); const w = k * lightness(other.glow); for (const i of [0, 1, 2]) from[i] += d[i] / far * w; }
  return { near, from };
}

/** The glow of what is in a body, as its skin shows it. */
export function glowOf(body: Body): Rgb {
  if (body.file) return body.glow;
  let sum: Rgb = [0, 0, 0]; for (const inner of body.inner) sum = add(sum, glowOf(inner), (inner.r / body.r) ** 1.35);
  return body.glow = times(sum, PASS);
}
/** Hands what reaches a body on to all that is in it. */
export function handDown(body: Body): void {
  const { all, side, way } = body.lit;
  for (const unit of body.inner) {
    let through = 1, open = 1; const { near, from } = beside(unit, body.inner);
    for (const other of body.inner) {
      if (other === unit) continue;
      const d: Point = [other.at[0] - unit.at[0], other.at[1] - unit.at[1], other.at[2] - unit.at[2]], far2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, far = Math.sqrt(far2) || 1e-6, along = d[0] * way[0] + d[1] * way[1] + d[2] * way[2];
      if (along > 0) through *= 1 - (other.file ? FILE_KEEPS : KEEPS) * smooth(other.r * 1.25, other.r * 0.45, Math.sqrt(Math.max(0, far2 - along * along)));
      open *= 1 - (other.file ? 0.62 : 0.32) * (1 - Math.sqrt(1 - Math.min(0.98, (other.r / far) ** 2)));
    }
    const own = lightness(side) * PASS * through, w: Point = [way[0] * own + from[0], way[1] * own + from[1], way[2] * own + from[2]], l = Math.hypot(...w) || 1;
    unit.lit = { all: times(all, PASS * (0.30 + 0.70 * open)), side: add(times(side, PASS * through), near), way: [w[0] / l, w[1] / l, w[2] / l] };
    if (!unit.file) handDown(unit);
  }
}
/** What every file gives off, in its own colour, less of it the lighter its room is to begin with. */
export const own = (colour: Rgb): Rgb => times(add(times(colour, 0.7), [0.3, 0.3, 0.3]), EMIT);
/** What a file gives back that the sun or the moon falls on: it takes the light and shines with it in its own colour, as fluorescent things do. */
export const shine = (sky: Sky, room: Room, depth: number, colour: Rgb): Rgb => add(times(sky.sun, 0.45), colour, 0.55 * lightness(sky.sun) / Math.max(0.05, lightness(colour))).map(v => v * SHINE * lightness(room.about) / Math.max(0.01, lightness(sky.sun)) * 0.94 ** depth) as Rgb;
