/**
 * @file grow.ts
 * @description Lets the files of a system stand where all that is measured of them pulls and pushes them, with every folder
 * still one body: what uses one another draws near, the nearer the more it is used; what does not keeps its distance; a
 * folder draws its own together; and between two files there is room for every skin that lies between them, so that no skin
 * ever goes through another. It begins from the packing of nest.ts, in which nothing is tangled.
 */
import type { Door, Folder } from "/workspaces/Live-Documentation/packages/explorer/src/client/scene/arrange/nest";

/** How often two files use one another, by name for name, and how much more often the first uses the second than the other way. */
export interface Tie { a: string; b: string; count: number; up: number }

/** What pulls and pushes, in the Explorer's own measures: a file with no names to offer is a ball of radius 4. */
export const GROW = {
  /** Between two files that use one another once, and how much every further use takes off it; between two that do not use one another. */
  gap: 9, coupling: 0.6, apart: 14,
  /** What each skin between two files takes on its side; and the air between two folders, more for those that hold folders themselves. */
  skin: 4, thicker: 2.6, air: 10, airier: 0.6,
  /** How much of a pull between files of two folders moves the folders as bodies; the rest moves the two files. */
  body: 0.8,
  spring: 0.5, charge: 20, reach: 420, gather: 0.6, /** How hard a folder round a folder draws, against the inner one. */ outer: 1, full: 0.5, gravity: 0.014, /** How much harder the middle draws from above and below, so that users standing over what they use make no tower. */ level: 4, above: 0.03, door: 2.5, /** What a window leads to is drawn to it, what that uses less, and so on by this share at each step; what no window reaches is sent the other way, by so much. */ inward: 0.55, hidden: 0.35, steps: 300, fast: 12,
  /** As how many folders deep a body counts that is held together by use alone: its distance from the next such body. */
  apartByUse: 14,
  /** The clearing: how hard, how wide against the ball its files fill, and from how many things on. */ clear: 0, wide: 0.5, from: 5
};
/** How far a skin lies outside of what is in it: the more folders it goes round, the farther. */
export const skinAt = (height: number): number => height ? GROW.skin + GROW.thicker * height : 0;

/** A tree with no folders in it: one body for each group of files that belong together by use, and the files that nothing ties beside them. */
export function byUse(own: readonly string[], ties: readonly Tie[], cloudOf: ReadonlyMap<string, number>, sizes: ReadonlyMap<string, number>): Folder {
  const groupOf = new Map<string, string>(), here = new Set(own), beside = new Map(own.map(path => [path, [] as string[]])); for (const { a, b } of ties) if (here.has(a) && here.has(b)) { beside.get(a)!.push(b); beside.get(b)!.push(a); }
  for (const path of own) { const cloud = cloudOf.get(path); if (cloud !== undefined) groupOf.set(path, `use ${cloud}`); }
  for (const path of own) { if (groupOf.has(path) || !beside.get(path)!.length) continue; const queue = [path]; groupOf.set(path, path); for (const at of queue) for (const other of beside.get(at)!) if (!groupOf.has(other)) { groupOf.set(other, path); queue.push(other); } }
  const groups = new Map<string, string[]>(); for (const path of own) { const group = groupOf.get(path); if (group !== undefined) (groups.get(group) ?? groups.set(group, []).get(group)!).push(path); } const unit = (path: string): Folder["units"][number] => ({ x: 0, y: 0, z: 0, radius: sizes.get(path)!, file: path });
  const folder = (path: string, units: Folder["units"], files: number): Folder => ({ path, name: "", radius: 0, files, units, ties: [] });
  return folder("", [...[...groups].map(([name, paths]): Folder["units"][number] => ({ x: 0, y: 0, z: 0, radius: 0, folder: folder(name, paths.map(unit), paths.length) })), ...own.filter(path => !groupOf.has(path)).map(unit)], own.length);
}
interface Fold { folder: Folder; parent: number; height: number; from: number; to: number; own: number[]; inner: number[]; x: number; y: number; z: number; r: number; full: number }

