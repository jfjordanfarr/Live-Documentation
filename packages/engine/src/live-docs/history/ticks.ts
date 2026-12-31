/**
 * The steps that touch what is pinned, split as the plan's C3 splits them:
 * the major ticks, where the graph's shape of a pinned file changed, and the
 * minor ticks, where the version control saw its content change and the graph
 * saw nothing.
 *
 * @remarks
 * In the owner's words of 2026-10-17, "the kind of quantum leap events are
 * major ticks and the update-only changes are minor ticks". A major tick is a
 * step in which a pinned file was born, died, was renamed, resized, rekinded
 * or re-marked as an entry, an edge from or to it came, went or changed its
 * count, or a link from its authored words to a document came or went (since
 * 2026-10-20); for a pinned directory, any file under it, and for the scan root
 * every file. A minor tick is a step
 * that is no major tick and in which a pinned file was touched. With nothing
 * pinned every step is a major tick.
 *
 * A pin names a path as it stands at one step, today's by default, and is
 * followed through the renames on either side of it, so that a file pinned
 * after its move is still found in the steps before it, under its old name.
 * A directory is followed through the directory renames that carry it. The
 * following is also offered on its own, for the Explorer's tray and step
 * panel (the plan's C4, 2026-10-18): where today's pins stand at a step, and
 * where a file of one step stands at another, or at which step it ceased to.
 *
 * @module
 */

import { changeAt, commitCount, seek, type TimelineInput } from "./sequence";
import type { ShapeChange } from "./shape";
import { sizeReferenceOf, Stirring, stirOf } from "./stir";

/** What is pinned: files and directories, by path. */
export interface Pins {
  files: readonly string[];
  directories: readonly string[];
}

/** The steps that touch what is pinned, in order. */
export interface Ticks {
  major: number[];
  minor: number[];
  /** How much each step moved of what is pinned, or of everything, the first step's own among them ({@link stirsFor}); absent until all of the history is read. */
  much?: readonly number[];
}

/**
 * The major and minor ticks of the pins over the sequence's steps.
 *
 * @param sequence - The sequence.
 * @param pins - What is pinned, by path at the step `at`.
 * @param at - The step the pins' paths are read at; the last step by default.
 */
export function ticksFor(sequence: TimelineInput, pins: Pins, at: number = commitCount(sequence) - 1): Ticks {
  const steps = commitCount(sequence) - 1;
  checkStep(sequence, at, "pins cannot be read at");
  if (pins.files.length === 0 && pins.directories.length === 0) {
    return { major: Array.from({ length: steps }, (_, index) => index + 1), minor: [] };
  }
  const { changes, pinned } = pinnedThrough(sequence, pins, at);
  const ticks: Ticks = { major: [], minor: [] };
  for (let step = 1; step <= steps; step += 1) {
    const before = pinned[step - 1];
    const after = pinned[step];
    const change = changes[step];
    if (shapeTouches(change, (path) => holdsPath(before, path), (path) => holdsPath(after, path))) {
      ticks.major.push(step);
    } else if (change.modified.some((path) => holdsPath(after, path))) {
      ticks.minor.push(step);
    }
  }
  return ticks;
}

/** Every step's change, and the pins as they stand after each step, followed through the renames on either side of `at`. */
function pinnedThrough(sequence: TimelineInput, pins: Pins, at: number): { changes: ShapeChange[]; pinned: PinnedPaths[] } {
  const steps = commitCount(sequence) - 1, changes: ShapeChange[] = [], pinned: PinnedPaths[] = [];
  for (let step = 1; step <= steps; step += 1) changes[step] = changeAt(sequence, step);
  pinned[at] = { files: new Set(pins.files), directories: new Set(pins.directories) };
  for (let step = at; step >= 1; step -= 1) pinned[step - 1] = followed(pinned[step], changes[step], "back");
  for (let step = at + 1; step <= steps; step += 1) pinned[step] = followed(pinned[step - 1], changes[step], "forward");
  return { changes, pinned };
}

