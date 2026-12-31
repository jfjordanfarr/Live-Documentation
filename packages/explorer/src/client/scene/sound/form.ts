/**
 * @file form.ts
 * @description How a long history is told in a few minutes. Struck one after another, its days make an even patter that says
 * nothing of what is coming; people who tell a long story tell it in sentences. So the calendar falls into phrases where it
 * falls apart by itself, at a long pause or after a day on which very much was done; each has a few bars, a largest change
 * that it goes toward, and an end that slows down, settles on the note the piece rests on, and leaves a silence.
 *
 * Nobody writes the beat. Every change has the time it would like, by the pauses there were, and a place in the bar that
 * suits its size, as a heavy one is felt on a strong beat; the order they were made in stays as it is, and what gives up least is what is
 * heard. How many are struck by themselves is for the time there is to say, and past what an ear can follow the nearest are
 * struck as one.
 */
import { firstOf, type Fate, type Moment, type Score, type Tone } from "./cadence";
import type { Piece } from "./estate";

/** What somebody may turn: how many bars a phrase has, how much it swells toward its largest change, how much it comes to rest at the end, and how many notes a stroke has, against as many as an ear can take in. */
export interface Form { bars: number; swell: number; rest: number; full: number }
/** What is to be told: the changes in order, those of each stretch of the calendar, how many buildings there are and the part of a change made in each, how long the whole may take in seconds, how long a pulse is, how far notes are drawn into it, and the tone it rests on. */
export interface Telling { moments: readonly Moment[]; slices: readonly (readonly number[])[]; parts: (moment: Moment) => readonly (Moment | null)[]; long: number; pulse: number; step: number; form: Form; home: number }

/** Sixteen pulses to a bar, and how strongly each is felt (Longuet-Higgins and Lee, 1984). */
const BAR = 16, FELT = [1, 0.1, 0.3, 0.1, 0.55, 0.1, 0.3, 0.1, 0.8, 0.1, 0.3, 0.1, 0.55, 0.1, 0.3, 0.1];
/** From how many files on a change is one that everybody hears coming, and what a note takes at least, in pulses. */
const LARGE = 40, LEAST = 0.5;
/** How much each twelfth of an octave over home sounds like an end. */
const RESTS = [1, 0.05, 0.3, 0.55, 0.5, 0.35, 0.05, 0.85, 0.2, 0.4, 0.2, 0.1];
const log2 = Math.log2, hold = (v: number, low: number, high: number): number => Math.max(low, Math.min(high, v)), sizeOf = ({ came, changed, left }: Moment): number => came.length + changed.length + left.length;

/** A change on its way into a phrase: which it is, how large, how many buildings it reached, how long the pause before it was, and the largest pause there may have been in days. */
interface Told { k: number; size: number; pause: number }
/** A phrase: which changes, how many bars, and which of them it goes toward. */
interface Phrase { from: number; until: number; bars: number; toward: number }

