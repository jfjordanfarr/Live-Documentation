/**
 * How browser tests say what a link holds, what it asks and where it starts, and read the same back from a page,
 * so that no test builds or takes apart the link's stored form by hand. Everything a test names is a canonical
 * address or reference: a file is its path, a row is `file#Row`, Internals is `internals:file`, a folder ends in a
 * slash (`.` for the scan root), and a board item uses its board kind or reference arrow. When the stored form
 * changes, this file changes and the tests that call it do not.
 */
import type { Page } from "@playwright/test";

import {
  formatAddress,
  formatHeld,
  formatReference,
  isReference,
  parseAddress,
  parseHeld,
  parseReference,
  type Address,
  type Held
} from "@live-documentation/engine/live-docs/address";

import type { LayoutSettings } from "../../packages/explorer/src/client/layout-presets";
import {
  FILE_KINDS,
  packLink,
  readLinkText,
  type Format4Payload,
  type LinkAsk as Format4Ask,
  type LinkLook,
  type LinkStart
} from "../../packages/explorer/src/client/persistence/link-format";
import { VIEW_CODE_PREFIX } from "../../packages/explorer/src/client/persistence/view-code";
import { describeHeld, isBoardHeld } from "../../packages/explorer/src/client/views/held-list";
import type { StoredExpansionLevel } from "../../packages/explorer/src/client/views/localView/unconnected-symbols";
import { focusHeld, type WorldFocus } from "../../packages/explorer/src/client/views/worldMap/model";

// ─── Addresses ─────────────────────────────────────────────────────

/** A file's address. A path with no special characters is its own address, so most tests write the path alone. */
export const fileAddress = (path: string): string => formatAddress({ kind: "file", path });

/** The address of one row of a file, by the name its author gave it (or its disambiguated row spelling). */
export const rowAddress = (path: string, name: string): string => formatAddress({ kind: "row", path, row: name });

/** The address of what a file does that none of its named rows offers: `internals:<path>`. */
export const internalsAddress = (path: string): string => formatAddress({ kind: "internals", path });

/** A folder's address: its path and a slash. The scanned folder itself is `.`. */
export const folderAddress = (path: string): string => formatAddress({ kind: "folder", path });

/** Parses an address text or throws an explanatory error for test authoring mistakes. */
function mustAddress(address: string): Address {
  if (typeof address !== "string" || address === "") throw new Error(`Not an address: ${JSON.stringify(address)}`);
  const hash = address.indexOf("#");
  if (hash === 0 || (hash > 0 && address.slice(0, hash).endsWith("/"))) {
    throw new Error(`A row belongs to a file: ${address}`);
  }
  const parsed = parseAddress(address);
  if (!parsed.ok) throw new Error(`Not an address: ${JSON.stringify(address)} (${parsed.reason})`);
  return parsed.value;
}

/** Parses a held address or reference text, throwing on malformed input. */
function mustHeld(text: string): Held {
  if (typeof text !== "string" || text === "") throw new Error(`Not an address: ${JSON.stringify(text)}`);
  if (!text.includes(" -> ")) return mustAddress(text);
  const parsed = parseHeld(text);
  if (!parsed.ok) throw new Error(`Not an address: ${JSON.stringify(text)} (${parsed.reason})`);
  return parsed.value;
}

/** The file an address names, or the file its row or Internals belongs to; nothing for a folder or board item. */
export function fileIn(address: string): string | undefined {
  const named = mustAddress(address);
  return named.kind === "file" || named.kind === "row" || named.kind === "internals" ? named.path : undefined;
}

/** The row an address names; nothing for a whole file, Internals, a folder, or a board item. */
export function rowIn(address: string): string | undefined {
  const named = mustAddress(address);
  return named.kind === "row" ? named.row : undefined;
}

/** A Markdown document carried beside the scan, and perhaps one section of it. An address alone cannot tell it from the same file's card. */
export type DocumentTarget = { doc: string; section?: string };

/** A carried Markdown document as something to read. */
export const documentTarget = (path: string, section?: string): DocumentTarget => (section ? { doc: path, section } : { doc: path });

/** What stands open to read: a file, a row, Internals, a folder or a carried document. */
export type ReadTarget = string | DocumentTarget;

