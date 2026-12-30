/**
 * @file prepare.mts
 * @description Takes the board and the files out of a built Explorer, packs every system once (nest.ts) and lets it grow into
 * its measured shape (grow.ts), for the trial page.
 * npx tsx prepare.mts <explorer-data.json> <out.json> [what to leave out of the front window, such as tests/] [days.json: where every file stands on each of these days is written into it]
 */
import fs from "node:fs";
import { parseBoard } from "../../../../../../../packages/engine/src/live-docs/board";
import { deriveBoardGraph } from "../../../../../../../packages/engine/src/live-docs/boardGraph";
import { buildWorldModel } from "../../../../../../../packages/explorer/src/client/views/worldMap/model";
import { autoPlace, placePiece, rectAround, unitsToPixels, type Placed } from "../../../../../../../packages/explorer/src/client/views/worldMap/layout";
import { packFolder, turnFolders, type Door, type Folder } from "./nest";
import { byUse, Growth, GROW, type Tie } from "./grow";
import { cloudAt, cloudsIn, measuresOf } from "./measures";
import { GLAZED, sideOf, type Window } from "./light";

Object.assign(GROW, JSON.parse(process.env.GROW ?? "{}"));
const [from, out, not = "", daysFile] = process.argv.slice(2), data = JSON.parse(fs.readFileSync(from, "utf8")), graph = data.graph;
const board = parseBoard(data.board.text), joined = deriveBoardGraph(board, graph, data.board.path), model = buildWorldModel(board, joined, graph);
const inRegion = new Set(model.regions.flatMap(region => region.pieces)), leaves = model.regions.filter(region => region.holds.some(name => model.pieces.some(piece => piece.name === name)));
const groups = [...leaves.map(region => ({ names: region.holds.filter(name => model.pieces.some(piece => piece.name === name) && !model.positions.has(name)) })), { names: model.pieces.filter(piece => !inRegion.has(piece.name) && !model.positions.has(piece.name)).map(piece => piece.name) }];
const at = new Map([...model.positions, ...autoPlace(groups, model.positions.values())]);
const placed = new Map<string, Placed>(model.pieces.map(piece => [piece.name, placePiece(piece.name, piece.shape, unitsToPixels(at.get(piece.name)!))]));
const files: Record<string, { archetype: string; description?: string; symbols: { name: string; kind?: string }[]; outbound: string[]; inbound: string[] }> = graph.files;
const { radius, cloud, ties, uses: used, cloudOf } = measuresOf(graph), size = new Map([...radius].map(([path, r]) => [path, r + cloud.get(path)!]));
/** A package that a system stands on: where it comes up through the floor, how high, and how many of the files use it by name. */
interface Strand { name: string; used: number; x: number; z: number; high: number }
/**
 * What is under a system comes up through its floor. Each package stands below the files that use it, and reaches the higher
 * the more there are; one that is only declared, and used by no file that was read, is a stub at the edge. Bare names, such
 * as `lodash/fp`, count for the package they are of.
 */
