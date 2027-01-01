/**
 * @file instruments.ts
 * @description Plays the instruments whose overtones `timbres.ts` has. A note is written out once, from its first sample to its
 * last, and after that it is only added up (`mixer.ts`), so it may be as rich as it likes: what an instrument costs is some
 * thousandths of a second for each note it has not played yet, and nothing while it plays.
 *
 * What is struck or plucked is a handful of overtones that each die away on their own, and the click of the stroke. Of real ones most
 * of a stroke is tones, too, short ones, and where that was hissed instead the owner heard "a tiny bit of fuzz on the attack that goes just a little
 * too long" (January 1, 2027): so a click is over in a fiftieth of a second, and what lasts longer is in the tables. What is blown or
 * bowed swings between two waves, one of it played softly and one loudly, since such a note grows brighter as it grows louder
 * (Risset's finding of 1965 for brass); it wavers as breath and bow do, and a section is several players who do not quite agree.
 */
import { BASSES, BLOCKS, CELLOS, CHIMES, GLOCKENSPIEL, HORN, KALIMBA, MARIMBA, PAN_PIPE, PLUCKED, TROMBONE, TUBULAR, VIBRAPHONE, VIOLINS, XYLOPHONE, type HeldNotes, type StruckNotes } from "./timbres";

/** How something is struck: how much of its ring is let be, how loud the stroke itself is against the note in its first instant, in decibels, up to where it reaches in vibrations a second and how soon it is gone, how soft its edge is in seconds, how far two of it are apart that beat against each other, and with which tones its body answers whatever the note is. */
interface Struck { notes: StruckNotes; ring: number; stroke: number; reach: number; brief: number; edge: number | ((hertz: number) => number); beats?: number; body?: readonly Answer[] | ((hertz: number) => readonly Answer[]); /** Whether its overtones go on and on, as a string's do. */ on?: true }
/** A tone with which a body answers: at which pitch, how strong in decibels, and after how many seconds it is sixty decibels down. */
type Answer = readonly [hertz: number, much: number, gone: number];
/** How something is blown or bowed: how soon it speaks, how many play and how far they are apart in hundredths of a semitone, how far and how fast they shake, how much it wavers in decibels, how loud breath or bow is under the note and around which of its overtones, how much of that goes before the note, how far off its pitch it begins, and how many seconds later each overtone comes for every thousand vibrations it lies higher, played hard and softly. */
interface Held { notes: HeldNotes; speaks: number; players: number; apart: number; shakes: number; waver: number; air: number; around: readonly number[]; chiff: number; scoop: number; opens?: readonly [hard: number, soft: number] }
/** The box under a plucked string: a cello's below, whose three tones are the dull knock of a pizzicato, and a violin's above, which is heard the more the higher the note. */
const boxOf = (hertz: number): readonly Answer[] => hertz < 330 ? [[98, -8, 0.25], [195, -8, 0.22], [430, -10, 0.25]].map(([at, much, gone]): Answer => [at, much - 2 - 9 * Math.max(0, Math.log2(hertz / 100)), gone]) : [[275, -14, 0.13], ...[[465, -8, 0.05], [545, -13, 0.08], [680, -10, 0.035], [1130, -7, 0.05]].map(([at, much, gone]): Answer => [at, much - 2 - 12 * Math.max(0, Math.log2(1760 / hertz)), gone])];
/** How stiff a string is: its overtones lie the farther over their places the higher they are, or many of them in step would sound like a buzzer. */
const stiff = (hertz: number): number => 1e-4 * Math.sqrt(hertz / 82);
/** How strong an overtone of a string is at the stroke where no table has it, in decibels, and how soon it is gone: by where it lies, and not by which it is. */
const goesOn = (hertz: number, at: number, hard: number): number => -27 + 6 * hard - 4 * Math.max(0, Math.log2(hertz / 82)) - (17 - 4 * hard) * Math.max(0, Math.log2(at / 1500)), goneAt = (at: number): number => 0.22 * (1500 / at) ** 1.1;
const STRUCK = {
  Marimba: { notes: MARIMBA, ring: 0.7, stroke: -20, reach: 900, brief: 0.02, edge: 0.0022 }, Xylophone: { notes: XYLOPHONE, ring: 1, stroke: -20, reach: 3400, brief: 0.02, edge: 0.001 },
  Vibraphone: { notes: VIBRAPHONE, ring: 0.3, stroke: -18, reach: 1100, brief: 0.02, edge: 0.003, beats: 0.0006 }, Glockenspiel: { notes: GLOCKENSPIEL, ring: 0.4, stroke: -14, reach: 7000, brief: 0.015, edge: 0.0008, beats: 0.0009 },
  "Tubular bell": { notes: TUBULAR, ring: 0.6, stroke: -20, reach: 1400, brief: 0.016, edge: 0.0016, beats: 0.0012, /* The cap that is struck, and the frame. */ body: [[1140, -13, 0.1], [1550, -17, 0.08], [1900, -14, 0.07]] },
  /* The tube under a fork fills slowly, a long one most of all. */
  Chimes: { notes: CHIMES, ring: 0.34, stroke: -28, reach: 1500, brief: 0.015, edge: hertz => Math.min(0.09, 0.075 * (300 / hertz) ** 1.5), beats: 0.0007 },
  /* The box, and the thumb on it. */
  Kalimba: { notes: KALIMBA, ring: 0.85, stroke: -19, reach: 2000, brief: 0.022, edge: 0.0015, body: [[470, -14, 0.08], [1600, -10, 0.035], [2150, -20, 0.1], [3300, -15, 0.05]] }, "Wood block": { notes: BLOCKS, ring: 1, stroke: -10, reach: 2600, brief: 0.03, edge: 0.0012 }, "Plucked string": { notes: PLUCKED, ring: 0.9, stroke: -28, reach: 1500, brief: 0.006, edge: 0.0016, on: true, body: boxOf }
} as const satisfies Record<string, Struck>;
/** The overtones of a wave that no instrument has: of the softest hardly more than the note itself, and of the loudest those of a saw, rounded off. */
const PAD: HeldNotes = [60, 240, 960].map(hertz => [hertz, ...([14, 7] as const).map(fall => Array.from({ length: 18 }, (_, k) => Math.max(-60, Math.round(-fall * Math.log2(k + 1) - (k + 1) * hertz / 500))))] as const) as unknown as HeldNotes;
const HELD = {
  Trombone: { notes: TROMBONE, speaks: 0.1, players: 1, apart: 0, shakes: 4, waver: 0.7, air: -33, around: [3, 9], chiff: 0.1, scoop: -35, /* "The gentle 'mwah' formant entry" that the owner missed: after the loudness is there a trombone goes on opening, through the vowels. */ opens: [0.045, 0.075] }, Horn: { notes: HORN, speaks: 0.13, players: 2, apart: 5, shakes: 4, waver: 0.8, air: -52, around: [2, 6], chiff: 0.1, scoop: -30, opens: [0.03, 0.045] },
  "Pan flute": { notes: PAN_PIPE, speaks: 0.05, players: 1, apart: 0, shakes: 12, waver: 1.2, air: -19, around: [1, 3, 5], chiff: 2.6, scoop: -45 },
  Basses: { notes: BASSES, speaks: 0.12, players: 3, apart: 7, shakes: 9, waver: 1.4, air: -27, around: [4, 11], chiff: 0.5, scoop: -12 }, Cellos: { notes: CELLOS, speaks: 0.08, players: 5, apart: 8, shakes: 17, waver: 1.6, air: -26, around: [4, 11], chiff: 0.6, scoop: -14 }, Violins: { notes: VIOLINS, speaks: 0.18, players: 6, apart: 9, shakes: 19, waver: 1.6, air: -26, around: [3, 8], chiff: 0.5, scoop: -14 },
  /* Two that nobody blows or bows: "synth pads as an optional voice for the airy sounds of dependencies" (the owner, January 1, 2027). Many that do not quite agree, and for the second breath as loud as the tone. */
  "Warm pad": { notes: PAD, speaks: 0.5, players: 6, apart: 11, shakes: 5, waver: 0.5, air: -48, around: [1, 3], chiff: 0, scoop: 0 }, "Airy pad": { notes: PAD, speaks: 0.6, players: 4, apart: 9, shakes: 4, waver: 1.1, air: -8, around: [1, 2, 4], chiff: 0, scoop: 0 }
} as const satisfies Record<string, Held>;
/** The instruments that are struck or plucked, each by itself. */
export type StruckName = keyof typeof STRUCK;
/** Those that can hold a note. */
export type HeldName = keyof typeof HELD;
/** Families whose members take over from one another with the pitch, the large ones below: each with the two pitches between which the next comes in. */
const FAMILIES = {
  "Wood bars": [["Marimba", 780, 1400], ["Xylophone", 0, 0]], Bells: [["Tubular bell", 560, 900], ["Glockenspiel", 0, 0]], Winds: [["Trombone", 105, 165], ["Horn", 0, 0]], "Bowed strings": [["Cellos", 300, 480], ["Violins", 0, 0]], "Low strings": [["Basses", 78, 120], ["Cellos", 0, 0]]
} as const satisfies Record<string, readonly (readonly [StruckName | HeldName, number, number])[]>;
/** The name of an instrument or of a family. */
export type Instrumental = StruckName | HeldName | keyof typeof FAMILIES | "Strings" | "Bubble";
/** All of them, by what is done to make them sound. */
export const INSTRUMENTS: Readonly<Record<"Struck" | "Blown" | "Strings" | "Synth" | "Water", readonly Instrumental[]>> = { Struck: ["Wood bars", "Marimba", "Xylophone", "Wood block", "Kalimba", "Vibraphone", "Chimes", "Bells", "Glockenspiel", "Tubular bell"], Blown: ["Winds", "Pan flute", "Horn", "Trombone"], Strings: ["Low strings", "Basses", "Cellos", "Strings", "Plucked string", "Bowed strings", "Violins"], Synth: ["Warm pad", "Airy pad"], Water: ["Bubble"] };
const ALL: ReadonlySet<string> = new Set(Object.values(INSTRUMENTS).flat());
/** Whether this is the name of one of them. */
export const isInstrument = (name: string): name is Instrumental => ALL.has(name);

