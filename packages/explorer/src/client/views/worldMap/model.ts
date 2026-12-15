/**
 * What the World Map draws, read from a board joined to the graph.
 *
 * @remarks
 * A thing holding others is a region. The rest are pieces. Code dependencies
 * lie on the board. Door-to-door wires hang above it. Their shape alone cannot
 * establish whether anyone used a connection. A declaration between regions
 * is a crossing. Two or more pieces can share a token for an outside dependency.
 */

import { legendFor, SHAPES, TINTS, type Board } from "@live-documentation/engine/live-docs/board";
import { declaredWireId, type BoardGraph, type BoardThing, type WireBasis, type WireDoor, type WireLine } from "@live-documentation/engine/live-docs/boardGraph";
import { fileAt, type LiveDocGraph } from "@live-documentation/engine/live-docs/graph";

import type { Shape } from "./layout";
import type { Point2 } from "./projection";

/** The tints a region may be drawn in, light on the white board and deep on the dark one. */
export type Tint = "blue" | "orange" | "green" | "grey" | "violet" | "rose";

/** A thing drawn as a solid on the board. */
export interface WorldPiece extends Pick<BoardThing, "folder" | "files" | "doors" | "standsOn" | "ghosts" | "incidental"> {
  name: string;
  kind?: string;
  shape: Shape;
  /** The region that holds it, when one does. */
  region?: string;
  symbols: number;
  /** No From clause. The board can describe a plan or an existing system outside this scan. */
  imagined: boolean;
}

/** A thing that holds things, drawn as a tinted region around them. */
export interface WorldRegion {
  name: string;
  kind?: string;
  tint: Tint;
  /** What it holds directly, pieces and regions. */
  holds: string[];
  /** Every piece inside it, at any depth. */
  pieces: string[];
  parent?: string;
  depth: number;
}

/** A wire between two pieces. */
export interface WorldRoad {
  id: string;
  from: string;
  to: string;
  /** Drawn in the air between doors (`call`) or on the board as a code dependency (`stands`). */
  kind: "call" | "stands";
  door?: WireDoor;
  basis: WireBasis;
  /** All the references on this wire involve tests or samples inside a containing piece. */
  incidental?: true;
  count: number;
  lines: WireLine[];
  over?: string;
}

/** A declared connection between two regions. */
export interface WorldCrossing {
  id: string;
  from: string;
  to: string;
  door?: WireDoor;
  over?: string;
}

/** Something two or more pieces stand on. */
export interface WorldToken {
  key: string;
  label: string;
  kind: "package" | "reference";
  users: string[];
}

/** Everything the World Map draws, derived from a board joined to the graph: the pieces, regions, roads, crossings and tokens, the positions the board places, and what could not be drawn. */
export interface WorldModel {
  title: string;
  pieces: WorldPiece[];
  regions: WorldRegion[];
  roads: WorldRoad[];
  crossings: WorldCrossing[];
  tokens: WorldToken[];
  /** Positions the board's Layout gives, in board units, for pieces. */
  positions: Map<string, Point2>;
  /** What could not be drawn, in words. */
  issues: string[];
}