/** What every step of a history did to each file, worked out once for each history. */
const stirred = new WeakMap<TimelineInput, Map<string, number>[]>();
function stirredIn(sequence: TimelineInput, changes: readonly ShapeChange[]): Map<string, number>[] {
  const known = stirred.get(sequence); if (known) return known;
  const last = changes.length - 1, first = seek(sequence, 0), walk = new Stirring(first, sizeReferenceOf(seek(sequence, Math.max(0, last)).files.values()));
  const all = [walk.begin(first.edges)]; for (let step = 1; step <= last; step += 1) all[step] = walk.by(changes[step]); stirred.set(sequence, all); return all;
}

/**
 * How much each step moved of what is pinned, or with nothing pinned of everything (`stir.ts`): how tall its mark stands, and
 * by which the landmarks are found. Every step's change has to be there to be read.
 */
export function stirsFor(sequence: TimelineInput, pins: Pins, at: number = commitCount(sequence) - 1): number[] {
  checkStep(sequence, at, "pins cannot be read at");
  // The root, pinned, holds every file.
  const whole = pins.files.length === 0 && pins.directories.length === 0, { changes, pinned } = pinnedThrough(sequence, whole ? { files: [], directories: [""] } : pins, at), all = stirredIn(sequence, changes);
  let there = 0; for (const path of seek(sequence, 0).files.keys()) if (holdsPath(pinned[0], path)) there += 1;
  return all.map((much, step) => {
    if (step) {
      const change = changes[step], before = pinned[step - 1], after = pinned[step];
      for (const [path] of change.born) if (holdsPath(after, path)) there += 1;
      for (const path of change.dead) if (holdsPath(before, path)) there -= 1;
      for (const [from, to] of change.renamed) there += Number(holdsPath(after, to)) - Number(holdsPath(before, from));
    }
    const held: number[] = []; for (const [path, each] of much) if (holdsPath(pinned[step], path) || step > 0 && holdsPath(pinned[step - 1], path)) held.push(each);
    return stirOf(held, there);
  });
}

/**
 * The pins' paths as they stand at step `to`, read at step `at` and followed
 * through the renames between, in either direction: a file pinned today found
 * under its old name at an earlier step, or a path of an earlier step carried
 * to its name today. Each list answers the one given, path for path, in its
 * order. A path that no rename touches keeps its name whether or not a file
 * stands at it; whether one does is the shape's to say, and whether a file
 * was yet born is {@link followPath}'s.
 */
export function followPins(sequence: TimelineInput, pins: Pins, at: number, to: number): Pins {
  checkStep(sequence, at, "pins cannot be read at");
  checkStep(sequence, to, "pins cannot be followed to");
  let files = [...pins.files];
  let directories = [...pins.directories];
  for (let step = at; step > to; step -= 1) {
    const change = changeAt(sequence, step);
    files = files.map((path) => fileAcross(path, change, "back"));
    directories = directories.map((path) => directoryAcross(path, change, "back"));
  }
  for (let step = at + 1; step <= to; step += 1) {
    const change = changeAt(sequence, step);
    files = files.map((path) => fileAcross(path, change, "forward"));
    directories = directories.map((path) => directoryAcross(path, change, "forward"));
  }
  return { files, directories };
}

/** Where a file of one step stands at another, or the step at which it ceased to on the way. */
export interface FollowedPath {
  /** The file's path at the step asked for, followed through the renames between; null when it does not stand there. */
  path: string | null;
  /**
   * The step the answer is read at: the step asked for when the file stands
   * there; otherwise, going forward, the step at which it died, and, going
   * back, the step at which it was born, before which it did not exist.
   */
  step: number;
}

/**
 * Follows one file, standing at `path` at step `from`, to step `to`. A file
 * below the version control's similarity threshold is a death and a birth,
 * shown as such, so a later file at the same path is another file.
 */