/** How a note is played: how hard, from 0 to 1; how long it is held, in seconds, where the instrument can hold one; whether it comes, goes, or stands from its beginning to its end; and how much of its ring it has, where that is not to be as usual. */
export interface Manner { hard: number; long: number; way?: "in" | "out"; ring?: number }
const hold = (v: number, low: number, high: number): number => Math.max(low, Math.min(high, v)), mix = (a: number, b: number, t: number): number => a + (b - a) * t, loudness = (decibels: number): number => 10 ** (decibels / 20);
/** Noise that is the same each time. */
function chance(seed: number): () => number { let s = seed | 0 || 1; return () => { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((s ^ s >>> 13) >>> 0) / 2 ** 31 - 1; }; }
/** The two notes of a table that a pitch lies between, and how near it is to the upper one, by the ear's own measure. */
function between(notes: readonly (readonly [hertz: number, ...unknown[]])[], hertz: number): [low: number, high: number, t: number] { let i = 0; while (i < notes.length - 2 && notes[i + 1][0] < hertz) i++; return [i, i + 1, hold(Math.log2(hertz / notes[i][0]) / Math.log2(notes[i + 1][0] / notes[i][0]), 0, 1)]; }

function struck(rate: number, { notes, ring, stroke, reach, brief, edge, beats = 0, body = [], on }: Struck, hertz: number, { hard, ring: rings = ring }: Manner): Float32Array {
  const [low, high, t] = between(notes, hertz), a = notes[low][1], b = notes[high][1], /* Past the ends of its table a bar goes on as it began: twice as high, and it is gone about twice as soon. */ beyond = hertz > notes[high][0] ? (notes[high][0] / hertz) ** 0.9 : hertz < notes[low][0] ? (notes[low][0] / hertz) ** 0.4 : 1;
  // What rings long is not let ring to its end, or a piece would be one cloud; what is short is the stroke, and is let be.
  const let_ = (gone: number): number => gone * mix(1, rings, hold((gone - 0.2) / 0.6, 0, 1)), rungs = a.slice(0, b.length).map((one, i) => { const other = b[i]; return { hertz: hertz * mix(one[0], other[0], t), much: loudness(mix(mix(one[1], one[2], hard), mix(other[1], other[2], hard), t)), gone: let_(Math.exp(mix(Math.log(one[3]), Math.log(other[3]), t))) * beyond }; }); if (on) { const bend = stiff(hertz); rungs.forEach((one, i) => { one.hertz *= Math.sqrt(1 + bend * (i + 1) ** 2); one.gone = Math.min(one.gone, 1.3 * goneAt(one.hertz)); if (one.hertz > 1000) one.much = Math.max(one.much, loudness(goesOn(hertz, one.hertz, hard))); }); for (let k = rungs.length + 1; k < 400; k++) { const at = k * hertz * Math.sqrt(1 + bend * k * k); if (at > 9000) break; rungs.push({ hertz: at, much: loudness(goesOn(hertz, at, hard)) * (0.7 + 0.3 * ((k * 7) % 5) / 2), gone: goneAt(at) }); } }
  for (const [at, decibels, gone] of typeof body === "function" ? body(hertz) : body) rungs.push({ hertz: at, much: loudness(decibels), gone });
  const long = Math.min(4.5, Math.max(0.25, ...rungs.map(({ gone, much }) => gone * hold(1 + Math.log10(much) / 3, 0.1, 1)))), n = Math.ceil(long * rate), out = new Float32Array(n + 1);
  for (const [k, one] of rungs.entries()) if (one.hertz < rate * 0.45) for (const [off, share] of beats && k < 2 ? [[1 - beats, 0.62], [1 + beats, 0.38]] : [[1, 1]]) {
    // A damped turning point is as good as a sine and a decay, and twenty times as quick.
    const turn = 2 * Math.PI * one.hertz * off / rate, fade = Math.exp(-6.9078 / Math.max(0.01, one.gone) / rate), c = fade * Math.cos(turn), s = fade * Math.sin(turn), until = Math.min(n, Math.ceil(one.gone * 1.05 * rate)); let x = one.much * share, y = 0; for (let i = 0; i < until; i++) { const next = c * x - s * y; y = s * x + c * y; x = next; out[i] += y; }
  }
  const noise = chance(Math.round(hertz * 3)), first = Math.min(n, Math.ceil(0.03 * rate)), long_ = Math.min(n, Math.ceil(1.2 * brief * rate)), less = Math.exp(-6.9078 / brief / rate), soft = 1 - Math.exp(-2 * Math.PI * Math.min(0.45 * rate, reach * (0.7 + 0.6 * hard)) / rate), knock = new Float32Array(long_); let held = 0, twice = 0, deep = 0, level = 1, own = 0, tone = 0;
  for (let i = 0; i < long_; i++) { held += (noise() - held) * soft; twice += (held - twice) * hold(2 * soft, 0, 1); deep += (twice - deep) * 0.015; knock[i] = (twice - deep) * level; level *= less; } for (let i = 0; i < first; i++) { own += (knock[i] ?? 0) ** 2; tone += out[i] ** 2; }
  const much = loudness(stroke + 5 * hard - 2.5) * Math.sqrt(tone / (own || 1)); for (let i = 0; i < long_; i++) out[i] += knock[i] * much;
  const rise = Math.max(2, Math.ceil((typeof edge === "number" ? edge : edge(hertz)) * (1.5 - hard) * rate)), end = Math.min(n, Math.ceil(0.02 * rate)); for (let i = 0; i < rise; i++) out[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / rise); for (let i = n - end; i < n; i++) out[i] *= (n - i) / end; return out;
}

