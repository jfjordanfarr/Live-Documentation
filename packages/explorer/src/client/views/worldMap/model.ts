/**
 * What the World Map draws, read from a board joined to the graph.
 *
 * @remarks
 * A thing holding others is a region. The rest are pieces. Code dependencies
 * lie on the board. Door-to-door wires hang above it. Their shape alone cannot
 * establish whether anyone used a connection. A declaration between regions
 * is a crossing. Two or more pieces can share a token for an outside dependency.
 */

import { isReference, type Address, type Held } from "@live-documentation/engine/live-docs/address";
import { isSafeExternalBoardUrl, legendFor, safeBoardLinks, SHAPES, TINTS, type Board, type BoardLink } from "@live-documentation/engine/live-docs/board";
import { declaredWireId, type BoardGraph, type BoardThing, type Wire, type WireBasis, type WireDoor, type WireLine } from "@live-documentation/engine/live-docs/boardGraph";
import { fileAt, type LiveDocGraph } from "@live-documentation/engine/live-docs/graph";

import { assignNestedReposToPieces, type NestedRepository } from "../../nested-repos";
import type { Shape } from "./layout";
import type { Point2 } from "./projection";

/** The tints a region may be drawn in, light on the white board and deep on the dark one. */
export type Tint = "blue" | "orange" | "green" | "grey" | "violet" | "rose";

/** An authored external hyperlink on a board piece (validated strictly to `http:` / `https:`). */
export type ExternalLink = BoardLink;

/** Validates that an external link satisfies the board's strict `http://` / `https://` web-link contract. */
export function isSafeExternalUrl(raw: string): boolean {
  return isSafeExternalBoardUrl(raw);
}

/** Filters an optional authored `links` list to clean `{ label, url }` entries passing {@link isSafeExternalBoardUrl}. */
export function sanitizeExternalLinks(raw: unknown): ExternalLink[] {
  if (!Array.isArray(raw)) return [];
  const candidates: BoardLink[] = [];
  for (const item of raw) {
    if (typeof item !== "object" || item === null) continue;
    const record = item as { label?: unknown; url?: unknown };
    if (typeof record.label === "string" && typeof record.url === "string") {
      candidates.push({ label: record.label, url: record.url });
    }
  }
  return safeBoardLinks(candidates);
}

