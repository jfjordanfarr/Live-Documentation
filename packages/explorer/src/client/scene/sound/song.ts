/**
 * @file song.ts
 * @description A history as one song, from its first note until the last has died away, to keep and to pass on. While it plays on the page one
 * hears each building from where one stands, through its walls. That is a place in a room, and a recording has none: in front of
 * the board of a large estate three notes of five are covered by others or lost behind walls, wherever one puts the ear, and also where it
 * goes along with the work; heard like this it is one of four (measured on T3 Code, January 1, 2027). So it is mixed as a record is: every building is heard from close by, as if each
 * had its own microphone. From left to right they stand as they do on the board when the page opens, each file where it
 * stands in its building, and how loud a building is, is how much was done in it. Nobody has to choose a place, and the same history is always the same song.
 */
import type { SceneData } from "../payload";
import type { Piece } from "./estate";
import type { Voicing } from "./instrument";
import { packed, REACH, type Packed } from "./mixer";
import type { Tags } from "./mp3";
import type { Matter, Speed, Written } from "./written";

/** Where a building is heard: from -1 on the left to 1 on the right, and how far its own files reach to either side of that. */
export interface Seat { at: number; wide: number }
/** One looks at the board from its south-east corner when the page opens: what is right then, toward the east and the south. */
export const RIGHT = [Math.SQRT1_2, -Math.SQRT1_2] as const;
/** How far out the outermost building stands, and how wide one is that stands alone. */
const OUT = 0.75, ALONE = 0.8;
/** Gives every building its place, by where its middle is on the board; those without files have none. The more there are, the narrower is each. */
export function seatsOf(buildings: readonly ({ east: number; south: number } | null)[]): (Seat | null)[] {
  const along = buildings.map(one => one && one.east * RIGHT[0] + one.south * RIGHT[1]), own = along.filter(v => v !== null), low = Math.min(...own), far = Math.max(...own) - low, wide = ALONE / Math.sqrt(Math.max(1, own.length)); return along.map(v => v === null ? null : { at: far < 1 ? 0 : OUT * (2 * (v - low) / far - 1), wide });
}
/** A song that is to be recorded: the piece, who stands where, how it is to sound, what a player shows of it, and what the file is called. */
export interface Song { piece: Piece; houseBy: Int16Array; how: Voicing; seats: readonly (Seat | null)[]; tags: Tags; speed: Speed; name: string }
/** What one hears go by, at each speed. */
const GOES: Readonly<Record<Speed, string>> = { years: "a month is a beat, and a year twelve of them", months: "a week is a beat, and a month four or five of them", weeks: "a day is a beat, and a week seven of them", days: "a day is a bar, and a week seven of them", each: "every change comes by itself" };
/** What it takes to record one: the piece as plain numbers, which go to a worker at once however many there are, and how long it is. */
export interface Take { piece: Packed; length: number; how: Voicing; seats: Song["seats"]; tags: Tags }
/** Readies a song for recording. */
export const takeOf = ({ piece: { score }, houseBy, how, seats, tags }: Song): Take => ({ piece: packed(score, file => houseBy[file]), length: score.length, how, seats, tags });
/** Makes a song of a history: as it was written for one of its speeds, in the voices somebody chose, and without those that are hidden. */
export function songOf(data: SceneData, { moments, houseBy }: Pick<Matter, "moments" | "houseBy">, { piece, speed, chapters: parts }: Pick<Written, "piece" | "speed" | "chapters">, how: Voicing): Song {
  const month = (k: number): string => new Date(moments[k].at).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }), span = (first: number, last: number): string => month(first) === month(last) ? month(first) : `${month(first)} to ${month(last)}`, whole = span(0, moments.length - 1), day = (k: number): string => new Date(moments[k].at).toISOString().slice(0, 7);
  const chapters = parts.map(({ at, first, last, houses }) => ({ at, name: `${span(first, last)}: ${houses.flatMap(house => data.systems[house] ? [data.systems[house].name] : []).join(", ")}` }));
  // Whoever gets it has other speakers, and how loud it is, is for them to turn.
  return { piece, houseBy, how: { ...how, reach: REACH, volume: 1 }, speed, seats: seatsOf(data.systems.map(({ nest, box: [east, south] }) => nest ? { east, south } : null)), tags: { title: `${data.title}, ${whole}`, of: data.title, about: `Every note is a file that was changed; ${GOES[speed]}.`, length: piece.score.length, chapters }, name: `${data.title} ${day(0)} to ${day(moments.length - 1)} ${speed}`.replace(/[<>:"/\\|?*\p{Cc}]+/gu, " ").replace(/\s+/gu, " ").trim() };
}
