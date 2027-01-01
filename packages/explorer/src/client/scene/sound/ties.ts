/**
 * @file ties.ts
 * @description How a new connection is heard, and when it is only drawn. From building to building it is a bow, soft and long, on a double bass or
 * a cello, since against a file such a way is enormous ("they would produce a bass-range sound", the owner, January 1, 2027): it goes out of
 * the one and comes into the other, one at a time over the whole board and with a rest after it, those first that join two buildings for the
 * first time, and never together with the breath of a package, which lies as low. Inside a building it makes no sound, as the owner asked that evening, until somebody gives it
 * a voice at the desk: a bubble, a pluck or whatever there is, for each of them or only in the bars in which most moved, one in ten. It is drawn in either case.
 * Until then every one was heard, 510 a minute in T3 Code, and covered the files ("The user is reasonably overwhelmed").
 *
 * A bow has the note of the file that is used from now on, in the octave that suits how far the connection reaches: the farther, the longer the
 * string and the lower. So it goes with the file that is struck. Where a phrase ends it leans by a step at most to a
 * note that the phrase ends on, as the files do (form.ts), or the last thing one hears would be the one that does not rest, and it
 * leans to the chord of its bar as well. And it is as loud as its time.
 */
import { inItsTime, oneAtATime, stretchAt, type Note } from "./cadence";
import type { Piece } from "./estate";
import type { Heard, Settings } from "./piece";

/** A connection that is there from a day on: in which stretch of the calendar, which file uses which and in which buildings they stand, how far apart they are, from 0 to 1 against the room or the board, and whether it is the first between its two buildings. */
export interface Link { slice: number; from: number; to: number; houses: readonly [from: number, to: number]; far: number; first: boolean }

/** How a connection inside a building is pitched: by chance, or the lower the longer it is, or as the file it reaches, a few octaves up; and whether each is heard, or only those in the bars in which most moved. */
export interface Wires { pitch: "chance" | "far" | "note"; when: "all" | "great" }
/** Between which two pitches those lie, in vibrations a second, by chance or by length, and as the file's own note; and the same for ways between buildings: from the D string of a cello down to the lowest of a double bass. */
const SMALL = [2600, 480] as const, TUNED = [1175, 220] as const, LARGE = [147, 41] as const;
/** A number from 0 to 1 that is always the same for a connection, and says nothing about it. */
const chanceOf = ({ from, to }: Link): number => { let h = Math.imul(from + 1, 0x9e3779b1) ^ Math.imul(to + 1, 0x85ebca6b); h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); return ((h ^ h >>> 13) >>> 0) / 2 ** 32; };
/** How far a string leans where a phrase ends, in octaves, and how near in time to that it must be, in seconds. */
const LEANS = 2.1 / 12, NEAR = 0.4;
/** How long the silence after a bow is at least, in seconds; and how much the map must have moved in a bar for its plucks to be heard, from 0 to 1: that is one bar in ten; and how many ways between buildings are drawn at once beside the one that is played. */
const RESTS = 3, GREAT = 0.99, DRAWN = 2;
/** The octave of a note that lies nearest to where its string would be. */
export function strungAt(hertz: number, far: number, [high, low]: readonly [number, number]): number { const wish = high * (low / high) ** Math.max(0, Math.min(1, far)); return hertz * 2 ** Math.round(Math.log2(wish / hertz)); }

/**
 * Adds the connections to a piece. Each comes just after the file that reaches out is struck, since that is when it was made; a
 * file that reaches for many at once is one string, that of the farthest.
 */