/** Builds what the World Map draws. */
export function buildWorldModel(board: Board, joined: BoardGraph, graph: LiveDocGraph): WorldModel {
  const issues = joined.issues.map((issue) => issue.message);
  const holderOf = new Map<string, string>();
  for (const thing of board.things) {
    for (const held of thing.holds) {
      holderOf.set(held, thing.name);
    }
  }
  const isRegion = new Set(board.things.filter((thing) => thing.holds.length > 0).map((thing) => thing.name));

  const regions: WorldRegion[] = board.things
    .filter((thing) => isRegion.has(thing.name))
    .map((thing) => {
      const entry = legendFor(board, thing.kind);
      const tint = entry && TINTS.has(entry.as) ? (entry.as as Tint) : "grey";
      let depth = 0;
      for (let holder = holderOf.get(thing.name); holder !== undefined; holder = holderOf.get(holder)) {
        depth += 1;
      }
      return { name: thing.name, kind: thing.kind, tint, holds: [...thing.holds], pieces: [], parent: holderOf.get(thing.name), depth };
    });
  const regionByName = new Map(regions.map((region) => [region.name, region]));
  const leavesOf = (name: string, seen = new Set<string>()): string[] => {
    const region = regionByName.get(name);
    if (!region || seen.has(name)) {
      return [];
    }
    seen.add(name);
    return region.holds.flatMap((held) => (isRegion.has(held) ? leavesOf(held, seen) : [held]));
  };
  for (const region of regions) {
    region.pieces = leavesOf(region.name);
  }

  const pieces: WorldPiece[] = joined.things
    .filter((entry) => !isRegion.has(entry.thing.name))
    .map((entry) => {
      const legend = legendFor(board, entry.thing.kind);
      const shape = legend && SHAPES.has(legend.as) ? (legend.as as Shape) : "cube";
      return {
        name: entry.thing.name,
        kind: entry.thing.kind,
        shape,
        region: holderOf.get(entry.thing.name),
        folder: entry.folder,
        files: entry.files,
        symbols: entry.files.reduce((count, file) => count + (fileAt(graph.files, file)?.symbols.length ?? 0), 0),
        doors: entry.doors,
        standsOn: entry.standsOn,
        ghosts: entry.ghosts,
        incidental: entry.incidental,
        imagined: entry.thing.from === undefined
      };
    });
  const pieceNames = new Set(pieces.map((piece) => piece.name));

  const roads: WorldRoad[] = [];
  const crossings: WorldCrossing[] = [];
  for (const wire of joined.wires) {
    const fromPiece = pieceNames.has(wire.from);
    const toPiece = pieceNames.has(wire.to);
    if (fromPiece && toPiece) {
      const kind = wire.dependency || wire.incidental || (!wire.door && wire.basis === "source") ? "stands" : "call";
      const id = wire.basis === "declared" ? declaredWireId(wire)
        : `${wire.from}>${wire.to}:${wire.door?.name ?? ""}:${wire.basis}${wire.incidental ? ":incidental" : ""}`;
      roads.push({
        id, from: wire.from, to: wire.to, kind, door: wire.door, basis: wire.basis,
        incidental: wire.incidental, count: wire.edges, lines: wire.lines, over: wire.over
      });
    } else if (isRegion.has(wire.from) && isRegion.has(wire.to)) {
      crossings.push({ id: declaredWireId(wire), from: wire.from, to: wire.to, door: wire.door, over: wire.over });
    } else {
      issues.push(`${wire.from} to ${wire.to} joins a thing and a region, which is not drawn yet`);
    }
  }

  const usersOf = new Map<string, string[]>();
  for (const piece of pieces) {
    for (const item of piece.standsOn) {
      usersOf.set(item.label, [...(usersOf.get(item.label) ?? []), piece.name]);
    }
  }
  const tokens: WorldToken[] = [...usersOf.entries()]
    .filter(([, users]) => users.length > 1)
    .map(([label, users]): WorldToken => ({ key: label, label, kind: label.includes("@") ? "package" : "reference", users }))
    .sort((a, b) => b.users.length - a.users.length || a.label.localeCompare(b.label));

  const positions = new Map<string, Point2>();
  for (const placement of board.layout) {
    if (pieceNames.has(placement.name)) {
      positions.set(placement.name, [placement.x, placement.y]);
    }
  }

  return { title: board.title, pieces, regions, roads, crossings, tokens, positions, issues };
}

/** What the pointer, keyboard or pin is on: enough for pure rules to tell which connections belong to it. */
export interface WorldFocus {
  kind: "piece" | "road" | "token" | "door" | "region" | "crossing";
  id: string;
}

/** Stable identity key for a World Map focus target. */
export function focusKey(focus: WorldFocus): string {
  return `${focus.kind}:${focus.id}`;
}