/** The same, or the same opened as the reading dialog over the cards. */
export type Reading = ReadTarget | { dialog: ReadTarget };

/** Something opened as the reading dialog over the cards, not in the reader beside the map. */
export const inDialog = (target: ReadTarget): { dialog: ReadTarget } => ({ dialog: target });

/** The canonical Format 4 address or reference of something on the World Map's board. */
export function boardAddress(kind: WorldFocus["kind"], id: string): string {
  const held = focusHeld({ kind, id });
  if (!held) throw new Error(`Not something on the board: ${kind}:${id}`);
  return formatHeld(held);
}

function fileOnly(address: string, what: string): string {
  const named = mustAddress(address);
  if (named.kind !== "file") throw new Error(`${what} is a file, not a row or a folder: ${address}`);
  return formatAddress(named);
}

function folderOnly(address: string, what: string): string {
  const named = mustAddress(address);
  if (named.kind !== "folder") throw new Error(`${what} is a folder (end it with a slash): ${address}`);
  return formatAddress(named);
}

function pathEndOnly(address: string, what: string): string {
  const named = mustAddress(address);
  if (named.kind !== "file" && named.kind !== "row" && named.kind !== "folder") {
    throw new Error(`${what} is a file, a row or a folder: ${address}`);
  }
  return formatAddress(named);
}

function boardOnly(text: string): string {
  const parsed = parseHeld(text);
  if (!parsed.ok || !isBoardHeld(parsed.value)) {
    throw new Error(`Not something on the board: ${text}`);
  }
  return formatHeld(parsed.value);
}

function isMapPin(thing: Held): boolean {
  return !isReference(thing) && (thing.kind === "file" || thing.kind === "row" || thing.kind === "internals");
}

function isMapFolder(thing: Held): boolean {
  return !isReference(thing) && thing.kind === "folder";
}

// ─── What a link says ──────────────────────────────────────────────

/** The file kinds the Display switches show. One left unsaid is shown, as on a fresh page. */
export interface Display { code?: boolean; tests?: boolean; assets?: boolean; docs?: boolean; unsupported?: boolean }

/** What the World Map's board carries: the pin in hand, the pins before it (oldest first), the Built on layer and its connections. */
export interface Board { pinned?: string | null; trail?: readonly string[]; builtOn?: boolean; connections?: boolean }

/** Two held rows compared against a third held thing; `front` chooses which row a path starts from. */
export interface CompareAsk { rows: [string, string]; with: string; front: 0 | 1 }

/**
 * What a test asks a link to carry. Everything is optional; what is left unsaid is as a fresh page has it.
 *
 * The first group is the question (what is held and what is asked), the second is where to start, and the third is
 * how the sender was looking, which a link carries only because the sender chose to.
 */
export interface LinkAsk {
  /** 8 lower-case hexadecimal characters tagging the scan or estate the link was made on. */
  scan?: string;
  /** The file the map is about. */
  subject?: string | null;
  /** What is held, oldest first: files, single rows, Internals, opened folders, or references. A path starts from the last map item. */
  held?: readonly string[];
  /**
   * Retained for caller compatibility: Format 4 always states the order of what is held directly in `ask.held`.
   */
  orderStated?: boolean;
  /** The end of the path asked for: a file, a row or a folder. */
  to?: string | null;
  /** One reference among several that join the same two things, as a canonical reference string. */
  via?: string;
  /** The step of the path the sender stood on, counted from 0, and the file or row there. */
  at?: { step: number; address: string };
  /** Two held rows compared against a third held thing. */
  compare?: CompareAsk | null;
  /** What stands open to read. */
  read?: Reading | null;
  /** The last thing found on the map, which stays marked after its reader closes: a file or a folder. */
  found?: string | null;
  /** What the Knowledge Center walks from in place of the entry points: a file, a row or a folder. */
  reachFrom?: string | null;
  /** Whether the room shows everything connected to what is held, not only what it reaches directly. */
  group?: boolean;
  /** The commit whose moment the map shows (7 to 64 lowercase hexadecimal characters); none is today. */
  when?: string | null;
  /** The file kinds shown. */
  display?: Display;
  /** The World Map's board. */
  board?: Board;

