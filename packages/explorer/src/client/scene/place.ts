/**
 * Gives everything on a board its place: how large each building is by what it holds, every file where what is measured of
 * it draws it, the windows on the walls toward whom they lead to, and what each building stands on. With a history, every day
 * of every building as well, each grown out of the day before. Nothing here draws, so that it can run beside the page or in Node.
 */
import { isReference, parseHeld, type Address } from "@live-documentation/engine/live-docs/address";
import { parseBoard } from "@live-documentation/engine/live-docs/board";
import { deriveBoardGraph } from "@live-documentation/engine/live-docs/boardGraph";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import type { LockFile } from "@live-documentation/engine/live-docs/lockFiles";
import { missingFilesOf } from "@live-documentation/engine/live-docs/missingFiles";
import { namedIn, PackagesUnder } from "@live-documentation/engine/live-docs/packageNames";
import type { ToldStory } from "@live-documentation/engine/live-docs/story";

import { autoPlace, placePiece, rectAround, unitsToPixels, type Placed } from "../views/worldMap/layout";
import { buildWorldModel } from "../views/worldMap/model";
import { Bowls } from "./arrange/bowl";
import { byUse, Growth, GROW, type Tie } from "./arrange/grow";
import { cloudAt, cloudsIn, measuresOf } from "./arrange/measures";
import { packFolder, turnFolders, type Door, type Folder } from "./arrange/nest";
import { groundOf, Said, type NamedDay } from "./beneath";
import { FILLS, GLAZED, sideOf, type Window } from "./light";
import type { Mark, Marks, SceneData, SlimDay, SlimFile, SlimFolder, SlimLink, SlimSystem, SlimWhen, Stop } from "./payload";

/** The ground is laid out in spots of this size, and every building takes up whole ones. */
export const SPOT = 42;
/** How many spots a building is long on each side, by how many files it holds: two for as many as forty, and one more each time there are four times as many. */
export const spotsFor = (files: number): number => 2 + Math.max(0, Math.ceil(Math.log(Math.max(1, files) / 40) / Math.log(4)));

/** What is to be placed. */
export interface PlaceAsked {
  graph: LiveDocGraph; board: { text: string; path: string };
  /** The lock files that lie beside its manifests, where no history says what they were day by day. */
  lock?: LockFile | null;
  /** Folders whose way in is not one anybody outside uses, such as tests, so that they get no window at the front. */
  aside?: readonly string[];
  /** The days of a history; `graph` then holds every file there ever was. */
  history?: { paths: string[]; days: SlimWhen[]; /** What every file named outside the map on each of them. */ named?: readonly NamedDay[]; /** How many names a file offered and how many bytes it had from that day on, by its place in the list of paths; for each day those that are another than before. */ measured?: readonly (readonly (readonly [file: number, names: number, bytes?: number])[])[] };
  /** Told what is being done, and how much of it is done. */
  say?: (what: string, done: number) => void;
}
type Spot = readonly [number, number, number];
/** How deep a folder holds folders. */
const heightOf = (folder: Folder): number => 1 + Math.max(0, ...folder.units.map(unit => unit.folder ? heightOf(unit.folder) : 0));
/** Bytes as text, without Node's help or the page's. */
function packed(list: Int16Array): string { const bytes = new Uint8Array(list.buffer, list.byteOffset, list.byteLength), parts: string[] = []; for (let i = 0; i < bytes.length; i += 0x8000) parts.push(String.fromCharCode(...bytes.subarray(i, i + 0x8000))); return btoa(parts.join("")); }

/** What an author links to, where there is anything. */
const linked = (links: readonly SlimLink[] | undefined): { links?: SlimLink[] } => links?.length ? { links: links.map(({ label, url }) => ({ label, url })) } : {};

