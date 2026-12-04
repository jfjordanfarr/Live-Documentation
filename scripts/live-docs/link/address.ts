/**
 * What the link command makes: the Explorer's address for a Local Map view, from the pins, the opened directories,
 * the subject, the perspective, the 3D layout and Hops, the path's destination and the Display switches a command line
 * names. The address is written by the page's own writer (`compressSnapshot`), and the state it encodes is read back by
 * the page's own reader (`decompressSnapshot`), so that what the command says a link opens is what the page reads from
 * it; nothing of the address's form is kept here. A name the Live Docs do not hold, a symbol its file does not expose,
 * Hops the page would draw at another number and flags that contradict each other are refused, each in one line that
 * says what to do instead, since the page drops an unknown name without a word and a link must not open on nothing.
 *
 * @module
 */
import type { LiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import { symbolName } from "@live-documentation/engine/live-docs/document";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { explorerGraphOf } from "@live-documentation/explorer/shared/graph";

import { LAYOUT_RANGES, layoutSettingsOf } from "../../../packages/explorer/src/client/layout-presets";
import { compressSnapshot, decompressSnapshot, DEFAULT_SNAPSHOT, type UrlStateSnapshot } from "../../../packages/explorer/src/client/persistence/compressed-url-state";
import { getDefaultFilters, getDefaultTuning } from "../../../packages/explorer/src/client/persistence/local-storage";
import type { PathDestination, SpatialLayout } from "../../../packages/explorer/src/client/types";
import { hopsDrawn, leastHopsDrawn } from "../../../packages/explorer/src/client/views/forceGraphScope";
import { retainedItems, retainedKey, type RetainedItem } from "../../../packages/explorer/src/client/views/retained-state";
import { optionValue, UsageError } from "../cli";
import { parseSymbolReference, resolveEnd } from "../inspect/resolve";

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
  /** The 3D layout; Structure, a fresh page's, when not given. */
  layout?: SpatialLayout;
  /** The 3D map's Hops; the fewest the layout draws when not given. */
  hops?: number;
  /** Directories whose 3D bubbles are popped open (`--pop`), in the Flow layout. */
  popped?: readonly string[];
  /** Directories whose files joined to the pins are shown, not the whole directory (`--open-connected`, the hub trial). */
  openConnected?: readonly string[];
  /** The end of a path from the newest pin or opened directory: a file, `file#Symbol` or a directory. */
  to?: string;
  /** The Display switches; each not given is as a fresh page has it. */
  display: { tests?: Shown; assets?: Shown; unsupported?: Shown; relatedDocs?: Shown; citingDocs?: Shown };
}

/** The command line, parsed: the request, where the docs are, and how to print. */
export interface LinkArgs extends LinkRequest {
  help: boolean;
  version: boolean;
  json: boolean;
  workspace?: string;
  configPath?: string;
  root?: string;
  baseLayer?: string;
  extension?: string;
  /** The address the query is printed after, as `http://localhost:8766`; none prints the path and query alone. */
  base?: string;
}

const SWITCHES = {
  "--tests": "tests",
  "--assets": "assets",
  "--unsupported": "unsupported",
  "--related-docs": "relatedDocs",
  "--citing-docs": "citingDocs"
} as const;

