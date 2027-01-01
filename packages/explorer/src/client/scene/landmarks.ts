/**
 * The story of a history that nobody wrote: its landmarks, found by how much moved on each day (the engine's `stir.ts`), each
 * told where most of it happened and in the words its largest change was given. The owner, December 31, 2026: "the major
 * historical landmarks of any given changeset-scanned _thing_ could be determined programmatically!"
 */
import { formatAddress } from "@live-documentation/engine/live-docs/address";
import { landmarksOf, stirOf } from "@live-documentation/engine/live-docs/history/stir";
import type { ToldStory } from "@live-documentation/engine/live-docs/story";

import type { SceneData } from "./payload";
import type { Moment } from "./sound/cadence";

/** The share of a day that has to lie in one folder for the day to be told there. */
const MOST = 0.5;
/** So many steps, at most. */
const STEPS = 10;
const files = (count: number): string => `${count.toLocaleString("en-US")} ${count === 1 ? "file" : "files"}`;

/** What is moved on every day, as one number a day; nothing where the scene was prepared without it. */
export function stirsOf({ days }: Pick<SceneData, "days">): number[] {
  let there = 0; return days?.some(({ stirs }) => stirs) ? days.map(({ came, left, stirs = [] }) => { there += came.length - left.length; const much: number[] = []; for (let k = 1; k < stirs.length; k += 2) much.push(stirs[k] / 10); return stirOf(much, there); }) : [];
}

/** How much a change touched: its lines, or its files where no lines are known. With `mine`, only what it touched of those. */
export function sizeOf({ came, changed, left, lines }: Pick<Moment, "came" | "changed" | "left" | "lines">, mine?: (file: number) => boolean): number {
  return [...came, ...changed, ...left].reduce((sum, file, n) => sum + (!mine || mine(file) ? lines ? lines[n] + 1e-6 : 1 : 0), 0);
}
/** Of the changes of a day the one that touched most, or that touched most of `mine`: its number, or -1 where none did. */
export function largestOf(day: readonly number[], changes: readonly Pick<Moment, "came" | "changed" | "left" | "lines">[], mine?: (file: number) => boolean): number {
  let best = -1, most = 0; for (const k of day) { const size = sizeOf(changes[k], mine); if (size > most) { most = size; best = k; } } return best;
}

/** The landmarks as a story to be told step by step, or nothing where too little is known. */
export function landmarkStory(data: SceneData): ToldStory | null {
  const { days, paths, systems, moments = [] } = data, much = stirsOf(data); if (!days || !paths || much.filter(each => each > 0).length < 3) return null; const there = new Set<number>(); let day = -1, told = 0;
  const steps = landmarksOf(much, STEPS).map((k): ToldStory["steps"][number] => {
    while (day < k) { const { came, left } = days[++day]; for (const i of came) there.add(i); for (const i of left) there.delete(i); }
    const { at, came, left, changed, moved = 0, stirs = [] } = days[k], by = new Map<string, number>(); let all = 0;
    for (let n = 0; n < stirs.length; n += 2) { all += stirs[n + 1]; const parts = paths[stirs[n]].split("/"); for (let end = 1; end < parts.length; end++) { const folder = parts.slice(0, end).join("/"); by.set(folder, (by.get(folder) ?? 0) + stirs[n + 1]); } }
    // As far down as most of it goes, and as there is still something there on that day.
    let where = ""; for (;;) { const next = [...by].filter(([folder, own]) => own >= MOST * all && folder.startsWith(where && `${where}/`) && folder.length > where.length).sort((a, b) => a[0].length - b[0].length)[0]; if (!next || ![...there].some(i => paths[i].startsWith(`${next[0]}/`))) break; where = next[0]; }
    const system = systems.filter(({ nest }) => nest && (where === nest.p || where.startsWith(`${nest.p}/`) || nest.p === "")).sort((a, b) => b.nest!.p.length - a.nest!.p.length)[0], held = /* It begins with all of the board in sight. */ !k || !where || !system ? undefined : where === system.nest!.p ? formatAddress({ kind: "system", name: system.name }) : formatAddress({ kind: "folder", path: where });
    // The words of the largest change since the day before.
    let words = "", most = -1; while (told < moments.length && moments[told].at <= at) { const moment = moments[told++], size = sizeOf(moment); if (moment.words && size > most) { most = size; words = moment.words; } }
    const counts = [came.length ? `${files(came.length)} came` : "", left.length ? `${came.length ? left.length.toLocaleString("en-US") : files(left.length)} went` : "", changed.length > moved && k ? `${came.length || left.length ? (changed.length - moved).toLocaleString("en-US") : files(changed.length - moved)} changed` : "", moved ? `${files(moved)} moved with their folders` : ""].filter(Boolean).join(", ");
    return { at: held ?? "", when: /^\p{L}+ \d{4}$/u.test(days[k].name) ? days[k].name : new Date(at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }), words: [k ? "" : "Here it begins.", words && `\u201c${words}\u201d`, `${counts}${where && k ? `, most of it in ${where}` : ""}.`].filter(Boolean).join(" "), ...(held ? { held } : {}) };
  });
  return { title: "Its largest changes", steps };
}