/** The files of a system and its folders, each folder a run of files. */
export class Growth {
  readonly folds: Fold[] = []; readonly paths: string[] = []; readonly home: Int32Array; readonly x: Float64Array; readonly y: Float64Array; readonly z: Float64Array;
  /** How large each file is with the cloud round it. */
  readonly size: Float64Array; private readonly springs: { a: number; b: number; own: number; room: number; rest: number; pull: number; ofA: number; ofB: number; bias: number; up: number }[] = []; private readonly doors: { i: number; x: number; y: number; z: number; pull: number }[] = [];

  front: [number, number, number] = [0, 0.25, 1];
  constructor(readonly root: Folder, ties: readonly Tie[], sizes: ReadonlyMap<string, number>, doors: readonly Door[], startsAt?: ReadonlyMap<string, readonly [number, number, number]>, /** How many folders deep each folder is to count: where that is not to change from day to day, or one number for all. */ heights?: ReadonlyMap<string, number> | number) {
    const spots: number[][] = [], homes: number[] = [];
    const lay = (folder: Folder, parent: number, x: number, y: number, z: number): number => {
      const own = this.folds.length, fold: Fold = { folder, parent, height: 1, from: this.paths.length, to: 0, own: [], inner: [], x: 0, y: 0, z: 0, r: 0, full: 0 }; this.folds.push(fold);
      for (const unit of folder.units) if (unit.file) { fold.own.push(this.paths.length); homes.push(own); this.paths.push(unit.file); spots.push([x + unit.x, y + unit.y, z + unit.z]); }
      for (const unit of folder.units) if (unit.folder) { const inner = lay(unit.folder, own, x + unit.x, y + unit.y, z + unit.z); fold.inner.push(inner); fold.height = Math.max(fold.height, this.folds[inner].height + 1); }
      fold.height = typeof heights === "number" ? heights : heights?.get(folder.path) ?? fold.height; fold.to = this.paths.length; return own;
    };
    lay(root, -1, 0, 0, 0);
    const n = this.paths.length; this.home = Int32Array.from(homes); this.x = new Float64Array(n); this.y = new Float64Array(n); this.z = new Float64Array(n); this.size = Float64Array.from(this.paths, path => sizes.get(path)!);
    this.paths.forEach((path, i) => { const [x, y, z] = startsAt?.get(path) ?? spots[i]; this.x[i] = x; this.y[i] = y; this.z[i] = z; });
    const index = new Map(this.paths.map((path, i) => [path, i])), degree = new Float64Array(n), list = ties.flatMap(({ a, b, count, up }) => { const i = index.get(a), j = index.get(b); if (i === undefined || j === undefined || i === j) return []; degree[i]++; degree[j]++; return [{ i, j, count, up }]; });
    for (const { i, j, count, up } of list) this.springs.push({ a: i, b: j, own: this.size[i] + this.size[j], room: this.between(i, j) + GROW.apart, rest: this.size[i] + this.size[j] + this.between(i, j) + GROW.gap / (1 + GROW.coupling * Math.log2(count)), ofA: this.ends(i, j)[0], ofB: this.ends(i, j)[1], pull: 1 / Math.min(degree[i], degree[j]), bias: degree[i] / (degree[i] + degree[j]), up: Math.sign(up) });
    for (const { file, toward, pull = 1 } of doors) { const i = index.get(file); if (i !== undefined) this.doors.push({ i, x: toward[0], y: toward[1], z: toward[2], pull }); }
  }

  private skin(height: number): number { return !height ? 0 : skinAt(height) + GROW.air / 2 * (1 + GROW.airier * (height - 1)); }
  /** The two folders, or files where it is -1, that a line between two files leads from and to. */
  private ends(i: number, j: number): [number, number] { let a = this.home[i], b = this.home[j], ofA = -1, ofB = -1; while (a !== b) { if (b < 0 || a > b) { ofA = a; a = this.folds[a].parent; } else { ofB = b; b = this.folds[b].parent; } } return [ofA, ofB]; }
  /** The room that the skins between two files need. */
  between(i: number, j: number): number {
    const [a, b] = this.ends(i, j); return this.skin(a < 0 ? 0 : this.folds[a].height) + this.skin(b < 0 ? 0 : this.folds[b].height);
  }