  /** The picture to start in: the Knowledge Center, the World Map, the 2D cards or the 3D room. Left unsaid, the cards. */
  start?: "sources" | "world" | "cards" | "room";
  /** The Local Map picture kept for later when the link starts in the Knowledge Center or on the World Map. */
  picture?: "cards" | "room";
  /** How the cards are arranged. Left unsaid, the reader's own choice decides. */
  cards?: "structure" | "flow";
  /** How the room is arranged. Left unsaid in a room link, Flow (matching pre-Format 4 test expectations). */
  room?: "structure" | "flow";

  /** Layout settings the sender chose to carry; the reader's own apply to whatever is not named. */
  settings?: LayoutSettings;
  /** Cards whose rows stand revealed, by file, and how many: the connected rows or all of them. */
  rowsShown?: Readonly<Record<string, StoredExpansionLevel>>;
  /** Folders whose shells stand popped open in the room. */
  popped?: readonly string[];
  /** Folders shown only through the files joined to what is held. */
  unfolded?: readonly string[];
  /** Whether cards show their descriptions; left unsaid, they do. */
  descriptions?: boolean;
  /** Descriptions opened or folded one by one, for a whole file, a single row, or Internals. */
  described?: ReadonlyArray<{ of: string; open: boolean }>;
  /** Whether resting connections are drawn on the Local Map, where the sender changed it from the picture's own default. */
  connections?: boolean;
  /** Whether the history's step panel names each commit's author. */
  authors?: boolean;
}

/** What a link is found to carry: every part of a {@link LinkAsk} filled in, and a few readings of it that tests ask for often. */
export interface LinkRead extends LinkAsk {
  subject: string | null;
  held: string[];
  orderStated: boolean;
  to: string | null;
  read: Reading | null;
  reachFrom: string | null;
  when: string | null;
  display: Required<Display>;
  start: "sources" | "world" | "cards" | "room";
  picture: "cards" | "room";
  /** Which of the three places the link opens: the Knowledge Center, the World Map or the Local Map. */
  place: "sources" | "world" | "map";
  /** The held files, rows and Internals alone, in the order the link lists them. */
  pins: string[];
  /** The opened folders alone, in the order the link lists them. */
  openFolders: string[];
  /** What the link states as the order of what is held on the map, oldest first; absent when nothing is held on the map. */
  order?: string[];
  /** The file open to read, whichever of its rows and however it is shown; none when something else or nothing is open. */
  fileRead: string | null;
  /** What stands open to read, whether or not as the reading dialog; none when nothing is open. */
  readTarget: ReadTarget | null;
  /** The carried document open to read, by its path, whichever section; none when something else or nothing is open. */
  documentRead: string | null;
}

// ─── To and from Format 4 ──────────────────────────────────────────

const FRESH_PAYLOAD: Format4Payload = { v: 4, ask: {}, start: { picture: "cards" } };

