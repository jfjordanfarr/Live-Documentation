/**
 * @file form.ts
 * @description How a long history is told in a few minutes: at the beat of its own calendar (calendar.ts). Every change is struck where in
 * its day, week, month or year it was made, so nobody writes a rhythm; the phrases are months, quarters or years, and each comes to rest
 * on the note the piece stands on. A phrase grows louder toward its largest change as far as the work before that grew, and not
 * otherwise. A bar is as loud, as bright and as full as the map moved in it, by the number that makes the marks on the bar of time tall. How many changes are struck by themselves is for the time there is to say, and past what an ear can follow the nearest
 * are struck as one.
 *
 * Until January 1, 2027 it was the other way about: phrases of some five bars were looked for, every change was given a place that suited its size, and the
 * week could not be heard. "Can these human-centric timescales be felt by the playback cadence somehow?" (the owner).
 */
import { AGAIN, firstOf, LATELY, type Fate, type Moment, type Score, type Tone } from "./cadence";
import { felt, groupAt, layOut, type Pace } from "./calendar";
import type { Piece } from "./estate";
import type { Figure, Told as Figures } from "./figures";

/** What somebody may turn: how much a phrase swells toward its largest change, where the work did; how much it comes to rest at the end; how many notes a stroke has, against as many as an ear can take in; and how far the second half of a day falls behind, from even to three parts of four. */
export interface Form { swell: number; rest: number; full: number; swing: number }
/** What is to be told: the changes in order, those of each stretch of the calendar, how many buildings there are and the part of a change made in each, how fast the calendar goes by, how long a pulse is, how far notes are drawn into it, the tone it rests on, and the figures in each change; how much moved on the map in each stretch of the calendar, where that is known; and the tones on which a phrase may end, in semitones from the lowest, and how far a note may give way for them, in octaves. */
export interface Telling { moments: readonly Moment[]; slices: readonly (readonly number[])[]; parts: (moment: Moment) => readonly (Moment | null)[]; pace: Pace; pulse: number; step: number; form: Form; home: number; figures: Figures; stirs?: readonly number[]; ends?: { tones: readonly number[]; reach: number } }

/** From how many files on a change is one that everybody hears coming, and what a note takes at least, in pulses. */
const LARGE = 40, LEAST = 0.5;
/** For how many pulses a building has the ear to itself with a figure, at least and at most, and how loud it is meanwhile where something else is struck in it. */
const SAYS = [4, 14] as const, UNDER = 0.55;
/** How much louder the beginning of a bar is than what lies between its beats. */
const ACCENT = 0.6;
/** How much more a figure is worth for having come before, by the logarithm of how often. */
const KNOWN = 1;
/** How loud the quietest time of a history is, against the busiest; how loud and with how many notes a bar is told in which least was moved, against one in which most was. */
const QUIET = 0.5, STILL = 0.3, FEWER = 0.5;
/** How much a bar must have moved for a change of many files in it to be one that everybody hears coming, from 0 to 1: in a large system there is one every week, and then none of them is. */
const STANDS = 0.75;
/** How loud a change of many files is at least, where nobody knows how much of the map it moved, and where that is known. */
const GREAT = [0.9, 0.4] as const;
/** How much of how hard a note is struck comes from how much was done at the time; the rest is the note's own. */
const OF_TIME = 0.6;
/** In how many places a second something may be struck, over all buildings. */
const FOLLOWS = 4;
/** How much each twelfth of an octave over home sounds like an end. */
const RESTS = [1, 0.05, 0.3, 0.55, 0.5, 0.35, 0.05, 0.85, 0.2, 0.4, 0.2, 0.1];
const log2 = Math.log2, hold = (v: number, low: number, high: number): number => Math.max(low, Math.min(high, v)), sizeOf = ({ came, changed, left }: Moment): number => came.length + changed.length + left.length;