const [FEWEST_HOPS, MOST_HOPS] = LAYOUT_RANGES.forceGraph.hops;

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
      case "--config": parsed.configPath = optionValue(args, ++index, current); break;
      case "--root": parsed.root = optionValue(args, ++index, current); break;
      case "--base-layer": parsed.baseLayer = optionValue(args, ++index, current); break;
      case "--extension": parsed.extension = optionValue(args, ++index, current); break;
      case "--pin": retained.push({ kind: "pin", typed: optionValue(args, ++index, current) }); break;
      case "--open": retained.push({ kind: "open", typed: optionValue(args, ++index, current) }); break;
      case "--pop": popped.push(optionValue(args, ++index, current)); break;
      case "--open-connected": openConnected.push(optionValue(args, ++index, current)); break;
      case "--subject": parsed.subject = once(parsed.subject, current, optionValue(args, ++index, current)); break;
      case "--to": parsed.to = once(parsed.to, current, optionValue(args, ++index, current)); break;
      case "--base": parsed.base = once(parsed.base, current, optionValue(args, ++index, current)); break;
      case "--3d": parsed.threeD = true; break;
      case "--layout": {
        const value = optionValue(args, ++index, current).toLowerCase();
        if (value !== "structure" && value !== "flow") {
          throw new UsageError("--layout takes structure or flow.");
        }
        parsed.layout = once(parsed.layout, current, value);
        break;
      }
      case "--hops": {
        const raw = optionValue(args, ++index, current);
        const hops = /^\d+$/u.test(raw) ? Number(raw) : Number.NaN;
        if (!(hops >= FEWEST_HOPS && hops <= MOST_HOPS)) {
          throw new UsageError(`--hops takes a whole number from ${FEWEST_HOPS} to ${MOST_HOPS}, as the page's Hops offers.`);
        }
        parsed.hops = once(parsed.hops, current, hops);
        break;
      }
      case "--tests":
      case "--assets":
      case "--unsupported":
      case "--related-docs":
      case "--citing-docs": {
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
  return parsed;
}

/** An option that takes one value, refused when given twice, since two would contradict each other. */
function once<T>(previous: T | undefined, flag: string, value: T): T {
  if (previous !== undefined) {
    throw new UsageError(`${flag} is given twice; give it once.`);
  }
  return value;
}

/** The Explorer's names for a file the docs hold and its symbols, as the page's bundle carries them. */
interface Holdings {
  /** Each file's symbols as the page names them (`publicSymbols`), by the file's id. */
  symbols: ReadonlyMap<string, readonly string[]>;
}

/**
 * The page's state for the view asked: what the page will read from the link, checked against the docs. Throws a
 * {@link UsageError} for anything the page would drop, draw otherwise or could not show.
 */
