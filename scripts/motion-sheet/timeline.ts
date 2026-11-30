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

/** What the page's frame loop logged of a frame that a sheet's cell needs: when it ran, the look, and where cards stood. */
export interface DrawnFrame {
  ran: number;
  /** When the frame's rendering was done on the page's thread; its picture is presented after it. */
  drawn?: number;
  look?: string | null;
  /** The most any drawn card moved since the frame before, in px. */
  cardsMoved?: number;
  /** Each tracked card's box [x, y, width, height], or null where it is not drawn. */
  places?: Record<string, readonly number[] | null>;
}

/** What changed on the map between two pictures: how far cards moved at the most, and the look before and after. */
export interface Change {
  /** The largest move of any card, in px: a tracked card's whole displacement, or any card's move in one frame; null with no frame drawn yet. */
  moved: number | null;
  lookFrom: string | null;
  lookTo: string | null;
}

/**
 * The frame a picture presented at `at` shows: the last whose rendering was done before it. The browser draws one frame
 * while the page runs the next one's callbacks, so the last frame that merely ran before the picture may be a frame
 * later (an Open's first picture, the old places, was read as the next frame's 1,879 px move).
 */
const frameOf = (frames: readonly DrawnFrame[], at: number): number => {
  let found = -1;
  for (let i = 0; i < frames.length; i++) if ((frames[i].drawn ?? frames[i].ran) < at) found = i;
  return found;
};

/**
 * What changed on the map between a picture presented at `from` and one presented at `to`. A tracked card's
 * displacement is measured whole between the two pictures' frames, and every drawn card's largest move within one frame
 * is taken in each frame between them, so that a move is seen whether or not it carries a tracked card.
 */
export function changeBetween(frames: readonly DrawnFrame[], from: number, to: number, window: { width: number; height: number } = { width: Infinity, height: Infinity }): Change {
  // A tracked card counts only where it is seen in the window, before or after: a move out of sight is no move seen.
  const seen = (box: readonly number[]): boolean => box[0] + box[2] > 0 && box[0] < window.width && box[1] + box[3] > 0 && box[1] < window.height;
  const a = frameOf(frames, from), b = frameOf(frames, to);
  if (b < 0) return { moved: null, lookFrom: null, lookTo: null };
  let moved = 0;
  for (let i = Math.max(a, 0) + (a >= 0 ? 1 : 0); i <= b; i++) moved = Math.max(moved, frames[i].cardsMoved ?? 0);
  if (a >= 0) {
    const was = frames[a].places ?? {}, now = frames[b].places ?? {};
    for (const card of Object.keys(now)) {
      const x = was[card], y = now[card];
      if (!x || !y || !(seen(x) || seen(y))) continue;
      const edges = (box: readonly number[]): number[] => [box[0], box[1], box[0] + box[2], box[1] + box[3]];
      const ex = edges(x), ey = edges(y);
      moved = Math.max(moved, ...ex.map((value, i) => Math.abs(value - ey[i])));
    }
  }
  return { moved: Math.round(moved * 10) / 10, lookFrom: a >= 0 ? frames[a].look ?? null : null, lookTo: frames[b].look ?? null };
}

/** A change as a cell's note: whether cards moved, by how much, and the look where it changed. */
export function changeWords(change: Change): string {
  if (change.moved === null) return "";
  const moved = change.moved > 1 ? `moved ${Math.round(change.moved)} px` : "no card moved";
  const look = change.lookTo !== change.lookFrom && change.lookTo ? `; look ${change.lookFrom ?? "none"} to ${change.lookTo}` : "";
  return `${moved}${look}`;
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
