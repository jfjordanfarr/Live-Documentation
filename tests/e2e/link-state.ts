/**
 * How browser tests say what a link holds, what it asks and where it starts, and read the same back from a page,
 * so that no test builds or takes apart the link's stored form by hand. Everything a test names is an address: a
 * file is its path, a row is `file#Row`, a folder ends in a slash. When the stored form changes, this file changes
 * and the tests that call it do not.
 */
import type { Page } from "@playwright/test";

import type { LayoutSettings } from "../../packages/explorer/src/client/layout-presets";
import {
  compressSnapshot, decompressSnapshot, DEFAULT_SNAPSHOT, type UrlStateSnapshot, type WorldMapUrlState, type WorldPinKind, type WorldPinTarget
} from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { VIEW_CODE_PREFIX } from "../../packages/explorer/src/client/persistence/view-code";
import type { InspectionTarget, PathDestination } from "../../packages/explorer/src/client/types";
import type { StoredExpansionLevel } from "../../packages/explorer/src/client/views/localView/unconnected-symbols";
import { INTERNAL_SYMBOL, type PinEntry } from "../../packages/explorer/src/client/views/pin-state";
import { describeRetained, retainedItems, retainedKey, type RetainedItem } from "../../packages/explorer/src/client/views/retained-state";

// ─── Addresses ─────────────────────────────────────────────────────

/** The three characters an address writes another way, so that `#` can separate a file from its row. */
const WRITTEN: ReadonlyArray<readonly [string, string]> = [["%", "%25"], ["#", "%23"], ["'", "%27"]];

const write = (text: string): string => WRITTEN.reduce((out, [plain, coded]) => out.split(plain).join(coded), text);
const unwrite = (text: string): string => [...WRITTEN].reverse().reduce((out, [plain, coded]) => out.split(coded).join(plain), text);

/** A file's address. A path with no `%`, `#` or `'` in it is its own address, so most tests write the path alone. */
export const fileAddress = (path: string): string => write(path);

/** The address of one row of a file, by the name its author gave it. */
export const rowAddress = (path: string, name: string): string => `${write(path)}#${write(name)}`;

/** The address of what a file does that none of its named rows offers: the row the cards call Internals. */
export const internalsAddress = (path: string): string => rowAddress(path, INTERNAL_SYMBOL);

/** A folder's address: its path and a slash. The scanned folder itself is `.`. */
export const folderAddress = (path: string): string => path === "" ? "." : `${write(path)}/`;

/** The file an address names, or the file its row belongs to; nothing for a folder. */
export function fileIn(address: string): string | undefined {
  const named = parse(address);
  return named.kind === "folder" ? undefined : named.path;
}

/** The row an address names; nothing for a whole file or a folder. */
export function rowIn(address: string): string | undefined {
  const named = parse(address);
  return named.kind === "row" ? named.name : undefined;
}

/** A Markdown document carried beside the scan, and perhaps one section of it. An address alone cannot tell it from the same file's card. */
export type DocumentTarget = { doc: string; section?: string };

/** A carried Markdown document as something to read. */
export const documentTarget = (path: string, section?: string): DocumentTarget => section ? { doc: path, section } : { doc: path };

/** What stands open to read: a file, a row, a folder or a carried document. */
export type ReadTarget = string | DocumentTarget;

/** The same, or the same opened as the reading dialog over the cards. */
export type Reading = ReadTarget | { dialog: ReadTarget };

/** Something opened as the reading dialog over the cards, not in the reader beside the map. */
export const inDialog = (target: ReadTarget): { dialog: ReadTarget } => ({ dialog: target });

/** The word each kind of thing on the board is addressed by. A system is the board's piece. */
const BOARD_WORDS: Readonly<Record<WorldPinKind, string>> = {
  piece: "system", road: "road", token: "token", door: "door", region: "region", crossing: "crossing"
};

/** The address of something on the World Map's board: `system:gateway`, `door:gateway.POST api/payments`. */
export const boardAddress = (kind: WorldPinKind, id: string): string => `${BOARD_WORDS[kind]}:${id}`;

type Named = { kind: "file"; path: string } | { kind: "row"; path: string; name: string } | { kind: "folder"; path: string };

