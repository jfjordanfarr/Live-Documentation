/**
 * Link format 4: what a shared address or a view code carries, and the one reader and writer of its packed text.
 *
 * A link says what is held and asked (`ask`), where it opens (`start`) and, when the sender chose to send it, how
 * they were looking (`look`). Every string in it is a name to look up: an address, a reference, or one of a closed
 * list of words. One shape serves the packed text, `link --json` and `inspect --view --json`.
 *
 * The reader is strict and refuses a link whole, in one line of our own words that repeats nothing of the link. The
 * one thing it drops and names instead is a layout setting this version does not have, since settings are retired
 * between versions on purpose and a retired one must not end every link that carried it.
 *
 * @module link-format
 */

import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from "lz-string";

import { BOARD_KINDS, formatAddress, formatReference, parseAddress, parseReference, type Address } from "@live-documentation/engine/live-docs/address";

import { LAYOUT_RANGES, readLayoutSettings, type LayoutSettings } from "../layout-presets";
import {
  CHAMBER_STYLE_CHOICES,
  DIRECTION_MARKS,
  FLOW_POLARITIES,
  GROUP_WRAPPERS,
  SCAN_GROWTHS,
  SCAN_PACES,
  STEPS,
  TWINS,
  WAY_DOWNS
} from "../types";
import { MAX_VIEW_STATE_CHARACTERS, unpacksWithin } from "./lz-bound";

// ─── The shape ─────────────────────────────────────────────────────

/** The format this version writes, and the only one it reads. */
export const LINK_FORMAT = 4;

/** The most names (addresses, and each end of a reference) a link may hold. 500 held files with their folders are about 1,000. */
export const MAX_LINK_NAMES = 2000;

/** The most layout settings a link may hold; no version wrote more. */
export const MAX_LINK_SETTINGS = 256;

/** The longest name of a layout setting; no version wrote a longer one. */
export const MAX_SETTING_NAME = 64;

/** The kinds of file the Display switches show or hide, in the order a link lists them. */
export const FILE_KINDS = ["code", "tests", "assets", "docs", "unsupported"] as const;

/** One kind of file a Display switch shows or hides. */
export type FileKind = typeof FILE_KINDS[number];

/** How the 3D room is arranged. */
export type Arrangement = "structure" | "flow";

/** How a derived World Map slice expands from its seeded systems or regions. */
export const SLICE_SHOWS = ["only", "uses", "usedBy", "both"] as const;

/** One traversal mode for a derived World Map slice. */
export type SliceShow = typeof SLICE_SHOWS[number];

/** A derived World Map subset carried in a link, orthogonal to `ask.held` and scan leave-out redaction. */
export interface LinkSlice {
  /** One or more canonical `system:` or `region:` addresses that seed the slice. */
  of: string[];
  /** Strictly the seeds (`only`), downstream (`uses`), upstream (`usedBy`), or directed both (`both`). */
  show: SliceShow;
}

/** One open name: a row, and each part gone into from it, by its name or its place in the list. */
export interface LinkOpening { of: string; way?: string[] }

/** What a story in a link is: one of the board, by its title, or a path told step by step, by the end it was asked from and the end asked for. */
export type LinkStory = { title: string; step: number } | { path: [string, string]; step: number };

/** What is held and what is asked. Each text is an address unless said otherwise. */
export interface LinkAsk {
  /** The file the Local Map is about. It need not be held. */
  subject?: string;
  /** What is held, oldest first: an address, or a reference (`a -> b -> kind label`) for a road of the board. */
  held?: string[];
  /** The end of a path from the newest held file, row or folder: a file, a row or a folder. */
  to?: string;
  /** One reference among several that join the same two things, as its text. Only with `to`. */
  via?: string;
  /** The step of the path stood on, counted from 0, and the file or row there. Only with `to`. */
  at?: { step: number; address: string };
  /** Two held rows compared against a third held thing; `front` is the row a path starts from. */
  compare?: { rows: [string, string]; with: string; front: 0 | 1 };
  /** What stands open to read: a file, row, internals or folder; or, `as` a document, a carried file's own text at one of its anchors. */
  read?: { of: string; as?: "document"; section?: string };
  /** The last thing read, still marked on the map: a file or a folder. */
  found?: string;
  /** Where the Knowledge Center's walk starts: a file, a row or a folder. */
  reachFrom?: string;
  /** The names that stand open into what they are made of: a file's row, and the way of parts down from it. A name on the way is open too. */
  open?: LinkOpening[];
  /** Everything connected to what is held, not only what it reaches. */
  group?: true;
  /** The commit whose moment the map shows: 7 to 64 hexadecimal characters. */
  when?: string;
  /** The kinds of file not shown, in the order of {@link FILE_KINDS}. */
  hidden?: FileKind[];
  /** The board's Built on layer. */
  builtOn?: true;
  /** A derived subset of the World Map board, orthogonal to pinned items and scan leave-out rules. */
  slice?: LinkSlice;
  /** The story told and the step it stands at, counted from 0. With nothing held, the link opens on what that step is about. */
  story?: LinkStory;
}