/** A note of a place: how it sounds, what it tells of which files, how loud, and how new it is to an ear that has just heard others. */
interface Heard { tone: Tone; how: Fate; files: number[]; loud: number }
/** What a figure is worth to somebody who is to know it again: more the oftener it comes, and the more there is of it. */
const weightOf = ({ files, times }: Figure): number => (1 + KNOWN * log2(1 + times)) * (files.length > 2 ? 1.5 : 1);
/** How long the breath after a figure is, in the steps it goes by. */
const BREATH = 1.5;
/** Writes a history of many changes at the speed at which its calendar is to go by. */
export function told({ moments, slices, parts, pace, pulse, step, form, home, figures, stirs, ends }: Telling, toneIn: (file: number, change: number) => Tone | null, lowest: number): Piece {
  let sung_ = 0; const score: Score = { notes: [], rings: [], starts: [], ends: [], length: 0, pulse: [], bars: [] }, piece: Piece = { score, slices: [], told: [], strokes: 0, changes: 0 }, order = slices.flat(), sliceOf = new Map(slices.flatMap((slice, s) => slice.map(k => [k, s] as const)));
  const sizes = order.map(k => sizeOf(moments[k])), { slot, bars, phrases, long } = layOut(order.map(k => moments[k].at), pace, hold(form.swing, 0, 2)), begun = new Array<number>(slices.length).fill(NaN), drawn = 1 - 0.25 * (1 - step), rest = hold(form.rest, 0, 1.5), swells = hold(form.swell, 0, 1.5), full = hold(form.full, 0.3, 6);
  // The last beats of a phrase take a little longer, as they do with everybody who plays or speaks; all others are as long as one another, or nobody would hear the week.
  const LINGERS = 0.16 * rest, lingering = phrases.map(({ end }) => { const bar = bars.find(one => one.at + one.long >= end - 1e-6)!; return { from: end - bar.groups.at(-1)! * bar.beat, end }; }), timeOf = (s: number): number => { let more = 0; for (const { from, end } of lingering) { if (s <= from) break; more += (Math.min(s, end) - from) * LINGERS; } return 0.6 + pulse * (s + more); };
  let b = 0; const barAt = (s: number): (typeof bars)[number] => { while (b + 1 < bars.length && bars[b + 1].at <= s + 1e-6) b++; while (b && bars[b].at > s + 1e-6) b--; return bars[b]; };
  // An ear gets used to a note that comes again and again, and hears what is new beside it: the largest file, changed every hour, does not cover the rest.
  // Which files were heard at most so many beats ago. Until January 1, 2027 a note that had just been heard was softened, and every
  // figure was said twice. Now a file is as loud as its change, and a second time says that the figure has just come back.
  const cameAt = new Map<number, number>(), justHere = (file: number, s: number): boolean => { const before = cameAt.get(file), { beat } = barAt(s); if (before !== undefined && (s - before) / beat < 0.5) return false; cameAt.set(file, s); return before !== undefined && (s - before) / beat <= LATELY + 0.5; };
  /**
   * How much was done at about this time, against all other times of this history: from there to there it is told more quietly or louder, and so darker or brighter.
   * "How can one oscillate … something like this to make more dynamic, more coherent, more excellent music which ever-more-precisely matches the true measurement" (the
   * owner, January 1, 2027, of the middle of all notes). The middle is no dial: a file's pitch is its name, and it moves by itself as the work goes from large files to small ones.
   * What may move from phrase to phrase is how brightly all of it sounds, and here the work itself turns that.
   */
  const inSlice = new Map<number, number>(); for (const k of order) { const s = sliceOf.get(k)!; inSlice.set(s, (inSlice.get(s) ?? 0) + 1); }
  // How much was done is how much moved on the map, the same number by which the marks on the bar of time are tall: so what is large to the eye is large to the ear. Without it, it is how many files were touched.
  const done = order.map((k, i) => stirs ? (stirs[sliceOf.get(k)!] ?? 0) / inSlice.get(sliceOf.get(k)!)! : sizes[i]), worked = (from: number, until: number): number => { let sum = 0; for (let i = from; i < until; i++) sum += done[i]; return sum; };
  /** Each of them among all of its kind, from 0 for one in ten that are least to 1 for one in ten that are most; halfway where they are all alike. */
  const among = (all: readonly number[]): number[] => { const ranked = [...all].sort((a, b) => a - b), least = ranked[Math.floor(0.1 * (ranked.length - 1))] ?? 0, most = ranked[Math.ceil(0.9 * (ranked.length - 1))] ?? 0; return all.map(one => most - least < 0.3 ? 0.6 : hold((one - least) / (most - least), 0, 1)); };
  const levels = among(phrases.map(({ from, until, at, end }) => log2(1 + worked(from, until) / Math.max(1, end - at)))).map(one => QUIET + (1 - QUIET) * one), middles = phrases.map(({ at, end }) => (at + end) / 2);
  const season = (s: number): number => { let i = 0; while (i < middles.length && middles[i] < s) i++; if (!i) return levels[0]; if (i === middles.length) return levels[i - 1]; const t = (s - middles[i - 1]) / (middles[i] - middles[i - 1]); return levels[i - 1] + (levels[i] - levels[i - 1]) * t; };
  /** The same from bar to bar: a great day stands out from those beside it, also where a history is busy from beginning to end. */
  const inBar = new Map<(typeof bars)[number], number>(); for (let i = 0; i < order.length; i++) { const bar = barAt(slot[i]); inBar.set(bar, (inBar.get(bar) ?? 0) + done[i]); } const busy = [...inBar.keys()], moved = new Map(among(busy.map(bar => log2(1 + inBar.get(bar)!))).map((one, i) => [busy[i], STILL + (1 - STILL) * one]));
  const level = (s: number): number => season(s) * (stirs ? moved.get(barAt(s)) ?? STILL : 1), lowest_ = QUIET * (stirs ? STILL : 1), bright = (s: number): number => hold((level(s) - lowest_) / (1 - lowest_), 0, 1);
  /** The note a phrase ends on: a tone of rest near its own, unless another note of that stroke has it. */
  const resting = (path: Heard[]): Heard[] => { const taken = new Set<number>(); return path.map(one => { const own = 12 * one.tone.pitch; let to = one.tone.pitch, least = (ends?.reach ?? 0) * 12 + 0.01; for (const tone of ends?.tones ?? []) { const near = tone + 12 * Math.round((own - tone) / 12), off = Math.abs(near - own); if (off < least && !taken.has(Math.round(near))) { least = off; to = near / 12; } } taken.add(Math.round(12 * to)); return to === one.tone.pitch ? one : { ...one, tone: { ...one.tone, pitch: to } }; }); };
  for (const { from, until, at: opens, end } of phrases) {
    const n = until - from; let top = from; for (let i = from; i < until; i++) if (sizes[i] > sizes[top]) top = i; const arrives = slot[top];
    // The large ones of a phrase, one in a bar at most, and for how long each is heard.
    const heavy = new Map<number, number>(), largest = new Map<number, number>(); for (let i = from; i < until; i++) { const { at } = barAt(slot[i]); if (sizes[i] > (sizes[largest.get(at) ?? -1] ?? 0)) largest.set(at, i); } for (const i of largest.values()) if (sizes[i] >= LARGE && (!stirs || (moved.get(barAt(slot[i])) ?? 0) >= STILL + STANDS * (1 - STILL)) && log2(1 + sizes[i]) > 0.8 * log2(1 + sizes[top])) heavy.set(slot[i], Math.max(heavy.get(slot[i]) ?? 0, Math.min(24, 4 * Math.max(2, Math.round(0.6 * log2(sizes[i] / 6))))));
    // How much the work grew on the way to the largest change: most great changes are not built up to, and then nothing says they were.
    let early = 0, later = 0; for (let i = from; i < top; i++) if (slot[i] < (opens + arrives) / 2) early += log2(1 + sizes[i]); else later += log2(1 + sizes[i]); const grew = hold(1.6 * (later - early) / Math.max(1, later + early), 0, 1);
    const swell = (s: number): number => 0.86 * level(s) * (s <= arrives ? 1 - 0.55 * swells * grew * (1 - (s - opens) / Math.max(1, arrives - opens)) ** 1.2 : 1 - 0.3 * swells * (s - arrives) / Math.max(1, end - arrives));
    // What each building has at each place: pulse by pulse where an ear can follow that, and otherwise all of a beat, of a few beats or of a bar at the place where most of it was done. So every building keeps its own rhythm, and they fall together only where the work did.
    const made = new Map<number, Map<number, { part: Moment; k: number }[]>>(); for (let i = from; i < until; i++) parts(moments[order[i]]).forEach((part, house) => { if (!part) return; let places = made.get(house); if (!places) made.set(house, places = new Map<number, { part: Moment; k: number }[]>()); const list = places.get(slot[i]), k = order[i]; piece.changes++; if (list) list.push({ part, k }); else places.set(slot[i], [{ part, k }]); });
    const units: ((s: number) => number)[] = [s => s, s => { const bar = barAt(s); return bar.at + bar.beat * Math.floor((s - bar.at) / bar.beat + 1e-6); }, s => groupAt(barAt(s), s).end, s => barAt(s).at], most = FOLLOWS * full * (timeOf(end) - timeOf(opens)), as = units.find(unit => [...made.values()].reduce((sum, places) => sum + new Set([...places.keys()].map(unit)).size, 0) <= most) ?? units[units.length - 1];
    const struck = new Map([...made].map(([house, places]) => { const own = new Map<number, number[]>(); for (const s of [...places.keys()].sort((x, y) => x - y)) { const unit = as(s), list = own.get(unit); if (list) list.push(s); else own.set(unit, [s]); } const much = (s: number): number => (heavy.has(s) ? 1e6 : 0) + places.get(s)!.reduce((sum, { part }) => sum + sizeOf(part), 0); return [house, new Map([...own.values()].map(list => [list.reduce((x, y) => much(y) > much(x) ? y : x), list.flatMap(s => places.get(s)!)] as const))] as const; })); for (const places of struck.values()) piece.strokes += places.size;
    // It ends on its last stroke, whichever building has that.
    const landing = (n > 2 || until === order.length) && rest > 0.05 ? Math.max(...[...struck.values()].flatMap(places => [...places.keys()])) : Infinity;
    const crowded = Math.sqrt(struck.size), back = new Set<string>(); for (const places of struck.values()) for (const s of [...places.keys()].sort((a, b) => a - b)) for (const file of new Set(places.get(s)!.flatMap(({ part }) => [...part.came, ...part.changed, ...part.left]))) if (justHere(file, s)) back.add(`${file} ${s}`);
    // Where many speak at once there is room for a note or two from each. So they take turns: in every few beats that stand together one of them may say what it has to say as a figure, the one that has the strongest.
    const turns = new Map<string, { house: number; slot: number; end: number; much: number }>(); for (const [house, places] of struck) for (const [s, list] of places) { const bar = barAt(s), { group, end: over } = groupAt(bar, s), key = `${bar.at} ${group}`; for (const { k } of list) for (const one of figures(k, house)) { const much = weightOf(one) * Math.max(...one.files.map(file => toneIn(file, k)?.loud ?? 0)); if (much > (turns.get(key)?.much ?? 0)) turns.set(key, { house, slot: s, end: over, much }); } }
    const saying = new Map<string, number>(); for (const { house, slot: s, end: over } of turns.values()) saying.set(`${house} ${s}`, hold(over - s, ...SAYS));
    // The figures of a place that there is time for and that are no quieter than what stands beside them, the strongest first.
    const chosen = (list: readonly { part: Moment; k: number }[], house: number, s: number, room: number): { heard: Heard[]; beats: readonly number[]; again: boolean }[] => {
      const all = new Map<Figure, number>(); for (const { k } of list) for (const one of figures(k, house)) if (!all.has(one)) all.set(one, k); if (!all.size) return []; let left = room, most = 0; for (const { part, k } of list) for (const how of ["left", "came", "changed"] as const) for (const file of part[how]) most = Math.max(most, toneIn(file, k)?.loud ?? 0);
      const made = [...all].map(([figure, k]) => { const { files, beats, pitches } = figure, { part } = list.find(one => one.k === k)!, heard = files.flatMap((file, i): Heard[] => { const tone = toneIn(file, k); if (!tone) return []; const own = { ...tone, pitch: pitches[i] }; return [{ tone: own, how: part.came.includes(file) ? "came" : part.left.includes(file) ? "left" : "changed", files: [file], loud: tone.loud * (files.indexOf(file) < i ? AGAIN : 1)}]; }); return { heard, beats, again: 2 * heard.filter(({ files: [file] }) => back.has(`${file} ${s}`)).length >= heard.length, strong: weightOf(figure) * Math.max(0, ...heard.map(one => one.loud)), loud: Math.max(0, ...heard.map(one => one.loud)) }; });
      return made.filter(one => one.heard.length > 1 && one.loud >= 0.45 * most).sort((a, b) => b.strong - a.strong).filter(({ heard }) => { if (heard.length > left) return false; left -= heard.length; return true; });
    };
    for (let i = from; i < until; i++) { const k = order[i], s = sliceOf.get(k)!, when = timeOf(slot[i]); if (Number.isNaN(begun[s])) begun[s] = when - 0.03; const said = piece.told.at(-1); if (!said || when > said.at + 1e-6) piece.told.push({ at: when, moment: k }); else if (sizes[i] > sizeOf(moments[said.moment])) said.moment = k; }
    for (const [house, places] of struck) {
      let speaks = -Infinity; const at = [...places.keys()].sort((a, b) => a - b); at.forEach((s, j) => {
        const list = places.get(s)!, stays = heavy.get(s) ?? 0, comes = stays > 0, lands = s === landing && !comes, says = lands || comes ? 0 : saying.get(`${house} ${s}`) ?? 0, under = s < speaks, fuller = full * (stirs ? FEWER + (1 - FEWER) * bright(s) : 1), until = lands ? s + 7 : comes ? s + stays : Math.max(s + says, Math.min(at[j + 1] ?? s + 5, s + 5)), when = timeOf(s) + (lands || comes ? 0 : (1 - drawn) * (((j * 7 + house * 5) % 9) / 9 - 0.5) * pulse); if (says || comes) speaks = until;
        // The files that share a tongue are one stroke, and no more tongues are struck than there is time to tell apart.
        const time = until - s, room = says ? Math.max(3, Math.round(6 * full)) : lands ? Math.max(2, Math.round(6 * fuller / crowded)) : comes ? Math.max(3, Math.round(Math.min(24, Math.floor(time) + 3) * fuller / crowded ** 0.8)) : under ? 1 : Math.max(1, Math.round(fuller * (time < 1.5 ? 2 : Math.min(6, Math.floor(0.82 * time) + 1)) / crowded ** 0.8)), figured = lands || under && !says || time < 1.5 ? [] : chosen(list, house, s, room), ofFigures = new Set(figured.flatMap(one => one.heard.flatMap(({ files }) => files)));
        const tongues = new Map<string, Heard>(); for (const { part, k } of list) for (const how of ["left", "came", "changed"] as const) for (const file of part[how]) { if (ofFigures.has(file)) continue; const tone = toneIn(file, k); if (!tone) continue; const key = `${Math.round(tone.pitch * 40)} ${tone.voice}`, had = tongues.get(key); if (!had) tongues.set(key, { tone, how, files: [file], loud: tone.loud }); else { had.files.push(file); const used = Math.max(had.tone.used, tone.used); if (tone.loud > had.loud) { had.loud = tone.loud; had.tone = tone; had.how = how; } had.tone = { ...had.tone, used }; } }
        const heard = [...tongues.values()], figures_ = figured.flatMap(one => one.heard), many = Math.min(heard.length, Math.max(0, room - figures_.length)), rests = (tone: Tone): number => RESTS[Math.round(((tone.pitch - home) % 1 + 1) % 1 * 12) % 12]; if (!heard.length && !figured.length) return;
        // At the end what sounds like one comes first; before it, what was changed most.
        heard.sort((a, b) => lands ? rests(b.tone) + 0.3 * b.loud - rests(a.tone) - 0.3 * a.loud : b.loud * (1 + 0.16 * log2(b.files.length)) - a.loud * (1 + 0.16 * log2(a.files.length))); const kept = heard.slice(0, many); for (const other of heard.slice(many)) { /* Told by the nearest note of its own kind, where there is one. */ const there = [...figures_, ...kept], alike = there.filter(one => one.tone.voice === other.tone.voice), near = (alike.length ? alike : there).reduce((a, b) => Math.abs(b.tone.pitch - other.tone.pitch) < Math.abs(a.tone.pitch - other.tone.pitch) ? b : a); near.files.push(...other.files); }
        // First what comes back as a figure; then, from there or from the one that is used most, the shortest way through the others for the ear. A large one falls in with the three notes that were changed most and goes on from there, and the end is a chord from the bottom up.
        const path: Heard[] = [], gaps: number[] = [], parts_: { from: number; until: number; sung: number; again: boolean }[] = []; if (lands) path.push(...resting(kept.splice(0)).sort((a, b) => a.tone.pitch - b.tone.pitch)); else if (comes) path.push(...kept.splice(0, 3).sort((a, b) => a.tone.pitch - b.tone.pitch)); const fell = comes ? path.length : 0; for (const { heard: own, beats, again } of figured) { parts_.push({ from: path.length, until: path.length + own.length, sung: sung_++, again }); own.forEach((one, i) => { gaps[path.length] = i ? beats[i] : path.length ? BREATH : 0; path.push(one); }); } const sung = path.length; let from = (path.at(-1) ?? firstOf(kept)).tone.pitch; while (kept.length) { let near = 0; kept.forEach((one, i) => { if (Math.abs(one.tone.pitch - from) < Math.abs(kept[near].tone.pitch - from)) near = i; }); const [one] = kept.splice(near, 1); path.push(one); from = one.tone.pitch; } const closes = lands ? 0 : s === landing ? Math.max(sung, path.length - 3) : path.length; if (!lands) path.push(...resting(path.splice(closes)));
        // Together where there is no time, else as a run in step: as slow as fits, but never slower than two pulses.
        const at_ = [0]; path.forEach((_, i) => { if (i) at_.push(at_[i - 1] + (i < fell ? 0 : gaps[i] ?? (i === sung && figured.length ? BREATH : 1))); }); const long_ = at_.at(-1)! + 1, each = lands ? 0.25 : comes ? Math.min(1, 0.95 * time / long_) : path.length < 2 ? 0 : time < 1.5 ? 0.16 : [2, 1, LEAST].find(gap => gap * long_ <= 0.9 * time + 1e-6) ?? 0.82 * time / long_, crowd = comes ? 1 : 1 / Math.sqrt(Math.max(1, path.length / 2.5)), much = comes ? Math.max(GREAT[stirs ? 1 : 0], 1.12 * level(s)) : swell(s) * (1.04 - 0.5 * ACCENT + ACCENT * felt(barAt(s), s)) * (under && !says ? UNDER : 1);
        path.forEach((one, i) => {
          const near = 1 + 0.14 * log2(one.files.length), own = comes ? (0.4 + 0.6 * one.loud) * (i < 3 ? 1.25 : 1 - 0.35 * i / path.length) : lands ? 0.25 + 0.75 * one.loud : one.loud;
          const part = i < sung ? parts_.find(one_ => i >= one_.from && i < one_.until) : undefined; score.notes.push({ ...(part ? { sung: part.sung, ...(part.again ? { again: (at_[part.until - 1] - at_[part.from] + 1) * each * pulse } : {}) } : {}), at: when + (i < fell ? i * 0.12 : at_[i] * each) * pulse, hertz: lowest * 2 ** one.tone.pitch, voice: one.tone.voice, loud: Math.min(1.2, own * near) * much * crowd, side: one.tone.side, how: one.how, files: one.files, hard: OF_TIME * bright(s) + (1 - OF_TIME) * Math.min(1, own), ...(i >= closes ? { ends: true } : {}) });
        });
      });
    }
    score.starts.push(timeOf(opens)); score.ends.push(timeOf(end)); score.pulse.push(pulse);
  }
  score.bars = bars.map(({ at }) => timeOf(at)); if (stirs) score.moved = bars.map(bar => moved.get(bar) ?? STILL);
  // A stretch in which nothing was done passes in the silence before the next.
  const at = begun, over = timeOf(long); for (let s = at.length - 1, later = over; s >= 0; s--) { if (Number.isNaN(at[s])) { let first = s; while (first > 0 && Number.isNaN(at[first - 1])) first--; const before = first ? Math.max(at[first - 1], later - 1.2) : Math.max(0, later - 1.2); for (let i = first; i <= s; i++) at[i] = before + (later - before) * (i - first + 1) / (s - first + 2); s = first; } later = at[s]; } piece.slices = at;
  score.notes.sort((a, b) => a.at - b.at); score.length = Math.max(over, ...score.notes.slice(-40).map(one => one.at)) + 1.5; return piece;
}