  /**
   * So many steps, from as warm as `heat` down to rest. Who could come to stand too close to whom is written down for some
   * steps ahead, and asked anew once anything has moved far enough for that list to be wrong; and what pushes from afar
   * changes slowly, so it is worked out every fourth step. That is what makes ten thousand files possible (2026-12-31).
   */
  run(steps = GROW.steps, heat = 1): this {
    const { x, y, z, size, folds, home } = this, n = x.length, zeros = (): Float64Array => new Float64Array(n), vx = zeros(), vy = zeros(), vz = zeros(), px = zeros(), py = zeros(), pz = zeros(), qx = zeros(), qy = zeros(), qz = zeros(), bx = zeros(), by = zeros(), bz = zeros();
    const hits = new Int32Array(n), astray = new Int32Array(n), outer = new Int32Array(n), whole = new Float64Array(folds.length * 7), net = new Float64Array(folds.length * 3), { apart } = GROW, last = Math.round(steps * 0.2), heights = Float64Array.from(folds, fold => this.skin(fold.height));
    const chainOf = folds.map((_, at) => { const chain: number[] = []; for (let up = at; up >= 0; up = folds[up].parent) chain.push(up); return chain; }), near = new Near(this, heights);
    for (let step = 0; step < steps; step++) {
      const cold = step >= steps - last, alpha = cold ? 0 : heat * Math.pow(0.03, step / (steps - last)); this.measure(); whole.fill(0); px.fill(0); py.fill(0); pz.fill(0); hits.fill(0); astray.fill(0); outer.fill(-1);
      if (alpha > 0 && step % 4 === 0) push(x, y, z, qx, qy, qz);
      near.refresh(cold ? 3 : 8);
      { const { count, first, second, room, ofFirst, ofSecond } = near; for (let k = 0; k < count; k++) {
        const i = first[k], j = second[k], dx = x[i] - x[j], dy = y[i] - y[j], dz = z[i] - z[j], between = room[k], both = size[i] + size[j], least = both + apart + between, d2 = dx * dx + dy * dy + dz * dz || 1e-6; if (d2 >= least * least) continue;
        const d = Math.sqrt(d2), share = 0.5 * (least - d) / d, sx = dx * share, sy = dy * share, sz = dz * share, a = ofFirst[k], b = ofSecond[k];
        px[i] += sx; py[i] += sy; pz[i] += sz; px[j] -= sx; py[j] -= sy; pz[j] -= sz; hits[i]++; hits[j]++;
        // What pushes a file from without its folder pushes the folder: the outermost one that is pushed at all.
        if (a >= 0) { if (outer[i] < 0 || a < outer[i]) { outer[i] = a; bx[i] = by[i] = bz[i] = 0; } if (a === outer[i]) { bx[i] += sx; by[i] += sy; bz[i] += sz; } }
        if (b >= 0) { if (outer[j] < 0 || b < outer[j]) { outer[j] = b; bx[j] = by[j] = bz[j] = 0; } if (b === outer[j]) { bx[j] -= sx; by[j] -= sy; bz[j] -= sz; } }
        if (between && d < both + 0.4 * between) { astray[i]++; astray[j]++; }
      } }
      for (let i = 0; i < n; i++) {
        const xi = x[i], yi = y[i], zi = z[i];
        // One that has strayed among another folder's files cannot be pushed out, since they push from all sides: it goes home.
        if (astray[i] > 2) { const f = folds[home[i]], k = 0.12; px[i] = (f.x - xi) * k; py[i] = (f.y - yi) * k; pz[i] = (f.z - zi) * k; hits[i] = 1; }
        if (outer[i] >= 0) { const w = 7 * outer[i]; whole[w + 3] += bx[i]; whole[w + 4] += by[i]; whole[w + 5] += bz[i]; whole[w + 6]++; }
        if (!alpha) continue;
        const much = GROW.charge * alpha * 0.1; vx[i] += qx[i] * much; vy[i] += qy[i] * much; vz[i] += qz[i] * much;
        // A folder draws its own together, but no closer than they fill a ball; the nearer the folder, the harder.
        let hard = GROW.gather * alpha; for (const at of chainOf[home[i]]) { const f = folds[at], dx = f.x - xi, dy = f.y - yi, dz = f.z - zi, d2 = dx * dx + dy * dy + dz * dz; if (d2 > f.full * f.full) { const k = hard * (1 - f.full / Math.sqrt(d2)); vx[i] += dx * k; vy[i] += dy * k; vz[i] += dz * k; } hard *= GROW.outer; }
        const down = GROW.gravity * alpha; vx[i] -= xi * down; vy[i] -= yi * down * GROW.level; vz[i] -= zi * down;
      }
      // Two that use one another may come nearer than two that do not, and as near as they are used together.
      for (const { a, b, own, room, rest } of this.springs) { const dx = x[a] - x[b], dy = y[a] - y[b], dz = z[a] - z[b], d2 = dx * dx + dy * dy + dz * dz, far = own + room; if (d2 >= far * far) continue; const d = Math.sqrt(d2) || 1e-6, less = 0.5 * (far - Math.max(d, rest)) / d; px[a] -= dx * less; py[a] -= dy * less; pz[a] -= dz * less; px[b] += dx * less; py[b] += dy * less; pz[b] += dz * less; if (d >= rest) { hits[a]--; hits[b]--; } }
      if (alpha && GROW.clear) for (let f = 0; f < folds.length; f++) {
        const F = folds[f]; if (F.own.length + F.inner.length < GROW.from) continue; const P = F.parent >= 0 ? folds[F.parent] : null; let ux = P ? P.x - F.x : this.front[0], uy = P ? P.y - F.y : this.front[1], uz = P ? P.z - F.z : this.front[2]; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
        const rho = GROW.wide * F.full, push = (X: number, Y: number, Z: number, r: number): [number, number, number] | null => { const dx = X - F.x, dy = Y - F.y, dz = Z - F.z, t = dx * ux + dy * uy + dz * uz; if (t < -rho) return null; const along = Math.min(0, t), rx = dx - ux * (t - along), ry = dy - uy * (t - along), rz = dz - uz * (t - along), d = Math.hypot(rx, ry, rz) || 1e-3, need = rho + r; if (d >= need) return null; const k = GROW.clear * alpha * (need - d) / d; return [rx * k, ry * k, rz * k]; };
        for (const i of F.own) { const p = push(x[i], y[i], z[i], size[i]); if (p) { vx[i] += p[0]; vy[i] += p[1]; vz[i] += p[2]; } }
        for (const g of F.inner) { const G = folds[g], p = push(G.x, G.y, G.z, 0.8 * G.r); if (p) for (let i = G.from; i < G.to; i++) { vx[i] += p[0]; vy[i] += p[1]; vz[i] += p[2]; } }
      }
      for (let i = 0; i < n; i++) if (hits[i] > 1) { const less = 1.6 / hits[i]; px[i] *= less; py[i] *= less; pz[i] *= less; }
      if (alpha) {
        for (const { a, b, ofA, ofB, rest, pull, bias, up } of this.springs) { const dx = x[b] - x[a], dy = y[b] - y[a], dz = z[b] - z[a], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, k = (d - rest) / d * alpha * GROW.spring * pull, own = ofB < 0 ? 1 : 1 - GROW.body, own2 = ofA < 0 ? 1 : 1 - GROW.body; vx[b] -= dx * k * bias * own; vy[b] -= dy * k * bias * own; vz[b] -= dz * k * bias * own; vx[a] += dx * k * (1 - bias) * own2; vy[a] += dy * k * (1 - bias) * own2; vz[a] += dz * k * (1 - bias) * own2;
          if (ofB >= 0) { const w = 7 * ofB, less = -k * GROW.body * 0.5; whole[w] += dx * less; whole[w + 1] += dy * less; whole[w + 2] += dz * less; } if (ofA >= 0) { const w = 7 * ofA, less = k * GROW.body * 0.5; whole[w] += dx * less; whole[w + 1] += dy * less; whole[w + 2] += dz * less; }
          // What uses something stands above it.
          if (up) { const low = 0.35 * rest - up * (y[a] - y[b]); if (low > 0) { const lift = up * GROW.above * alpha * low * Math.min(1, pull * 3); vy[a] += lift * (1 - bias); vy[b] -= lift * bias; } } }
        for (const { i, x: dx, y: dy, z: dz, pull } of this.doors) { const k = GROW.door * pull * alpha; vx[i] += dx * k; vy[i] += dy * k; vz[i] += dz * k; }
      }
      // A folder that is pulled or pushed goes with all that is in it, and no faster than a file: a small one that found
      // itself inside a large one was thrown out as far as all of it together pushed.
      net.fill(0);
      for (let f = 1; f < folds.length; f++) {
        const w = 7 * f, { from, to, parent } = folds[f], pull = 1.6 / Math.sqrt(to - from), ax = whole[w] * pull, ay = whole[w + 1] * pull, az = whole[w + 2] * pull, speed = Math.sqrt(ax * ax + ay * ay + az * az), less = speed > 3 ? 3 / speed : 1;
        const mean = whole[w + 6] ? 0.5 / whole[w + 6] : 0, much = mean * Math.min(1, GROW.fast / (1e-9 + mean * Math.sqrt(whole[w + 3] ** 2 + whole[w + 4] ** 2 + whole[w + 5] ** 2))), mx = whole[w + 3] * much, my = whole[w + 4] * much, mz = whole[w + 5] * much;
        if (speed || mean) for (let i = from; i < to; i++) { vx[i] += ax * less; vy[i] += ay * less; vz[i] += az * less; px[i] += mx; py[i] += my; pz[i] += mz; }
        net[3 * parent] += mx * (to - from); net[3 * parent + 1] += my * (to - from); net[3 * parent + 2] += mz * (to - from);
      }
      // What pushes inside a folder does not carry the folder along: without this a large part, pushed off a small one that
      // was drawn after it, went out of the room step by step.
      for (let f = 0; f < folds.length; f++) { const { from, to } = folds[f], w = 3 * f, share = 1 / (to - from); if (net[w] || net[w + 1] || net[w + 2]) for (let i = from; i < to; i++) { px[i] -= net[w] * share; py[i] -= net[w + 1] * share; pz[i] -= net[w + 2] * share; } }
      let most = 0; for (let i = 0; i < n; i++) { vx[i] *= 0.6; vy[i] *= 0.6; vz[i] *= 0.6; const speed = Math.sqrt(vx[i] ** 2 + vy[i] ** 2 + vz[i] ** 2), less = speed > GROW.fast ? GROW.fast / speed : 1, dx = vx[i] * less + px[i], dy = vy[i] * less + py[i], dz = vz[i] * less + pz[i], d2 = dx * dx + dy * dy + dz * dz; x[i] += dx; y[i] += dy; z[i] += dz; if (d2 > most) most = d2; }
      near.moved(Math.sqrt(most));
    }
    return this;
  }

