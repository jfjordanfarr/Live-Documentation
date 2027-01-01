// The ways to stand the same files: today's, today's with a clearing as one more term, a bowl, a hollow ball, and galleries.
import { Growth, GROW, skinAt } from "./grow-clear";
import { foldsOf, type Building, type Fold } from "./building";
export type V = [number, number, number];
export interface Laid { at: Float64Array; folds: Fold[]; /** Each folder's middle and how far it reaches with its skin. */ mid: V[]; r: number[]; /** Where one comes from, as seen from the folder's middle. */ mouth: V[]; /** The middle of its clearing, where it has one. */ clearing: (V | null)[]; /** Ways from folder to folder that are drawn as passages. */ ways: [number, number, number][]; ms: number }
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a: V, b: V, k = 1): V => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]], dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a: V): number => Math.hypot(...a), unit = (a: V): V => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const pad = (height: number): number => !height ? 0 : skinAt(height) + GROW.air / 2 * (1 + GROW.airier * (height - 1));
/** The ball round each folder, as the product finds it. */
export function balls(at: Float64Array, b: Building, folds: Fold[]): { mid: V[]; r: number[] } {
  const mid: V[] = [], r: number[] = []; const size = b.files.map(f => f.r + f.halo);
  for (const f of folds) { const c: V = [0, 0, 0]; for (const i of f.all) for (let k = 0; k < 3; k++) c[k] += at[3 * i + k] / f.all.length; let far = 0; for (let round = 0; round < 60; round++) { let worst = f.all[0]; far = 0; for (const i of f.all) { const d = Math.hypot(at[3 * i] - c[0], at[3 * i + 1] - c[1], at[3 * i + 2] - c[2]) + size[i]; if (d > far) { far = d; worst = i; } } for (let k = 0; k < 3; k++) c[k] += (at[3 * worst + k] - c[k]) * 0.5 / (round + 2); } mid.push(c); r.push(far + skinAt(f.height)); }
  return { mid, r };
}
const towardHolder = (mid: V[], folds: Fold[]): V[] => folds.map((f, i) => f.parent < 0 ? unit([0.35, 0.3, 1]) : unit(sub(mid[f.parent], mid[i])));
/** Today's layout by the product's own code; with `clear` the same with a clearing in each folder. */
export function today(b: Building, clear = 0, wide = 0.5): Laid {
  const t0 = performance.now(); GROW.clear = clear; GROW.wide = wide; const nest = b.nest(), folds = foldsOf(b, nest), grown = new Growth(nest, b.ties, new Map(b.files.map(f => [f.path, f.r + f.halo])), b.doors); grown.front = unit([0.35, 0.3, 1]); grown.run(); GROW.clear = 0;
  const index = new Map(b.files.map((f, i) => [f.path, i])), at = new Float64Array(3 * b.files.length); grown.paths.forEach((p, k) => { const i = index.get(p)!; at[3 * i] = grown.x[k]; at[3 * i + 1] = grown.y[k]; at[3 * i + 2] = grown.z[k]; });
  const ms = performance.now() - t0; return asLaid(b, folds, at, ms);
}
export function asLaid(b: Building, folds: Fold[], at: Float64Array, ms = 0): Laid { const { mid, r } = balls(at, b, folds); return { at, folds, mid, r, mouth: towardHolder(mid, folds), clearing: folds.map(() => null), ways: [], ms }; }