/** How long a change would like to be heard, and the pause before it, in pulses: like speech, by the logarithm. */
const wanted = ({ size, pause }: Told): number => 0.8 + 0.9 * log2(1 + size) * (size >= LARGE ? 1.5 : 0.55) + 0.75 * log2(1 + pause / 720_000);
/** Finds the phrases. Each division has something against it: phrases much longer or shorter than wished, none that ends where the calendar has a pause, a largest change that comes at once or not at all. What has least against it is taken. */
function phrasesOf(all: readonly Told[], bars: number, wish: number): Phrase[] {
  // Neighbours go together first, so that there is not too much to try: some three to a bar.
  const most = Math.max(1, Math.round(bars * 3)), time = all.map(one => wanted(one) ** 0.8), whole = time.reduce((a, b) => a + b, 0), units: { from: number; until: number; time: number; top: number; size: number; pause: number }[] = []; let gathered = 0;
  all.forEach((one, i) => { const last = units.at(-1); if (last && gathered < whole / most && one.pause < 40 * 3_600_000) { last.until = i + 1; last.time += time[i]; if (one.size > last.size) { last.size = one.size; last.top = i; } gathered += time[i]; } else { units.push({ from: i, until: i + 1, time: time[i], top: i, size: one.size, pause: one.pause }); gathered = time[i]; } });
  const n = units.length, best = new Float64Array(n + 1).fill(Infinity), back = new Int32Array(n + 1), per = bars / whole, usual = Math.max(1, [...units].map(unit => log2(1 + unit.size)).sort((a, b) => a - b)[Math.floor(0.5 * n)]); best[0] = 0;
  for (let end = 1; end <= n; end++) {
    let sum = 0, top = 0, before = 0; for (let start = end - 1; start >= 0; start--) {
      const unit = units[start]; sum += unit.time * per; if (unit.size >= top) { top = unit.size; before = 0; } else before += unit.time * per; if (sum > 2.6 * wish && start < end - 1) break;
      const pause = end < n ? Math.min(1, log2(1 + units[end].pause / 864e5) / 3) : 1, rises = hold(log2(1 + top) / usual - 1, 0, 1), place = sum > 0 ? before / sum : 0, against = ((sum - wish) / wish) ** 2 * (sum < wish ? 1.6 : 0.7) + 0.7 * (1 - pause) + 2.2 * (1 - rises * hold(1 - Math.abs(place - 0.66) / 0.5, 0, 1));
      // What is against a phrase counts as long as it lasts, or a few long ones would always have least against them.
      const all = best[start] + against * hold(sum / wish, 0.5, 4); if (all < best[end]) { best[end] = all; back[end] = start; }
    }
  }
  const phrases: Phrase[] = []; for (let end = n; end > 0; end = back[end]) { const own = units.slice(back[end], end), top = own.reduce((a, b) => b.size > a.size ? b : a); phrases.unshift({ from: own[0].from, until: own.at(-1)!.until, bars: own.reduce((a, b) => a + b.time, 0) * per, toward: top.top }); }
  // Whole bars, and no phrase without two; what that adds or takes is made good where it is felt least.
  let owed = 0; for (const phrase of phrases) { const whole = Math.max(2, Math.round(phrase.bars + owed)); owed += phrase.bars - whole; phrase.bars = whole; } return phrases;
}

/** Puts changes at places from `from` on, before `until`, in the order they were made: as near as can be to the time each would like, and the heavier the stronger. Where there are more than there are places, neighbours share one. */
function placed(like: readonly number[], weigh: readonly number[], from: number, until: number): number[] {
  const n = like.length, slots = Math.max(1, until - from), way: Int16Array[] = []; let cost = new Float32Array(slots);
  for (let i = 0; i < n; i++) {
    const next = new Float32Array(slots), came = new Int16Array(slots); way.push(came); let where = 0; // The best place for the one before, short of this one.
    for (let s = 0; s < slots; s++) {
      let before = 0; if (i) { const same = cost[s] + 0.8; if (s && cost[where] <= same) { before = cost[where]; came[s] = where; } else { before = same; came[s] = s; } if (cost[s] < cost[where]) where = s; }
      const off = (from + s - like[i]) / 2.2; next[s] = before + off * off + 2.4 * weigh[i] * (1 - FELT[(from + s) % BAR]) + (i === 0 && s ? 2 : 0);
    }
    cost = next;
  }
  const at = new Array<number>(n); let s = cost.indexOf(Math.min(...cost)); for (let i = n - 1; i >= 0; i--) { at[i] = from + s; s = way[i][s]; } return at;
}
/** How a phrase is laid out: where each change stands, where the largest begins and how long it has, and where the end is. */
interface Laid { slot: number[]; arrives: number; stays: number; landing: number }
/**
 * Lays a phrase out. What was done without a pause belongs together and begins on a beat, the more was done the longer, with
 * a little silence before the next; a large change is waited for and begins a bar; and the last change is the end.
 */