/** Where the link opens. */
export interface LinkStart {
  /** The board, the 3D room, the 2D cards, or the Knowledge Center. */
  picture: "world" | "room" | "cards" | "center";
  /** The arrangement of the room the link opens in; unsaid, the reader's own. */
  arranged?: Arrangement;
}

/** How the sender was looking. Sent as a whole or not at all. */
export interface LinkLook {
  /** The room's arrangement, when the link does not open in the room. */
  room?: Arrangement;
  /** The Local Map picture behind the board or the Knowledge Center. */
  picture?: "room" | "cards";
  /** What is read stands as the reading dialog over the cards. */
  dialog?: true;
  /** Folders whose shells stand popped open in the room. */
  popped?: string[];
  /** Descriptions folded everywhere. */
  descriptions?: false;
  /** Resting connections shown or hidden where the sender changed it: on the board, and on the Local Map picture the link opens. */
  connections?: { world?: boolean; map?: boolean };
  /** The board by day or by night, whose light also falls into the maps of its systems; unsaid where the page has no board. */
  board?: "light" | "dark";
  /** The history's step panel names each commit's author. */
  authors?: true;
  /** Layout settings, all of them or some; the reader's own stand for the rest. */
  settings?: LayoutSettings;
}

/** A link. */
export interface Format4Payload {
  v: 4;
  /** 8 lower-case hexadecimal characters naming the scan or estate the link was made on; absent when the copy carries none. Nothing is decided by it. */
  scan?: string;
  ask: LinkAsk;
  start: LinkStart;
  look?: LinkLook;
}

/** A link's packed text read, or one line of our own words saying why it was not. Nothing is applied from a refused link. */
export type LinkReading =
  | { ok: true; payload: Format4Payload; droppedSettings: string[] }
  | { ok: false; why: "not a link" | "another format" | "too large" | "malformed"; format?: number; line: string };

// ─── Checking ──────────────────────────────────────────────────────

/** A refusal while checking, in our own words: never a word of the link's. */
class Refused extends Error {}

function refuse(what: string): never {
  throw new Refused(what);
}

type Kind = Address["kind"];
const FILE: readonly Kind[] = ["file"];
const FOLDER: readonly Kind[] = ["folder"];
const ROW: readonly Kind[] = ["row"];
const PATH_END: readonly Kind[] = ["file", "row", "folder"];
const READABLE: readonly Kind[] = ["file", "row", "internals", "folder"];
const SLICE_SEED: readonly Kind[] = ["system", "region"];
const ANYTHING: readonly Kind[] = ["file", "folder", "row", "internals", ...BOARD_KINDS];
const ARROW = " -> ";

/** The characters a section's anchor never holds: controls, the line separators and the direction marks. */
const NEVER_IN_AN_ANCHOR = /[\p{Cc}\u2028\u2029\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u;
const MAX_ANCHOR = 512;
const MAX_STEP = 100_000;
/** The longest way of parts, and the longest name on it, that a link may carry. */
const MAX_WAY = 64;
const MAX_PART = 256;
const SETTING_NAME = /^[A-Za-z_][A-Za-z0-9_-]*$/u;

/** The named choices a link may carry, each with what it may say: the same table `readLayoutSettings` reads by. */
const CHOICES = {
  localMap: {
    step: STEPS, directionMarks: DIRECTION_MARKS, wayDown: WAY_DOWNS, twins: TWINS
  },
  forceGraph: {
    groupWrappers: GROUP_WRAPPERS, scanGrowth: SCAN_GROWTHS, scanPace: SCAN_PACES, flowPolarity: FLOW_POLARITIES, chamberStyle: CHAMBER_STYLE_CHOICES
  }
} as const satisfies { [Group in keyof Required<LayoutSettings>]: Partial<Record<keyof NonNullable<LayoutSettings[Group]>, readonly string[]>> };

type SettingsGroup = keyof typeof CHOICES;

/** How many names a link holds so far, against {@link MAX_LINK_NAMES}. */
interface Names { count: number }

function named(names: Names, more: number): void {
  names.count += more;
  if (names.count > MAX_LINK_NAMES) refuse("it holds more names than a link may");
}

/** A value that is a group of named parts, every one of them known. */
function group(value: unknown, what: string, parts: readonly string[]): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) refuse(`${what} is not a group of named parts`);
  for (const part of Object.keys(value)) {
    if (!parts.includes(part)) refuse(`${what} has a part this version does not know`);
  }
  return value as Record<string, unknown>;
}