/**
 * A bubble that comes loose in water: one tone, the higher the smaller it is, over after about a dozen of its swings, and rising a little while it lasts, by a tenth of the rate at
 * which it fades: that is what listeners found most like one (van den Doel, 2005, as gamma.cs.unc.edu/SoundingLiquids reports). How soon it is over is chosen.
 */
function bubble(rate: number, hertz: number, { hard }: Manner): Float32Array {
  const fade = Math.PI * hertz * (0.014 + 1.1e-5 * hertz), n = Math.ceil(Math.min(0.5, 6.9 / fade) * rate), out = new Float32Array(n + 1), rise = Math.max(2, (1.6 - hard) * 0.0009 * rate); let phase = 0;
  for (let i = 0; i < n; i++) { const t = i / rate; out[i] = Math.sin(phase) * Math.exp(-fade * t) * Math.min(1, i / rise); phase += 2 * Math.PI * hertz * (1 + 0.1 * fade * t) / rate; } return out;
}

const SIZE = 2048, SINE = Float32Array.from({ length: SIZE }, (_, i) => Math.sin(2 * Math.PI * i / SIZE));
/** One swing of a wave with these overtones, and its first sample again at the end. */
function swing(overtones: readonly number[], hertz: number, rate: number, phases: readonly number[]): Float32Array {
  const out = new Float32Array(SIZE + 1); let power = 0; overtones.forEach((decibels, k) => { if ((k + 1) * hertz > rate * 0.45) return; const much = loudness(decibels), from = phases[k % phases.length]; power += much * much / 2; for (let i = 0; i < SIZE; i++) out[i] += much * SINE[(i * (k + 1) + from) & SIZE - 1]; });
  const even = 1 / Math.sqrt(power || 1); for (let i = 0; i < SIZE; i++) out[i] *= even; out[SIZE] = out[0]; return out;
}
/** A value that wanders between -1 and 1, so many times a second. */
function wandering(often: number, seed: number): (t: number) => number { const next = chance(seed), at = Array.from({ length: Math.ceil(12 * often) + 3 }, next); return t => { const x = t * often, k = Math.min(at.length - 2, Math.floor(x)), f = x - k, s = f * f * (3 - 2 * f); return at[k] * (1 - s) + at[k + 1] * s; }; }

