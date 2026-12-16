/**
 * What the link command makes: a Format 4 Explorer address for a Local Map view, from the pins, opened directories,
 * subject, perspective, layout (Structure or Flow), path destination, and Display switches a command line names.
 *
 * The address is written by the page's own writer (`packLink`), and the state it encodes is read back by the page's
 * own reader (`readLinkText`), so what the command says a link opens is the exact Format 4 payload the page reads.
 * A name the scan does not hold, an ambiguous or absent symbol, and flags that contradict each other are refused in
 * one line explaining what to do instead.
 *
 * @module
 */
import type { LiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import { addressOfRow, formatAddress, type Address } from "@live-documentation/engine/live-docs/address";
import { symbolName } from "@live-documentation/engine/live-docs/document";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { routeBetween, under, type WalkEnd } from "@live-documentation/engine/live-docs/pathfind";

import { layoutSettingsOf } from "../../../packages/explorer/src/client/layout-presets";
import {
  FILE_KINDS,
  packLink,
  readLinkText,
  type Arrangement,
  type FileKind,
  type Format4Payload,
  type LinkAsk,
  type LinkLook,
  type LinkStart
} from "../../../packages/explorer/src/client/persistence/link-format";
import { getDefaultTuning } from "../../../packages/explorer/src/client/persistence/local-storage";
import { encodeViewCode, extractCompressedFromInput } from "../../../packages/explorer/src/client/persistence/view-code";
import { defaultShowConnections, type ConnectionSurface, type SpatialLayout } from "../../../packages/explorer/src/client/types";
import type { StoredExpansionLevel } from "../../../packages/explorer/src/client/views/localView/unconnected-symbols";
import { optionValue, UsageError } from "../cli";
import { addressOf as thingAddress, addressText, readThing, type Thing } from "../inspect/resolve";

/** A Display switch's state as typed: `shown` or `hidden`. */
type Shown = boolean;

/** What a command line asks the link to show, as typed, before anything is looked up in the scan. */
export interface LinkRequest {
  /** The pins (`--pin`, a file, `file#Symbol`, or `internals:file`) and opened directories (`--open`), oldest first. */
  retained: ReadonlyArray<{ kind: "pin" | "open"; typed: string }>;
  /** The map's subject; defaults to the newest pinned file when not given. */
  subject?: string;
  /** Whether the 3D Local Map is asked for; the 2D map otherwise, as a fresh page opens. */
  threeD: boolean;
  /** The layout (Structure or Flow), applicable in both 2D and 3D. */
  layout?: SpatialLayout;
  /** Let the recipient use their saved layout settings for this visit. */
  withoutTuning?: true;
  /** Directories whose 3D bubbles are popped open (`--pop`), in the Flow layout. */
  popped?: readonly string[];
  /** Include indirect neighbours of the selection in 3D Flow. */
  connectedGroup?: true;
  /** Directories whose files joined to the pins are shown (`--open-connected`). */
  openConnected?: readonly string[];
  /** The end of a path from the newest pin or opened directory: a file, `file#Symbol`, or a directory. */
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

/** The command line, parsed: the request, where the scan is, and how to print. */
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
  /** Print a standalone `ld:...` view code instead of a URL. */
  viewCode?: boolean;
}

const SWITCHES = {
  "--code": "code",
  "--tests": "tests",
  "--assets": "assets",
  "--docs": "docs",
  "--unsupported": "unsupported"
} as const;

const SCAN_TAG = /^[0-9a-f]{8}$/u;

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
 * Builds the Format 4 payload for the view asked, verified against the scan. Throws a {@link UsageError} for anything
 * the page would drop, draw otherwise, or could not show.
 */
export function payloadOf(
  request: LinkRequest,
  graph: LiveDocGraph,
  workspaceRoot: string,
  config: LiveDocumentationConfig,
  scanHash?: string
): Omit<Format4Payload, "v"> {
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
  // A 3D link that names no layout opens as a fresh page does, in Structure.
  const roomArranged: Arrangement = request.threeD ? (request.layout ?? "structure") : "structure";
  if (request.threeD && roomArranged === "structure" && requestedPopped.length > 0) {
    throw new UsageError("--pop opens bubbles in the Flow layout only; add --layout flow, or open folders with --open in the Structure layout.");
  }

  const heldThings: Thing[] = [];
  const heldAddresses: string[] = [];
  const seenHeld = new Set<string>();
  for (const { kind, typed } of request.retained) {
    const thing = kind === "pin"
      ? pinThingOf(typed, graph, workspaceRoot, config)
      : folderThingOf(typed, graph, workspaceRoot, config);
    const key = addressText(thing);
    if (seenHeld.has(key)) {
      throw new UsageError(`${typed} is named twice; name it once.`);
    }
    seenHeld.add(key);
    heldThings.push(thing);
    heldAddresses.push(key);
  }

  const pinThings = heldThings.filter((thing): thing is Extract<Thing, { kind: "file" | "row" | "internals" }> => thing.kind !== "folder");
  for (const pin of pinThings) {
    if (pin.kind !== "file") continue;
    const narrowed = pinThings.find(other => other.path === pin.path && other.kind !== "file");
    if (narrowed) {
      const narrowedLabel = narrowed.kind === "row" ? (narrowed.address?.kind === "row" ? narrowed.address.row : symbolName(narrowed.row)) : "Internals";
      throw new UsageError(`${pin.path} is pinned whole and by its symbol ${narrowedLabel}, which the page cannot hold together: give --pin ${pin.path} for the whole file, or --pin ${addressText(narrowed)}.`);
    }
  }

  const poppedDirs = new Set<string>();
  for (const typed of requestedPopped) {
    const folder = folderThingOf(typed, graph, workspaceRoot, config);
    const key = addressText(folder);
    if (poppedDirs.has(key)) {
      throw new UsageError(`--pop ${typed} is named twice; name it once.`);
    }
    poppedDirs.add(key);
  }

  const unfoldedDirs = new Set<string>();
  for (const typed of request.openConnected ?? []) {
    if (request.threeD) throw new UsageError("--open-connected shows a directory's connected files in the 2D map only; leave out --3d.");
    const folder = folderThingOf(typed, graph, workspaceRoot, config);
    const key = addressText(folder);
    if (unfoldedDirs.has(key)) throw new UsageError(`--open-connected ${typed} is named twice; name it once.`);
    unfoldedDirs.add(key);
  }

  const newestPinFile = pinThings.at(-1)?.path;
  const subjectPath = request.subject === undefined ? newestPinFile : fileOf("--subject", request.subject, graph, workspaceRoot, config);
  const subject = subjectPath !== undefined ? formatAddress({ kind: "file", path: subjectPath }) : undefined;

  const expandedMap = new Map<string, StoredExpansionLevel>();
  for (const { file, level } of request.showSymbols ?? []) {
    const id = fileOf("--show-symbols", file, graph, workspaceRoot, config);
    const key = formatAddress({ kind: "file", path: id });
    if (expandedMap.has(key)) throw new UsageError(`--show-symbols names ${file} twice. Choose one level for that card.`);
    expandedMap.set(key, level);
  }

  let toAddress: string | undefined;
  let at: LinkAsk["at"];
  if (request.to !== undefined) {
    const startThing = [...heldThings].reverse().find(thing => thing.kind !== "internals");
    if (!startThing) {
      throw new UsageError("--to starts from a file, symbol, or directory; pin a file, symbol, or directory as the newest pin.");
    }
    const destThing = destinationThingOf(request.to, graph, workspaceRoot, config);
    toAddress = addressText(destThing);
    if (addressText(startThing) === toAddress) {
      throw new UsageError(`--to ${request.to} is the newest pin, where the path starts, so the path would have one end; name another end.`);
    }
    if (request.step !== undefined) {
      const { steps } = routeBetween(graph, walkEndOf(startThing, graph), walkEndOf(destThing, graph));
      if (!steps.length) throw new UsageError("There is no path to step through between these endpoints.");
      const index = request.step - 1;
      const step = steps[index];
      if (!step) throw new UsageError(`This path has ${steps.length} steps. Give --step 1 through ${steps.length}.`);
      const stepAddress = step.row ? (addressOfRow(graph.files[step.path], step.row) ?? { kind: "file", path: step.path }) : { kind: "file", path: step.path } as Address;
      at = { step: index, address: formatAddress(stepAddress) };
    }
  }

  const openFolders = new Set(heldThings.filter((thing): thing is Extract<Thing, { kind: "folder" }> => thing.kind === "folder").map(thing => thing.path));
  if (request.connectedGroup && (!request.threeD || roomArranged !== "flow" || toAddress !== undefined || openFolders.has(""))) {
    throw new UsageError("--connected requires --3d --layout flow with a file or folder, without --open . or --to.");
  }

  const hidden: FileKind[] = FILE_KINDS.filter(kind => request.display[kind] === false);

  const cardsArranged: Arrangement = toAddress !== undefined ? "flow" : openFolders.size > 0 ? "structure" : "flow";
  const start: LinkStart = request.threeD
    ? { picture: "room", arranged: roomArranged }
    : { picture: "cards", arranged: request.layout ?? cardsArranged };

  const activeSurface: ConnectionSurface = start.picture === "room"
    ? (start.arranged === "structure" ? "3d-structure" : "3d-flow")
    : (start.arranged === "structure" ? "2d-structure" : "2d-flow");

  const ask: LinkAsk = {
    ...(subject !== undefined ? { subject } : {}),
    ...(heldAddresses.length > 0 ? { held: heldAddresses } : {}),
    ...(toAddress !== undefined ? { to: toAddress } : {}),
    ...(at !== undefined ? { at } : {}),
    ...(request.connectedGroup ? { group: true as const } : {}),
    ...(hidden.length > 0 ? { hidden } : {})
  };

  const look: LinkLook = {};
  if (expandedMap.size > 0) {
    look.rows = [...expandedMap.entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([of, show]) => ({ of, show }));
  }
  if (unfoldedDirs.size > 0) look.unfolded = [...unfoldedDirs].sort();
  if (poppedDirs.size > 0) look.popped = [...poppedDirs].sort();
  if (request.connections !== undefined && request.connections !== defaultShowConnections(activeSurface)) {
    look.connections = { map: request.connections };
  }
  if (!request.withoutTuning) {
    look.settings = layoutSettingsOf(getDefaultTuning());
  }

  return {
    ...(scanHash && SCAN_TAG.test(scanHash) ? { scan: scanHash } : {}),
    ask,
    start,
    ...(Object.keys(look).length > 0 ? { look } : {})
  };
}

/** A held thing or destination as an end of the engine's walk. Directory members keep scan order. */
function walkEndOf(thing: Thing, graph: LiveDocGraph): WalkEnd {
  if (thing.kind === "folder") {
    return { kind: "folder", path: thing.path, files: Object.keys(graph.files).filter(id => under(id, thing.path)) };
  }
  if (thing.kind === "row") {
    return { kind: "row", path: thing.path, row: thing.row };
  }
  return { kind: "file", path: thing.path };
}

/** The part of a typed name that is its file or directory: what stands before its first `#`. */
const pathPart = (typed: string): string => (typed.includes("#") ? typed.slice(0, typed.indexOf("#")) : typed);

/** Ensures a row has a unique linkable address in Format 4. */
function requireLinkableRow(thing: Extract<Thing, { kind: "row" }>): Extract<Thing, { kind: "row" }> {
  if (thing.address === undefined) {
    throw new UsageError(`${thing.path} has several rows named ${symbolName(thing.row)} that cannot be told apart. Use the whole file.`);
  }
  return thing;
}

/** A pin as typed: a file, one uniquely addressable symbol it exposes, or `internals:<file>`. */
function pinThingOf(typed: string, graph: LiveDocGraph, workspaceRoot: string, config: LiveDocumentationConfig): Extract<Thing, { kind: "file" | "row" | "internals" }> {
  const thing = readThing(typed, workspaceRoot, config, graph);
  if (!thing) throw notHeld(pathPart(typed));
  if (thing.kind === "folder") {
    throw new UsageError(`${typed} is a directory: open it with --open ${typed}.`);
  }
  return thing.kind === "row" ? requireLinkableRow(thing) : thing;
}

/** An opened directory as typed: one the scan holds a file under, the scan root as `.`. */
function folderThingOf(typed: string, graph: LiveDocGraph, workspaceRoot: string, config: LiveDocumentationConfig): Extract<Thing, { kind: "folder" }> {
  const thing = readThing(typed, workspaceRoot, config, graph);
  if (!thing) throw notHeld(typed);
  if (thing.kind !== "folder") {
    throw new UsageError(`${typed} is a file: pin it with --pin ${typed}.`);
  }
  return thing;
}

/** A file the scan holds, for a subject or a choice about its rows. */
function fileOf(flag: string, typed: string, graph: LiveDocGraph, workspaceRoot: string, config: LiveDocumentationConfig): string {
  const thing = readThing(typed, workspaceRoot, config, graph);
  if (!thing) throw notHeld(pathPart(typed));
  if (thing.kind !== "file") {
    if (flag === "--show-symbols") throw new UsageError("--show-symbols names a file. Use its path without a symbol.");
    throw new UsageError(`--subject names a file; ${thing.kind === "folder" ? `open the directory with --open ${pathPart(typed)}` : `pin the symbol with --pin ${typed}`}.`);
  }
  return thing.path;
}

/** The destination as typed: a file, a uniquely addressable symbol of a file, or a directory. */
function destinationThingOf(typed: string, graph: LiveDocGraph, workspaceRoot: string, config: LiveDocumentationConfig): Extract<Thing, { kind: "file" | "row" | "folder" }> {
  const thing = readThing(typed, workspaceRoot, config, graph);
  if (!thing) throw notHeld(pathPart(typed));
  if (thing.kind === "internals") {
    throw new UsageError(`--to takes a file, a directory or a symbol, and ${addressText(thing)} is what a file does that none of its symbols names. Give the file, ${thing.path}.`);
  }
  return thing.kind === "row" ? requireLinkableRow(thing) : thing;
}

/** The refusal of a name the scan holds nothing at, file or directory. */
function notHeld(typed: string): UsageError {
  return new UsageError(`The Live Documentation scan holds no file or directory at ${typed}: name one by its path from the workspace's root, or run npm run live-documentation:generate if it is new.`);
}

/**
 * The address: a standalone `ld:...` view code when `options.viewCode` is set, or the base given followed by the
 * page's state (`#s=…` for local `file://` HTML snapshots, `/?s=…` for `http(s)://` and site paths). With no base,
 * returns the path and query alone, `/?s=…`.
 */
export function addressOf(payload: Omit<Format4Payload, "v">, base?: string, options?: { viewCode?: boolean }): string {
  const compressed = packLink(payload);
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

/** Reads back the exact Format 4 payload carried by an address or `ld:...` view code using the page's own reader. */
export function stateOf(address: string): Format4Payload {
  const compressed = extractCompressedFromInput(address)
    ?? (address.includes("?") ? new URLSearchParams(address.slice(address.indexOf("?"))).get("s") ?? "" : "");
  const reading = readLinkText(compressed);
  if (!reading.ok) {
    throw new Error(`Generated link could not be read back: ${reading.line}`);
  }
  return reading.payload;
}

export { thingAddress };
