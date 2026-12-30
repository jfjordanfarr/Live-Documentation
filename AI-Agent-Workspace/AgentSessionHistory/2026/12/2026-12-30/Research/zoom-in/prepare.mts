/**
 * @file prepare.mts
 * @description Takes the board and the files out of a built Explorer and packs every system once (nest.ts), for the trial page.
 * npx tsx prepare.mts <explorer-data.json> <out.json> [what to leave out of the front window, such as tests/]
 */
import fs from "node:fs";
import { parseBoard } from "../../../../../../../packages/engine/src/live-docs/board";
import { graphCommunities } from "../../../../../../../packages/engine/src/live-docs/communities";
import { deriveBoardGraph } from "../../../../../../../packages/engine/src/live-docs/boardGraph";
import { buildWorldModel } from "../../../../../../../packages/explorer/src/client/views/worldMap/model";
import { autoPlace, placePiece, rectAround, unitsToPixels, type Placed } from "../../../../../../../packages/explorer/src/client/views/worldMap/layout";
import { packFolder, packTogether, turnFolders, type Door, type Folder } from "./nest";
import { GLAZED, panesOf, sideOf, type Window } from "./light";

const [from, out, not = ""] = process.argv.slice(2), data = JSON.parse(fs.readFileSync(from, "utf8")), graph = data.graph;
const board = parseBoard(data.board.text), joined = deriveBoardGraph(board, graph, data.board.path), model = buildWorldModel(board, joined, graph);
const inRegion = new Set(model.regions.flatMap(region => region.pieces)), leaves = model.regions.filter(region => region.holds.some(name => model.pieces.some(piece => piece.name === name)));
const groups = [...leaves.map(region => ({ names: region.holds.filter(name => model.pieces.some(piece => piece.name === name) && !model.positions.has(name)) })), { names: model.pieces.filter(piece => !inRegion.has(piece.name) && !model.positions.has(piece.name)).map(piece => piece.name) }];
const at = new Map([...model.positions, ...autoPlace(groups, model.positions.values())]);
const placed = new Map<string, Placed>(model.pieces.map(piece => [piece.name, placePiece(piece.name, piece.shape, unitsToPixels(at.get(piece.name)!))]));
const files: Record<string, { archetype: string; description?: string; symbols: { name: string; kind?: string }[]; outbound: string[]; inbound: string[] }> = graph.files;
const clouds = graphCommunities(graph).mainComponent.communities, cloudOf = new Map(clouds.flatMap((cloud, i) => cloud.files.map(file => [file, i] as const)));
const started = performance.now(), index = new Map<string, number>(), list: unknown[] = [];
const systems = model.pieces.map(piece => {
  const box = placed.get(piece.name)!, folder = piece.folder === "." ? "" : piece.folder;
  const own = piece.sealed || folder === undefined ? [] : Object.keys(files).filter(path => folder === "" || path.startsWith(`${folder}/`)).sort();
  let nest: Folder | null = null; const windows: Window[] = [];
  if (own.length > 1) {
    const uses = new Map(own.map(path => [path, new Map((files[path].outbound ?? []).filter(to => to in files).map(to => [to, 1]))]));
    nest = packFolder(own.map(path => ({ path, radius: 0.9 + 0.42 * Math.sqrt(files[path].symbols?.length ?? 0) })), uses, cloudOf);
    // Each neighbour has one window where it calls in and one where we call out to it, on the wall that faces it; behind it
    // stand the files the reference leads to. What nothing on the board calls has one more, at the front.
    const calls = model.roads.filter(road => road.kind === "call" && (road.from === piece.name || road.to === piece.name)), held = new Set(own), wanted: { to: string[]; round: boolean; way: [number, number]; files: string[]; count: number }[] = [];
    const offers = own.filter(path => !(not && path.startsWith(not)) && (files[path] as { entries?: { reason: string }[] }).entries?.some(entry => ["opening", "command", "declared", "program"].includes(entry.reason))), facing = (name: string): [number, number] => { const other = placed.get(name)!, x = other.cx - box.cx, z = other.cy - box.cy; return Math.abs(x) > Math.abs(z) ? [Math.sign(x), 0] : [0, Math.sign(z)]; };
    for (const round of [false, true]) for (const name of new Set(calls.filter(road => (round ? road.from : road.to) === piece.name).map(road => round ? road.to : road.from))) {
      const roads = calls.filter(road => (round ? road.from : road.to) === piece.name && (round ? road.to : road.from) === name), ends = [...new Set(roads.flatMap(road => road.lines.map(line => round ? line.from : line.to)))].filter(path => held.has(path));
      const behind = ends.length ? ends : round ? [] : offers; if (behind.length) wanted.push({ to: [name], round, way: facing(name), files: behind, count: ends.length ? roads.length : behind.length });
    }
    const called = new Set(wanted.flatMap(window => window.files)), rest = offers.filter(path => !called.has(path)); if (rest.length) wanted.push({ to: [], round: false, way: [0, 1], files: rest, count: rest.length });
    // Twelve can be told apart. Past that the two smallest that go the same way on the same wall share one, and it names both.
    while (wanted.length > 12) { const pairs = wanted.flatMap((a, i) => wanted.slice(i + 1).filter(b => b.round === a.round && b.way.join() === a.way.join()).map(b => ({ a, b }))).sort((p, q) => p.a.count + p.b.count - q.a.count - q.b.count); const { a, b } = pairs[0]; a.to.push(...b.to); a.files.push(...b.files); a.count += b.count; wanted.splice(wanted.indexOf(b), 1); }
    turnFolders(nest, uses, wanted.flatMap(({ files: behind, way }) => behind.map((file): Door => ({ file, toward: [way[0], 0.25, way[1]] }))));
    const scale = 0.47 * Math.min(box.w, box.d, box.h) / nest.radius, half = [box.w / 2, box.h / 2, box.d / 2], stand = new Map<string, [number, number, number]>(), lay = (at: Folder, x: number, y: number, z: number): void => { for (const unit of at.units) if (unit.folder) lay(unit.folder, x + unit.x, y + unit.y, z + unit.z); else stand.set(unit.file!, [x + unit.x, y + unit.y, z + unit.z]); }; lay(nest, 0, 0, 0);
    for (const [wx, wz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const here = wanted.filter(({ way }) => way[0] === wx && way[1] === wz); if (!here.length) continue;
      const long = wx ? half[2] : half[0], short = Math.min(long, half[1]), sides = here.map(({ count }) => sideOf(count) * short), glazed = sides.reduce((sum, side) => sum + side * side, 0) / (long * half[1]), less = Math.min(1, Math.sqrt(GLAZED / glazed));
      // Each stands before its files, and none over another.
      const at = here.map(({ files: behind }, i) => { const mean = behind.map(file => stand.get(file)!).reduce(([x, y, z], p) => [x + p[0] / behind.length, y + p[1] / behind.length, z + p[2] / behind.length], [0, 0, 0]).map(v => v * scale), side = sides[i] * less, hold = (v: number, most: number): number => Math.max(-most, Math.min(most, v)); return { u: hold((wx ? mean[2] : mean[0]) * 1.2, long - side * 1.25), v: hold(mean[1] * 1.1 + 0.06 * half[1], half[1] - side * 1.25), side }; });
      for (let round = 0; round < 60; round++) for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) { const a = at[i], b = at[j], need = (a.side + b.side) * 1.2, du = b.u - a.u || 0.01, dv = b.v - a.v; if (Math.max(Math.abs(du), Math.abs(dv)) >= need) continue; const push = (need - Math.abs(du)) / 2 * Math.sign(du) * 0.5; a.u = Math.max(-(long - a.side * 1.15), a.u - push); b.u = Math.min(long - b.side * 1.15, b.u + push); if (Math.abs(b.u - a.u) < need && round > 20) { a.v = Math.max(-(half[1] - a.side * 1.15), a.v - 0.6); b.v = Math.min(half[1] - b.side * 1.15, b.v + 0.6); } }
      here.forEach((window, i) => { const { u, v, side } = at[i]; windows.push({ at: wx ? [wx * half[0], v, u] : [u, v, wz * half[2]], out: [wx, 0, wz], wide: side, high: side, round: window.round, count: window.count, panes: window.round ? 1 : panesOf(window.count), files: window.files, to: window.to }); });
    }
    windows.sort((a, b) => b.count - a.count);
  }
  for (const path of own) if (!index.has(path)) { index.set(path, list.length); list.push(path); }
  return { name: piece.name, kind: piece.kind, about: piece.about, sealed: piece.sealed, region: piece.region, form: box.form, box: [box.cx, box.cy, box.w, box.d, box.h, box.z0], nest, windows };
});
// What belongs together by use alone, as one body: whoever holds a file can call its cloud together for a while.
const gathers = clouds.map(cloud => {
  const own = cloud.files.filter(path => index.has(path)); if (own.length < 2) return { r: 0, at: [] };
  const partOf = new Map(cloud.subCommunities.flatMap((part, i) => part.files.map(file => [file, i] as const))), uses = new Map(own.map(path => [path, new Map((files[path].outbound ?? []).filter(to => to in files).map(to => [to, 1]))]));
  const body = packTogether(own.map(path => ({ path, radius: 0.9 + 0.42 * Math.sqrt(files[path].symbols?.length ?? 0) })), uses, partOf); return { r: +body.radius.toFixed(2), at: body.units.map(unit => [index.get(unit.file!), +unit.x.toFixed(2), +unit.y.toFixed(2), +unit.z.toFixed(2)]) };
});
const slim = (folder: Folder): unknown => ({ p: folder.path, n: folder.name, r: +folder.radius.toFixed(3), c: folder.files, t: folder.ties.map(tie => [tie.a, tie.b, tie.count]), u: folder.units.map(unit => [+unit.x.toFixed(3), +unit.y.toFixed(3), +unit.z.toFixed(3), +unit.radius.toFixed(3), unit.folder ? slim(unit.folder) : index.get(unit.file!)]) });
const wordsOf = (path: string): string => (files[path].description ?? "").replace(/\s+/g, " ").slice(0, 220);
const result = {
  title: model.title,
  regions: model.regions.map(region => ({ name: region.name, tint: region.tint, depth: region.depth, rect: rectAround(region.pieces.map(name => { const p = placed.get(name)!; return { x: p.x, y: p.y, w: p.w, d: p.d }; }), 74 - 18 * region.depth) })),
  systems: systems.map(({ nest, ...rest }) => ({ ...rest, nest: nest && slim(nest) })),
  roads: model.roads.filter(road => road.kind === "call" || road.count > 0).map(road => ({ from: road.from, to: road.to, kind: road.kind, over: road.over })),
  gathers,
  files: (list as string[]).map(path => [path, files[path].archetype, files[path].symbols?.length ?? 0, (files[path].symbols ?? []).slice(0, 14).map(symbol => symbol.name), (files[path].outbound ?? []).map(to => index.get(to)).filter(to => to !== undefined), wordsOf(path), cloudOf.get(path) ?? -1])
};
fs.writeFileSync(out, JSON.stringify(result));
console.log(out, "systems", systems.length, "files", list.length, "of", Object.keys(files).length, "packed in", Math.round(performance.now() - started), "ms;", (fs.statSync(out).size / 1024).toFixed(0), "KB; roots", systems.filter(s => s.nest).map(s => `${s.name} r=${s.nest!.radius.toFixed(0)}`).join(", "));