/** Format 4 payload of what a test asks. Tests call {@link linkCode}; this stands apart for this file's own test. */
export function payloadOf(ask: LinkAsk): Omit<Format4Payload, "v"> {
  const startPicture: LinkStart["picture"] = ask.start === "sources" ? "center" : (ask.start ?? "cards");
  const start: LinkStart = startPicture === "cards"
    ? { picture: "cards", ...(ask.cards !== undefined ? { arranged: ask.cards } : {}) }
    : startPicture === "room"
      ? { picture: "room", arranged: ask.room ?? "flow" }
      : { picture: startPicture };

  const linkAsk: Format4Ask = {};
  if (ask.subject !== undefined && ask.subject !== null) {
    linkAsk.subject = fileOnly(ask.subject, "The subject");
  }

  const heldEntries: string[] = [];
  if (ask.held !== undefined) {
    for (const item of ask.held) {
      heldEntries.push(formatHeld(mustHeld(item)));
    }
  }
  if (ask.board?.trail !== undefined) {
    for (const item of ask.board.trail) {
      heldEntries.push(boardOnly(item));
    }
  }
  if (ask.board?.pinned !== undefined && ask.board.pinned !== null) {
    heldEntries.push(boardOnly(ask.board.pinned));
  }
  if (heldEntries.length > 0) {
    linkAsk.held = heldEntries;
  }

  if (ask.to !== undefined && ask.to !== null) {
    linkAsk.to = pathEndOnly(ask.to, "The path's end");
  }
  if (ask.via !== undefined && ask.to !== null) {
    const parsed = parseReference(ask.via);
    if (!parsed.ok) throw new Error(`Not a reference: ${ask.via} (${parsed.reason})`);
    linkAsk.via = formatReference(parsed.value);
  }
  if (ask.at !== undefined && ask.to !== null) {
    const stood = mustAddress(ask.at.address);
    if (stood.kind !== "file" && stood.kind !== "row") {
      throw new Error(`A step of a path is a file or a row: ${ask.at.address}`);
    }
    linkAsk.at = { step: ask.at.step, address: formatAddress(stood) };
  }
  if (ask.compare !== undefined && ask.compare !== null) {
    const row0 = mustAddress(ask.compare.rows[0]);
    const row1 = mustAddress(ask.compare.rows[1]);
    if (row0.kind !== "row" || row1.kind !== "row") {
      throw new Error("A comparison is of two rows");
    }
    linkAsk.compare = {
      rows: [formatAddress(row0), formatAddress(row1)],
      with: pathEndOnly(ask.compare.with, "What the rows are compared against"),
      front: ask.compare.front
    };
  }

  const look: LinkLook = {};
  if (ask.read !== undefined && ask.read !== null) {
    const isDialog = typeof ask.read === "object" && "dialog" in ask.read;
    const target = typeof ask.read === "object" && "dialog" in ask.read ? ask.read.dialog : ask.read;
    if (typeof target === "string") {
      const named = mustAddress(target);
      if (named.kind !== "file" && named.kind !== "row" && named.kind !== "internals" && named.kind !== "folder") {
        throw new Error(`What is read is a file, row, Internals or folder: ${target}`);
      }
      linkAsk.read = { of: formatAddress(named) };
    } else {
      linkAsk.read = {
        of: fileOnly(target.doc, "A document"),
        as: "document",
        ...(target.section !== undefined ? { section: target.section } : {})
      };
    }
    if (isDialog) look.dialog = true;
  }

  if (ask.found !== undefined && ask.found !== null) {
    const named = mustAddress(ask.found);
    if (named.kind !== "file" && named.kind !== "folder") {
      throw new Error(`What was found is a file or a folder: ${ask.found}`);
    }
    linkAsk.found = formatAddress(named);
  }
  if (ask.reachFrom !== undefined && ask.reachFrom !== null) {
    linkAsk.reachFrom = pathEndOnly(ask.reachFrom, "Where the walk starts");
  }
  if (ask.group === true) {
    linkAsk.group = true;
  }
  if (ask.when !== undefined && ask.when !== null) {
    linkAsk.when = ask.when;
  }
  if (ask.display !== undefined) {
    const hidden = FILE_KINDS.filter(kind => ask.display![kind] === false);
    if (hidden.length > 0) linkAsk.hidden = hidden;
  }
  if (ask.board?.builtOn === true) {
    linkAsk.builtOn = true;
  }

  if (startPicture !== "room" && ask.room !== undefined) {
    look.room = ask.room;
  }
  if (startPicture !== "cards" && ask.cards !== undefined) {
    look.cards = ask.cards;
  }
  if (startPicture === "world" || startPicture === "center") {
    look.picture = ask.picture ?? "cards";
  }
  if (ask.rowsShown !== undefined) {
    const rows = Object.entries(ask.rowsShown).map(([card, show]) => ({ of: fileOnly(card, "A card"), show }));
    if (rows.length > 0) look.rows = rows;
  }
  if (ask.unfolded !== undefined && ask.unfolded.length > 0) {
    look.unfolded = ask.unfolded.map(address => folderOnly(address, "An unfolded folder"));
  }
  if (ask.popped !== undefined && ask.popped.length > 0) {
    look.popped = ask.popped.map(address => folderOnly(address, "A popped shell"));
  }
  if (ask.descriptions === false) {
    look.descriptions = false;
  }
  if (ask.described !== undefined && ask.described.length > 0) {
    look.described = ask.described.map(({ of, open }) => {
      const named = mustAddress(of);
      if (named.kind !== "file" && named.kind !== "row" && named.kind !== "internals") {
        throw new Error(`A description belongs to a file, a row or Internals: ${of}`);
      }
      return { of: formatAddress(named), open };
    });
  }
  if (ask.connections !== undefined || ask.board?.connections !== undefined) {
    look.connections = {
      ...(ask.board?.connections !== undefined ? { world: ask.board.connections } : {}),
      ...(ask.connections !== undefined ? { map: ask.connections } : {})
    };
  }
  if (ask.authors === true) {
    look.authors = true;
  }
  if (ask.settings !== undefined) {
    look.settings = ask.settings;
  }

  return {
    ...(ask.scan !== undefined ? { scan: ask.scan } : {}),
    ask: linkAsk,
    start,
    ...(Object.keys(look).length > 0 ? { look } : {})
  };
}

