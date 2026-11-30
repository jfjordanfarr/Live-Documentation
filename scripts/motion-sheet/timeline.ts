/**
 * @file timeline.ts
 * @description The arithmetic of the real clock's sheet, apart from any browser: which presented picture stands in each
 * cell of an even time grid, which cells the browser drew nothing new for, how a long run of such cells folds into one,
 * and the plain numbers printed under a sheet. Every time here is in milliseconds from the act (the press, or the start
 * of the page's load), on the one clock the capture put the pictures, the page's frames and its long tasks on.
 */

/** One cell of one build's row: the picture on screen at the cell's time. */
export interface Cell {
  /** The index, among that build's presented pictures, of the last one presented at or before the cell's time; -1 for none yet. */
  picture: number;
  /** Whether the browser presented a new picture since the cell before (the first cell counts as new when it has one). */
  fresh: boolean;
}

/** One column of the grid: a time, and each build's cell at it. */
export interface Column {
  at: number;
  cells: Cell[];
}

/** What a sheet draws, in order: a column as it stands, or a run of columns in which no build presented anything new. */
export type SheetItem =
  | { kind: "column"; column: Column }
  | { kind: "held"; from: number; to: number; columns: number; cells: Cell[] };

/** The times of a grid's columns: from `from` by `step` up to and including the last that does not pass `to`. */
export function gridTimes(from: number, to: number, step: number): number[] {
  if (!(step > 0)) throw new Error(`A grid's step must be above zero, not ${step}.`);
  const times: number[] = [];
  for (let k = 0; from + k * step <= to + 1e-9; k++) times.push(from + k * step);
  return times;
}

/**
 * Each build's cells at the grid's times. `presented` holds, for each build, the times its pictures were presented,
 * ascending. A cell holds the last picture presented at or before its time and is fresh when a picture came after the
 * cell before it (for the first cell: when there is any picture yet).
 */
export function columnsOf(presented: readonly (readonly number[])[], times: readonly number[]): Column[] {
  for (const row of presented) {
    for (let i = 1; i < row.length; i++) if (row[i] < row[i - 1]) throw new Error("Presented times must ascend.");
  }
  const cursor = presented.map(() => -1);
  return times.map((at, k) => {
    const cells = presented.map((row, b) => {
      const before = cursor[b];
      while (cursor[b] + 1 < row.length && row[cursor[b] + 1] <= at) cursor[b]++;
      return { picture: cursor[b], fresh: k === 0 ? cursor[b] >= 0 : cursor[b] > before };
    });
    return { at, cells };
  });
}

/**
 * The columns as a sheet draws them: a run of more than `foldAfter` columns in which no build presented anything new is
 * folded into one item that keeps the pictures held and says from when to when. Shorter runs stay, drawn as held cells,
 * so that a picture presented every other cell reads as such. The first column, the picture as the act found it, is
 * never folded, nor is any column `keep` names (the act's own), which ends a run.
 */
export function foldHeld(columns: readonly Column[], foldAfter: number, keep: (column: Column) => boolean = () => false): SheetItem[] {
  const items: SheetItem[] = [];
  const quiet = (k: number): boolean => k > 0 && !keep(columns[k]) && columns[k].cells.every(cell => !cell.fresh);
  let k = 0;
  while (k < columns.length) {
    if (!quiet(k)) { items.push({ kind: "column", column: columns[k] }); k++; continue; }
    let end = k;
    while (end + 1 < columns.length && quiet(end + 1)) end++;
    const run = end - k + 1;
    if (run > foldAfter) {
      items.push({ kind: "held", from: columns[k].at, to: columns[end].at, columns: run, cells: columns[end].cells });
    } else {
      for (let j = k; j <= end; j++) items.push({ kind: "column", column: columns[j] });
    }
    k = end + 1;
  }
  return items;
}

/** One frame the page was given: when its callbacks ran, and whether the map said it was moving. */
export interface PageFrame {
  ran: number;
  moving: boolean;
}