export function snapshotOf(request: LinkRequest, graph: LiveDocGraph, workspaceRoot: string, config: LiveDocumentationConfig): UrlStateSnapshot {
  if (request.to !== undefined && request.retained.length === 0) {
    throw new UsageError("--to names the end of a path from the newest pin; give --pin or --open for its start.");
  }
  if (request.retained.length === 0 && request.subject === undefined) {
    throw new UsageError("Name what the link shows: --pin a file or file#Symbol, --open a directory, or --subject a file.");
  }
  const requestedPopped = request.popped ?? [];
  if (!request.threeD) {
    if (request.layout !== undefined || request.hops !== undefined) {
      throw new UsageError(`${request.layout !== undefined ? "--layout" : "--hops"} shapes the 3D map; add --3d, or leave it out for the 2D map.`);
    }
    if (requestedPopped.length > 0) {
      throw new UsageError("--pop opens bubbles in the 3D map only; add --3d, or leave it out for the 2D map.");
    }
    for (const [flag, key] of [["--related-docs", "relatedDocs"], ["--citing-docs", "citingDocs"]] as const) {
      if (request.display[key] === true) {
        throw new UsageError(`${flag} shown draws documents in the 3D map only; add --3d.`);
      }
    }
  }
  // Show Unsupported Files is the 2D map's alone until the 3D answers it, as the page shows the switch in 2D only.
  if (request.threeD && request.display.unsupported === false) {
    throw new UsageError("--unsupported hidden takes unsupported files away in the 2D map only; leave out --3d.");
  }
  // A link that names no layout opens as a fresh page does, in Structure (2026-12-04), so the 3D map's switch from 2D
  // follows the same choice; a 2D link carries it for that press.
  const layout: SpatialLayout = request.layout ?? "structure";
  if (layout === "structure" && requestedPopped.length > 0) {
    throw new UsageError("--pop opens bubbles in the Flow layout only; add --layout flow, or open folders with --open in the Structure layout.");
  }

  // The page's own projection of the docs, which names each file's symbols as the page's pins name them.
  const holdings: Holdings = { symbols: new Map(explorerGraphOf(graph).nodes.map(node => [node.id, node.publicSymbols])) };
  const items: RetainedItem[] = [];
  const keys = new Set<string>();
  for (const { kind, typed } of request.retained) {
    const item: RetainedItem = kind === "pin"
      ? { kind: "pin", pin: pinOf(typed, graph, workspaceRoot, config, holdings) }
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

  const subject = request.subject === undefined ? pins.at(-1)?.nodeId ?? null : subjectOf(request.subject, graph, workspaceRoot, config);

  let destination: PathDestination | null = null;
  if (request.to !== undefined) {
    const start = items.at(-1)!;
    destination = destinationOf(request.to, graph, workspaceRoot, config, holdings);
    if (start.kind === "directory" ? destination.kind === "directory" && destination.directory === start.directory
      : destination.kind === "file" && destination.nodeId === start.pin.nodeId && (destination.symbol ?? "*") === start.pin.symbol) {
      throw new UsageError(`--to ${request.to} is the newest pin, where the path starts, so the path would have one end; name another end.`);
    }
  }

  // The link names every layout setting a fresh page writes for its view (root's ruling of 2026-11-29), the Group
  // Wrappers among them, so the fewest Hops the page draws is known exactly.
  const fresh = getDefaultTuning();
  const wrappers = fresh.forceGraph.groupWrappers;
  const fewest = leastHopsDrawn(wrappers, layout);
  if (request.hops !== undefined && hopsDrawn({ hops: request.hops, groupWrappers: wrappers }, layout) !== request.hops) {
    throw new UsageError(`The ${layout === "structure" ? "Structure" : "Flow"} layout draws at least ${fewest} hop${fewest === 1 ? "" : "s"}, so the page would show ${fewest} for --hops ${request.hops}; give --hops ${fewest} or more, or leave it out.`);
  }

  const cold = getDefaultFilters();
  return {
    ...DEFAULT_SNAPSHOT,
    view: "map",
    perspective: request.threeD ? "3d" : "2d",
    spatialLayout: layout,
    selectedNodeId: subject,
    pinSet: { entries: pins },
    openDirectories: new Set(items.flatMap(item => item.kind === "directory" ? [item.directory] : [])),
    ...(poppedDirs.size > 0 ? { poppedDirectories: poppedDirs } : {}),
    ...(connectedDirs.size > 0 ? { openConnected: connectedDirs } : {}),
    retentionOrder: items.map(retainedKey),
    // Every switch is written, so that the link opens with them as asked whatever the visitor's own say.
    filters: {
      showTests: request.display.tests ?? cold.showTests,
      showAssets: request.display.assets ?? cold.showAssets,
      showUnsupported: request.display.unsupported ?? cold.showUnsupported ?? true,
      showRelatedDocs: request.display.relatedDocs ?? cold.showRelatedDocs ?? false,
      showCitingDocs: request.display.citingDocs ?? cold.showCitingDocs ?? false
    },
    // Every layout setting, as the page writes them (`layoutSettingsOf`) over a fresh page's Tuning, with the Hops asked:
    // so that the link is seen the same on every screen, whatever the visitor saved. It governs the visit only; the
    // visitor's saved Tuning is not changed by it. The palette and the mirror are the viewer's and are not written.
    // Without --hops the fresh page's own choice is written, which a layout that draws more draws at its fewest, so that
    // a press from Structure to Flow shows what it shows on a fresh page (zero, the owner's of 2026-11-27).
    layout: layoutSettingsOf({ ...fresh, forceGraph: { ...fresh.forceGraph, hops: request.hops ?? fresh.forceGraph.hops } }),
    destination
  };
}

/** A pin as typed: a file the docs hold, whole, or one of the symbols it exposes. */
function pinOf(typed: string, graph: LiveDocGraph, workspaceRoot: string, config: LiveDocumentationConfig, holdings: Holdings): { nodeId: string; symbol: string } {
  const reference = parseSymbolReference(typed);
  const end = resolveEnd(reference.path, workspaceRoot, config, graph);
  if (!end) {
    throw notHeld(reference.path);
  }
  if (end.directory !== undefined) {
    throw new UsageError(`${reference.path} is a directory: open it with --open ${reference.path}${reference.symbol === undefined ? "" : ", or pin a file of it"}.`);
  }
  const nodeId = end.label;
  return { nodeId, symbol: reference.symbol === undefined ? "*" : symbolOf(nodeId, reference.symbol, holdings) };
}

/** An opened directory as typed: one the docs hold a file under, the scan root as `.`. */
function directoryOf(typed: string, graph: LiveDocGraph, workspaceRoot: string, config: LiveDocumentationConfig): string {
  const end = resolveEnd(typed, workspaceRoot, config, graph);
  if (!end) {
    throw notHeld(typed);
  }
  if (end.directory === undefined) {
    throw new UsageError(`${typed} is a file: pin it with --pin ${typed}.`);
  }
  return end.directory;
}

/** The subject as typed: a file the docs hold. */
function subjectOf(typed: string, graph: LiveDocGraph, workspaceRoot: string, config: LiveDocumentationConfig): string {
  const reference = parseSymbolReference(typed);
  const end = resolveEnd(reference.path, workspaceRoot, config, graph);
  if (!end) {
    throw notHeld(reference.path);
  }
  if (end.directory !== undefined || reference.symbol !== undefined) {
    throw new UsageError(`--subject names a file; ${end.directory !== undefined ? `open the directory with --open ${reference.path}` : `pin the symbol with --pin ${typed}`}.`);
  }
  return end.label;
}

/** The destination as typed: a file, a symbol of a file, or a directory. */
function destinationOf(typed: string, graph: LiveDocGraph, workspaceRoot: string, config: LiveDocumentationConfig, holdings: Holdings): PathDestination {
  const reference = parseSymbolReference(typed);
  const end = resolveEnd(reference.path, workspaceRoot, config, graph);
  if (!end) {
    throw notHeld(reference.path);
  }
  if (end.directory !== undefined) {
    if (reference.symbol !== undefined) {
      throw new UsageError(`${reference.path} is a directory and has no symbol ${reference.symbol}; name a file of it.`);
    }
    return { kind: "directory", directory: end.directory };
  }
  return reference.symbol === undefined ? { kind: "file", nodeId: end.label }
    : { kind: "file", nodeId: end.label, symbol: symbolOf(end.label, reference.symbol, holdings) };
}

/** The most symbols a refusal lists, so that it stays one line of a bounded length. */
const SYMBOLS_LISTED = 12;

/**
 * A symbol of a file as the page names it: the name typed exactly, or the one symbol whose name without its
 * parenthesised kind (`Widget` for `Widget (interface)`) is the name typed.
 */
function symbolOf(nodeId: string, typed: string, holdings: Holdings): string {
  const names = holdings.symbols.get(nodeId) ?? [];
  if (names.includes(typed)) {
    return typed;
  }
  const bare = names.filter(name => symbolName({ name }) === typed);
  if (bare.length === 1) {
    return bare[0];
  }
  if (bare.length > 1) {
    throw new UsageError(`${nodeId} exposes ${bare.length} symbols named ${typed}: ${bare.join(", ")}; give one in full, as ${nodeId}#${bare[0]}.`);
  }
  if (names.length === 0) {
    throw new UsageError(`${nodeId} exposes no symbol, so ${typed} cannot be pinned; pin the file whole with --pin ${nodeId}.`);
  }
  const listed = names.slice(0, SYMBOLS_LISTED).join(", ");
  const more = names.length > SYMBOLS_LISTED ? `, and ${names.length - SYMBOLS_LISTED} more` : "";
  throw new UsageError(`${nodeId} exposes no symbol ${typed}; it exposes ${listed}${more}.`);
}

/** The refusal of a name the docs hold nothing at, file or directory. */
function notHeld(typed: string): UsageError {
  return new UsageError(`The Live Docs hold no file or directory at ${typed}: name one by its path from the workspace's root, or run npm run live-docs:generate if it is new.`);
}

/**
 * The address: the base given, then the page's query. A base is a web address or a path of the site, with no query or
 * fragment of its own, since the page reads only its own; with none, the path and query alone, `/?s=…`.
 */
export function addressOf(snapshot: UrlStateSnapshot, base?: string): string {
  const query = `?s=${compressSnapshot(snapshot)}`;
  if (base === undefined) {
    return `/${query}`;
  }
  if (!base.startsWith("/")) {
    let url: URL;
    try {
      url = new URL(base);
    } catch {
      throw new UsageError(`--base takes a web address, as http://localhost:8766, or a path of the site, as /samples/estate/; ${base} is neither.`);
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new UsageError(`--base takes an http or https address, since the page must be served: ${base} is not one.`);
    }
  }
  if (/[?#]/u.test(base)) {
    throw new UsageError(`--base is the address before the page's query; ${base} carries a query or fragment of its own, which the page would not read: leave it off.`);
  }
  return `${base.replace(/\/+$/u, "")}/${query}`;
}

/** The view an address opens, as the page reads it back from the address: the `--json` answer's `state`. */
export interface LinkState {
  perspective: "2d" | "3d";
  /** The 3D layout, or null in 2D. */
  layout: SpatialLayout | null;
  /** The Hops the page draws, or null in 2D. */
  hops: number | null;
  /** The map's subject, or null when there is none. */
  subject: string | null;
  /** The pin tray's rows, oldest first, as the page counts its pins: files, symbols of files and opened directories. */
  pins: Array<{ file: string; symbol?: string } | { directory: string }>;
  /** The end of the path asked from the newest pin, or null. */
  destination: { file: string; symbol?: string } | { directory: string } | null;
  /** The 3D bubbles popped open, in path order; omitted when none. */
  popped?: string[];
  /** The directories whose connected files are shown (Open Connected, the hub trial), in path order; omitted when none. */
  openConnected?: string[];
  /** The Display switches. */
  display: { tests: boolean; assets: boolean; unsupported: boolean; relatedDocs: boolean; citingDocs: boolean };
}

/** The view an address opens, read back from its query by the page's own reader. */
export function stateOf(address: string): LinkState {
  const query = address.slice(address.indexOf("?"));
  const snapshot = decompressSnapshot(new URLSearchParams(query).get("s") ?? "");
  const threeD = snapshot.perspective === "3d";
  const tuning = getDefaultTuning().forceGraph;
  const pins = retainedItems({ pins: snapshot.pinSet, openDirectories: snapshot.openDirectories, retentionOrder: snapshot.retentionOrder })
    .map(item => item.kind === "directory" ? { directory: item.directory }
      : item.pin.symbol === "*" ? { file: item.pin.nodeId } : { file: item.pin.nodeId, symbol: item.pin.symbol });
  const destination = snapshot.destination?.kind === "directory" ? { directory: snapshot.destination.directory }
    : snapshot.destination ? { file: snapshot.destination.nodeId, ...(snapshot.destination.symbol ? { symbol: snapshot.destination.symbol } : {}) } : null;
  const popped = threeD && snapshot.poppedDirectories?.size ? [...snapshot.poppedDirectories].sort() : undefined;
  return {
    perspective: snapshot.perspective,
    layout: threeD ? snapshot.spatialLayout : null,
    hops: threeD ? hopsDrawn({ hops: snapshot.layout?.forceGraph?.hops ?? tuning.hops, groupWrappers: snapshot.layout?.forceGraph?.groupWrappers ?? tuning.groupWrappers }, snapshot.spatialLayout) : null,
    subject: snapshot.selectedNodeId,
    pins,
    destination,
    ...(popped ? { popped } : {}),
    ...(snapshot.openConnected?.size ? { openConnected: [...snapshot.openConnected].sort() } : {}),
    display: {
      tests: snapshot.filters.showTests,
      assets: snapshot.filters.showAssets,
      unsupported: snapshot.filters.showUnsupported !== false,
      relatedDocs: snapshot.filters.showRelatedDocs ?? false,
      citingDocs: snapshot.filters.showCitingDocs ?? false
    }
  };
}