  /** Where each folder is by now, how far it reaches, and how large a ball its files would fill. */
  measure(): void {
    const { x, y, z, size, folds } = this;
    // From the innermost out, each folder's sums are its own files' and those of the folders in it.
    for (let k = folds.length - 1; k >= 0; k--) {
      const f = folds[k]; let sx = 0, sy = 0, sz = 0; const n = f.to - f.from; for (const i of f.own) { sx += x[i]; sy += y[i]; sz += z[i]; } for (const inner of f.inner) { const g = folds[inner], m = g.to - g.from; sx += g.x * m; sy += g.y * m; sz += g.z * m; }
      f.x = sx / n; f.y = sy / n; f.z = sz / n; if (!f.full) { let full = 0; for (let i = f.from; i < f.to; i++) full += (size[i] + 1.6 * GROW.apart + 1.2 * f.height) ** 3; f.full = Math.cbrt(full / GROW.full); if (GROW.clear && f.own.length + f.inner.length >= GROW.from) f.full *= Math.cbrt(1 + 2.2 * GROW.wide ** 3 + 1.1 * GROW.wide ** 2); }
      let far = 0; for (let i = f.from; i < f.to; i++) { const dx = x[i] - f.x, dy = y[i] - f.y, dz = z[i] - f.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) + size[i]; if (d > far) far = d; } f.r = far;
    }
  }

  /** How many pairs of files stand too close, for their own size and the skins between them, by more than a tenth; and by how much at most. */
  tooClose(): { pairs: number; most: number } {
    this.measure(); const { x, y, z, size } = this, near = new Near(this, Float64Array.from(this.folds, fold => this.skin(fold.height))); near.refresh(); let pairs = 0, most = 0;
    for (let k = 0; k < near.count; k++) { const i = near.first[k], j = near.second[k], need = size[i] + size[j] + near.room[k], d = Math.hypot(x[i] - x[j], y[i] - y[j], z[i] - z[j]); if (d < 0.9 * need) { pairs++; most = Math.max(most, 1 - d / need); } } return { pairs, most };
  }

  /** The middle of the ball round what is in a folder, and that ball's radius. */
  middle(which: number): [number, number, number, number] {
    const { x, y, z, size } = this, f = this.folds[which], c = [0, 0, 0]; for (let i = f.from; i < f.to; i++) { c[0] += x[i]; c[1] += y[i]; c[2] += z[i]; } for (const k of [0, 1, 2]) c[k] /= f.to - f.from; let r = 0;
    for (let round = 0; round < 80; round++) { let far = -1, worst = f.from; for (let i = f.from; i < f.to; i++) { const d = Math.hypot(x[i] - c[0], y[i] - c[1], z[i] - c[2]) + size[i]; if (d > far) { far = d; worst = i; } } r = far; const by = 0.5 / (round + 2); c[0] += (x[worst] - c[0]) * by; c[1] += (y[worst] - c[1]) * by; c[2] += (z[worst] - c[2]) * by; }
    return [c[0], c[1], c[2], r];
  }

  /** Writes the places back into the folders: each about the middle of the ball round what is in it. */
  write(): Folder {
    const { x, y, z } = this, middles = this.folds.map((f, i) => { const [cx, cy, cz, r] = this.middle(i); return { c: [cx, cy, cz], r: r + skinAt(f.height) }; });
    const at = new Map(this.paths.map((path, i) => [path, i]));
    const write = (which: number): void => { const { folder } = this.folds[which], { c, r } = middles[which]; folder.radius = r; let next = 0; for (const unit of folder.units) { if (unit.file) { const i = at.get(unit.file)!; unit.x = x[i] - c[0]; unit.y = y[i] - c[1]; unit.z = z[i] - c[2]; } else { const inner = this.folds[which].inner[next++], m = middles[inner]; unit.x = m.c[0] - c[0]; unit.y = m.c[1] - c[1]; unit.z = m.c[2] - c[2]; unit.radius = m.r; write(inner); } } };
    write(0); return this.root;
  }
}