/** How strongly the things of a folder are tied to one another. */
function tiesWithin(b: Building, f: Fold, folds: Fold[]): { owner: Map<number, number>; ties: [number, number, number][]; weight: number[] } {
  const owner = new Map<number, number>(); f.own.forEach((i, k) => owner.set(i, k)); f.inner.forEach((g, k) => { for (const i of folds[g].all) owner.set(i, f.own.length + k); });
  const sum = new Map<string, number>(), weight = [...f.own, ...f.inner].map(() => 0); for (const [i, a] of owner) for (const j of b.files[i].uses) { const c = owner.get(j); if (c === undefined || c === a) { if (c === undefined) weight[a] += 0.2; continue; } weight[c] += 1; const key = a < c ? `${a},${c}` : `${c},${a}`; sum.set(key, (sum.get(key) ?? 0) + 1); }
  return { owner, ties: [...sum].map(([k, n]) => { const [x, y] = k.split(",").map(Number); return [x, y, Math.log2(1 + n)]; }), weight };
}
export interface BowlShape { /** How far round and how far up and down its wall goes, in degrees to each side. */ round: number; up: number; down: number; /** Rows one behind another at most. */ rows: number; /** Spread over all of it, so that the wall closes. */ even?: boolean }
export const DISH: BowlShape = { round: 88, up: 52, down: 34, rows: 3 }, BOWL: BowlShape = { round: 150, up: 90, down: 90, rows: 1 }, HOLLOW: BowlShape = { round: 180, up: 90, down: 90, rows: 1, even: true };
/**
 * A folder is a wall round a clearing, open to where one comes from. What is used most in it stands straight ahead and in the
 * front row; what uses one another stands side by side; folders in it stand in the same wall with their mouths to the clearing.
 */