function list(value: unknown, what: string): unknown[] {
  if (!Array.isArray(value)) refuse(`${what} is not a list`);
  return value;
}

/** An address of one of the kinds asked, written back as its one text. */
function address(value: unknown, what: string, kinds: readonly Kind[], names: Names): string {
  if (typeof value !== "string") refuse(`${what} is not text`);
  const parsed = parseAddress(value);
  if (!parsed.ok) refuse(`${what} is not an address`);
  if (!kinds.includes(parsed.value.kind)) refuse(`${what} names the wrong kind of thing`);
  named(names, 1);
  return formatAddress(parsed.value);
}

/** A reference, written back as its one text. Its two ends are two names. */
function reference(value: unknown, what: string, names: Names): string {
  if (typeof value !== "string") refuse(`${what} is not text`);
  const parsed = parseReference(value);
  if (!parsed.ok) refuse(`${what} is not a reference`);
  named(names, 2);
  return formatReference(parsed.value);
}

/** A held thing: a reference where the text holds the arrow, which no address does; an address otherwise. */
function held(value: unknown, what: string, names: Names): string {
  return typeof value === "string" && value.includes(ARROW) ? reference(value, what, names) : address(value, what, ANYTHING, names);
}

function word<Word extends string>(value: unknown, what: string, words: readonly Word[]): Word {
  const found = words.find(each => each === value);
  if (found === undefined) refuse(`${what} is not one of the words it may be`);
  return found;
}

function only<Value extends boolean>(value: unknown, what: string, allowed: Value): Value {
  if (value !== allowed) refuse(`${what} is written only as ${String(allowed)}`);
  return allowed;
}

/** Layout settings: every known one of its kind kept and bounded by the page's own reader, every other named as dropped. */
function settings(value: unknown): { kept?: LayoutSettings; dropped: string[] } {
  if (typeof value !== "object" || value === null || Array.isArray(value)) refuse("the layout settings are not a group of named parts");
  const dropped: string[] = [];
  const kept: Partial<Record<SettingsGroup, Record<string, unknown>>> = {};
  let count = 0;
  const counted = (name: string): void => {
    count += 1;
    if (count > MAX_LINK_SETTINGS) refuse("it holds more layout settings than a link may");
    if (name.length > MAX_SETTING_NAME || !SETTING_NAME.test(name)) refuse("a layout setting's name is not a short word");
  };
  for (const [groupName, entries] of Object.entries(value as Record<string, unknown>)) {
    // A setting is looked up as an own entry of a fixed table before anything is kept under its name.
    if (!Object.hasOwn(CHOICES, groupName) || typeof entries !== "object" || entries === null || Array.isArray(entries)) {
      counted(groupName);
      dropped.push(groupName);
      continue;
    }
    const known = groupName as SettingsGroup;
    const ranges: object = LAYOUT_RANGES[known], choices: Readonly<Record<string, readonly string[]>> = CHOICES[known];
    for (const [name, setting] of Object.entries(entries as Record<string, unknown>)) {
      counted(name);
      const ofItsKind = Object.hasOwn(ranges, name) ? typeof setting === "number" && Number.isFinite(setting)
        : Object.hasOwn(choices, name) && typeof setting === "string" && choices[name].includes(setting);
      if (ofItsKind) (kept[known] ??= {})[name] = setting;
      else dropped.push(`${known}.${name}`);
    }
  }
  const read = readLayoutSettings(kept);
  return { ...(read ? { kept: read } : {}), dropped };
}