function held(rate: number, { notes, speaks, players, apart, shakes, waver, air, around, chiff, scoop, opens }: Held, hertz: number, { hard, long, way }: Manner): Float32Array {
  const [low, high, t] = between(notes, hertz), many = Math.max(notes[low][1].length, notes[high][1].length), at = (which: 1 | 2): number[] => Array.from({ length: many }, (_, k) => mix(notes[low][which][k] ?? -60, notes[high][which][k] ?? -60, t));
  const seed = Math.round(hertz * 13), pick = chance(seed), phases = Array.from({ length: many }, (_, k) => players > 2 ? Math.round((pick() + 1) * SIZE / 2) : Math.round(SIZE / 4 + 0.05 * SIZE * pick() * k)), soft = swing(at(1), hertz, rate, phases), loud = swing(at(2), hertz, rate, phases);
  // A high one speaks sooner than a low one of its kind. One that is held long comes up over half of its time where it is played softly, and dies away as slowly: "as long
  // of an attack as practicable to help reduce the abruptness" (the owner, January 1, 2027, of packages and of ways between systems).
  const slow = long > 0.9 ? 1 - hold(1.2 * hard, 0, 1) : 0, comes = Math.max(speaks * hold((220 / hertz) ** 0.35, 0.55, 1.7), 0.55 * slow * long), goes = Math.max(way === "in" ? 0.14 : 0.2, Math.min(1.2, 0.35 * slow * long)), body = Math.max(comes, long), n = Math.ceil((body + goes) * rate), out = new Float32Array(n + 1), EVERY = 48, top = 0.18 + 0.72 * hard;
  /** How loud it is, and with that how bright. */
  const much = (t: number): number => {
    const edge = way === "in" ? 1 : t < comes ? Math.sin(Math.PI / 2 * t / comes) ** 1.5 : 1, tail = t > body ? Math.max(0, 1 - (t - body) / goes) ** 2 : 1, x = hold(t / body, 0, 1);
    return edge * tail * (way === "in" ? 0.04 + 0.96 * x ** 1.7 : way === "out" ? (1 - x) ** 1.35 * 0.98 + 0.02 : /* It swells a little and gives way again. */ 0.82 + 0.18 * Math.sin(Math.PI * hold(1.15 * x, 0, 1)));
  };
  for (let p = 0; p < players; p++) {
    const own = chance(seed + 977 * (p + 1)), off = players > 1 ? apart * own() * 1.4 : 0, late = players > 1 ? Math.floor((own() + 1) * 0.012 * rate) : 0, quick = 5.2 + 0.5 * own(), from = own(), drift = wandering(2.3, seed + 31 * p), breath = wandering(7, seed + 57 * p), /* Two alike would drown one another out again and again as they drift apart: so one of two leads. */ share = players === 2 ? p ? 0.42 : 0.9 : 1 / Math.sqrt(players); let phase = (own() + 1) * SIZE / 2, was = 0, wasBright = 0;
    for (let i = 0; i < n; i += EVERY) {
      const now = i / rate, level = much(now) * loudness(waver * breath(now)), bright = hold(top * level, 0, 1), shaking = hold((now - 0.18) / 0.35, 0, 1) * shakes, begins = scoop * Math.exp(-now / 0.03);
      const step = SIZE * hertz * 2 ** ((off + 4 * drift(now) + shaking * Math.sin(2 * Math.PI * (quick * now + from)) + begins) / 1200) / rate, until = Math.min(EVERY, n - i), up = (level - was) / EVERY, turn = (bright - wasBright) / EVERY; let a = was, b = wasBright;
      for (let j = 0; j < until; j++) { const k = phase | 0, f = phase - k, x = soft[k] + (soft[k + 1] - soft[k]) * f, y = loud[k] + (loud[k + 1] - loud[k]) * f, at_ = i + j + late; if (at_ < n) out[at_] += (x + (y - x) * b) * a * share; a += up; b += turn; phase += step; if (phase >= SIZE) phase -= SIZE; }
      was = level; wasBright = bright;
    }
  }
  // It opens: what lies high is there later than what lies low, as through a mouth that begins with an m. Two poles, whose edge climbs until nothing is held back.
  if (opens && way !== "in") { const later = mix(opens[1], opens[0], hard) * hold(Math.log2(hertz / 70) / Math.log2(160 / 70), 0.45, 1); let one = 0, two = 0; for (let i = 0; i < n; i += EVERY) { const edge = 1.6 * hertz + 1000 * i / rate / later; if (edge > 0.4 * rate) break; const g = Math.tan(Math.PI * edge / rate), k = 1.2, a1 = 1 / (1 + g * (g + k)), open = hold((edge / (0.4 * rate) - 0.75) / 0.25, 0, 1); for (let j = i; j < Math.min(n, i + EVERY); j++) { const v3 = out[j] - two, v1 = a1 * (one + g * v3), v2 = two + g * v1; one = 2 * v1 - one; two = 2 * v2 - two; out[j] = v2 + (out[j] - v2) * open; } } }
  // Breath and bow are heard around the note's own overtones, and a little before it.
  const noise = chance(seed + 5), bands = around.map(times => { const f = Math.min(rate * 0.42, times * hertz), g = Math.tan(Math.PI * f / rate), k = 1 / 7, a1 = 1 / (1 + g * (g + k)); return { g, k, a1, one: 0, two: 0, much: Math.sqrt(rate / f) * 0.5 / Math.sqrt(around.length) }; }), quiet = loudness(air);
  for (let i = 0, level = 0; i < n; i++) { if (i % EVERY === 0) { const now = i / rate; level = quiet * (much(now) + chiff * Math.exp(-now / 0.028) * hold(now / 0.004, 0, 1) * (way === "in" ? 0 : 1)) * (0.6 + 0.8 * hard) * (now > body + goes - 0.01 ? 0 : 1); } const v = noise(); let sum = 0; for (const one of bands) { const v3 = v - one.two, v1 = one.a1 * (one.one + one.g * v3), v2 = one.two + one.g * v1; one.one = 2 * v1 - one.one; one.two = 2 * v2 - one.two; sum += one.k * v1 * one.much * 4; } out[i] += sum * level; }
  return out;
}