function parse(address: string): Named {
  if (typeof address !== "string" || address === "") throw new Error(`Not an address: ${JSON.stringify(address)}`);
  if (address === ".") return { kind: "folder", path: "" };
  const hash = address.indexOf("#");
  if (hash >= 0) {
    const path = address.slice(0, hash);
    if (path === "" || path.endsWith("/")) throw new Error(`A row belongs to a file: ${address}`);
    return { kind: "row", path: unwrite(path), name: unwrite(address.slice(hash + 1)) };
  }
  return address.endsWith("/") ? { kind: "folder", path: unwrite(address.slice(0, -1)) } : { kind: "file", path: unwrite(address) };
}

function fileOnly(address: string, what: string): string {
  const named = parse(address);
  if (named.kind !== "file") throw new Error(`${what} is a file, not a row or a folder: ${address}`);
  return named.path;
}

function folderOnly(address: string, what: string): string {
  const named = parse(address);
  if (named.kind !== "folder") throw new Error(`${what} is a folder (end it with a slash): ${address}`);
  return named.path;
}

const pinAddress = (pin: PinEntry): string => pin.symbol === "*" ? fileAddress(pin.nodeId) : rowAddress(pin.nodeId, pin.symbol);
const heldAddress = (item: RetainedItem): string => item.kind === "directory" ? folderAddress(item.directory) : pinAddress(item.pin);

function heldItem(address: string): RetainedItem {
  const named = parse(address);
  if (named.kind === "folder") return { kind: "directory", directory: named.path };
  return { kind: "pin", pin: { nodeId: named.path, symbol: named.kind === "row" ? named.name : "*" } };
}

function boardTarget(address: string): WorldPinTarget {
  const colon = address.indexOf(":");
  const kind = (Object.keys(BOARD_WORDS) as WorldPinKind[]).find(key => BOARD_WORDS[key] === address.slice(0, colon));
  if (colon < 0 || !kind) throw new Error(`Not something on the board: ${address}`);
  return { kind, id: address.slice(colon + 1) };
}

// ─── What a link says ──────────────────────────────────────────────

/** The file kinds the Display switches show. One left unsaid is shown, as on a fresh page. */
export interface Display { code?: boolean; tests?: boolean; assets?: boolean; docs?: boolean; unsupported?: boolean }

/** What the World Map's board carries: the pin in hand, the pins before it (oldest first), the Built on layer and its connections. */
export interface Board { pinned?: string | null; trail?: readonly string[]; builtOn?: boolean; connections?: boolean }

/**
 * What a test asks a link to carry. Everything is optional; what is left unsaid is as a fresh page has it.
 *
 * The first group is the question (what is held and what is asked), the second is where to start, and the third is
 * how the sender was looking, which a link carries only because the sender chose to.
 */
export interface LinkAsk {
  /** The file the map is about. */
  subject?: string | null;
  /** What is held, oldest first: files, single rows and opened folders. A path starts from the last. */
  held?: readonly string[];
  /**
   * Whether the link itself states the order of what is held. Today's link may leave it out, and the page then puts
   * files and rows first and folders after them; a test sets this only where that difference is what it checks.
   */
  orderStated?: boolean;
  /** The end of the path asked for: a file, a row or a folder. */
  to?: string | null;
  /** One reference among several that join the same two things, by the key the page gave it. */
  via?: string;
  /** The step of the path the sender stood on, counted from 0, and the file or row there. */
  at?: { step: number; address: string };
  /** What stands open to read. */
  read?: Reading | null;
  /** The last thing found on the map, which stays marked after its reader closes: a file or a folder. */
  found?: string | null;
  /** What the Knowledge Center walks from in place of the entry points: a file, a row or a folder. */
  reachFrom?: string | null;
  /** Whether the room shows everything connected to what is held, not only what it reaches directly. */
  group?: boolean;
  /** The commit whose moment the map shows; none is today. */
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
  /** How the room is arranged. Left unsaid, Flow. */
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
  /** Descriptions opened or folded one by one, for a whole file or a single row. */
  described?: ReadonlyArray<{ of: string; open: boolean }>;
  /** Whether resting connections are drawn, where the sender changed it from the picture's own default. */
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
  room: "structure" | "flow";
  /** Which of the three places the link opens: the Knowledge Center, the World Map or the Local Map. */
  place: "sources" | "world" | "map";
  /** The held files and rows alone, in the order the link lists them. */
  pins: string[];
  /** The opened folders alone. */
  openFolders: string[];
  /** What the link states as the order of what is held, oldest first; absent when it states none. */
  order?: string[];
  /** The file open to read, whichever of its rows and however it is shown; none when something else or nothing is open. */
  fileRead: string | null;
  /** What stands open to read, whether or not as the reading dialog; none when nothing is open. */
  readTarget: ReadTarget | null;
  /** The carried document open to read, by its path, whichever section; none when something else or nothing is open. */
  documentRead: string | null;
}