/** Places a whole board. */
export function placeScene({ graph, board: { text, path: boardPath }, lock = null, aside = [], history, say = () => undefined }: PlaceAsked): SceneData {
  const board = parseBoard(text), joined = deriveBoardGraph(board, graph, boardPath), model = buildWorldModel(board, joined, graph), { files } = graph;
  const inRegion = new Set(model.regions.flatMap(region => region.pieces)), leaves = model.regions.filter(region => region.holds.some(name => model.pieces.some(piece => piece.name === name)));
  const groups = [...leaves.map(region => ({ names: region.holds.filter(name => model.pieces.some(piece => piece.name === name) && !model.positions.has(name)) })), { names: model.pieces.filter(piece => !inRegion.has(piece.name) && !model.positions.has(piece.name)).map(piece => piece.name) }];
  const at = new Map([...model.positions, ...autoPlace(groups, model.positions.values())]);
  // How many files a building ever holds says how large it is, and its ground is kept free for it from the first day on.
  const everIn = new Map(model.pieces.map(piece => [piece.name, piece.sealed || piece.folder === undefined ? 0 : piece.files.length])), sizeOf = (name: string): number => { const count = everIn.get(name)!; return count > 40 ? spotsFor(count) * SPOT : 0; };
  const placed = spread(model.pieces.map(piece => { const box = placePiece(piece.name, piece.shape, unitsToPixels(at.get(piece.name)!)), side = sizeOf(piece.name); if (side <= box.w || box.h < 40) return box; return { ...box, x: box.cx - side / 2, y: box.cy - side / 2, w: side, d: side, r: box.r ? side / 2 : 0, h: box.form === "tank" ? side * 0.7 : side }; }));
  const { radius, cloud, ties, uses: used, cloudOf, sizeThen } = measuresOf(graph), size = new Map([...radius].map(([path, r]) => [path, r + cloud.get(path)!]));
  const loose = new Map<string, Spot>(), index = new Map<string, number>(), list: string[] = [], tiesBy = new Map<string, Tie[]>(), nests = new Map<string, Folder>(), /** Where each file stood when it was last there, as its building is measured inside. */ stood = new Map<string, Spot>();
  for (const tie of ties) (tiesBy.get(tie.a) ?? tiesBy.set(tie.a, []).get(tie.a)!).push(tie);
  /** How large each file is on each day, in hundredths of what it is in the end, where it is another by a twentieth or more. */
  const sizesBy = ((): (readonly (readonly [file: number, size: number])[])[] => {
    if (!history?.measured) return []; const { paths, measured } = history, told = new Map<number, number>(), last = measured.length - 1;
    return measured.map((list, k) => { const now = new Map(list.map(([i, names, bytes]) => [i, Math.max(10, Math.min(300, Math.round(100 * sizeThen(paths[i], names, bytes) / radius.get(paths[i])!)))])); /* On the last day everything is as the scan has it. */ if (k === last) { for (const i of told.keys()) if (!now.has(i)) now.set(i, 100); for (const i of now.keys()) if (graph.files[paths[i]]) now.set(i, 100); } return [...now].filter(([i, size]) => { const before = told.get(i) ?? 100; if (size === before || k < last && Math.abs(size - before) < 0.05 * before) return false; told.set(i, size); return true; }); });
  })();
  history?.days.forEach((day, k) => { if (sizesBy[k]?.length) day.sizes = sizesBy[k].flat(); });
  const systems = model.pieces.map((piece, which): SlimSystem => {
    say(piece.name, which / model.pieces.length);
    const box = placed.get(piece.name)!, own = piece.sealed || piece.folder === undefined ? [] : [...piece.files].sort();
    let nest: Folder | null = null, days: SlimDay[] | undefined, fine = 0.1; const windows: Window[] = [];
    if (own.length > 1) {
      const held = new Set(own), uses = new Map(own.map(path => [path, used.get(path)!])), mine = own.flatMap(path => (tiesBy.get(path) ?? []).filter(({ b }) => held.has(b)));
      nest = packFolder(own.map(path => ({ path, radius: size.get(path)! })), uses, cloudOf);
      const wanted = windowsOf(piece.name, own, held);
      const doors = wanted.flatMap(({ files: behind, way }) => behind.map((file): Door => ({ file, toward: [way[0], 0.25, way[1]] })));
      turnFolders(nest, uses, doors); doors.push(...inwardOf(own, held, uses, doors));
      if (history) { const grown = growDays(nest, own, doors); nest.radius = grown.most; days = grown.days; fine = grown.fine; } else {
        const grown = new Growth(nest, mine, size, doors, new Bowls().lay(nest, mine, size, doors)); grown.write();
        // The same files by use alone, let go from where they stand. What belongs together by use is one body now, as a folder was.
        const free = new Growth(byUse(own, mine, cloudOf, size), mine, size, doors, new Map(grown.paths.map((path, i) => [path, [grown.x[i], grown.y[i], grown.z[i]]])), GROW.apartByUse).run(), wide = Math.max(1, ...free.paths.map((path, i) => Math.hypot(free.x[i], free.y[i], free.z[i]) + size.get(path)!));
        // They stay between the walls, as they do on every day of a history.
        const less = Math.min(1, nest.radius / wide); free.paths.forEach((path, i) => loose.set(path, [free.x[i] * less, free.y[i] * less, free.z[i] * less]));
      }
      hangWindows(windows, wanted, nest, box);
    }
    if (nest) nests.set(piece.name, nest);
    for (const path of own) if (!index.has(path)) { index.set(path, list.length); list.push(path); }
    return { name: piece.name, kind: piece.kind, about: piece.about, ...linked(piece.links), sealed: piece.sealed, ...(piece.proposed ? { proposed: true } : {}), form: box.form, box: [box.cx, box.cy, box.w, box.d, box.h, box.z0], nest: null, windows, marks: marksOf(piece.files, piece.ghosts), ...(days ? { days, fine } : {}) };
  });

  /** Each neighbour has one window, on the wall that faces it, for what comes in and what goes out. What nothing on the board calls has one more, at the front. */
  function windowsOf(name: string, own: readonly string[], held: ReadonlySet<string>): Wanted[] {
    const calls = model.roads.filter(road => road.kind === "call" && (road.from === name || road.to === name)), wanted: Wanted[] = [], box = placed.get(name)!;
    const offers = own.filter(path => !aside.some(start => path.startsWith(start)) && files[path].entries?.some(entry => ["opening", "command", "declared", "program"].includes(entry.reason))), facing = (other: string): [number, number] => { const { cx, cy } = placed.get(other)!, x = cx - box.cx, z = cy - box.cy; return Math.abs(x) > Math.abs(z) ? [Math.sign(x), 0] : [0, Math.sign(z)]; };
    for (const other of new Set(calls.map(road => road.from === name ? road.to : road.from))) {
      const ends = (out: boolean): string[] => calls.filter(road => out ? road.from === name && road.to === other : road.to === name && road.from === other).flatMap(road => road.lines.map(line => out ? line.from : line.to)).filter(path => held.has(path));
      const outs = ends(true), inward = ends(false), called = calls.some(road => road.to === name && road.from === other), ins = inward.length || !called ? inward : offers;
      // A wire that a person drew names no file, and still there is a way through the wall.
      const behind = [...new Set([...ins, ...outs])]; wanted.push({ to: [other], ins: ins.length, outs: outs.length, way: facing(other), files: behind, count: Math.max(1, ins.length + outs.length) });
    }
    const called = new Set(wanted.flatMap(window => window.files)), rest = offers.filter(path => !called.has(path)); if (rest.length) wanted.push({ to: [], ins: rest.length, outs: 0, way: [0, 1], files: rest, count: rest.length });
    // Twelve can be told apart. Past that the two smallest on the same wall share one, and it names both.
    while (wanted.length > 12) { const pairs = wanted.flatMap((a, i) => wanted.slice(i + 1).filter(b => b.way.join() === a.way.join()).map(b => ({ a, b }))).sort((p, q) => p.a.count + p.b.count - q.a.count - q.b.count); const { a, b } = pairs[0]; a.to.push(...b.to); a.files.push(...b.files); a.count += b.count; a.ins += b.ins; a.outs += b.outs; wanted.splice(wanted.indexOf(b), 1); }
    return wanted;
  }

  /**
   * Every day grows out of the day before: what stays begins where it stood, what comes begins beside what it is tied to, or
   * in the middle of its folder. So a file keeps its place as long as nothing it is tied to changes, and the whole changes
   * its shape as the codebase does.
   */
  function growDays(nest: Folder, own: readonly string[], doors: readonly Door[]): { most: number; days: SlimDay[]; fine: number } {
    const { paths, days } = history!, mine = new Set(own), place = new Map(paths.flatMap((path, i) => mine.has(path) ? [[i, path] as const] : [])), spot = new Map<string, Spot>(), free = new Map<string, Spot>(), there = new Set<number>(), usesNow = new Map<number, readonly number[]>(), countOf = new Map(ties.map(tie => [`${tie.a}\0${tie.b}`, tie.count])), heights = new Map<string, number>(), bowls = new Bowls();
    const heed = (folder: Folder): void => { heights.set(folder.path, heightOf(folder)); for (const unit of folder.units) if (unit.folder) heed(unit.folder); }; heed(nest);
    const only = (folder: Folder, held: ReadonlySet<string>): Folder | null => { const units = folder.units.flatMap(unit => { if (unit.file) return held.has(unit.file) ? [{ ...unit }] : []; const inner = only(unit.folder!, held); return inner ? [{ ...unit, folder: inner }] : []; }); return units.length ? { ...folder, units, ties: [] } : null; };
    const spots: { at: Float32Array; free: Float32Array; reach: number }[] = []; let last = spots[0], most = 0; /** How large each file is by now against the end, and was when the building was arranged last. */ const share = new Map<number, number>(), laid = new Map<number, number>();
    days.forEach((day, k) => {
      let fresh = 0, stirred = false; for (const [i, size] of sizesBy[k] ?? []) if (place.has(i)) { share.set(i, size / 100); if (there.has(i) && size / 100 > 1.15 * (laid.get(i) ?? 1)) stirred = true; } for (const i of day.came) if (place.has(i)) { there.add(i); fresh++; } for (const i of day.left) if (there.delete(i)) fresh++; for (const [i, ...to] of day.uses) if (place.has(i)) { usesNow.set(i, to); stirred = true; }
      if (last && !fresh && !stirred) { spots.push(last); return; } if (!there.size) { last = { at: new Float32Array(0), free: new Float32Array(0), reach: 40 }; spots.push(last); return; }
      const held = new Set([...there].map(i => paths[i])), both = new Map<string, Tie>(), users = new Map<string, number>(), partners = new Map<string, string[]>();
      for (const i of there) for (const j of usesNow.get(i) ?? []) { const a = paths[i], b = paths[j]; if (!held.has(b) || a === b) continue; const key = a < b ? `${a}\0${b}` : `${b}\0${a}`, tie = both.get(key) ?? { a: a < b ? a : b, b: a < b ? b : a, count: countOf.get(key) ?? 1, up: 0 }; tie.up += a < b ? 1 : -1; both.set(key, tie); users.set(b, (users.get(b) ?? 0) + 1); (partners.get(a) ?? partners.set(a, []).get(a)!).push(b); (partners.get(b) ?? partners.set(b, []).get(b)!).push(a); }
      const first = !spot.size;
      // Where hardly anything is new or gone, hardly anything moves.
      const heat = first ? 1 : fresh / held.size > 0.01 ? 0.5 : 0.3, steps = first ? 260 : held.size > 1500 ? 60 : 90;
      for (const i of there) laid.set(i, share.get(i) ?? 1); const sizes = new Map([...there].map(i => [paths[i], radius.get(paths[i])! * (share.get(i) ?? 1) + cloudAt(users.get(paths[i]) ?? 0)])), now = only(nest, held)!, growth = new Growth(now, [...both.values()], sizes, doors, bowls.lay(now, [...both.values()], sizes, doors, heights), heights), stands = new Map(growth.paths.map((path, i): [string, Spot] => [path, [growth.x[i], growth.y[i], growth.z[i]]]));
      const order = [...there].sort((a, b) => a - b), keep = (from: Growth, into: Map<string, Spot>, /** Whether it comes laid out about its own middle, which is then what it is drawn back to. */ still = false): { r: number; at: Float32Array } => { // The body stays where it stood: what was there the day before has not moved on the whole, and what new files weigh draws it back to the middle little by little.
        const n = from.paths.length, mean = [0, 0, 0], stay = [0, 0, 0]; let known = 0; from.paths.forEach((path, i) => { const p = [from.x[i], from.y[i], from.z[i]], was = into.get(path); if (was) known++; for (const axis of [0, 1, 2]) { mean[axis] += p[axis] / n; if (was) stay[axis] += p[axis] - was[axis]; } });
        const [mx, my, mz] = still ? stay.map(v => known ? 0.85 * v / known : 0) : known ? stay.map((v, axis) => 0.8 * v / known + 0.2 * mean[axis]) : mean; let r = 0; from.paths.forEach((_, i) => { r = Math.max(r, Math.hypot(from.x[i] - mx, from.y[i] - my, from.z[i] - mz) + from.size[i]); }); into.clear(); from.paths.forEach((path, i) => into.set(path, [from.x[i] - mx, from.y[i] - my, from.z[i] - mz])); const spots = new Float32Array(order.length * 3); order.forEach((i, n) => spots.set(into.get(paths[i])!, 3 * n)); return { r, at: spots }; };
      // The same day by use alone. Who belongs together is asked of that day's files and what they used on it.
      const then = [...held].sort(), tiesThen = [...both.values()], graphThen = { ...graph, files: Object.fromEntries(then.map(path => [path, { ...files[path], outbound: files[path].outbound.filter(to => held.has(to)), inbound: files[path].inbound.filter(from => held.has(from)), edges: files[path].edges.filter(edge => edge.to === undefined || held.has(edge.to)) }])) };
      const looseStarts = new Map(then.map(path => [path, free.get(path) ?? (partners.get(path) ?? []).map(other => free.get(other)).find(Boolean) ?? stands.get(path)!])), one = keep(growth, spot, true), two = keep(new Growth(byUse(then, tiesThen, cloudsIn(graphThen), sizes), tiesThen, sizes, doors, first ? stands : looseStarts, GROW.apartByUse).run(steps, heat), free);
      // With no folders the islands lie far out: they come in as far as the room is large.
      const less = Math.min(1, (one.r + 40) / (two.r + 20)); last = { at: one.at, free: two.at.map(v => v * less), reach: one.r + 40 }; most = Math.max(most, last.reach); spots.push(last); for (const [path, at] of spot) stood.set(path, at); say(`${nest.path || "all"}, ${day.name}`, k / days.length);
    });
    // A building takes up whole spots of the ground: it grows when it has to, and gives one back only when there is a quarter too much.
    const spotsNow = spotsFor(own.length), fine = most * 1.05 / 32000; let now = 0;
    const text = new Map<Float32Array, string>(), write = (list: Float32Array): string => { let known = text.get(list); if (known === undefined) { known = packed(Int16Array.from(list, v => Math.round(v / fine))); text.set(list, known); } return known; };
    return { most: most * 1.03, fine, days: spots.map(({ at: places, free: without, reach }) => { const need = Math.ceil(spotsNow * reach / most) / spotsNow; if (need > now || need < now - 0.25) now = need; return { at: write(places), free: write(without), room: +now.toFixed(4) }; }) };
  }

  say("roots", 1); const packages = new Said(), versions = new Said(), named: readonly NamedDay[] = history ? history.named ?? [] : [{ lock, changed: Object.entries(files).map(([path, file]) => [path, namedIn(file)]) }];
  // What is named on a day and by which building is asked of the whole board, since the manifest may lie in another one.
  const houses = new Map(model.pieces.flatMap(({ name, files: theirs }) => theirs.map(path => [path, name]))), under = new PackagesUnder(path => houses.get(path)), stoodOn = named.map(({ changed }) => { under.turn(changed); return under.now(); });
  systems.forEach((system, i) => {
    const nest = nests.get(system.name); if (!nest) return; const piece = model.pieces[i], [, , w, d, h] = system.box, scale = FILLS * Math.min(w, d, h) / nest.radius, stand = new Map<string, [number, number]>(), lay = (at: Folder, x: number, z: number): void => { for (const unit of at.units) if (unit.folder) lay(unit.folder, x + unit.x, z + unit.z); else { const own = stood.get(unit.file!); stand.set(unit.file!, own ? [own[0] * scale, own[2] * scale] : [(x + unit.x) * scale, (z + unit.z) * scale]); } }; lay(nest, 0, 0);
    const own = new Set(stand.keys()), stands = model.roads.filter(road => road.kind === "stands" && road.from === piece.name).flatMap(road => model.pieces.filter(({ name, sealed }) => name === road.to && !sealed)); if (named.length) system.ground = groundOf({ days: named, asked: day => stoodOn[day].get(piece.name) ?? new Map(), stand, half: [w / 2, h / 2, d / 2], placeOf: path => index.get(path), names: packages, versions, libraries: stands.map(({ name, files: theirs }) => ({ name, users: usersOf(own, new Set(theirs)) })) }) ?? undefined;
    system.nest = slim(nest);
  });
  /** Which files of a system use those of another that it stands on, on a day; null while one of the two is not there. */
  function usersOf(own: ReadonlySet<string>, theirs: ReadonlySet<string>): (day: number) => string[] | null {
    if (!history) { const list = [...own].filter(path => files[path].outbound.some(to => theirs.has(to))); return () => list; }
    const { paths, days } = history, by = new Set<number>(); let done = -1, mine = 0, other = 0;
    return day => { while (done < day) { const { came, left, uses } = days[++done]; for (const [list, step] of [[came, 1], [left, -1]] as const) for (const i of list) { if (step < 0) by.delete(i); if (own.has(paths[i])) mine += step; if (theirs.has(paths[i])) other += step; } for (const [i, ...to] of uses) if (own.has(paths[i])) { if (to.some(j => theirs.has(paths[j]))) by.add(i); else by.delete(i); } } return mine && other && by.size ? [...by].map(i => paths[i]) : null; };
  }
  function slim(folder: Folder): SlimFolder { return { p: folder.path, n: folder.name, h: heightOf(folder), r: +folder.radius.toFixed(2), c: folder.files, u: folder.units.map(unit => [+unit.x.toFixed(1), +unit.y.toFixed(1), +unit.z.toFixed(1), +unit.radius.toFixed(1), unit.folder ? slim(unit.folder) : index.get(unit.file!)!]) }; }
  function marksOf(own: readonly string[], ghosts: readonly { label: string; files: readonly string[] }[]): Marks {
    const mark = (): Mark => ({ count: 0, first: [] }), marks: Marks = { missing: mark(), unread: mark(), unmatched: mark(), unknown: mark() }, note = (one: Mark, what: string, file?: string): void => { one.count++; /* Files read in part are marked in the room as well, so all of them are named. */ if (one.first.length < (one === marks.unread ? 2000 : 40)) one.first.push(file === undefined ? { what } : { what, file }); };
    for (const path of own) { const file = files[path]; for (const { written, path: to } of missingFilesOf(file)) note(marks.missing, to ?? written, path); if (file.unreadLines?.length) note(marks.unread, path, path); else if (file.archetype === "unsupported") note(marks.unknown, path, path); }
    for (const { label, files: from } of ghosts) note(marks.unmatched, label, from[0]); return marks;
  }
  const wordsOf = (path: string): string => shortly(files[path].description ?? "");
  return {
    title: model.title,
    regions: model.regions.map(region => ({ name: region.name, ...(region.about ? { about: region.about } : {}), ...linked(region.links), tint: region.tint, depth: region.depth, rect: rectAround(region.pieces.map(name => { const p = placed.get(name)!; return { x: p.x, y: p.y, w: p.w, d: p.d }; }), 74 - 18 * region.depth)! })),
    systems, roads: model.roads.filter(road => road.kind === "call" || road.count > 0).map(road => ({ from: road.from, to: road.to, kind: road.kind, over: road.over, door: road.door && { name: road.door.name, kind: road.door.kind ?? "" }, basis: road.basis, lines: [...new Map(road.lines.filter(line => index.has(line.from) && index.has(line.to)).map(line => [`${line.from}\0${line.to}`, [index.get(line.from)!, index.get(line.to)!] as [number, number]])).values()] })),
    files: list.map((path): SlimFile => [path, files[path].archetype ?? "unsupported", files[path].symbols.length, files[path].symbols.slice(0, 14).map(symbol => symbol.name), files[path].outbound.flatMap(to => index.get(to) ?? []), wordsOf(path), cloudOf.get(path) ?? -1, +cloud.get(path)!.toFixed(1), (loose.get(path) ?? [0, 0, 0]).map(v => +v.toFixed(1)) as [number, number, number]]),
    ties: ties.flatMap(({ a, b, count }): [number, number, number][] => { const i = index.get(a), j = index.get(b); return i === undefined || j === undefined ? [] : [[i, j, count]]; }), trips: (joined.stories ?? []).map(({ title, steps }) => ({ name: title, stops: steps.map(stopOf) })),
    ...(packages.list.length ? { packages: packages.list, versions: versions.list } : {}), ...(history ? { paths: history.paths, days: history.days } : {})
  };
}