export function withTies(piece: Piece, links: readonly Link[], hertzOf: (file: number) => number | undefined, files: ReadonlyMap<number, Heard>, { voices, wires }: Pick<Settings, "voices" | "wires">): Piece {
  if (!links.length) return piece; const mute = voices.wires.loud < 0.02, { score, slices } = piece, told = new Map<number, Note[]>(), added: Note[] = [];
  for (const note of score.notes) for (const file of note.files) (told.get(file) ?? told.set(file, []).get(file)!).push(note);
  const strikeOf = (file: number, slice: number): Note | undefined => { const from = slices[slice] ?? Infinity, until = slices[slice + 1] ?? Infinity; return told.get(file)?.filter(({ at }) => at >= from - 0.05 && at < until).at(-1); };
  const ends = score.notes.filter(note => note.ends), nearest = (hertz: number, tones: readonly number[], reach: number): number | undefined => { let least = reach, to: number | undefined; for (const tone of tones) { const up = Math.log2(tone / hertz), off = up - Math.round(up); if (Math.abs(off) < least) { least = Math.abs(off); to = hertz * 2 ** off; } } return to; };
  const atEnd = (hertz: number, at: number): number | undefined => nearest(hertz, ends.flatMap(note => Math.abs(note.at - at) > NEAR ? [] : [note.hertz]), LEANS), { chords } = score, inChord = (hertz: number, at: number): number | undefined => chords && nearest(hertz, chords.tones[stretchAt(chords.at, at)], chords.reach + 0.001);
  // Inside a building: one string for each stroke that reaches out, that of the farthest it reaches for.
  const inside = new Map<Note, { link: Link; count: number }>(), across = new Map<string, { link: Link; count: number; at: number }>();
  for (const link of links) {
    const strike = strikeOf(link.from, link.slice); if (!strike) continue;
    if (link.houses[0] !== link.houses[1] && voices.ties.loud < 0.02) continue; if (link.houses[0] === link.houses[1]) { const had = inside.get(strike); inside.set(strike, { link: had && had.link.far >= link.far ? had.link : link, count: (had?.count ?? 0) + 1 }); } else { const key = `${link.slice} ${link.houses.join()}`, had = across.get(key); across.set(key, { link: had && !link.first ? had.link : link, count: (had?.count ?? 0) + 1, at: had && !link.first ? had.at : strike.at }); }
  }
  const great = (at: number): boolean => score.bars !== undefined && (score.moved?.[stretchAt(score.bars, at)] ?? 0) >= GREAT; // Where many come at once each is softer, so that a large project has no more of them in the ear than a small one.
  const begins = [...inside.keys()].map(({ at }) => at).sort((a, b) => a - b), before = (at: number): number => { let low = 0, high = begins.length; while (low < high) { const mid = (low + high) >> 1; if (begins[mid] < at) low = mid + 1; else high = mid; } return low; }, crowd = (at: number): number => 1 / Math.sqrt(Math.max(1, (before(at + 1) - before(at - 1)) / 3));
  for (const [strike, { link, count }] of inside) {
    const note = hertzOf(link.to); if (!note) continue; const own = wires.pitch === "note" ? strungAt(note, link.far, TUNED) : SMALL[0] * (SMALL[1] / SMALL[0]) ** (wires.pitch === "far" ? Math.min(1, link.far) : chanceOf(link)), silent = mute || wires.when === "great" && !great(strike.at);
    added.push({ at: strike.at + 0.07, hertz: wires.pitch === "note" ? atEnd(own, strike.at) ?? own : own, voice: "wires", loud: crowd(strike.at) * inItsTime(Math.min(0.7, 0.16 + 0.22 * link.far + 0.07 * Math.log2(count)), score, strike.at), side: strike.side, how: "came", files: [], house: link.houses[0], link: [link.from, link.to], ...(silent ? { silent: true as const } : {}) });
  }
  // Between buildings the first of all come first, then those that stand for the most; the others are drawn and not played.
  const ways = [...across.values()].sort((a, b) => Number(b.link.first) - Number(a.link.first) || b.count - a.count || a.at - b.at).map(one => ({ ...one, at: one.at + 0.05, long: 1.4 * (1.8 + 2 * one.link.far) })), breaths = score.notes.filter(({ voice }) => voice === "roots"), /* Two that are as low as one another would be one blur. */ free = ways.filter(way => !breaths.some(({ at, long = 0 }) => at < way.at + way.long && at + long > way.at)), played = new Set(oneAtATime(free, RESTS)), drawn: { at: number; long: number }[] = [];
  for (const way of ways) {
    const { link, count, at } = way, long = way.long / 1.4, hertz = hertzOf(link.to); if (!hertz) continue; if (!played.has(way)) { if (drawn.filter(one => one.at < at + way.long && one.at + one.long > at).length >= DRAWN) continue; drawn.push(way); added.push({ at, hertz, voice: "ties", loud: 0, side: [0, 0], how: "came", files: [], house: link.houses[0], long, link: [link.from, link.to], silent: true }); continue; }
    const strength = inItsTime(Math.min(1, (link.first ? 0.62 : 0.4) + 0.06 * Math.log2(count)), score, at), string = strungAt(hertz, link.far, LARGE), pitch = atEnd(string, at) ?? inChord(string, at) ?? string, one = { hertz: pitch, voice: "ties", loud: strength, how: "came", files: [], long, hard: 0.2, link: [link.from, link.to] } as const;
    added.push({ ...one, files: [], at, side: files.get(link.from)?.side ?? [0, 0], house: link.houses[0], way: "out" }, { ...one, files: [], at: at + 0.4 * long, side: files.get(link.to)?.side ?? [0, 0], house: link.houses[1], way: "in" });
  }
  score.notes = [...score.notes, ...added].sort((a, b) => a.at - b.at); score.length = added.reduce((most, { at, long = 0 }) => Math.max(most, at + long + 0.3), score.length); return piece;
}