function askOf(value: unknown, names: Names): LinkAsk {
  const given = group(value, "what is asked", ["subject", "held", "to", "via", "at", "compare", "read", "found", "reachFrom", "open", "group", "when", "hidden", "builtOn", "slice", "story"]);
  const ask: LinkAsk = {};
  if (given.subject !== undefined) ask.subject = address(given.subject, "the subject", FILE, names);
  if (given.held !== undefined) {
    const things = list(given.held, "what is held").map(each => held(each, "a held thing", names));
    if (things.length > 0) ask.held = things;
  }
  if (given.to !== undefined) {
    ask.to = address(given.to, "the path's end", PATH_END, names);
    // A path starts from the newest held file, row or folder: a link that asks one names what it starts from.
    const starts = (ask.held ?? []).some(text => {
      const parsed = text.includes(ARROW) ? undefined : parseAddress(text);
      return parsed?.ok === true && PATH_END.includes(parsed.value.kind);
    });
    if (!starts) refuse("it asks a path and holds nothing a path could start from");
  }
  if (given.via !== undefined) {
    if (ask.to === undefined) refuse("it names a reference of a path it does not ask");
    ask.via = reference(given.via, "the reference chosen", names);
  }
  if (given.at !== undefined) {
    if (ask.to === undefined) refuse("it names a step of a path it does not ask");
    const at = group(given.at, "the step stood on", ["step", "address"]);
    if (typeof at.step !== "number" || !Number.isInteger(at.step) || at.step < 0 || at.step > MAX_STEP) refuse("the step stood on is not counted from 0");
    ask.at = { step: at.step, address: address(at.address, "the step stood on", ["file", "row"], names) };
  }
  if (given.compare !== undefined) {
    const compare = group(given.compare, "the comparison", ["rows", "with", "front"]);
    const rows = list(compare.rows, "the rows compared");
    if (rows.length !== 2) refuse("a comparison is of two rows");
    const pair: [string, string] = [address(rows[0], "a row compared", ROW, names), address(rows[1], "a row compared", ROW, names)];
    const against = address(compare.with, "what the rows are compared against", PATH_END, names);
    if (compare.front !== 0 && compare.front !== 1) refuse("the row in front is the first or the second");
    if (pair[0] === pair[1] || [...pair, against].some(text => !(ask.held ?? []).includes(text))) refuse("it compares things it does not hold");
    ask.compare = { rows: pair, with: against, front: compare.front };
  }
  if (given.read !== undefined) {
    const read = group(given.read, "what is read", ["of", "as", "section"]);
    const document = read.as !== undefined;
    if (document) word(read.as, "how it is read", ["document"]);
    const of = address(read.of, "what is read", document ? FILE : READABLE, names);
    if (read.section !== undefined) {
      if (!document) refuse("only a document is read at a section");
      if (typeof read.section !== "string" || read.section === "" || read.section.length > MAX_ANCHOR || NEVER_IN_AN_ANCHOR.test(read.section)) {
        refuse("the section read is not a document's anchor");
      }
    }
    ask.read = { of, ...(document ? { as: "document" as const } : {}), ...(read.section === undefined ? {} : { section: read.section }) };
  }
  if (given.found !== undefined) ask.found = address(given.found, "what was last read", ["file", "folder"], names);
  if (given.reachFrom !== undefined) ask.reachFrom = address(given.reachFrom, "where the walk starts", PATH_END, names);
  if (given.open !== undefined) {
    const open = list(given.open, "the names opened").map(each => {
      const one = group(each, "a name opened", ["of", "way"]);
      const way = one.way === undefined ? [] : list(one.way, "the way to an open part");
      if (way.length > MAX_WAY) refuse("the way to an open part is longer than a link may say");
      const parts = way.map(part => {
        if (typeof part !== "string" || part === "" || part.length > MAX_PART || /[/#]/u.test(part) || NEVER_IN_AN_ANCHOR.test(part)) refuse("the way to an open part does not read");
        return part;
      });
      named(names, parts.length);
      return { of: address(one.of, "a name opened", ROW, names), ...(parts.length > 0 ? { way: parts } : {}) };
    });
    if (open.length > 0) ask.open = open;
  }
  if (given.group !== undefined) ask.group = only(given.group, "the connected group", true);
  if (given.when !== undefined) {
    if (typeof given.when !== "string" || !/^[0-9a-f]{7,64}$/u.test(given.when)) refuse("the commit is not 7 to 64 hexadecimal characters");
    ask.when = given.when;
  }
  if (given.hidden !== undefined) {
    const kinds = list(given.hidden, "the kinds hidden").map(each => word(each, "a kind hidden", FILE_KINDS));
    if (kinds.some((kind, index) => index > 0 && FILE_KINDS.indexOf(kind) <= FILE_KINDS.indexOf(kinds[index - 1]))) refuse("the kinds hidden are not in their order, each once");
    if (kinds.length > 0) ask.hidden = kinds;
  }
  if (given.builtOn !== undefined) ask.builtOn = only(given.builtOn, "the Built on layer", true);
  if (given.slice !== undefined) {
    const slice = group(given.slice, "the board slice", ["of", "show"]);
    const seeds = [...new Set(list(slice.of, "the slice's seeds").map(each => address(each, "a slice seed", SLICE_SEED, names)))];
    if (seeds.length === 0) refuse("a board slice names at least one system or region");
    const show = word(slice.show, "how the board slice reaches", SLICE_SHOWS);
    ask.slice = { of: seeds, show };
  }
  if (given.story !== undefined) {
    const story = group(given.story, "the story told", ["title", "path", "step"]);
    if (typeof story.step !== "number" || !Number.isInteger(story.step) || story.step < 0 || story.step > MAX_STEP) refuse("the story's step is not counted from 0");
    if (story.path !== undefined) {
      const ends = list(story.path, "the path told").map(each => address(each, "an end of the path told", PATH_END, names));
      if (ends.length !== 2 || story.title !== undefined) refuse("a path told has two ends and no title");
      ask.story = { path: [ends[0], ends[1]], step: story.step };
    } else {
      if (typeof story.title !== "string" || story.title === "" || story.title.length > MAX_ANCHOR || NEVER_IN_AN_ANCHOR.test(story.title)) refuse("the story's title does not read");
      named(names, 1);
      ask.story = { title: story.title, step: story.step };
    }
  }
  return ask;
}

function startOf(value: unknown): LinkStart {
  const given = group(value, "where it opens", ["picture", "arranged"]);
  const picture = word(given.picture, "the picture it opens in", ["world", "room", "cards", "center"] as const);
  if (given.arranged === undefined) return { picture };
  if (picture !== "room" && picture !== "cards") refuse("only the room and the cards are arranged");
  const arranged = word(given.arranged, "the arrangement", ["structure", "flow"] as const);
  // A link made before the cards arranged themselves by what is pinned (2026-12-22) names an arrangement for them too.
  return picture === "room" ? { picture, arranged } : { picture };
}

function lookOf(value: unknown, start: LinkStart, names: Names, dropped: string[]): LinkLook | undefined {
  const given = group(value, "how it was looked at", ["room", "cards", "picture", "dialog", "rows", "unfolded", "popped", "descriptions", "described", "connections", "board", "authors", "settings"]);
  const look: LinkLook = {};
  // "rows", "described" and "unfolded" are read and passed over: until 2026-12-22 cards unfolded their rows and
  // descriptions in place, and a closed folder those of its files that joined a pin.
  const arrangements = ["structure", "flow"] as const;
  if (given.room !== undefined) {
    if (start.picture === "room") refuse("the room's arrangement is said where the link opens");
    look.room = word(given.room, "the room's arrangement", arrangements);
  }
  if (given.cards !== undefined) {
    if (start.picture === "cards") refuse("the cards' arrangement is said where the link opens");
    word(given.cards, "the cards' arrangement", arrangements);
  }
  if (given.picture !== undefined) {
    if (start.picture !== "world" && start.picture !== "center") refuse("a picture kept for later is said only behind the board or the Knowledge Center");
    look.picture = word(given.picture, "the picture kept for later", ["room", "cards"] as const);
  }
  if (given.dialog !== undefined) look.dialog = only(given.dialog, "the reading dialog", true);
  if (given.popped !== undefined) {
    const folders = list(given.popped, "the folders opened on the picture").map(each => address(each, "a folder opened on the picture", FOLDER, names));
    if (folders.length > 0) look.popped = folders;
  }
  if (given.descriptions !== undefined) look.descriptions = only(given.descriptions, "the descriptions", false);
  if (given.connections !== undefined) {
    const connections = group(given.connections, "the connections shown", ["world", "map"]);
    const shown: { world?: boolean; map?: boolean } = {};
    for (const where of ["world", "map"] as const) {
      if (connections[where] === undefined) continue;
      if (typeof connections[where] !== "boolean") refuse("connections are shown or they are not");
      shown[where] = connections[where];
    }
    if (Object.keys(shown).length > 0) look.connections = shown;
  }
  if (given.board !== undefined) look.board = word(given.board, "the board's light", ["light", "dark"] as const);
  if (given.authors !== undefined) look.authors = only(given.authors, "the authors", true);
  if (given.settings !== undefined) {
    const read = settings(given.settings);
    dropped.push(...read.dropped);
    if (read.kept) look.settings = read.kept;
  }
  return Object.keys(look).length > 0 ? look : undefined;
}

/** Checks a whole link and writes it back in its one form: every address as its one text, nothing empty kept. */
function checked(value: unknown): { payload: Format4Payload; droppedSettings: string[] } {
  const given = group(value, "the link", ["v", "scan", "ask", "start", "look"]);
  const names: Names = { count: 0 }, droppedSettings: string[] = [];
  if (given.scan !== undefined && (typeof given.scan !== "string" || !/^[0-9a-f]{8}$/u.test(given.scan))) refuse("the scan's tag is not 8 hexadecimal characters");
  const ask = askOf(given.ask, names), start = startOf(given.start);
  const look = given.look === undefined ? undefined : lookOf(given.look, start, names, droppedSettings);
  return {
    payload: { v: LINK_FORMAT, ...(given.scan === undefined ? {} : { scan: given.scan }), ask, start, ...(look ? { look } : {}) },
    droppedSettings
  };
}

// ─── Writing and reading ───────────────────────────────────────────

/**
 * Packs a link into the text an address carries after `s=` and a view code after `ld:`. What is written is the link in
 * its one form, so that reading it and writing it again gives the same text.
 *
 * @throws when the link is one {@link readLinkText} would refuse: a writer never makes a link no reader takes.
 */
export function packLink(link: Omit<Format4Payload, "v">): string {
  try {
    return compressToEncodedURIComponent(JSON.stringify(checked({ v: LINK_FORMAT, ...link }).payload));
  } catch (error) {
    if (error instanceof Refused) throw new Error(`This link cannot be written: ${error.message}.`, { cause: error });
    throw error;
  }
}

const PACKED = /^[A-Za-z0-9+$-]+$/u;
const NOT_A_LINK: LinkReading = { ok: false, why: "not a link", line: "This is not a Live Documentation link." };

/**
 * Reads a link's packed text: the value of `s=`, or what follows `ld:`.
 *
 * In order: the text must be of the packing's alphabet; it must unpack to no more than the page's bound, found without
 * unpacking it; it must be format 4, and any other number is said in one line; and its shape must be exactly the
 * format's, every address an address and every word one of its list. A layout setting this version lacks, or one whose
 * value is not of its kind, is dropped and named in `droppedSettings`; nothing else is dropped.
 */
export function readLinkText(packed: string): LinkReading {
  if (packed.trim() === "") return NOT_A_LINK;
  // A query string turns the packing's `+` into a space; it is read back as the `+` it was.
  const text = packed.replace(/ /gu, "+");
  if (!PACKED.test(text)) return NOT_A_LINK;
  if (!unpacksWithin(text, MAX_VIEW_STATE_CHARACTERS)) return { ok: false, why: "too large", line: "This link is too large to read." };
  let value: unknown;
  try {
    const json = decompressFromEncodedURIComponent(text);
    if (!json) return NOT_A_LINK;
    value = JSON.parse(json);
  } catch {
    return NOT_A_LINK;
  }
  if (typeof value !== "object" || value === null || Array.isArray(value) || !Object.hasOwn(value, "v")) return NOT_A_LINK;
  const version = (value as { v: unknown }).v;
  if (version !== LINK_FORMAT) {
    const format = typeof version === "number" && Number.isInteger(version) && version >= 0 && version < 1000 ? version : undefined;
    return format === undefined
      ? { ok: false, why: "another format", line: `This link is in a format this version does not read. It reads format ${LINK_FORMAT}.` }
      : { ok: false, why: "another format", format, line: `This link is in format ${format}. This version reads format ${LINK_FORMAT}.` };
  }
  try {
    return { ok: true, ...checked(value) };
  } catch (error) {
    if (error instanceof Refused) return { ok: false, why: "malformed", line: `This link does not read: ${error.message}.` };
    throw error;
  }
}