/** Bodies packed as today: each from where it stood, drawn to what it is tied to, pushed off what it touches. */
function solid(things: { r: number; room: number }[], from: V[], ties: [number, number, number][], grown: number): V[] {
  const p = from.map(q => [q[0] * grown, q[1] * grown, q[2] * grown] as V), m = p.length; for (let s = 0; s < 260; s++) { const heat = Math.max(0, 1 - s / 200), move: V[] = p.map(q => [-q[0] * 0.02 * heat, -q[1] * 0.03 * heat, -q[2] * 0.02 * heat]), hits = p.map(() => 0);
    if (heat) for (const [x, y, w] of ties) { const d = sub(p[y], p[x]), l = len(d) || 1, rest = things[x].r + things[y].r + things[x].room * 0.7 + things[y].room * 0.7; if (l > rest) { const k = 0.06 * heat * Math.min(2, w) * (l - rest) / l; move[x] = add(move[x], d, k); move[y] = add(move[y], d, -k); } }
    for (let x = 0; x < m; x++) for (let y = x + 1; y < m; y++) { const d = sub(p[x], p[y]), l = len(d) || 1e-3, gap = things[x].r + things[y].r + things[x].room + things[y].room - l; if (gap <= 0) continue; move[x] = add(move[x], d, 0.5 * gap / l); move[y] = add(move[y], d, -0.5 * gap / l); hits[x]++; hits[y]++; }
    for (let k = 0; k < m; k++) p[k] = add(p[k], move[k], hits[k] > 2 ? 2 / hits[k] : 1); } return p;
}
export function bowls(b: Building, shape: BowlShape = BOWL, /** Folders with fewer things than this stay as they are today. */ from = 2): Laid {
  const t0 = performance.now(), start = today(b), folds = start.folds, size = b.files.map(f => f.r + f.halo), local: { place: V[]; r: number; mid: V; plain?: boolean }[] = [];
  for (let n = folds.length - 1; n >= 0; n--) {
    const f = folds[n], things = [...f.own.map(i => ({ r: size[i], room: 7, mid: [start.at[3 * i], start.at[3 * i + 1], start.at[3 * i + 2]] as V, height: 0 })), ...f.inner.map(g => ({ r: local[g].r, room: 7 + GROW.air / 2, mid: start.mid[g], height: folds[g].height }))], { ties, weight } = tiesWithin(b, f, folds);
    const m = things.length, big = [...things.map(t => t.r + t.room)].sort((a, c) => c - a);
    if (m === 1) { local[n] = { place: [[0, 0, 0]], r: things[0].r + skinAt(f.height), mid: [0, 0, 0] }; continue; }
    if (m < from) { const place = solid(things, things.map(t => sub(t.mid, start.mid[n])), ties, Math.max(1, Math.cbrt(things.reduce((s, t) => s + t.r ** 3, 0) / things.reduce((s, t, k) => s + (k < f.own.length ? t.r : start.r[f.inner[k - f.own.length]]) ** 3, 0)))); let c: V = [0, 0, 0], reach = 0; for (let round = 0; round < 80; round++) { let w = 0; reach = 0; place.forEach((p, k) => { const d = len(sub(p, c)) + things[k].r; if (d > reach) { reach = d; w = k; } }); c = add(c, sub(place[w], c), 0.5 / (round + 2)); } local[n] = { place: place.map(p => sub(p, c)), r: reach + skinAt(f.height), mid: [0, 0, 0], plain: true }; continue; }
    // Front row: folders and whoever is used most. The others stand behind it, in the gaps.
    const files = things.map((_, k) => k).filter(k => !things[k].height), rows = Math.min(shape.rows, files.length > 90 ? 3 : files.length > 36 ? 2 : 1), row = things.map(() => 0); files.sort((x, y) => weight[y] - weight[x] || x - y).forEach((k, rank) => { row[k] = Math.min(rows - 1, Math.floor(rank * rows / files.length)); });
    const deg = Math.PI / 180, sr = 2 * shape.round * deg * (Math.sin(shape.up * deg) + Math.sin(shape.down * deg)), pitch = 2.2 * Math.max(...files.map(k => things[k].r), 1) + 8;
    const need = (R: number): number => things.reduce((s, t, k) => s + ((t.r + t.room) / (R + t.r + row[k] * pitch)) ** 2 * Math.PI / 0.62 * (rows > 1 && !t.height ? 1.35 / rows : 1), 0); let R = Math.max(big[0] * 0.55, 12); while (need(R) > sr) R *= 1.05;
    const dir: V[] = things.map((t, k) => { const q = sub(t.mid, start.mid[n]); const d = unit([q[0] + 0.01 * (k + 1), q[1], -Math.abs(q[2]) - 0.3 * start.r[n]]); return d; }), hold = (d: V): V => { const el = Math.asin(Math.max(-1, Math.min(1, d[1]))), az = Math.atan2(d[0], -d[2]), e = Math.max(-shape.down * deg, Math.min(shape.up * deg, el)), a = Math.max(-shape.round * deg, Math.min(shape.round * deg, az)); return [Math.cos(e) * Math.sin(a), Math.sin(e), -Math.cos(e) * Math.cos(a)]; };
    const most = Math.max(...weight, 1); let worst = 1;
    for (let attempt = 0; attempt < 14 && worst > 0.06; attempt++) {
      if (attempt) R *= 1.07; const far = things.map((t, k) => R + t.r + row[k] * pitch), steps = attempt ? 60 : 220;
      for (let s = 0; s < steps; s++) {
        const heat = attempt ? 0 : 1 - s / steps, spread = shape.even ? 0.9 / m : 0, move: V[] = things.map(() => [0, 0, 0]), hits = things.map(() => 0);
        if (heat > 0.05) { for (const [x, y, w] of ties) { const d = sub(dir[y], dir[x]), k = 0.05 * heat * w / (1 + Math.sqrt(Math.min(weight[x], weight[y]) + 1)); move[x] = add(move[x], d, k); move[y] = add(move[y], d, -k); }
          things.forEach((_, k) => { const pole: V = [0, 0.06, -1]; move[k] = add(move[k], sub(pole, dir[k]), (shape.even ? 0.03 : 0.10) * heat * Math.sqrt(weight[k] / most)); }); }
        if (spread) for (let x = 0; x < m; x++) for (let y = x + 1; y < m; y++) { const d = sub(dir[x], dir[y]), q = Math.max(0.02, dot(d, d)), k = 0.35 * spread / q; move[x] = add(move[x], d, k); move[y] = add(move[y], d, -k); }
        worst = 0; for (let x = 0; x < m; x++) for (let y = x + 1; y < m; y++) {
          const apart = row[x] !== row[y] && !things[x].height && !things[y].height, least = apart ? 0.60 * (things[x].r + things[y].r + 8) : things[x].r + things[y].r + things[x].room + things[y].room; const angle = Math.sqrt(far[x] * far[y]), dx = dir[x][0] - dir[y][0], dy = dir[x][1] - dir[y][1], dz = dir[x][2] - dir[y][2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) * angle; let gap = least - d;
          if (!apart && far[x] !== far[y]) { const px = add([dir[x][0] * far[x], dir[x][1] * far[x], dir[x][2] * far[x]], dir[y], -far[y]); gap = least - len(px); } if (gap <= 0) continue; worst = Math.max(worst, gap / least); const push = 0.5 * gap / angle / Math.max(1e-3, d / angle); const v: V = d < 1e-6 ? [1e-3 * (x - y), 1e-3, 0] : [dx * push, dy * push, dz * push]; move[x] = add(move[x], v); move[y] = add(move[y], v, -1); hits[x]++; hits[y]++; }
        for (let k = 0; k < m; k++) dir[k] = hold(unit(add(dir[k], move[k], hits[k] > 2 ? 2 / hits[k] : 1)));
      }
    }
    const far = things.map((t, k) => R + t.r + row[k] * pitch), place = dir.map((d, k): V => [d[0] * far[k], d[1] * far[k], d[2] * far[k]]); let c: V = [0, 0, -R * 0.5], reach = 0; for (let round = 0; round < 80; round++) { let w = 0; reach = 0; place.forEach((p, k) => { const d = len(sub(p, c)) + things[k].r; if (d > reach) { reach = d; w = k; } }); c = add(c, sub(place[w], c), 0.5 / (round + 2)); }
    local[n] = { place: place.map(p => sub(p, c)), r: reach + skinAt(f.height), mid: [-c[0], -c[1], -c[2]] };
  }
  // From the outermost in: each folder's mouth, its own +z, is turned to the clearing it stands round, and stays upright.
  const at = new Float64Array(3 * b.files.length), mid: V[] = [], clearing: (V | null)[] = [], mouth: V[] = [];
  const lay = (n: number, m: V, open: V): void => {
    const f = folds[n], plain = local[n].plain, flat = plain ? [0, 0, 1] as V : unit([open[0], Math.max(-0.5, Math.min(0.5, open[1])), open[2]]), z = flat, x = unit(cross([0, 1, 0], z)), y = cross(z, x), out = (p: V): V => [m[0] + x[0] * p[0] + y[0] * p[1] + z[0] * p[2], m[1] + x[1] * p[0] + y[1] * p[1] + z[1] * p[2], m[2] + x[2] * p[0] + y[2] * p[1] + z[2] * p[2]];
    mid[n] = m; mouth[n] = plain ? unit(open) : z; const c = out(local[n].mid); clearing[n] = !plain && f.own.length + f.inner.length > 1 ? c : null;
    f.own.forEach((i, k) => at.set(out(local[n].place[k]), 3 * i)); f.inner.forEach((g, k) => { const p = out(local[n].place[f.own.length + k]); lay(g, p, sub(c, p)); });
  };
  lay(0, [0, 0, 0], unit([0.35, 0.3, 1])); const ms = performance.now() - t0, laid = asLaid(b, folds, at, ms); return { ...laid, mouth, clearing };
}
/** Each folder's own files are a chamber. Chambers are strung along what holds what and along the strongest uses between them, so that a ring of uses is a ring one can go round. */
export function galleries(b: Building): Laid {
  const t0 = performance.now(), start = today(b), folds = start.folds, size = b.files.map(f => f.r + f.halo), N = folds.length, home = new Int32Array(b.files.length), chamber: { place: V[]; r: number }[] = [];
  folds.forEach((f, n) => { for (const i of f.own) home[i] = n; if (!f.own.length) { chamber[n] = { place: [], r: 6 }; return; }
    // The chamber by itself, as today: the product's own forces on these files alone.
    const unitOf = f.own.map(i => ({ x: start.at[3 * i] - start.mid[n][0], y: start.at[3 * i + 1] - start.mid[n][1], z: start.at[3 * i + 2] - start.mid[n][2], radius: size[i], file: b.files[i].path })), names = new Set(unitOf.map(u => u.file)), g = new Growth({ path: f.path, name: "", radius: 0, files: f.own.length, units: unitOf, ties: [] }, b.ties.filter(t => names.has(t.a) && names.has(t.b)), new Map(f.own.map(i => [b.files[i].path, size[i]])), []).run(160, 0.6); g.write(); chamber[n] = { place: g.root.units.map(u => [u.x, u.y, u.z]), r: g.root.radius }; });
  const ties = new Map<string, number>(); b.files.forEach((f, i) => f.uses.forEach(j => { const a = home[i], c = home[j]; if (a !== c) { const k = a < c ? `${a},${c}` : `${c},${a}`; ties.set(k, (ties.get(k) ?? 0) + 1); } }));
  const holds = new Set(folds.flatMap((f, n) => f.parent >= 0 ? [`${Math.min(n, f.parent)},${Math.max(n, f.parent)}`] : [])), ways: [number, number, number][] = [...holds].map(k => { const [x, y] = k.split(",").map(Number); return [x, y, ties.get(k) ?? 0]; }), extra = folds.map(() => 0);
  for (const [k, n] of [...ties].sort((p, q) => q[1] - p[1])) { if (holds.has(k)) continue; const [x, y] = k.split(",").map(Number); if (extra[x] >= 2 || extra[y] >= 2) continue; extra[x]++; extra[y]++; ways.push([x, y, n]); }
  const p: V[] = folds.map((_, n) => [start.mid[n][0] * 2.2, start.mid[n][1] * 1.3, start.mid[n][2] * 2.2]), v: V[] = p.map(() => [0, 0, 0]), long = 46;
  for (let s = 0; s < 900; s++) { const heat = Math.pow(0.02, s / 900), F: V[] = p.map(q => [-q[0] * 0.0016, -q[1] * 0.006, -q[2] * 0.0016]);
    for (let x = 0; x < N; x++) for (let y = x + 1; y < N; y++) { const d = sub(p[y], p[x]), l = len(d) || 1e-3, both = chamber[x].r + chamber[y].r, k = Math.min(6, 260 * (1 + both / 60) / (l * l) * 3), hard = Math.max(0, both + 26 - l) * 0.4 / heat; const q = (k + hard) / l; F[x] = add(F[x], d, -q); F[y] = add(F[y], d, q); }
    for (const [x, y, n] of ways) { const d = sub(p[y], p[x]), l = len(d) || 1e-3, rest = chamber[x].r + chamber[y].r + long, k = 0.10 * (l - rest) / l * (holds.has(`${x},${y}`) ? 1 : Math.min(0.5, 0.15 * Math.log2(1 + n))); F[x] = add(F[x], d, k); F[y] = add(F[y], d, -k); }
    for (let n = 0; n < N; n++) { v[n] = [v[n][0] * 0.7 + F[n][0] * heat, v[n][1] * 0.7 + F[n][1] * heat, v[n][2] * 0.7 + F[n][2] * heat]; const l = len(v[n]), c = l > 14 ? 14 / l : 1; p[n] = add(p[n], v[n], c); } }
  const at = new Float64Array(3 * b.files.length); folds.forEach((f, n) => f.own.forEach((i, k) => at.set(add(p[n], chamber[n].place[k]), 3 * i))); const laid = asLaid(b, folds, at, performance.now() - t0);
  return { ...laid, ways, clearing: folds.map(() => null), mouth: folds.map((f, n) => f.parent < 0 ? unit([0.35, 0.3, 1]) : unit(sub(p[f.parent], laid.mid[n]))) };
}
