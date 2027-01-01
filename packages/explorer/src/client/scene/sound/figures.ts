/**
 * @file figures.ts
 * @description Files that are changed together again and again are one figure, and it is heard whole wherever it comes, also in
 * the middle of a larger change. The owner, December 31, 2026: "the next time those 3 files change together in a changeset, the
 * same motif is replayed again, even if composited inside of or smushed back-to-back with other repeating motifs". Who belongs
 * together is found as words are found in a language nobody has a dictionary of: two that come together often enough become
 * one, then that one and the next. What has become one stays so, since the history is read from its beginning: a figure
 * somebody knows is the same figure tomorrow, at most with another note after it or before.
 *
 * Its form is a walk along the wires between its files, and nobody chose it from a list. What is used comes first, and who uses
 * it follows at once; where the next hangs on one that was struck before, one goes back to that one first; and where two are changed
 * together and neither uses the other, there is a breath between them. So files that hang one on the next are a run, several that hang on
 * one come back to its note again and again, as an accompanying left hand does, and two halves with nothing between them are a call and an
 * answer. Where the wires leave a choice, figures settle it among themselves, the oldest first: each takes the form that is least
 * like those before it. It is said twice, the second time as an echo.
 *
 * In a figure every file keeps its place, low or high, and may give way a little: it takes the nearest tone of a broken chord,
 * so that no two have the same note. The chord is made of fourths, neither glad nor sad. The chords under a piece move in what
 * is heard once, while a figure stays what it is. "Simple patterns that the ear can pick up on easily and don't really feel excessively
 * overt", the owner asked for on January 1, 2027, and gave two songs as examples of a family, not as the pattern.
 */
import { stretchAt, type Note, type Score } from "./cadence";

/** From how many times on two belong together, in how large a part of the times that either comes both must come, how many files a figure has at most, and past how many things a change says nothing of who belongs together. */
const OFTEN = 3, CLOSE = 0.25, MOST = 5, LARGE = 40;
/** Two that became one: files by their numbers, and what was joined before by its place in the list, counted down from -1. */
export type Join = readonly [first: number, second: number];

/** What belongs together in one building, learnt change by change, and never unlearnt. */
export class Joins {
  readonly list: Join[] = []; private readonly sizes: number[] = []; private readonly times = new Map<number, number>(); private readonly pairs = new Map<string, number>(); private readonly partners = new Map<number, Map<number, number>>();
  private size(one: number): number { return one < 0 ? this.sizes[-one - 1] : 1; }
  /** What a change falls into: whole figures, by their place counted down from -1, and single files. The same for all that is known by now, whenever it is asked. */
  within(files: readonly number[]): number[] {
    const left = new Set(files); // What is added while one goes through a set is come to as well.
    for (const one of left) { const own = this.partners.get(one); if (!own) continue; let as = -Infinity, other = 0; for (const [partner, both] of own) if (both > as && left.has(partner)) { as = both; other = partner; } if (as > -Infinity) { left.delete(one); left.delete(other); left.add(as); } }
    return [...left];
  }
  /** Takes in a change, and joins what has now come together often enough. */
  learn(files: readonly number[]): void {
    const own = this.within(files).sort((a, b) => a - b), { times, pairs } = this; for (const one of own) times.set(one, (times.get(one) ?? 0) + 1); if (own.length > LARGE) return;
    // A file that is here for the first time has not been seen with anyone before, so the first time is not counted for pairs.
    const known = own.filter(one => times.get(one)! > 1), keyOf = (a: number, b: number): string => a < b ? `${a} ${b}` : `${b} ${a}`; for (let i = 0; i < known.length; i++) for (let j = i + 1; j < known.length; j++) if (this.size(known[i]) + this.size(known[j]) <= MOST) { const key = keyOf(known[i], known[j]); pairs.set(key, (pairs.get(key) ?? 0) + 1); }
    for (;;) {
      let best = 0, pair: readonly [number, number, number] | null = null; for (let i = 0; i < known.length; i++) for (let j = i + 1; j < known.length; j++) { const a = known[i], b = known[j], both = pairs.get(keyOf(a, b)) ?? 0; if (both + 1 < OFTEN || this.size(a) + this.size(b) > MOST) continue; const near = both / (times.get(a)! + times.get(b)! - both); if (near >= CLOSE && both * near > best) { best = both * near; pair = [a, b, both]; } } if (!pair) return;
      const [a, b, both] = pair, as = -this.list.length - 1; this.list.push(times.get(a)! >= times.get(b)! ? [a, b] : [b, a]); this.sizes.push(this.size(a) + this.size(b)); for (const [one, other] of [[a, b], [b, a]]) (this.partners.get(one) ?? this.partners.set(one, new Map()).get(one)!).set(other, as); times.set(as, both); times.set(a, times.get(a)! - both); times.set(b, times.get(b)! - both); pairs.delete(keyOf(a, b));
      // With a third the new one has come as often as both of its parts had, at most.
      known.splice(known.indexOf(a), 1); known.splice(known.indexOf(b), 1); for (const other of known) if (this.size(as) + this.size(other) <= MOST) { const much = Math.min(pairs.get(keyOf(a, other)) ?? 0, pairs.get(keyOf(b, other)) ?? 0); if (much) pairs.set(keyOf(as, other), much); } known.push(as);
    }
  }
  /** How often a figure has come by itself or in something larger, by its place counted down from -1. */
  often(one: number): number { return this.times.get(one) ?? 0; }
}

