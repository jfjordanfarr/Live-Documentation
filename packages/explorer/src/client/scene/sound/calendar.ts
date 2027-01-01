/**
 * @file calendar.ts
 * @description The beat of a long history is the calendar itself. The owner, January 1, 2027: "how can the cadence of the calendar
 * benefit us at our different speeds of playback? … Can these human-centric timescales be felt by the playback cadence somehow?"
 * Elsewhere somebody chooses a time signature, or it is found by what comes back; here it is known. What differs from speed to
 * speed is which part of the calendar lasts as long as a beat does to an ear, and all the rest follows:
 *
 * | Speed | A beat | A bar | A phrase |
 * | --- | --- | --- | --- |
 * | Days | six hours | a day, in four | a week, seven bars |
 * | Weeks | a day | a week, in seven: three, two, and the weekend | a month |
 * | Months | a week | a month, in four or five | a quarter |
 * | Years | a month | a quarter, in three | a year: twelve, as in 12/8 |
 *
 * The pulse below the beat is the same at every speed, so it is one song at four speeds. Nobody writes a rhythm: a change is struck where in
 * the week, the month or the year it was made, so work makes the pattern and the calendar what it is heard against.
 */
const HOUR = 3_600_000, DAY = 24 * HOUR;
/** How fast the calendar goes by, by what one hears go by; the quickest first. */
export const PACES = ["years", "months", "weeks", "days"] as const;
/** One of them. */
export type Pace = (typeof PACES)[number];

/** A bar: where it begins and how long it is, in pulses, and how its beats stand together. */
export interface Bar { at: number; long: number; groups: readonly number[]; beat: number }
/** A phrase: its changes, and where it begins and ends, in pulses. */
export interface Stretch { from: number; until: number; at: number; end: number }
/** A history on its calendar: where each change is struck, its bars and its phrases, and how long all of it is, in pulses. */
export interface Laid { slot: number[]; bars: Bar[]; phrases: Stretch[]; long: number }

/** At what hour of the day, in the clock the times are in, a day ends and the next begins: across from the middle of all work, as on the face of a clock with twenty-four hours. Nobody says in which part of the world people work, but they sleep. */
export function nightOf(times: readonly number[]): number { let x = 0, y = 0; for (const t of times) { const turn = 2 * Math.PI * t / DAY; x += Math.cos(turn); y += Math.sin(turn); } return Math.hypot(x, y) < 0.05 * times.length ? 2 : ((Math.atan2(-y, -x) / (2 * Math.PI) + 1) % 1) * 24; }
/** Which month a day lies in, counted on from the year 0, and which day of it that is. */
function monthOf(day: number): [month: number, date: number] { const date = new Date(day * DAY); return [12 * date.getUTCFullYear() + date.getUTCMonth(), date.getUTCDate()]; }
/** Which day of its week a day is, from Monday on. */
const weekdayOf = (day: number): number => ((day + 3) % 7 + 7) % 7;
/** The half of a week's beat on which each of its days falls. */
const HALF = [0, 0, 0, 1, 1, 1, 1];
/** Where of a pair of pulses the second one falls: in the middle, or later, up to where a pair is two parts of three and one. "We never attempted to talk about 'swing' for beats!" (the owner, January 1, 2027) */
const late = (swing: number): number => 0.5 + swing / 6;
/** A place in pulses with the second of every two moved back, and what lies between them in proportion. */
const swung = (place: number, swing: number): number => { const pair = 2 * Math.floor(place / 2 + 1e-6), over = place - pair, second = 2 * late(swing); return pair + (over < 1 ? over * second : second + (over - 1) * (2 - second)); };
/**
 * On which pulses a change may be struck: on every second one, so a month of Years has three places and a week of Months two. The pulses between belong to what
 * goes on from a stroke. Until the evening of January 1, 2027 all of them were open, and as each building has its own rhythm no two bars were alike: a bar had 34 of 100 strokes
 * in common with the most alike of the eight before it, where it is 88 in music for mallets.
 */
const ON = 2;
/** The place so many pulses on from a stroke, on the one grid that all buildings share. A beat of Weeks is three pulses and not two and two, so nothing swings there but the afternoon. */
export const onward = (slot: number, pulses: number, pace: Pace, swing: number): number => pace === "weeks" ? slot + pulses : swung(slot + pulses, swing);
/** How many pulses on from a stroke the next place is on which a change could be struck, at least one. */
export const nextOn = (pulses: number, pace: Pace): number => pace === "weeks" ? Math.ceil(pulses + 1 - 1e-6) : ON * Math.ceil((pulses + 1) / ON - 1e-6);

/**
 * How many silent bars stand for so many in a row in which nothing was done: one for one, and one more for every fourfold. Until January 1, 2027
 * any number of them was one, and in BugNET a year and a half without work was a shorter pause than four months of it.
 */
