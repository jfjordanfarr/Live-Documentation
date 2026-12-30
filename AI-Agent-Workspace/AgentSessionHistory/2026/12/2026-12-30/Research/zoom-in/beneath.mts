/**
 * @file beneath.mts
 * @description What a system stands on, all of it: each package it declares, how many of its files use that one by name, and
 * every further package that one brings along, read from an npm lock file. Also what it stands on that has a building of its
 * own on the board.
 * npx tsx beneath.mts <scene.json> <explorer-data.json> <package-lock.json or -> writes it anew into a scene that is prepared.
 */
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { parseBoard } from "../../../../../../../packages/engine/src/live-docs/board";
import { deriveBoardGraph } from "../../../../../../../packages/engine/src/live-docs/boardGraph";
import { buildWorldModel } from "../../../../../../../packages/explorer/src/client/views/worldMap/model";
import { FILLS, reachOf } from "./light";
import type { Beneath } from "./roots";

interface Locked { version?: string; dependencies?: Record<string, string>; optionalDependencies?: Record<string, string>; link?: boolean }
type Lock = Record<string, Locked>;
/** Where npm finds a package that is asked for from here: beside whoever asks, or else further out. */
function found(lock: Lock, from: string, name: string): string | null { for (let at = from; ;) { const key = `${at ? `${at}/` : ""}node_modules/${name}`; if (lock[key]) return key; if (!at) return null; const outer = at.lastIndexOf("/node_modules/"); at = outer >= 0 ? at.slice(0, outer) : ""; } }
const asked = (lock: Lock, key: string): string[] => Object.keys({ ...lock[key].dependencies, ...lock[key].optionalDependencies }).sort().flatMap(name => found(lock, key, name) ?? []);

/**
 * Each package stands below the files that use it, and reaches the higher the more there are, on one scale for every system;
 * one that is only declared, and used by no file that was read, is a stub at the edge. Bare names, such as `lodash/fp`,
 * count for the package they are of. What they bring along is told once, under whichever is the fewest steps away.
 */