/** Which way figures go: each its own, all up, all down, or up and down again. */
export const WAYS = { own: "Each its own", up: "Rising", down: "Falling", round: "There and back" } as const;
/** How figures are made: which way they go, and how far a note may give way for them, from 0 to 1 at half an octave. */
export interface Shape { way: keyof typeof WAYS; give: number }
/** A figure as it is heard: its files in the order they are struck, one that is come back to more than once, how many pulses after the one before each is, and the note each has in it, in octaves. */
export interface Figure { files: readonly number[]; beats: readonly number[]; pitches: readonly number[]; /** How often it came. */ times: number }

const HALF = 6;
/** The tones of a chord on one of the steps of a scale, in semitones within the octave: fourth upon fourth, which is every third step of seven and every second of five. */
const chordOn = (scale: readonly number[], root: number, tones: number): number[] => Array.from({ length: Math.min(scale.length, tones) }, (_, k) => scale[(root + k * (scale.length > 5 ? 3 : 2)) % scale.length]);
/**
 * The notes of a broken chord that lie nearest to these, which go up: a tone of its own for each, and none farther than `most`
 * semitones. Where no chord is given it is the one that suits best, and where none does they stay as they are.
 */
export function chordNear(pitches: readonly number[], scale: readonly number[], most: number, given?: number): number[] {
  const own = pitches.map(p => 12 * p), n = own.length, steps = scale.length; if (most < 0.1 || steps < 3) return [...pitches]; let least = Infinity, found: number[] | null = null;
  for (let root = given ?? 0; root < (given === undefined ? steps : given + 1); root++) {
    const chord = chordOn(scale, root, Math.max(4, n)), low = Math.floor((own[0] - most) / 12) - 1, high = Math.ceil((own[n - 1] + most) / 12), tones = [...new Set(Array.from({ length: high - low + 1 }, (_, o) => chord.map(step => 12 * (low + o) + step)).flat())].sort((a, b) => a - b);
    // The best place for each, short of the next one's.
    let cost = tones.map(tone => Math.abs(tone - own[0]) <= most ? Math.abs(tone - own[0]) : Infinity); const way: Int16Array[] = [];
    for (let i = 1; i < n; i++) { const next = new Array<number>(tones.length).fill(Infinity), from = new Int16Array(tones.length); let best = 0; for (let k = 1; k < tones.length; k++) { if (cost[k - 1] < cost[best]) best = k - 1; const off = Math.abs(tones[k] - own[i]); if (off <= most) { next[k] = cost[best] + off; from[k] = best; } } way.push(from); cost = next; }
    let end = 0; cost.forEach((v, k) => { if (v < cost[end]) end = k; }); if (cost[end] >= least) continue; least = cost[end]; const notes = [end]; for (let i = way.length - 1; i >= 0; i--) notes.unshift(way[i][notes[0]]); found = notes.map(k => tones[k] / 12);
  }
  return found ?? [...pitches];
}
/** Past how many semitones two notes that follow one another so quickly are no longer heard as one line (van Noorden's listeners, 1975). */
const ONE_LINE = 14;
/** How far apart two notes are to somebody who listens in passing: the same, a step, a skip, a leap, or farther, and which way. */
const stepOf = (semitones: number): number => Math.sign(semitones) * (Math.abs(semitones) < 0.4 ? 0 : Math.abs(semitones) < 2.6 ? 1 : Math.abs(semitones) < 5.6 ? 2 : Math.abs(semitones) < 9.6 ? 3 : 4);
/** How many strokes a figure has at most, with those that come back to a file. */
const STROKES = 8;
/** What a form has against it: that it goes back to a file, that the wire it goes along ends in the middle of what follows, and that who uses comes before what is used. */
const BACK = 0.4, INSIDE = 0.8, UP = 0.6;
/**
 * Gives every figure its notes and its form, in the order in which they were found, so that one that comes later changes none
 * before it. One that was joined of two keeps the form each of them had and only says which comes first and how it is come to from
 * there: so what one knows is heard in what is larger. A line that leaps very far falls apart to an ear: there is a breath there as well,
 * and the low one comes first. `uses` says whether one file uses another.
 */
