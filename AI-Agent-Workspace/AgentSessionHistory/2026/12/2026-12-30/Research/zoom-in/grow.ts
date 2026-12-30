/**
 * @file grow.ts
 * @description Lets the files of a system stand where all that is measured of them pulls and pushes them, with every folder
 * still one body: what uses one another draws near, the nearer the more it is used; what does not keeps its distance; a
 * folder draws its own together; and between two files there is room for every skin that lies between them, so that no skin
 * ever goes through another. It begins from the packing of nest.ts, in which nothing is tangled (a trial, 2026-12-30).
 */
import type { Door, Folder, Unit } from "./nest";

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
  apartByUse: 14
};
/** How far a skin lies outside of what is in it: the more folders it goes round, the farther. */
export const skinAt = (height: number): number => height ? GROW.skin + GROW.thicker * height : 0;

/** A tree with no folders in it: one body for each group of files that belong together by use, and the files that nothing ties beside them. */
export function byUse(own: readonly string[], ties: readonly Tie[], cloudOf: ReadonlyMap<string, number>, sizes: ReadonlyMap<string, number>): Folder {
  const groupOf = new Map<string, string>(), here = new Set(own), beside = new Map(own.map(path => [path, [] as string[]])); for (const { a, b } of ties) if (here.has(a) && here.has(b)) { beside.get(a)!.push(b); beside.get(b)!.push(a); }
  for (const path of own) { const cloud = cloudOf.get(path); if (cloud !== undefined) groupOf.set(path, `use ${cloud}`); }
  for (const path of own) { if (groupOf.has(path) || !beside.get(path)!.length) continue; const queue = [path]; groupOf.set(path, path); for (const at of queue) for (const other of beside.get(at)!) if (!groupOf.has(other)) { groupOf.set(other, path); queue.push(other); } }
  const groups = Map.groupBy(own.filter(path => groupOf.has(path)), path => groupOf.get(path)!), unit = (path: string): Folder["units"][number] => ({ x: 0, y: 0, z: 0, radius: sizes.get(path)!, file: path });
  const folder = (path: string, units: Folder["units"], files: number): Folder => ({ path, name: "", radius: 0, files, units, ties: [] });
  return folder("", [...[...groups].map(([name, paths]): Folder["units"][number] => ({ x: 0, y: 0, z: 0, radius: 0, folder: folder(name, paths.map(unit), paths.length) })), ...own.filter(path => !groupOf.has(path)).map(unit)], own.length);
}
interface Fold { folder: Folder; parent: number; height: number; from: number; to: number; own: number[]; inner: number[]; x: number; y: number; z: number; r: number; full: number }

/** The files of a system and its folders, each folder a run of files. */
export class Growth {
  readonly folds: Fold[] = []; readonly paths: string[] = []; readonly home: Int32Array; readonly x: Float64Array; readonly y: Float64Array; readonly z: Float64Array;
  /** How large each file is with the cloud round it. */
  readonly size: Float64Array; private readonly springs: { a: number; b: number; own: number; room: number; rest: number; pull: number; ofA: number; ofB: number; bias: number; up: number }[] = []; private readonly doors: { i: number; x: number; y: number; z: number; pull: number }[] = [];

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

