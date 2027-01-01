/**
 * What the one scene draws, as plain data: the board with its buildings, what stands in each and where, what they stand on,
 * what goes from one to another, and, where a history is known, every day of it. Made by place.ts from a scan and a board.
 */
import type { Window } from "./light";
import type { Moment } from "./sound/cadence";
import type { Touched, Tuned } from "./sound/tune";

/** One thing in a folder: where it stands there, how large it is with its cloud, and the folder it is or the file's place in the list of files. */
export type SlimUnit = [x: number, y: number, z: number, radius: number, what: SlimFolder | number];
/** A folder as a body: its path and name, how many folders deep it holds, its radius, how many files, and what stands in it. */
export interface SlimFolder { p: string; n: string; h: number; r: number; c: number; u: SlimUnit[] }
/** A file: its path, kind, how many names it offers and the first of them, what it uses by place in this list, its own first words, which group of files it belongs to by use, how far its cloud stands out, and where it stands with no folders. */
export type SlimFile = [path: string, kind: string, count: number, names: string[], uses: number[], words: string, cloud: number, halo: number, loose: [number, number, number]];
/** What a reader could not make whole in a system: files that are named and are not there, files read in part or not at all, calls that nothing on the board answers, and files of a kind no reader knows. Paths and names, the first of many. */
export interface Marks { missing: Mark; unread: Mark; unmatched: Mark; unknown: Mark }
/** How many there are of one kind, and the first of them, each with the file that says so. */
export interface Mark { count: number; first: { what: string; file?: string }[] }
/** A system on one day: where each of its files that is there stands, in the order of their places in the list of paths, three numbers to a file; the same with no folders; and how large its building is, against the largest it ever is. */
export interface SlimDay { at: string; free?: string; room: number }
/**
 * What a system stands on, on one day after another. `roots` is every package that ever was there: its name by its place in
 * `packages`, and in thousandths of half the floor how far from whoever brings it it hangs and, for one the system has asked for
 * itself, where it comes through the floor then and where it ends below. `deep` is how many steps down the deepest ever was.
 */
export interface SlimGround { roots: number[][]; deep: number; days: SlimGroundDay[] }
/**
 * What is another on a day than on the day before: the packages that are gone; those that are there and were not, or hang on
 * another, or are another version (its place in `versions`, -1 where nothing says which); and which files use one from then on,
 * by their places in `files`, and which, told as `~place`, no longer do. A package hangs on another by its place in `roots`,
 * or on the system itself (-1), or is a building of its own here (-2); and those two say how many it brings, -1 where nothing does.
 */
export interface SlimGroundDay { day: number; gone?: number[]; there: number[][]; by: number[][] }
/** A way out of the map that the board's author wrote down, such as to a repository or a document. */
export interface SlimLink { label: string; url: string }
/** A building on the board. */
export interface SlimSystem {
  name: string; kind?: string; about?: string; /** What its author links to: its repository, its documents. */ links?: SlimLink[]; /** It is there and was not read. */ sealed: boolean; /** It is not built yet. */ proposed?: boolean; form: string;
  /** Its middle across and along, how wide, deep and high it is, and how far it floats. */
  box: number[]; nest: SlimFolder | null; windows: Window[]; ground?: SlimGround; marks?: Marks;
  /** One for each day of the history, and the measure its places are written in. */
  days?: SlimDay[]; fine?: number;
}
/** A day of a history: what came, what left, what changed, and what each of those uses from then on, all by place in the list of paths. */
export interface SlimWhen { name: string; /** When it ended. */ at: number; came: number[]; left: number[]; changed: number[]; /** How many of those only went along with a folder that was moved whole. */ moved?: number; uses: number[][]; /** How much each file moved on that day, in tenths, one after another: its place and how much (the engine's `stir.ts`). */ stirs?: number[]; /** How large files are from this day on, in hundredths of what they are in the end, one after another: its place and how large. Only those that are another than before. */ sizes?: number[] }
/** What a file was called until a day, from the day before that or an earlier such day on: its place in the list of paths, the day by its place in `days`, and the path. */
export type Called = [file: number, before: number, path: string];
/** A wire of the board. */
export interface SlimRoad { from: string; to: string; kind: string; over?: string; door?: { name: string; kind: string }; basis?: string; /** Which file of the one reaches which of the other. */ lines?: [number, number][]; proposed?: boolean }
/** A region of the board and the ground it covers. */
export interface SlimRegion { name: string; about?: string; links?: SlimLink[]; tint: string; depth: number; rect: { x: number; y: number; w: number; d: number } }
/** One step of a story the board tells: at a file, a folder, a building, a region or along a wire, or with none the whole board; on a day of the history, or as it is now. */
export interface Stop { file?: string; folder?: string; system?: string; region?: string; wire?: [string, string]; /** When it was, as a day the history knows. */ day?: number; title?: string; words?: string }
/** Everything the scene draws. */
export interface SceneData {
  title: string;
  regions: SlimRegion[]; systems: SlimSystem[]; roads: SlimRoad[]; files: SlimFile[];
  /** How much two files use one another, by their places in `files`: in how many names, both ways together. */
  ties?: [number, number, number][];
  trips: { name: string; stops: Stop[] }[];
  /** Changes one after another, to be heard; by their files' places in `paths`, or in `files` where there is none. */
  moments?: Moment[];
  /** What changed before the first of them, since a file has the note it found when it came. */
  past?: Touched[];
  /** From when to when the piece went at which somebody tuned, where that was another one. */
  tuned?: Tuned;
  /** The pitches that were found already, so that nobody waits for them. */
  pitches?: [number, number][];
  /** What a change touched, and what it is called. */
  changed?: { name: string; files: string[] };
  /** The names of all packages, and every version of them that was ever asked for. */
  packages?: string[]; versions?: string[];
  /** Every file there ever was, by where it stands in the end; every day; and what was called otherwise until its folder was moved. */
  paths?: string[]; days?: SlimWhen[]; was?: Called[];
}
