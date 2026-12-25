/**
 * Lets every line of a held picture run forward. Of files that use one another in a circle, some line has to lead back
 * for as long as each file stands once. Here the file at one end of such a line stands a second time, as its twin, on the
 * side where the line then runs forward. The twin says only the names that its own lines touch, and every line ends at one
 * of the two and never at both.
 *
 * What is held keeps standing whole: a neighbour is split before it, and of two held files the one whose twin is smaller.
 * A folder's list is split too where it gathers files of both sides; there most files stand once still, in one of its two
 * lists.
 *
 * Pure: no DOM, and no measure but how many lines a card would have.
 */

/** One end of a line: the thing it stands at, the file it is about, and the name in that file. */
export interface ThreadEnd { thing: string; file: string; name: string | null }
/** A line between two names: `from` offers what `to` uses, and stands left of it. */
export interface Thread { from: ThreadEnd; to: ThreadEnd }

/** Which lines of a twin's file end at the twin: those of what it offers, or those of what it uses. */
export type Role = "offers" | "uses";

/** A second standing of a file, or of a folder's list. */
export interface Twin {
  /** The thing it is a twin of: a file, or the folder whose list it is part of. */
  of: string;
  role: Role;
  /** Whether it is a list of files, by the folder's name, and not one file's card. */
  list: boolean;
}

/** What tells a twin's name from that of its file. No path has it. */
const MARK = "\u0003";
/** How a file's or a list's twin is named among the things of a picture. */
export const twinKey = (of: string, role: Role): string => `${of}${MARK}${role}`;
/** The thing that a name on the map stands for: itself, or what it is a twin of. */
export const originOf = (thing: string): string => { const at = thing.indexOf(MARK); return at < 0 ? thing : thing.slice(0, at); };
/** Whether a name on the map is that of a twin. */
export const isTwin = (thing: string): boolean => thing.includes(MARK);

/** So many files of one list stand as cards of their own when they are split off; more stay a list. */
const AS_CARDS = 2;
/** The lines of a card round its names. */
const ROUND = 3;
/** What it costs to split what is held, in lines of a card: more than any neighbour. */
const HELD = 1_000;
/** And how much less it costs to keep a twin that stands already, so that a press on it does not take it from under the hand. */
const KEPT = 500;

/** What a split picture has in place of what it had: the same lines, each with the end it has now, and the twins. */
export interface Split<T extends Thread> { threads: T[]; twins: Map<string, Twin> }

const place = (end: ThreadEnd, role: Role): string => JSON.stringify([end.file, role]);

/**
 * Split what has to be split for every line to run forward. `runsBack` says which lines lead back while each thing stands
 * once; `stood` names the twins of the picture before this one, and `first` what is held that is to be split before the
 * rest that is.
 */
export function splitCircles<T extends Thread>(threads: readonly T[], runsBack: (thread: T) => boolean, isHeld: (file: string) => boolean, stood: ReadonlySet<string> = new Set(), first: string | null = null): Split<T> {
  const back = threads.filter(runsBack);
  if (!back.length) return { threads: [...threads], twins: new Map() };
  // Each file at an end of these lines could be the one that stands twice. The fewest lines of cards that take them all are added.
  interface Choice { file: string; thing: string; role: Role; takes: Set<T>; names: Set<string | null> }
  const choices = new Map<string, Choice>();
  for (const thread of back) for (const [end, role] of [[thread.from, "offers"], [thread.to, "uses"]] as const) {
    const key = place(end, role), choice = choices.get(key) ?? choices.set(key, { file: end.file, thing: end.thing, role, takes: new Set(), names: new Set() }).get(key)!;
    choice.takes.add(thread);
    choice.names.add(end.name);
  }
  const costOf = ({ file, thing, role, names }: Choice): number => ROUND + names.size + (isHeld(file) ? file === first ? HELD / 2 : HELD : 0) - ([twinKey(file, role), twinKey(thing, role)].some(key => stood.has(key)) ? KEPT : 0);
  const left = new Set(back), chosen: Choice[] = [];
  while (left.size) {
    const worth = [...choices.values()].filter(choice => !chosen.includes(choice)).map(choice => ({ choice, takes: [...choice.takes].filter(thread => left.has(thread)).length })).filter(({ takes }) => takes > 0);
    const { choice } = worth.reduce((best, each) => costOf(each.choice) / each.takes < costOf(best.choice) / best.takes ? each : best);
    chosen.push(choice);
    for (const thread of choice.takes) left.delete(thread);
  }
  // One that was chosen early may be needed no longer.
  for (const choice of [...chosen].sort((a, b) => costOf(b) - costOf(a))) if ([...choice.takes].every(thread => chosen.some(other => other !== choice && other.takes.has(thread)))) chosen.splice(chosen.indexOf(choice), 1);

  const inList = new Map<string, number>();
  for (const { file, thing, role } of chosen) if (thing !== file) inList.set(twinKey(thing, role), (inList.get(twinKey(thing, role)) ?? 0) + 1);
  const twins = new Map<string, Twin>(), moved = new Map<string, string>();
  for (const { file, thing, role } of chosen) {
    const list = thing !== file && (inList.get(twinKey(thing, role))! > AS_CARDS || stood.has(twinKey(thing, role))), of = list ? thing : file, key = twinKey(of, role);
    twins.set(key, { of, role, list });
    moved.set(JSON.stringify([file, role]), key);
  }
  let split = threads.map(thread => {
    if (!back.includes(thread)) return thread;
    const offers = moved.get(place(thread.from, "offers")), uses = offers === undefined ? moved.get(place(thread.to, "uses")) : undefined;
    return offers !== undefined ? { ...thread, from: { ...thread.from, thing: offers } } : uses !== undefined ? { ...thread, to: { ...thread.to, thing: uses } } : thread;
  });
  // A file that no line is left to where it stood stands once after all, and is no twin.
  for (const { file, thing, role } of chosen) {
    const key = twinKey(file, role);
    if (!twins.has(key) || isHeld(file) || split.some(({ from, to }) => [from, to].some(end => end.file === file && (end.thing === thing || end.thing === file)))) continue;
    twins.delete(key);
    const at = (end: ThreadEnd): ThreadEnd => end.thing === key ? { ...end, thing: file } : end;
    split = split.map(thread => ({ ...thread, from: at(thread.from), to: at(thread.to) }));
  }
  return { twins, threads: split };
}

/** Of the ways to split what is held, the one that the whole picture is cheapest with. A neighbour is split the same in all of them. */
export function cheapestSplit<T extends Thread>(threads: readonly T[], runsBack: (thread: T) => boolean, isHeld: (file: string) => boolean, stood: ReadonlySet<string>, priceOf: (split: Split<T>) => number): Split<T> {
  const held = [...new Set(threads.filter(thread => isHeld(thread.from.file) && isHeld(thread.to.file) && runsBack(thread)).flatMap(({ from, to }) => [from.file, to.file]))];
  const splits = new Map((held.length ? held : [null]).map(first => { const split = splitCircles(threads, runsBack, isHeld, stood, first); return [[...split.twins.keys()].sort().join(), split] as const; }));
  const all = [...splits.values()];
  // A press on a twin leaves it under the hand, whatever else would be cheaper now.
  const kept = all.filter(({ twins }) => [...twins.keys()].some(key => stood.has(key) && isHeld(originOf(key))));
  const some = kept.length ? kept : all;
  return some.length < 2 ? some[0] : some.map(split => ({ split, price: priceOf(split) })).reduce((best, each) => each.price < best.price ? each : best).split;
}
