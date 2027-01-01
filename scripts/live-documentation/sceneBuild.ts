/**
 * Prepares the one scene (`client/scene/`) for a site ahead of time: where every file stands on every day of the history, what
 * each change touched and how much, and the pitch every file has. All of it follows from the scan, its history and the
 * repository; a page can do the first day of it by itself in a few seconds, and all days take a minute or two.
 *
 * Only files that the scan holds are named, whatever else a change touched, so what a person left out stays out.
 */
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { folderMovesOf, pathInTheEnd } from "@live-documentation/engine/live-docs/history/lineage";
import { locksAt, locksIn, type LocksAsked } from "@live-documentation/engine/live-docs/history/locks";
import { graphOfShape } from "@live-documentation/engine/live-docs/history/queries";
import type { FileRows } from "@live-documentation/engine/live-docs/history/rows";
import { changeAt, timelineOfReader } from "@live-documentation/engine/live-docs/history/sequence";
import { renameShape, type Shape } from "@live-documentation/engine/live-docs/history/shape";
import { sizeReferenceOf, Stirring } from "@live-documentation/engine/live-docs/history/stir";
import { changesOf } from "@live-documentation/engine/live-docs/history/touched";
import type { LockFile } from "@live-documentation/engine/live-docs/lockFiles";
import { namedIn, namedThen, type Named } from "@live-documentation/engine/live-docs/packageNames";
import { memoryByteRangeSource, openHistoryPack } from "@live-documentation/stored-form/history";

import type { NamedDay } from "../../packages/explorer/src/client/scene/beneath";
import type { Called, SceneData, SlimWhen } from "../../packages/explorer/src/client/scene/payload";
import { placeScene } from "../../packages/explorer/src/client/scene/place";
import type { Moment } from "../../packages/explorer/src/client/scene/sound/cadence";
import { heardIn, momentsOf } from "../../packages/explorer/src/client/scene/sound/heard";
import { answer, ask, FIRST } from "../../packages/explorer/src/client/scene/sound/piece";
import type { Touched } from "../../packages/explorer/src/client/scene/sound/tune";

/** What a scene is made of. */
export interface SceneAsked {
  graph: LiveDocGraph;
  board: { text: string; path: string };
  /** The folder it is a scan of: the lock files beside its manifests are read there, as they are now, or from its repository as they were on each day. */
  folder?: string;
  /** Folders nobody outside uses, such as tests: they get no window at the front of a building. */
  aside?: readonly string[];
  /** The history, as its file's bytes; of its days so many, or all. */
  history?: Uint8Array;
  days?: number;
  /** The repository whose changes are read, from and until which day (`YYYY-MM-DD`; the history's own without), and at most how many of the last. */
  git?: string;
  since?: string;
  until?: string;
  last?: number;
  /** From when to when the piece went at which its sound was tuned, where that was another. */
  tuned?: [number, number];
  /** Told what is being done, and what share of it is done. */
  say?: (what: string, share?: number) => void;
}

type Files = LiveDocGraph["files"];

/**
 * Every file there ever was, each as it was last seen, and of every day what came, left and changed. What a folder held that
 * was moved whole later on stands where that folder is in the end, so that a building has its own past and not only what
 * came after it got its present name; `was` keeps what each such file was called until then.
 */
