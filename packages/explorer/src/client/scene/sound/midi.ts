/**
 * @file midi.ts
 * @description The same song as notes and not as sound, for whoever wants to go on with it: a Standard MIDI File, which every music
 * program opens. Each instrument is a track with the program of General MIDI that is nearest to it, and the calendar is there as it is
 * heard: its bars are bars, with the metre they have, and where a phrase comes to rest the tempo gives way with it.
 *
 * A building is no track here: one that plays six instruments would be six of them, T3 Code's twelve more than fifty, and the format has room for
 * sixteen voices. So left and right, which belong to the buildings, are in the recording and not in this.
 */
import type { Note } from "./cadence";
import type { Pace } from "./calendar";
import type { Piece } from "./estate";
import { isInstrument, mainly, type HeldName, type StruckName } from "./instruments";
import { heightOf, type Playing, type Voiced } from "./mixer";

/** How many beats a bar has: three months, seven days, four times six hours; and of weeks in a month four or five. */
const BEATS: Readonly<Record<Pace, number>> = { years: 3, months: 4, weeks: 7, days: 4 };
/** How finely a beat is cut. */
const TICKS = 480;
/** What plays, and the program of General MIDI nearest to it, counted from nothing. */
const PROGRAMS: Readonly<Record<StruckName | HeldName | "Bubble", number>> = { Marimba: 12, Xylophone: 13, Glockenspiel: 9, Vibraphone: 11, "Tubular bell": 14, Chimes: 112, Kalimba: 108, "Wood block": 115, "Plucked string": 45, Trombone: 57, Horn: 60, "Pan flute": 75, Basses: 43, Cellos: 48, Violins: 48, "Warm pad": 89, "Airy pad": 88, Bubble: 115 };
/** The same for sounds that are no instrument there is. */
const PLAIN: Readonly<Record<string, number>> = { Pure: 79, Pluck: 24, Own: 80 };
/** How long a note is written that is only struck, in seconds. */
const STRUCK = 0.3;
/** The channel that by custom is the drums, where a pitch is no pitch. */
const DRUMS = 9;

const seven = (value: number): number[] => { const bytes = [value & 127]; for (let rest = value >> 7; rest; rest >>= 7) bytes.unshift(rest & 127 | 128); return bytes; };
const big = (value: number, bytes: number): number[] => Array.from({ length: bytes }, (_, i) => value >>> 8 * (bytes - 1 - i) & 255), text = (type: number, words: string): number[] => { const bytes = [...new TextEncoder().encode(words)]; return [255, type, ...seven(bytes.length), ...bytes]; };
const hold = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
interface Event { tick: number; /** What ends comes before what begins at the same moment. */ order: number; bytes: number[] }
/** A track of events, in their order and told by how long after one another they come. */
function track(events: Event[]): number[] { let tick = 0; const bytes: number[] = []; for (const one of events.sort((a, b) => a.tick - b.tick || a.order - b.order)) { bytes.push(...seven(one.tick - tick)); for (const byte of one.bytes) bytes.push(byte); tick = one.tick; } bytes.push(0, 255, 47, 0); return [77, 84, 114, 107, ...big(bytes.length, 4), ...bytes]; }