/** A few things that stand together, folder or files, as one ball: what a search for neighbours goes through in place of them all. */
interface Clump { x: number; y: number; z: number; r: number; fold: number; files: Int32Array | null; parts: Clump[] | null }
/**
 * Which files could come to stand too close to one another, with the room that the skins between the two take, and the
 * outermost folder of each that does not hold the other. Found folder by folder, since that room is the same for all files of
 * two folders; and kept until something has moved far enough for the list to be wrong.
 */
class Near {
  count = 0; first = new Int32Array(1024); second = new Int32Array(1024); room = new Float32Array(1024); ofFirst = new Int32Array(1024); ofSecond = new Int32Array(1024);
  private slack = 0; private age = 0; private readonly margin = 14;
  constructor(private readonly growth: Growth, private readonly skins: Float64Array) {}
  /** Says how far the farthest has moved, so that the list knows when it may be wrong. */
  moved(by: number): void { this.slack -= 2 * by; }
  /** Finds them anew, if need be. While all is still on its way a list is good for `patience` steps, whatever moves: who is missed is met a few steps later. */
  refresh(patience = 0): void { if (this.count && (this.slack > 0 || ++this.age < patience)) return; this.slack = this.margin; this.age = 0; this.count = 0; this.within(this.clump(0)); }
  private clump(at: number): Clump {
    const { growth } = this, fold = growth.folds[at], parts = fold.inner.map(inner => this.clump(inner)); if (fold.own.length) parts.push(this.split(Int32Array.from(fold.own), parts.length === 0 ? at : -1));
    return parts.length === 1 && parts[0].fold === at ? parts[0] : { x: fold.x, y: fold.y, z: fold.z, r: fold.r, fold: at, files: null, parts };
  }
  /** Files of one folder, halved along their longest side until few are together. */
  private split(files: Int32Array, fold: number): Clump {
    const { x, y, z, size } = this.growth, low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity]; for (const i of files) { const p = [x[i], y[i], z[i]]; for (let k = 0; k < 3; k++) { if (p[k] < low[k]) low[k] = p[k]; if (p[k] > high[k]) high[k] = p[k]; } }
    const mid = [0, 1, 2].map(k => (low[k] + high[k]) / 2); let r = 0; for (const i of files) { const d = Math.sqrt((x[i] - mid[0]) ** 2 + (y[i] - mid[1]) ** 2 + (z[i] - mid[2]) ** 2) + size[i]; if (d > r) r = d; }
    const clump: Clump = { x: mid[0], y: mid[1], z: mid[2], r, fold, files, parts: null }; if (files.length <= 10) return clump;
    const wide = high.map((v, k) => v - low[k]), axis = [x, y, z][wide.indexOf(Math.max(...wide))], sorted = files.slice().sort((i, j) => axis[i] - axis[j]), half = files.length >> 1;
    clump.files = null; clump.parts = [this.split(sorted.subarray(0, half), -1), this.split(sorted.subarray(half), -1)]; return clump;
  }
  /** All pairs in one clump: of each two of its parts, and in each of them. */
  private within(clump: Clump): void {
    const { files, parts } = clump; if (files) { for (let a = 0; a < files.length; a++) for (let b = a + 1; b < files.length; b++) this.add(files[a], files[b], 0, -1, -1); return; }
    for (let a = 0; a < parts!.length; a++) { const one = parts![a]; this.within(one); for (let b = a + 1; b < parts!.length; b++) { const two = parts![b]; this.cross(one, two, (one.fold < 0 ? 0 : this.skins[one.fold]) + (two.fold < 0 ? 0 : this.skins[two.fold]), one.fold, two.fold); } }
  }
  private cross(a: Clump, b: Clump, room: number, ofA: number, ofB: number): void {
    const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z, far = a.r + b.r + room + GROW.apart + this.margin; if (dx * dx + dy * dy + dz * dz > far * far) return;
    if (a.files && b.files) { for (const i of a.files) for (const j of b.files) this.add(i, j, room, ofA, ofB); return; }
    if (!a.files && (b.files || a.r >= b.r)) for (const part of a.parts!) this.cross(part, b, room, ofA, ofB); else for (const part of b.parts!) this.cross(a, part, room, ofA, ofB);
  }
  private add(i: number, j: number, room: number, ofA: number, ofB: number): void {
    const { x, y, z, size } = this.growth, dx = x[i] - x[j], dy = y[i] - y[j], dz = z[i] - z[j], far = size[i] + size[j] + room + GROW.apart + this.margin; if (dx * dx + dy * dy + dz * dz > far * far) return;
    if (this.count === this.first.length) { const more = <T extends Int32Array | Float32Array>(old: T): T => { const next = new (old.constructor as new (size: number) => T)(old.length * 2); next.set(old); return next; }; this.first = more(this.first); this.second = more(this.second); this.room = more(this.room); this.ofFirst = more(this.ofFirst); this.ofSecond = more(this.ofSecond); }
    const k = this.count++; this.first[k] = i; this.second[k] = j; this.room[k] = room; this.ofFirst[k] = ofA; this.ofSecond[k] = ofB;
  }
}