async function historyOf(bytes: Uint8Array, today: LiveDocGraph, most: number | undefined, folder: string | undefined): Promise<{ graph: LiveDocGraph; paths: string[]; days: SlimWhen[]; named: NamedDay[]; unread: string[]; was: Called[]; measured: [file: number, names: number, bytes?: number][][]; from: number; to: number; whole: boolean }> {
  const pack = await openHistoryPack(memoryByteRangeSource(bytes)); if (!pack.ok) throw new Error(`The history could not be opened: ${pack.reason}`);
  const reader = pack.value, evenings = new Map<string, number>();
  // A history read once a month is told in months.
  const monthly = reader.head.source.sampling.rule === "monthly", nameOf = (day: string, years: boolean): string => monthly ? new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }) : new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC", ...(years ? { year: "numeric" } : {}) });
  reader.commits.forEach((commit, step) => { if (step <= reader.stepCount) evenings.set(new Date(commit.date).toISOString().slice(0, 10), step); });
  let list = [...evenings];
  if (most && list.length > most) { const every = (list.length - 1) / (most - 1), all = list; list = Array.from({ length: most }, (_, i) => all[Math.round(i * every)]); }
  const ever: Files = {}, days: { day: string; came: string[]; left: string[]; changed: string[]; moved: number; uses: Map<string, string[]>; stirs: Map<string, number>; measured: [at: string, names: number, bytes?: number][] }[] = [], sizes = new Map<string, string>();
  // How much each step moved is told of the day it lies in, also where only some of the days are shown.
  await reader.ensureAllShapeChunks(); const line = timelineOfReader(reader), begun = await reader.shapeAt(0), walk = new Stirring(begun, sizeReferenceOf((await reader.shapeAt(reader.stepCount)).files.values())), moves = folderMovesOf(line); let walked = 0;
  const atEnd = (much: Map<string, number>, step: number, gone: ReadonlySet<string> = new Set()): Map<string, number> => new Map([...much].map(([at, each]) => [pathInTheEnd(moves, at, gone.has(at) ? step - 1 : step), each])); let stirs = atEnd(walk.begin(begun.edges), 0);
  /** The files of a step where they stand in the end; two that would stand in one place stay what they were called. */
  const settled = (shape: Shape, step: number): { shape: Shape; called: Map<string, string> } => {
    const called = new Map<string, string>(), pairs: [string, string][] = []; if (!moves.some(move => move.step > step)) return { shape, called };
    for (const at of shape.files.keys()) { const end = pathInTheEnd(moves, at, step); if (end !== at && !shape.files.has(end) && !called.has(end)) { called.set(end, at); pairs.push([at, end]); } } return { shape: renameShape(shape, pairs), called };
  };
  const was: [at: string, before: number, path: string][] = []; let calledBefore = new Map<string, string>();
  const says = (one: Files[string]): string => `${one.symbols.map(symbol => symbol.name).sort().join()}|${[...one.outbound].sort().join()}`;
  let before: Files = {};
  // What each file named outside the map on each day, told where it is another than the day before; and where its manifests lay, for the lock files that lie beside them.
  const outside = new WeakMap<FileRows, Named>(), alike = new Map<string, Named>(), names: { changed: [string, Named | null][]; homes: Map<string, string> }[] = [], asks: LocksAsked[] = []; let namedBefore = new Map<string, Named>();
  const namesOf = (rows: FileRows): Named => { let one = outside.get(rows); if (!one) { const named = namedThen(rows), key = `${named.manifest}\0${named.labels.join("\0")}`; outside.set(rows, one = alike.get(key) ?? named); alike.set(key, one); } return one; };
  const nameDay = async (step: number, called: ReadonlyMap<string, string>): Promise<void> => {
    const ends = new Map([...called].map(([end, at]) => [at, end])), now = new Map<string, Named>(), homes = new Map<string, string>(), home = (path: string): string => path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : ""; for (const [at, rows] of await reader.rowsAt(step)) { const end = ends.get(at) ?? at, named = namesOf(rows as FileRows); now.set(end, named); if (named.manifest) homes.set(home(at), home(end)); }
    names.push({ changed: [...[...now].filter(([at, named]) => namedBefore.get(at) !== named), ...[...namedBefore.keys()].filter(at => !now.has(at)).map((at): [string, null] => [at, null])], homes }); asks.push({ commit: reader.commits[step].id, folders: [...homes.keys()] }); namedBefore = now;
  };
  for (const [day, step] of list) {
    const { shape, called } = settled(await reader.shapeAt(step), step), { files } = graphOfShape(shape), now = Object.keys(files), k = days.length; await nameDay(step, called);
    for (const at of now) {
      const known = Object.hasOwn(ever, at) ? ever[at] : undefined, one = files[at];
      if (!known) { ever[at] = one; continue; }
      const edges = new Map([...known.edges, ...one.edges].map(edge => [`${edge.to ?? ""}|${edge.label}|${edge.toSymbol ?? ""}|${edge.kind ?? ""}`, edge]));
      ever[at] = { ...known, ...one, outbound: [...new Set([...known.outbound, ...one.outbound])], inbound: [...new Set([...known.inbound, ...one.inbound])], edges: [...edges.values()], symbols: one.symbols.length >= known.symbols.length ? one.symbols : known.symbols };
    }
    const had = before, came = now.filter(at => !Object.hasOwn(had, at)), left = Object.keys(had).filter(at => !Object.hasOwn(files, at)), anew = days.length ? now.filter(at => Object.hasOwn(had, at) && says(had[at]) !== says(files[at])) : [];
    // A name ends on the day the folder was moved, or with the file.
    const other = [...calledBefore].filter(([at, path]) => called.get(at) !== path); for (const [at, path] of other) was.push([at, k, path]); const moved = other.filter(([at]) => Object.hasOwn(files, at)).map(([at]) => at); calledBefore = called;
    // What was written in, grew or shrank has changed, whether it uses anything else now or not.
    const touched = new Set([...anew, ...moved]); while (walked < step) { const change = changeAt(line, ++walked); for (const at of [...change.modified, ...change.resized.map(([at]) => at), ...change.bytesChanged.map(([at]) => at), ...change.renamed.map(([, to]) => to)]) touched.add(pathInTheEnd(moves, at, walked)); for (const [at, much] of atEnd(walk.by(change), walked, new Set(change.dead))) stirs.set(at, (stirs.get(at) ?? 0) + much); }
    const much = stirs; stirs = new Map();
    const measured = [...shape.files].flatMap(([at, { symbols, fileBytes }]): [string, number, number?][] => { const key = `${symbols} ${fileBytes}`; if (sizes.get(at) === key) return []; sizes.set(at, key); return [fileBytes === undefined ? [at, symbols] : [at, symbols, fileBytes]]; }); days.push({ day, stirs: much, measured, came, left, changed: days.length ? [...touched].filter(at => Object.hasOwn(had, at) && Object.hasOwn(files, at)) : [], moved: moved.length, uses: new Map([...came, ...anew].map(at => [at, files[at].outbound.filter(to => Object.hasOwn(files, to) && to !== at)])) });
    before = files;
  }
  for (const [at, path] of calledBefore) was.push([at, days.length, path]);
  // A lock file knows folders by the names they had; here they have those of the end.
  const read = folder === undefined ? { locks: asks.map(() => null), unread: [] } : await locksAt(folder, asks), named = names.map(({ changed, homes }, k): NamedDay => ({ changed, lock: atTheEnd(read.locks[k], homes) }));
  // A scan may be newer than the history beside it. What it holds and the last day does not comes on that day, and what it holds no
  // more goes: otherwise a file that the search finds and the 2D map shows has no place here, and nobody is told (January 1, 2027).
  const last = days.at(-1)!, fresh = Object.keys(today.files).filter(at => !Object.hasOwn(before, at)), gone = Object.keys(before).filter(at => !Object.hasOwn(today.files, at)), other = new Set([...fresh, ...gone]);
  if (other.size) {
    const there = (at: string): string[] => [...new Set(today.files[at].outbound)].filter(to => to !== at && Object.hasOwn(today.files, to));
    for (const at of fresh) { const known = Object.hasOwn(ever, at) ? ever[at] : undefined; ever[at] = { ...today.files[at], outbound: [...new Set([...known?.outbound ?? [], ...there(at)])], inbound: [...new Set([...known?.inbound ?? [], ...today.files[at].inbound])] }; }
    for (const [at, { outbound }] of Object.entries(today.files)) if (outbound.some(to => other.has(to)) || Object.hasOwn(before, at) && before[at].outbound.some(to => other.has(to))) { last.uses.set(at, there(at)); ever[at] = { ...ever[at], outbound: [...new Set([...ever[at].outbound, ...there(at)])] }; for (const to of there(at)) if (!ever[to].inbound.includes(at)) ever[to] = { ...ever[to], inbound: [...ever[to].inbound, at] }; }
    for (const at of fresh) last.uses.set(at, there(at)); for (const at of gone) last.uses.delete(at);
    const came = new Set(last.came), left = new Set(last.left); for (const at of fresh) if (!left.delete(at)) came.add(at); for (const at of gone) if (!came.delete(at)) left.add(at);
    last.came = [...came]; last.left = [...left]; last.changed = last.changed.filter(at => !other.has(at)); for (const at of gone) last.stirs.delete(at);
    const told = named.at(-1)!; told.changed = [...told.changed.filter(([at]) => !other.has(at)), ...fresh.map((at): [string, Named] => [at, namedIn(today.files[at])]), ...gone.map((at): [string, null] => [at, null])];
  }
  // Today's scan knows more of what is there now than the history does: its names, its packages, and what was left unread.
  for (const [at, one] of Object.entries(today.files)) if (Object.hasOwn(ever, at)) ever[at] = { ...one, outbound: ever[at].outbound, inbound: ever[at].inbound };
  const paths = Object.keys(ever).sort(), place = new Map(paths.map((at, i) => [at, i])), short = (some: Iterable<string>): number[] => [...some].map(at => place.get(at)!), years = list[0][0].slice(0, 4) !== list.at(-1)![0].slice(0, 4);
  return { named, measured: days.map(({ measured }) => measured.map(([at, names_, bytes]): [number, number, number?] => bytes === undefined ? [place.get(at)!, names_] : [place.get(at)!, names_, bytes])), unread: read.unread, from: Date.parse(reader.commits[0].date), to: Date.parse(reader.commits.at(-1)!.date), whole: !reader.head.window, graph: { ...today, files: ever }, paths, was: was.map(([at, day, path]) => [place.get(at)!, day, path]), days: days.map(({ day, came, left, changed, moved, uses, stirs: much }) => ({ name: nameOf(day, years), at: Date.parse(`${day}T23:59:59.999Z`), came: short(came), left: short(left), changed: short(changed), ...(moved ? { moved } : {}), uses: [...uses].map(([at, to]) => [place.get(at)!, ...short(to)]), stirs: [...much].flatMap(([at, each]) => { const i = place.get(at), tenths = Math.round(each * 10); return i === undefined || !tenths ? [] : [i, tenths]; }) })) };
}