/** Writes a piece at one of its speeds as a MIDI file. Voices that are silent are left out. */
export function midiOf({ score: { notes, bars = [], length } }: Piece, { voices, reach, echo }: Playing, pace: Pace | undefined, title: string, marks: readonly { at: number; name: string }[] = []): Uint8Array<ArrayBuffer> {
  // Where there is no calendar a bar is two seconds.
  const at = pace && bars.length ? [...bars] : Array.from({ length: Math.ceil(length / 2) }, (_, i) => 2 * i), short = Math.min(...at.length > 1 ? [] : [2], ...at.slice(1).map((from, i) => from - at[i])), ends = (i: number): number => at[i + 1] ?? at[i] + short;
  // All pulses last as long but for those at the end of a phrase, which linger: so the shortest bars say how long one is, and no bar is taken for longer than it is.
  const beatsIn = (i: number): number => { const few = pace ? BEATS[pace] : 4; return pace === "months" ? hold(Math.floor((ends(i) - at[i]) / (short / few) + 0.05), few, 5) : few; }, beats = at.map((_, i) => beatsIn(i)), begins = [0]; for (const many of beats) begins.push(begins.at(-1)! + many * TICKS);
  const tickOf = (seconds: number): number => { let low = 0, high = at.length - 1; while (low < high) { const mid = (low + high + 1) >> 1; if (at[mid] <= seconds + 1e-6) low = mid; else high = mid - 1; } return Math.max(0, Math.round(begins[low] + (seconds - at[low]) / (ends(low) - at[low]) * beats[low] * TICKS)); };
  const lead: Event[] = [{ tick: 0, order: 0, bytes: text(3, title) }]; let metre = 0, pace_ = 0; at.forEach((from, i) => { if (beats[i] !== metre) { metre = beats[i]; lead.push({ tick: begins[i], order: 1, bytes: [255, 88, 4, metre, 2, 24, 8] }); } const beat = Math.round((ends(i) - from) * 1e6 / metre); if (Math.abs(beat - pace_) > 50) { pace_ = beat; lead.push({ tick: begins[i], order: 2, bytes: [255, 81, 3, ...big(beat, 3)] }); } }); for (const { at: when, name } of marks) lead.push({ tick: tickOf(when), order: 3, bytes: text(6, name) });
  const tracks = new Map<string, { program: number; events: Event[]; loud: number }>(), plays = (voice: Voiced, hertz: number, held: boolean): [name: string, program: number] => { if (!isInstrument(voice.sound)) return [voice.sound, PLAIN[voice.sound] ?? 0]; const own = mainly(voice.sound, hertz, held); return [own, PROGRAMS[own]]; };
  // Every note is as far off the piano's as every other, since all of them stand on the same lowest one.
  const heights = notes.map(({ hertz }) => 69 + 12 * Math.log2(hertz / 440)), off = heights.map(height => height - Math.round(height)).sort((a, b) => a - b)[heights.length >> 1] ?? 0;
  const put = (note: Note, when: number, much: number): void => { const voice = voices[note.voice]; if (voice.loud < 0.02) return; const hertz = heightOf(voice, { hertz: note.hertz, reach }), [name, program] = plays(voice, hertz, (note.long ?? 0) > 0), key = hold(Math.round(69 + 12 * Math.log2(hertz / 440) - off), 0, 127), one = tracks.get(name) ?? tracks.set(name, { program, events: [], loud: 0 }).get(name)!, from = tickOf(when), loud = hold(Math.round(127 * Math.sqrt(hold(much * voice.loud, 0, 1))), 1, 127), until = Math.max(from + 1, tickOf(when + (note.long ?? STRUCK))); one.events.push({ tick: from, order: 5, bytes: [144, key, loud] }, { tick: until, order: 4, bytes: [128, key, 0] }); one.loud += much; };
  for (const note of notes) { if (note.silent) continue; put(note, note.at, note.loud); if (note.again && echo > 0.02) put(note, note.at + note.again, note.loud * echo); }
  const bent = hold(Math.round(8192 + off * 4096), 0, 16383), own = [...tracks].sort((a, b) => b[1].events.length - a[1].events.length).map(([name, { program, events }], i) => { const channel = [...Array(16).keys()].filter(c => c !== DRUMS)[i % 15]; for (const one of events) one.bytes[0] |= channel; return track([{ tick: 0, order: 0, bytes: text(3, name) }, { tick: 0, order: 1, bytes: [192 | channel, program] }, ...(Math.abs(off) > 0.03 ? [{ tick: 0, order: 2, bytes: [224 | channel, bent & 127, bent >> 7] }] : []), ...events]); });
  return Uint8Array.from([77, 84, 104, 100, 0, 0, 0, 6, 0, 1, ...big(own.length + 1, 2), ...big(TICKS, 2), ...track(lead), ...own.flat()]);
}