/** The first of what a file says of itself, as words without their markup: to the end of a sentence where one ends in time, or else of a word. */
export function shortly(text: string, most = 220): string {
  const plain = text.replace(/\[([^\]]+)\]\([^)\s]*\)/gu, "$1").replace(/`+([^`]+)`+/gu, "$1").replace(/\*\*([^*]+)\*\*/gu, "$1").replace(/\s+/gu, " ").trim(); if (plain.length <= most) return plain;
  const head = plain.slice(0, most), end = Math.max(head.lastIndexOf(". "), head.lastIndexOf("? "), head.lastIndexOf("! ")); return end > most * 0.4 ? head.slice(0, end + 1) : `${head.slice(0, Math.max(1, head.lastIndexOf(" "))).replace(/[\s,;:.(-]+$/u, "")}\u2026`;
}
/** The last moment of a month, `May 2026`. */
const endOfMonth = (words: string): number => { const first = new Date(Date.parse(`1 ${words} UTC`)); return Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 1) - 1; };
/** Where a step of a story stands in the scene. A day it names in words, `#### May 30, 2026`, is a day of the history, and a month, `#### May 2026`, its last. */
export function stopOf({ held, words, when }: Pick<ToldStory["steps"][number], "held" | "words" | "when">): Stop {
  const day = when && /\d{4}/u.test(when) ? /^\p{L}+ \d{4}$/u.test(when) ? endOfMonth(when) : Date.parse(/^\d{4}-/u.test(when) ? `${when}T23:59:59.999Z` : `${when} 23:59:59.999 UTC`) : NaN, stop: Stop = { words, ...(Number.isNaN(day) ? {} : { day }), ...(when ? { title: when } : {}) }, read = held === undefined ? null : parseHeld(held); if (!read?.ok) return stop; const at = read.value;
  if (isReference(at)) { const end = (one: Address): string => "name" in one ? one.name.split(".")[0] : one.path; return { ...stop, wire: [end(at.from), end(at.to)] }; }
  switch (at.kind) { case "file": case "row": case "internals": return { ...stop, file: at.path }; case "folder": return { ...stop, folder: at.path.replace(/\/$/u, "") }; case "region": return { ...stop, region: at.name }; default: return { ...stop, system: at.name.split(".")[0] }; }
}
interface Wanted { to: string[]; ins: number; outs: number; way: [number, number]; files: string[]; count: number }
/** The ground a building takes: its middle, and how wide it is. */
export interface Ground { x: number; z: number; wide: number }
/** Whether two buildings have air between them: as much as half the larger one, so that one can see past them. A board is written in hundredths of its units, so a pixel says nothing. */
export function apart(a: Ground, b: Ground, by = 1): boolean { const least = (a.wide + b.wide) / 2 + Math.max(34, (Math.max(a.wide, b.wide) - 84) * 0.55 + 34) - 1.5; return Math.abs(a.x - b.x) * by >= least || Math.abs(a.z - b.z) * by >= least; }
/** The place nearest to this one where a building so wide has air on every side, on whole spots. */
export function roomFor({ x, z, wide }: Ground, others: readonly Ground[]): { x: number; z: number } {
  let best = { x, z }, near = Infinity; const steps = 1 + Math.ceil(others.reduce((most, other) => Math.max(most, other.wide), wide) * 2.4 / SPOT);
  for (let i = -steps; i <= steps; i++) for (let j = -steps; j <= steps; j++) { const at = { x: x + i * SPOT, z: z + j * SPOT }, far = Math.hypot(i, j); if (far < near && others.every(other => apart({ ...at, wide }, other))) { best = at; near = far; } }
  return best;
}
/** Moves the buildings apart from the middle of the board, all alike, until none stands on another's ground; and onto whole spots. */
function spread(boxes: Placed[]): Map<string, Placed> {
  const clear = (by: number): boolean => boxes.every((a, i) => boxes.every((b, j) => j <= i || apart({ x: a.cx, z: a.cy, wide: a.w }, { x: b.cx, z: b.cy, wide: b.w }, by))); let by = 1; while (by < 8 && !clear(by)) by += 0.05;
  return new Map(boxes.map(box => { const cx = box.cx * by, cy = box.cy * by; return [box.name, { ...box, cx, cy, x: cx - box.w / 2, y: cy - box.d / 2 }]; }));
}
/** From outside one sees best what stands nearest to a window. So that is what the window leads to, and behind it what that uses, step by step; and at the back what nothing outside ever comes to. */
function inwardOf(own: readonly string[], held: ReadonlySet<string>, uses: ReadonlyMap<string, ReadonlyMap<string, number>>, doors: readonly Door[]): Door[] {
  const inward: Door[] = [], seen = new Map(doors.map(({ file, toward }) => [file, { step: 0, toward }])), queue = [...seen.keys()];
  for (const at of queue) { const { step, toward } = seen.get(at)!; if (step) inward.push({ file: at, toward, pull: GROW.inward ** step }); for (const to of uses.get(at)?.keys() ?? []) if (!seen.has(to) && held.has(to)) { seen.set(to, { step: step + 1, toward }); queue.push(to); } }
  if (doors.length) { const sum = doors.reduce((all, { toward }) => [all[0] + toward[0], all[1] + toward[2]], [0, 0]), l = Math.hypot(...sum) || 1; for (const path of own) if (!seen.has(path)) inward.push({ file: path, toward: [sum[0] / l, 0, sum[1] / l], pull: -GROW.hidden }); }
  return inward;
}
/** Hangs the windows on the walls, each before its files, and none over another. */
function hangWindows(windows: Window[], wanted: readonly Wanted[], nest: Folder, box: Placed): void {
  const scale = FILLS * Math.min(box.w, box.d, box.h) / nest.radius, half = [box.w / 2, box.h / 2, box.d / 2], stand = new Map<string, Spot>(), lay = (at: Folder, x: number, y: number, z: number): void => { for (const unit of at.units) if (unit.folder) lay(unit.folder, x + unit.x, y + unit.y, z + unit.z); else stand.set(unit.file!, [x + unit.x, y + unit.y, z + unit.z]); }; lay(nest, 0, 0, 0);
  for (const [wx, wz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const here = wanted.filter(({ way }) => way[0] === wx && way[1] === wz); if (!here.length) continue;
    const long = wx ? half[2] : half[0], short = Math.min(long, half[1]), sides = here.map(({ count }) => sideOf(count) * short), glazed = sides.reduce((sum, side) => sum + side * side, 0) / (long * half[1]), less = Math.min(1, Math.sqrt(GLAZED / glazed));
    const at = here.map(({ files: behind }, i) => { const mean = behind.map(file => stand.get(file)!).reduce<number[]>(([x, y, z], p) => [x + p[0] / behind.length, y + p[1] / behind.length, z + p[2] / behind.length], [0, 0, 0]).map(v => v * scale), side = sides[i] * less, hold = (v: number, most: number): number => Math.max(-most, Math.min(most, v)); return { u: hold((wx ? mean[2] : mean[0]) * 1.2, long - side * 1.25), v: hold(mean[1] * 1.1 + 0.06 * half[1], half[1] - side * 1.25), side }; });
    for (let round = 0; round < 60; round++) for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) { const a = at[i], b = at[j], need = (a.side + b.side) * 1.2, du = b.u - a.u || 0.01, dv = b.v - a.v; if (Math.max(Math.abs(du), Math.abs(dv)) >= need) continue; const push = (need - Math.abs(du)) / 2 * Math.sign(du) * 0.5; a.u = Math.max(-(long - a.side * 1.15), a.u - push); b.u = Math.min(long - b.side * 1.15, b.u + push); if (Math.abs(b.u - a.u) < need && round > 20) { a.v = Math.max(-(half[1] - a.side * 1.15), a.v - 0.6); b.v = Math.min(half[1] - b.side * 1.15, b.v + 0.6); } }
    here.forEach((window, i) => { const { u, v, side } = at[i]; windows.push({ at: wx ? [wx * half[0], v, u] : [u, v, wz * half[2]], out: [wx, 0, wz], wide: side, high: side, round: true, count: window.count, ins: window.ins, outs: window.outs, panes: 1, files: window.files, to: window.to }); });
  }
  windows.sort((a, b) => b.count - a.count);
}
