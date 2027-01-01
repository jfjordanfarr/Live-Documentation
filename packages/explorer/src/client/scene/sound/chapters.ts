/**
 * @file chapters.ts
 * @description The chapters of a history that is told as a song: where the work went elsewhere, or a busy time became a quiet one. Nobody
 * writes them. Each phrase of the song (a year, a quarter, a month or a week, by how fast it goes) is where its work was done and
 * how much of it there was, and the song is cut between phrases where what lies on one side is least like what lies on the other.
 *
 * The largest days of a history, which the bar of time marks, do not begin chapters: what was worked on is no more another thing after
 * them than after any other day (four histories, eight songs, January 1, 2027). They are what a chapter goes toward.
 */
import type { Moment } from "./cadence";
import type { Piece } from "./estate";

/** A chapter: when it begins, in seconds; the first and the last change that is told in it; and the buildings that most of it was done in, the first of them the most. */
export interface Chapter { at: number; first: number; last: number; houses: number[] }
/** How long a chapter is as a rule and how long at least, in seconds, and how many there are at most. */
const LONG = 40, SHORT = 16, MOST = 12;
/** So many phrases at most are weighed against one another, and where there are more, several stand for one: the work grows with their square. */
const PHRASES = 600;
/** So deep into the folders does one look for where something was done. */
const DEEP = 3;
/** How much of the work of a chapter the buildings that are named with it have done at least, and how many are named at most. */
const SHARE = 0.5, NAMED = 2;

/** Cuts a song into chapters, or leaves it whole where it is too short for two. */
export function chaptersOf({ score: { starts: begins, length }, told }: Piece, moments: readonly Moment[], paths: readonly string[], houseOf: (file: number) => number): Chapter[] {
  const few = Math.ceil(begins.length / PHRASES), starts = few > 1 ? begins.filter((_, i) => i % few === 0) : begins;
  const phrases = starts.map(() => ({ each: new Map<number, number>(), where: new Map<string, number>(), house: new Map<number, number>(), much: 0, first: Infinity, last: -1 })), ordered = [...told].sort((a, b) => a.at - b.at), times = new Float64Array(moments.length).fill(-1); for (const { at, moment } of ordered) times[moment] = at;
  const folders = new Array<string | undefined>(paths.length), folderOf = (file: number): string => folders[file] ??= paths[file].split("/").slice(0, DEEP).join("/");
  // Several changes may be told with one stroke, and then only the largest is named: the others belong to the same time as the one before them.
  let before = starts[0] ?? 0, phrase = 0; moments.forEach(({ came, changed, left }, k) => { if (times[k] < 0) times[k] = before; before = Math.max(before, times[k]); while (phrase + 1 < starts.length && starts[phrase + 1] <= before + 0.05) phrase++; const own = phrases[phrase], files = [...came, ...changed, ...left], each = 1 / Math.sqrt(files.length || 1); if (!own) return; own.first = Math.min(own.first, k); own.last = k; for (const file of files) own.each.set(file, (own.each.get(file) ?? 0) + each); });
  const add = <K,>(to: Map<K, number>, key: K, much: number): void => { to.set(key, (to.get(key) ?? 0) + much); }; for (const own of phrases) for (const [file, much] of own.each) { add(own.where, folderOf(file), much); add(own.house, houseOf(file), much); own.much += much; }
  const wanted = Math.min(MOST, Math.round(length / LONG), phrases.length); if (wanted < 2) return [];
  // Each phrase points somewhere: to its folders by how much was done in them, and the more there was the farther up. Phrases that are alike point the same way, and a chapter is as much one thing as its phrases together reach far.
  const much = phrases.map(one => Math.log2(1 + one.much)), least = Math.min(...much), range = Math.max(...much) - least || 1, points = phrases.map(({ where, much: all }, i) => { const up = Math.PI / 3 * (much[i] - least) / range, flat = Math.cos(up); return new Map<string, number>([["", Math.sin(up)], ...[...where].map(([at, own]): [string, number] => [at, flat * Math.sqrt(own / all)])]); });
  const n = points.length, off = points.map((_, from) => { const sum = new Map<string, number>(), costs = new Float64Array(n + 1); let long = 0; for (let until = from; until < n; until++) { for (const [key, v] of points[until]) { const had = sum.get(key) ?? 0; long += (had + v) ** 2 - had ** 2; sum.set(key, had + v); } costs[until + 1] = (starts[until + 1] ?? length) - starts[from] < SHORT ? Infinity : until + 1 - from - Math.sqrt(Math.max(0, long)); } return costs; });
  let best = Array.from({ length: n + 1 }, (_, until) => until ? off[0][until] : 0); const ways: Int16Array[] = []; for (let c = 1; c < wanted; c++) { const next = new Array<number>(n + 1).fill(Infinity), way = new Int16Array(n + 1); for (let until = c + 1; until <= n; until++) for (let from = c; from < until; from++) { const all = best[from] + off[from][until]; if (all < next[until]) { next[until] = all; way[until] = from; } } if (next[n] === Infinity) break; ways.push(way); best = next; }
  const cuts = [n]; for (let c = ways.length - 1; c >= 0; c--) cuts.unshift(ways[c][cuts[0]]); cuts.unshift(0);
  return cuts.slice(0, -1).flatMap((from, i) => { const own = phrases.slice(from, cuts[i + 1]).filter(one => one.last >= 0), house = new Map<number, number>(); let all = 0; for (const one of own) for (const [which, v] of one.house) { house.set(which, (house.get(which) ?? 0) + v); all += v; } if (!own.length) return []; const order = [...house].sort((a, b) => b[1] - a[1]), houses: number[] = []; let told_ = 0; for (const [which, v] of order) { if (told_ >= SHARE * all || houses.length === NAMED) break; houses.push(which); told_ += v; } return [{ at: i ? starts[from] : 0, first: own[0].first, last: own.at(-1)!.last, houses }]; });
}
