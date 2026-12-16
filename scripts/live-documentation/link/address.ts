/**
 * What the link command makes: the Explorer's address for a Local Map view, from the pins, the opened directories,
 * the subject, the perspective, the layout (Structure or Flow), the path's destination and the Display switches a
 * command line names. The address is written by the page's own writer (`compressSnapshot`), and the state it encodes
 * is read back by the page's own reader (`decompressSnapshot`), so that what the command says a link opens is what the
 * page reads from it; nothing of the address's form is kept here. A name the Live Docs do not hold, a symbol its file
 * does not expose and flags that contradict each other are refused, each in one line that says what to do instead,
 * since the page drops an unknown name without a word and a link must not open on nothing.
 *
 * @module
 */
import type { LiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { routeBetween, under, type WalkEnd } from "@live-documentation/engine/live-docs/pathfind";

import { layoutSettingsOf } from "../../../packages/explorer/src/client/layout-presets";
import { compressSnapshot, decompressSnapshot, DEFAULT_SNAPSHOT, type UrlStateSnapshot } from "../../../packages/explorer/src/client/persistence/compressed-url-state";
import { getDefaultFilters, getDefaultTuning } from "../../../packages/explorer/src/client/persistence/local-storage";
import { encodeViewCode, extractCompressedFromInput } from "../../../packages/explorer/src/client/persistence/view-code";
import type { DirectoryLayout, PathDestination, SpatialLayout } from "../../../packages/explorer/src/client/types";
import type { StoredExpansionLevel } from "../../../packages/explorer/src/client/views/localView/unconnected-symbols";
import { INTERNAL_SYMBOL } from "../../../packages/explorer/src/client/views/pin-state";
import { retainedItems, retainedKey, type RetainedItem } from "../../../packages/explorer/src/client/views/retained-state";
import { optionValue, UsageError } from "../cli";
import { addressText, readThing, type Thing } from "../inspect/resolve";

/** A Display switch's state as typed: `shown` or `hidden`. */
type Shown = boolean;

/** What a command line asks the link to show, as typed, before anything is looked up in the docs. */
export interface LinkRequest {
  /** The pins (`--pin`, a file or `file#Symbol`) and the opened directories (`--open`), in the order given: the last is the newest. */
  retained: ReadonlyArray<{ kind: "pin" | "open"; typed: string }>;
  /** The map's subject; the newest pinned file when not given. */
  subject?: string;
  /** Whether the 3D Local Map is asked for; the 2D map otherwise, as a fresh page opens. */
  threeD: boolean;
  /** The layout (Structure or Flow), applicable in both 2D and 3D. */
  layout?: SpatialLayout;
  /** Let the recipient use their saved layout settings in that layout. */
  withoutTuning?: true;
  /** Directories whose 3D bubbles are popped open (`--pop`), in the Flow layout. */
  popped?: readonly string[];
  /** Include indirect neighbours of the selection in 3D Flow. */
  connectedGroup?: true;
  /** Directories whose files joined to the pins are shown, not the whole directory (`--open-connected`, the hub trial). */
  openConnected?: readonly string[];
  /** The end of a path from the newest pin or opened directory: a file, `file#Symbol` or a directory. */
  to?: string;
  /** A position in the path report, counting its start as 1. */
  step?: number;
  /** Expand rows on cards the 2D map draws, without adding pins. */
  showSymbols?: Array<{ file: string; level: StoredExpansionLevel }>;
  /** Whether resting connections (`Show connections`) are shown or hidden; omitted uses the active surface's default. */
  connections?: Shown;
  /** The Display switches; each not given is as a fresh page has it. */
  display: { code?: Shown; tests?: Shown; assets?: Shown; docs?: Shown; unsupported?: Shown };
}

/** The command line, parsed: the request, where the docs are, and how to print. */
export interface LinkArgs extends LinkRequest {
  help: boolean;
  version: boolean;
  json: boolean;
  workspace?: string;
  fromStoredForm?: string;
  configPath?: string;
  root?: string;
  /** The address the query or fragment follows, as `http://localhost:8766` or `file:///tmp/share.html`; none prints the path and query alone. */
  base?: string;
  /** Print a standalone `ld:...` view code (for offline files, SharePoint, or pasting into the Explorer search bar) instead of a URL. */
  viewCode?: boolean;
}

const SWITCHES = {
  "--code": "code",
  "--tests": "tests",
  "--assets": "assets",
  "--docs": "docs",
  "--unsupported": "unsupported"
} as const;

/** Parses the command line, refusing an option it does not know and a value an option does not take, in one line. */
export function parseLinkArgs(argv: readonly string[]): LinkArgs {
  const args = [...argv];
  const parsed: LinkArgs = { help: false, version: false, json: false, retained: [], popped: [], threeD: false, display: {} };
  const retained: Array<{ kind: "pin" | "open"; typed: string }> = [];
  const popped: string[] = [];
  const openConnected: string[] = [];
  for (let index = 0; index < args.length; index += 1) {
    const current = args[index];
    switch (current) {
      case "-h":
      case "--help": parsed.help = true; break;
      case "-v":
      case "--version": parsed.version = true; break;
      case "--json": parsed.json = true; break;
      case "--workspace": parsed.workspace = optionValue(args, ++index, current); break;
      case "--from-stored-form": parsed.fromStoredForm = optionValue(args, ++index, current); break;
      case "--config": parsed.configPath = optionValue(args, ++index, current); break;
      case "--root": parsed.root = optionValue(args, ++index, current); break;
      case "--pin": retained.push({ kind: "pin", typed: optionValue(args, ++index, current) }); break;
      case "--open": retained.push({ kind: "open", typed: optionValue(args, ++index, current) }); break;
      case "--pop": popped.push(optionValue(args, ++index, current)); break;
      case "--open-connected": openConnected.push(optionValue(args, ++index, current)); break;
      case "--subject": parsed.subject = once(parsed.subject, current, optionValue(args, ++index, current)); break;
      case "--to": parsed.to = once(parsed.to, current, optionValue(args, ++index, current)); break;
      case "--step": {
        const raw = optionValue(args, ++index, current);
        const step = Number(raw);
        if (!/^\d+$/u.test(raw) || !Number.isSafeInteger(step) || step < 1) {
          throw new UsageError("--step takes a positive integer. The path starts at 1.");
        }
        parsed.step = once(parsed.step, current, step);
        break;
      }
      case "--show-symbols": {
        const level = optionValue(args, ++index, current);
        if (level !== "connected" && level !== "all") {
          throw new UsageError("--show-symbols takes connected or all followed by a file.");
        }
        (parsed.showSymbols ??= []).push({ level, file: optionValue(args, ++index, current) });
        break;
      }
      case "--base": parsed.base = once(parsed.base, current, optionValue(args, ++index, current)); break;
      case "--view-code": parsed.viewCode = true; break;
      case "--connected": parsed.connectedGroup = true; break;
      case "--without-tuning": parsed.withoutTuning = true; break;
      case "--3d": parsed.threeD = true; break;
      case "--layout": {
        const value = optionValue(args, ++index, current).toLowerCase();
        if (value !== "structure" && value !== "flow") {
          throw new UsageError("--layout takes structure or flow.");
        }
        parsed.layout = once(parsed.layout, current, value);
        break;
      }
      case "--connections": {
        const value = optionValue(args, ++index, current).toLowerCase();
        if (value !== "shown" && value !== "hidden") {
          throw new UsageError("--connections takes shown or hidden.");
        }
        parsed.connections = once(parsed.connections, current, value === "shown");
        break;
      }
      case "--code":
      case "--tests":
      case "--assets":
      case "--docs":
      case "--unsupported": {
        const value = optionValue(args, ++index, current).toLowerCase();
        if (value !== "shown" && value !== "hidden") {
          throw new UsageError(`${current} takes shown or hidden.`);
        }
        const key = SWITCHES[current];
        parsed.display[key] = once(parsed.display[key], current, value === "shown");
        break;
      }
      default:
        throw new UsageError(current.startsWith("-") ? `${current} is not an option.` : `${current} is not an option; pin a file with --pin.`);
    }
  }
  parsed.retained = retained;
  parsed.popped = popped;
  if (openConnected.length) parsed.openConnected = openConnected;
  if (!parsed.help && !parsed.version && parsed.fromStoredForm !== undefined && parsed.root !== undefined) {
    throw new UsageError("--from-stored-form carries its own document location and cannot be combined with --root.");
  }
  if (!parsed.help && !parsed.version && parsed.viewCode && parsed.base !== undefined) {
    throw new UsageError("--view-code prints a standalone ld:... code and cannot be combined with --base.");
  }
  return parsed;
}

/** An option that takes one value, refused when given twice, since two would contradict each other. */
function once<T>(previous: T | undefined, flag: string, value: T): T {
  if (previous !== undefined) {
    throw new UsageError(`${flag} is given twice; give it once.`);
  }
  return value;
}

/**
 * The page's state for the view asked: what the page will read from the link, checked against the docs. Throws a
 * {@link UsageError} for anything the page would drop, draw otherwise or could not show.
 */
export function snapshotOf(request: LinkRequest, graph: LiveDocGraph, workspaceRoot: string, config: LiveDocumentationConfig): UrlStateSnapshot {
  if (request.to !== undefined && request.retained.length === 0) {
    throw new UsageError("--to names the end of a path from the newest pin; give --pin or --open for its start.");
  }
  if (request.step !== undefined && request.to === undefined) {
    throw new UsageError("--step requires a path. Give its destination with --to.");
  }
  if (request.retained.length === 0 && request.subject === undefined) {
    throw new UsageError("Name what the link shows: --pin a file or file#Symbol, --open a directory, or --subject a file.");
  }
  const requestedPopped = request.popped ?? [];
  if (!request.threeD) {
    if (request.to !== undefined && request.layout === "structure") {
      throw new UsageError("--layout structure is unavailable with --to; paths always stand in flow order.");
    }
    if (requestedPopped.length > 0) {
      throw new UsageError("--pop opens bubbles in the 3D map only; add --3d, or leave it out for the 2D map.");
    }
  }
  // A 3D link that names no layout opens as a fresh page does, in Structure (2026-12-04).
  const spatialLayout: SpatialLayout = request.threeD ? (request.layout ?? "structure") : "structure";
  if (request.threeD && spatialLayout === "structure" && requestedPopped.length > 0) {
    throw new UsageError("--pop opens bubbles in the Flow layout only; add --layout flow, or open folders with --open in the Structure layout.");
  }

  const items: RetainedItem[] = [];
  const keys = new Set<string>();
  for (const { kind, typed } of request.retained) {
    const item: RetainedItem = kind === "pin"
      ? { kind: "pin", pin: pinOf(typed, graph, workspaceRoot, config) }
      : { kind: "directory", directory: directoryOf(typed, graph, workspaceRoot, config) };
    const key = retainedKey(item);
    if (keys.has(key)) {
      throw new UsageError(`${typed} is named twice; name it once.`);
    }
    keys.add(key);
    items.push(item);
  }
  const pins = items.flatMap(item => item.kind === "pin" ? [item.pin] : []);
  for (const pin of pins) {
    const narrowed = pins.find(other => other.nodeId === pin.nodeId && other.symbol !== "*");
    if (pin.symbol === "*" && narrowed) {
      throw new UsageError(`${pin.nodeId} is pinned whole and by its symbol ${narrowed.symbol}, which the page cannot hold together: give --pin ${pin.nodeId} for the whole file, or --pin ${pin.nodeId}#${narrowed.symbol}.`);
    }
  }

  const poppedDirs = new Set<string>();
  for (const typed of requestedPopped) {
    const dir = directoryOf(typed, graph, workspaceRoot, config);
    if (poppedDirs.has(dir)) {
      throw new UsageError(`--pop ${typed} is named twice; name it once.`);
    }
    poppedDirs.add(dir);
  }
  // Open Connected is the hub trial's second act on a directory, the 2D map's alone.
  const connectedDirs = new Set<string>();
  for (const typed of request.openConnected ?? []) {
    if (request.threeD) throw new UsageError("--open-connected shows a directory's connected files in the 2D map only; leave out --3d.");
    const dir = directoryOf(typed, graph, workspaceRoot, config);
    if (connectedDirs.has(dir)) throw new UsageError(`--open-connected ${typed} is named twice; name it once.`);
    connectedDirs.add(dir);
  }

  const subject = request.subject === undefined ? pins.at(-1)?.nodeId ?? null : fileOf("--subject", request.subject, graph, workspaceRoot, config);
  const expandedCards = new Map<string, StoredExpansionLevel>();
  for (const { file, level } of request.showSymbols ?? []) {
    const id = fileOf("--show-symbols", file, graph, workspaceRoot, config);
    if (expandedCards.has(id)) throw new UsageError(`--show-symbols names ${file} twice. Choose one level for that card.`);
    expandedCards.set(id, level);
  }

  let destination: PathDestination | null = null;
  let pathStep: UrlStateSnapshot["pathStep"];
  if (request.to !== undefined) {
    const start = items.at(-1)!;
    destination = destinationOf(request.to, graph, workspaceRoot, config);
    if (start.kind === "directory" ? destination.kind === "directory" && destination.directory === start.directory
      : destination.kind === "file" && destination.nodeId === start.pin.nodeId && (destination.symbol ?? "*") === start.pin.symbol) {
      throw new UsageError(`--to ${request.to} is the newest pin, where the path starts, so the path would have one end; name another end.`);
    }
    if (request.step !== undefined) {
      const { steps } = routeBetween(graph, pathEnd(start, graph), pathEnd(destination, graph));
      if (!steps.length) throw new UsageError("There is no path to step through between these endpoints.");
      const index = request.step - 1;
      const step = steps[index];
      if (!step) throw new UsageError(`This path has ${steps.length} steps. Give --step 1 through ${steps.length}.`);
      pathStep = { index, nodeId: step.path, ...(step.row ? { symbol: step.row.name } : {}) };
    }
  }

  const cold = getDefaultFilters();
  const openDirectories = new Set(items.flatMap(item => item.kind === "directory" ? [item.directory] : []));
  if (request.connectedGroup && (spatialLayout !== "flow" || destination || openDirectories.has(""))) {
    throw new UsageError("--connected requires --3d --layout flow with a file or folder, without --open . or --to.");
  }
  const defaultLocalLayout: DirectoryLayout = destination ? "flow" : openDirectories.size > 0 ? "structure" : "flow";
  const localLayout: DirectoryLayout | undefined = request.threeD ? undefined : (request.layout ?? defaultLocalLayout);
  return {
    ...DEFAULT_SNAPSHOT,
    view: "map",
    perspective: request.threeD ? "3d" : "2d",
    spatialLayout,
    ...(localLayout ? { localLayout } : {}),
    selectedNodeId: subject,
    pinSet: { entries: pins },
    openDirectories,
    ...(poppedDirs.size > 0 ? { poppedDirectories: poppedDirs } : {}),
    ...(request.connectedGroup ? { connectedGroup: true } : {}),
    ...(connectedDirs.size > 0 ? { openConnected: connectedDirs } : {}),
    ...(expandedCards.size ? { expandedCards } : {}),
    ...(request.connections !== undefined ? { showConnections: request.connections } : {}),
    ...(pathStep ? { pathStep } : {}),
    retentionOrder: items.map(retainedKey),
    // Every switch is written, so that the link opens with them as asked whatever the visitor's own say.
    filters: {
      showCode: request.display.code ?? cold.showCode ?? true,
      showTests: request.display.tests ?? cold.showTests,
      showAssets: request.display.assets ?? cold.showAssets,
      showDocs: request.display.docs ?? cold.showDocs ?? true,
      showUnsupported: request.display.unsupported ?? cold.showUnsupported ?? true
    },
    // Even the defaults are an explicit choice. Omit only when the sender asks.
    ...(request.withoutTuning ? {} : { layout: layoutSettingsOf(getDefaultTuning()) }),
    destination
  };
}

/**
 * A pin, an opened directory or a destination as an end of the engine's walk. Directory members keep scan order, as
 * the map does, so ties start at the same file. A link holds a row by its heading until the link holds addresses: the
 * row is the one of its file with exactly that heading.
 */
function pathEnd(item: RetainedItem | PathDestination, graph: LiveDocGraph): WalkEnd {
  if (item.kind === "directory") return { kind: "folder", path: item.directory, files: Object.keys(graph.files).filter(id => under(id, item.directory)) };
  const { nodeId, symbol } = item.kind === "pin" ? item.pin : item;
  if (symbol === undefined || symbol === "*") return { kind: "file", path: nodeId };
  const headed = graph.files[nodeId]?.symbols.filter(row => row.name === symbol) ?? [];
  return { kind: "row", path: nodeId, ...(headed.length === 1 ? { row: headed[0] } : {}) };
}

/** The part of a typed name that is its file or directory: what stands before its first `#`. */
const pathPart = (typed: string): string => (typed.includes("#") ? typed.slice(0, typed.indexOf("#")) : typed);

/**
 * The heading a link holds a row by. Today's link stores a row's heading, not its address, so a row is linkable only
 * while no other row of its file has the same heading; that limit is the link's, and goes when the link holds
 * addresses.
 */
function headingOf(thing: Extract<Thing, { kind: "row" }>, graph: LiveDocGraph): string {
  const heading = thing.row.name;
  if (graph.files[thing.path].symbols.some(row => row !== thing.row && row.name === heading)) {
    throw new UsageError(`${thing.path} has several rows headed ${heading}. Use the whole file.`);
  }
  return heading;
}

/** A pin as typed: a file the docs hold, whole, one of the symbols it exposes, or what none of its symbols names. */
function pinOf(typed: string, graph: LiveDocGraph, workspaceRoot: string, config: LiveDocumentationConfig): { nodeId: string; symbol: string } {
  const thing = readThing(typed, workspaceRoot, config, graph);
  if (!thing) {
    throw notHeld(pathPart(typed));
  }
  if (thing.kind === "folder") {
    throw new UsageError(`${typed} is a directory: open it with --open ${typed}.`);
  }
  if (thing.kind === "internals") return { nodeId: thing.path, symbol: INTERNAL_SYMBOL };
  return { nodeId: thing.path, symbol: thing.kind === "row" ? headingOf(thing, graph) : "*" };
}

/** An opened directory as typed: one the docs hold a file under, the scan root as `.`. */
function directoryOf(typed: string, graph: LiveDocGraph, workspaceRoot: string, config: LiveDocumentationConfig): string {
  const thing = readThing(typed, workspaceRoot, config, graph);
  if (!thing) {
    throw notHeld(typed);
  }
  if (thing.kind !== "folder") {
    throw new UsageError(`${typed} is a file: pin it with --pin ${typed}.`);
  }
  return thing.path;
}

/** A file the scan holds, for a subject or a choice about its rows. */
function fileOf(flag: string, typed: string, graph: LiveDocGraph, workspaceRoot: string, config: LiveDocumentationConfig): string {
  const thing = readThing(typed, workspaceRoot, config, graph);
  if (!thing) {
    throw notHeld(pathPart(typed));
  }
  if (thing.kind !== "file") {
    if (flag === "--show-symbols") throw new UsageError("--show-symbols names a file. Use its path without a symbol.");
    throw new UsageError(`--subject names a file; ${thing.kind === "folder" ? `open the directory with --open ${pathPart(typed)}` : `pin the symbol with --pin ${typed}`}.`);
  }
  return thing.path;
}

/** The destination as typed: a file, a symbol of a file, or a directory. */
function destinationOf(typed: string, graph: LiveDocGraph, workspaceRoot: string, config: LiveDocumentationConfig): PathDestination {
  const thing = readThing(typed, workspaceRoot, config, graph);
  if (!thing) throw notHeld(pathPart(typed));
  if (thing.kind === "folder") return { kind: "directory", directory: thing.path };
  if (thing.kind === "internals") {
    throw new UsageError(`--to takes a file, a directory or a symbol, and ${addressText(thing)} is what a file does that none of its symbols names. Give the file, ${thing.path}.`);
  }
  return thing.kind === "row" ? { kind: "file", nodeId: thing.path, symbol: headingOf(thing, graph) } : { kind: "file", nodeId: thing.path };
}

/** The refusal of a name the docs hold nothing at, file or directory. */
function notHeld(typed: string): UsageError {
  return new UsageError(`The Live Documentation scan holds no file or directory at ${typed}: name one by its path from the workspace's root, or run npm run live-documentation:generate if it is new.`);
}

/**
 * The address: a standalone `ld:...` view code when `options.viewCode` is set, or the base given followed by the
 * page's state (`#s=…` for local `file://` HTML snapshots, `/?s=…` for `http(s)://` and site paths). With no base,
 * returns the path and query alone, `/?s=…`.
 */
export function addressOf(snapshot: UrlStateSnapshot, base?: string, options?: { viewCode?: boolean }): string {
  const compressed = compressSnapshot(snapshot);
  if (options?.viewCode) {
    if (base !== undefined) {
      throw new UsageError("--view-code prints a standalone ld:... code and cannot be combined with --base.");
    }
    return encodeViewCode(compressed);
  }
  const query = `?s=${compressed}`;
  if (base === undefined) {
    return `/${query}`;
  }
  let protocol: string | undefined;
  if (!base.startsWith("/")) {
    let url: URL;
    try {
      url = new URL(base);
    } catch {
      throw new UsageError(`--base takes a web address (http:// or https://), a local file URL (file:///...), or a path of the site (/samples/estate/); ${base} is none of those.`);
    }
    protocol = url.protocol;
    if (protocol !== "http:" && protocol !== "https:" && protocol !== "file:") {
      throw new UsageError(`--base takes an http, https, or file address: ${base} is not one.`);
    }
  }
  if (/[?#]/u.test(base)) {
    throw new UsageError(`--base is the address before the page's query; ${base} carries a query or fragment of its own, which the page would not read: leave it off.`);
  }
  if (protocol === "file:") {
    return `${base}#s=${compressed}`;
  }
  return `${base.replace(/\/+$/u, "")}/${query}`;
}

/** The view an address opens, as the page reads it back from the address: the `--json` answer's `state`. */
export interface LinkState {
  perspective: "2d" | "3d";
  /** The active layout (Structure or Flow) for the chosen perspective. */
  layout: SpatialLayout;
  /** The map's subject, or null when there is none. */
  subject: string | null;
  /** The pin tray's rows, oldest first, as the page counts its pins: files, symbols of files and opened directories. */
  pins: Array<{ file: string; symbol?: string } | { directory: string }>;
  /** The end of the path asked from the newest pin, or null. */
  destination: { file: string; symbol?: string } | { directory: string } | null;
  /** The requested step, from 1, and the file and row the recipient will check there. */
  step?: { number: number; file: string; symbol?: string };
  expandedCards?: Record<string, StoredExpansionLevel>;
  /** The 3D bubbles popped open, in path order; omitted when none. */
  popped?: string[];
  connectedGroup?: true;
  /** The directories whose connected files are shown (Open Connected, the hub trial), in path order; omitted when none. */
  openConnected?: string[];
  /** Explicit resting connection visibility (`Show connections`) when overriding the active surface's default. */
  connections?: boolean;
  /** The Display switches. */
  display: { code: boolean; tests: boolean; assets: boolean; docs: boolean; unsupported: boolean };
}

/** The view an address or `ld:...` view code opens, read back by the page's own reader. */
export function stateOf(address: string): LinkState {
  const compressed = extractCompressedFromInput(address)
    ?? (address.includes("?") ? new URLSearchParams(address.slice(address.indexOf("?"))).get("s") ?? "" : "");
  const snapshot = decompressSnapshot(compressed);
  const threeD = snapshot.perspective === "3d";
  const pins = retainedItems({ pins: snapshot.pinSet, openDirectories: snapshot.openDirectories, retentionOrder: snapshot.retentionOrder })
    .map(item => item.kind === "directory" ? { directory: item.directory }
      : item.pin.symbol === "*" ? { file: item.pin.nodeId } : { file: item.pin.nodeId, symbol: item.pin.symbol });
  const destination = snapshot.destination?.kind === "directory" ? { directory: snapshot.destination.directory }
    : snapshot.destination ? { file: snapshot.destination.nodeId, ...(snapshot.destination.symbol ? { symbol: snapshot.destination.symbol } : {}) } : null;
  const popped = threeD && snapshot.poppedDirectories?.size ? [...snapshot.poppedDirectories].sort() : undefined;
  const step = snapshot.pathStep;
  const localLayout: DirectoryLayout = snapshot.localLayout ?? snapshot.layout?.localMap?.directoryLayout
    ?? (snapshot.destination ? "flow" : snapshot.openDirectories.size > 0 ? "structure" : "flow");
  return {
    perspective: snapshot.perspective,
    layout: threeD ? snapshot.spatialLayout : localLayout,
    subject: snapshot.selectedNodeId,
    pins,
    destination,
    ...(step ? { step: { number: step.index + 1, file: step.nodeId, ...(step.symbol ? { symbol: step.symbol } : {}) } } : {}),
    ...(snapshot.expandedCards ? { expandedCards: Object.fromEntries(snapshot.expandedCards) } : {}),
    ...(popped ? { popped } : {}),
    ...(snapshot.connectedGroup ? { connectedGroup: true } : {}),
    ...(snapshot.openConnected?.size ? { openConnected: [...snapshot.openConnected].sort() } : {}),
    ...(snapshot.showConnections !== undefined ? { connections: snapshot.showConnections } : {}),
    display: {
      code: snapshot.filters.showCode !== false,
      tests: snapshot.filters.showTests,
      assets: snapshot.filters.showAssets,
      docs: snapshot.filters.showDocs !== false,
      unsupported: snapshot.filters.showUnsupported !== false
    }
  };
}