// ─── To and from today's stored form ───────────────────────────────

function destinationOf(address: string): PathDestination {
  const named = parse(address);
  if (named.kind === "folder") return { kind: "directory", directory: named.path };
  return named.kind === "row" ? { kind: "file", nodeId: named.path, symbol: named.name } : { kind: "file", nodeId: named.path };
}

function destinationAddress(destination: PathDestination): string {
  if (destination.kind === "directory") return folderAddress(destination.directory);
  return destination.symbol ? rowAddress(destination.nodeId, destination.symbol) : fileAddress(destination.nodeId);
}

function inspectionOf(reading: Reading): InspectionTarget {
  const dialog = typeof reading === "object" && "dialog" in reading;
  const target = dialog ? reading.dialog : reading;
  const plain: InspectionTarget = typeof target === "string"
    ? destinationOf(target)
    : target.section ? { kind: "bundled-doc", path: target.doc, fragment: target.section } : { kind: "bundled-doc", path: target.doc };
  return dialog ? { ...plain, presentation: "reading" } : plain;
}

function readingOf(inspection: InspectionTarget): Reading {
  const target: ReadTarget = inspection.kind === "bundled-doc" ? documentTarget(inspection.path, inspection.fragment)
    : inspection.kind === "directory" ? folderAddress(inspection.directory)
      : inspection.symbol ? rowAddress(inspection.nodeId, inspection.symbol) : fileAddress(inspection.nodeId);
  return inspection.presentation === "reading" ? inDialog(target) : target;
}

function boardOf(board: Board): WorldMapUrlState {
  return {
    ...(board.pinned !== undefined ? { pinned: board.pinned === null ? null : boardTarget(board.pinned) } : {}),
    ...(board.trail !== undefined ? { pins: board.trail.map(boardTarget) } : {}),
    ...(board.builtOn !== undefined ? { under: board.builtOn } : {}),
    ...(board.connections !== undefined ? { connections: board.connections } : {})
  };
}

function boardRead(board: WorldMapUrlState): Board {
  return {
    ...(board.pinned !== undefined ? { pinned: board.pinned === null ? null : boardAddress(board.pinned.kind, board.pinned.id) } : {}),
    ...(board.pins !== undefined ? { trail: board.pins.map(pin => boardAddress(pin.kind, pin.id)) } : {}),
    ...(board.under !== undefined ? { builtOn: board.under } : {}),
    ...(board.connections !== undefined ? { connections: board.connections } : {})
  };
}

/** One stated position as an address; a position the page does not recognise is handed back as written. */
function orderAddress(key: string): string {
  try {
    const parts: unknown = JSON.parse(key);
    if (Array.isArray(parts) && parts[0] === "directory" && typeof parts[1] === "string") return folderAddress(parts[1]);
    if (Array.isArray(parts) && parts[0] === "pin" && typeof parts[1] === "string" && typeof parts[2] === "string") {
      return pinAddress({ nodeId: parts[1], symbol: parts[2] });
    }
  } catch { /* handed back as written */ }
  return key;
}