/**
 * What pushes every file from afar, each by one over the distance: what is close by itself, and the rest in heaps, the
 * larger the farther off (Barnes and Hut's way). Past `GROW.reach` a file does not push, and a heap no more past twice that.
 */
function push(x: Float64Array, y: Float64Array, z: Float64Array, qx: Float64Array, qy: Float64Array, qz: Float64Array): void {
  const n = x.length, order = Int32Array.from({ length: n }, (_, i) => i), heaps: number[] = [], REACH = GROW.reach ** 2; let low = Infinity, high = -Infinity; for (let i = 0; i < n; i++) { low = Math.min(low, x[i], y[i], z[i]); high = Math.max(high, x[i], y[i], z[i]); }
  // Each heap: its middle, how wide it is, how many files, the first of them, and where the next heap after all of its parts stands.
  const part = new Int32Array(n), build = (from: number, to: number, cx: number, cy: number, cz: number, half: number): void => {
    const at = heaps.length; let mx = 0, my = 0, mz = 0; for (let k = from; k < to; k++) { const i = order[k]; mx += x[i]; my += y[i]; mz += z[i]; } const m = to - from; heaps.push(mx / m, my / m, mz / m, (2 * half) ** 2, m, from, 0, 0);
    if (m > 8 && half > 1e-3) { const counts = new Int32Array(9), octant = (i: number): number => (x[i] > cx ? 1 : 0) | (y[i] > cy ? 2 : 0) | (z[i] > cz ? 4 : 0); for (let k = from; k < to; k++) counts[octant(order[k]) + 1]++; for (let o = 0; o < 8; o++) counts[o + 1] += counts[o]; const starts = counts.slice(); for (let k = from; k < to; k++) part[from + starts[octant(order[k])]++] = order[k]; for (let k = from; k < to; k++) order[k] = part[k];
      heaps[at + 7] = 1; for (let o = 0; o < 8; o++) if (counts[o + 1] > counts[o]) build(from + counts[o], from + counts[o + 1], cx + (o & 1 ? half : -half) / 2, cy + (o & 2 ? half : -half) / 2, cz + (o & 4 ? half : -half) / 2, half / 2); }
    heaps[at + 6] = heaps.length;
  };
  const middle = (low + high) / 2; build(0, n, middle, middle, middle, (high - low) / 2 + 1); const all = Float64Array.from(heaps), end = all.length;
  for (let i = 0; i < n; i++) {
    const xi = x[i], yi = y[i], zi = z[i]; let fx = 0, fy = 0, fz = 0;
    for (let at = 0; at < end;) {
      const dx = xi - all[at], dy = yi - all[at + 1], dz = zi - all[at + 2], d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > all[at + 3] * 1.2) { if (d2 < REACH * 4) { const k = all[at + 4] / d2; fx += dx * k; fy += dy * k; fz += dz * k; } at = all[at + 6]; continue; }
      if (!all[at + 7]) { for (let k = all[at + 5], to = k + all[at + 4]; k < to; k++) { const j = order[k]; if (j === i) continue; const ex = xi - x[j], ey = yi - y[j], ez = zi - z[j], e2 = ex * ex + ey * ey + ez * ez || 1e-6; if (e2 < REACH) { const w = 1 / e2; fx += ex * w; fy += ey * w; fz += ez * w; } } at = all[at + 6]; continue; }
      at += 8;
    }
    qx[i] = fx; qy[i] = fy; qz[i] = fz;
  }
}
