/**
 * The ticks of the history's scrubber, as one pure function: from the steps'
 * dates, the pins' major and minor ticks (the engine's `ticksFor`, the plan's
 * C3) and a chosen granularity and axis, to the ticks the scrubber draws, the
 * marks the coarse moves stop at, and the ruler of dates beneath. The view's
 * half of the granularity seam (the plan's C14; the owner, 2026-10-17: "there
 * is no one right granularity, depending on the size of the history").
 *
 * How tall a tick stands says how much its step moved (`stir.ts` in the
 * engine; the owner, 2026-12-31: "the very **size** of the demarcation line(s)
 * used for sliding through such commits could be based on such a
 * measurement"), and the landmarks among them are found by the same measure.
 *
 * With something pinned, a major tick is a step that changed the shape of what
 * is pinned; a minor tick a step in which the version control
 * saw a pinned file's content change and the graph saw nothing; every other
 * step is quiet and drawn faint, so that the whole history stays in view. With
 * nothing pinned the landmarks are major and every other step is minor. A
 * coarser granularity groups the steps by calendar period (UTC) and draws one
 * tick per period, at the period's last step, carrying the heaviest weight of
 * its steps. The automatic choice is the finest granularity whose ticks fit
 * the budget, so that a five-commit repository shows five ticks and a long
 * history shows months. Whatever the ticks, a drag passes through every step.
 *
 * The marks are the stops of the coarse knob (2026-11-19, the owner: "I had the
 * coarse adjustment and then the fine adjustment. The demarcating lines of the
 * commit history markers give me the same tactile impression of those
 * microscope focus knobs"): with something pinned, the steps that touched what
 * is pinned, major and minor both, or the landmarks among them where there are
 * more than {@link MARK_BUDGET}; with nothing pinned, the landmarks; the
 * beginning and the end always. The coarse buttons and Page Up and Page Down
 * move between them; the fine buttons and the arrows move a step; play, with
 * something pinned under the automatic or the salient granularity, moves
 * between them too.
 *
 * Pure-function module: no DOM. The scrubber draws what this returns.
 *
 * @module tick-model
 */

import { landmarksOf, tallOf } from "@live-documentation/engine/live-docs/history/stir";
import type { Ticks } from "@live-documentation/engine/live-docs/history/ticks";

import type { HistoryAxis, HistoryGranularity } from "../types";

/** How many ticks a track shows at most before the automatic choice coarsens them. */
export const TICK_BUDGET = 120;
/** How many marks the coarse knob goes through one by one; where there are more it goes from landmark to landmark. */
export const MARK_BUDGET = 24;

/** What the model is made from. */
export interface TickModelInput {
  /** Every step's commit date, step 0 first, as ISO 8601. */
  dates: readonly string[];
  /** The engine's ticks for the pins: the steps that changed the shape of what is pinned, and the content-only ones. */
  ticks: Ticks;
  /** Whether anything is pinned; with nothing pinned, and until it is known how much each step moved, every step is a major tick, the beginning among them. */
  pinned: boolean;
  granularity: HistoryGranularity;
  axis: HistoryAxis;
}

/** How a tick is drawn: a change of the shape of what is pinned, a change of content alone, or neither. */
export type TickWeight = "major" | "minor" | "quiet";

/** One tick drawn: the step the thumb lands on, where it stands on the track, and its weight. */
export interface Tick {
  step: number;
  /** Along the track, from 0 at the beginning to 1 at the end. */
  position: number;
  weight: TickWeight;
  /** How many steps the tick stands for: one, or a period's. */
  steps: number;
  /** How tall it stands against the tallest, from 0 to 1, by how much its steps moved; absent while that is not known. */
  tall?: number;
  /** Whether it is one of the few that a person would name as the turning points. */
  landmark?: boolean;
}

/** One label of the ruler beneath the ticks. */
export interface RulerLabel {
  step: number;
  position: number;
  text: string;
}

/** What the scrubber draws and the keys move by. */
export interface TickModel {
  /** The granularity in force, the automatic choice resolved. */
  granularity: Exclude<HistoryGranularity, "auto">;
  /**
   * Where every step stands on the track, step 0 first, read once on the model's axis: the thumb stands at its
   * step's position whether or not the step has a tick of its own, as it has none inside a grouped period.
   */
  positions: number[];
  ticks: Tick[];
  /**
   * The marks, ascending, which the coarse buttons and Page Up and Page Down move between: with something pinned the
   * steps that touched it, major and minor; with nothing pinned the drawn ticks' steps; the beginning and the end always.
   */
  stops: number[];
  /** The steps that touched what is pinned, where play goes through them alone: with something pinned under the automatic or the salient granularity. Null where it goes through every step. */
  plays: number[] | null;
  ruler: RulerLabel[];
}

