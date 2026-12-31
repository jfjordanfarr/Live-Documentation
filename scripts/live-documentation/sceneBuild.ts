/**
 * Prepares the one scene (`client/scene/`) for a site ahead of time: where every file stands on every day of the history, what
 * each change touched and how much, and the pitch every file has. All of it follows from the scan, its history and the
 * repository; a page can do the first day of it by itself in a few seconds, and all days take a minute or two.
 *
 * Only files that the scan holds are named, whatever else a change touched, so what a person left out stays out.
 */
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { graphOfShape } from "@live-documentation/engine/live-docs/history/queries";
import { changesOf } from "@live-documentation/engine/live-docs/history/touched";
import type { LockFile } from "@live-documentation/engine/live-docs/lockFiles";
import { memoryByteRangeSource, openHistoryPack } from "@live-documentation/stored-form/history";

import type { SceneData, SlimWhen } from "../../packages/explorer/src/client/scene/payload";
import { placeScene } from "../../packages/explorer/src/client/scene/place";
import type { Moment } from "../../packages/explorer/src/client/scene/sound/cadence";
import { heardIn, momentsOf } from "../../packages/explorer/src/client/scene/sound/heard";
import { answer, ask, FIRST } from "../../packages/explorer/src/client/scene/sound/piece";
import type { Touched } from "../../packages/explorer/src/client/scene/sound/tune";

/** What a scene is made of. */
export interface SceneAsked {
  graph: LiveDocGraph;
  board: { text: string; path: string };
  lock?: LockFile | null;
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

/** Every file there ever was, each as it was last seen, and of every day what came, left and changed. */
async function historyOf(bytes: Uint8Array, today: LiveDocGraph, most: number | undefined): Promise<{ graph: LiveDocGraph; paths: string[]; days: SlimWhen[]; from: number; to: number; whole: boolean }> {
  const pack = await openHistoryPack(memoryByteRangeSource(bytes)); if (!pack.ok) throw new Error(`The history could not be opened: ${pack.reason}`);
  const reader = pack.value, evenings = new Map<string, number>();
  const nameOf = (day: string, years: boolean): string => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC", ...(years ? { year: "numeric" } : {}) });
  reader.commits.forEach((commit, step) => { if (step <= reader.stepCount) evenings.set(new Date(commit.date).toISOString().slice(0, 10), step); });
  let list = [...evenings];
  if (most && list.length > most) { const every = (list.length - 1) / (most - 1), all = list; list = Array.from({ length: most }, (_, i) => all[Math.round(i * every)]); }
  const ever: Files = {}, days: { day: string; came: string[]; left: string[]; changed: string[]; uses: Map<string, string[]> }[] = [];
  const says = (one: Files[string]): string => `${one.symbols.map(symbol => symbol.name).sort().join()}|${[...one.outbound].sort().join()}`;
  let before: Files = {};
  for (const [day, step] of list) {
    const { files } = graphOfShape(await reader.shapeAt(step)), now = Object.keys(files);
    for (const at of now) {
      const known = Object.hasOwn(ever, at) ? ever[at] : undefined, one = files[at];
      if (!known) { ever[at] = one; continue; }
      const edges = new Map([...known.edges, ...one.edges].map(edge => [`${edge.to ?? ""}|${edge.label}|${edge.toSymbol ?? ""}|${edge.kind ?? ""}`, edge]));
      ever[at] = { ...known, ...one, outbound: [...new Set([...known.outbound, ...one.outbound])], inbound: [...new Set([...known.inbound, ...one.inbound])], edges: [...edges.values()], symbols: one.symbols.length >= known.symbols.length ? one.symbols : known.symbols };
    }
    const had = before, came = now.filter(at => !Object.hasOwn(had, at)), changed = days.length ? now.filter(at => Object.hasOwn(had, at) && says(had[at]) !== says(files[at])) : [];
    days.push({ day, came, left: Object.keys(had).filter(at => !Object.hasOwn(files, at)), changed, uses: new Map([...came, ...changed].map(at => [at, files[at].outbound.filter(to => Object.hasOwn(files, to) && to !== at)])) });
    before = files;
  }
  // Today's scan knows more of what is there now than the history does: its names, its packages, and what was left unread.
  for (const [at, one] of Object.entries(today.files)) if (Object.hasOwn(ever, at)) ever[at] = { ...one, outbound: ever[at].outbound, inbound: ever[at].inbound };
  const paths = Object.keys(ever).sort(), place = new Map(paths.map((at, i) => [at, i])), short = (some: Iterable<string>): number[] => [...some].map(at => place.get(at)!), years = list[0][0].slice(0, 4) !== list.at(-1)![0].slice(0, 4);
  return { from: Date.parse(reader.commits[0].date), to: Date.parse(reader.commits.at(-1)!.date), whole: !reader.head.window, graph: { ...today, files: ever }, paths, days: days.map(({ day, came, left, changed, uses }) => ({ name: nameOf(day, years), at: Date.parse(`${day}T23:59:59.999Z`), came: short(came), left: short(left), changed: short(changed), uses: [...uses].map(([at, to]) => [place.get(at)!, ...short(to)]) })) };
}

/** Makes the scene of a scan, with as much of its past as is asked for. */
export async function buildScene({ graph, board, lock = null, aside, history, days, git, since, until, last, tuned, say = () => undefined }: SceneAsked): Promise<SceneData> {
  let read: Awaited<ReturnType<typeof historyOf>> | undefined;
  if (history) { read = await historyOf(history, graph, days); say(`${read.paths.length} files over ${read.days.length} days, ${read.days[0].name} to ${read.days.at(-1)!.name}`); }
  const data = placeScene({ graph: read?.graph ?? graph, board, lock, aside, history: read && { paths: read.paths, days: read.days }, say });
  if (git) {
    const places = new Map((data.paths ?? data.files.map(([at]) => at)).map((at, i) => [at, i])), { inside, changes: all } = await changesOf(git), from = since ? Date.parse(`${since}T00:00:00Z`) : read?.from ?? -Infinity, to = until ? Date.parse(`${until}T23:59:59Z`) : read?.to ?? Infinity;
    const moments = all.flatMap(({ at, words, ...fates }): Moment[] => {
      const of = (rows: [string, number][]): [number, number][] => rows.flatMap(([file, lines]): [number, number][] => { const i = places.get(inside + file); return i === undefined ? [] : [[i, lines]]; }), came = of(fates.came), changed = of(fates.changed), left = of(fates.left);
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