function strandsUnder(labels: readonly string[], own: readonly string[], stand: ReadonlyMap<string, readonly number[]>, half: readonly number[]): Strand[] {
  const nameOf = (label: string): string => { const at = label.lastIndexOf("@"); return at > 0 ? label.slice(0, at) : label; }, names = [...new Set(labels.map(nameOf))], users = new Map(names.map(name => [name, [] as string[]]));
  for (const path of own) for (const label of new Set(((files[path] as unknown as { edges?: { label: string; to?: string }[] }).edges ?? []).filter(edge => edge.to === undefined).map(edge => edge.label.split("/").slice(0, edge.label.startsWith("@") ? 2 : 1).join("/")))) if (!labels.some(each => each === label && each.includes("@", 1))) users.get(label)?.push(path);
  const most = Math.max(1, ...[...users.values()].map(list => list.length)), wide = 0.86, gap = Math.min(0.17, 1.25 / Math.sqrt(names.length + 1)) * Math.min(half[0], half[2]);
  const list = names.sort((a, b) => users.get(b)!.length - users.get(a)!.length || (a < b ? -1 : 1)).map((name, i): Strand => { const by = users.get(name)!.flatMap(path => stand.has(path) ? [stand.get(path)!] : []), turn = i * 2.39996; const edge = 0.62 + 0.24 * ((i * 0.618) % 1); return { name, used: users.get(name)!.length, x: by.length ? by.reduce((sum, p) => sum + p[0], 0) / by.length : Math.cos(turn) * half[0] * edge, z: by.length ? by.reduce((sum, p) => sum + p[1], 0) / by.length : Math.sin(turn) * half[2] * edge, high: users.get(name)!.length ? 0.10 + 0.20 * Math.log2(1 + users.get(name)!.length) / Math.log2(1 + most) : 0.035 }; });
  for (let round = 0; round < 120; round++) { for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j], dx = b.x - a.x || 0.01 * (i + 1), dz = b.z - a.z || 0.013 * (j + 1), d = Math.hypot(dx, dz); if (d >= gap) continue; const by = (gap - d) / d / 2; a.x -= dx * by; a.z -= dz * by; b.x += dx * by; b.z += dz * by; } for (const one of list) { one.x = Math.max(-wide * half[0], Math.min(wide * half[0], one.x)); one.z = Math.max(-wide * half[2], Math.min(wide * half[2], one.z)); } }
  return list;
}
const loose = new Map<string, number[]>(), started = performance.now(), index = new Map<string, number>(), list: unknown[] = [];
const systems = model.pieces.map(piece => {
  const box = placed.get(piece.name)!, folder = piece.folder === "." ? "" : piece.folder;
  const own = piece.sealed || folder === undefined ? [] : Object.keys(files).filter(path => folder === "" || path.startsWith(`${folder}/`)).sort();
  let nest: Folder | null = null, stands: Strand[] = []; const windows: Window[] = [];
  if (own.length > 1) {
    const uses = new Map(own.map(path => [path, used.get(path)!]));
    nest = packFolder(own.map(path => ({ path, radius: size.get(path)! })), uses, cloudOf);
    // Each neighbour has one window, on the wall that faces it, for what comes in and what goes out; behind it stand the
    // files that the references join. What nothing on the board calls has one more, at the front.
    const calls = model.roads.filter(road => road.kind === "call" && (road.from === piece.name || road.to === piece.name)), held = new Set(own), wanted: { to: string[]; ins: number; outs: number; way: [number, number]; files: string[]; count: number }[] = [];
    const offers = own.filter(path => !(not && path.startsWith(not)) && (files[path] as { entries?: { reason: string }[] }).entries?.some(entry => ["opening", "command", "declared", "program"].includes(entry.reason))), facing = (name: string): [number, number] => { const other = placed.get(name)!, x = other.cx - box.cx, z = other.cy - box.cy; return Math.abs(x) > Math.abs(z) ? [Math.sign(x), 0] : [0, Math.sign(z)]; };
    for (const name of new Set(calls.map(road => road.from === piece.name ? road.to : road.from))) {
      const ends = (out: boolean): string[] => calls.filter(road => out ? road.from === piece.name && road.to === name : road.to === piece.name && road.from === name).flatMap(road => road.lines.map(line => out ? line.from : line.to)).filter(path => held.has(path));
      const outs = ends(true), inward = ends(false), called = calls.some(road => road.to === piece.name && road.from === name), ins = inward.length || !called ? inward : offers;
      const behind = [...new Set([...ins, ...outs])]; if (behind.length) wanted.push({ to: [name], ins: ins.length, outs: outs.length, way: facing(name), files: behind, count: ins.length + outs.length });
    }
    const called = new Set(wanted.flatMap(window => window.files)), rest = offers.filter(path => !called.has(path)); if (rest.length) wanted.push({ to: [], ins: rest.length, outs: 0, way: [0, 1], files: rest, count: rest.length });
    // Twelve can be told apart. Past that the two smallest on the same wall share one, and it names both.
    while (wanted.length > 12) { const pairs = wanted.flatMap((a, i) => wanted.slice(i + 1).filter(b => b.way.join() === a.way.join()).map(b => ({ a, b }))).sort((p, q) => p.a.count + p.b.count - q.a.count - q.b.count); const { a, b } = pairs[0]; a.to.push(...b.to); a.files.push(...b.files); a.count += b.count; a.ins += b.ins; a.outs += b.outs; wanted.splice(wanted.indexOf(b), 1); }
    const doors = wanted.flatMap(({ files: behind, way }) => behind.map((file): Door => ({ file, toward: [way[0], 0.25, way[1]] })));
    turnFolders(nest, uses, doors);
    // From outside one sees best what stands nearest to a window. So that is what the window leads to, and behind it what
    // that uses, step by step; and at the back what nothing outside ever comes to.
    const inward: Door[] = []; { const seen = new Map(doors.map(({ file, toward }) => [file, { step: 0, toward }])), queue = [...seen.keys()]; for (const at of queue) { const { step, toward } = seen.get(at)!; if (step) inward.push({ file: at, toward, pull: GROW.inward ** step }); for (const to of uses.get(at)?.keys() ?? []) if (!seen.has(to) && held.has(to)) { seen.set(to, { step: step + 1, toward }); queue.push(to); } }
      if (doors.length) { const sum = doors.reduce((all, { toward }) => [all[0] + toward[0], all[1] + toward[2]], [0, 0]), l = Math.hypot(...sum) || 1; for (const path of own) if (!seen.has(path)) inward.push({ file: path, toward: [sum[0] / l, 0, sum[1] / l], pull: -GROW.hidden }); } }
    doors.push(...inward);
    if (daysFile) nest.radius = growDays(nest, own, doors); else {
    const grown = new Growth(nest, ties, size, doors).run(); grown.write(); const { pairs, most } = grown.tooClose(); if (pairs) console.log(piece.name, pairs, "pairs too close, by", most.toFixed(2), "at most");
    // The same files by use alone, let go from where they stand. What belongs together by use is one body now, as a folder was.
    const free = new Growth(byUse(own, ties, cloudOf, size), ties, size, doors, new Map(grown.paths.map((path, i) => [path, [grown.x[i], grown.y[i], grown.z[i]]])), GROW.apartByUse).run(); free.paths.forEach((path, i) => loose.set(path, [free.x[i], free.y[i], free.z[i]])); }
    const scale = 0.47 * Math.min(box.w, box.d, box.h) / nest.radius, half = [box.w / 2, box.h / 2, box.d / 2], stand = new Map<string, [number, number, number]>(), lay = (at: Folder, x: number, y: number, z: number): void => { for (const unit of at.units) if (unit.folder) lay(unit.folder, x + unit.x, y + unit.y, z + unit.z); else stand.set(unit.file!, [x + unit.x, y + unit.y, z + unit.z]); }; lay(nest, 0, 0, 0);
    for (const [wx, wz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const here = wanted.filter(({ way }) => way[0] === wx && way[1] === wz); if (!here.length) continue;
      const long = wx ? half[2] : half[0], short = Math.min(long, half[1]), sides = here.map(({ count }) => sideOf(count) * short), glazed = sides.reduce((sum, side) => sum + side * side, 0) / (long * half[1]), less = Math.min(1, Math.sqrt(GLAZED / glazed));
      // Each stands before its files, and none over another.
      const at = here.map(({ files: behind }, i) => { const mean = behind.map(file => stand.get(file)!).reduce(([x, y, z], p) => [x + p[0] / behind.length, y + p[1] / behind.length, z + p[2] / behind.length], [0, 0, 0]).map(v => v * scale), side = sides[i] * less, hold = (v: number, most: number): number => Math.max(-most, Math.min(most, v)); return { u: hold((wx ? mean[2] : mean[0]) * 1.2, long - side * 1.25), v: hold(mean[1] * 1.1 + 0.06 * half[1], half[1] - side * 1.25), side }; });
      for (let round = 0; round < 60; round++) for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) { const a = at[i], b = at[j], need = (a.side + b.side) * 1.2, du = b.u - a.u || 0.01, dv = b.v - a.v; if (Math.max(Math.abs(du), Math.abs(dv)) >= need) continue; const push = (need - Math.abs(du)) / 2 * Math.sign(du) * 0.5; a.u = Math.max(-(long - a.side * 1.15), a.u - push); b.u = Math.min(long - b.side * 1.15, b.u + push); if (Math.abs(b.u - a.u) < need && round > 20) { a.v = Math.max(-(half[1] - a.side * 1.15), a.v - 0.6); b.v = Math.min(half[1] - b.side * 1.15, b.v + 0.6); } }
      here.forEach((window, i) => { const { u, v, side } = at[i]; windows.push({ at: wx ? [wx * half[0], v, u] : [u, v, wz * half[2]], out: [wx, 0, wz], wide: side, high: side, round: true, count: window.count, ins: window.ins, outs: window.outs, panes: 1, files: window.files, to: window.to }); });
    }
    windows.sort((a, b) => b.count - a.count);
    stands = strandsUnder(piece.standsOn.map(item => item.label), own, new Map([...stand].map(([path, p]) => [path, [p[0] * scale, p[2] * scale]])), half);
  }
  for (const path of own) if (!index.has(path)) { index.set(path, list.length); list.push(path); }
  return { name: piece.name, kind: piece.kind, about: piece.about, sealed: piece.sealed, region: piece.region, form: box.form, box: [box.cx, box.cy, box.w, box.d, box.h, box.z0], nest, windows, /* What a system stood on in earlier days was not read. */ stands: daysFile ? [] : stands };
});
/**
 * Every day of a history grows out of the day before: what stays begins where it stood, what comes begins beside what it is
 * tied to, or in the middle of its folder. So a file keeps its place as long as nothing it is tied to changes, and the whole
 * changes its shape as the codebase does. Gives how far the largest of them reaches.
 */