const DAY = 24 * 60 * 60 * 1000;

/** The instants of the dates, each at least its predecessor's, so that an out-of-order commit date cannot fold the track. */
function instants(dates: readonly string[]): number[] {
  const result: number[] = [];
  for (const date of dates) {
    const parsed = Date.parse(date);
    const instant = Number.isFinite(parsed) ? parsed : result[result.length - 1] ?? 0;
    result.push(Math.max(instant, result[result.length - 1] ?? -Infinity));
  }
  return result;
}

/** Where a step stands on the track: by its index, or by its date between the first and the last. */
export function positionOfStep(dates: readonly string[], axis: HistoryAxis, step: number): number {
  return positionsOf(dates, axis)[step] ?? 0;
}

/** Where every step stands on the track, the dates read once: by index, or by date between the first and the last. */
export function positionsOf(dates: readonly string[], axis: HistoryAxis): number[] {
  const last = dates.length - 1;
  if (last <= 0) return dates.map(() => 0);
  if (axis === "steps") return dates.map((_date, step) => step / last);
  const when = instants(dates);
  const span = when[last] - when[0];
  return when.map((instant, step) => (span > 0 ? (instant - when[0]) / span : step / last));
}

/**
 * The step a position on the track names: by index the nearest step; by date the latest step at or before the instant
 * the position names, which is the shape as of that date, so that a drag through a quiet stretch holds the step before it.
 * By date a step within `reach` of the position (a fraction of the track, the pointer's few pixels) is the one meant
 * when it is the nearer: a click on a tick lands on it although the pixel under the pointer reads a hair before its instant.
 */
export function stepAtPosition(dates: readonly string[], axis: HistoryAxis, position: number, reach = 0): number {
  const last = dates.length - 1;
  if (last <= 0) return 0;
  const clamped = Math.min(1, Math.max(0, position));
  if (axis === "steps") return Math.round(clamped * last);
  const when = instants(dates);
  const span = when[last] - when[0];
  if (span <= 0) return Math.round(clamped * last);
  if (clamped >= 1) return last;
  const instant = when[0] + clamped * span;
  let step = 0;
  while (step < last && when[step + 1] <= instant) step += 1;
  const away = (index: number): number => Math.abs((when[index] - when[0]) / span - clamped);
  return step < last && away(step + 1) <= reach && away(step + 1) < away(step) ? step + 1 : step;
}

/** The calendar period a date falls in, in UTC: the day, the week (from its Monday) or the month. */
export function periodOf(date: string, unit: "day" | "week" | "month"): string {
  const when = new Date(date);
  if (Number.isNaN(when.getTime())) return "";
  if (unit === "month") return `${when.getUTCFullYear()}-${String(when.getUTCMonth() + 1).padStart(2, "0")}`;
  if (unit === "week") {
    const monday = new Date(Date.UTC(when.getUTCFullYear(), when.getUTCMonth(), when.getUTCDate()));
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    return monday.toISOString().slice(0, 10);
  }
  return when.toISOString().slice(0, 10);
}

const WEIGHT_RANK: Record<TickWeight, number> = { quiet: 0, minor: 1, major: 2 };

/** The ticks of one granularity, before the positions are read. */
function ticksAt(input: TickModelInput, granularity: Exclude<HistoryGranularity, "auto">): Array<Pick<Tick, "step" | "weight" | "steps">> {
  const last = input.dates.length - 1;
  const major = new Set(input.ticks.major);
  const minor = new Set(input.ticks.minor);
  const weightOf = (step: number): TickWeight => step === 0 ? (input.pinned ? "quiet" : "major") : major.has(step) ? "major" : minor.has(step) ? "minor" : "quiet";
  if (granularity === "step" || granularity === "salient") {
    const ticks: Array<Pick<Tick, "step" | "weight" | "steps">> = [];
    for (let step = 0; step <= last; step += 1) {
      const weight = weightOf(step);
      if (granularity === "salient" && weight === "quiet" && step !== 0) continue;
      ticks.push({ step, weight, steps: 1 });
    }
    return ticks;
  }
  // One tick per period, at its last step, carrying the heaviest weight of its steps; the beginning stands alone.
  const ticks: Array<Pick<Tick, "step" | "weight" | "steps">> = [{ step: 0, weight: weightOf(0), steps: 1 }];
  let period = "";
  for (let step = 1; step <= last; step += 1) {
    const key = periodOf(input.dates[step], granularity);
    const weight = weightOf(step);
    const current = ticks[ticks.length - 1];
    if (key === period && current.step !== 0) {
      current.step = step;
      current.steps += 1;
      if (WEIGHT_RANK[weight] > WEIGHT_RANK[current.weight]) current.weight = weight;
    } else {
      ticks.push({ step, weight, steps: 1 });
      period = key;
    }
  }
  return ticks;
}

