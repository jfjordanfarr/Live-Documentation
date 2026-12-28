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
import type { BoardGraph } from "@live-documentation/engine/live-docs/boardGraph";
import { symbolName } from "@live-documentation/engine/live-docs/document";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { routeBetween, under, type WalkEnd } from "@live-documentation/engine/live-docs/pathfind";
import { tellPath } from "@live-documentation/engine/live-docs/story";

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
import type { SpatialLayout } from "../../../packages/explorer/src/client/types";
import { sheetKey, sheetOf } from "../../../packages/explorer/src/client/views/localView/sheets";
import { explorerGraphOf } from "../../../packages/explorer/src/shared/graph";
import { optionValue, scanCommand, UsageError } from "../cli";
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
  /** The 3D map's layout, Structure or Flow. The 2D map has none to choose: it is arranged by what is pinned. */
  layout?: SpatialLayout;
  /** Let the recipient use their saved layout settings for this visit. */
  withoutTuning?: true;
  /** Directories whose 3D bubbles are popped open (`--pop`), in the Flow layout. */
  popped?: readonly string[];
  /** Include indirect neighbours of the selection in 3D Flow. */
  connectedGroup?: true;
  /** The end of a path from the newest pin or opened directory: a file, `file#Symbol`, or a directory. */
  to?: string;
  /** A position in the path report or in a story, counting the first as 1. */
  step?: number;
  /** A story of the board, by its title, with how many steps the board gives it. */
  story?: { title: string; steps: number };
  /** Tell the path to `to` step by step, over the board where one says what a system is. */
  told?: true;
  onBoard?: BoardGraph;
  /** Names opened into what they are made of (`--made-of`): `file#Symbol`, or `file#Symbol/part/part` to go on into a part. */
  madeOf?: readonly string[];
  /** Omission leaves the recipient's own Show connections setting in effect. */
  connections?: Shown;
  /** The authors' words on the cards. */
  words?: Shown;
  /** The board by night or by day, and with it the light in its maps; omission leaves the recipient's own. */
  darkBoard?: boolean;
  /** The Display switches; each not given is as a fresh page has it. */
  display: { code?: Shown; tests?: Shown; assets?: Shown; docs?: Shown; unsupported?: Shown };
}

