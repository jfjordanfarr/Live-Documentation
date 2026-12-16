/**
 * The way down from the World Map, as facts: which files of a thing carry its wires to the other things of the board,
 * which files stand at a wire's two ends, and which of them one picture is asked to hold.
 *
 * @remarks
 * A trial of 2026-11-22 (Tuning's Way Down at Carries The Question). The board's join already names, for every wire it
 * found in the docs, the file-level edges behind it, each from a file of the thing that calls or stands on to a file of
 * the thing that serves; nothing here reads anything else. A declared wire has no such edges and gives no file. Pure;
 * the controller hands what this returns to the page, which pins it in the Local Map.
 */

import { addressOfRow, resolveAddress, type Address } from "@live-documentation/engine/live-docs/address";
import { symbolDoors } from "@live-documentation/engine/live-docs/board";
import type { Ghost, ServedDoor } from "@live-documentation/engine/live-docs/boardGraph";
import { symbolName } from "@live-documentation/engine/live-docs/document";
import { fileAt, type GraphFile, type LiveDocGraph } from "@live-documentation/engine/live-docs/graph";

import type { WorldDoorEntry } from "./index";
import type { WorldModel, WorldRoad } from "./model";

/**
 * How many cards one way down's picture is asked to hold: the files it pins and every file a line joins to one of them,
 * which the Local Map draws beside it. Two dozen is about what a 1,280 by 800 window holds at the farthest scale where
 * every name still reads. Counted by files alone, six pinned, this repository's `engine` opened as a picture of
 * hundreds of cards, one of its six files being joined to seventy-eight others (looked at 2026-11-22). What does not
 * fit is counted, never silently left out.
 */
export const WAY_DOWN_CARDS = 24;

/** The files a way down asks the Local Map to pin, and how many more carry the same wires and are not pinned. */
export interface WayDownFiles {
  files: string[];
  /** Every file that carries the wires, the pinned ones included. */
  total: number;
}

/**
 * The wires a thing's way down carries, of those the docs can show at the grain of files: its calls, the wires drawn in
 * the air from door to door, which are what a request travels by; and only where it has none, the wires by which it
 * stands on another thing's code or another stands on its own, so that a library is not opened empty-handed. Carrying
 * both at once, the estate's hub opened with seven files of the shared contracts beside the two files a payment passes
 * through (looked at 2026-11-22; the picture is kept with the trial's evidence).
 */
function wiresOf(model: Pick<WorldModel, "roads">, thing: string): WorldRoad[] {
  // A wire involving tests or samples can be followed directly, but cannot speak for its host.
  const touching = model.roads.filter((road) => !road.incidental && (road.from === thing) !== (road.to === thing) && road.lines.length > 0);
  const calls = touching.filter((road) => road.kind === "call");
  return calls.length > 0 ? calls : touching;
}

/** One wire's files on a thing's own side, the file that carries most of the wire's edges first, then by name. */
function ownFiles(road: WorldRoad, thing: string): string[] {
  const edges = new Map<string, number>();
  for (const line of road.lines) {
    const file = road.from === thing ? line.from : line.to;
    edges.set(file, (edges.get(file) ?? 0) + 1);
  }
  return [...edges].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([file]) => file);
}

/**
 * Every file of a thing that carries one of its wires to another thing of the board: the files that serve what another
 * thing calls, and the files that call another thing's door; or, for a thing no call touches, the files others stand
 * on and the files that stand on others'. In the order a picture should take them when it cannot take all: one file
 * for each wire before a second for any, and within a wire the file that carries most of its edges first; so that
 * every neighbouring thing is reached before any is reached twice.
 */
export function wireFilesOf(model: Pick<WorldModel, "roads">, thing: string): string[] {
  const queues = wiresOf(model, thing).map((road) => ownFiles(road, thing));
  const taken = new Set<string>();
  for (let turn = 0; queues.some((queue) => turn < queue.length); turn++) {
    for (const queue of queues) {
      if (turn < queue.length) {
        taken.add(queue[turn]);
      }
    }
  }
  return [...taken];
}