/** What a Format 4 payload says, in addresses. Tests call {@link readLink}; this stands apart for this file's own test. */
export function askOf(payload: Format4Payload): LinkRead {
  const { ask, start: linkStart, look } = payload;
  const startPicture = linkStart.picture;
  const start: LinkRead["start"] = startPicture === "center" ? "sources" : startPicture;
  const place: LinkRead["place"] = startPicture === "world" ? "world" : startPicture === "center" ? "sources" : "map";
  const picture: "cards" | "room" = startPicture === "cards" || startPicture === "room"
    ? startPicture
    : (look?.picture ?? "cards");
  const room = startPicture === "room" ? (linkStart.arranged ?? "flow") : look?.room;
  const cards = startPicture === "cards" ? linkStart.arranged : look?.cards;

  const mapHeld: string[] = [];
  const pins: string[] = [];
  const openFolders: string[] = [];
  const boardHeld: string[] = [];
  for (const entry of ask.held ?? []) {
    const parsed = parseHeld(entry);
    if (!parsed.ok) continue;
    if (isBoardHeld(parsed.value)) {
      boardHeld.push(entry);
    } else {
      mapHeld.push(entry);
      if (isMapPin(parsed.value)) pins.push(entry);
      else if (isMapFolder(parsed.value)) openFolders.push(entry);
    }
  }

  const board: Board = {
    ...(boardHeld.length > 0 ? { pinned: boardHeld[boardHeld.length - 1] } : {}),
    ...(boardHeld.length > 1 ? { trail: boardHeld.slice(0, -1) } : {}),
    ...(ask.builtOn ? { builtOn: true } : {}),
    ...(look?.connections?.world !== undefined ? { connections: look.connections.world } : {})
  };

  const hidden = new Set(ask.hidden ?? []);
  const display: Required<Display> = {
    code: !hidden.has("code"),
    tests: !hidden.has("tests"),
    assets: !hidden.has("assets"),
    docs: !hidden.has("docs"),
    unsupported: !hidden.has("unsupported")
  };

  let readTarget: ReadTarget | null = null;
  let read: Reading | null = null;
  let fileRead: string | null = null;
  let documentRead: string | null = null;
  if (ask.read) {
    if (ask.read.as === "document") {
      readTarget = documentTarget(ask.read.of, ask.read.section);
      documentRead = ask.read.of;
    } else {
      readTarget = ask.read.of;
      const parsed = parseAddress(ask.read.of);
      if (parsed.ok && (parsed.value.kind === "file" || parsed.value.kind === "row" || parsed.value.kind === "internals")) {
        fileRead = formatAddress({ kind: "file", path: parsed.value.path });
      }
    }
    read = look?.dialog ? inDialog(readTarget) : readTarget;
  }

  return {
    ...(payload.scan !== undefined ? { scan: payload.scan } : {}),
    subject: ask.subject ?? null,
    held: mapHeld,
    orderStated: mapHeld.length > 0,
    to: ask.to ?? null,
    ...(ask.via !== undefined ? { via: ask.via } : {}),
    ...(ask.at !== undefined ? { at: { step: ask.at.step, address: ask.at.address } } : {}),
    ...(ask.compare !== undefined ? { compare: { rows: [ask.compare.rows[0], ask.compare.rows[1]], with: ask.compare.with, front: ask.compare.front } } : {}),
    read,
    ...(ask.found !== undefined ? { found: ask.found } : {}),
    reachFrom: ask.reachFrom ?? null,
    ...(ask.group ? { group: true } : {}),
    when: ask.when ?? null,
    display,
    ...(Object.keys(board).length > 0 ? { board } : {}),
    start,
    picture,
    ...(cards !== undefined ? { cards } : {}),
    ...(room !== undefined ? { room } : {}),
    ...(look?.settings !== undefined ? { settings: look.settings } : {}),
    ...(look?.rows !== undefined ? { rowsShown: Object.fromEntries(look.rows.map(entry => [entry.of, entry.show])) } : {}),
    ...(look?.popped !== undefined ? { popped: [...look.popped] } : {}),
    ...(look?.unfolded !== undefined ? { unfolded: [...look.unfolded] } : {}),
    ...(look?.descriptions === false ? { descriptions: false } : {}),
    ...(look?.described !== undefined ? { described: look.described.map(choice => ({ of: choice.of, open: choice.open })) } : {}),
    ...(look?.connections?.map !== undefined ? { connections: look.connections.map } : {}),
    authors: look?.authors ?? false,
    place,
    pins,
    openFolders,
    ...(mapHeld.length > 0 ? { order: mapHeld } : {}),
    fileRead,
    readTarget,
    documentRead
  };
}