/** Today's stored form of what a test asks. Tests call {@link linkCode}; this stands apart for this file's own test. */
export function snapshotOf(ask: LinkAsk): UrlStateSnapshot {
  const snapshot: UrlStateSnapshot = { ...DEFAULT_SNAPSHOT };
  const start = ask.start ?? "cards";
  snapshot.view = start === "cards" || start === "room" ? "map" : start;
  snapshot.perspective = (start === "cards" || start === "room" ? start : ask.picture ?? "cards") === "room" ? "3d" : "2d";
  if (ask.room !== undefined) snapshot.spatialLayout = ask.room;
  if (ask.cards !== undefined) snapshot.localLayout = ask.cards;
  if (ask.subject !== undefined) snapshot.selectedNodeId = ask.subject === null ? null : fileOnly(ask.subject, "The subject");
  if (ask.held !== undefined) {
    const items = ask.held.map(heldItem);
    snapshot.pinSet = { entries: items.flatMap(item => item.kind === "pin" ? [item.pin] : []) };
    snapshot.openDirectories = new Set(items.flatMap(item => item.kind === "directory" ? [item.directory] : []));
    if (ask.orderStated) snapshot.retentionOrder = items.map(retainedKey);
  }
  if (ask.to !== undefined) snapshot.destination = ask.to === null ? null : destinationOf(ask.to);
  if (ask.via !== undefined) snapshot.reference = ask.via;
  if (ask.at !== undefined) {
    const stood = parse(ask.at.address);
    if (stood.kind === "folder") throw new Error(`A step of a path is a file or a row: ${ask.at.address}`);
    snapshot.pathStep = { index: ask.at.step, nodeId: stood.path, ...(stood.kind === "row" ? { symbol: stood.name } : {}) };
  }
  if (ask.read !== undefined) snapshot.inspection = ask.read === null ? null : inspectionOf(ask.read);
  if (ask.found !== undefined) {
    const found = ask.found === null ? null : destinationOf(ask.found);
    if (found?.kind === "file" && found.symbol) throw new Error(`What was found is a file or a folder: ${ask.found}`);
    snapshot.discovery = found;
  }
  if (ask.reachFrom !== undefined) snapshot.reachFrom = ask.reachFrom === null ? null : destinationOf(ask.reachFrom);
  if (ask.group !== undefined) snapshot.connectedGroup = ask.group;
  if (ask.when !== undefined) snapshot.commit = ask.when;
  if (ask.display !== undefined) {
    const { code = true, tests = true, assets = true, docs = true, unsupported = true } = ask.display;
    snapshot.filters = { showCode: code, showTests: tests, showAssets: assets, showDocs: docs, showUnsupported: unsupported };
  }
  if (ask.board !== undefined) snapshot.worldMap = boardOf(ask.board);
  if (ask.settings !== undefined) snapshot.layout = ask.settings;
  if (ask.rowsShown !== undefined) {
    snapshot.expandedCards = new Map(Object.entries(ask.rowsShown).map(([card, level]) => [fileOnly(card, "A card"), level]));
  }
  if (ask.popped !== undefined) snapshot.poppedDirectories = new Set(ask.popped.map(address => folderOnly(address, "A popped shell")));
  if (ask.unfolded !== undefined) snapshot.openConnected = new Set(ask.unfolded.map(address => folderOnly(address, "An unfolded folder")));
  if (ask.descriptions !== undefined) snapshot.descriptions = ask.descriptions;
  if (ask.described !== undefined) {
    snapshot.reading = ask.described.map(({ of, open }) => {
      const named = parse(of);
      if (named.kind === "folder") throw new Error(`A description belongs to a file or a row: ${of}`);
      return { nodeId: named.path, ...(named.kind === "row" ? { symbol: named.name } : {}), open };
    });
  }
  if (ask.connections !== undefined) snapshot.showConnections = ask.connections;
  if (ask.authors !== undefined) snapshot.authors = ask.authors;
  return snapshot;
}

