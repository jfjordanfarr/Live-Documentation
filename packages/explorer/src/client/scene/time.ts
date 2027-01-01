/**
 * The scene's bar of time: the page's own scrubber, with a mark for each day of the history, or for each change where only
 * changes are known. How tall a mark stands says how much moved that day where one is: on the whole board, or in the building
 * or the folder one has gone into. The coarse buttons go from landmark to landmark.
 */
import type { CommitInfo } from "@live-documentation/engine/live-docs/history/format";

import { rangedTickModel, type HistoryRange } from "../history/navigation";
import { createScrubber } from "../history/scrubber";
import { iconButton, KEEP_SONG_ICON } from "../panels/icon-button";
import type { Length, Speed } from "./sound/tuner";

/** What the bar shows. */
export interface TimeShown {
  /** The step that is shown, and whether it is being played. */
  step: number; playing: boolean;
  /** How much each step moved where one is, and whether that is a part of the board. */
  much: readonly number[]; part: boolean;
  /** What the step is called, what came, left and changed on it, and what was said of it. */
  name: string; count: string; counted: string; words: string;
  /** How fast it can go by, and how fast it does. */
  lengths: readonly Length[]; speed: Speed | undefined;
}
/** What the bar asks. */
export interface TimeAsked { /** Goes to a step; while the hand is still on its way `resting` is false. */ go(step: number, resting: boolean): void; play(on: boolean): void; goes(speed: Speed): void; /** Saves all of it as a song, or stops doing so. */ keep(): void }

const inWords = (seconds: number): string => seconds < 5400 ? `${Math.max(1, Math.round(seconds / 60))} min` : `${Math.floor(seconds / 3600)} h ${Math.round(seconds % 3600 / 60)} min`;
/** What a speed is called, and what one hears go by in it. */
const SPEEDS: Readonly<Record<Speed, readonly [name: string, means: string]>> = { years: ["Years", "A month is a beat, and a year twelve of them"], months: ["Months", "A week is a beat, and a month four or five of them"], weeks: ["Weeks", "A day is a beat, and a week seven of them"], days: ["Days", "A day is a bar, and a week seven of them"], each: ["Every change", "Every change by itself"] };
/** So far the dock stands over the bar. */
const GAP = 12;

/** Stands the bar in the page. */
export function timeIn(parent: HTMLElement, room: HTMLElement, steps: readonly { at: number; name: string; words: string; count: string }[], unit: { one: string; many: string }, asked: TimeAsked): { show(what: TimeShown): void; hide(hidden: boolean): void; jumped(): void; /** How much of a recording is done, from 0 to 1, or that none is under way. */ kept(share: number | null): void; /** Whether the piece is being written anew. */ writes(on: boolean): void; dispose(): void } {
  let range: HistoryRange | null = null, last: TimeShown | null = null, shown = false; const dates = steps.map(({ at }) => new Date(at).toISOString()), commits: CommitInfo[] = steps.map(({ words }, i) => ({ id: "", parents: [], date: dates[i], subject: words })), names = steps.map(({ name }) => name), counts = steps.map(({ count }) => count), final = steps.length - 1;
  const again = (): void => { if (last) show(last); }, within = (next: HistoryRange | null): void => { range = next; again(); };
  const bar = createScrubber({
    parent, unit, onScrub: step => asked.go(step, false), onRest: step => asked.go(step, true), onPlay: on => asked.play(on), onRate: which => { const speed = last?.lengths[which - 1]?.speed; if (speed) asked.goes(speed); }, onRange: within, onView: within,
    onMove: step => { if (range && (step < range[0] || step > range[1])) { const wide = range[1] - range[0]; range = step < range[0] ? [step, step + wide] : [step - wide, step]; } asked.go(step, true); }
  });
  const keep = iconButton("", KEEP_SONG_ICON); keep.classList.add("scene-keep"); keep.onclick = () => asked.keep(); bar.element.querySelector(".history-rate")!.after(keep);
  let done: number | null = null; const kept = (share: number | null): void => { done = share; const long = last?.lengths.find(({ speed }) => speed === last?.speed)?.takes, words = share === null ? `Save it as a song (MP3${long ? `, ${inWords(long)}` : ""})` : `Stop saving: ${Math.round(100 * share)}%`; keep.title = words; keep.setAttribute("aria-label", words); keep.classList.toggle("busy", share !== null); keep.style.setProperty("--done", String(share ?? 0)); }; kept(null);
  function show(what: TimeShown): void {
    last = what; const { step, playing, much, part, name, count, counted, words, lengths, speed } = what, moved = much.flatMap((each, i) => each > 0 ? [i] : []);
    bar.sync({
      steps: final, step, range: range ?? [0, final], commits, dates, names, counts, axis: "time", model: rangedTickModel({ dates, ticks: { major: moved, minor: [], much }, pinned: part, granularity: "auto", axis: "time" }, range ?? [0, final]), valueText: `${name}: ${words || counted}`, date: name, hash: count, hashTitle: counted, truncated: null, playing,
      rate: Math.max(1, lengths.findIndex(each => each.speed === speed) + 1), rates: lengths.map(({ speed: own, takes, each }, i) => [i + 1, `${SPEEDS[own][0]} \u00b7 ${inWords(takes)}`, `${SPEEDS[own][1]}${each === undefined || each < 1.15 ? "" : `. About ${each < 9.5 ? each.toFixed(1) : Math.round(each)} changes to a stroke`}`]), authors: { carried: false, shown: false }, details: false, notice: words || null
    }); kept(done);
  }
  const tell = (): void => { room.style.setProperty("--history-room", shown ? `${bar.element.offsetHeight + GAP}px` : "0px"); }, watch = new ResizeObserver(() => { if (shown) tell(); }); watch.observe(bar.element); bar.element.classList.add("scene-time");
  return { show, kept, writes(on) { bar.element.querySelector(".history-rate")?.setAttribute("aria-busy", String(on)); }, hide(hidden) { shown = !hidden; bar.hide(hidden); tell(); }, jumped() { bar.element.classList.remove("jumped"); void bar.element.offsetWidth; bar.element.classList.add("jumped"); }, dispose() { watch.disconnect(); shown = false; tell(); bar.element.remove(); } };
}