export function figuresOf(joins: Joins, pitchOf: (file: number) => number, scale: readonly number[], { way, give }: Shape, uses: (file: number, other: number) => boolean = () => false): Figure[] {
  interface Form { files: number[]; beats: number[] } const forms: Form[] = [], seen = new Map<string, number>(), crowd = (key: string): number => Math.log2(1 + (seen.get(key) ?? 0)), partOf = (one: number): Form => one < 0 ? forms[-one - 1] : { files: [one], beats: [0] };
  return joins.list.map(([a, b], i): Figure => {
    const first = partOf(a), second = partOf(b), all = [...new Set([...first.files, ...second.files])].sort((x, y) => pitchOf(x) - pitchOf(y) || x - y), notes = chordNear(all.map(pitchOf), scale, HALF * give), noteOf = new Map(all.map((file, k) => [file, notes[k]])); let least = Infinity, found: Form = { files: [], beats: [] }, keys: string[] = [];
    const weigh = (files: number[], beats: number[], against: number): void => {
      const steps = files.slice(1).map((file, k) => 12 * (noteOf.get(file)! - noteOf.get(files[k])!)), line = steps.map(stepOf).join(), rhythm = beats.slice(1).join("-"), own = [line, rhythm, `${line} ${rhythm}`]; against += crowd(own[0]) + 0.6 * crowd(own[1]) + 1.5 * crowd(own[2]) + 0.05 * steps.reduce((sum, step) => sum + Math.max(0, Math.min(ONE_LINE, Math.abs(step)) - 7), 0); if (against < least) { least = against; found = { files, beats }; keys = own; }
    };
    for (const [one, other] of [[first, second], [second, first]]) {
      const last = one.files.at(-1)!, next = other.files[0], joined = (from: number): number => { const leap = 12 * (noteOf.get(next)! - noteOf.get(from)!); return Math.abs(leap) > ONE_LINE ? leap : 0; }; let wired = false;
      for (const from of new Set(one.files)) for (const to of new Set(other.files)) { const down = uses(to, from); if (!down && !uses(from, to)) continue; wired = true; const back = from !== last && one.files.length + other.files.length < STROKES, far = joined(back ? from : last); weigh([...one.files, ...back ? [from] : [], ...other.files], [...one.beats, ...back ? [1] : [], far ? 2 : 1, ...other.beats.slice(1)], (back ? BACK : from === last ? 0 : INSIDE) + (to === next ? 0 : INSIDE) + (down ? 0 : UP) + (far < 0 ? 4 : 0)); }
      if (!wired) for (const gap of [2, 3]) { const far = joined(last); if (!far || gap === 2) weigh([...one.files, ...other.files], [...one.beats, gap, ...other.beats.slice(1)], far < 0 ? 4 : 0); }
    }
    for (const key of keys) seen.set(key, (seen.get(key) ?? 0) + 1); forms.push(found); if (way === "own") return { ...found, pitches: found.files.map(file => noteOf.get(file)!), times: joins.often(-i - 1) };
    // Another way round: every file once, in the rhythm in which new ones come.
    let at = 0; const came = new Map<number, number>(); found.files.forEach((file, k) => { at += found.beats[k]; if (!came.has(file)) came.set(file, at); }); const times = [...came.values()], files = way === "up" ? all : way === "down" ? [...all].reverse() : [...all.filter((_, k) => k % 2 === 0), ...all.filter((_, k) => k % 2).reverse()];
    return { files, beats: times.map((time, k) => k ? time - times[k - 1] : 0), pitches: files.map(file => noteOf.get(file)!), times: joins.often(-i - 1) };
  });
}
/** How long a chord stands at least where there are no bars, in seconds; what each tone costs that it does not share with the one before, against notes that lie so many semitones beside it; what it costs to stand beside the chord, against rubbing with what still sounds. */
const CHORD = 2.2, MOVES = 0.04, RUBS = 0.5;
/** How far a note gives way to the chord, in semitones: a step. */
export const SHADE = 2.1;
/**
 * Lets everything that is heard in the same few seconds rest on one chord. Which one is asked of the notes: that which they lie
 * nearest to, unless the one before does nearly as well, and rather one that shares most of its tones. Then every note leans to its tones where they are a step
 * away at most, and stays the one it is where not. So one chord leads to the next as the work went on from some files to others, and nobody has written it.
 *
 * How far a note leans is where two goods pull against each other: to know a file by its sound, and music that hangs together. The owner, January 1, 2027: a file's
 * "pitch should be within the same ballpark on repeat plucks", and we go for "maximum of competing concerns". Measured over its whole range, a step is where both together are most:
 * AI-Agent-Workspace/AgentSessionHistory/2027/01/2027-01-01/Research/music/README.md.
 */