/** What today's stored form says, in addresses. Tests call {@link readLink}; this stands apart for this file's own test. */
export function askOf(snapshot: UrlStateSnapshot): LinkRead {
  const picture = snapshot.perspective === "3d" ? "room" : "cards";
  const stated = snapshot.retentionOrder?.length ? snapshot.retentionOrder : undefined;
  const held = { pins: snapshot.pinSet, openDirectories: snapshot.openDirectories, retentionOrder: snapshot.retentionOrder };
  return {
    subject: snapshot.selectedNodeId === null ? null : fileAddress(snapshot.selectedNodeId),
    held: retainedItems(held).map(heldAddress),
    orderStated: stated !== undefined,
    to: snapshot.destination ? destinationAddress(snapshot.destination) : null,
    ...(snapshot.reference !== undefined ? { via: snapshot.reference } : {}),
    ...(snapshot.pathStep ? {
      at: {
        step: snapshot.pathStep.index,
        address: snapshot.pathStep.symbol ? rowAddress(snapshot.pathStep.nodeId, snapshot.pathStep.symbol) : fileAddress(snapshot.pathStep.nodeId)
      }
    } : {}),
    read: snapshot.inspection ? readingOf(snapshot.inspection) : null,
    ...(snapshot.discovery !== undefined ? { found: snapshot.discovery === null ? null : destinationAddress(snapshot.discovery) } : {}),
    reachFrom: snapshot.reachFrom ? destinationAddress(snapshot.reachFrom) : null,
    ...(snapshot.connectedGroup !== undefined ? { group: snapshot.connectedGroup } : {}),
    when: snapshot.commit,
    display: {
      code: snapshot.filters.showCode !== false, tests: snapshot.filters.showTests, assets: snapshot.filters.showAssets,
      docs: snapshot.filters.showDocs !== false, unsupported: snapshot.filters.showUnsupported !== false
    },
    ...(snapshot.worldMap !== undefined ? { board: boardRead(snapshot.worldMap) } : {}),
    start: snapshot.view === "map" ? picture : snapshot.view,
    picture,
    ...(snapshot.localLayout !== undefined ? { cards: snapshot.localLayout } : {}),
    room: snapshot.spatialLayout,
    ...(snapshot.layout !== undefined ? { settings: snapshot.layout } : {}),
    ...(snapshot.expandedCards !== undefined ? { rowsShown: Object.fromEntries([...snapshot.expandedCards].map(([card, level]) => [fileAddress(card), level])) } : {}),
    ...(snapshot.poppedDirectories !== undefined ? { popped: [...snapshot.poppedDirectories].map(folderAddress) } : {}),
    ...(snapshot.openConnected !== undefined ? { unfolded: [...snapshot.openConnected].map(folderAddress) } : {}),
    ...(snapshot.descriptions !== undefined ? { descriptions: snapshot.descriptions } : {}),
    ...(snapshot.reading !== undefined ? {
      described: snapshot.reading.map(choice => ({ of: choice.symbol !== undefined ? rowAddress(choice.nodeId, choice.symbol) : fileAddress(choice.nodeId), open: choice.open }))
    } : {}),
    ...(snapshot.showConnections !== undefined ? { connections: snapshot.showConnections } : {}),
    authors: snapshot.authors,
    place: snapshot.view,
    pins: snapshot.pinSet.entries.map(pinAddress),
    openFolders: [...snapshot.openDirectories].map(folderAddress),
    ...(stated ? { order: stated.map(orderAddress) } : {}),
    fileRead: snapshot.inspection?.kind === "file" ? fileAddress(snapshot.inspection.nodeId) : null,
    readTarget: snapshot.inspection ? readingOf({ ...snapshot.inspection, presentation: undefined }) as ReadTarget : null,
    documentRead: snapshot.inspection?.kind === "bundled-doc" ? snapshot.inspection.path : null
  };
}

// ─── What tests call ───────────────────────────────────────────────

/** The code a link carries for what is asked: what follows `?s=`. */
export function linkCode(ask: LinkAsk = {}): string {
  return compressSnapshot(snapshotOf(ask));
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
  const bare = typeof code === "string" && code.startsWith(VIEW_CODE_PREFIX) ? code.slice(VIEW_CODE_PREFIX.length) : code;
  return askOf(decompressSnapshot(bare));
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

/** The file of each held file or row, in the order the link lists them; a file with two held rows is named twice. */
export function filesHeld(link: LinkRead): string[] {
  return link.pins.map(pin => fileIn(pin)!);
}

/** The key the page gives a held thing wherever it lists what is held: a pin tray row's `data-retained-key`. */
export function heldKey(address: string): string {
  return retainedKey(heldItem(address));
}

/** The words the page shows for a held thing in the pin tray and the search field: a row's name, a file's name as `fileName` gives it, a folder's last part. */
export function heldWords(address: string, fileName: (path: string) => string | undefined): string {
  return describeRetained(heldItem(address), fileName).name;
}

/** The newest thing the page's link states it holds, or nothing when the link states no order. */
export function newestHeld(link: LinkRead): string | null {
  return link.order?.at(-1) ?? null;
}