/** The finest granularity whose ticks fit the budget; months when none does. */
export function automaticGranularity(input: Omit<TickModelInput, "granularity">): Exclude<HistoryGranularity, "auto"> {
  for (const granularity of ["step", "day", "week", "month"] as const) {
    if (ticksAt({ ...input, granularity }, granularity).length <= TICK_BUDGET) return granularity;
  }
  return "month";
}

/**
 * The ruler's labels: the first step of every year when the history spans more than two years, of every month when it
 * spans more than two, else of every day; each read where its step stands. The scrubber hides the labels that would
 * land on their neighbours.
 */
export function rulerOf(dates: readonly string[], axis: HistoryAxis, positions: readonly number[] = positionsOf(dates, axis)): RulerLabel[] {
  const last = dates.length - 1;
  if (last < 0) return [];
  const when = instants(dates);
  const span = when[last] - when[0];
  const unit: "year" | "month" | "day" = span > 2 * 365 * DAY ? "year" : span > 60 * DAY ? "month" : "day";
  const labels: RulerLabel[] = [];
  let period = "";
  for (let step = 0; step <= last; step += 1) {
    const date = new Date(when[step]);
    const key = unit === "year" ? String(date.getUTCFullYear()) : unit === "month" ? periodOf(date.toISOString(), "month") : periodOf(date.toISOString(), "day");
    if (key === period) continue;
    period = key;
    labels.push({ step, position: positions[step], text: labelText(date, unit, labels.length === 0) });
  }
  return labels;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function labelText(date: Date, unit: "year" | "month" | "day", first: boolean): string {
  const year = date.getUTCFullYear();
  const month = MONTHS[date.getUTCMonth()];
  if (unit === "year") return String(year);
  if (unit === "month") return `${month} ${year}`;
  return first ? `${date.getUTCDate()} ${month} ${year}` : `${date.getUTCDate()} ${month}`;
}

/** The model the scrubber draws from. */
export function tickModel(input: TickModelInput): TickModel {
  const granularity = input.granularity === "auto" ? automaticGranularity(input) : input.granularity;
  const positions = positionsOf(input.dates, input.axis), last = input.dates.length - 1, { much } = input.ticks;
  let ticks: Tick[] = ticksAt(input, granularity).map((tick) => ({ ...tick, position: positions[tick.step] }));
  if (much) {
    // A period's tick stands for all that its steps moved together.
    let from = 0;
    const stirs = ticks.map(({ step }) => { let sum = 0; for (; from <= step; from += 1) sum += much[from] ?? 0; return sum; }), tallest = Math.max(0, ...stirs), landmarks = new Set(landmarksOf(stirs));
    ticks = ticks.map((tick, i) => ({ ...tick, tall: tallOf(stirs[i], tallest), landmark: landmarks.has(i), ...(input.pinned ? {} : { weight: landmarks.has(i) ? "major" as const : "minor" as const }) }));
  }
  const pinned = [...input.ticks.major, ...input.ticks.minor].filter((step) => step >= 0 && step <= last), landmarks = ticks.filter(({ landmark }) => landmark).map(({ step }) => step);
  const marked = !input.pinned ? much ? landmarks : ticks.filter((tick) => tick.weight !== "quiet").map((tick) => tick.step) : much && pinned.length > MARK_BUDGET ? landmarks : pinned;
  const ordered = (steps: readonly number[]): number[] => [...new Set([0, ...steps, Math.max(0, last)])].sort((a, b) => a - b);
  // Play follows what touched the pins where a person pinned something and chose no granularity that names its own unit;
  // where the pins touched nothing in the range it plays every step, as with nothing pinned.
  const plays = input.pinned && pinned.length > 0 && (input.granularity === "auto" || input.granularity === "salient") ? ordered(pinned) : null;
  return { granularity, positions, ticks, stops: ordered(marked), plays, ruler: rulerOf(input.dates, input.axis, positions) };
}

/** The stop a coarse move reaches from a step, or play the next step of its own: the next mark forward, the previous one back, the ends at the ends. */
export function nextStop(stops: readonly number[], step: number, direction: 1 | -1): number {
  if (direction === 1) return stops.find((stop) => stop > step) ?? stops[stops.length - 1] ?? step;
  for (let index = stops.length - 1; index >= 0; index -= 1) {
    if (stops[index] < step) return stops[index];
  }
  return stops[0] ?? step;
}