function growDays(nest: Folder, own: readonly string[], doors: readonly Door[]): number {
  const told = JSON.parse(fs.readFileSync(daysFile!, "utf8")) as { paths: string[]; days: { came: number[]; left: number[]; uses: number[][]; at: string; free: string; room: number }[] }, spot = new Map<string, readonly [number, number, number]>(), loose = new Map<string, readonly [number, number, number]>(), there = new Set<number>(), uses = new Map<number, number[]>(), countOf = new Map(ties.map(tie => [`${tie.a}\0${tie.b}`, tie.count])), heights = new Map<string, number>(); let most = 0; void own;
  const heed = (folder: Folder): void => { heights.set(folder.path, heightOf(folder)); for (const unit of folder.units) if (unit.folder) heed(unit.folder); }; heed(nest);
  const only = (folder: Folder, held: ReadonlySet<string>): Folder | null => { const units = folder.units.flatMap(unit => { if (unit.file) return held.has(unit.file) ? [{ ...unit }] : []; const inner = only(unit.folder!, held); return inner ? [{ ...unit, folder: inner }] : []; }); return units.length ? { ...folder, units, ties: [] } : null; };
  told.days.forEach((day, at) => {
    for (const i of day.came) there.add(i); for (const i of day.left) there.delete(i); for (const [i, ...to] of day.uses) uses.set(i, to);
    const held = new Set([...there].map(i => told.paths[i])), both = new Map<string, Tie>(), users = new Map<string, number>(), partners = new Map<string, string[]>();
    for (const i of there) for (const j of uses.get(i) ?? []) { const a = told.paths[i], b = told.paths[j]; if (!held.has(b) || a === b) continue; const key = a < b ? `${a}\0${b}` : `${b}\0${a}`, tie = both.get(key) ?? { a: a < b ? a : b, b: a < b ? b : a, count: countOf.get(key) ?? 1, up: 0 }; tie.up += a < b ? 1 : -1; both.set(key, tie); users.set(b, (users.get(b) ?? 0) + 1); (partners.get(a) ?? partners.set(a, []).get(a)!).push(b); (partners.get(b) ?? partners.set(b, []).get(b)!).push(a); }
    const starts = new Map<string, readonly [number, number, number]>(), middle = new Map<string, number[]>(); for (const path of held) { const known = spot.get(path); if (!known) continue; starts.set(path, known); for (let dir = path; dir.includes("/");) { dir = dir.slice(0, dir.lastIndexOf("/")); const m = middle.get(dir) ?? middle.set(dir, [0, 0, 0, 0]).get(dir)!; m[0] += known[0]; m[1] += known[1]; m[2] += known[2]; m[3]++; } }
    if (at) for (const path of held) if (!starts.has(path)) {
      let hash = 7; for (const letter of path) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619); const off = (k: number): number => ((hash >>> 8 * k & 255) / 255 - 0.5) * 24, dirs = path.split("/").slice(0, -1), folder = dirs.map((_, i) => dirs.slice(0, dirs.length - i).join("/")).find(dir => middle.has(dir)), m = folder ? middle.get(folder)! : null;
      const near = (partners.get(path) ?? []).filter(other => spot.has(other) && other.startsWith(`${dirs.join("/")}/`)).map(other => spot.get(other)!), base = near.length ? near.reduce<number[]>((sum, p) => [sum[0] + p[0] / near.length, sum[1] + p[1] / near.length, sum[2] + p[2] / near.length], [0, 0, 0]) : m ? [m[0] / m[3], m[1] / m[3], m[2] / m[3]] : [0, 0, 0]; starts.set(path, [base[0] + off(0), base[1] + off(1), base[2] + off(2)]);
    }
    // Where hardly anything is new or gone, hardly anything moves.
    const fresh = (day.came.length + day.left.length) / held.size;
    const sizes = new Map([...held].map(path => [path, radius.get(path)! + cloudAt(users.get(path) ?? 0)])), growth = new Growth(only(nest, held)!, [...both.values()], sizes, doors, starts, heights).run(at ? 90 : 260, at ? fresh > 0.01 ? 0.5 : Number(process.env.QUIET ?? 0.3) : 1);
    const list = [...there].sort((a, b) => a - b), keep = (from: Growth, into: typeof spot): { r: number; packed: string } => { // The body stays where it stood: what was there the day before has not moved on the whole, and what new files weigh draws it back to the middle little by little.
      const n = from.paths.length, mean = [0, 0, 0], stay = [0, 0, 0]; let known = 0; from.paths.forEach((path, i) => { const p = [from.x[i], from.y[i], from.z[i]], was = into.get(path); if (was) known++; for (const k of [0, 1, 2]) { mean[k] += p[k] / n; if (was) stay[k] += p[k] - was[k]; } });
      const [mx, my, mz] = known ? stay.map((v, k) => 0.8 * v / known + 0.2 * mean[k]) : mean; let r = 0; from.paths.forEach((_, i) => { r = Math.max(r, Math.hypot(from.x[i] - mx, from.y[i] - my, from.z[i] - mz) + from.size[i]); }); into.clear(); from.paths.forEach((path, i) => into.set(path, [from.x[i] - mx, from.y[i] - my, from.z[i] - mz])); const packed = new Int16Array(list.length * 3); list.forEach((i, k) => { const p = into.get(told.paths[i])!; for (const axis of [0, 1, 2]) packed[3 * k + axis] = Math.round(10 * p[axis]); }); return { r, packed: Buffer.from(packed.buffer).toString("base64") }; };
    // The same day by use alone. Who belongs together is asked of that day's files and what they used on it.
    const graphThen = { ...graph, files: Object.fromEntries([...held].map(path => [path, { ...graph.files[path], outbound: graph.files[path].outbound.filter((to: string) => held.has(to)), inbound: graph.files[path].inbound.filter((from: string) => held.has(from)), edges: graph.files[path].edges.filter((edge: { to?: string }) => edge.to === undefined || held.has(edge.to)) }])) }, then = [...held].sort(), tiesThen = [...both.values()];
    const looseStarts = new Map(then.map(path => [path, loose.get(path) ?? (partners.get(path) ?? []).map(other => loose.get(other)).find(Boolean) ?? starts.get(path)!])), { r, packed } = keep(growth, spot), free = keep(new Growth(byUse(then, tiesThen, cloudsIn(graphThen), sizes), tiesThen, sizes, doors, looseStarts.size && at ? looseStarts : new Map(growth.paths.map((path, i) => [path, [growth.x[i], growth.y[i], growth.z[i]]])), GROW.apartByUse).run(at ? 90 : 260, at ? fresh > 0.01 ? 0.5 : Number(process.env.QUIET ?? 0.3) : 1), loose);
    if (process.env.SAY) console.log(at, held.size, "files, reach", Math.round(r)); day.room = Math.max(r + 40, free.r + 20); most = Math.max(most, day.room); day.at = packed; day.free = free.packed;
  });
  // A building is as large as what it holds, in eighths of the largest it ever is: it grows when it has to, and gives way only when there is a quarter too much.
  let now = 0; for (const day of told.days) { const need = Math.ceil(8 * day.room / most) / 8; if (need > now || need < now - 0.25) now = need; day.room = now; }
  fs.writeFileSync(daysFile!, JSON.stringify(told)); return most * 1.03;
}
function heightOf(folder: Folder): number { return 1 + Math.max(0, ...folder.units.map(unit => unit.folder ? heightOf(unit.folder) : 0)); }
const slim = (folder: Folder): unknown => ({ p: folder.path, n: folder.name, h: heightOf(folder), r: +folder.radius.toFixed(2), c: folder.files, u: folder.units.map(unit => [+unit.x.toFixed(1), +unit.y.toFixed(1), +unit.z.toFixed(1), +unit.radius.toFixed(1), unit.folder ? slim(unit.folder) : index.get(unit.file!)]) });
const wordsOf = (path: string): string => (files[path].description ?? "").replace(/\s+/g, " ").slice(0, 220);
const result = {
  title: model.title,
  regions: model.regions.map(region => ({ name: region.name, tint: region.tint, depth: region.depth, rect: rectAround(region.pieces.map(name => { const p = placed.get(name)!; return { x: p.x, y: p.y, w: p.w, d: p.d }; }), 74 - 18 * region.depth) })),
  systems: systems.map(({ nest, ...rest }) => ({ ...rest, nest: nest && slim(nest) })),
  roads: model.roads.filter(road => road.kind === "call" || road.count > 0).map(road => ({ from: road.from, to: road.to, kind: road.kind, over: road.over })),
  files: (list as string[]).map(path => [path, files[path].archetype, files[path].symbols?.length ?? 0, (files[path].symbols ?? []).slice(0, 14).map(symbol => symbol.name), (files[path].outbound ?? []).map(to => index.get(to)).filter(to => to !== undefined), wordsOf(path), cloudOf.get(path) ?? -1, +cloud.get(path)!.toFixed(1), (loose.get(path) ?? []).map(v => +v.toFixed(1))]),
  // How much each two files use one another: in how many names, both ways together.
  ties: ties.flatMap(({ a, b, count }) => { const i = index.get(a), j = index.get(b); return i === undefined || j === undefined ? [] : [[i, j, count]]; })
};
fs.writeFileSync(out, JSON.stringify(result));
console.log(out, "systems", systems.length, "files", list.length, "of", Object.keys(files).length, "packed in", Math.round(performance.now() - started), "ms;", (fs.statSync(out).size / 1024).toFixed(0), "KB; roots", systems.filter(s => s.nest).map(s => `${s.name} r=${s.nest!.radius.toFixed(0)}`).join(", "));
