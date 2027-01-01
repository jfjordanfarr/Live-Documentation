/**
 * @file ties.ts
 * @description How a new connection is heard: as a string that is as long as the connection. Between two files that lie side by
 * side it is a tiny pluck; the farther they are apart the longer the string, and the lower; and one from building to building
 * is bowed, and heard in both: it goes out of the one and comes into the other. Its note is that of the file that is used from now on, in
 * the octave that suits its length, so it always goes with the file that is struck. Where a phrase ends it leans by a step at most to a
 * note that the phrase ends on, as the files do (form.ts), or the last thing one hears would be the one that does not rest. A bow, which is
 * held, leans to the chord of its bar as well. And it is as loud as its time: somewhere a bow is drawn nine tenths of the time in a large
 * system, and one that is as loud in a quiet week as in a great one tells of nothing.
 */
import { inItsTime, stretchAt, type Note } from "./cadence";
import type { Piece } from "./estate";
import type { Heard } from "./piece";

/** A connection that is there from a day on: in which stretch of the calendar, which file uses which and in which buildings they stand, how far apart they are, from 0 to 1 against the room or the board, and whether it is the first between its two buildings. */
export interface Link { slice: number; from: number; to: number; houses: readonly [from: number, to: number]; far: number; first: boolean }

/** The highest and the lowest string between files, and between buildings, in vibrations a second. */
const SMALL = [1175, 220] as const, LARGE = [392, 82] as const;
/** How far a string leans where a phrase ends, in octaves, and how near in time to that it must be, in seconds. */
const LEANS = 2.1 / 12, NEAR = 0.4;
/** How many bows are drawn at once at most, and how long after one the next begins at the soonest. */
const BOWS = 3, APART = 0.22;
/** The octave of a note that lies nearest to where its string would be. */
export function strungAt(hertz: number, far: number, [high, low]: readonly [number, number]): number { const wish = high * (low / high) ** Math.max(0, Math.min(1, far)); return hertz * 2 ** Math.round(Math.log2(wish / hertz)); }

/**
 * Adds the connections to a piece. Each is heard just after the file that reaches out is struck, since that is when it was made; a
 * file that reaches for many at once is one string, that of the farthest. A bow is drawn until either of its two files is struck again,
 * and no longer than its length allows: so it is cut short where work goes on, and stands where it is left in peace.
 */
export function withTies(piece: Piece, links: readonly Link[], hertzOf: (file: number) => number | undefined, files: ReadonlyMap<number, Heard>, loud: number): Piece {
  if (loud < 0.02 || !links.length) return piece; const { score, slices } = piece, when = new Map<number, number[]>(), told = new Map<number, Note[]>(), added: Note[] = [];
  for (const note of score.notes) for (const file of note.files) { (when.get(file) ?? when.set(file, []).get(file)!).push(note.at); (told.get(file) ?? told.set(file, []).get(file)!).push(note); }
  const strikeOf = (file: number, slice: number): Note | undefined => { const from = slices[slice] ?? Infinity, until = slices[slice + 1] ?? Infinity; return told.get(file)?.filter(({ at }) => at >= from - 0.05 && at < until).at(-1); }, nextOf = (file: number, after: number): number => when.get(file)?.find(at => at > after + 0.12) ?? Infinity;
  const ends = score.notes.filter(note => note.ends), nearest = (hertz: number, tones: readonly number[], reach: number): number | undefined => { let least = reach, to: number | undefined; for (const tone of tones) { const up = Math.log2(tone / hertz), off = up - Math.round(up); if (Math.abs(off) < least) { least = Math.abs(off); to = hertz * 2 ** off; } } return to; };
  const atEnd = (hertz: number, at: number): number | undefined => nearest(hertz, ends.flatMap(note => Math.abs(note.at - at) > NEAR ? [] : [note.hertz]), LEANS), { chords } = score, inChord = (hertz: number, at: number): number | undefined => chords && nearest(hertz, chords.tones[stretchAt(chords.at, at)], chords.reach + 0.001);
  // Inside a building: one string for each stroke that reaches out, that of the farthest it reaches for.
  const inside = new Map<Note, { link: Link; count: number }>(), across = new Map<string, { link: Link; count: number; at: number }>();
  for (const link of links) {
    const strike = strikeOf(link.from, link.slice); if (!strike) continue;
    if (link.houses[0] === link.houses[1]) { const had = inside.get(strike); inside.set(strike, { link: had && had.link.far >= link.far ? had.link : link, count: (had?.count ?? 0) + 1 }); } else { const key = `${link.slice} ${link.houses.join()}`, had = across.get(key); across.set(key, { link: had && !link.first ? had.link : link, count: (had?.count ?? 0) + 1, at: had && !link.first ? had.at : strike.at }); }
  }
  for (const [strike, { link, count }] of inside) { const hertz = hertzOf(link.to); if (!hertz) continue; const own = strungAt(hertz, link.far, SMALL); added.push({ at: strike.at + 0.07, hertz: atEnd(own, strike.at) ?? own, voice: "ties", loud: inItsTime(Math.min(0.7, 0.16 + 0.22 * link.far + 0.07 * Math.log2(count)), score, strike.at), side: strike.side, how: "came", files: [], house: link.houses[0], link: [link.from, link.to] }); }
  // Between buildings the first of all come first, then those that stand for the most; where all bows are in hand the rest are not told.
  const drawn: { at: number; until: number }[] = []; for (const { link, count, at: struck } of [...across.values()].sort((a, b) => Number(b.link.first) - Number(a.link.first) || b.count - a.count)) {
    const hertz = hertzOf(link.to), at = struck + 0.05; if (!hertz) continue; const own = 0.9 + 2.6 * link.far, long = Math.max(0.4, Math.min(own, nextOf(link.from, at) - at, nextOf(link.to, at) - at)); if (drawn.filter(one => one.at < at + long && one.until > at).length >= BOWS || drawn.some(one => Math.abs(one.at - at) < APART)) continue; drawn.push({ at, until: at + 1.4 * long });
    const strength = inItsTime(Math.min(1, (link.first ? 0.62 : 0.4) + 0.06 * Math.log2(count)), score, at), string = strungAt(hertz, link.far, LARGE), pitch = atEnd(string, at) ?? inChord(string, at) ?? string, one = { hertz: pitch, voice: "ties", loud: strength, how: "came", files: [], long, link: [link.from, link.to] } as const;
    added.push({ ...one, files: [], at, side: files.get(link.from)?.side ?? [0, 0], house: link.houses[0], way: "out" }, { ...one, files: [], at: at + 0.4 * long, side: files.get(link.to)?.side ?? [0, 0], house: link.houses[1], way: "in" });
  }
  score.notes = [...score.notes, ...added].sort((a, b) => a.at - b.at); score.length = Math.max(score.length, ...added.map(({ at, long = 0 }) => at + long + 0.3)); return piece;
}