/**
 * The files at a wire's two ends, pair by pair as its edges stand in the docs: the file that calls, then the file that
 * serves it, each once.
 */
export function wireEndsOf(road: Pick<WorldRoad, "lines">): string[] {
  return [...new Set(road.lines.flatMap((line) => [line.from, line.to]))];
}

/**
 * What one way down pins of the files that carry it, and the count of them all. The files are taken in their order
 * while the cards they bring, themselves and the files `neighbours` joins to them, stay within the budget; a file that
 * would overrun it is passed over for the next that fits, so that one much-used file does not take the whole picture
 * from the rest. The first `least` are pinned whatever they bring: a wire's first two, the file that calls and the file
 * that serves. Where no file fits at all, the first is pinned alone, so that a way down never arrives with nothing.
 */
export function heldFiles(files: readonly string[], neighbours: (file: string) => Iterable<string>, least = 0, budget = WAY_DOWN_CARDS): WayDownFiles {
  const cards = new Set<string>();
  const held: string[] = [];
  files.forEach((file, index) => {
    const brought = [...new Set([file, ...neighbours(file)])].filter((card) => !cards.has(card));
    if (index >= least && cards.size + brought.length > budget) {
      return;
    }
    held.push(file);
    for (const card of brought) {
      cards.add(card);
    }
  });
  return { files: held.length > 0 ? held : files.slice(0, 1), total: files.length };
}

// ============================================================================
// Door-to-symbol resolution and scale-consistent World → Local entry routing
// ============================================================================

/** The minimum door fields needed to resolve a World Map door to its graph target. */
export interface DoorDescriptor {
  piece: string;
  role: "offers" | "uses";
  label: string;
  roads: readonly string[];
  ghost?: Ghost;
  declared?: ServedDoor;
}

/** A World Map door resolved to its declaring (or calling) file and real symbol in the graph. */
export interface ResolvedDoorTarget {
  /** The door's board name (e.g., `"POST api/payments"`, `"dbo.usp_PostPayment"`, `"to gateway"`). */
  name: string;
  /** The opening kind when known (e.g., `"route"`, `"service-contract"`, `"procedure"`, `"address"`). */
  kind?: string;
  /** The board piece that carries the door. */
  piece: string;
  /** Whether the door offers an opening or uses another piece's opening. */
  role: "offers" | "uses";
  /** The workspace-relative file path in the graph. */
  file: string;
  /** The real public symbol heading (`symbol.name`) that declares the opening, when resolved. */
  symbol?: string;
}

/** Finds the single symbol on `file` that declares `doorName` (optionally narrowed by `doorKind`), or undefined when 0 or 2+ match. */
function resolveDoorRow(
  file: GraphFile | undefined,
  doorName: string,
  doorKind?: string
): GraphFile["symbols"][number] | undefined {
  if (!file || !doorName) {
    return undefined;
  }
  const answers: Array<(symbol: GraphFile["symbols"][number]) => boolean> = [
    ...(doorKind ? [(symbol: GraphFile["symbols"][number]) => symbolDoors(symbol).some((door) => door.name === doorName && door.kind === doorKind)] : []),
    (symbol) => symbolDoors(symbol).some((door) => door.name === doorName),
    (symbol) => symbol.name === doorName || symbolName(symbol) === doorName || (symbol.openings ?? []).some((opening) => opening.name === doorName)
  ];
  for (const answer of answers) {
    const rows = file.symbols.filter(answer);
    if (rows.length === 0) {
      continue;
    }
    return rows.length === 1 ? rows[0] : undefined;
  }
  return undefined;
}