/** The numbers under a sheet, for one build. */
export interface Numbers {
  /** How long the act's own task held the page (the press's handler, or for a load its longest task), in ms. */
  actTaskMs: number | null;
  /** The page's own report of its layout, `data-layout-ms`, after the act; null where the page does not say. */
  layoutMs: number | null;
  /** When the first new picture after the act was presented, in ms after the act. */
  firstPictureMs: number | null;
  /** When the first frame that said the map was moving ran, and the first after it that did not, in ms after the act. */
  moveFrom: number | null;
  moveTo: number | null;
  /** How many new pictures the browser presented of the move, and the longest time between two of them. */
  moveFrames: number;
  moveLongestGapMs: number | null;
  /** The longest time between two new pictures, or between the act and the first, up to the last; and when it began. */
  longestGapMs: number;
  longestGapFrom: number;
  /** When the last new picture came, in ms after the act. */
  lastPictureMs: number | null;
  /** New pictures presented after the act in all. */
  pictures: number;
  /** The longest of the page's long tasks that ended after the act, in ms. */
  longestTaskMs: number;
}

/**
 * The plain numbers of one build's capture. `presented` are the times of the new pictures (a picture the same to the
 * byte as the one before is not new); `frames` the page's frames, when each ran and whether the map said it was moving;
 * `tasks` the page's long tasks as [start, duration]; all in ms from the act. A picture is the move's when it was
 * presented after the first moving frame ran and no later than the frame after the move's end ran: a frame's picture
 * is presented after its callbacks run and, on this browser, before the next frame's run.
 */
export function numbersOf(presented: readonly number[], frames: readonly PageFrame[], tasks: readonly (readonly [number, number])[], actTaskMs: number | null, layoutMs: number | null): Numbers {
  const after = presented.filter(at => at > 0);
  const start = frames.findIndex(frame => frame.ran >= 0 && frame.moving);
  let moveFrom: number | null = null, moveTo: number | null = null, moveFrames = 0, moveLongestGapMs: number | null = null;
  if (start >= 0) {
    const from = frames[start].ran;
    moveFrom = from;
    const end = frames.findIndex((frame, i) => i > start && !frame.moving);
    moveTo = end >= 0 ? frames[end].ran : frames[frames.length - 1].ran;
    const limit = end >= 0 && end + 1 < frames.length ? frames[end + 1].ran : Infinity;
    const move = after.filter(at => at > from && at <= limit);
    moveFrames = move.length;
    for (let i = 1; i < move.length; i++) moveLongestGapMs = Math.max(moveLongestGapMs ?? 0, move[i] - move[i - 1]);
  }
  let longestGapMs = 0, longestGapFrom = 0, previous = 0;
  for (const at of after) {
    if (at - previous > longestGapMs) { longestGapMs = at - previous; longestGapFrom = previous; }
    previous = at;
  }
  const longestTaskMs = tasks.filter(([begin, duration]) => begin + duration > 0).reduce((most, [, duration]) => Math.max(most, duration), 0);
  return {
    actTaskMs, layoutMs,
    firstPictureMs: after.length ? after[0] : null,
    moveFrom, moveTo, moveFrames, moveLongestGapMs,
    longestGapMs, longestGapFrom,
    lastPictureMs: after.length ? after[after.length - 1] : null,
    pictures: after.length,
    longestTaskMs
  };
}

const ms = (value: number | null): string => (value === null ? "none" : `${Math.round(value)} ms`);

/** The one plain line of numbers under a build's row. */
export function numbersLine(numbers: Numbers, load: number): string {
  const move = numbers.moveFrom === null ? "no move"
    : `move from ${ms(numbers.moveFrom)} to ${ms(numbers.moveTo)} given ${numbers.moveFrames} pictures${numbers.moveLongestGapMs === null ? "" : ` at most ${ms(numbers.moveLongestGapMs)} apart`}`;
  return [
    // A load has no one task of the act's; its longest task is given below.
    numbers.actTaskMs === null
      ? (numbers.layoutMs === null ? "" : `layout ${ms(numbers.layoutMs)}`)
      : `act's task ${ms(numbers.actTaskMs)}${numbers.layoutMs === null ? "" : ` (layout ${ms(numbers.layoutMs)})`}`,
    `first new picture ${ms(numbers.firstPictureMs)}`,
    move,
    `longest gap ${ms(numbers.longestGapMs)} from ${ms(numbers.longestGapFrom)}`,
    `longest task ${ms(numbers.longestTaskMs)}`,
    `${numbers.pictures} pictures`,
    `load ${load.toFixed(1)}`
  ].filter(Boolean).join("; ");
}