/** The command line, parsed: the request, where the scan is, and how to print. */
export interface LinkArgs extends LinkRequest {
  /** A story's title (`--story`), to be looked up on the board named by `--board` or by the configuration. */
  storyTitle?: string;
  board?: string;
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
  const madeOf: string[] = [];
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
      case "--made-of": madeOf.push(optionValue(args, ++index, current)); break;
      case "--subject": parsed.subject = once(parsed.subject, current, optionValue(args, ++index, current)); break;
      case "--to": parsed.to = once(parsed.to, current, optionValue(args, ++index, current)); break;
      case "--step": {
        const raw = optionValue(args, ++index, current);
        const step = Number(raw);
        if (!/^\d+$/u.test(raw) || !Number.isSafeInteger(step) || step < 1) {
          throw new UsageError("--step takes a positive integer. A path or a story starts at 1.");
        }
        parsed.step = once(parsed.step, current, step);
        break;
      }
      case "--story": parsed.storyTitle = once(parsed.storyTitle, current, optionValue(args, ++index, current)); break;
      case "--board": parsed.board = once(parsed.board, current, optionValue(args, ++index, current)); break;
      case "--base": parsed.base = once(parsed.base, current, optionValue(args, ++index, current)); break;
      case "--view-code": parsed.viewCode = true; break;
      case "--connected": parsed.connectedGroup = true; break;
      case "--told": parsed.told = true; break;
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
      case "--connections":
      case "--words": {
        const value = optionValue(args, ++index, current).toLowerCase();
        if (value !== "shown" && value !== "hidden") {
          throw new UsageError(`${current} takes shown or hidden.`);
        }
        const key = current === "--words" ? "words" : "connections";
        parsed[key] = once(parsed[key], current, value === "shown");
        break;
      }
      case "--dark-board": {
        const value = optionValue(args, ++index, current).toLowerCase();
        if (value !== "on" && value !== "off") throw new UsageError("--dark-board takes on or off.");
        parsed.darkBoard = once(parsed.darkBoard, current, value === "on");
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
  if (madeOf.length) parsed.madeOf = madeOf;
  if (!parsed.help && !parsed.version && parsed.fromStoredForm !== undefined && parsed.root !== undefined) {
    throw new UsageError("--from-stored-form carries its own document location and cannot be combined with --root.");
  }
  if (!parsed.help && !parsed.version && parsed.board !== undefined && parsed.storyTitle === undefined && !parsed.told) {
    throw new UsageError("--board names where a story is told; give its title with --story, or tell a path with --told.");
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
  const scan = scanHash && SCAN_TAG.test(scanHash) ? { scan: scanHash } : {};
  if (request.story !== undefined) {
    const { title, steps } = request.story, step = request.step ?? 1;
    if (request.retained.length > 0 || request.subject !== undefined || request.to !== undefined || request.madeOf?.length || request.threeD || request.told) {
      throw new UsageError("--story opens on what its step is about; give it alone, or with --step.");
    }
    if (step > steps) throw new UsageError(`This story has ${steps} steps. Give --step 1 through ${steps}.`);
    return { ...scan, ask: { story: { title, step: step - 1 } }, start: { picture: "world" }, ...(request.darkBoard === undefined ? {} : { look: boardLight(request) }) };
  }
  const openings = openingsOf(request.madeOf ?? [], graph, workspaceRoot, config);
  if (openings.length > 0 && request.threeD) {
    throw new UsageError("--made-of opens a name on its card, which is in the 2D map only; leave out --3d.");
  }
  if (request.to !== undefined && request.retained.length === 0) {
    throw new UsageError("--to names the end of a path from the newest pin; give --pin or --open for its start.");
  }
  if (request.told && (request.to === undefined || request.threeD || request.madeOf?.length)) {
    throw new UsageError("--told tells a path step by step: give its start with --pin or --open and its end with --to, and leave out --3d and --made-of.");
  }
  if (request.step !== undefined && request.to === undefined) {
    throw new UsageError("--step requires a path or a story. Give its destination with --to, or its title with --story.");
  }
  if (request.retained.length === 0 && request.subject === undefined && openings.length === 0) {
    throw new UsageError("Name what the link shows: --pin a file or file#Symbol, --open a directory, --made-of a symbol, or --subject a file.");
  }
  const requestedPopped = request.popped ?? [];
  if (!request.threeD) {
    if (request.layout !== undefined) {
      throw new UsageError("--layout arranges the 3D map only; add --3d. The 2D map arranges itself by what is pinned, and --connections shown draws every connection.");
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

  // A name opens on its file's card, so the file is held where nothing named of it is.
  for (const { path } of openings) {
    if (heldThings.some(thing => thing.kind !== "folder" && thing.path === path)) continue;
    heldThings.push({ kind: "file", path });
    heldAddresses.push(formatAddress({ kind: "file", path }));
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

  const newestPinFile = pinThings.at(-1)?.path;
  const subjectPath = request.subject === undefined ? newestPinFile : fileOf(request.subject, graph, workspaceRoot, config);
  const subject = subjectPath !== undefined ? formatAddress({ kind: "file", path: subjectPath }) : undefined;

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
    if (request.told) {
      const route = routeBetween(graph, walkEndOf(startThing, graph), walkEndOf(destThing, graph));
      if (!route.steps.length) throw new UsageError("There is no path to tell between these ends.");
      const { steps } = tellPath(route, graph, request.onBoard), step = (request.step ?? 1) - 1;
      if (!steps[step]) throw new UsageError(`This path is told in ${steps.length} steps. Give --step 1 through ${steps.length}.`);
      // What the step is about says what is shown, so nothing else is held.
      return {
        ...scan, ask: { story: { path: [addressText(startThing), toAddress], step } },
        start: { picture: steps[step].all || steps[step].to ? "world" : "cards" },
        ...(request.words === false || request.darkBoard !== undefined ? { look: { ...(request.words === false ? { descriptions: false as const } : {}), ...boardLight(request) } } : {})
      };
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

  const start: LinkStart = request.threeD
    ? { picture: "room", arranged: roomArranged }
    : { picture: "cards" };

  const ask: LinkAsk = {
    ...(subject !== undefined ? { subject } : {}),
    ...(heldAddresses.length > 0 ? { held: heldAddresses } : {}),
    ...(toAddress !== undefined ? { to: toAddress } : {}),
    ...(at !== undefined ? { at } : {}),
    ...(openings.length > 0 ? { open: openings.map(({ of, way }) => ({ of, ...(way.length > 0 ? { way } : {}) })) } : {}),
    ...(request.connectedGroup ? { group: true as const } : {}),
    ...(hidden.length > 0 ? { hidden } : {})
  };

  const look: LinkLook = boardLight(request);
  if (poppedDirs.size > 0) look.popped = [...poppedDirs].sort();
  if (request.connections !== undefined) {
    look.connections = { map: request.connections };
  }
  if (request.words === false) look.descriptions = false;
  if (!request.withoutTuning) {
    look.settings = layoutSettingsOf(getDefaultTuning());
  }

  return {
    ...scan,
    ask,
    start,
    ...(Object.keys(look).length > 0 ? { look } : {})
  };
}

/** The board's light, where one was asked for. */
const boardLight = ({ darkBoard }: LinkRequest): LinkLook => darkBoard === undefined ? {} : { board: darkBoard ? "dark" : "light" };

/** A name to stand open on its file's card, and the way of parts gone into from it, in the link's own spelling. */
interface Opening { path: string; of: string; way: string[] }

/**
 * The names to open, each checked down its whole way by the rule the page opens them with (`sheetOf`), so that a link
 * never promises a part that is not there or that holds nothing.
 */
function openingsOf(typed: readonly string[], graph: LiveDocGraph, workspaceRoot: string, config: LiveDocumentationConfig): Opening[] {
  if (typed.length === 0) return [];
  const nodes = new Map(explorerGraphOf(graph).nodes.map(node => [node.id, node]));
  const seen = new Set<string>();
  return typed.map((each) => {
    const { thing, way } = nameAndWay(each, graph, workspaceRoot, config);
    const first = sheetOf(sheetKey(thing.path, thing.row.name), id => nodes.get(id));
    if (!first) throw new UsageError(`${each} opens into nothing: the scan names no part of ${symbolName(thing.row)}.`);
    let sheet: NonNullable<ReturnType<typeof sheetOf>> = first;
    const steps: string[] = [];
    for (const part of way) {
      const inside = sheet.parts;
      const line = inside.find(({ key, part: { name } }) => name === part || key.slice(key.lastIndexOf("/") + 1) === part);
      const next = line ? sheetOf(line.key, id => nodes.get(id)) : null;
      if (!line || !next) {
        const goOn = inside.filter(({ holds }) => holds > 0).map(({ key }) => key.slice(key.lastIndexOf("/") + 1));
        throw new UsageError(`${sheet.title} ${line ? `has a part ${part} that opens into nothing` : `has no part ${part}`}. ${goOn.length > 0 ? `These open: ${goOn.slice(0, 12).join(", ")}${goOn.length > 12 ? ` and ${goOn.length - 12} more` : ""}.` : "None of its parts opens further."}`);
      }
      steps.push(line.key.slice(line.key.lastIndexOf("/") + 1));
      sheet = next;
    }
    if (seen.has(sheet.key)) throw new UsageError(`--made-of ${each} is named twice; name it once.`);
    seen.add(sheet.key);
    return { path: thing.path, of: addressText(thing), way: steps };
  });
}

/** A typed name and the parts after it. A symbol's own name may hold a slash, so the longest text that names one is its name. */
function nameAndWay(typed: string, graph: LiveDocGraph, workspaceRoot: string, config: LiveDocumentationConfig): { thing: Extract<Thing, { kind: "row" }>; way: string[] } {
  const hash = typed.indexOf("#");
  if (hash === -1) throw new UsageError(`--made-of opens a symbol of a file; name one, as ${typed}#Symbol.`);
  const pieces = typed.slice(hash + 1).split("/");
  for (let taken = pieces.length; ; taken -= 1) {
    try {
      const thing = readThing(typed.slice(0, hash + 1) + pieces.slice(0, taken).join("/"), workspaceRoot, config, graph);
      if (!thing) throw notHeld(pathPart(typed));
      if (thing.kind !== "row") throw new UsageError(`--made-of opens a symbol of a file; ${typed} names none.`);
      return { thing: requireLinkableRow(thing), way: pieces.slice(taken) };
    } catch (error) {
      if (taken === 1 || !(error instanceof UsageError)) throw error;
    }
  }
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

/** A file the scan holds, for a subject. */
function fileOf(typed: string, graph: LiveDocGraph, workspaceRoot: string, config: LiveDocumentationConfig): string {
  const thing = readThing(typed, workspaceRoot, config, graph);
  if (!thing) throw notHeld(pathPart(typed));
  if (thing.kind !== "file") {
    throw new UsageError(`--subject names a file; ${thing.kind === "folder" ? `open the directory with --open ${pathPart(typed)}` : `pin the symbol with --pin ${typed}`}.`);
  }
  return thing.path;
}

/** The destination as typed: a file, a uniquely addressable symbol of a file, or a directory. */
function destinationThingOf(typed: string, graph: LiveDocGraph, workspaceRoot: string, config: LiveDocumentationConfig): Extract<Thing, { kind: "file" | "row" | "folder" }> {
  const thing = readThing(typed, workspaceRoot, config, graph);
  if (!thing) throw notHeld(pathPart(typed));
  if (thing.kind === "internals") {
    throw new UsageError(`--to takes a file, a directory or a symbol, and ${addressText(thing)} names references the scan cannot assign to a named row in this file. Give the file, ${thing.path}.`);
  }
  return thing.kind === "row" ? requireLinkableRow(thing) : thing;
}

/** The refusal of a name the scan holds nothing at, file or directory. */
function notHeld(typed: string): UsageError {
  return new UsageError(`The Live Documentation scan holds no file or directory at ${typed}: name one by its path from the workspace's root, or run ${scanCommand()} if it is new.`);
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
