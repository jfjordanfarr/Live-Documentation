/**
 * @file prepare.mts
 * @description Takes the board and the files out of a built Explorer and packs every system once (nest.ts), for the trial page.
 * npx tsx prepare.mts <explorer-data.json> <out.json>
 */
import fs from "node:fs";
import { parseBoard, legendFor } from "../../../../../../../packages/engine/src/live-docs/board";
import { deriveBoardGraph } from "../../../../../../../packages/engine/src/live-docs/boardGraph";
import { buildWorldModel } from "../../../../../../../packages/explorer/src/client/views/worldMap/model";
import { autoPlace, placePiece, rectAround, unitsToPixels, type Placed } from "../../../../../../../packages/explorer/src/client/views/worldMap/layout";
import { packFolder, type Folder } from "./nest";

const [from, out] = process.argv.slice(2), data = JSON.parse(fs.readFileSync(from, "utf8")), graph = data.graph;
void legendFor;
const board = parseBoard(data.board.text), joined = deriveBoardGraph(board, graph, data.board.path), model = buildWorldModel(board, joined, graph);
const inRegion = new Set(model.regions.flatMap(region => region.pieces)), leaves = model.regions.filter(region => region.holds.some(name => model.pieces.some(piece => piece.name === name)));
const groups = [...leaves.map(region => ({ names: region.holds.filter(name => model.pieces.some(piece => piece.name === name) && !model.positions.has(name)) })), { names: model.pieces.filter(piece => !inRegion.has(piece.name) && !model.positions.has(piece.name)).map(piece => piece.name) }];
const at = new Map([...model.positions, ...autoPlace(groups, model.positions.values())]);
const placed = new Map<string, Placed>(model.pieces.map(piece => [piece.name, placePiece(piece.name, piece.shape, unitsToPixels(at.get(piece.name)!))]));
const files: Record<string, { archetype: string; description?: string; symbols: { name: string; kind?: string }[]; outbound: string[]; inbound: string[] }> = graph.files;
const started = performance.now(), index = new Map<string, number>(), list: unknown[] = [];
const systems = model.pieces.map(piece => {
  const box = placed.get(piece.name)!, folder = piece.folder === "." ? "" : piece.folder;
  const own = piece.sealed || folder === undefined ? [] : Object.keys(files).filter(path => folder === "" || path.startsWith(`${folder}/`)).sort();
  let nest: Folder | null = null;
  if (own.length > 1) {
    const uses = new Map(own.map(path => [path, new Map((files[path].outbound ?? []).filter(to => to in files).map(to => [to, 1]))]));
    nest = packFolder(own.map(path => ({ path, radius: 0.9 + 0.42 * Math.sqrt(files[path].symbols?.length ?? 0) })), uses);
  }
  for (const path of own) if (!index.has(path)) { index.set(path, list.length); list.push(path); }
  return { name: piece.name, kind: piece.kind, about: piece.about, sealed: piece.sealed, region: piece.region, form: box.form, box: [box.cx, box.cy, box.w, box.d, box.h, box.z0], nest };
});
const slim = (folder: Folder): unknown => ({ p: folder.path, n: folder.name, r: +folder.radius.toFixed(3), c: folder.files, u: folder.units.map(unit => [+unit.x.toFixed(3), +unit.y.toFixed(3), +unit.z.toFixed(3), +unit.radius.toFixed(3), unit.folder ? slim(unit.folder) : index.get(unit.file!)]) });
const wordsOf = (path: string): string => (files[path].description ?? "").replace(/\s+/g, " ").slice(0, 220);
const result = {
  title: model.title,
  regions: model.regions.map(region => ({ name: region.name, tint: region.tint, depth: region.depth, rect: rectAround(region.pieces.map(name => { const p = placed.get(name)!; return { x: p.x, y: p.y, w: p.w, d: p.d }; }), 74 - 18 * region.depth) })),
  systems: systems.map(({ nest, ...rest }) => ({ ...rest, nest: nest && slim(nest) })),
  roads: model.roads.filter(road => road.kind === "call" || road.count > 0).map(road => ({ from: road.from, to: road.to, kind: road.kind, over: road.over })),
  files: (list as string[]).map(path => [path, files[path].archetype, files[path].symbols?.length ?? 0, (files[path].symbols ?? []).slice(0, 14).map(symbol => symbol.name), (files[path].outbound ?? []).map(to => index.get(to)).filter(to => to !== undefined), wordsOf(path)])
};
fs.writeFileSync(out, JSON.stringify(result));
console.log(out, "systems", systems.length, "files", list.length, "of", Object.keys(files).length, "packed in", Math.round(performance.now() - started), "ms;", (fs.statSync(out).size / 1024).toFixed(0), "KB; roots", systems.filter(s => s.nest).map(s => `${s.name} r=${s.nest!.radius.toFixed(0)}`).join(", "));