/** Whether two World Map focus targets refer to the same board item. */
export function focusEquals(left: WorldFocus | null | undefined, right: WorldFocus | null | undefined): boolean {
  return Boolean(left && right && left.kind === right.kind && left.id === right.id);
}

/** The region a piece is in, at every depth, nearest first. */
export function regionsOf(model: Pick<WorldModel, "pieces" | "regions">, piece: string): WorldRegion[] {
  const result: WorldRegion[] = [];
  let name = model.pieces.find((candidate) => candidate.name === piece)?.region;
  while (name !== undefined) {
    const region = model.regions.find((candidate) => candidate.name === name);
    if (!region) {
      break;
    }
    result.push(region);
    name = region.parent;
  }
  return result;
}

/** Whether a road runs between the two regions of a crossing. */
export function roadCrosses(model: Pick<WorldModel, "pieces" | "regions">, road: Pick<WorldRoad, "from" | "to">, crossing: Pick<WorldCrossing, "from" | "to">): boolean {
  const from = regionsOf(model, road.from).map((region) => region.name);
  const to = regionsOf(model, road.to).map((region) => region.name);
  return (from.includes(crossing.from) && to.includes(crossing.to)) || (from.includes(crossing.to) && to.includes(crossing.from));
}

/** The road and crossing ids directly revealed by one focused piece, door, road or crossing. */
export function focusConnectionIds(
  model: Pick<WorldModel, "pieces" | "regions" | "roads" | "crossings">,
  focus: WorldFocus,
  doorRoads: ReadonlyMap<string, readonly string[]> = new Map()
): Set<string> {
  const shown = new Set<string>();
  if (focus.kind === "piece") {
    for (const road of model.roads) {
      if (road.from === focus.id || road.to === focus.id) {
        shown.add(road.id);
      }
    }
  } else if (focus.kind === "door") {
    for (const id of doorRoads.get(focus.id) ?? []) {
      shown.add(id);
    }
  } else if (focus.kind === "road") {
    shown.add(focus.id);
  } else if (focus.kind === "crossing") {
    const crossing = model.crossings.find((candidate) => candidate.id === focus.id);
    shown.add(focus.id);
    for (const road of crossing ? model.roads.filter((candidate) => candidate.kind === "call" && roadCrosses(model, candidate, crossing)) : []) {
      shown.add(road.id);
    }
  }
  return shown;
}

/**
 * The road and standalone crossing ids left undrawn when Show Connections is Off: none when On; when Off, every road
 * and standalone crossing except those belonging to any active or trailed focus (hovered, focused, or pinned), and —
 * while Built on is pressed — the dotted stand lines of one piece standing on another's code. Crossings already carried
 * on a call road are not listed separately, so the set's size is the exact count of hidden connections for the
 * Show Connections button's cue.
 */
export function quietConnections(
  model: Pick<WorldModel, "pieces" | "regions" | "roads" | "crossings">,
  showConnections: boolean,
  under: boolean,
  focus: WorldFocus | readonly WorldFocus[] | null,
  doorRoads: ReadonlyMap<string, readonly string[]> = new Map()
): Set<string> {
  const quiet = new Set<string>();
  if (showConnections) {
    return quiet;
  }
  const focuses: readonly WorldFocus[] = focus === null ? [] : Array.isArray(focus) ? focus : [focus];
  const shown = new Set<string>();
  for (const item of focuses) {
    for (const id of focusConnectionIds(model, item, doorRoads)) {
      shown.add(id);
    }
  }
  for (const road of model.roads) {
    if (!shown.has(road.id) && !(under && road.kind === "stands")) {
      quiet.add(road.id);
    }
  }
  for (const crossing of model.crossings) {
    const carriedByCall = model.roads.some((road) => road.kind === "call" && roadCrosses(model, road, crossing));
    if (!carriedByCall && !shown.has(crossing.id)) {
      quiet.add(crossing.id);
    }
  }
  return quiet;
}