/**
 * Resolves a door's name (and optional opening kind) to the one public symbol on `file` that declares it:
 * matches both standalone opening symbols (SQL procedures/tables, config addresses) and real symbols carrying
 * `openings` (controller actions, WCF/ASMX services) via {@link symbolDoors}, returning the full documented
 * heading (`symbol.name`) used by Local Map symbol pins and rows.
 *
 * The door's own kind is asked first, then its name under any kind, then a row that merely carries the name. The
 * first of these that any row answers decides. When two or more rows answer it (two methods of one controller both
 * serving `POST api/test`), or the one row's heading is shared with another row, nothing in the scan says which was
 * meant, so no row is named and the file stands for the door. Until 2026-12-16 the first row in the file's order was
 * taken, and reordering two methods changed which one a door opened.
 */
export function resolveDoorSymbol(file: GraphFile | undefined, doorName: string, doorKind?: string): string | undefined {
  if (!file) {
    return undefined;
  }
  const row = resolveDoorRow(file, doorName, doorKind);
  if (!row) {
    return undefined;
  }
  return file.symbols.filter((symbol) => symbol.name === row.name).length === 1 ? row.name : undefined;
}

/**
 * Resolves a door's name (and optional opening kind) on `file` to its canonical row address (`file#Row`),
 * including disambiguated overloads (`Post(PaymentRequest)` vs `Post(RefundRequest)`) that share a bare name.
 * Returns `undefined` when no single row uniquely declares the door, so callers stay at file level without guessing.
 */
export function resolveDoorAddress(file: GraphFile | undefined, doorName: string, doorKind?: string): Address | undefined {
  if (!file) {
    return undefined;
  }
  const row = resolveDoorRow(file, doorName, doorKind);
  return row ? addressOfRow(file, row) : undefined;
}

/**
 * A 3D window can serve several World Map doors, even for one file. Prefer a selected row only when
 * it identifies one opening drawn on this window. Matches either an exact unique row heading (`symbol.name`)
 * or a canonical row address spelling (`Post(PaymentRequest)`, `Post@POST api/payments`), while file-only
 * (`undefined`, `"*"`) and Internals (`"__internals__"`) selections never invent an operation.
 */
export function selectedWindowDoor(
  doors: readonly WorldDoorEntry[],
  files: LiveDocGraph["files"],
  row: { nodeId: string; symbol?: string } | undefined
): WorldDoorEntry | undefined {
  if (!row?.symbol || row.symbol === "*" || row.symbol === "__internals__") return undefined;
  const file = fileAt(files, row.nodeId);
  if (!file) return undefined;
  const byHeading = file.symbols.filter((symbol) => symbol.name === row.symbol);
  let matched: GraphFile["symbols"][number] | undefined;
  if (byHeading.length === 1) {
    matched = byHeading[0];
  } else if (byHeading.length === 0) {
    const resolved = resolveAddress({ files }, { kind: "row", path: file.codePath, row: row.symbol }, "link");
    if (resolved.outcome === "one" && resolved.thing.kind === "row") {
      matched = resolved.thing.row;
    }
  }
  if (!matched) return undefined;
  const openings = symbolDoors(matched);
  const matches = doors.filter((door) => door.drawn && door.filePath === file.codePath
    && openings.some((opening) => opening.name === door.doorName && opening.kind === door.doorKind));
  return matches.length === 1 ? matches[0] : undefined;
}

/** What the person currently holds or selected when leaving a grouped doorway back toward the World Map. */
export type WindowExitSelection =
  | { kind: "row"; nodeId: string; symbol: string }
  | { kind: "file"; nodeId: string }
  | { kind: "system"; pieceName: string };

/**
 * The honest World Map landing for a grouped-window exit:
 * - `"door"` only when a chosen row uniquely declares one drawn opening (`POST` vs `GET` kept distinct),
 * - `"file"` when a file alone was held (or a row declares no single drawn opening), never inventing an operation,
 * - `"system"` when only a building/system was chosen, never inventing a file or row.
 */
export type ResolvedWindowExit =
  | { kind: "door"; pieceName: string; doorKey: string; door: WorldDoorEntry }
  | { kind: "file"; pieceName: string; filePath: string }
  | { kind: "system"; pieceName: string };

/**
 * Resolves the exact World Map exit target for a grouped doorway or multi-operation controller without
 * inventing a row when the selection is file-only or system-only.
 */