function layOut(own: readonly Told[], top: number, bars: number, swell: number): Laid {
  const n = own.length, big = own[top].size, spotlight = big >= LARGE, landing = (bars - 1) * BAR, weigh = own.map(({ size }) => hold(log2(1 + size) / Math.max(3, log2(1 + big)), 0, 1)), lasts = top === n - 1, slot = new Array<number>(n).fill(0); if (n === 1) return { slot, arrives: 0, stays: landing, landing };
  const quiet = spotlight && top > 0 ? 4 * Math.round(Math.min(12, 1.7 * log2(big / 10)) * hold(swell, 0, 1.4) / 4) : 0, stays = spotlight ? Math.min(BAR * 1.5, 4 * Math.max(2, Math.round(0.6 * log2(big / 6)))) : 0;
  const fill = (a: number, b: number, from: number, until: number): void => {
    if (a >= b) return; const room = until - from, many = Math.max(1, Math.min(b - a, Math.floor(room / 4), Math.round(1.6 * room / BAR))), cuts = new Set(Array.from({ length: b - a - 1 }, (_, i) => a + 1 + i).sort((x, y) => own[y].pause - own[x].pause).slice(0, many - 1)), groups: { a: number; b: number; much: number }[] = []; for (let i = a, begin = a; i < b; i++) if (i === b - 1 || cuts.has(i + 1)) { groups.push({ a: begin, b: i + 1, much: own.slice(begin, i + 1).reduce((sum, one) => sum + wanted(one), 0) ** 0.6 }); begin = i + 1; }
    const all = groups.reduce((sum, one) => sum + one.much, 0); let gone = 0, at = from; groups.forEach((group, g) => {
      const begin = at; gone += group.much; const free = from + room * gone / all, left = groups.length - 1 - g, near = [-8, -4, 0, 4, 8].map(by => 4 * Math.round(free / 4) + by).filter(s => s >= begin + 4 && s <= until - 4 * left); at = left ? near.length ? near.reduce((x, y) => { const against = (s: number): number => ((s - free) / 5) ** 2 + 1.5 * (1 - FELT[s % BAR]); return against(y) < against(x) ? y : x; }) : begin + 4 : until;
      const own_ = own.slice(group.a, group.b); let t = 0; const times = own_.map((one, i) => t += i ? wanted(one) : 0), fit = Math.min(1.7, 0.74 * (at - begin) / Math.max(1, t)); placed(times.map(time => begin + time * fit), weigh.slice(group.a, group.b), begin, Math.max(begin + 1, at - 1)).forEach((s, i) => { slot[group.a + i] = s; });
    });
  };
  if (!spotlight) { fill(0, n - 1, 0, landing); slot[n - 1] = landing; return { slot, arrives: slot[top], stays: 0, landing }; }
  // How far before the end the large one begins is for what comes before and after it to say.
  const much = (a: number, b: number): number => own.slice(a, b).reduce((sum, one) => sum + wanted(one), 0) ** 0.8, before = much(0, top), after = much(top + 1, Math.max(top + 1, n - 1)), room = Math.max(0, landing - quiet - stays), arrives = lasts ? landing : top ? BAR * hold(Math.round((quiet + room * before / Math.max(0.1, before + after)) / BAR), 1, Math.max(1, Math.floor((landing - (after ? stays + 4 : 0)) / BAR))) : 0;
  fill(0, top, 0, Math.max(4, arrives - quiet)); slot[top] = arrives; if (!lasts) { fill(top + 1, n - 1, Math.min(landing - 1, arrives + stays), landing); slot[n - 1] = landing; } return { slot, arrives, stays: Math.max(8, Math.min(stays, lasts ? BAR : landing - arrives)), landing };
}
/** Writes a history of many changes as phrases that take `long` seconds together. */
export function told({ moments, slices, parts, long, pulse, step, form, home }: Telling, toneIn: (file: number, change: number) => Tone | null, lowest: number): Piece {
  const score: Score = { notes: [], rings: [], starts: [], ends: [], length: 0, pulse: [] }, piece: Piece = { score, slices: [], told: [], strokes: 0, changes: 0 }, order = slices.flat(), sliceOf = new Map(slices.flatMap((slice, s) => slice.map(k => [k, s] as const)));
  const all = order.map((k, i): Told => ({ k, size: sizeOf(moments[k]), pause: i ? Math.max(0, moments[k].at - moments[order[i - 1]].at) : 0 })), whole = BAR * pulse, begun = new Array<number>(slices.length).fill(NaN), rang = new Map<string, number>(); let now = 0.6;
  const phrases = all.length ? phrasesOf(all, Math.max(2, (long - 2) / whole), form.bars) : [], busiest = Math.max(1, ...phrases.map(({ from, until }) => until - from)), drawn = 1 - 0.25 * (1 - step), rest = hold(form.rest, 0, 1.5), full = hold(form.full, 0.3, 6);
  for (const { from, until, bars, toward } of phrases) {
    const own = all.slice(from, until), n = own.length, top = toward - from, { slot, arrives, stays, landing } = layOut(own, top, bars, form.swell), spotlight = own[top].size >= LARGE, lasts = top === n - 1;
    // It slows down before the end as somebody does who comes to a halt (Friberg and Sundberg, 1999), and is quicker where more was done.
    const slows = Math.max(1, BAR * Math.min(1.5, 0.5 * landing / BAR)), ends = 1 - 0.42 * rest, pace = 1.06 - 0.12 * Math.sqrt(n / busiest), timeOf = (s: number): number => { const plain = Math.min(s, landing - slows), x = hold((s - (landing - slows)) / slows, 0, 1); return pulse * pace * (plain + slows * (ends > 0.99 ? x : 2 * (Math.sqrt(1 + (ends * ends - 1) * x) - 1) / (ends * ends - 1)) + Math.max(0, s - landing) / ends); };
    const start = now, swells = hold(form.swell, 0, 1.5), swell = (s: number): number => { const to = Math.max(1, arrives), x = s <= to ? s / to : 1 - 0.7 * (s - to) / Math.max(1, landing - to); return 0.76 * (1 - 0.68 * swells * (1 - x) ** 1.2 * (s === landing ? 0.4 : 1)); };
    // What each building has at each place, and until when it has the ear.
    const struck = new Map<number, Map<number, { part: Moment; k: number }[]>>(); own.forEach(({ k }, i) => parts(moments[k]).forEach((part, house) => { if (!part) return; let places = struck.get(house); if (!places) struck.set(house, places = new Map<number, { part: Moment; k: number }[]>()); const list = places.get(slot[i]); piece.changes++; if (list) list.push({ part, k }); else { places.set(slot[i], [{ part, k }]); piece.strokes++; } }));
    const crowded = Math.sqrt(struck.size);
    own.forEach(({ k }, i) => { const s = sliceOf.get(k)!, when = start + timeOf(slot[i]); if (Number.isNaN(begun[s])) begun[s] = when - 0.03; const said = piece.told.at(-1); if (!said || when > said.at + 1e-6) piece.told.push({ at: when, moment: k }); else if (sizeOf(moments[k]) > sizeOf(moments[said.moment])) said.moment = k; });
    for (const [house, places] of struck) {
      const at = [...places.keys()].sort((a, b) => a - b); at.forEach((s, j) => {
        const list = places.get(s)!, comes = spotlight && s === arrives, lands = s === landing && !(comes && lasts), until = lands ? s + 7 : comes ? s + stays : Math.min(at[j + 1] ?? s + 5, s + 5), when = start + timeOf(s) + (lands || comes ? 0 : (1 - drawn) * (((s * 7 + house * 5) % 9) / 9 - 0.5) * pulse);
        // The files that share a tongue are one stroke, and no more tongues are struck than there is time to tell apart.
        const tongues = new Map<string, { tone: Tone; how: Fate; files: number[]; loud: number; fresh: number }>(); for (const { part, k } of list) for (const how of ["left", "came", "changed"] as const) for (const file of part[how]) { const tone = toneIn(file, k); if (!tone) continue; const key = `${Math.round(tone.pitch * 40)} ${tone.voice}`, had = tongues.get(key); if (!had) tongues.set(key, { tone, how, files: [file], loud: tone.loud, fresh: 1 }); else { had.files.push(file); const used = Math.max(had.tone.used, tone.used); if (tone.loud > had.loud) { had.loud = tone.loud; had.tone = tone; had.how = how; } had.tone = { ...had.tone, used }; } }
        const heard = [...tongues.values()], time = until - s, many = Math.min(heard.length, lands ? Math.max(2, Math.round(6 * full / crowded)) : comes ? Math.round(Math.min(24, Math.floor(time) + 3) * full) : Math.max(1, Math.round(full * (time < 1.5 ? 2 : Math.min(6, Math.floor(0.82 * time) + 1)) / crowded ** 0.8))), rests = (tone: Tone): number => RESTS[Math.round(((tone.pitch - home) % 1 + 1) % 1 * 12) % 12]; if (!heard.length) return;
        // An ear gets used to a note that comes again and again, and hears what is new beside it: the largest file, changed every hour, does not cover the rest.
        for (const [key, one] of tongues) { const before = rang.get(`${house} ${key}`); if (before !== undefined) one.fresh = 1 - 0.65 * Math.exp((before - when) / (1.2 * whole)); }
        // At the end what sounds like one comes first; before it, what was changed most.
        heard.sort((a, b) => lands ? rests(b.tone) + 0.3 * b.loud - rests(a.tone) - 0.3 * a.loud : b.fresh * b.loud * (1 + 0.16 * log2(b.files.length)) - a.fresh * a.loud * (1 + 0.16 * log2(a.files.length))); const kept = heard.slice(0, many); for (const other of heard.slice(many)) { /* Told by the nearest note of its own kind, where there is one. */ const alike = kept.filter(one => one.tone.voice === other.tone.voice), near = (alike.length ? alike : kept).reduce((a, b) => Math.abs(b.tone.pitch - other.tone.pitch) < Math.abs(a.tone.pitch - other.tone.pitch) ? b : a); near.files.push(...other.files); }
        // From the one that is used most, the shortest way through them for the ear. A large one falls in with the three notes that were changed most and goes on from there, and the end is a chord from the bottom up.
        const path: typeof kept = []; let from = firstOf(kept).tone.pitch; if (lands) path.push(...kept.splice(0).sort((a, b) => a.tone.pitch - b.tone.pitch)); else if (comes) { const first = kept.splice(0, 3).sort((a, b) => a.tone.pitch - b.tone.pitch); path.push(...first); from = first.at(-1)!.tone.pitch; } while (kept.length) { let near = 0; kept.forEach((one, i) => { if (Math.abs(one.tone.pitch - from) < Math.abs(kept[near].tone.pitch - from)) near = i; }); const [one] = kept.splice(near, 1); path.push(one); from = one.tone.pitch; }
        // Together where there is no time, else as a run in step: as slow as fits, but never slower than two pulses.
        const each = lands ? 0.25 : comes ? 0.95 * time > path.length - 2 ? 1 : 0.95 * time / (path.length - 2) : path.length < 2 ? 0 : time < 1.5 ? 0.16 : [2, 1, LEAST].find(gap => gap * path.length <= 0.9 * time + 1e-6) ?? 0.82 * time / path.length, crowd = comes ? 1 : 1 / Math.sqrt(Math.max(1, path.length / 2.5)), much = swell(s) * (FELT[s % BAR] >= 0.99 ? 1.2 : FELT[s % BAR] >= 0.5 ? 1.05 : 0.9);
        path.forEach((one, i) => {
          const near = 1 + 0.14 * log2(one.files.length), own = comes ? Math.max(one.loud, 0.6) * (i < 3 ? 1.25 : 1 - 0.35 * i / path.length) : lands ? Math.max(one.loud, 0.5) : one.loud * (0.45 + 0.55 * one.fresh); rang.set(`${house} ${Math.round(one.tone.pitch * 40)} ${one.tone.voice}`, when);
          score.notes.push({ at: when + (comes ? i < 3 ? i * 0.12 : (i - 2) * each : i * each) * pulse * pace, hertz: lowest * 2 ** one.tone.pitch, voice: one.tone.voice, loud: Math.min(1.2, own * near) * much * crowd, side: one.tone.side, how: one.how, files: one.files });
        });
      });
    }
    // A breath: as long as the pause that follows, by its logarithm.
    const next = all[until], after = next ? log2(1 + next.pause / 864e5) : 3, breath = lasts && spotlight ? stays + 4 : BAR * (after > 1.6 ? 1 : 0.75); score.starts.push(start); score.ends.push(start + timeOf(landing)); score.pulse.push(pulse * pace); now = start + timeOf(landing) + breath * pulse * (0.4 + 0.6 * hold(rest, 0, 1.2));
  }
  // What was asked for is what it takes: the rounding to whole bars, the slowing down and the breaths are made good over all.
  const took = now - 0.6, right = phrases.length ? (long - 2) / took : 1, put = (at: number): number => 0.6 + (at - 0.6) * right; for (const one of score.notes) one.at = put(one.at); for (const one of piece.told) one.at = put(one.at); score.starts = score.starts.map(put); score.ends = score.ends.map(put); score.pulse = score.pulse.map(one => one * right);
  // A stretch in which nothing was done passes in the silence before the next.
  const at = begun.map(put); for (let s = at.length - 1, later = put(now); s >= 0; s--) { if (Number.isNaN(at[s])) { let first = s; while (first > 0 && Number.isNaN(at[first - 1])) first--; const before = first ? Math.max(at[first - 1], later - 1.2) : Math.max(0, later - 1.2); for (let i = first; i <= s; i++) at[i] = before + (later - before) * (i - first + 1) / (s - first + 2); s = first; } later = at[s]; } piece.slices = at;
  score.notes.sort((a, b) => a.at - b.at); score.length = put(now) + 1.5; return piece;
}