  /** So many steps, from as warm as `heat` down to rest. */
  run(steps = GROW.steps, heat = 1): this {
    const { x, y, z, size, folds, home } = this, n = x.length, vx = new Float64Array(n), vy = new Float64Array(n), vz = new Float64Array(n), px = new Float64Array(n), py = new Float64Array(n), pz = new Float64Array(n), hits = new Float64Array(n), whole = new Float64Array(folds.length * 7), net = new Float64Array(folds.length * 3), qx = new Float64Array(n), qy = new Float64Array(n), qz = new Float64Array(n);
    const reach2 = GROW.reach ** 2, stack = new Int32Array(folds.length + 8), last = Math.round(steps * 0.2);
    for (let step = 0; step < steps; step++) {
      const cold = step >= steps - last, alpha = cold ? 0 : heat * Math.pow(0.03, step / (steps - last)); this.measure(); whole.fill(0); px.fill(0); py.fill(0); pz.fill(0); hits.fill(0);
      // What pushes from afar changes slowly: it is worked out anew every third step.
      const far = alpha > 0 && step % 3 === 0; if (far) { qx.fill(0); qy.fill(0); qz.fill(0); }
      for (let i = 0; i < n; i++) {
        const xi = x[i], yi = y[i], zi = z[i], own = size[i] + GROW.apart; let fx = 0, fy = 0, fz = 0, cx = 0, cy = 0, cz = 0, hit = 0, astray = 0, bx = 0, by1 = 0, bz = 0, outer = 0;
        let side1 = -1; const meet = (j: number, room: number): void => {
          const dx = xi - x[j], dy = yi - y[j], dz = zi - z[j], d2 = dx * dx + dy * dy + dz * dz || 1e-6, least = own + room + size[j];
          if (d2 < least * least) { const d = Math.sqrt(d2), by = 0.5 * (least - d) / d; cx += dx * by; cy += dy * by; cz += dz * by; hit++; if (side1 >= 0) { if (outer !== side1) { outer = side1; bx = by1 = bz = 0; } bx += dx * by; by1 += dy * by; bz += dz * by; } if (room && d < own + 0.4 * room + size[j] - GROW.apart) astray++; }
          if (far && d2 < reach2) { const k = 1 / d2; fx += dx * k; fy += dy * k; fz += dz * k; }
        };
        // Outward from its own folder, each folder's other things: a folder far enough off is one heavy thing.
        for (let at = home[i], inside = -1; at >= 0; inside = at, at = folds[at].parent) {
          const fold = folds[at], mine = inside < 0 ? 0 : this.skin(folds[inside].height); side1 = inside; for (const j of fold.own) if (j !== i) meet(j, mine);
          for (const inner of fold.inner) {
            if (inner === inside) continue; const theirs = mine + this.skin(folds[inner].height); let top = 0; stack[top++] = inner;
            while (top) { const f = folds[stack[--top]], dx = xi - f.x, dy = yi - f.y, dz = zi - f.z, d2 = dx * dx + dy * dy + dz * dz, near = f.r + own + theirs;
              if (d2 > near * near && (!far || d2 > 2.2 * f.r * f.r)) { if (far && d2 < reach2 * 4) { const k = (f.to - f.from) / d2; fx += dx * k; fy += dy * k; fz += dz * k; } continue; }
              for (const j of f.own) meet(j, theirs); for (const deeper of f.inner) stack[top++] = deeper; }
          }
        }
        // One that has strayed among another folder's files cannot be pushed out, since they push from all sides: it goes home.
        if (astray > 2) { const f = folds[home[i]], k = 0.12; cx = (f.x - xi) * k; cy = (f.y - yi) * k; cz = (f.z - zi) * k; hit = 1; }
        px[i] = cx; py[i] = cy; pz[i] = cz; hits[i] = hit;
        // What pushes a file from without its folder pushes the folder.
        if (bx || by1 || bz) { const w = 7 * outer; whole[w + 3] += bx; whole[w + 4] += by1; whole[w + 5] += bz; whole[w + 6]++; }
        if (far) { qx[i] = fx; qy[i] = fy; qz[i] = fz; }
        if (!alpha) continue;
        const push = GROW.charge * alpha * 0.1; vx[i] += qx[i] * push; vy[i] += qy[i] * push; vz[i] += qz[i] * push;
        // A folder draws its own together, but no closer than they fill a ball; the nearer the folder, the harder.
        let hard = GROW.gather * alpha; for (let at = home[i]; at >= 0; at = folds[at].parent, hard *= GROW.outer) { const f = folds[at], dx = f.x - xi, dy = f.y - yi, dz = f.z - zi, d = Math.hypot(dx, dy, dz); if (d > f.full) { const k = hard * (d - f.full) / d; vx[i] += dx * k; vy[i] += dy * k; vz[i] += dz * k; } }
        const down = GROW.gravity * alpha; vx[i] -= xi * down; vy[i] -= yi * down * GROW.level; vz[i] -= zi * down;
      }
      // Two that use one another may come nearer than two that do not, and as near as they are used together.
      for (const { a, b, own, room, rest } of this.springs) { const dx = x[a] - x[b], dy = y[a] - y[b], dz = z[a] - z[b], d = Math.hypot(dx, dy, dz) || 1e-6; if (d >= own + room) continue; const by = 0.5 * (own + room - Math.max(d, rest)) / d; px[a] -= dx * by; py[a] -= dy * by; pz[a] -= dz * by; px[b] += dx * by; py[b] += dy * by; pz[b] += dz * by; if (d >= rest) { hits[a]--; hits[b]--; } }
      for (let i = 0; i < n; i++) if (hits[i] > 1) { const less = 1.6 / hits[i]; px[i] *= less; py[i] *= less; pz[i] *= less; }
      if (alpha) {
        for (const { a, b, ofA, ofB, rest, pull, bias, up } of this.springs) { const dx = x[b] - x[a], dy = y[b] - y[a], dz = z[b] - z[a], d = Math.hypot(dx, dy, dz) || 1e-6, k = (d - rest) / d * alpha * GROW.spring * pull, own = ofB < 0 ? 1 : 1 - GROW.body, own2 = ofA < 0 ? 1 : 1 - GROW.body; vx[b] -= dx * k * bias * own; vy[b] -= dy * k * bias * own; vz[b] -= dz * k * bias * own; vx[a] += dx * k * (1 - bias) * own2; vy[a] += dy * k * (1 - bias) * own2; vz[a] += dz * k * (1 - bias) * own2;
          if (ofB >= 0) { const w = 7 * ofB, by = -k * GROW.body * 0.5; whole[w] += dx * by; whole[w + 1] += dy * by; whole[w + 2] += dz * by; } if (ofA >= 0) { const w = 7 * ofA, by = k * GROW.body * 0.5; whole[w] += dx * by; whole[w + 1] += dy * by; whole[w + 2] += dz * by; }
          // What uses something stands above it.
          if (up) { const low = 0.35 * rest - up * (y[a] - y[b]); if (low > 0) { const lift = up * GROW.above * alpha * low * Math.min(1, pull * 3); vy[a] += lift * (1 - bias); vy[b] -= lift * bias; } } }
        for (const { i, x: dx, y: dy, z: dz, pull } of this.doors) { const k = GROW.door * pull * alpha; vx[i] += dx * k; vy[i] += dy * k; vz[i] += dz * k; }
      }
      // A folder that is pulled or pushed goes with all that is in it, and no faster than a file: a small one that found
      // itself inside a large one was thrown out as far as all of it together pushed.
      net.fill(0);
      for (let f = 1; f < folds.length; f++) {
        const w = 7 * f, { from, to, parent } = folds[f], pull = 1.6 / Math.sqrt(to - from), [ax, ay, az] = [whole[w] * pull, whole[w + 1] * pull, whole[w + 2] * pull], speed = Math.hypot(ax, ay, az), less = speed > 3 ? 3 / speed : 1;
        const mean = whole[w + 6] ? 0.5 / whole[w + 6] : 0, push = mean * Math.min(1, GROW.fast / (1e-9 + mean * Math.hypot(whole[w + 3], whole[w + 4], whole[w + 5]))), [bx, by, bz] = [whole[w + 3] * push, whole[w + 4] * push, whole[w + 5] * push];
        for (let i = from; i < to; i++) { vx[i] += ax * less; vy[i] += ay * less; vz[i] += az * less; px[i] += bx; py[i] += by; pz[i] += bz; }
        net[3 * parent] += bx * (to - from); net[3 * parent + 1] += by * (to - from); net[3 * parent + 2] += bz * (to - from);
      }
      // What pushes inside a folder does not carry the folder along: without this a large part, pushed off a small one that
      // was drawn after it, went out of the room step by step.
      for (let f = 0; f < folds.length; f++) { const { from, to } = folds[f], w = 3 * f, share = 1 / (to - from); if (net[w] || net[w + 1] || net[w + 2]) for (let i = from; i < to; i++) { px[i] -= net[w] * share; py[i] -= net[w + 1] * share; pz[i] -= net[w + 2] * share; } }
      for (let i = 0; i < n; i++) { const speed = Math.hypot(vx[i] *= 0.6, vy[i] *= 0.6, vz[i] *= 0.6), less = speed > GROW.fast ? GROW.fast / speed : 1; x[i] += vx[i] * less + px[i]; y[i] += vy[i] * less + py[i]; z[i] += vz[i] * less + pz[i]; }
    }
    return this;
  }