/** How strong a pitch is to the ear against others as strong (the A curve). */
export const eared = (f: number): number => { const q = f * f; return 1.2589 * 148840000 * q * q / ((q + 424.36) * Math.sqrt((q + 11599.29) * (q + 544496.41)) * (q + 148840000)); };
/** Makes a note about as loud to the ear as a pure tone of its pitch, by its loudest twentieth of a second. */
function evened(out: Float32Array, rate: number, hertz: number): Float32Array {
  const [a, b] = [107.7, 737.9].map(f => Math.exp(-2 * Math.PI * f / rate)), n = Math.min(out.length, Math.ceil(5 * rate)), block = Math.ceil(0.05 * rate); let x1 = 0, y1 = 0, x2 = 0, y2 = 0, sum = 0, most = 0, peak = 0;
  for (let i = 0; i < n; i++) { const x = out[i]; y1 = a * (y1 + x - x1); x1 = x; y2 = b * (y2 + y1 - x2); x2 = y1; sum += y2 * y2; if (x > peak) peak = x; else if (-x > peak) peak = -x; if ((i + 1) % block === 0 || i === n - 1) { most = Math.max(most, sum / block); sum = 0; } }
  const want = 0.6 * eared(hertz) / 1.2589, is = Math.sqrt(most) || 1, much = Math.min(1.5 / (peak || 1), 0.7 * (want / is) ** 0.7 * (0.7 / (peak || 1)) ** 0.3 * 1.2); for (let i = 0; i < out.length; i++) out[i] *= much; return out;
}
/** Which members of a family play at a pitch, and how much of each. */
function playing(name: Exclude<Instrumental, "Strings" | "Bubble">, hertz: number): [name: StruckName | HeldName, share: number][] {
  if (!Object.hasOwn(FAMILIES, name)) return [[name as StruckName | HeldName, 1]]; const members = FAMILIES[name as keyof typeof FAMILIES]; let from = 0; while (from < members.length - 1 && hertz >= members[from][2]) from++;
  const [own, begins, ends] = members[from]; if (from === members.length - 1 || hertz <= begins) return [[own, 1]]; const t = Math.log(hertz / begins) / Math.log(ends / begins); return [[own, Math.cos(t * Math.PI / 2)], [members[from + 1][0], Math.sin(t * Math.PI / 2)]];
}
/** Whether an instrument can hold a note, or only strike it. */
export const holds = (name: Instrumental): boolean => name !== "Bubble" && (name === "Strings" || Object.hasOwn(HELD, playing(name, 440)[0][0]));
/** The one instrument that plays most of a note: of a family the member whose pitch it is, and of strings by whether it is held. */
export const mainly = (name: Instrumental, hertz: number, held: boolean): StruckName | HeldName | "Bubble" => name === "Bubble" ? name : playing(name === "Strings" ? held ? "Bowed strings" : "Plucked string" : name, hertz).reduce((a, b) => b[1] > a[1] ? b : a)[0];
/** A note of an instrument, written out. Strings are bowed where they are to be held, and plucked where not. */
export function playedOn(rate: number, name: Instrumental, hertz: number, manner: Manner): Float32Array {
  if (name === "Bubble") return evened(bubble(rate, hertz, manner), rate, hertz);
  const parts = playing(name === "Strings" ? manner.long ? "Bowed strings" : "Plucked string" : name, hertz).map(([own, share]) => ({ share, note: Object.hasOwn(STRUCK, own) ? struck(rate, STRUCK[own as StruckName], hertz, manner) : held(rate, HELD[own as HeldName], hertz, manner) }));
  if (parts.length === 1) return evened(parts[0].note, rate, hertz); const out = new Float32Array(Math.max(...parts.map(({ note }) => note.length))); for (const { share, note } of parts) { const own = evened(note, rate, hertz); for (let i = 0; i < own.length; i++) out[i] += share * own[i]; } return out;
}