export function resolveWindowExit(
  doors: readonly WorldDoorEntry[],
  files: LiveDocGraph["files"],
  selection: WindowExitSelection | undefined
): ResolvedWindowExit | null {
  if (!selection) {
    return null;
  }
  if (selection.kind === "system") {
    return selection.pieceName ? { kind: "system", pieceName: selection.pieceName } : null;
  }
  const file = fileAt(files, selection.nodeId);
  const filePath = file?.codePath ?? selection.nodeId;
  if (selection.kind === "row") {
    const door = selectedWindowDoor(doors, files, { nodeId: filePath, symbol: selection.symbol });
    if (door) {
      return { kind: "door", pieceName: door.pieceName, doorKey: door.doorKey, door };
    }
  }
  const pieceNames = [...new Set(doors.filter((door) => door.filePath === filePath).map((door) => door.pieceName))];
  if (pieceNames.length !== 1) {
    return null;
  }
  return { kind: "file", pieceName: pieceNames[0], filePath };
}

/** A single file-backed candidate serving a World Map `offers` door. */
export interface DoorServingCandidate {
  name: string;
  kind?: string;
  file: string;
  symbol?: string;
}

/**
 * Returns every graph-backed serving file (and resolved symbol) for an `offers` door:
 * prefers concrete wire-line targets (`road.lines`) when present, otherwise all matching code-backed
 * `piece.doors` entries. Preserves all candidates so callers never guess alphabetically when 2+ files serve one door.
 */
export function doorServingCandidates(
  model: Pick<WorldModel, "pieces" | "roads">,
  graph: Pick<LiveDocGraph, "files">,
  door: DoorDescriptor
): DoorServingCandidate[] {
  if (door.ghost || door.declared || door.role !== "offers") {
    return [];
  }
  const roads = door.roads
    .map((id) => model.roads.find((candidate) => candidate.id === id))
    .filter((road): road is WorldRoad => road !== undefined);
  const roadKinds = [...new Set(roads.map((road) => road.door?.kind).filter((kind): kind is string => Boolean(kind)))];
  const roadKind = roadKinds.length === 1 ? roadKinds[0] : undefined;

  // 1. Prefer concrete wire-line evidence (`road.lines`) over piece-level door lists.
  const wireTargets = [...new Set(roads.flatMap((road) => road.lines.map((line) => line.to)))]
    .filter((file) => fileAt(graph.files, file) !== undefined)
    .sort();
  if (wireTargets.length > 0) {
    return wireTargets.map((file) => {
      const symbol = resolveDoorSymbol(fileAt(graph.files, file), door.label, roadKind);
      return {
        name: door.label,
        ...(roadKind ? { kind: roadKind } : {}),
        file,
        ...(symbol ? { symbol } : {})
      };
    });
  }

  // 2. No file-backed wire lines (declared wire or uncalled door): inspect all code-backed doors on the piece.
  const piece = model.pieces.find((candidate) => candidate.name === door.piece);
  if (!piece) {
    return [];
  }
  const exact = roadKind
    ? piece.doors.filter((candidate) => candidate.file !== undefined && candidate.name === door.label && candidate.kind === roadKind)
    : [];
  const matched = exact.length > 0
    ? exact
    : piece.doors.filter((candidate) => candidate.file !== undefined && candidate.name === door.label);
  const byFile = new Map<string, ServedDoor>();
  for (const candidate of matched) {
    if (candidate.file && fileAt(graph.files, candidate.file) && !byFile.has(candidate.file)) {
      byFile.set(candidate.file, candidate);
    }
  }
  return [...byFile.entries()]
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([file, candidate]) => {
      const symbol = resolveDoorSymbol(fileAt(graph.files, file), candidate.name, candidate.kind);
      return {
        name: candidate.name,
        kind: candidate.kind,
        file,
        ...(symbol ? { symbol } : {})
      };
    });
}

/**
 * Resolves a World Map door to its graph file and real symbol, or `null` when nothing in the graph backs it
 * (ghost doors, board-declared promises without files, declared-only wires, or ambiguous doors served by 2+ files).
 */