// ─── What tests call ───────────────────────────────────────────────

/** The code a link carries for what is asked: what follows `?s=`. */
export function linkCode(ask: LinkAsk = {}): string {
  return packLink(payloadOf(ask));
}

/** The address of a page that opens on what is asked: `base` is the site's own path, such as `/` or `/samples/estate/`. */
export function linkAt(base: string, ask: LinkAsk = {}): string {
  return `${base}?s=${linkCode(ask)}`;
}

/** The address of a page that asks for a path: `from` held (and the subject unless another is named), `to` its end. */
export function pathLink(base: string, from: string, to: string, more: LinkAsk = {}): string {
  return linkAt(base, { subject: from, held: [from], orderStated: true, to, ...more });
}

/** What a code carries, in addresses. A view code (`ld:` and the code) reads the same. An unreadable code reads as a fresh page. */
export function readLink(code: string): LinkRead {
  if (typeof code !== "string") return askOf(FRESH_PAYLOAD);
  const bare = code.startsWith(VIEW_CODE_PREFIX) ? code.slice(VIEW_CODE_PREFIX.length) : code;
  const reading = readLinkText(bare);
  return askOf(reading.ok ? reading.payload : FRESH_PAYLOAD);
}

/**
 * The code in an address, or nothing when it carries none. A code may hold `+`, which an address's own reader hands
 * back as a space; the code comes back here as it was written.
 */
export function codeIn(address: string): string | null {
  return new URL(address, "http://localhost").searchParams.get("s")?.replace(/ /gu, "+") ?? null;
}

/** What an address carries. One with no code reads as a fresh page. */
export function linkIn(address: string): LinkRead {
  return readLink(codeIn(address) ?? "");
}

/** What the page's own address carries now. */
export function linkOf(page: Page): LinkRead {
  return linkIn(page.url());
}

/** The file of each held file, row or Internals, in the order the link lists them; a file with two held rows is named twice. */
export function filesHeld(link: LinkRead): string[] {
  return link.pins.map(pin => fileIn(pin)!);
}

/** The key the page gives a held thing wherever it lists what is held: a pin tray row's `data-held`. */
export function heldKey(address: string): string {
  return formatHeld(mustHeld(address));
}

/** The words the page shows for a held thing in the pin tray and the search field: a row's name, a file's name as `fileName` gives it, a folder's last part. */
export function heldWords(address: string, fileName: (path: string) => string | undefined): string {
  return describeHeld(mustHeld(address), fileName).name;
}

/** The newest thing the page's link states it holds on the map, or nothing when nothing is held on the map. */
export function newestHeld(link: LinkRead): string | null {
  return link.order?.at(-1) ?? null;
}