export function followPath(sequence: TimelineInput, path: string, from: number, to: number): FollowedPath {
  checkStep(sequence, from, "a path cannot be read at");
  checkStep(sequence, to, "a path cannot be followed to");
  let current = path;
  for (let step = from + 1; step <= to; step += 1) {
    const change = changeAt(sequence, step);
    current = change.renamed.find(([old]) => old === current)?.[1] ?? current;
    if (change.dead.includes(current)) {
      return { path: null, step };
    }
  }
  for (let step = from; step > to; step -= 1) {
    const change = changeAt(sequence, step);
    if (change.born.some(([born]) => born === current)) {
      return { path: null, step };
    }
    current = change.renamed.find(([, renamed]) => renamed === current)?.[0] ?? current;
  }
  return { path: current, step: to };
}

function checkStep(sequence: TimelineInput, step: number, what: string): void {
  const steps = commitCount(sequence) - 1;
  if (!Number.isInteger(step) || step < 0 || step > steps) {
    throw new RangeError(`the sequence has steps 0 to ${steps}; ${what} ${step}`);
  }
}

interface PinnedPaths {
  files: Set<string>;
  directories: Set<string>;
}

/** The pins across one step: forward from before it to after it, or back from after it to before it. */
function followed(pins: PinnedPaths, change: ShapeChange, way: "forward" | "back"): PinnedPaths {
  return {
    files: new Set([...pins.files].map((path) => fileAcross(path, change, way))),
    directories: new Set([...pins.directories].map((path) => directoryAcross(path, change, way)))
  };
}

/** A file's path across one step's renames, forward or back. */
function fileAcross(path: string, change: ShapeChange, way: "forward" | "back"): string {
  for (const [from, to] of change.renamed) {
    if (way === "forward" ? from === path : to === path) {
      return way === "forward" ? to : from;
    }
  }
  return path;
}

/** A directory's path across one step's directory renames, forward or back: the innermost renamed directory that holds it carries it. */
function directoryAcross(path: string, change: ShapeChange, way: "forward" | "back"): string {
  let best: [string, string] | undefined;
  for (const [renamedFrom, renamedTo] of change.directoriesRenamed) {
    const [from, to] = way === "forward" ? [renamedFrom, renamedTo] : [renamedTo, renamedFrom];
    if ((path === from || path.startsWith(`${from}/`)) && (!best || from.length > best[0].length)) {
      best = [from, to];
    }
  }
  return best ? `${best[1]}${path.slice(best[0].length)}` : path;
}

function holdsPath(pins: PinnedPaths, path: string): boolean {
  if (pins.files.has(path)) {
    return true;
  }
  for (const directory of pins.directories) {
    // The scan root, pinned, holds every file: the Explorer's Whole (2026-11-02).
    if (directory === "" || path.startsWith(`${directory}/`)) {
      return true;
    }
  }
  return false;
}

/**
 * Whether the step changed the shape of a pinned file. A change's paths are
 * read where they stand: a dead file's before the step, everything else's
 * after it; an edge removed names a dead end by its path before the step and
 * a surviving end by its path after.
 */
function shapeTouches(change: ShapeChange, heldBefore: (path: string) => boolean, heldAfter: (path: string) => boolean): boolean {
  const eitherEnd = ([from, to]: readonly [string, string, ...unknown[]], held: (path: string) => boolean): boolean => held(from) || held(to);
  return (
    change.born.some(([path]) => heldAfter(path)) ||
    change.dead.some(heldBefore) ||
    change.renamed.some(([from, to]) => heldBefore(from) || heldAfter(to)) ||
    change.resized.some(([path]) => heldAfter(path)) ||
    change.rekinded.some(([path]) => heldAfter(path)) ||
    change.entries.some(([path]) => heldAfter(path)) ||
    change.edgesAdded.some((edge) => eitherEnd(edge, heldAfter)) ||
    change.edgesChanged.some((edge) => eitherEnd(edge, heldAfter)) ||
    change.edgesRemoved.some((edge) => eitherEnd(edge, heldAfter) || eitherEnd(edge, heldBefore)) ||
    change.docLinksAdded.some(([from]) => heldAfter(from)) ||
    change.docLinksRemoved.some(([from]) => heldAfter(from) || heldBefore(from))
  );
}