export function beneath(labels: readonly string[], libraries: readonly { name: string; holds: (path: string) => boolean }[], own: readonly string[], edgesOf: (path: string) => readonly { label: string; to?: string }[], stand: ReadonlyMap<string, readonly number[]>, half: readonly number[], lock: Lock | null, home: string): Beneath[] {
  const nameOf = (label: string): string => { const at = label.lastIndexOf("@"); return at > 0 ? label.slice(0, at) : label; }, names = [...new Set(labels.map(nameOf))], users = new Map([...names, ...libraries.map(({ name }) => name)].map(name => [name, new Set<string>()]));
  for (const path of own) for (const { label, to } of edgesOf(path)) { if (to !== undefined) { const library = libraries.find(({ holds }) => holds(to)); if (library) users.get(library.name)!.add(path); continue; } const name = label.split("/").slice(0, label.startsWith("@") ? 2 : 1).join("/"); if (!labels.some(each => each === name && each.includes("@", 1))) users.get(name)?.add(path); }
  const wide = 0.86, gap = Math.min(0.17, 1.25 / Math.sqrt(users.size + 1)) * Math.min(half[0], half[2]);
  const list = [...users.keys()].sort((a, b) => users.get(b)!.size - users.get(a)!.size || (a < b ? -1 : 1)).map((name, i): Beneath => { const by = [...users.get(name)!].flatMap(path => stand.has(path) ? [stand.get(path)!] : []), turn = i * 2.39996, edge = 0.62 + 0.24 * ((i * 0.618) % 1), used = users.get(name)!.size; return { name, used, x: by.length ? by.reduce((sum, p) => sum + p[0], 0) / by.length : Math.cos(turn) * half[0] * edge, z: by.length ? by.reduce((sum, p) => sum + p[1], 0) / by.length : Math.sin(turn) * half[2] * edge, by: [...users.get(name)!], high: used ? 0.07 + 0.23 * reachOf(used) : 0.035, brings: null, below: [], ...(libraries.some(library => library.name === name) ? { own: true } : {}) }; });
  for (let round = 0; round < 120; round++) { for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j], dx = b.x - a.x || 0.01 * (i + 1), dz = b.z - a.z || 0.013 * (j + 1), d = Math.hypot(dx, dz); if (d >= gap) continue; const by = (gap - d) / d / 2; a.x -= dx * by; a.z -= dz * by; b.x += dx * by; b.z += dz * by; } for (const one of list) { one.x = Math.max(-wide * half[0], Math.min(wide * half[0], one.x)); one.z = Math.max(-wide * half[2], Math.min(wide * half[2], one.z)); } }
  if (!lock) return list;
  const seen = new Set<string>(), queue: { key: string; root: Beneath; at: number }[] = [];
  for (const root of list) { if (root.own) continue; const key = found(lock, home, root.name); if (!key) continue; root.version = lock[key].version; const all = new Set([key]); for (const each of all) for (const next of asked(lock, each)) all.add(next); root.brings = all.size - 1; seen.add(key); queue.push({ key, root, at: -1 }); }
  for (const { key, root, at } of queue) for (const next of asked(lock, key)) if (!seen.has(next)) { seen.add(next); queue.push({ key: next, root, at: root.below.length }); root.below.push([`${next.slice(next.lastIndexOf("node_modules/") + 13)}@${lock[next].version}`, at]); }
  return list;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [sceneFile, dataFile, lockFile] = process.argv.slice(2), scene = JSON.parse(fs.readFileSync(sceneFile, "utf8")), { graph, board: { text, path: boardPath } } = JSON.parse(fs.readFileSync(dataFile, "utf8")), lock = lockFile && lockFile !== "-" ? JSON.parse(fs.readFileSync(lockFile, "utf8")).packages as Lock : null;
  const board = parseBoard(text), model = buildWorldModel(board, deriveBoardGraph(board, graph, boardPath), graph), under = (name: string): ((path: string) => boolean) => { const folder = model.pieces.find(piece => piece.name === name)?.folder; return path => folder !== undefined && folder !== "." && path.startsWith(`${folder}/`); };
  for (const system of scene.systems) {
    const piece = model.pieces.find(({ name }) => name === system.name)!; if (!system.nest) { system.stands = []; continue; }
    const [, , w, d, h] = system.box, scale = FILLS * Math.min(w, d, h) / system.nest.r, stand = new Map<string, number[]>(), lay = (folder: { u: [number, number, number, number, unknown][] }, x: number, z: number): void => { for (const [ux, , uz, , what] of folder.u) if (typeof what === "number") stand.set(scene.files[what][0], [(x + ux) * scale, (z + uz) * scale]); else lay(what as typeof folder, x + ux, z + uz); }; lay(system.nest, 0, 0);
    const home = lock && ["", "eslint-plugin-"].map(before => `node_modules/${before}${system.name}`).find(key => lock[key]) || "";
    system.stands = beneath(piece.standsOn.map(({ label }) => label), model.roads.filter(road => road.kind === "stands" && road.from === piece.name && model.pieces.some(({ name, sealed }) => name === road.to && !sealed)).map(road => ({ name: road.to, holds: under(road.to) })), [...stand.keys()], path => graph.files[path].edges ?? [], stand, [w / 2, h / 2, d / 2], lock, home);
    { const index = new Map<string, number>(scene.files.map(([path]: [string], i: number) => [path, i])); for (const one of system.stands as Beneath[]) one.by = one.by.map(path => index.get(path as string)!); }
    console.log(system.name, `${system.stands.length} declared, ${system.stands.filter((one: Beneath) => one.used).length} used by name, ${system.stands.reduce((sum: number, one: Beneath) => sum + one.below.length, 0)} more come along`, system.stands.slice(0, 8).map((one: Beneath) => `${one.name} ${one.used}/${one.brings}`).join(", "));
  }
  fs.writeFileSync(sceneFile, JSON.stringify(scene));
}