  /** Where each folder is by now, how far it reaches, and how large a ball its files would fill. */
  measure(): void {
    const { x, y, z, size } = this;
    for (const f of this.folds) { let sx = 0, sy = 0, sz = 0, full = 0; const n = f.to - f.from; for (let i = f.from; i < f.to; i++) { sx += x[i]; sy += y[i]; sz += z[i]; full += (size[i] + 1.6 * GROW.apart + 1.2 * f.height) ** 3; } f.x = sx / n; f.y = sy / n; f.z = sz / n; f.full = Math.cbrt(full / GROW.full); let r = 0; for (let i = f.from; i < f.to; i++) r = Math.max(r, Math.hypot(x[i] - f.x, y[i] - f.y, z[i] - f.z) + size[i]); f.r = r; }
  }

  /** How many pairs of files stand too close, for their own size and the skins between them, by more than a tenth; and by how much at most. */
  tooClose(): { pairs: number; most: number } {
    let pairs = 0, most = 0; const { x, y, z, size } = this; for (let i = 0; i < x.length; i++) for (let j = i + 1; j < x.length; j++) { const d = Math.hypot(x[i] - x[j], y[i] - y[j], z[i] - z[j]), own = size[i] + size[j]; if (d > own + 60) continue; const need = own + this.between(i, j); if (d < 0.9 * need) { pairs++; most = Math.max(most, 1 - d / need); } } return { pairs, most };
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
    const write = (which: number): void => { const { folder } = this.folds[which], { c, r } = middles[which]; folder.radius = r; let next = 0; for (const unit of folder.units as Unit[]) { if (unit.file) { const i = at.get(unit.file)!; unit.x = x[i] - c[0]; unit.y = y[i] - c[1]; unit.z = z[i] - c[2]; } else { const inner = this.folds[which].inner[next++], m = middles[inner]; unit.x = m.c[0] - c[0]; unit.y = m.c[1] - c[1]; unit.z = m.c[2] - c[2]; unit.radius = m.r; write(inner); } } };
    write(0); return this.root;
  }
}