export function inChords(notes: readonly Note[], pitchOf: (file: number) => number, scale: readonly number[], lowest: number, give: number, /** When each bar begins: a chord stands for one, since nothing says so plainly where a bar begins as another chord. */ bars?: readonly number[]): Score["chords"] {
  const steps = scale.length, other = Array.from({ length: steps }, (_, a) => Float64Array.from({ length: steps }, (_, b) => { const had = chordOn(scale, a, 4); return MOVES * chordOn(scale, b, 4).filter(tone => !had.includes(tone)).length; })), last = notes.at(-1); if (!last || give < 0.02 || steps < 3) return undefined; const edges = bars?.length ? bars : Array.from({ length: Math.floor(last.at / CHORD) + 1 }, (_, i) => i * CHORD), count = edges.length, windowAt = (at: number): number => stretchAt(edges, at), beside = Array.from({ length: steps }, () => new Float64Array(count)), sum = new Float64Array(count), off = Array.from({ length: steps }, (_, root) => { const chord = chordOn(scale, root, 4); return Float64Array.from({ length: 48 }, (_, q) => Math.min(...chord.map(tone => { const d = Math.abs(q / 4 - tone) % 12; return Math.min(d, 12 - d); }))); });
  for (const { at, files: [file], loud, voice } of notes) { if (file === undefined || voice === "roots" || voice === "ties") continue; const w = windowAt(at), q = Math.round((((12 * pitchOf(file)) % 12) + 12) % 12 * 4) % 48; sum[w] += loud; for (let root = 0; root < steps; root++) beside[root][w] += loud * off[root][q]; }
  const back: Int8Array[] = []; let cost = new Float64Array(steps); for (let w = 0; w < count; w++) { const came = new Int8Array(steps), next = new Float64Array(steps); for (let root = 0; root < steps; root++) { let from = root; for (let was = 0; was < steps; was++) if (cost[was] + other[was][root] < cost[from] + other[from][root]) from = was; came[root] = from; next[root] = cost[from] + other[from][root] + (sum[w] ? beside[root][w] / sum[w] : 0); } back.push(came); cost = next; }
  const chords = new Int8Array(count); let root = cost.indexOf(Math.min(...cost)); for (let w = count - 1; w >= 0; w--) { chords[w] = root; root = back[w][root]; }
  const sung = new Map<number, Note[]>(); for (const note of notes) if (note.sung !== undefined) (sung.get(note.sung) ?? sung.set(note.sung, []).get(note.sung)!).push(note);
  for (const own of sung.values()) { const byFile = new Map<number, Note[]>(); for (const note of own) (byFile.get(note.files[0]) ?? byFile.set(note.files[0], []).get(note.files[0])!).push(note); const up = [...byFile.values()].sort(([a], [b]) => a.hertz - b.hertz), tones = chordNear(up.map(([note]) => Math.log2(note.hertz / lowest)), scale, SHADE * give, chords[windowAt(own[0].at)]); up.forEach((strokes, i) => { for (const note of strokes) note.hertz = lowest * 2 ** tones[i]; }); }
  // What is heard once leans to the chord as well, unless another file has just had that tone, for two files never sound as one for the sake of a chord, or it would stand a step beside a note that still sounds.
  const tones = Array.from({ length: steps }, (_, root) => chordOn(scale, root, 4)), sounding: { at: number; file: number; pitch: number }[] = []; for (const note of notes) {
    const [file] = note.files; if (file === undefined || note.voice === "roots" || note.voice === "ties") continue; while (sounding.length && note.at - sounding[0].at > 0.35) sounding.shift(); const pitch = 12 * Math.log2(note.hertz / lowest);
    if (note.sung === undefined && !note.ends) {
      const rubs = (to: number): number => sounding.reduce((sum, one) => { const off = Math.abs(one.pitch - to); return sum + (off < 0.4 ? one.file === file ? 0 : 1 : off < 1.4 ? 0.6 : off < 2.6 ? 0.35 : 0) * Math.max(0.3, Math.min(1, (72 - to) / 48)); }, 0);
      let to = pitch, least = rubs(pitch) + RUBS; for (const tone of tones[chords[windowAt(note.at)]]) { const near = tone + 12 * Math.round((pitch - tone) / 12), off = Math.abs(near - pitch), against = rubs(near) + 0.12 * off; if (off <= SHADE * give + 0.01 && against < least) { least = against; to = near; } } if (to !== pitch) note.hertz = lowest * 2 ** (to / 12); sounding.push({ at: note.at, file, pitch: to });
    } else sounding.push({ at: note.at, file, pitch });
  }
  return { at: [...edges], tones: [...chords].map(root => tones[root].map(tone => lowest * 2 ** (tone / 12))), reach: SHADE * give / 12 };
}
/** What a change is told with in one building: the figures in it, those heard most often first, so that changes that are alike begin alike. */
export type Told = (change: number, house: number) => readonly Figure[];
/** Finds the figures of every building, and says which of them are in each change. */
export function tellers(changes: readonly (readonly number[])[], houseOf: (file: number) => number, houses: number): { joins: Joins[]; told: (readonly number[] | undefined)[][] } {
  const joins = Array.from({ length: houses }, () => new Joins()), parts = changes.map(files => { const own: (number[] | undefined)[] = []; for (const file of new Set(files)) { const house = houseOf(file); if (house >= 0 && house < houses) (own[house] ??= []).push(file); } own.forEach((list, house) => { if (list && list.length > 1) joins[house].learn(list); }); return own; });
  return { joins, told: parts.map(own => { const told: (readonly number[] | undefined)[] = []; own.forEach((list, house) => { if (list && list.length > 1) { const figures = joins[house].within(list).filter(one => one < 0); if (figures.length) told[house] = figures; } }); return told; }) };
}