export function resolveDoorTarget(
  model: Pick<WorldModel, "pieces" | "roads">,
  graph: Pick<LiveDocGraph, "files">,
  door: DoorDescriptor
): ResolvedDoorTarget | null {
  if (door.ghost || door.declared) {
    return null;
  }
  if (door.role === "offers") {
    const candidates = doorServingCandidates(model, graph, door);
    if (candidates.length !== 1) {
      return null;
    }
    const only = candidates[0];
    return {
      name: only.name,
      ...(only.kind ? { kind: only.kind } : {}),
      piece: door.piece,
      role: "offers",
      file: only.file,
      ...(only.symbol ? { symbol: only.symbol } : {})
    };
  }

  const roads = door.roads
    .map((id) => model.roads.find((candidate) => candidate.id === id))
    .filter((road): road is WorldRoad => road !== undefined);

  // Consumer ("uses") door: pick the primary calling file behind the door's roads (most edges first, then path order).
  const edges = new Map<string, number>();
  for (const road of roads) {
    for (const line of road.lines) {
      if (fileAt(graph.files, line.from) !== undefined) {
        edges.set(line.from, (edges.get(line.from) ?? 0) + 1);
      }
    }
  }
  const primaryCaller = [...edges].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
  if (!primaryCaller) {
    return null;
  }
  return {
    name: door.label,
    piece: door.piece,
    role: "uses",
    file: primaryCaller
  };
}

/** Local Map perspective chosen by World Map entry routing. */
export type EntryPerspective = "2d" | "3d";

/** Local Map arrangement chosen by World Map entry routing. */
export type EntryLocalLayout = "structure" | "flow";

/** Inputs to {@link resolveWorldThingEntry}. */
export interface WorldThingEntryInput {
  /** Number of wire-bearing files carried by Tuning's Way Down (`0` under Folder Alone or when a thing has no file-backed wires). */
  wireFilesCount: number;
  /** The viewer's current/remembered Local Map perspective. */
  currentPerspective: EntryPerspective;
  /** The viewer's current 3D Local Map layout. */
  currentSpatialLayout: EntryLocalLayout;
  /** The viewer's 2D directory layout preference (Tuning → Opened Directory). */
  directoryLayout: EntryLocalLayout;
}

/** The Local Map destination chosen when entering a World Map system tile (not through a door). */
export interface WorldThingEntryPlan {
  /** Requested perspective (`"3d"` degrades to `"2d"` automatically where WebGL is unavailable). */
  perspective: EntryPerspective;
  /** Effective 2D Local Map layout (`"flow"` for wire-bearing questions; `directoryLayout` otherwise). */
  localLayout: EntryLocalLayout;
  /** Effective 3D Local Map layout (preserves `currentSpatialLayout`). */
  spatialLayout: EntryLocalLayout;
}

/**
 * Scale-consistent World Map → Local Map entry routing for a system tile (not through a door), decoupled from
 * whether World Map resting roads are toggled On or Off:
 *
 * - **Wire-bearing question (`wireFilesCount > 0`, Tuning's Way Down = Carries The Question)**:
 *   Always lands in **2D Flow** so the pinned doorway files and their neighbours' wires draw and frame together.
 * - **Folder Alone / no wire files**:
 *   Preserves the viewer's remembered Local Map perspective (`2D` by default, or `3D` when explicitly chosen via
 *   `mode=3d` / prior navigation) and layout preferences (`directoryLayout` in 2D, `currentSpatialLayout` in 3D).
 */
export function resolveWorldThingEntry(input: WorldThingEntryInput): WorldThingEntryPlan {
  if (input.wireFilesCount > 0) {
    return {
      perspective: "2d",
      localLayout: "flow",
      spatialLayout: input.currentSpatialLayout
    };
  }
  return {
    perspective: input.currentPerspective,
    localLayout: input.directoryLayout,
    spatialLayout: input.currentSpatialLayout
  };
}