/** The same lock file for every day on which it and its folders are the same, so that a day on which nothing moved is known as one. */
const endings = new WeakMap<LockFile, Map<string, LockFile>>();
function atTheEnd(lock: LockFile | null, homes: ReadonlyMap<string, string>): LockFile | null {
  const moved = [...homes].filter(([then, end]) => then !== end); if (!lock || !moved.length) return lock; const known = endings.get(lock) ?? endings.set(lock, new Map()).get(lock)!, key = moved.flat().join("\0"); let one = known.get(key); if (!one) known.set(key, one = { ...lock, declared: new Map([...lock.declared].map(([at, asks]) => [homes.get(at) ?? at, asks])) }); return one;
}

/** Makes the scene of a scan, with as much of its past as is asked for. */
export async function buildScene({ graph, board, folder, aside, history, days, git, since, until, last, tuned, say = () => undefined }: SceneAsked): Promise<SceneData> {
  let read: Awaited<ReturnType<typeof historyOf>> | undefined;
  if (history) { read = await historyOf(history, graph, days, folder); say(`${read.paths.length} files over ${read.days.length} days, ${read.days[0].name} to ${read.days.at(-1)!.name}`); }
  const now = read || folder === undefined ? { lock: null, unread: read?.unread ?? [] } : await locksIn(folder, [...new Set(Object.values(graph.files).flatMap(file => namedIn(file).manifest ? [file.codePath.includes("/") ? file.codePath.slice(0, file.codePath.lastIndexOf("/")) : ""] : []))]);
  if (now.unread.length) say(`${now.unread.length} lock ${now.unread.length === 1 ? "file" : "files"} could not be read: ${now.unread.slice(0, 5).join(", ")}`);
  const data: SceneData = placeScene({ graph: read?.graph ?? graph, board, lock: now.lock, aside, history: read && { paths: read.paths, days: read.days, named: read.named, measured: read.measured }, say });
  if (read?.was.length) data.was = read.was;
  if (git) {
    const places = new Map((data.paths ?? data.files.map(([at]) => at)).map((at, i) => [at, i])), { inside, changes: all } = await changesOf(git), named = new Map<string, Called[]>(), from = since ? Date.parse(`${since}T00:00:00Z`) : read?.from ?? -Infinity, to = until ? Date.parse(`${until}T23:59:59Z`) : read?.to ?? Infinity;
    for (const each of data.was ?? []) (named.get(each[2]) ?? named.set(each[2], []).get(each[2])!).push(each);
    const moments = all.flatMap(({ at, words, ...fates }): Moment[] => {
      // A folder was moved on the day that ends after the change, or on one still to come: until then a file has the name it had.
      const day = data.days?.findIndex(each => each.at >= at) ?? -1, of = (rows: [string, number][]): [number, number][] => rows.flatMap(([file, lines]): [number, number][] => { const i = named.get(inside + file)?.find(([, before]) => day >= 0 && before >= day)?.[0] ?? places.get(inside + file); return i === undefined ? [] : [[i, lines]]; }), came = of(fates.came), changed = of(fates.changed), left = of(fates.left);
      return came.length + changed.length + left.length ? [{ at, words, came: came.map(one => one[0]), changed: changed.map(one => one[0]), left: left.map(one => one[0]), lines: [...came, ...changed, ...left].map(one => one[1]) }] : [];
    });
    const heard = moments.filter(({ at }) => at >= from && at <= to), told = last ? heard.slice(-last) : heard;
    data.moments = told;
    // A part of a history says nothing of what was before it.
    if (told.length && read?.whole !== false) data.past = moments.filter(({ at }) => at < told[0].at).map(({ at, came, changed, left }): Touched => ({ at, files: [...came, ...changed, ...left] })); if (tuned) data.tuned = tuned; say(`${told.length} changes of ${all.length}`);
  }
  // The pitches are found here, so that nobody waits for them.
  if (data.moments ?? data.days) { const question = ask(heardIn(data), momentsOf(data), FIRST, data.past, data.tuned), { pitches } = answer(question); data.pitches = question.items.flatMap(({ file }, i): [number, number][] => Number.isNaN(pitches[i]) ? [] : [[file, Math.round(pitches[i] * 120) / 120]]); say("tuned"); }
  return data;
}