/** A thing drawn as a solid on the board. */
export interface WorldPiece extends Pick<BoardThing, "folder" | "files" | "doors" | "standsOn" | "ghosts" | "incidental"> {
  name: string;
  kind?: string;
  shape: Shape;
  /** The region that holds it, when one does. */
  region?: string;
  symbols: number;
  /** Not built yet, as its author says: clear glass. */
  proposed: boolean;
  /** It is there, and no folder of it is in this scan: a black box. */
  sealed: boolean;
  /** What it is for, in its author's words. */
  about?: string;
  /** Authored external hyperlinks (`http:` / `https:`), rendered distinctly from in-map navigation pills. */
  links?: readonly ExternalLink[];
  /** Separately versioned submodules or nested repositories owned by this piece's folder (omitted when empty). */
  nestedRepositories?: readonly NestedRepository[];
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
  /** What it is for, in its author's words. */
  about?: string;
  /** Authored external hyperlinks (`http:` / `https:`) attached to this region on the board. */
  links?: readonly ExternalLink[];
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
  /** Not built yet, as its author says. */
  proposed?: true;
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
export function buildWorldModel(
  board: Board,
  joined: BoardGraph,
  graph: LiveDocGraph,
  nestedRepositories?: readonly NestedRepository[]
): WorldModel {
  const issues = joined.issues.map((issue) => issue.message);
  const holderOf = new Map<string, string>();
  for (const thing of board.things) {
    for (const held of thing.holds) {
      holderOf.set(held, thing.name);
    }
  }
  const isRegion = new Set(board.things.filter((thing) => thing.holds.length > 0).map((thing) => thing.name));

  const joinedByName = new Map(joined.things.map((entry) => [entry.thing.name, entry]));
  const regions: WorldRegion[] = board.things
    .filter((thing) => isRegion.has(thing.name))
    .map((thing) => {
      const entry = legendFor(board, thing.kind);
      const tint = entry && TINTS.has(entry.as) ? (entry.as as Tint) : "grey";
      let depth = 0;
      for (let holder = holderOf.get(thing.name); holder !== undefined; holder = holderOf.get(holder)) {
        depth += 1;
      }
      const links = sanitizeExternalLinks(joinedByName.get(thing.name)?.links ?? thing.links);
      return {
        name: thing.name,
        kind: thing.kind,
        tint,
        holds: [...thing.holds],
        pieces: [],
        parent: holderOf.get(thing.name),
        depth,
        ...(thing.about ? { about: thing.about } : {}),
        ...(links.length > 0 ? { links } : {})
      };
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
      const links = sanitizeExternalLinks(entry.links ?? entry.thing.links);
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
        proposed: entry.thing.proposed === true,
        sealed: entry.thing.from === undefined && !entry.thing.proposed,
        ...(entry.thing.about ? { about: entry.thing.about } : {}),
        ...(links.length > 0 ? { links } : {})
      };
    });
  if (nestedRepositories && nestedRepositories.length > 0) {
    const owned = assignNestedReposToPieces(pieces, nestedRepositories);
    for (const piece of pieces) {
      const list = owned.get(piece.name);
      if (list && list.length > 0) {
        piece.nestedRepositories = list;
      }
    }
  }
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
        incidental: wire.incidental, count: wire.edges, lines: wire.lines, over: wire.over, ...(wire.proposed ? { proposed: true as const } : {})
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

/** How a derived World Map slice expands from its seeded systems or regions. */
export type WorldSliceShow = "only" | "uses" | "usedBy" | "both";

/** A derived subset of a World Map board, orthogonal to pinned items and scan leave-out rules. */
export interface WorldSlice {
  /** Seed names: bare piece/region names or canonical `system:<name>` / `region:<name>` addresses. */
  of: readonly string[];
  /** Strictly the seeds (`only`), downstream (`uses`), upstream (`usedBy`), or directed both (`both`). */
  show: WorldSliceShow;
}

/** A wire crossing the boundary of a derived slice: one endpoint stands inside, the other outside. */
export interface BoundaryRoad {
  road: WorldRoad;
  /** The piece inside the slice. */
  inside: string;
  /** The piece outside the slice. */
  outside: string;
  /** Whether the inside piece calls/depends on the outside piece (`"outgoing"`) or vice versa (`"incoming"`). */
  direction: "outgoing" | "incoming";
}

/** Result of deriving a subset from a full {@link WorldModel}, preserving exact IDs, coordinates, and honest hidden counts. */
export interface SlicedWorldModel {
  model: WorldModel;
  /** Resolved seed piece names that started the slice. */
  seedPieces: string[];
  /** Total pieces on the full unsliced board. */
  totalCount: number;
  /** Pieces kept in the derived slice. */
  shownCount: number;
  /** Pieces excluded outside the slice (`totalCount - shownCount`). */
  hiddenCount: number;
  /** Roads crossing between an included piece and an excluded piece, for honest boundary indicators. */
  boundaryRoads: BoundaryRoad[];
}

/**
 * Derives a subset of `model` for `slice`, using directed BFS (`uses` downstream, `usedBy` upstream, or `both` as
 * the union of both directed walks without sideways bleed across shared hubs). Prunes empty regions cleanly, preserves
 * exact piece IDs and coordinates, and reports exact hidden counts and boundary crossings.
 */
export function sliceWorldModel(model: WorldModel, slice: WorldSlice): SlicedWorldModel {
  const pieceNames = new Set(model.pieces.map((piece) => piece.name));
  const regionByName = new Map(model.regions.map((region) => [region.name, region]));
  const seedSet = new Set<string>();

  for (const raw of slice.of) {
    if (raw.startsWith("system:")) {
      const name = raw.slice("system:".length);
      if (pieceNames.has(name)) seedSet.add(name);
    } else if (raw.startsWith("region:")) {
      const name = raw.slice("region:".length);
      const region = regionByName.get(name);
      if (region) {
        for (const piece of region.pieces) seedSet.add(piece);
      }
    } else if (pieceNames.has(raw)) {
      seedSet.add(raw);
    } else {
      const region = regionByName.get(raw);
      if (region) {
        for (const piece of region.pieces) seedSet.add(piece);
      }
    }
  }

  const included = new Set(seedSet);
  if (slice.show !== "only" && seedSet.size > 0) {
    const outgoing = new Map<string, string[]>();
    const incoming = new Map<string, string[]>();
    for (const road of model.roads) {
      if (road.incidental) continue;
      let outs = outgoing.get(road.from);
      if (!outs) { outs = []; outgoing.set(road.from, outs); }
      outs.push(road.to);
      let ins = incoming.get(road.to);
      if (!ins) { ins = []; incoming.set(road.to, ins); }
      ins.push(road.from);
    }
    const walk = (adj: ReadonlyMap<string, readonly string[]>): void => {
      const visited = new Set(seedSet);
      const queue = [...seedSet];
      for (let i = 0; i < queue.length; i += 1) {
        const current = queue[i];
        for (const next of adj.get(current) ?? []) {
          if (!visited.has(next)) {
            visited.add(next);
            included.add(next);
            queue.push(next);
          }
        }
      }
    };
    if (slice.show === "uses" || slice.show === "both") walk(outgoing);
    if (slice.show === "usedBy" || slice.show === "both") walk(incoming);
  }

  const pieces = model.pieces.filter((piece) => included.has(piece.name));
  const roads: WorldRoad[] = [];
  const boundaryRoads: BoundaryRoad[] = [];
  for (const road of model.roads) {
    const fromIn = included.has(road.from);
    const toIn = included.has(road.to);
    if (fromIn && toIn) {
      roads.push(road);
    } else if (fromIn !== toIn) {
      boundaryRoads.push({
        road,
        inside: fromIn ? road.from : road.to,
        outside: fromIn ? road.to : road.from,
        direction: fromIn ? "outgoing" : "incoming"
      });
    }
  }

  // Prune empty regions cleanly (including nested child regions) and rewrite each kept region's holds/pieces.
  const keptRegionNames = new Set(
    model.regions
      .filter((region) => region.pieces.some((piece) => included.has(piece)))
      .map((region) => region.name)
  );
  const regions: WorldRegion[] = model.regions
    .filter((region) => keptRegionNames.has(region.name))
    .map((region) => ({
      ...region,
      holds: region.holds.filter((name) => included.has(name) || keptRegionNames.has(name)),
      pieces: region.pieces.filter((piece) => included.has(piece))
    }));

  const crossings = model.crossings.filter(
    (crossing) => keptRegionNames.has(crossing.from) && keptRegionNames.has(crossing.to)
  );
  const tokens: WorldToken[] = model.tokens
    .map((token) => ({ ...token, users: token.users.filter((user) => included.has(user)) }))
    .filter((token) => token.users.length > 1);
  const positions = new Map<string, Point2>();
  for (const [name, point] of model.positions) {
    if (included.has(name)) positions.set(name, point);
  }

  return {
    model: {
      title: model.title,
      pieces,
      regions,
      roads,
      crossings,
      tokens,
      positions,
      issues: [...model.issues]
    },
    seedPieces: [...seedSet],
    totalCount: model.pieces.length,
    shownCount: pieces.length,
    hiddenCount: model.pieces.length - pieces.length,
    boundaryRoads
  };
}

/**
 * Picks the initial filter button for a system's pinned panel, hiding the button whenever no direction
 * narrows the board cleanly (such as a root entry point whose downstream reaches every system and whose
 * upstream holds only itself).
 *
 * Priority:
 * 1. `both` omits at least one system → `"Only connected"` (`"both"`)
 * 2. `uses` omits at least one system and keeps more than one → `"Filter connections"` (`"uses"`)
 * 3. `usedBy` omits at least one system and keeps more than one → `"Filter connections"` (`"usedBy"`)
 * 4. Otherwise `null` (hide the button).
 */
export function pieceFilterAction(
  model: WorldModel,
  pieceName: string
): { label: string; show: WorldSliceShow } | null {
  const total = model.pieces.length;
  if (total <= 1) return null;
  const both = sliceWorldModel(model, { of: [pieceName], show: "both" });
  if (both.shownCount > 0 && both.shownCount < total) {
    return { label: "Only connected", show: "both" };
  }
  const uses = sliceWorldModel(model, { of: [pieceName], show: "uses" });
  if (uses.shownCount > 1 && uses.shownCount < total) {
    return { label: "Filter connections", show: "uses" };
  }
  const usedBy = sliceWorldModel(model, { of: [pieceName], show: "usedBy" });
  if (usedBy.shownCount > 1 && usedBy.shownCount < total) {
    return { label: "Filter connections", show: "usedBy" };
  }
  return null;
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

/** The page's door id where `piece` offers opening `name` (or `from C` for a doorless call). */
export function offersDoorId(piece: string, name: string): string {
  return `offers:${piece}:${name}`;
}

/** The page's door id where `from`'s calls to `to` leave. */
export function usesDoorId(from: string, to: string): string {
  return `uses:${from}:${to}`;
}

/** The page's door id for an unmatched reference `label` under `basis` on `piece`. */
export function ghostDoorId(piece: string, basis: string, label: string): string {
  return `ghost:${piece}:${basis}:${label}`;
}

/** The page's door id for a grouped unmatched-reference stub on one wall of `piece`. */
export function ghostGroupDoorId(piece: string, wall: string): string {
  return `ghost-group:${piece}:${wall}`;
}

const BOARD_NAME = /^[A-Za-z0-9_-]+$/u;
const SCANNED_BASES: ReadonlySet<string> = new Set(["source", "contract", "configuration"]);
const GHOST_BASES: ReadonlySet<string> = new Set(["contract", "configuration"]);

function buildDeclaredId(from: string, to: string, dependency: boolean, doorName?: string, over?: string): string {
  const wire: Wire = {
    from,
    to,
    basis: "declared",
    edges: 1,
    lines: [],
    ...(dependency ? { dependency: true as const } : {}),
    ...(doorName !== undefined ? { door: { name: doorName } } : {}),
    ...(over !== undefined ? { over } : {})
  };
  return declaredWireId(wire);
}

function parseDeclaredTail(
  from: string,
  to: string,
  tail: string,
  originalId: string
): { dependency: boolean; door?: string; over?: string } | undefined {
  if (!tail.startsWith("[") || !tail.endsWith("]")) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(tail);
  } catch {
    return undefined;
  }
  if (!Array.isArray(parsed) || parsed.length !== 3) return undefined;
  const [verb, door, over] = parsed as [unknown, unknown, unknown];
  if (verb !== "to" && verb !== "depends on") return undefined;
  if (door !== null && (typeof door !== "string" || door === "")) return undefined;
  if (over !== null && (typeof over !== "string" || over === "")) return undefined;
  const dependency = verb === "depends on";
  const doorName = door ?? undefined;
  const overText = over ?? undefined;
  if (buildDeclaredId(from, to, dependency, doorName, overText) !== originalId) return undefined;
  return {
    dependency,
    ...(doorName !== undefined ? { door: doorName } : {}),
    ...(overText !== undefined ? { over: overText } : {})
  };
}

function declaredLabel(dependency: boolean, over?: string): string | undefined {
  if (dependency && over !== undefined) return `depends on over ${over}`;
  if (dependency) return "depends on";
  if (over !== undefined) return `over ${over}`;
  return undefined;
}

function parseDeclaredLabel(label: string | undefined): { dependency: boolean; over?: string } | undefined {
  if (label === undefined) return { dependency: false };
  if (label === "depends on") return { dependency: true };
  if (label.startsWith("depends on over ") && label.length > "depends on over ".length) {
    return { dependency: true, over: label.slice("depends on over ".length) };
  }
  if (label.startsWith("over ") && label.length > "over ".length) {
    return { dependency: false, over: label.slice("over ".length) };
  }
  return undefined;
}

function offersDoorParts(address: Address): { piece: string; door: string } | undefined {
  if (address.kind !== "door") return undefined;
  const match = /^([A-Za-z0-9_-]+)\.([\s\S]+)$/u.exec(address.name);
  return match ? { piece: match[1], door: match[2] } : undefined;
}

/**
 * Translates a World Map focus into its canonical held address or reference.
 * Reads only the focus's kind and id, so the page, tests, and CLI produce identical
 * text without needing a board model. Returns undefined for malformed ids.
 */
export function focusHeld(focus: WorldFocus): Held | undefined {
  switch (focus.kind) {
    case "piece":
      return BOARD_NAME.test(focus.id) ? { kind: "system", name: focus.id } : undefined;
    case "region":
      return BOARD_NAME.test(focus.id) ? { kind: "region", name: focus.id } : undefined;
    case "token":
      return focus.id !== "" ? { kind: "token", name: focus.id } : undefined;
    case "door": {
      if (focus.id.startsWith("offers:")) {
        const rest = focus.id.slice("offers:".length);
        const colon = rest.indexOf(":");
        if (colon <= 0) return undefined;
        const piece = rest.slice(0, colon);
        const name = rest.slice(colon + 1);
        return BOARD_NAME.test(piece) && name !== "" ? { kind: "door", name: `${piece}.${name}` } : undefined;
      }
      if (focus.id.startsWith("uses:")) {
        const rest = focus.id.slice("uses:".length);
        const colon = rest.indexOf(":");
        if (colon <= 0) return undefined;
        const from = rest.slice(0, colon);
        const to = rest.slice(colon + 1);
        return BOARD_NAME.test(from) && BOARD_NAME.test(to) ? { kind: "door", name: `${from}>${to}` } : undefined;
      }
      if (focus.id.startsWith("ghost:")) {
        const rest = focus.id.slice("ghost:".length);
        const first = rest.indexOf(":");
        if (first <= 0) return undefined;
        const piece = rest.slice(0, first);
        const afterPiece = rest.slice(first + 1);
        const second = afterPiece.indexOf(":");
        if (second <= 0) return undefined;
        const basis = afterPiece.slice(0, second);
        const label = afterPiece.slice(second + 1);
        return BOARD_NAME.test(piece) && GHOST_BASES.has(basis) && label !== ""
          ? { kind: "door", name: `${piece}?${basis}.${label}` }
          : undefined;
      }
      // Grouped wall stubs (`ghost-group:<piece>:<wall>`) depend on layout-time wall assignment and are intentionally
      // omitted from canonical Format 4 links; the Explorer shell projects them into the Pin Tray directly.
      return undefined;
    }
    case "road":
    case "crossing": {
      const match = /^([A-Za-z0-9_-]+)>([A-Za-z0-9_-]+):([\s\S]*)$/u.exec(focus.id);
      if (!match) return undefined;
      const [, from, to, tail] = match;
      const endKind = focus.kind === "crossing" ? "region" : "system";
      const declared = parseDeclaredTail(from, to, tail, focus.id);
      if (declared) {
        const toAddress: Address = declared.door !== undefined
          ? { kind: "door", name: `${to}.${declared.door}` }
          : { kind: endKind, name: to };
        const label = declaredLabel(declared.dependency, declared.over);
        return {
          from: { kind: endKind, name: from },
          to: toAddress,
          kind: "declared",
          ...(label !== undefined ? { label } : {})
        };
      }
      if (focus.kind === "crossing") return undefined;
      const incidental = tail.endsWith(":incidental");
      const beforeIncidental = incidental ? tail.slice(0, -":incidental".length) : tail;
      const colon = beforeIncidental.lastIndexOf(":");
      if (colon === -1) return undefined;
      const basis = beforeIncidental.slice(colon + 1);
      if (!SCANNED_BASES.has(basis)) return undefined;
      const doorName = beforeIncidental.slice(0, colon);
      const toAddress: Address = doorName !== ""
        ? { kind: "door", name: `${to}.${doorName}` }
        : { kind: "system", name: to };
      return {
        from: { kind: "system", name: from },
        to: toAddress,
        kind: basis,
        ...(incidental ? { label: "incidental" } : {})
      };
    }
  }
}

/**
 * Translates a held address or reference back into its exact World Map focus.
 * Returns undefined for non-board items, malformed names, or references too loose
 * to identify one road or crossing (which `onThisBoard` resolves to candidates).
 */
export function heldFocus(held: Held): WorldFocus | undefined {
  if (!isReference(held)) {
    switch (held.kind) {
      case "system":
        return BOARD_NAME.test(held.name) ? { kind: "piece", id: held.name } : undefined;
      case "region":
        return BOARD_NAME.test(held.name) ? { kind: "region", id: held.name } : undefined;
      case "token":
        return held.name !== "" ? { kind: "token", id: held.name } : undefined;
      case "door": {
        const match = /^([A-Za-z0-9_-]+)([.>?])([\s\S]+)$/u.exec(held.name);
        if (!match) return undefined;
        const [, piece, sep, rest] = match;
        if (sep === ".") return { kind: "door", id: offersDoorId(piece, rest) };
        if (sep === ">") return BOARD_NAME.test(rest) ? { kind: "door", id: usesDoorId(piece, rest) } : undefined;
        const dot = rest.indexOf(".");
        if (dot <= 0) return undefined;
        const basis = rest.slice(0, dot);
        const label = rest.slice(dot + 1);
        return GHOST_BASES.has(basis) && label !== "" ? { kind: "door", id: ghostDoorId(piece, basis, label) } : undefined;
      }
      default:
        return undefined;
    }
  }
  if (held.kind === undefined) return undefined;
  if (held.from.kind === "system" && BOARD_NAME.test(held.from.name)) {
    const toDoor = offersDoorParts(held.to);
    const toName = toDoor ? toDoor.piece : held.to.kind === "system" && BOARD_NAME.test(held.to.name) ? held.to.name : undefined;
    if (toName === undefined) return undefined;
    if (held.kind === "declared") {
      const parsed = parseDeclaredLabel(held.label);
      if (!parsed) return undefined;
      return { kind: "road", id: buildDeclaredId(held.from.name, toName, parsed.dependency, toDoor?.door, parsed.over) };
    }
    if (SCANNED_BASES.has(held.kind)) {
      if (held.label !== undefined && held.label !== "incidental") return undefined;
      return {
        kind: "road",
        id: `${held.from.name}>${toName}:${toDoor?.door ?? ""}:${held.kind}${held.label === "incidental" ? ":incidental" : ""}`
      };
    }
    return undefined;
  }
  if (held.from.kind === "region" && BOARD_NAME.test(held.from.name)) {
    if (held.kind !== "declared") return undefined;
    const toDoor = offersDoorParts(held.to);
    const toName = toDoor ? toDoor.piece : held.to.kind === "region" && BOARD_NAME.test(held.to.name) ? held.to.name : undefined;
    if (toName === undefined) return undefined;
    const parsed = parseDeclaredLabel(held.label);
    if (!parsed) return undefined;
    return { kind: "crossing", id: buildDeclaredId(held.from.name, toName, parsed.dependency, toDoor?.door, parsed.over) };
  }
  return undefined;
}

/** What a held thing is on this board: one standing focus, several matching roads/crossings when written without a kind, or not on this board. */
export type OnBoard =
  | { outcome: "one"; focus: WorldFocus }
  | { outcome: "several"; candidates: WorldFocus[] }
  | { outcome: "not on this board" };

function focusStands(
  model: Pick<WorldModel, "pieces" | "regions" | "roads" | "crossings" | "tokens">,
  doorIds: ReadonlySet<string>,
  focus: WorldFocus
): boolean {
  switch (focus.kind) {
    case "piece": return model.pieces.some((piece) => piece.name === focus.id);
    case "region": return model.regions.some((region) => region.name === focus.id);
    case "road": return model.roads.some((road) => road.id === focus.id);
    case "crossing": return model.crossings.some((crossing) => crossing.id === focus.id);
    case "door": return doorIds.has(focus.id);
    case "token": return model.tokens.some((token) => token.key === focus.id);
  }
}

/** Resolves a held thing against a live board model and its drawn door ids. */
export function onThisBoard(
  model: Pick<WorldModel, "pieces" | "regions" | "roads" | "crossings" | "tokens">,
  doorIds: ReadonlySet<string>,
  held: Held
): OnBoard {
  const exact = heldFocus(held);
  if (exact) {
    return focusStands(model, doorIds, exact) ? { outcome: "one", focus: exact } : { outcome: "not on this board" };
  }
  if (!isReference(held) || held.kind !== undefined) {
    return { outcome: "not on this board" };
  }
  if (held.from.kind === "system" && BOARD_NAME.test(held.from.name)) {
    const fromName = held.from.name;
    const toSystem = held.to.kind === "system" && BOARD_NAME.test(held.to.name) ? held.to.name : undefined;
    const toDoor = offersDoorParts(held.to);
    if (!toSystem && !toDoor) return { outcome: "not on this board" };
    const candidates: WorldFocus[] = model.roads
      .filter((road) => road.from === fromName && (toSystem
        ? road.to === toSystem
        : road.to === toDoor!.piece && road.door?.name === toDoor!.door))
      .map((road) => ({ kind: "road", id: road.id }));
    if (candidates.length === 0) return { outcome: "not on this board" };
    return candidates.length === 1 ? { outcome: "one", focus: candidates[0] } : { outcome: "several", candidates };
  }
  if (held.from.kind === "region" && BOARD_NAME.test(held.from.name)) {
    const fromName = held.from.name;
    const toRegion = held.to.kind === "region" && BOARD_NAME.test(held.to.name) ? held.to.name : undefined;
    const toDoor = offersDoorParts(held.to);
    if (!toRegion && !toDoor) return { outcome: "not on this board" };
    const candidates: WorldFocus[] = model.crossings
      .filter((crossing) => crossing.from === fromName && (toRegion
        ? crossing.to === toRegion
        : crossing.to === toDoor!.piece && crossing.door?.name === toDoor!.door))
      .map((crossing) => ({ kind: "crossing", id: crossing.id }));
    if (candidates.length === 0) return { outcome: "not on this board" };
    return candidates.length === 1 ? { outcome: "one", focus: candidates[0] } : { outcome: "several", candidates };
  }
  return { outcome: "not on this board" };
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

/** The road and crossing ids directly revealed by one focused piece, door, road, region or crossing. */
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
  } else if (focus.kind === "region") {
    const region = model.regions.find((candidate) => candidate.name === focus.id);
    const regionPieces = new Set(region?.pieces ?? []);
    for (const road of model.roads) {
      if (regionPieces.has(road.from) || regionPieces.has(road.to)) {
        shown.add(road.id);
      }
    }
    for (const crossing of model.crossings) {
      if (crossing.from === focus.id || crossing.to === focus.id) {
        shown.add(crossing.id);
      }
    }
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