export const restsFor = (empty: number): number => empty < 1 ? 0 : 1 + Math.round(Math.log2(empty) / 2);

/** Puts every change at its place on the calendar. `times` are in the order in which they are told; a bar in which nothing was done is a bar of silence, and many such in a row are as many as restsFor says. */
export function layOut(times: readonly number[], pace: Pace, swing: number): Laid {
  // A day is called by what most of it is: one that begins at ten in the evening is the next one.
  const ends = nightOf(times), night = ends < 12 ? ends : ends - 24, ofDay = times.map(t => ((t - night * HOUR) % DAY + DAY) % DAY), sorted = Float64Array.from(ofDay).sort(), n = times.length;
  /** How much of what is ever done in a day is done by this hour. */
  const by = (own: number): number => { let low = 0, high = n; while (low < high) { const mid = (low + high) >> 1; if (sorted[mid] < own) low = mid + 1; else high = mid; } return low / n; };
  /** Of a day: which bar and which phrase it lies in, and how that bar goes. */
  const barOf = (day: number): { bar: number; phrase: number; groups: number[]; beat: number; begins: number } => {
    const weekday = weekdayOf(day), monday = day - weekday, [month] = monthOf(pace === "weeks" || pace === "months" ? monday + 3 : day);
    if (pace === "days") return { bar: day, phrase: monday, groups: [2, 2], beat: 4, begins: 0 }; if (pace === "weeks") return { bar: monday, phrase: month, groups: [3, 2, 2], beat: 3, begins: 3 * weekday };
    if (pace === "years") return { bar: Math.floor(month / 3), phrase: Math.floor(month / 12), groups: [3], beat: 6, begins: 6 * (month % 3) };
    // A week belongs to the month in which its Thursday lies, so a month has four of them or five.
    let first = monday; while (monthOf(first - 4)[0] === month) first -= 7; let last = monday; while (monthOf(last + 10)[0] === month) last += 7; return { bar: month, phrase: Math.floor(month / 3), groups: last - first > 21 ? [3, 2] : [2, 2], beat: 4, begins: 4 * (monday - first) / 7 };
  };
  const slot: number[] = [], bars: Bar[] = [], phrases: Stretch[] = [], ways = new Map<number, ReturnType<typeof barOf>>(); let at = 0, here: number | null = null, phrase: number | null = null, latest = -Infinity;
  times.forEach((t, i) => {
    latest = Math.max(latest, t); const own = latest === t ? ofDay[i] : ((latest - night * HOUR) % DAY + DAY) % DAY, day = Math.round((latest - night * HOUR - own) / DAY), way = ways.get(day) ?? ways.set(day, barOf(day)).get(day)!, long = way.beat * way.groups.reduce((a, b) => a + b, 0);
    if (way.bar !== here) {
      const before = bars.at(-1); if (before) at = before.at + before.long; const gap = here === null ? 0 : way.bar - here; if (before) for (let rest = restsFor(gap / (pace === "weeks" ? 7 : 1) - 1); rest > 0; rest--) { bars.push({ ...before, at }); at += before.long; }
      if (way.phrase !== phrase) { if (phrases.length) phrases.at(-1)!.end = at; phrases.push({ from: i, until: i, at, end: at }); phrase = way.phrase; } bars.push({ at, long, groups: way.groups, beat: way.beat }); here = way.bar;
    }
    const inDay = by(own), pulse = pace === "days" ? ON * Math.min(7, Math.floor(8 * inDay)) : pace === "weeks" ? way.begins + (inDay < 0.5 ? 0 : 3 * late(swing)) : pace === "months" ? way.begins + ON * HALF[weekdayOf(day)] : way.begins + ON * Math.min(2, Math.floor((monthOf(day)[1] - 1) / 10.4));
    slot.push(at + Math.min(long - 0.1, pulse)); phrases.at(-1)!.until = i + 1;
  });
  const last = bars.at(-1), long = last ? last.at + last.long : 0; if (phrases.length) phrases.at(-1)!.end = long; return { slot, bars, phrases, long };
}
/** How strongly a place in a bar is felt, from 0 to 1: its beginning most, then where its beats stand together anew, then each beat (Longuet-Higgins and Lee, 1984). */
export function felt({ at, groups, beat }: Bar, slot: number): number { let from = at; for (const [i, group] of groups.entries()) { if (Math.abs(slot - from) < 0.05) return i ? 0.7 : 1; from += group * beat; } return Math.abs((slot - at) / beat - Math.round((slot - at) / beat)) < 0.02 ? 0.4 : 0.1; }
/** The beats that stand together around a place in a bar: which they are, and where they end. */
export function groupAt({ at, groups, beat }: Bar, slot: number): { group: number; end: number } { let end = at; for (let i = 0; i < groups.length; i++) { end += groups[i] * beat; if (slot < end - 0.01) return { group: i, end }; } return { group: groups.length - 1, end }; }
