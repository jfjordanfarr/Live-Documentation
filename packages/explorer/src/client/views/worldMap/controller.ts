/**
 * The World Map, drawn.
 *
 * @remarks
 * Everything here touches the DOM: the SVG the board is drawn into, the tools,
 * the panel that shows evidence and the help. The numbers come
 * from `projection.ts`, `layout.ts` and `model.ts`, which are pure and tested;
 * this module only draws what they return and answers the pointer.
 */

import { renderBoard, type Board } from "@live-documentation/engine/live-docs/board";
import type { Ghost, ServedDoor, StandsOn, WireLine } from "@live-documentation/engine/live-docs/boardGraph";
import { fileAt, type LiveDocGraph } from "@live-documentation/engine/live-docs/graph";

import { escapeHtml } from "../../graph-helpers";
import { formatNestedRepoStatus, NESTED_REPO_GLYPH_PATHS, nestedRepoGlyphMarkup, type NestedRepository } from "../../nested-repos";
import { activePalette, mix, rgba, whenPaletteChanges, type WorldForm } from "../../palette";
import { APPEARANCE_ICON, CLOSE_ICON, CONNECTIONS_ICON, FROM_ABOVE_ICON, iconButton, MOON_ICON, MORE_ICON, TURN_LEFT_ICON, TURN_RIGHT_ICON } from "../../panels/icon-button";
import { localMapHref } from "../../persistence/plain-address";
import { referenceKey, referenceRowName } from "../../reference";
import { NO_REST, restAt, restedOn, restsAt, type PointerRest } from "../pointerRest";
import {
  FLOAT,
  GRID,
  autoPlace,
  boxOverlapArea,
  buildZoneRoadBundles,
  bundleStrokeWidth,
  clamp,
  clampOrbitGroundPoint,
  clampStubArmLength,
  corners,
  countPointsInBox,
  coveredArea,
  createSpatialBoxGrid,
  createSpatialPointGrid,
  doorLabelGap,
  drawOrder,
  ensureTopLabelClearance,
  forEachSpatialBox,
  framePinSubjects,
  shouldPanOnlyOnCanvasPin,
  groundCurve,
  hitPieceFootprint,
  hitPieceSurface3D,
  inRect,
  insertSpatialBox,
  isBarelyPeekingPiece,
  isCacheableLabelMove,
  labelAnchor,
  labelMoves,
  nearerOccludingPieces,
  nearestRoads,
  panelDocked,
  pixelsToUnits,
  placePiece,
  polygonBounds,
  rectAround,
  roadCurve,
  shouldBundleZoneRoads,
  shouldResetLabelSlots,
  silhouette,
  sortWallDoors,
  spanWithin,
  spreadTokens,
  tankRimAnchors,
  tokenLabelSteps,
  unitsToPixels,
  wallOf,
  wallPoint,
  wallSlotFraction,
  zoneBundleCurve,
  zoneBundleEndpoints,
  zoneHeaderAnchor,
  type Anchor,
  type Avoid,
  type IndexedPoint,
  type LabelMove,
  type Placed,
  type Rect,
  type RoadCurve,
  type ScreenBox,
  type SpatialBoxGrid,
  type Wall,
  type ZoneRoadBundle
} from "./layout";
import {
  focusConnectionIds,
  focusEquals,
  focusKey,
  ghostDoorId,
  ghostGroupDoorId,
  isSafeExternalUrl,
  offersDoorId,
  pieceFilterAction,
  quietConnections,
  regionsOf,
  roadCrosses,
  sliceWorldModel,
  usesDoorId,
  type ExternalLink,
  type SlicedWorldModel,
  type WorldCrossing,
  type WorldFocus,
  type WorldModel,
  type WorldRoad,
  type WorldSlice,
  type WorldSliceShow
} from "./model";
import { namespaceWorldPrintIds } from "./print-svg";
import {
  MIN_ELEVATION,
  REST_ELEVATION,
  TOP_DOWN,
  WORLD_LOD_BASE_PIECE_PX,
  bezierAt,
  cameraUpdateNeedsSettle,
  clampDoorPortRadiusPx,
  cuboidFaces,
  dashPhaseOffsetPx,
  depthOf,
  doorPortSvgTransform,
  evalCubic2,
  evalCubic2Tangent,
  facing,
  fitScreen,
  fromScreen,
  lookDown,
  lookUp,
  looksDown,
  orbitFrame,
  pointInPolygon,
  project,
  projectWallAperture,
  ring,
  screenPointOf3D,
  shade,
  shouldCollapseWallPorts,
  smooth,
  splitFrontWallRoadSegments,
  toScreen,
  turnScreenAroundPivot,
  unproject,
  unprojectAtHeight,
  worldDoorPortRadiusPx,
  worldEffectivePiecePx,
  worldZoomLodBand,
  zoomAt,
  type Camera,
  type FloorSeen,
  type Cubic2,
  type OrbitPivot3D,
  type Pivot,
  type Point2,
  type Point3,
  type Screen,
  type ScreenQuad,
  type WorldZoomLodBand
} from "./projection";
import { doorServingCandidates, resolveDoorSymbol, resolveDoorTarget, wireEndsOf, wireFilesOf, type ResolvedDoorTarget } from "./way-down";

const SVG = "http://www.w3.org/2000/svg";

/**
 * Where a piece's two lines stand above the top of its outline, in screen pixels: the second line's box ends a few
 * pixels clear of the outline, and the name stands one line above it.
 */
const SUB_DY = -6;
const NAME_DY = -23;
const NESTED_GLYPH_GAP = 5;
const NESTED_GLYPH_WIDTH = 14;
const NESTED_GLYPH_FOOTPRINT = NESTED_GLYPH_GAP + NESTED_GLYPH_WIDTH;
/** How far a label may move sideways, in fractions of its own width: up to half, so that it stays over what it names. */
const SHIFTS = [0, -0.25, 0.25, -0.5, 0.5];
const PIECE_SHIFTS = [0, -0.25, 0.25, -0.5, 0.5, -0.75, 0.75];
/**
 * Where a piece's label may move from where it rests when a nearer piece's label, a visible wire, an unmatched stub,
 * or any piece's outline is in its way: above its piece, up and sideways; then below its piece, clear of strands.
 * When displaced more than `8 px` from its own silhouette, `settleLabels` attaches a quiet `.w-label-leader` hairline.
 */
const LABEL_MOVES = [...labelMoves([0, -14, -26], PIECE_SHIFTS), ...labelMoves([0, 14, 26], PIECE_SHIFTS).map((move) => ({ ...move, below: true }))];
/** The longest strand a piece hangs, in board pixels: the longest `drawStrands` draws. */
const LONGEST_STRAND = 26;
/** Maximum underside dependency strands drawn per piece so heavy-dependency pieces stay crisp instead of forming a dense comb. */
export const MAX_VISIBLE_STRANDS = 8;
/** Half-size in CSS pixels of every rendered World Map door port (`10×10 px` square for offers, `r = 5 px` circle for uses). */
export const DOOR_PORT_RADIUS = 5;
/** Outer stroke half (`1 px` at `stroke-width: 2`) plus `2 px` label breathing margin around visible door ports. */
export const DOOR_PORT_LABEL_PAD = 3;

/**
 * Computes the rendered half-size (in CSS pixels, excluding stroke) of a single World Map door port at the current
 * zoom and LOD band, shared by fixed-glyph scaling and label settling so obstacle boxes match the painted glyph.
 */
export function resolvedDoorPortHalfPx(
  lod: WorldZoomLodBand,
  denseDoors: boolean,
  activePortRadius: number,
  k: number,
  wall?: { wallHeightBoard: number; wallSpanBoard: number; wallCount: number }
): number {
  if (!wall) {
    return activePortRadius;
  }
  if (lod === "L3") {
    const rawL3HalfPx = worldDoorPortRadiusPx(WORLD_LOD_BASE_PIECE_PX * k, lod, DOOR_PORT_RADIUS);
    return clampDoorPortRadiusPx(rawL3HalfPx, wall.wallHeightBoard * k, wall.wallSpanBoard * k, wall.wallCount);
  }
  if (denseDoors && (lod === "L1" || lod === "L2")) {
    const wallHeightPx = wall.wallHeightBoard * k;
    const minHalf = Number.isFinite(wallHeightPx) && wallHeightPx < 5.6
      ? Math.max(0.8, (wallHeightPx - 1.2) * 0.42)
      : 1.6;
    return clampDoorPortRadiusPx(activePortRadius, wallHeightPx, wall.wallSpanBoard * k, wall.wallCount, minHalf);
  }
  return activePortRadius;
}
/** Minimum piece count before `L1`/`L2` piece names settle by priority and cull overlapping non-priority labels. */
export const DENSE_LABEL_CULL_MIN = 16;
/** Piece count above which `L1` hides unfocused `.w-door-group` markers so dense boards stay calm. */
export const DENSE_DOOR_HIDE_MIN = 20;
/** Piece count above which off-viewport labels and stub arms (beyond {@link LABEL_VIEWPORT_MARGIN}) defer settling until visible. */
export const DENSE_VIEWPORT_CULL_MIN = 24;
/** Screen-pixel padding around the viewport when skipping far off-screen labels and stub arms on large boards. */
const LABEL_VIEWPORT_MARGIN = 200;
/** Maximum non-focused resting piece names allowed per top-level region on dense `L1` boards so landmarks lead. */
export const DENSE_L1_MAX_NAMES_PER_REGION = 6;

/** Priority key for dense-board (`>= 16` pieces) label settling: focused/hovered, then neighbor, then hub degree, then depth. */
export interface PieceLabelPriority {
  /** `0` for actively focused, hovered, or pinned piece; `1` for direct neighbor or active focus member; `2` otherwise. */
  tier: 0 | 1 | 2;
  /** Total incident roads on the active board model (higher wins). */
  degree: number;
  /** Camera-space depth (larger is nearer the viewer). */
  depth: number;
}

/** Orders piece labels on dense boards so focused pieces, their neighbors, and high-degree hubs claim slots first. */
export function comparePieceLabelPriority(a: PieceLabelPriority, b: PieceLabelPriority): number {
  return (a.tier - b.tier) || (b.degree - a.degree) || (b.depth - a.depth);
}

function parseCoordPair(value: string | undefined, fallbackX = 0, fallbackY = 0): [number, number] {
  if (!value) {
    return [fallbackX, fallbackY];
  }
  const comma = value.indexOf(",");
  if (comma < 0) {
    return [fallbackX, fallbackY];
  }
  const x = Number(value.slice(0, comma));
  const y = Number(value.slice(comma + 1));
  return [Number.isFinite(x) ? x : fallbackX, Number.isFinite(y) ? y : fallbackY];
}

/**
 * Escapes text for HTML and inserts `<wbr>` break opportunities after `://`, `/`, `.`, and `:` so long endpoint
 * addresses wrap cleanly at structural separators instead of splitting mid-word while keeping `textContent` identical.
 */
export function escapeBreakableText(text: string): string {
  return escapeHtml(text).replace(/:\/\/|[/.:]/gu, (match) => `${match}<wbr>`);
}

/** True when `text` is a scheme-prefixed URI/address (rendered in the evidence panel, never floated over the board SVG). */
export function isRawAddress(text: string): boolean {
  return /^[a-z][a-z0-9+.-]*:\/\//iu.test(text.trim());
}

/** Short trailing path segment for an address link inside a compact relation row; full URI stays in title/copy/panel. */
function shortAddressName(address: string): string | null {
  const trimmed = address.trim().replace(/\/+$/u, "");
  const schemeEnd = trimmed.indexOf("://");
  if (schemeEnd < 0) return null;
  const slash = trimmed.lastIndexOf("/");
  if (slash <= schemeEnd + 2) return null;
  const segment = trimmed.slice(slash + 1);
  return segment.length > 0 && segment.length <= 40 ? segment : null;
}

/** Compact human-readable form for scheme-prefixed URIs inside transient hover peeks (full verbatim URI stays in pinned panels). */
export function hoverAddressLabel(text: string): string {
  return text.replace(/[a-z][a-z0-9+.-]*:\/\/[^\s,)>\]]+/giu, (uri) => {
    const short = shortAddressName(uri);
    if (short) return short;
    const withoutScheme = uri.slice(uri.indexOf("://") + 3).replace(/\/+$/u, "");
    return withoutScheme || uri;
  });
}

function capitalizeKind(kind: string): string {
  return kind.length > 0 ? kind[0].toUpperCase() + kind.slice(1) : kind;
}

function closestBoxToPoint(box: ScreenBox, px: number, py: number): { x: number; y: number; dist: number } {
  const x = clamp(px, box.left, box.right);
  const y = clamp(py, box.top, box.bottom);
  return { x, y, dist: Math.hypot(px - x, py - y) };
}

function closestPointOnSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): Point2 {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-9) return [ax, ay];
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / lenSq, 0, 1);
  return [ax + dx * t, ay + dy * t];
}

function closestBoxToPolygon(box: ScreenBox, poly: readonly Point2[]): { a: Point2; b: Point2; dist: number } {
  if (poly.length === 0) {
    const cx = (box.left + box.right) / 2;
    const cy = (box.top + box.bottom) / 2;
    return { a: [cx, cy], b: [cx, cy], dist: 0 };
  }
  const mx = (box.left + box.right) / 2;
  const my = (box.top + box.bottom) / 2;
  const boxPts: Point2[] = [
    [box.left, box.top], [mx, box.top], [box.right, box.top],
    [box.left, my], [box.right, my],
    [box.left, box.bottom], [mx, box.bottom], [box.right, box.bottom]
  ];
  let bestA: Point2 = boxPts[0];
  let bestB: Point2 = poly[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < poly.length; i += 1) {
    const p1 = poly[i];
    const p2 = poly[(i + 1) % poly.length];
    const fromVertex = closestBoxToPoint(box, p1[0], p1[1]);
    if (fromVertex.dist < bestDist) {
      bestDist = fromVertex.dist;
      bestA = [fromVertex.x, fromVertex.y];
      bestB = p1;
    }
    for (const bp of boxPts) {
      const q = closestPointOnSegment(bp[0], bp[1], p1[0], p1[1], p2[0], p2[1]);
      const d = Math.hypot(bp[0] - q[0], bp[1] - q[1]);
      if (d < bestDist) {
        bestDist = d;
        bestA = bp;
        bestB = q;
      }
    }
  }
  return { a: bestA, b: bestB, dist: bestDist };
}

/** What a left-click on the World Map canvas does: background clicks dismiss an open pinned panel (keeping held pins) or clear transient hover. */
export type BoardClickAction = "clear-hover" | "dismiss-panel" | "unpin-active" | "pin";

/**
 * Pure click rule matching the emergent World Map pin/panel grammar:
 * - clicking empty board background dismisses the open pinned panel (keeping held pins on the board) or clears transient hover;
 * - clicking the currently active pinned target unpins it;
 * - clicking any other target (including a held pin while the panel is closed) pins/promotes it.
 */
export function resolveBoardClick(hit: WorldFocus | null, activePin: WorldFocus | null): BoardClickAction {
  if (!hit) {
    return activePin ? "dismiss-panel" : "clear-hover";
  }
  return focusEquals(activePin, hit) ? "unpin-active" : "pin";
}

/** Emergent 4-state World Map visual focus classification (`hover > activePin > cumulative pins > rest`). */
export interface WorldDimmingPlan {
  /** Whether any dimming is active (false only at rest: no hover, no active pin, no held pins). */
  hasFocus: boolean;
  /** Single visual focus when hovering or inspecting an open pinned panel; `null` at rest or in cumulative panel-closed state. */
  visual: WorldFocus | null;
  /** The one focus driving `visual`, or every held pin when the panel is closed with pins. */
  focuses: readonly WorldFocus[];
  /** True only when inspecting an active pin with no hover over a multi-pin trail (prior pins render as `.dim-trail`). */
  includeTrail: boolean;
  /** Whether non-bright roads and crossings should receive `.dim`. */
  dimsRoads: boolean;
  /** Whether non-bright tags should receive `.dim`. */
  dimsTags: boolean;
  /** Whether non-bright piece nodes should receive `.dim-soft`. */
  dimsPieces: boolean;
  /** Whether non-bright token nodes should receive `.dim`. */
  dimsTokens: boolean;
  brightRoads: Set<string>;
  brightCrossings: Set<string>;
  brightPieces: Set<string>;
  /** Pieces whose wall doors all stay undimmed (from piece, region, token, or crossing focus). */
  wholeDoorPieces: Set<string>;
  /** Specific door keys kept undimmed when a focus narrows to a road or door. */
  brightDoorKeys: Set<string>;
  brightTokens: Set<string>;
  /** Regions explicitly targeted by `focuses` (plus crossings' two regions). */
  activeRegions: Set<string>;
}

/**
 * Pure computation of the World Map's emergent 4-state dimming sets:
 * A. Rest (`hover = null, activePin = null, pins = []`): nothing dimmed.
 * B. Hovering (`hover !== null`): `hover` and its 1-hop interactors/wires stay bright; everything else dims (no `.dim-trail`).
 * C. Panel open (`activePin !== null, hover = null`): `activePin` and its 1-hop stay bright; earlier pins dim to `.dim-trail`.
 * D. Panel closed with pins (`activePin === null, hover === null, pins.length > 0`): all `pins` and their 1-hop stay bright with zero `.dim-trail`; everything else dims.
 */
export function computeWorldDimming(
  model: Pick<WorldModel, "pieces" | "regions" | "roads" | "crossings">,
  doors: readonly Pick<Door, "key" | "piece" | "roads">[],
  tokens: readonly { key: string; users: readonly string[] }[],
  pieceRegionNames: ReadonlyMap<string, readonly string[]>,
  hover: WorldFocus | null,
  activePin: WorldFocus | null,
  pins: readonly WorldFocus[]
): WorldDimmingPlan {
  const visual = hover ?? activePin;
  const focuses: readonly WorldFocus[] = visual ? [visual] : pins;
  const brightRoads = new Set<string>();
  const brightCrossings = new Set<string>();
  const brightPieces = new Set<string>();
  const wholeDoorPieces = new Set<string>();
  const brightDoorKeys = new Set<string>();
  const brightTokens = new Set<string>();
  const activeRegions = new Set<string>();
  if (focuses.length === 0) {
    return {
      hasFocus: false,
      visual: null,
      focuses,
      includeTrail: false,
      dimsRoads: false,
      dimsTags: false,
      dimsPieces: false,
      dimsTokens: false,
      brightRoads,
      brightCrossings,
      brightPieces,
      wholeDoorPieces,
      brightDoorKeys,
      brightTokens,
      activeRegions
    };
  }
  let dimsRoads = false;
  let dimsTags = false;
  let dimsPieces = false;
  let allDimTokens = true;
  let anyDimsTokens = false;
  const addPieceWithDoors = (name: string): void => {
    brightPieces.add(name);
    wholeDoorPieces.add(name);
  };
  for (const focus of focuses) {
    if (focus.kind === "road") {
      dimsRoads = true;
      dimsTags = true;
      allDimTokens = false;
      brightRoads.add(focus.id);
      const road = model.roads.find((candidate) => candidate.id === focus.id);
      for (const door of doors) {
        if (door.roads.includes(focus.id)) brightDoorKeys.add(door.key);
      }
      if (road) {
        dimsPieces = true;
        brightPieces.add(road.from);
        brightPieces.add(road.to);
      }
    } else if (focus.kind === "piece") {
      dimsRoads = true;
      dimsTags = true;
      dimsPieces = true;
      anyDimsTokens = true;
      addPieceWithDoors(focus.id);
      for (const road of model.roads) {
        if (road.from === focus.id || road.to === focus.id) {
          brightRoads.add(road.id);
          addPieceWithDoors(road.from);
          addPieceWithDoors(road.to);
        }
      }
      for (const token of tokens) {
        if (token.users.includes(focus.id)) brightTokens.add(token.key);
      }
    } else if (focus.kind === "token") {
      dimsRoads = true;
      dimsTags = true;
      anyDimsTokens = true;
      brightTokens.add(focus.id);
      const token = tokens.find((candidate) => candidate.key === focus.id);
      if (token) {
        dimsPieces = true;
        for (const user of token.users) addPieceWithDoors(user);
      }
    } else if (focus.kind === "door") {
      allDimTokens = false;
      const door = doors.find((candidate) => candidate.key === focus.id);
      if (door) {
        dimsRoads = true;
        dimsTags = true;
        dimsPieces = true;
        brightDoorKeys.add(door.key);
        brightPieces.add(door.piece);
        for (const roadId of door.roads) brightRoads.add(roadId);
        for (const road of model.roads) {
          if (door.roads.includes(road.id)) {
            brightPieces.add(road.from);
            brightPieces.add(road.to);
          }
        }
      }
    } else if (focus.kind === "region") {
      allDimTokens = false;
      activeRegions.add(focus.id);
      const region = model.regions.find((candidate) => candidate.name === focus.id);
      if (region) {
        dimsRoads = true;
        dimsTags = true;
        dimsPieces = true;
        const regionPieces = new Set(region.pieces);
        for (const name of regionPieces) addPieceWithDoors(name);
        for (const road of model.roads) {
          if (regionPieces.has(road.from) || regionPieces.has(road.to)) {
            brightRoads.add(road.id);
            addPieceWithDoors(road.from);
            addPieceWithDoors(road.to);
          }
        }
        for (const crossing of model.crossings) {
          if (crossing.from === focus.id || crossing.to === focus.id) {
            brightCrossings.add(crossing.id);
          }
        }
      }
    } else if (focus.kind === "crossing") {
      allDimTokens = false;
      dimsRoads = true;
      dimsTags = true;
      brightCrossings.add(focus.id);
      const crossing = model.crossings.find((candidate) => candidate.id === focus.id);
      if (crossing) {
        dimsPieces = true;
        activeRegions.add(crossing.from);
        activeRegions.add(crossing.to);
        for (const road of model.roads) {
          if (roadCrosses(model, road, crossing)) brightRoads.add(road.id);
        }
        for (const [pieceName, regs] of pieceRegionNames) {
          if (regs.includes(crossing.from) || regs.includes(crossing.to)) {
            addPieceWithDoors(pieceName);
          }
        }
      }
    }
  }
  return {
    hasFocus: true,
    visual,
    focuses,
    includeTrail: hover === null && activePin !== null && pins.length > 1,
    dimsRoads,
    dimsTags,
    dimsPieces,
    dimsTokens: anyDimsTokens && allDimTokens,
    brightRoads,
    brightCrossings,
    brightPieces,
    wholeDoorPieces,
    brightDoorKeys,
    brightTokens,
    activeRegions
  };
}

/** Where a door of the board stands on the screen, for the way in through it and out again. In CSS pixels of the window. */
export interface DoorPortalFrame {
  role: "offers" | "uses";
  /** The mark on the wall: a square where the door offers, a circle where it uses. */
  shape: "square" | "circle";
  center: Point2;
  /** The opening, lying in the wall's plane: top left, top right, bottom right, bottom left. */
  corners: ScreenQuad;
  /** The mark, which faces the reader. */
  glyphCorners: ScreenQuad;
  portRadiusPx: number;
}

/** Work out where a door stands from the board's camera. */
export function computeDoorPortalFrame(
  door: { role: "offers" | "uses"; anchor: Anchor },
  camera: Camera,
  pivot: Pivot,
  screen: Screen,
  origin: Point2 = [0, 0],
  portRadiusPx = DOOR_PORT_RADIUS
): DoorPortalFrame {
  const { center, corners, glyphCorners } = projectWallAperture(camera, pivot, screen, door.anchor.p, door.anchor.out, portRadiusPx, origin);
  return { role: door.role, shape: door.role === "offers" ? "square" : "circle", center, corners, glyphCorners, portRadiusPx };
}

/** The shared connections glyph used on the toolbar and wire links. Only the drawing is fixed, names come from the graph. */
const CONNECTION_ICON = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">${CONNECTIONS_ICON}</svg>`;
/** Crisp external-tab icon distinguishing authored external links from in-map navigation pills. */
const EXTERNAL_LINK_ICON = `<svg class="world-external-icon" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3h7v7"/><path d="M10 14 21 3"/><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/></svg>`;
/** Compact clipboard icon for copying external link URLs in sandboxed environments where popups are blocked. */
const COPY_URL_ICON = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
/** Confirmation checkmark shown briefly after copying an external URL. */
const COPIED_URL_ICON = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>`;
/** Minimum distinct unmatched references on a single building wall before collapsing into one grouped count stub. */
export const GROUPED_UNMATCHED_MIN = 4;

/** Deduplicates unmatched references on a wall by distinct `(basis, kind, name)` identity. */
export function distinctUnmatchedReferences(ghosts: readonly Ghost[]): Ghost[] {
  const seen = new Set<string>();
  const out: Ghost[] = [];
  for (const ghost of ghosts) {
    const key = `${ghost.basis}\0${ghost.opening ?? ""}\0${ghost.label}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(ghost);
  }
  return out;
}

/** Counts retained Local Map pin paths per World Map piece using longest-prefix folder ownership. */
export function countPinsByPiece(
  pieces: ReadonlyArray<{ name: string; folder: string }>,
  heldPaths: readonly string[]
): Map<string, number> {
  const normalized = pieces.map((piece) => {
    const clean = piece.folder.replace(/\\/gu, "/").replace(/^\.\//u, "").replace(/\/+$/u, "");
    return { name: piece.name, folder: clean === "." ? "" : clean };
  });
  const counts = new Map<string, number>();
  for (const rawPath of heldPaths) {
    const clean = rawPath.replace(/\\/gu, "/").replace(/^\.\//u, "").replace(/\/+$/u, "");
    if (!clean) continue;
    let bestName: string | undefined;
    let bestLength = -1;
    for (const piece of normalized) {
      const matches = piece.folder === ""
        ? true
        : clean === piece.folder || clean.startsWith(`${piece.folder}/`);
      if (matches && piece.folder.length > bestLength) {
        bestLength = piece.folder.length;
        bestName = piece.name;
      }
    }
    if (bestName !== undefined) {
      counts.set(bestName, (counts.get(bestName) ?? 0) + 1);
    }
  }
  return counts;
}

/** Standalone print-ready SVG snapshot of the current World Map view (legend stays in the print page header). */
export interface WorldMapPrintExport {
  svg: string;
  title: string;
  width: number;
  height: number;
  /** Optional active filter summary (e.g. `"Filtered to CLOUD (2 of 7)"`) for the print sheet header. */
  filterLabel?: string;
  /** Same count as Show connections, excluding roads revealed by the current focus. */
  hiddenConnectionsLabel?: string;
}

/** Say how many connections the current board leaves out, both on screen and on paper. */
export function formatHiddenConnections(count: number): string | undefined {
  return count > 0 ? `${count} ${count === 1 ? "connection" : "connections"} hidden` : undefined;
}

/** Formats a file count with consistent English thousands separators. */
const formatFileCount = (files: number): string => `${files.toLocaleString("en-US")} file${files === 1 ? "" : "s"}`;

/** Formats a World Map piece's file and symbol counts with consistent English thousands separators. */
export function formatPieceCounts(files: number, symbols: number): string {
  return `${formatFileCount(files)} · ${symbols.toLocaleString("en-US")} symbol${symbols === 1 ? "" : "s"}`;
}

/** Axis-aligned rectangle in a shared SVG coordinate system. */
export interface PrintHaloBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Returns the tight bounding box enclosing all non-empty rectangles in a shared coordinate space, or `null` when empty. */
export function unionPrintBoxes(boxes: readonly PrintHaloBox[]): PrintHaloBox | null {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const box of boxes) {
    if (box.width <= 0 || box.height <= 0) continue;
    if (box.x < minX) minX = box.x;
    if (box.y < minY) minY = box.y;
    if (box.x + box.width > maxX) maxX = box.x + box.width;
    if (box.y + box.height > maxY) maxY = box.y + box.height;
  }
  if (!Number.isFinite(minX)) return null;
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/** Whether a World Map toolbar action should be rendered; read-only snapshots omit `Save board`. */
export function shouldIncludeBoardTool(act: string, readOnlyShare: boolean): boolean {
  return !(readOnlyShare && act === "save");
}

/** Prefixes every flat CSS selector in an exported World Map SVG stylesheet so rules never leak onto the host print sheet. */
export function scopeWorldPrintCss(css: string, scope = ".world-print-svg"): string {
  return css.replace(/([^{}]+)\{/gu, (full, rawSelectors: string) => {
    const trimmed = rawSelectors.trim();
    if (!trimmed || trimmed.startsWith("@")) return full;
    const scoped = trimmed
      .split(",")
      .map((part) => {
        const selector = part.trim();
        if (!selector) return selector;
        if (selector === "svg") return scope;
        return selector.startsWith(scope) ? selector : `${scope} ${selector}`;
      })
      .join(", ");
    const leading = /^\s*/u.exec(rawSelectors)?.[0] ?? "";
    return `${leading}${scoped} {`;
  });
}

const CONNECTIONS_ON_WORDS = "Show connections: hide resting connections on this board";
const CONNECTIONS_OFF_WORDS = "Show connections: draw resting connections on this board";

/**
 * The board's bottom-dock tools, four groups parted by rules: fit, turning the camera, Show connections & Built on,
 * and Appearance (which pairs Palette with Dark board) & More (which holds Snap to grid, Reset layout, and Save board in an upward menu).
 * Each is an icon with its name, and its key where it has one, in its tooltip (the owner, 2026-10-30:
 * "everything is an icon and text only appears when it is user-authored"). The drawings are the application's own.
 */
interface BoardToolSpec {
  act: string;
  label: string;
  key?: string;
  toggle?: boolean;
  words?: string;
  drawing: string;
}

const TOOLS: BoardToolSpec[][] = [
  [
    { act: "fit", label: "Fit", key: "F", drawing: '<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>' }
  ],
  [
    // Open circular arrows, the usual sign for turning; a cube with its top face filled, the usual sign for a view from
    // above; layers, for what lies under the things. First drawn as arcs round a diamond, an arrow onto a box and a
    // block on strands, which read as gauges, a download and a stool (2026-11-12).
    { act: "rotl", label: "Turn left", key: "Q", drawing: TURN_LEFT_ICON },
    { act: "rotr", label: "Turn right", key: "E", drawing: TURN_RIGHT_ICON },
    { act: "tilt", label: "Look straight down", key: "T", toggle: true, drawing: FROM_ABOVE_ICON }
  ],
  // One unified Show Connections toggle across World Map, 3D, and 2D (2026-12-15): nothing on the board moves when
  // resting connections are hidden or drawn; hovering, focusing, or pinning reveals direct connections interactively.
  [
    { act: "connections", label: "Show connections", toggle: true, words: CONNECTIONS_ON_WORDS, drawing: CONNECTIONS_ICON },
    { act: "under", label: "Built on", key: "U", toggle: true, drawing: '<path d="M12 4 20 8.5 12 13 4 8.5Z"/><path d="m4 12.5 8 4.5 8-4.5M4 16.5 12 21l8-4.5"/>' },
    { act: "sky", label: "Dark board", key: "D", toggle: true, drawing: MOON_ICON }
  ],
  [
    { act: "appearance", label: "Appearance", drawing: APPEARANCE_ICON },
    { act: "more", label: "More board options", drawing: MORE_ICON }
  ]
];

const MORE_TOOLS: BoardToolSpec[] = [
  { act: "snap", label: "Snap to grid", key: "G", toggle: true, drawing: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M9.33 4v16M14.67 4v16M4 9.33h16M4 14.67h16"/>' },
  // Checked while a reset stands that a second press takes back (see `resetLayout`).
  { act: "reset", label: "Reset layout", key: "R", toggle: true, drawing: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>' },
  { act: "save", label: "Save board", drawing: '<path d="M12 3v12M7.5 10.5 12 15l4.5-4.5M4 15v4.5h16V15"/>' }
];

/** What the pointer is on. */
export type Hover = WorldFocus;

/** World Map exploration state carried between the page shell and the board controller. */
export interface WorldMapUrlState {
  pinned?: WorldFocus | null;
  /** Earlier retained pins in the hop-by-hop trail (oldest first, excluding active `pinned`). */
  pins?: readonly WorldFocus[];
  under?: boolean;
  /** An explicit choice from a link, including `false`. Omission leaves the viewer's own choice in effect. */
  connections?: boolean;
  /** Optional derived board slice restored from `ask.slice`. */
  slice?: WorldSlice | null;
}

/** The view resolves an omitted connection setting against its board preference before drawing. */
type BoardDisplayState = WorldMapUrlState & { connections: boolean };

/** A live board supplies defaults even for choices a shared link omits. */
interface BoardState {
  pinned: Hover | null;
  pins: readonly Hover[];
  under: boolean;
  connections: boolean;
}

/** What the page's line of names says of something on the board. */
export interface WorldNamed { name: string; home?: string; kind: "system" | "name" | "line" }

/** What the controller is given: where to draw, the board and its join, the graph, and the doors out of the view. */
export interface WorldMapOptions {
  rootName?: string;
  root: HTMLElement;
  board: Board;
  boardPath: string;
  storageKey: string | null;
  model: WorldModel;
  graph: LiveDocGraph;
  /** Opens the board author’s description and declarations in the reader. */
  onReadBoard?: () => void;
  /** What stands at the lower left where the panel stands, so that the camera keeps clear of it too. */
  lowerLeft?: () => HTMLElement | null;
  /** Mounts (or clears) the board-reader book button beside the World Map header crumb. */
  onBoardBook?: (button: HTMLButtonElement | null) => void;
  /** Opens or closes the shared Appearance popover anchored above the World Map bottom dock. */
  onToggleAppearance?: (trigger: HTMLButtonElement) => void;
  /** Notified whenever the board sky switches between light and dark (including initial restore). */
  onThemeChange?: (theme: "light" | "dark") => void;
  /** Opens a file of the graph in the Local Map, from a link in a pinned panel. */
  onOpenFile?: (file: string) => void;
  /** Opens a workspace-relative directory in the Local Map (e.g. an initialized nested repository). */
  onOpenDirectory?: (directory: string) => void;
  /** Shows both ends of an individual scanned reference in the Local Map. */
  onOpenReference?: (line: WireLine) => void;
  /**
   * Opens a thing's folder in the Local Map: a double-click, keyboard activation, the link in its pinned panel, or
   * the wheel once it fills the board. Where the way down carries the question, includes the files carrying its wires.
   */
  onOpenThing?: (thing: OpenedThing) => void;
  /** The wheel has brought the board nearer, about this building where one is under the pointer; says whether another view took over from there. */
  onNearer?: (name: string | undefined) => boolean;
  /** The wheel comes nearer to this building, whose room may be made ready. */
  onApproach?: (building: { name: string; folder: string }) => void;
  /** The building the hand on the wheel has just stepped back out of, and where on the screen its floor stood and how large. */
  leftJustNow?: () => { piece: string; at: Point2; size: number } | null;
  /**
   * Opens a World Map door directly in the 2D Local Map, pinned and focused on its declaring file and
   * real symbol (or primary calling file for a `uses` door): double-click a door ring, follow `open` in a pinned
   * door's panel, or follow a served door in a pinned piece's `offers` list.
   */
  onOpenDoor?: (door: OpenedDoor) => void;
  /**
   * Whether a way down carries the question asked on the board (Tuning's Way Down, a trial of 2026-11-22), read at each
   * press and each panel drawn: a thing then opens with the files that carry its wires, a wire's pinned panel offers its
   * own way down, and the board's pin is kept for the way back.
   */
  carriesQuestion?: () => boolean;
  /** Opens a wire as the files at its two ends, pair by pair, from the link in its pinned panel. */
  onOpenWire?: (wire: { from: string; to: string; files: string[] }) => void;
  /** What the board's author says of a wire, where they do: the sentence of a story's step that stands on it. */
  saidOn?: (road: string) => string | undefined;
  /** Told which thing with a folder is pinned on the board, and that none is, as the pin changes. */
  onPinnedThing?: (thing: { name: string; folder: string } | null) => void;
  /** What the pointer or the keyboard is on, for the page's line of names, at once and before anything is shown for it. */
  onPoint?: (what: WorldNamed | null) => void;
  /** What was pressed last, and how to go back to it. */
  onLast?: (what: WorldNamed & { go: () => void }) => void;
  /** Initial display, with the viewer's own choice or the value carried by a link. */
  initialState: BoardDisplayState;
  /** Only a deliberate choice on this board changes the viewer's preference. */
  rememberConnections: (value: boolean) => void;
  /** The board's light that the reader chose, kept apart from the one a link shows. */
  rememberTheme: (theme: BoardLight) => void;
  /** Initial derived World Map slice restored from `ask.slice`. */
  initialSlice?: WorldSlice | null;
  /** Notified when pins, Built on, or Show Connections changes. */
  onStateChange?: (state: BoardState) => void;
  /** Notified when the derived World Map slice changes (or clears to `null`) so the shell can sync `ask.slice`. */
  onSliceChange?: (slice: WorldSlice | null) => void;
}

/**
 * A thing as its way down hands it to the page: its board name, its folder, and, where the question is carried, every
 * file that carries its wires, in the order a picture should take them.
 */
export interface OpenedThing {
  name: string;
  folder: string;
  wireFiles?: string[];
  /** Whether the wheel has led into it, and so into its room, and the file of the door that was under the pointer. */
  byHand?: boolean;
  doorFile?: string;
}

/** A door as its way down hands it to the page: resolved to its declaring (or calling) file and real public symbol. */
export type OpenedDoor = ResolvedDoorTarget;

interface Door {
  key: string;
  piece: string;
  toward: Point2;
  role: "offers" | "uses";
  label: string;
  sub: string;
  roads: string[];
  wall: Wall;
  anchor: Anchor;
  /** Number of doors sharing this wall (or tank rim) after grouping unmatched stubs. */
  wallCount?: number;
  /** A single unmatched reference that nothing on this board provides, with no road. */
  ghost?: Ghost;
  /** Four or more distinct unmatched references collapsed into one grouped stub on this wall. */
  ghosts?: readonly Ghost[];
  /** A door declared on the board that nothing on this board calls: drawn all the same, since a promise is never hidden. */
  declared?: ServedDoor;
}

type OtherLabelKind = "w-zone" | "w-tag" | "w-tokenlabel" | "w-doorlabel";
const OTHER_LABEL_KINDS: readonly OtherLabelKind[] = ["w-zone", "w-tag", "w-tokenlabel", "w-doorlabel"];
const NON_ZONE_LABEL_KINDS: readonly OtherLabelKind[] = ["w-tag", "w-tokenlabel", "w-doorlabel"];

interface CachedFixedNode {
  node: SVGElement;
  x: number;
  y: number;
  kind: "port" | "hit" | "other";
  doorKey?: string;
  group?: Element | null;
  width?: number;
  height?: number;
  lastK: number;
  lastLod: WorldZoomLodBand | "";
}

interface CachedGhostArm {
  bx: number;
  by: number;
  ux: number;
  uy: number;
  armEnd: number;
  owner: string;
  group: Element | null;
  lines: SVGLineElement[];
  circles: SVGCircleElement[];
}

interface CachedDoorMeta {
  door: Door;
  wallCount: number;
  /** Projected vertical wall height per unit `screen.k` (`Infinity` when viewed near straight top-down). */
  wallHeightBoard: number;
  /** Projected wall span per unit `screen.k`. */
  wallSpanBoard: number;
}

interface CachedPieceLabel {
  piece: string;
  group: SVGGElement;
  name: SVGElement | null;
  sub: SVGElement | null;
  nestedGlyph: SVGGElement | null;
  nestedGlyphOffset: SVGGElement | null;
  anchorX: number;
  anchorY: number;
}

interface CachedOtherLabel {
  node: SVGElement;
  anchorX: number;
  anchorY: number;
}

interface CachedUnmatchedBadge {
  node: SVGElement;
  group: Element | null;
}

interface CachedRoadFrontDash {
  node: SVGElement;
  prefixLength: number;
  declared: boolean;
  x: number;
  y: number;
  lastK: number;
}

interface CachedBundleGroup {
  bundle: ZoneRoadBundle;
  node: SVGGElement;
  roadIdSet: Set<string>;
}

interface CachedWallCapsule {
  wallKey: string;
  piece: string;
  wallCount: number;
  wallHeightBoard: number;
  wallSpanBoard: number;
  isTank: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  capsule: SVGGElement;
  doorGroups: SVGGElement[];
  collapsed: boolean;
}

interface DrawGeometryContext {
  pieceByName: Map<string, WorldModel["pieces"][number]>;
  placedByPiece: Map<string, Placed>;
  orderedPieces: Placed[];
  orderIndex: Map<string, number>;
  silhouettes: Map<string, { poly: Point2[]; bounds: ScreenBox }>;
}

interface Token {
  key: string;
  label: string;
  kind: "package" | "reference";
  users: string[];
  at: Point2;
}

interface Drag {
  x0: number;
  y0: number;
  /** What was pressed; the pointer is captured, so later events name the surface instead. */
  target: Element;
  secondClick?: boolean;
  moved: boolean;
  orbit: boolean;
  theta0: number;
  phi0: number;
  pivot?: OrbitPivot3D;
  piece?: string;
  screen0: Screen;
  world0: Point2;
  pos0?: Point2;
  /** Where the drawing's corner stands on the page, read once when the drag begins: nothing moves it while the drag lasts. */
  origin: Point2;
}

/** How dark a piece's footprint is on each board: its colour is the palette's, its strength the board's. */
const SHADOW_STRENGTH = { light: 0.16, dark: 0.32 } as const;

/** How much of a face a proposed thing keeps: enough to catch the pointer, while reading as clear glass. */
const HOLLOW = 0.04;

const BASIS_WORDS: Record<string, string> = {
  source: "from source",
  contract: "from a service contract",
  configuration: "from configuration",
  declared: "declared on this board"
};

/** Draws a board and answers the pointer. */
export class WorldMapController {
  private readonly root: HTMLElement;
  private readonly rootName: string;
  private readonly board: Board;
  private readonly boardPath: string;
  private readonly storageKey: string | null;
  private readonly rememberConnections: WorldMapOptions["rememberConnections"];
  private readonly rememberTheme: WorldMapOptions["rememberTheme"];
  private readonly fullModel: WorldModel;
  private model: WorldModel;
  private activeSlice: WorldSlice | null = null;
  private sliceResult: SlicedWorldModel | null = null;
  private readonly graph: LiveDocGraph;
  private readonly onOpenFile?: (file: string) => void;
  private readonly onOpenDirectory?: (directory: string) => void;
  private readonly onOpenReference?: WorldMapOptions["onOpenReference"];
  private readonly onOpenThing?: (thing: OpenedThing) => void;
  private readonly onNearer?: (name: string | undefined) => boolean;
  private readonly onApproach?: WorldMapOptions["onApproach"];
  private readonly leftJustNow?: WorldMapOptions["leftJustNow"];
  private readonly onOpenDoor?: (door: OpenedDoor) => void;
  private readonly carriesQuestion: () => boolean;
  private readonly lowerLeft: (() => HTMLElement | null) | undefined;
  private readonly onOpenWire?: WorldMapOptions["onOpenWire"];
  private readonly onPinnedThing?: WorldMapOptions["onPinnedThing"];
  private readonly saidOn?: WorldMapOptions["saidOn"];
  private readonly onPoint?: WorldMapOptions["onPoint"];
  private readonly onLast?: WorldMapOptions["onLast"];
  private readonly onStateChange?: WorldMapOptions["onStateChange"];
  private readonly onSliceChange?: WorldMapOptions["onSliceChange"];
  private readonly onBoardBook?: (button: HTMLButtonElement | null) => void;
  private readonly onToggleAppearance?: (trigger: HTMLButtonElement) => void;
  private readonly onThemeChange?: (theme: "light" | "dark") => void;
  private bookButton: HTMLButtonElement | null = null;
  private sliceChip: HTMLElement | null = null;
  private lodBand: WorldZoomLodBand = "L2";
  private lastFixedK = Number.NaN;
  private pendingInitialPin: Hover | null = null;
  private pendingInitialPins: Hover[] = [];
  private lastSnappedEvidenceKey = "";

  private readonly world: HTMLElement;
  private readonly svg: SVGSVGElement;
  private readonly defs: SVGElement;
  private readonly camGroup: SVGGElement;
  private readonly layers: Record<string, SVGGElement> = {};
  private readonly crumbs: HTMLElement;
  private readonly tools: HTMLElement;
  private readonly moreMenu: HTMLElement;
  /** Accessible visible tooltip for toolbar and help icon controls on hover or keyboard focus. */
  private readonly tooltip: HTMLElement;
  private tooltipTarget: HTMLButtonElement | null = null;
  /** One keyboard stop per piece, in the board's own order, kept across draws so that focus survives a turn. */
  private readonly focusTargets = new Map<string, SVGGElement>();
  /** The piece the keyboard is on, whose peek stands beside it as a pinned panel does. */
  private focused: string | null = null;
  /** Suppresses synthetic hover-peek when returning focus programmatically from a dismissed or cleared panel. */
  private suppressFocusPeek = false;
  private readonly evidence: HTMLElement;
  private readonly helpButton: HTMLButtonElement;
  private readonly help: HTMLElement;
  /** Says a copied address aloud: the World Map's own, so that it never shares a region with the page's. */
  private readonly status: HTMLElement;

  private readonly lastSlots = new Map<string, LabelMove>();
  private lastSlotK = Number.NaN;
  private lastSlotLod: WorldZoomLodBand = "L2";
  private camera: Camera = { theta: 0, phi: REST_ELEVATION };
  /** The view "look straight down" left and the one it went to, so that looking up again returns there if nothing turned between. */
  private lookedDown: { from: Camera; above: Camera; screen: Screen; pin: Hover | null } | null = null;
  private screen: Screen = { x: 0, y: 0, k: 1 };
  private pivot: Pivot = { x: 0, y: 0 };
  private bench: Rect = { x: 0, y: 0, w: 1400, d: 900 };
  private positions = new Map<string, Point2>();
  private readonly restPositions = new Map<string, Point2>();
  /** Where the pieces stood before a reset, kept so that the same control puts them back, until a piece is next moved. */
  private beforeReset: Map<string, Point2> | null = null;

  /** What the pointer has rested on, or the keyboard is on: the peek's subject. */
  private hover: Hover | null = null;
  /** What the pointer touches now, and its rest (`lookAtRest`). */
  private touched: Hover | null = null;
  private rest: PointerRest = NO_REST;
  private restTimer = 0;
  /** Ordered multi-pin trail; the active hop drives the evidence panel and lights its direct connections brightly. */
  private pins: Hover[] = [];
  private activePin: Hover | null = null;
  /** Retained Local Map pin counts grouped by owning World Map piece name, drawn as roof badges. */
  private retainedPinCounts = new Map<string, number>();
  /** Most recent canvas click target so double-clicking an already-active piece still enters it even after click 1 unpinned it. */
  private lastClickTarget: { h: Hover; at: number } | null = null;
  /** Incremented whenever manual camera input or a new pin cancels an active 1-hop framing tween. */
  private frameToken = 0;
  /** Camera bearing and screen framing captured before the current pin session started; restored on unpin unless manually moved. */
  private beforePinView: { camera: Camera; screen: Screen } | null = null;
  private under = false;
  private snap = false;
  private theme: BoardLight = "light";
  /** Whether resting connections between things are drawn (`false` by default, as on every map). */
  private showConnections = false;
  /**
   * The roads and crossings Show Connections (Off) leaves undrawn at this moment: every one but those of any active or
   * trailed focus (hovered, focused, or pinned), and, while Built on is pressed, the dotted stand lines.
   */
  private quiet = new Set<string>();

  private get pinned(): Hover | null {
    return this.activePin;
  }
  private instant = false;
  private drag: Drag | null = null;
  private lastPointer: Point2 = [0, 0];
  private doors: Door[] = [];
  private tokens: Token[] = [];
  private roadCurves = new Map<string, RoadCurve>();
  /** Per-draw caches avoiding repeated `querySelectorAll`, string splits, and `silhouette()` walks on wheel zoom and hover. */
  private fixedNodes: CachedFixedNode[] = [];
  private pinBadgeNodes: CachedFixedNode[] = [];
  private fixedNodesSkippedOffscreen = false;
  private ghostArms: CachedGhostArm[] = [];
  private ghostArmsSkippedOffscreen = false;
  private doorMetaByKey = new Map<string, CachedDoorMeta>();
  private roadGroups: SVGElement[] = [];
  private roadFrontByRoadId = new Map<string, SVGElement>();
  private roadFrontDashPaths: CachedRoadFrontDash[] = [];
  private bundleGroups: CachedBundleGroup[] = [];
  private bundledRoadIds = new Set<string>();
  private bundlesActive = false;
  private pinnedBundleId: string | null = null;
  private hoveredBundleId: string | null = null;
  private pendingBundleId: string | null = null;
  private bundleRestTimer = 0;
  private wallCapsules: CachedWallCapsule[] = [];
  private externalChromeNodes: HTMLElement[] = [];
  private pieceNodes: SVGElement[] = [];
  private tokenNodes: SVGElement[] = [];
  private zoneNodes: SVGElement[] = [];
  private tagNodes: SVGElement[] = [];
  private doorLabelNodes: SVGElement[] = [];
  private pieceLabels = new Map<string, CachedPieceLabel>();
  private otherLabels: Record<OtherLabelKind, CachedOtherLabel[]> = { "w-zone": [], "w-tag": [], "w-tokenlabel": [], "w-doorlabel": [] };
  private unmatchedBadges: CachedUnmatchedBadge[] = [];
  private pieceSilhouettes = new Map<string, { poly: Point2[]; bounds: ScreenBox }>();
  private pieceRegionNames = new Map<string, string[]>();
  private pieceDepth = new Map<string, number>();
  private pieceDegree = new Map<string, number>();
  private roadSamples: Array<{ px: number; py: number; roadId: string }> = [];
  private spokeSamples: Array<{ px: number; py: number }> = [];
  private culledNames: SVGElement[] = [];
  /** What the next frame must bring up to date for the pointer: the whole drawing, zoom+labels, or pure pan; and that frame. */
  private pending: "draw" | "camera" | "pan" | null = null;
  private frame = 0;
  private readonly disposers: Array<() => void> = [];
  private readonly resizeHandler = (): void => {
    this.lookedDown = null;
    this.toggleMoreMenu(false);
    this.applyCamera();
  };

  constructor(options: WorldMapOptions) {
    this.root = options.root;
    this.rootName = options.rootName || ".";
    this.board = options.board;
    this.boardPath = options.boardPath;
    this.storageKey = options.storageKey;
    this.rememberConnections = options.rememberConnections;
    this.rememberTheme = options.rememberTheme;
    this.fullModel = options.model;
    this.model = options.model;
    this.graph = options.graph;
    this.onOpenFile = options.onOpenFile;
    this.onOpenDirectory = options.onOpenDirectory;
    this.onOpenReference = options.onOpenReference;
    this.onOpenThing = options.onOpenThing;
    this.onNearer = options.onNearer;
    this.onApproach = options.onApproach;
    this.leftJustNow = options.leftJustNow;
    this.onOpenDoor = options.onOpenDoor;
    this.carriesQuestion = options.carriesQuestion ?? (() => false);
    this.lowerLeft = options.lowerLeft;
    this.onOpenWire = options.onOpenWire;
    this.onPinnedThing = options.onPinnedThing;
    this.saidOn = options.saidOn;
    this.onPoint = options.onPoint;
    this.onLast = options.onLast;
    this.onStateChange = options.onStateChange;
    this.onSliceChange = options.onSliceChange;
    this.onBoardBook = options.onBoardBook;
    this.onToggleAppearance = options.onToggleAppearance;
    this.onThemeChange = options.onThemeChange;
    this.pendingInitialPin = options.initialState.pinned ?? null;
    this.pendingInitialPins = [...(options.initialState.pins ?? [])];
    if (options.initialSlice) {
      const sliced = sliceWorldModel(this.fullModel, options.initialSlice);
      if (sliced.shownCount > 0) {
        this.activeSlice = { of: [...options.initialSlice.of], show: options.initialSlice.show };
        this.sliceResult = sliced;
        this.model = sliced.model;
      }
    }

    this.root.innerHTML = "";
    this.world = element("div", "world", this.root);
    // The board's letters act only while the keyboard is on it (see `attachInput`). Focusable but never a Tab stop, the
    // board takes focus from a press anywhere on it that lands on nothing focusable of its own, as the browser gives a
    // press to the nearest focusable thing under it: a tool, a link or a pinned panel keeps the focus a press gives it.
    this.world.tabIndex = -1;
    this.svg = svgElement("svg", { class: "world-svg" }, this.world) as SVGSVGElement;
    this.defs = svgElement("defs", {}, this.svg);
    const blur = svgElement("filter", { id: "world-blur", x: "-30%", y: "-30%", width: "160%", height: "160%" }, svgElement("defs", {}, this.svg));
    svgElement("feGaussianBlur", { stdDeviation: "3.5" }, blur);
    this.camGroup = svgElement("g", { class: "w-cam" }, this.svg) as SVGGElement;
    for (const name of ["ground", "under", "shadows", "bundles", "roads", "blocks", "roots", "roadsFront", "doors", "pins", "leaders", "labels", "focus"]) {
      const cls = name === "roadsFront" ? "w-layer-roads-front" : `w-layer-${name}`;
      const attrs: Record<string, string> = { class: cls };
      if (name === "leaders") attrs["aria-hidden"] = "true";
      this.layers[name] = svgElement("g", attrs, this.camGroup) as SVGGElement;
    }
    this.crumbs = element("div", "world-crumbs", this.world);
    this.tools = element("div", "world-tools", this.world);
    this.tools.setAttribute("role", "toolbar");
    this.tools.setAttribute("aria-label", "Board");
    const readOnlyShare = typeof document !== "undefined" && document.body?.dataset.readOnlyShare === "true";
    for (const group of TOOLS) {
      const visibleTools = group.filter((tool) => shouldIncludeBoardTool(tool.act, readOnlyShare)
        && (tool.act !== "appearance" || Boolean(this.onToggleAppearance)));
      if (visibleTools.length === 0) continue;
      const span = element("span", "world-tool-group", this.tools);
      for (const tool of visibleTools) {
        const button = iconButton(tool.label, tool.drawing);
        button.dataset.act = tool.act;
        if (tool.key) {
          button.title = `${tool.label} (${tool.key})`;
          button.setAttribute("aria-keyshortcuts", tool.key);
        } else if (tool.words) {
          button.title = tool.words;
        }
        if (tool.toggle) {
          button.setAttribute("aria-pressed", "false");
        }
        if (tool.act === "appearance") {
          button.setAttribute("aria-haspopup", "dialog");
          button.setAttribute("aria-expanded", "false");
          button.setAttribute("aria-controls", "frame-key");
        } else if (tool.act === "more") {
          button.setAttribute("aria-haspopup", "menu");
          button.setAttribute("aria-expanded", "false");
          button.setAttribute("aria-controls", "world-more-menu");
        }
        span.append(button);
      }
    }
    this.moreMenu = element("div", "world-more-menu", this.world);
    this.moreMenu.id = "world-more-menu";
    this.moreMenu.setAttribute("role", "menu");
    this.moreMenu.setAttribute("aria-label", "More board options");
    this.moreMenu.hidden = true;
    for (const tool of MORE_TOOLS) {
      if (!shouldIncludeBoardTool(tool.act, readOnlyShare)) continue;
      const item = element("button", "world-more-item", this.moreMenu);
      item.type = "button";
      item.dataset.act = tool.act;
      item.setAttribute("role", tool.toggle ? "menuitemcheckbox" : "menuitem");
      item.setAttribute("aria-label", tool.label);
      item.tabIndex = -1;
      if (tool.key) {
        item.title = `${tool.label} (${tool.key})`;
        item.setAttribute("aria-keyshortcuts", tool.key);
      } else {
        item.title = tool.label;
      }
      if (tool.toggle) {
        item.setAttribute("aria-checked", "false");
      }
      item.innerHTML = `<svg class="world-more-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${tool.drawing}</svg>`;
      element("span", "world-more-label", item, tool.label);
      if (tool.key) {
        element("kbd", "world-more-key", item, tool.key);
      }
      if (tool.toggle) {
        const check = element("span", "world-more-check", item);
        check.setAttribute("aria-hidden", "true");
      }
    }
    // One Tab stop for the toolbar, its first tool until another is chosen; the arrows move inside it (`attachInput`).
    this.tools.querySelectorAll("button").forEach((button, i) => { button.tabIndex = i === 0 ? 0 : -1; });
    this.evidence = element("div", "world-evidence", this.world);
    // The pinned panel takes focus when a piece is pinned from the keyboard, so that its links are the next stops.
    this.evidence.tabIndex = -1;
    this.helpButton = element("button", "world-help-btn", this.world, "?");
    this.helpButton.title = "Help (?)";
    this.helpButton.setAttribute("aria-label", "Help");
    this.helpButton.setAttribute("aria-keyshortcuts", "?");
    this.helpButton.setAttribute("aria-expanded", "false");
    this.help = element("div", "world-help", this.world);
    // One World Map on the page, so one id.
    this.help.id = "world-help";
    this.helpButton.setAttribute("aria-controls", this.help.id);
    this.tooltip = element("div", "world-tooltip", this.world);
    this.tooltip.id = "world-toolbar-tooltip";
    this.tooltip.setAttribute("role", "tooltip");
    this.tooltip.hidden = true;
    this.status = element("div", "visually-hidden", this.world);
    this.status.setAttribute("role", "status");

    this.restPositions = this.initialPositions();
    this.positions = this.loadPositions();
    this.bench = this.benchAround();
    this.pivot = { x: this.bench.x + this.bench.w / 2, y: this.bench.y + this.bench.d / 2 };
    this.takeLight(shownWorldTheme());
    this.setConnectionVisibility(options.initialState.connections);
    if (options.initialState.under === true) {
      this.under = true;
      this.world.classList.add("under");
    }
    this.syncButtons();
    // A palette chosen later draws the board again in its colours: its faces and tints are written when drawn.
    this.disposers.push(whenPaletteChanges(() => this.draw()));
    const { width, height } = this.viewport();
    if (width < 550 && width < height) {
      // Run the longer side down the page, turned slightly so sheets still show an edge.
      const turn = this.bench.w >= this.bench.d ? 45 : -45;
      this.camera = { theta: (turn + 6) * Math.PI / 180, phi: 76 * Math.PI / 180 };
    }
    this.writeCrumbs(options.onReadBoard);
    this.writeHelp();
    this.buildFocusTargets();
    this.attachInput();
  }

  // ==========================================================================
  // Lifecycle
  // ==========================================================================

  /** Draws the board and fits it to the viewport. */
  render(): void {
    this.draw();
    this.fit();
    if (this.pendingInitialPin || this.pendingInitialPins.length > 0) {
      const target = this.pendingInitialPin;
      const trail = this.pendingInitialPins;
      this.pendingInitialPin = null;
      this.pendingInitialPins = [];
      this.restorePinsFromUrl(target, trail, false);
    }
  }

    /** Removes every listener and empties the root. */
  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.frameToken++;
    this.beforePinView = null;
    this.pending = null;
    this.onBoardBook?.(null);
    this.bookButton = null;
    for (const dispose of this.disposers) {
      dispose();
    }
    this.root.innerHTML = "";
  }

  // ==========================================================================
  // Positions
  // ==========================================================================

  /** Where every piece rests: the board's Layout, and rows below it for the pieces it does not place. */
  private initialPositions(): Map<string, Point2> {
    const positions = new Map<string, Point2>();
    for (const [name, units] of this.fullModel.positions) {
      positions.set(name, unitsToPixels(units));
    }
    const unplaced = this.fullModel.pieces.filter((piece) => !positions.has(piece.name));
    const groups: Array<{ names: string[] }> = [];
    for (const region of this.fullModel.regions) {
      const names = unplaced.filter((piece) => piece.region === region.name).map((piece) => piece.name);
      if (names.length) {
        groups.push({ names });
      }
    }
    const loose = unplaced.filter((piece) => piece.region === undefined || !this.fullModel.regions.some((region) => region.name === piece.region)).map((piece) => piece.name);
    if (loose.length) {
      groups.push({ names: loose });
    }
    for (const [name, units] of autoPlace(groups, [...this.fullModel.positions.values()])) {
      positions.set(name, unitsToPixels(units));
    }
    return positions;
  }

  private loadPositions(): Map<string, Point2> {
    const positions = new Map(this.restPositions);
    if (!this.storageKey) return positions;
    try {
      const stored = JSON.parse(window.localStorage.getItem(`${this.storageKey}.positions`) ?? "null") as Record<string, Point2> | null;
      if (stored) {
        for (const [name, units] of Object.entries(stored)) {
          if (positions.has(name)) {
            positions.set(name, unitsToPixels(units));
          }
        }
      }
    } catch {
      // Storage may be unavailable; the rest positions stand.
    }
    return positions;
  }

  private savePositions(): void {
    if (!this.storageKey) return;
    try {
      const units: Record<string, Point2> = {};
      for (const [name, pixels] of this.positions) {
        units[name] = pixelsToUnits(pixels);
      }
      window.localStorage.setItem(`${this.storageKey}.positions`, JSON.stringify(units));
    } catch {
      // Storage may be unavailable; positions live for the page.
    }
  }

  private benchAround(): Rect {
    const rects: Rect[] = this.model.pieces.map((piece) => this.place(piece.name));
    for (const region of this.regionRects().values()) {
      rects.push(region);
    }
    return rectAround(rects, 48) ?? { x: 0, y: 0, w: 900, d: 600 };
  }

  private place(name: string): Placed {
    const piece = this.model.pieces.find((candidate) => candidate.name === name);
    const center = this.positions.get(name) ?? [0, 0];
    const lifted = this.drag?.piece === name && this.drag.moved;
    return placePiece(name, piece?.shape ?? "cube", center, lifted);
  }

  /** The rectangle each region tints: around its pieces and the regions inside it, innermost first. */
  private regionRects(): Map<string, Rect> {
    const rects = new Map<string, Rect>();
    const ordered = [...this.model.regions].sort((a, b) => b.depth - a.depth);
    for (const region of ordered) {
      const members: Rect[] = [];
      for (const held of region.holds) {
        const inner = rects.get(held);
        if (inner) {
          members.push(inner);
        } else if (this.positions.has(held)) {
          const placed = this.place(held);
          members.push({ x: placed.x, y: placed.y, w: placed.w, d: placed.d });
        }
      }
      const rect = rectAround(members, 40 + 8 * (region.depth === 0 ? 1 : 0));
      if (rect) {
        rects.set(region.name, { ...rect, d: rect.d + 18 });
      }
    }
    return rects;
  }

  // ==========================================================================
  // Drawing
  // ==========================================================================

  private P(x: number, y: number, z = 0): string {
    return project(this.camera, this.pivot, x, y, z).join(",");
  }

  private draw(): void {
    // A frame asked for by the pointer has nothing left to do once the whole board is drawn.
    this.pending = null;
    this.drawnAs = { camera: { ...this.camera }, screen: { ...this.screen }, at: performance.now() };
    if (this.turnedFrom) { this.turnedFrom = null; this.svg.style.transform = ""; }
    // Everything is drawn afresh but the keyboard's stops, which are moved in place so that a focused piece keeps focus.
    for (const [name, layer] of Object.entries(this.layers)) {
      if (name !== "focus") {
        layer.innerHTML = "";
      }
    }
    this.defs.innerHTML = "";
    const pieceByName = new Map(this.model.pieces.map((piece) => [piece.name, piece]));
    const placedByPiece = new Map(this.model.pieces.map((piece) => [piece.name, this.place(piece.name)]));
    const orderedPieces = drawOrder(this.camera, this.pivot, [...placedByPiece.values()]);
    const orderIndex = new Map(orderedPieces.map((placed, idx) => [placed.name, idx]));
    const silhouettes = new Map(orderedPieces.map((placed) => {
      const poly = silhouette(this.camera, this.pivot, placed);
      return [placed.name, { poly, bounds: polygonBounds(poly) }];
    }));
    const regionRects = this.regionRects();
    this.drawGround(regionRects);
    this.drawRoads(regionRects, { pieceByName, placedByPiece, orderedPieces, orderIndex, silhouettes });
    if (this.under) {
      this.drawTokens();
    }
    // Round a room or a plan most of the board lies outside the window, and is not drawn until it comes into it.
    this.unseen.clear();
    for (const placed of orderedPieces) {
      if (this.inside?.open === 1 && !this.inWindow(silhouettes.get(placed.name)!.bounds)) { this.unseen.set(placed.name, silhouettes.get(placed.name)!.bounds); continue; }
      this.drawPiece(placed);
      this.drawStrands(placed);
    }
    this.drawLabels();
    this.drawRetainedPinBadges();
    for (const [name, target] of this.focusTargets) {
      const poly = silhouettes.get(name)?.poly ?? silhouette(this.camera, this.pivot, this.place(name));
      target.querySelector("polygon")?.setAttribute("points", poly.map((p) => p.join(",")).join(" "));
    }
    if (this.model.pieces.length > DENSE_DOOR_HIDE_MIN) {
      this.world.dataset.dense = "true";
    } else {
      delete this.world.dataset.dense;
    }
    this.rebuildDrawCache(placedByPiece, silhouettes);
    // Mark quiet roads before placeCamera reads viewport width so newly drawn hidden roads start hidden immediately
    // instead of flashing through their 250 ms CSS fade-out transition on redraw.
    this.quietRoads(this.inside ? null : this.hover ?? this.pinned);
    this.openInside();
    // The hover settles the labels, once; settling them before it as well was work thrown away (2026-11-13).
    this.lastFixedK = Number.NaN;
    this.placeCamera(true);
    this.applyHover();
  }

  /** The pieces left undrawn while the board lies round a building's inside, and where they would stand. */
  private readonly unseen = new Map<string, ScreenBox>();
  /** Whether a box of the picture is in the window, or near enough that its name or its shadow is. */
  private inWindow({ left, right, top, bottom }: ScreenBox): boolean {
    const { x, y, k } = this.screen, near = 80 + 30 * k;
    return right * k + x > -near && left * k + x < (this.lastViewportWidth || window.innerWidth) + near && bottom * k + y > -near && top * k + y < (this.lastViewportHeight || window.innerHeight) + near;
  }

  /** Captures DOM refs, parsed fixed-anchor coordinates, picture-plane silhouettes, and wire samples once per `draw()`. */
  private rebuildDrawCache(
    precomputedPlaced?: Map<string, Placed>,
    precomputedSilhouettes?: Map<string, { poly: Point2[]; bounds: ScreenBox }>
  ): void {
    this.culledNames = [];
    this.fixedNodesSkippedOffscreen = false;
    this.ghostArmsSkippedOffscreen = false;
    const placedByPiece = precomputedPlaced ?? new Map<string, Placed>();
    this.pieceSilhouettes.clear();
    this.pieceRegionNames.clear();
    this.pieceDepth.clear();
    this.pieceDegree.clear();
    for (const piece of this.model.pieces) {
      const placed = placedByPiece.get(piece.name) ?? this.place(piece.name);
      placedByPiece.set(piece.name, placed);
      const cachedSil = precomputedSilhouettes?.get(piece.name);
      const poly = cachedSil ? cachedSil.poly : silhouette(this.camera, this.pivot, placed);
      this.pieceSilhouettes.set(piece.name, cachedSil ?? { poly, bounds: polygonBounds(poly) });
      this.pieceRegionNames.set(piece.name, regionsOf(this.model, piece.name).map((r) => r.name));
      this.pieceDepth.set(piece.name, depthOf(this.camera, this.pivot, placed.cx, placed.cy));
      this.pieceDegree.set(piece.name, 0);
    }
    for (const road of this.model.roads) {
      this.pieceDegree.set(road.from, (this.pieceDegree.get(road.from) ?? 0) + 1);
      this.pieceDegree.set(road.to, (this.pieceDegree.get(road.to) ?? 0) + 1);
    }
    const cosPhi = Math.cos(this.camera.phi);
    this.doorMetaByKey.clear();
    for (const door of this.doors) {
      const placed = placedByPiece.get(door.piece);
      if (!placed) {
        continue;
      }
      const wallHeightBoard = cosPhi >= 0.15 ? placed.h * cosPhi : Number.POSITIVE_INFINITY;
      let wallSpanBoard: number;
      if (placed.form === "tank") {
        wallSpanBoard = cosPhi < 0.08 ? 2 * Math.PI * placed.r : 2 * placed.r * Math.sin((Math.PI - 0.68) / 2);
      } else {
        const wallLength = door.wall === "E" || door.wall === "W" ? placed.d : placed.w;
        const [tx, ty] = door.wall === "E" || door.wall === "W" ? [0, wallLength] : [wallLength, 0];
        const p0 = project(this.camera, this.pivot, door.anchor.p[0], door.anchor.p[1], door.anchor.p[2]);
        const p1 = project(this.camera, this.pivot, door.anchor.p[0] + tx, door.anchor.p[1] + ty, door.anchor.p[2]);
        wallSpanBoard = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      }
      this.doorMetaByKey.set(door.key, {
        door,
        wallCount: door.wallCount ?? 1,
        wallHeightBoard,
        wallSpanBoard
      });
    }
    this.roadSamples = [];
    const roadSteps = this.roadCurves.size <= 120 ? 32 : 16;
    for (const [roadId, curve] of this.roadCurves) {
      for (let i = 1; i < roadSteps; i += 1) {
        const [px, py] = project(this.camera, this.pivot, ...bezierAt(curve, i / roadSteps));
        this.roadSamples.push({ px, py, roadId });
      }
    }
    this.spokeSamples = [];
    if (this.under) {
      for (const token of this.tokens) {
        for (const name of token.users) {
          const user = placedByPiece.get(name) ?? this.place(name);
          for (let i = 0; i <= 11; i += 1) {
            const t = i / 12;
            const [px, py] = project(this.camera, this.pivot, token.at[0] + (user.cx - token.at[0]) * t, token.at[1] + (user.cy - token.at[1]) * t, 0);
            this.spokeSamples.push({ px, py });
          }
        }
      }
    }
    this.fixedNodes = [];
    for (const node of this.svg.querySelectorAll<SVGElement>("[data-fixed]")) {
      if (node.classList.contains("w-pin-badge")) {
        continue;
      }
      const [x, y] = parseCoordPair(node.dataset.fixed);
      const kind: CachedFixedNode["kind"] = node.dataset.doorPort !== undefined
        ? "port"
        : node.dataset.doorHit !== undefined
          ? "hit"
          : "other";
      this.fixedNodes.push({
        node,
        x,
        y,
        kind,
        doorKey: node.dataset.doorKey,
        group: kind === "port" ? node.closest(".w-door-group") : null,
        lastK: Number.NaN,
        lastLod: ""
      });
    }
    this.roadGroups = [...this.svg.querySelectorAll<SVGElement>(".w-road-group")];
    this.roadFrontByRoadId.clear();
    for (const node of this.layers.roadsFront.querySelectorAll<SVGElement>(".w-road-front-group")) {
      const id = node.dataset.roadFront;
      if (id) {
        this.roadFrontByRoadId.set(id, node);
      }
    }
    this.pieceNodes = [...this.camGroup.querySelectorAll<SVGElement>("[data-piece]")].filter((node) => !node.classList.contains("w-pin-badge"));
    this.tokenNodes = [...this.svg.querySelectorAll<SVGElement>(".w-token")];
    this.wallCapsules = [];
    if (this.model.pieces.length > DENSE_DOOR_HIDE_MIN) {
      const doorsByWall = new Map<string, SVGGElement[]>();
      for (const dg of this.layers.doors.querySelectorAll<SVGGElement>(".w-door-group[data-wall-key]")) {
        const wk = dg.dataset.wallKey;
        if (!wk) continue;
        let list = doorsByWall.get(wk);
        if (!list) {
          list = [];
          doorsByWall.set(wk, list);
        }
        list.push(dg);
      }
      for (const capsule of this.layers.doors.querySelectorAll<SVGGElement>(".w-wall-capsule[data-wall-capsule]")) {
        const wallKey = capsule.dataset.wallCapsule ?? "";
        const piece = capsule.dataset.piece ?? "";
        const doorGroups = doorsByWall.get(wallKey) ?? [];
        const firstDoorKey = doorGroups[0]?.dataset.door;
        const meta = firstDoorKey ? this.doorMetaByKey.get(firstDoorKey) : undefined;
        const placed = placedByPiece.get(piece);
        if (!meta || !placed || doorGroups.length < 2) {
          continue;
        }
        const [cx, cy] = parseCoordPair(capsule.dataset.fixed);
        const [capW, capH] = parseCoordPair(capsule.dataset.capSize, 18, 13);
        this.wallCapsules.push({
          wallKey,
          piece,
          wallCount: doorGroups.length,
          wallHeightBoard: meta.wallHeightBoard,
          wallSpanBoard: meta.wallSpanBoard,
          isTank: placed.form === "tank",
          x: cx,
          y: cy,
          width: capW,
          height: capH,
          capsule,
          doorGroups,
          collapsed: false
        });
      }
    }
    this.ghostArms = [];
    for (const arm of this.layers.doors.querySelectorAll<SVGGElement>(".w-ghost-arm[data-stub-dir]")) {
      const [bx, by] = parseCoordPair(arm.dataset.fixed);
      const [ux, uy] = parseCoordPair(arm.dataset.stubDir, 1, 0);
      this.ghostArms.push({
        bx,
        by,
        ux,
        uy,
        armEnd: DOOR_PORT_RADIUS + 20,
        owner: arm.dataset.stubPiece ?? "",
        group: arm.closest(".w-door-group"),
        lines: [...arm.querySelectorAll<SVGLineElement>("line")],
        circles: [...arm.querySelectorAll<SVGCircleElement>("circle")]
      });
    }
    this.unmatchedBadges = [...this.layers.doors.querySelectorAll<SVGElement>(".w-unmatched-badge-bg")]
      .map((node) => ({ node, group: node.closest(".w-door-group") }));
    const externalChrome: HTMLElement[] = [];
    const addLot = this.addFolderLotElement();
    if (addLot) {
      externalChrome.push(addLot);
    }
    const pinToggle = document.querySelector<HTMLElement>(".pin-tray-toggle");
    if (pinToggle) {
      externalChrome.push(pinToggle);
    }
    this.externalChromeNodes = externalChrome;
    this.pieceLabels.clear();
    for (const group of this.layers.labels.querySelectorAll<SVGGElement>(".w-label")) {
      const piece = group.dataset.piece;
      if (!piece) {
        continue;
      }
      const name = group.querySelector<SVGElement>("text.w-name");
      const sub = group.querySelector<SVGElement>("text.w-sub");
      const nestedGlyph = group.querySelector<SVGGElement>("g.w-nested-glyph");
      const nestedGlyphOffset = nestedGlyph?.querySelector<SVGGElement>("g.w-nested-glyph-offset") ?? null;
      const [anchorX, anchorY] = parseCoordPair((name ?? sub)?.dataset.fixed);
      this.pieceLabels.set(piece, { piece, group, name, sub, nestedGlyph, nestedGlyphOffset, anchorX, anchorY });
    }
    this.otherLabels = { "w-zone": [], "w-tag": [], "w-tokenlabel": [], "w-doorlabel": [] };
    for (const kind of OTHER_LABEL_KINDS) {
      this.otherLabels[kind] = [...this.layers.labels.querySelectorAll<SVGElement>(`text.${kind}`)].map((node) => {
        const [anchorX, anchorY] = parseCoordPair(node.dataset.fixed);
        return { node, anchorX, anchorY };
      });
    }
    this.zoneNodes = this.otherLabels["w-zone"].map((item) => item.node);
    this.tagNodes = this.otherLabels["w-tag"].map((item) => item.node);
    this.doorLabelNodes = this.otherLabels["w-doorlabel"].map((item) => item.node);
  }

  /**
   * The pieces' keyboard stops, in the board's own order, the order its author wrote its things in: each a button
   * named for what the piece is, with a ring on the piece's outline that shows while the keyboard is on it. They stand
   * over the drawing and take no pointer, so a click still lands on the piece beneath.
   */
  private pieceAriaLabel(piece: WorldModel["pieces"][number]): string {
    const files = `${piece.files.length} file${piece.files.length === 1 ? "" : "s"}`;
    const pinCount = this.retainedPinCounts.get(piece.name) ?? 0;
    const pinnedText = pinCount > 0 ? `${pinCount} pin${pinCount === 1 ? "" : "s"}` : "";
    // The folder a piece opens is said with its name, in the scan's words: every blind tester met a box named
    // "payments" that opened PaymentService/ and said so nowhere until it was opened (2026-11-19).
    return [piece.name, piece.kind, piece.proposed ? "proposed" : piece.folder === undefined ? "no folder in this scan" : `opens ${piece.folder || this.rootName}`, piece.proposed || piece.sealed ? "" : files, pinnedText].filter(Boolean).join(", ");
  }

  private buildFocusTargets(): void {
    this.layers.focus.innerHTML = "";
    this.focusTargets.clear();
    for (const piece of this.model.pieces) {
      const target = svgElement("g", { class: "w-focus", tabindex: 0, role: "button", "aria-label": this.pieceAriaLabel(piece), "data-focus": piece.name }, this.layers.focus) as SVGGElement;
      svgElement("polygon", { class: "w-focus-ring" }, target);
      this.focusTargets.set(piece.name, target);
    }
  }

  private drawRetainedPinBadges(): void {
    const layer = this.layers.pins;
    if (!layer) {
      return;
    }
    layer.innerHTML = "";
    this.pinBadgeNodes = [];
    const k = Number.isFinite(this.screen.k) && this.screen.k > 0 ? this.screen.k : 1;
    for (const piece of this.model.pieces) {
      const target = this.focusTargets.get(piece.name);
      if (target) {
        target.setAttribute("aria-label", this.pieceAriaLabel(piece));
      }
      const count = this.retainedPinCounts.get(piece.name) ?? 0;
      if (count <= 0) {
        continue;
      }
      const placed = this.place(piece.name);
      const [sx, sy] = project(this.camera, this.pivot, placed.cx, placed.cy, placed.z0 + placed.h);
      const countText = String(count);
      const height = 18;
      const width = Math.max(30, 18 + Math.ceil(countText.length * 6.8) + 6);
      const badge = svgElement(
        "g",
        {
          class: "w-pin-badge",
          "data-piece": piece.name,
          "data-pin-count": countText,
          "data-fixed": `${sx},${sy}`,
          transform: `translate(${sx} ${sy}) scale(${1 / k})`,
          "aria-hidden": "true"
        },
        layer
      ) as SVGGElement;
      this.pinBadgeNodes.push({ node: badge, x: sx, y: sy, kind: "other", width, height, lastK: k, lastLod: this.lodBand });
      svgElement("rect", { class: "w-pin-badge-bg", x: -width / 2, y: -height / 2, width, height, rx: height / 2 }, badge);
      svgElement("path", {
        class: "w-pin-badge-icon",
        d: "M8 3h8l-1 6 3 3v2H6v-2l3-3-1-6ZM12 14v7",
        transform: `translate(${-width / 2 + 4} -5.5) scale(0.46)`
      }, badge);
      const text = svgElement("text", {
        class: "w-pin-badge-text",
        x: -width / 2 + 16 + (width - 21) / 2,
        y: 0,
        dy: "3.8",
        "text-anchor": "middle"
      }, badge);
      text.textContent = countText;
    }
  }

  /** The board's form of the palette, light or dark. */
  private themeColours(): WorldForm {
    return activePalette().world[this.theme];
  }

  private drawGround(regionRects: Map<string, Rect>): void {
    const ground = this.layers.ground;
    svgElement("polygon", { class: "w-bench", points: corners(this.bench).map(([x, y]) => this.P(x, y)).join(" ") }, ground);
    const ordered = [...this.model.regions].sort((a, b) => a.depth - b.depth);
    const denseOuterHeaders = this.model.pieces.length > DENSE_DOOR_HIDE_MIN;
    const topRects = denseOuterHeaders
      ? ordered.filter((r) => r.depth === 0).map((r) => regionRects.get(r.name)).filter((r): r is Rect => r !== undefined)
      : [];
    const boardCenter: Point2 = [this.bench.x + this.bench.w / 2, this.bench.y + this.bench.d / 2];
    for (const region of ordered) {
      const rect = regionRects.get(region.name);
      if (!rect) {
        continue;
      }
      const colour = this.themeColours().tints[region.tint];
      const polygon = svgElement("polygon", { class: "w-region", "data-region": region.name, points: corners(rect).map(([x, y]) => this.P(x, y)).join(" "), fill: colour }, ground);
      if (region.depth > 0) {
        polygon.setAttribute("fill-opacity", "0.85");
      }
      // Small boards and nested regions stay centered on their tint; dense top-level regions anchor on an unobstructed
      // outer board perimeter edge so L0 headers face open canvas instead of interior zone junctions.
      const [hx, hy] = denseOuterHeaders && region.depth === 0
        ? zoneHeaderAnchor(rect, boardCenter, topRects)
        : [rect.x + rect.w / 2, rect.y + rect.d / 2];
      const label = svgElement("text", { class: "w-zone", "data-region": region.name, "data-fixed": this.P(hx, hy), "text-anchor": "middle", dy: "4", "data-dy": "4" }, this.layers.labels);
      label.textContent = region.name;
    }
    if (this.snap) {
      for (let x = Math.ceil(this.bench.x / GRID) * GRID; x < this.bench.x + this.bench.w; x += GRID) {
        const [x1, y1] = project(this.camera, this.pivot, x, this.bench.y);
        const [x2, y2] = project(this.camera, this.pivot, x, this.bench.y + this.bench.d);
        svgElement("line", { class: "w-grid", x1, y1, x2, y2 }, ground);
      }
      for (let y = Math.ceil(this.bench.y / GRID) * GRID; y < this.bench.y + this.bench.d; y += GRID) {
        const [x1, y1] = project(this.camera, this.pivot, this.bench.x, y);
        const [x2, y2] = project(this.camera, this.pivot, this.bench.x + this.bench.w, y);
        svgElement("line", { class: "w-grid", x1, y1, x2, y2 }, ground);
      }
    }
  }

  private drawPiece(placed: Placed): void {
    const colours = this.themeColours();
    // Clear glass is not built yet. Black is there and was never read (the owner's work map, 2026-12-26).
    const piece = this.model.pieces.find((candidate) => candidate.name === placed.name);
    const proposed = piece?.proposed === true, sealed = piece?.sealed === true;
    const footprint = placed.form === "tank" ? ring(placed.cx, placed.cy, placed.r, 0, 24).map((p) => [p[0], p[1]] as Point2) : corners({ x: placed.x, y: placed.y, w: placed.w, d: placed.d });
    // Offset shadows in projected picture-plane space (+5, +5) so upper-left light casts down-right for both cuboids and cylinders at every orbit angle.
    const shadowPoints = footprint.map(([x, y]) => {
      const [px, py] = project(this.camera, this.pivot, x, y, 0);
      return `${(px + 5).toFixed(2)},${(py + 5).toFixed(2)}`;
    }).join(" ");
    svgElement("polygon", { class: "w-shadow", "data-piece": placed.name, filter: "url(#world-blur)", "fill-opacity": SHADOW_STRENGTH[this.theme] * (placed.z0 > FLOAT ? 0.6 : 1) * (proposed ? 0.18 : 1), points: shadowPoints }, this.layers.shadows);
    const group = svgElement("g", { class: `w-piece${proposed ? " proposed" : sealed ? " sealed" : ""}`, "data-piece": placed.name }, this.layers.blocks);
    const outlinePoints = silhouette(this.camera, this.pivot, placed).map((p) => p.join(",")).join(" ");
    if (placed.form === "tank") {
      this.drawTank(group, placed, proposed, sealed, outlinePoints);
      return;
    }
    if (proposed) {
      svgElement("polygon", { class: "w-face glass", points: outlinePoints, fill: colours.faceLight, "fill-opacity": HOLLOW, stroke: colours.faceEdge }, group);
      const visibleFaces = cuboidFaces(this.camera, this.pivot, placed).filter(
        (face) => face.normal[2] > 0.5 || facing(this.camera, [face.normal[0], face.normal[1]]) > 0
      );
      const keyOf = (p: Point3): string => `${p[0].toFixed(2)},${p[1].toFixed(2)},${p[2].toFixed(2)}`;
      const shared = new Map<string, { a: Point3; b: Point3; count: number }>();
      for (const face of visibleFaces) {
        for (let i = 0; i < face.points.length; i += 1) {
          const a = face.points[i];
          const b = face.points[(i + 1) % face.points.length];
          const ka = keyOf(a);
          const kb = keyOf(b);
          const edgeKey = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
          const existing = shared.get(edgeKey);
          if (existing) existing.count += 1;
          else shared.set(edgeKey, { a, b, count: 1 });
        }
      }
      for (const edge of shared.values()) {
        if (edge.count !== 2) continue;
        const [x1, y1] = project(this.camera, this.pivot, edge.a[0], edge.a[1], edge.a[2]);
        const [x2, y2] = project(this.camera, this.pivot, edge.b[0], edge.b[1], edge.b[2]);
        svgElement("line", { class: "w-hollow-seam", x1, y1, x2, y2, stroke: colours.faceEdge }, group);
      }
      const inset = Math.min(placed.w * 0.22, placed.d * 0.22, 7);
      if (inset >= 1.5) {
        const rim = corners({ x: placed.x + inset, y: placed.y + inset, w: placed.w - inset * 2, d: placed.d - inset * 2 });
        svgElement("polygon", { class: "w-hollow-rim", points: rim.map(([x, y]) => this.P(x, y, placed.z0 + placed.h)).join(" "), stroke: colours.faceEdge }, group);
      }
      return;
    }
    for (const face of cuboidFaces(this.camera, this.pivot, placed)) {
      svgElement("polygon", { class: "w-face", points: face.points.map((p) => this.P(p[0], p[1], p[2])).join(" "), fill: this.faceFill(shade(this.camera, face.normal), sealed), "fill-opacity": 1, stroke: colours.faceEdge }, group);
    }
    svgElement("polygon", { class: "w-silhouette", points: outlinePoints, stroke: colours.faceEdge }, group);
  }

  private drawTank(group: SVGElement, placed: Placed, proposed: boolean, sealed: boolean, outlinePoints: string): void {
    const count = 40;
    const bottom = ring(placed.cx, placed.cy, placed.r, placed.z0, count);
    const top = ring(placed.cx, placed.cy, placed.r, placed.z0 + placed.h, count);
    const centreDepth = depthOf(this.camera, this.pivot, placed.cx, placed.cy, 0);
    const front = bottom.map((p, i) => [depthOf(this.camera, this.pivot, p[0], p[1], 0) >= centreDepth, i] as [boolean, number]).filter(([near]) => near).map(([, i]) => i);
    const start = front.find((i) => !front.includes((i + count - 1) % count)) ?? front[0] ?? 0;
    const ordered: number[] = [];
    for (let k = 0, i = start; k < front.length; k += 1, i = (i + 1) % count) {
      ordered.push(i);
    }
    const colours = this.themeColours();
    if (proposed) {
      svgElement("polygon", { class: "w-face glass", points: outlinePoints, fill: colours.faceLight, "fill-opacity": HOLLOW, stroke: colours.faceEdge }, group);
      if (ordered.length > 1) {
        svgElement("polyline", { class: "w-hollow-seam", points: ordered.map((i) => this.P(top[i][0], top[i][1], top[i][2])).join(" "), stroke: colours.faceEdge }, group);
      }
      const inset = Math.min(placed.r * 0.25, 7);
      if (inset >= 1.5) {
        const inner = ring(placed.cx, placed.cy, placed.r - inset, placed.z0 + placed.h, count);
        svgElement("polygon", { class: "w-hollow-rim", points: inner.map((p) => this.P(p[0], p[1], p[2])).join(" "), stroke: colours.faceEdge }, group);
      }
      return;
    }
    const side = [...ordered.map((i) => bottom[i]), ...ordered.slice().reverse().map((i) => top[i])];
    svgElement("polygon", { class: "w-face", points: side.map((p) => this.P(p[0], p[1], p[2])).join(" "), fill: this.faceFill(0.55, sealed), "fill-opacity": 1, stroke: colours.faceEdge }, group);
    svgElement("polygon", { class: "w-face", points: top.map((p) => this.P(p[0], p[1], p[2])).join(" "), fill: this.faceFill(0.9, sealed), "fill-opacity": 1, stroke: colours.faceEdge }, group);
    svgElement("polygon", { class: "w-silhouette", points: outlinePoints, stroke: colours.faceEdge }, group);
  }

  private faceFill(value: number, sealed: boolean): string {
    const colours = this.themeColours();
    return sealed ? mix(colours.sealedDark, colours.sealedLight, value) : mix(colours.faceDark, colours.faceLight, value);
  }

  /** Doors: one in the offering colour where a piece offers each opening a road lands on, one in the using colour where it uses another piece's. */
  private computeDoors(): void {
    const byKey = new Map<string, Door>();
    this.doors = [];
    const request = (key: string, piece: string, toward: Point2, role: "offers" | "uses", label: string, sub: string, roadId: string): void => {
      let door = byKey.get(key);
      if (!door) {
        door = { key, piece, toward, role, label, sub, roads: [], wall: "E", anchor: { p: [0, 0, 0], out: [1, 0] } };
        byKey.set(key, door);
        this.doors.push(door);
      } else if (door.sub !== sub) {
        // A shared port cannot speak for all its wires with one file or transport.
        door.sub = "";
      }
      door.roads.push(roadId);
    };
    for (const road of this.model.roads) {
      if (road.kind !== "call") {
        continue;
      }
      const provider = this.place(road.to);
      const consumer = this.place(road.from);
      const doorName = road.door?.name ?? `from ${road.from}`;
      request(offersDoorId(road.to, doorName), road.to, [consumer.cx, consumer.cy], "offers", doorName, road.door?.kind ?? (road.over ? `over ${road.over}` : BASIS_WORDS[road.basis]), road.id);
      const files = [...new Set(road.lines.map((line) => basename(line.from)))];
      request(usesDoorId(road.from, road.to), road.from, [provider.cx, provider.cy], "uses", `to ${road.to}`, files.join(", ") || (road.over ? `over ${road.over}` : BASIS_WORDS[road.basis]), road.id);
    }
    // A ghost is a door that uses what nothing on the board serves: it faces away from the board's middle, toward the unknown.
    const placedPieces = this.model.pieces.map((piece) => this.place(piece.name));
    const middle: Point2 = placedPieces.length
      ? [placedPieces.reduce((sum, b) => sum + b.cx, 0) / placedPieces.length, placedPieces.reduce((sum, b) => sum + b.cy, 0) / placedPieces.length]
      : [0, 0];
    for (const piece of this.model.pieces) {
      const placed = this.place(piece.name);
      const away: Point2 = placed.cx === middle[0] && placed.cy === middle[1] ? [placed.cx + 1, placed.cy] : [placed.cx + (placed.cx - middle[0]), placed.cy + (placed.cy - middle[1])];
      for (const ghost of piece.ghosts) {
        const key = ghostDoorId(piece.name, ghost.basis, ghost.label);
        if (!byKey.has(key)) {
          const door: Door = { key, piece: piece.name, toward: away, role: "uses", label: ghost.label, sub: `${BASIS_WORDS[ghost.basis]} · nothing on this board provides it`, roads: [], wall: "E", anchor: { p: [0, 0, 0], out: [1, 0] }, ghost };
          byKey.set(key, door);
          this.doors.push(door);
        }
      }
      // A door the board declares that no road lands on is drawn all the same, facing the same way: a promise is never hidden.
      for (const served of piece.doors) {
        const key = offersDoorId(piece.name, served.name);
        if (served.file === undefined && !byKey.has(key)) {
          const door: Door = { key, piece: piece.name, toward: away, role: "offers", label: served.name, sub: `${served.kind} · declared · no callers on this board`, roads: [], wall: "E", anchor: { p: [0, 0, 0], out: [1, 0] }, declared: served };
          byKey.set(key, door);
          this.doors.push(door);
        }
      }
    }
    const groups = new Map<string, Door[]>();
    for (const door of this.doors) {
      const placed = this.place(door.piece);
      door.wall = wallOf(this.camera, placed, door.toward);
      const key = placed.form === "tank" ? `${door.piece}:rim` : `${door.piece}:${door.wall}`;
      groups.set(key, [...(groups.get(key) ?? []), door]);
    }
    const spacedDoors: Door[] = [];
    for (const list of groups.values()) {
      const placed = this.place(list[0].piece);
      const wall = list[0].wall;
      const unmatched = list.filter((door) => door.ghost !== undefined);
      const distinct = distinctUnmatchedReferences(unmatched.map((door) => door.ghost!));
      let wallList = list;
      if (distinct.length >= GROUPED_UNMATCHED_MIN) {
        // Reserve one slot BEFORE spacing doors on this wall so dense unmatched calls never turn a wall into a comb.
        const grouped: Door = {
          key: ghostGroupDoorId(placed.name, wall),
          piece: placed.name,
          toward: unmatched[0].toward,
          role: "uses",
          label: `${distinct.length} unmatched`,
          sub: `${distinct.length} unmatched references · nothing on this board provides them`,
          roads: [],
          wall,
          anchor: { p: [0, 0, 0], out: [1, 0] },
          ghosts: distinct
        };
        wallList = [...list.filter((door) => door.ghost === undefined), grouped];
      }
      if (placed.form === "tank") {
        const anchors = tankRimAnchors(this.camera, placed, wallList.map((door) => door.toward));
        wallList.forEach((door, i) => {
          door.anchor = anchors[i];
          door.wallCount = wallList.length;
          spacedDoors.push(door);
        });
        continue;
      }
      const ordered = sortWallDoors(wallList, placed, wall);
      ordered.forEach((door, i) => {
        door.anchor = wallPoint(this.camera, placed, door.wall, door.toward, wallSlotFraction(i, ordered.length));
        door.wallCount = ordered.length;
        spacedDoors.push(door);
      });
    }
    this.doors = spacedDoors;
  }

  private pathOf(curve: RoadCurve): string {
    const [a, b, c, d] = curve.map((p) => project(this.camera, this.pivot, p[0], p[1], p[2]));
    return `M${a[0]},${a[1]} C${b[0]},${b[1]} ${c[0]},${c[1]} ${d[0]},${d[1]}`;
  }

  private gradient(id: string, from: Point2, to: Point2): string {
    const gradient = svgElement("linearGradient", { id, gradientUnits: "userSpaceOnUse", x1: from[0], y1: from[1], x2: to[0], y2: to[1] }, this.defs);
    // The form's wire colours by their custom properties (world.css), so that the board's form or a palette chosen later re-colours them at once.
    for (const [offset, role] of [[0, "offers"], [0.1, "offers"], [0.9, "uses"], [1, "uses"]] as Array<[number, string]>) {
      svgElement("stop", { offset, style: `stop-color: var(--w-wire-${role})` }, gradient);
    }
    return `url(#${id})`;
  }

  private drawBundles(regionRects: Map<string, Rect>): void {
    this.bundledRoadIds = new Set<string>();
    this.bundleGroups = [];
    if (this.model.pieces.length <= DENSE_DOOR_HIDE_MIN) {
      this.pinnedBundleId = null;
      this.hoveredBundleId = null;
      return;
    }
    const zoneOfPiece = new Map<string, string | undefined>();
    for (const piece of this.model.pieces) {
      const regs = regionsOf(this.model, piece.name);
      const top = regs.find((r) => r.depth === 0) ?? regs[0];
      zoneOfPiece.set(piece.name, top?.name ?? piece.region);
    }
    const bundles = buildZoneRoadBundles(this.model.roads, zoneOfPiece);
    const endpoints = zoneBundleEndpoints(bundles, regionRects);
    const pairSet = new Set(bundles.map((bundle) => `${bundle.fromZone}>${bundle.toZone}`));
    const pairCounts = new Map<string, number>();
    let gradIndex = 0;
    for (const bundle of bundles) {
      const ep = endpoints.get(bundle.id);
      if (!ep) {
        continue;
      }
      const pairKey = `${bundle.fromZone}>${bundle.toZone}`;
      const siblingIndex = pairCounts.get(pairKey) ?? 0;
      pairCounts.set(pairKey, siblingIndex + 1);
      const hasReverse = pairSet.has(`${bundle.toZone}>${bundle.fromZone}`);
      const curve = zoneBundleCurve(ep.from, ep.to, hasReverse, siblingIndex);
      const cubic = curve.map((p) => project(this.camera, this.pivot, p[0], p[1], p[2])) as Cubic2;
      const d = `M${cubic[0][0]},${cubic[0][1]} C${cubic[1][0]},${cubic[1][1]} ${cubic[2][0]},${cubic[2][1]} ${cubic[3][0]},${cubic[3][1]}`;
      const width = bundleStrokeWidth(bundle.count);
      const kindLabel = bundle.kind === "declared" ? "declared" : bundle.kind === "stands" ? "dependencies" : "calls";
      const summary = `${bundle.count} ${kindLabel}: ${bundle.fromZone} → ${bundle.toZone}`;
      const group = svgElement("g", { class: bundle.kind === "stands" ? "w-bundle-group w-bundle-stands" : "w-bundle-group", "data-bundle": bundle.id, role: "button", "aria-label": summary }, this.layers.bundles) as SVGGElement;
      const title = svgElement("title", {}, group);
      title.textContent = summary;
      const strokeAttrs: Record<string, string> = {
        class: `w-bundle ${bundle.kind}`,
        d,
        style: `stroke-width: ${width.toFixed(2)}px`
      };
      if (bundle.kind !== "stands") {
        // gradient() maps offers -> uses; passing (toZone, fromZone) aligns provider (offers) and caller (uses).
        strokeAttrs.stroke = this.gradient(`world-bundle-grad-${gradIndex++}`, cubic[3], cubic[0]);
      }
      svgElement("path", strokeAttrs, group);
      svgElement("path", { class: "w-road-hit", d }, group);
      const mid = evalCubic2(cubic, 0.5);
      const tan = evalCubic2Tangent(cubic, 0.5);
      const angleDeg = Math.atan2(tan[1], tan[0]) * (180 / Math.PI);
      const chevronWrap = svgElement("g", { class: "w-bundle-chevron-wrap", "data-fixed": `${mid[0]},${mid[1]}` }, group);
      svgElement("path", { class: "w-bundle-chevron", d: "M-4,-3.5 L3,0 L-4,3.5", transform: `rotate(${angleDeg.toFixed(1)})` }, chevronWrap);
      for (const roadId of bundle.roadIds) {
        this.bundledRoadIds.add(roadId);
      }
      this.bundleGroups.push({ bundle, node: group, roadIdSet: new Set(bundle.roadIds) });
    }
    if (this.pinnedBundleId && !this.bundleGroups.some((g) => g.bundle.id === this.pinnedBundleId)) {
      this.pinnedBundleId = null;
    }
    if (this.hoveredBundleId && !this.bundleGroups.some((g) => g.bundle.id === this.hoveredBundleId)) {
      this.hoveredBundleId = null;
    }
  }

  private drawRoads(regionRects: Map<string, Rect>, geom: DrawGeometryContext): void {
    this.computeDoors();
    this.roadCurves.clear();
    this.roadFrontDashPaths = [];
    this.drawBundles(regionRects);
    const byKey = new Map(this.doors.map((door) => [door.key, door]));
    const benchProj = corners(this.bench).flatMap(([x, y]) => [
      project(this.camera, this.pivot, x, y, 0),
      project(this.camera, this.pivot, x, y, 260)
    ]);
    const benchClipBounds = polygonBounds(benchProj);
    const clipPad = 2000;
    const exclOuter = `M${benchClipBounds.left - clipPad},${benchClipBounds.top - clipPad} H${benchClipBounds.right + clipPad} V${benchClipBounds.bottom + clipPad} H${benchClipBounds.left - clipPad} Z`;
    const exclusionClipIds = new Map<string, string>();
    const exclusionClipFor = (pieceName: string): string | null => {
      const existing = exclusionClipIds.get(pieceName);
      if (existing) {
        return existing;
      }
      const sil = geom.silhouettes.get(pieceName);
      if (!sil || sil.poly.length < 3) {
        return null;
      }
      const idx = geom.orderIndex.get(pieceName) ?? exclusionClipIds.size;
      const clipId = `world-excl-${idx}`;
      const clip = svgElement("clipPath", { id: clipId, clipPathUnits: "userSpaceOnUse" }, this.defs);
      const polyPath = sil.poly.map((pt, i) => `${i === 0 ? "M" : "L"}${pt[0]},${pt[1]}`).join(" ");
      svgElement("path", { "clip-rule": "evenodd", d: `${exclOuter} ${polyPath} Z` }, clip);
      exclusionClipIds.set(pieceName, clipId);
      return clipId;
    };
    const cosPhi = Math.cos(this.camera.phi);
    const hasVerticalWalls = cosPhi >= 0.08;
    const ground = new Map<string, WorldRoad[]>();
    for (const road of this.model.roads) {
      if (road.kind !== "stands") continue;
      const pair = `${road.from}>${road.to}`;
      const siblings = ground.get(pair) ?? [];
      // Keep the ordinary dependencies in place when tests also refer to the same piece.
      if (road.incidental) siblings.push(road);
      else siblings.unshift(road);
      ground.set(pair, siblings);
    }
    let index = 0;
    for (const road of this.model.roads) {
      const id = `world-grad-${index++}`;
      const bundledClass = this.bundledRoadIds.has(road.id) ? " w-bundled" : "";
      const group = svgElement("g", { class: `${road.kind === "stands" ? "w-road-group w-stand-group" : "w-road-group"}${bundledClass}`, "data-road": road.id }, this.layers.roads);
      if (road.door) group.dataset.copyName = road.door.name;
      if (road.kind === "stands") {
        const from = this.positions.get(road.from)!;
        const to = this.positions.get(road.to)!;
        const parallel = ground.get(`${road.from}>${road.to}`)!.indexOf(road);
        const routeBounds: Rect = { x: this.bench.x - 92, y: this.bench.y - 92, w: this.bench.w + 184, d: this.bench.d + 184 };
        const curve = groundCurve(from, to, routeBounds, this.positions.values(), ground.has(`${road.to}>${road.from}`), parallel);
        this.roadCurves.set(road.id, curve);
        const d = this.pathOf(curve);
        const line = svgElement("path", { class: "w-stand", d }, group);
        if (road.incidental) {
          line.classList.add("incidental");
          this.labelRoad(road, curve, "tests or samples");
        } else if (road.basis === "declared") {
          line.classList.add("declared");
          line.style.stroke = this.gradient(id, project(this.camera, this.pivot, ...to), project(this.camera, this.pivot, ...from));
        }
        svgElement("circle", { class: "w-station", r: 3, "data-fixed": this.P(...from) }, group);
        svgElement("path", { class: "w-road-hit", d }, group);
        continue;
      }
      const consumerDoor = byKey.get(`uses:${road.from}:${road.to}`);
      const providerDoor = byKey.get(`offers:${road.to}:${road.door?.name ?? `from ${road.from}`}`);
      if (!consumerDoor || !providerDoor) {
        continue;
      }
      // A wire runs from the door that offers to the door that uses, in the two role colours, as inside a system.
      const curve = roadCurve(providerDoor.anchor, consumerDoor.anchor);
      this.roadCurves.set(road.id, curve);
      const cubic = curve.map((p) => project(this.camera, this.pivot, p[0], p[1], p[2])) as Cubic2;
      const d = `M${cubic[0][0]},${cubic[0][1]} C${cubic[1][0]},${cubic[1][1]} ${cubic[2][0]},${cubic[2][1]} ${cubic[3][0]},${cubic[3][1]}`;
      const gradUrl = this.gradient(id, cubic[0], cubic[3]);
      this.drawCrossing(group, road, curve, regionRects);
      const declared = road.basis === "declared";
      const look = road.proposed ? " proposed" : declared ? " declared" : "";
      svgElement("path", { class: `w-road${look}`, d, stroke: gradUrl }, group);
      if (road.proposed) {
        svgElement("path", { class: "w-road-core", d }, group);
        if (road.over) this.labelRoad(road, curve, road.over);
      } else if (!declared) {
        svgElement("path", { class: "w-flow", d }, group);
      } else if (road.over) {
        this.labelRoad(road, curve, road.over);
      }
      svgElement("path", { class: "w-road-hit", d }, group);

      // Paint short front-wall departure/arrival segments above opaque blocks and below doors, clipped against nearer pieces.
      if (hasVerticalWalls) {
        const providerPiece = geom.pieceByName.get(providerDoor.piece);
        const consumerPiece = geom.pieceByName.get(consumerDoor.piece);
        const startPoly = providerPiece && !providerPiece.proposed && facing(this.camera, providerDoor.anchor.out) > 0.05
          ? geom.silhouettes.get(providerDoor.piece)?.poly ?? null
          : null;
        const endPoly = consumerPiece && !consumerPiece.proposed && facing(this.camera, consumerDoor.anchor.out) > 0.05
          ? geom.silhouettes.get(consumerDoor.piece)?.poly ?? null
          : null;
        if (startPoly || endPoly) {
          const split = splitFrontWallRoadSegments(cubic, startPoly, endPoly);
          if (split.start || split.end) {
            const frontGroup = svgElement("g", { class: `w-road-front-group${bundledClass}`, "data-road-front": road.id }, this.layers.roadsFront);
            const emitSegment = (seg: NonNullable<typeof split.start>, ownerName: string): void => {
              const segBounds = polygonBounds(seg.curve);
              const ownerOrder = geom.orderIndex.get(ownerName) ?? -1;
              let host: Element = frontGroup;
              for (let oi = ownerOrder + 1; oi < geom.orderedPieces.length; oi += 1) {
                const otherName = geom.orderedPieces[oi].name;
                if (geom.pieceByName.get(otherName)?.proposed) {
                  continue;
                }
                const otherBounds = geom.silhouettes.get(otherName)?.bounds;
                if (!otherBounds || boxOverlapArea(segBounds, otherBounds) <= 0) {
                  continue;
                }
                const clipId = exclusionClipFor(otherName);
                if (clipId) {
                  host = svgElement("g", { "clip-path": `url(#${clipId})` }, host);
                }
              }
              const [s0, s1, s2, s3] = seg.curve;
              const segD = `M${s0[0]},${s0[1]} C${s1[0]},${s1[1]} ${s2[0]},${s2[1]} ${s3[0]},${s3[1]}`;
              const roadPath = svgElement("path", { class: `w-road-front${look}`, d: segD, stroke: gradUrl }, host);
              if (road.proposed) svgElement("path", { class: "w-road-core", d: segD }, host);
              if (declared && !road.proposed && seg.prefixLength > 0) {
                this.roadFrontDashPaths.push({ node: roadPath, prefixLength: seg.prefixLength, declared: true, x: s0[0], y: s0[1], lastK: Number.NaN });
              }
              if (!declared) {
                const flowPath = svgElement("path", { class: "w-flow-front", d: segD }, host);
                if (seg.prefixLength > 0) {
                  this.roadFrontDashPaths.push({ node: flowPath, prefixLength: seg.prefixLength, declared: false, x: s0[0], y: s0[1], lastK: Number.NaN });
                }
              }
            };
            if (split.start) emitSegment(split.start, providerDoor.piece);
            if (split.end) emitSegment(split.end, consumerDoor.piece);
          }
        }
      }
    }
    for (const crossing of this.model.crossings) {
      if (this.model.roads.some((road) => road.kind === "call" && this.crosses(road, crossing))) {
        continue;
      }
      const a = regionRects.get(crossing.from);
      const b = regionRects.get(crossing.to);
      if (!a || !b) {
        continue;
      }
      const group = svgElement("g", { class: "w-road-group", "data-crossing": crossing.id }, this.layers.roads);
      const from: Point2 = [a.x + a.w / 2, a.y + a.d / 2];
      const to: Point2 = [b.x + b.w / 2, b.y + b.d / 2];
      this.roadCurves.set(crossing.id, groundCurve(from, to, this.bench));
      const p = project(this.camera, this.pivot, from[0], from[1]);
      const q = project(this.camera, this.pivot, to[0], to[1]);
      svgElement("line", { class: "w-tunnel-dashed", x1: p[0], y1: p[1], x2: q[0], y2: q[1] }, group);
      svgElement("line", { class: "w-road-hit", x1: p[0], y1: p[1], x2: q[0], y2: q[1] }, group);
      const tag = svgElement("text", { class: "w-tag", "data-tag-crossing": crossing.id, "data-fixed": this.P((from[0] + to[0]) / 2, (from[1] + to[1]) / 2), "text-anchor": "middle", dy: "-14", "data-dy": "-14" }, this.layers.labels);
      tag.textContent = `${crossing.over ?? "crossing"} · declared`;
    }
    const orderedNames = geom.orderedPieces.map((piece) => piece.name);
    const boundsByName = new Map([...geom.silhouettes].map(([name, sil]) => [name, sil.bounds]));
    const isOpaquePiece = (name: string): boolean => geom.pieceByName.get(name)?.proposed !== true;
    const doorHostCache = new Map<string, Element>();
    const doorHostFor = (ownerName: string): Element => {
      const existing = doorHostCache.get(ownerName);
      if (existing) {
        return existing;
      }
      let host: Element = this.layers.doors;
      for (const occluder of nearerOccludingPieces(ownerName, orderedNames, boundsByName, isOpaquePiece, 40, geom.orderIndex)) {
        const clipId = exclusionClipFor(occluder);
        if (clipId) {
          host = svgElement("g", { class: "w-door-clip", "clip-path": `url(#${clipId})` }, host);
        }
      }
      doorHostCache.set(ownerName, host);
      return host;
    };
    const denseBoard = this.model.pieces.length > DENSE_DOOR_HIDE_MIN;
    const denseWallEntries = denseBoard ? new Map<string, Array<{ door: Door; s: Point2; placed: Placed }>>() : null;
    for (const door of this.doors) {
      const isGroupedUnmatched = (door.ghosts?.length ?? 0) > 0;
      const placedOwner = geom.placedByPiece.get(door.piece);
      const wallKey = denseWallEntries && placedOwner && (door.wallCount ?? 1) >= 2
        ? (placedOwner.form === "tank" ? `${door.piece}:rim` : `${door.piece}:${door.wall}`)
        : undefined;
      const group = svgElement(
        "g",
        {
          class: isGroupedUnmatched ? "w-door-group w-unmatched-group" : "w-door-group",
          "data-piece": door.piece,
          "data-door": door.key,
          ...(wallKey ? { "data-wall-key": wallKey } : {}),
          ...(isGroupedUnmatched
            ? { tabindex: 0, role: "button", "aria-label": `${door.ghosts!.length} unmatched references on ${door.piece}` }
            : {})
        },
        doorHostFor(door.piece)
      );
      const s = project(this.camera, this.pivot, door.anchor.p[0], door.anchor.p[1], door.anchor.p[2]);
      if (denseWallEntries && wallKey && placedOwner) {
        let bucket = denseWallEntries.get(wallKey);
        if (!bucket) {
          bucket = [];
          denseWallEntries.set(wallKey, bucket);
        }
        bucket.push({ door, s, placed: placedOwner });
      }
      const projectedOutwardUnit = (): [number, number] => {
        const outProj = project(this.camera, this.pivot, door.anchor.p[0] + door.anchor.out[0] * 10, door.anchor.p[1] + door.anchor.out[1] * 10, door.anchor.p[2]);
        const vx = outProj[0] - s[0];
        const vy = outProj[1] - s[1];
        const len = Math.hypot(vx, vy) || 1;
        return [vx / len, vy / len];
      };
      if (isGroupedUnmatched) {
        // One grouped stub: 24 CSS px dashed arm along projected outward normal ending at a board-coloured count capsule.
        const [ux, uy] = projectedOutwardUnit();
        const countText = String(door.ghosts!.length);
        const capW = Math.max(24, Math.ceil(countText.length * 7.2 + 12));
        const capH = 20;
        const armStart = DOOR_PORT_RADIUS;
        const armEnd = armStart + 24;
        const capsuleOffset = armEnd + capH / 2 + Math.abs(ux) * Math.max(0, capW / 2 - capH / 2);
        const cx = ux * capsuleOffset;
        const cy = uy * capsuleOffset;
        const fixedArm = svgElement("g", { class: "w-unmatched-arm", "data-fixed": s.join(",") }, group);
        svgElement("line", { class: "w-stub uses", x1: ux * armStart, y1: uy * armStart, x2: ux * armEnd, y2: uy * armEnd }, fixedArm);
        svgElement("line", { class: "w-road-hit", x1: ux * armStart, y1: uy * armStart, x2: cx, y2: cy }, fixedArm);
        svgElement("rect", { class: "w-unmatched-badge-bg", x: cx - capW / 2, y: cy - capH / 2, width: capW, height: capH, rx: capH / 2 }, fixedArm);
        const badgeText = svgElement("text", { class: "w-unmatched-badge-text", x: cx, y: cy, dy: 4, "text-anchor": "middle" }, fixedArm);
        badgeText.textContent = countText;
      } else if (door.ghost || door.declared) {
        // Fixed CSS-pixel stub so the ghost terminal dot keeps crisp clearance off solid ports and cube edges at every zoom.
        const [ux, uy] = projectedOutwardUnit();
        const armStart = DOOR_PORT_RADIUS;
        const armEnd = armStart + 20;
        const ex = ux * armEnd;
        const ey = uy * armEnd;
        const fixedArm = svgElement("g", { class: "w-ghost-arm", "data-fixed": s.join(","), "data-stub-dir": `${ux},${uy}`, "data-stub-piece": door.piece }, group);
        svgElement("line", { class: `w-stub ${door.role}`, x1: ux * armStart, y1: uy * armStart, x2: ex, y2: ey }, fixedArm);
        svgElement("line", { class: "w-road-hit", x1: ux * armStart, y1: uy * armStart, x2: ex, y2: ey }, fixedArm);
        svgElement("circle", { class: "w-door-hit", r: 12, cx: ex, cy: ey }, fixedArm);
        svgElement("circle", { class: "w-ghost-end", r: 3, cx: ex, cy: ey }, fixedArm);
      }
      // 24 px screen-space hit circle around every door port so small 10 px visual ports remain effortless to click/tap.
      svgElement("circle", { class: "w-door-hit", r: 12, "data-fixed": s.join(","), "data-door-hit": "1" }, group);
      const port = { class: `w-door ${door.role}${door.ghost || isGroupedUnmatched ? " ghost" : ""}${door.declared ? " declared" : ""}`, "data-fixed": s.join(","), "data-door-port": "1", "data-door-key": door.key };
      if (door.role === "offers") svgElement("rect", { ...port, x: -DOOR_PORT_RADIUS, y: -DOOR_PORT_RADIUS, width: DOOR_PORT_RADIUS * 2, height: DOOR_PORT_RADIUS * 2 }, group);
      else svgElement("circle", { ...port, r: DOOR_PORT_RADIUS }, group);
      const roads = door.roads.map(id => this.model.roads.find(road => road.id === id));
      const first = roads[0]?.door?.name;
      const address = door.ghost || door.declared ? door.label : roads.every(road => road?.door?.name === first) ? first : undefined;
      if (address) {
        group.dataset.copyName = address;
        const portTitle = svgElement("title", {}, group);
        portTitle.textContent = address;
      }
      // Never float raw scheme-prefixed URIs over the board SVG; the evidence panel and port copy/tooltip keep them verbatim.
      if (isRawAddress(door.label)) {
        continue;
      }
      const leftward = door.anchor.out[0] < 0 || (door.anchor.out[0] === 0 && door.anchor.out[1] < 0);
      const dy = door.role === "offers" ? -6 : 14;
      const text = svgElement("text", { class: "w-doorlabel", "data-fixed": s.join(","), "data-piece": door.piece, "data-door-label": door.key, "data-anchor": leftward ? "end" : "start", "data-dx": leftward ? -10 : 10, "text-anchor": leftward ? "end" : "start", dx: leftward ? -10 : 10, dy, "data-dy": dy }, this.layers.labels);
      text.textContent = door.label;
      if (address) {
        text.dataset.copyName = address;
      }
      const usesPrefix = `uses:${door.piece}:`;
      if (door.role === "uses" && !door.ghost && !isGroupedUnmatched && door.key.startsWith(usesPrefix)) {
        text.dataset.usesTarget = door.key.slice(usesPrefix.length);
      }
      // The board author may already have named this wire, or a grouped unmatched capsule already carries its count.
      if (isGroupedUnmatched) text.classList.add("captioned", "grouped-unmatched");
      else if (roads.length && roads.every(road => road?.basis === "declared" && road.over)) text.classList.add("captioned");
      // Hidden until the hover shows it, by its own style as well as the sheet's, so that settling passes it by unread.
      text.style.display = "none";
    }
    if (denseWallEntries) {
      for (const [wallKey, entries] of denseWallEntries) {
        if (entries.length < 2) {
          continue;
        }
        const first = entries[0];
        let mx: number;
        let my: number;
        if (first.placed.form === "tank") {
          mx = entries.reduce((sum, e) => sum + e.s[0], 0) / entries.length;
          my = entries.reduce((sum, e) => sum + e.s[1], 0) / entries.length;
        } else {
          const midAnchor = wallPoint(this.camera, first.placed, first.door.wall, first.door.toward, 0.5);
          [mx, my] = project(this.camera, this.pivot, midAnchor.p[0], midAnchor.p[1], midAnchor.p[2]);
        }
        const offersCount = entries.filter((e) => e.door.role === "offers").length;
        const usesCount = entries.length - offersCount;
        const tone = offersCount > 0 && usesCount > 0 ? "mixed" : offersCount > 0 ? "offers" : "uses";
        const countText = String(entries.length);
        const roleSummary = [offersCount ? `${offersCount} offers` : "", usesCount ? `${usesCount} uses` : ""].filter(Boolean).join(", ");
        const summary = `${entries.length} ports on ${first.placed.name} (${roleSummary})`;
        const isThinSlab = first.placed.h <= 14;
        const allVirtual = entries.every((e) => Boolean(e.door.ghost || e.door.declared || e.door.ghosts?.length));
        const capH = 13;
        const capW = Math.max(16, Math.ceil(countText.length * 6.4 + 8));
        const capRx = isThinSlab ? 3.5 : 5;
        const capsule = svgElement(
          "g",
          {
            class: "w-wall-capsule",
            "data-piece": first.placed.name,
            "data-wall-capsule": wallKey,
            "data-fixed": `${mx},${my}`,
            "data-cap-size": `${capW},${capH}`,
            role: "button",
            "aria-label": summary
          },
          doorHostFor(first.placed.name)
        );
        const title = svgElement("title", {}, capsule);
        title.textContent = summary;
        svgElement("rect", { class: `w-wall-capsule-bg ${tone}${allVirtual ? " dashed" : ""}`, x: -capW / 2, y: -capH / 2, width: capW, height: capH, rx: capRx }, capsule);
        const label = svgElement("text", { class: "w-wall-capsule-text", x: 0, y: 0, dy: "3.8", "text-anchor": "middle" }, capsule);
        label.textContent = countText;
      }
    }
    if (this.sliceResult && this.sliceResult.boundaryRoads.length > 0) {
      this.drawBoundaryStubs();
    }
  }

  /** Draws honest stubs on sliced pieces whose wires connect to pieces hidden outside the active slice. */
  private drawBoundaryStubs(): void {
    const boundaries = this.sliceResult?.boundaryRoads ?? [];
    const seen = new Set<string>();
    for (const boundary of boundaries) {
      const key = `${boundary.inside}:${boundary.outside}:${boundary.direction}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const inside = this.place(boundary.inside);
      const toward = this.positions.get(boundary.outside) ?? [inside.cx + 120, inside.cy];
      const wall = wallOf(this.camera, inside, toward);
      const anchor = wallPoint(this.camera, inside, wall, toward, 0.5);
      const start = project(this.camera, this.pivot, anchor.p[0], anchor.p[1], anchor.p[2]);
      const far = project(this.camera, this.pivot, anchor.p[0] + anchor.out[0] * 28, anchor.p[1] + anchor.out[1] * 28, anchor.p[2]);
      const role = boundary.direction === "incoming" ? "offers" : "uses";
      const group = svgElement("g", { class: "w-boundary-stub", "data-piece": boundary.inside, "data-boundary-outside": boundary.outside }, this.layers.doors);
      svgElement("path", { class: `w-stub boundary ${role}`, d: `M${start[0]},${start[1]} L${far[0]},${far[1]}` }, group);
      svgElement("circle", { class: "w-ghost-end", r: 3, "data-fixed": far.join(",") }, group);
    }
  }

  /** A short caption stays with its wire. The full wording is in the panel even where no caption fits. */
  private labelRoad(road: WorldRoad, curve: RoadCurve, label: string): void {
    if (isRawAddress(label)) return;
    const mid = bezierAt(curve, 0.5);
    const text = svgElement("text", { class: "w-tag caption", "data-tag-road": road.id, "data-fixed": this.P(...mid), "text-anchor": "middle", dy: -8, "data-dy": -8 }, this.layers.labels);
    text.textContent = label;
    if (road.door) text.dataset.copyName = road.door.name;
  }

  /** Whether a road runs between the two regions of a crossing. */
  private crosses(road: WorldRoad, crossing: { from: string; to: string }): boolean {
    return roadCrosses(this.model, road, crossing);
  }

  /** The warm sleeve where a road leaves one region and enters another, with the crossing's tag. */
  private drawCrossing(group: SVGElement, road: WorldRoad, curve: RoadCurve, regionRects: Map<string, Rect>): void {
    const crossings = this.model.crossings.filter((candidate) => this.crosses(road, candidate));
    const [crossing] = crossings;
    if (!crossing) {
      return;
    }
    const a = regionRects.get(crossing.from);
    const b = regionRects.get(crossing.to);
    if (!a || !b) {
      return;
    }
    const steps = 80;
    const points: Point3[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const p = bezierAt(curve, i / steps);
      if (!inRect(a, [p[0], p[1]]) && !inRect(b, [p[0], p[1]])) {
        points.push(p);
      }
    }
    if (points.length < 2) {
      return;
    }
    svgElement("polyline", { class: "w-tunnel", points: points.map((p) => this.P(p[0], p[1], p[2])).join(" ") }, group);
    for (const p of [points[0], points[points.length - 1]]) {
      svgElement("ellipse", { class: "w-portal", "data-fixed": this.P(p[0], p[1], p[2]), rx: 4, ry: 9 }, group);
    }
    const mid = points[Math.floor(points.length / 2)];
    const at = project(this.camera, this.pivot, mid[0], mid[1], mid[2]);
    // The tag rests above the sleeve's middle (clear of region banners and stand lines below); settling moves it off
    // labels, wires and pieces' outlines from there with 6 px breathing room.
    const tag = svgElement("text", { class: "w-tag", "data-tag-road": road.id, "data-fixed": at.join(","), "text-anchor": "middle", dy: -10, "data-dy": -10 }, this.layers.labels);
    tag.textContent = crossings.length > 1 ? `${crossings.length} declared crossings` : `${crossing.over ?? "crossing"} · declared`;
  }

  /** Strands beneath a piece: capped for legibility while encoding heavier dependency counts via density and length. */
  private drawStrands(placed: Placed): void {
    const piece = this.model.pieces.find((candidate) => candidate.name === placed.name);
    const n = piece ? piece.standsOn.length + this.model.roads.filter((road) => road.kind === "stands" && road.from === piece.name).length : 0;
    if (n === 0 || placed.form === "tank") {
      return;
    }
    const visible = Math.min(n, MAX_VISIBLE_STRANDS);
    const density = Math.min(1, n / 12);
    const lengthScale = 0.65 + 0.35 * density;
    const box = corners({ x: placed.x, y: placed.y, w: placed.w, d: placed.d });
    const near = box.map((c, i) => [depthOf(this.camera, this.pivot, c[0], c[1]), i] as [number, number]).sort((p, q) => q[0] - p[0])[0][1];
    const edges: Array<[Point2, Point2]> = [[box[near], box[(near + 1) % 4]], [box[near], box[(near + 3) % 4]]];
    const group = svgElement("g", { class: "w-strands", "data-piece": placed.name, "data-strand-count": String(n) }, this.layers.roots);
    const title = svgElement("title", {}, group);
    title.textContent = `Stands on ${n} ${n === 1 ? "dependency" : "dependencies"}`;
    const perEdge = [Math.ceil(visible / 2), Math.floor(visible / 2)];
    for (let i = 0; i < visible; i += 1) {
      const edgeIndex = i % 2;
      const [a, c] = edges[edgeIndex];
      const per = Math.max(1, perEdge[edgeIndex]);
      const t = 0.15 + 0.7 * (((i >> 1) + 0.5) / per);
      const p: Point2 = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
      const offset = (i >> 1) - (per - 1) / 2;
      const taper = 1 - Math.min(0.28, (Math.abs(offset) / Math.max(1, per / 2)) * 0.24);
      const length = LONGEST_STRAND * 0.88 * lengthScale * taper;
      const [sx, sy] = project(this.camera, this.pivot, p[0], p[1], placed.z0);
      const [ex, ey] = project(this.camera, this.pivot, p[0], p[1], placed.z0 - length);
      const wobble = (((i * 3) % 3) - 1) * 1.1;
      const tipX = ex + wobble * 0.5;
      svgElement("path", { class: "w-root", d: `M${sx},${sy} Q${sx + wobble},${(sy + ey) / 2} ${tipX},${ey}` }, group);
      svgElement("circle", { class: "w-root-cap", cx: tipX, cy: ey, r: 1.6 }, group);
    }
  }

  /** Tokens on the board for what two or more pieces share, each with a spoke to the pieces that stand on it. */
  private drawTokens(): void {
    const pieces = this.model.pieces.map((piece) => this.place(piece.name));
    const seeds: Point2[] = this.model.tokens.map((token) => {
      const users = token.users.map((name) => this.place(name));
      return [users.reduce((sum, b) => sum + b.cx, 0) / users.length, users.reduce((sum, b) => sum + b.cy, 0) / users.length];
    });
    const spread = spreadTokens(seeds, pieces.map((b) => [b.cx, b.cy]), 150, 200, this.bench);
    this.tokens = this.model.tokens.map((token, i) => ({ ...token, at: spread[i] }));
    for (const token of this.tokens) {
      const c = project(this.camera, this.pivot, token.at[0], token.at[1], 0);
      const group = svgElement("g", { class: "w-token", "data-token": token.key, "data-users": token.users.join(" ") }, this.layers.under);
      for (const name of token.users) {
        const b = this.place(name);
        const p = project(this.camera, this.pivot, b.cx, b.cy, 0);
        svgElement("line", { class: `w-spoke ${token.kind}`, x1: c[0], y1: c[1], x2: p[0], y2: p[1] }, group);
        svgElement("line", { class: "w-spoke-hit", x1: c[0], y1: c[1], x2: p[0], y2: p[1] }, group);
        svgElement("circle", { class: "w-station", r: 3, "data-fixed": p.join(",") }, group);
      }
      svgElement("rect", { class: "w-station", "data-fixed": c.join(","), x: -6, y: -6, width: 12, height: 12, rx: 2 }, group);
      const labelGroup = svgElement("g", { class: "w-token", "data-token": token.key, "data-users": token.users.join(" ") }, this.layers.labels);
      const text = svgElement("text", { class: `w-tokenlabel ${token.kind}`, "data-fixed": c.join(","), "text-anchor": "middle", dy: 22, "data-dy": 22 }, labelGroup);
      text.textContent = token.label;
      const kind = svgElement("tspan", { class: "k" }, text);
      kind.textContent = ` · ${token.kind}`;
    }
  }

  /** Each piece's name, and under it its kind and its files, standing above the top of the piece's outline. */
  private drawLabels(): void {
    for (const piece of this.model.pieces) {
      const placed = this.place(piece.name);
      const group = svgElement("g", { class: "w-label", "data-piece": piece.name }, this.layers.labels);
      const c = labelAnchor(this.camera, this.pivot, placed);
      const name = svgElement("text", { class: "w-name", "data-fixed": c.join(","), "text-anchor": "middle", dy: NAME_DY }, group);
      name.textContent = piece.name;
      if (piece.nestedRepositories && piece.nestedRepositories.length > 0) {
        const glyph = svgElement("g", { class: "w-nested-glyph", "data-fixed": c.join(","), "aria-hidden": "true" }, group);
        const offset = svgElement("g", { class: "w-nested-glyph-offset" }, glyph);
        offset.innerHTML = NESTED_REPO_GLYPH_PATHS;
      }
      const sub = svgElement("text", { class: "w-sub", "data-fixed": c.join(","), "text-anchor": "middle", dy: SUB_DY }, group);
      sub.textContent = piece.proposed || piece.sealed ? (piece.kind ?? "") : `${piece.kind ? `${piece.kind} · ` : ""}${formatFileCount(piece.files.length)}`;
    }
  }

  // ==========================================================================
  // The camera
  // ==========================================================================

  private lastViewportWidth = 0;
  private lastViewportHeight = 0;

  private viewport(): { width: number; height: number } {
    const width = this.root.clientWidth || window.innerWidth;
    const height = this.root.clientHeight || window.innerHeight;
    this.lastViewportWidth = width;
    this.lastViewportHeight = height;
    return { width, height };
  }

  /** Rendered CSS-pixel half-size of a building wall door port for the active zoom LOD band. */
  private activeDoorPortRadius(): number {
    const piecePx = worldEffectivePiecePx(WORLD_LOD_BASE_PIECE_PX * this.screen.k, this.lastViewportWidth || window.innerWidth);
    return worldDoorPortRadiusPx(piecePx, this.lodBand, DOOR_PORT_RADIUS);
  }

  /** Syncs the continuous semantic zoom LOD band (`L0`–`L3`) onto `.world[data-lod]` with hysteresis. */
  private syncLodBand(): boolean {
    const piecePx = worldEffectivePiecePx(WORLD_LOD_BASE_PIECE_PX * this.screen.k, this.lastViewportWidth || window.innerWidth);
    const next = worldZoomLodBand(piecePx, this.lodBand);
    const changed = next !== this.lodBand || this.world.dataset.lod !== next;
    this.lodBand = next;
    this.world.dataset.lod = next;
    return changed;
  }

  private syncBundleMode(vw: number, vh: number, k: number, sx: number, sy: number): boolean {
    if (this.bundleGroups.length === 0) {
      const changed = this.bundlesActive;
      this.bundlesActive = false;
      delete this.world.dataset.bundled;
      return changed;
    }
    let visiblePieces = 0;
    if (this.lodBand === "L1") {
      for (const sil of this.pieceSilhouettes.values()) {
        if (sil.bounds.right * k + sx >= 0 && sil.bounds.left * k + sx <= vw && sil.bounds.bottom * k + sy >= 0 && sil.bounds.top * k + sy <= vh) {
          visiblePieces += 1;
        }
      }
    }
    const piecePx = worldEffectivePiecePx(WORLD_LOD_BASE_PIECE_PX * k, vw);
    const next = shouldBundleZoneRoads(this.model.pieces.length, this.lodBand, visiblePieces, piecePx);
    const changed = next !== this.bundlesActive;
    this.bundlesActive = next;
    if (next) {
      this.world.dataset.bundled = "true";
    } else {
      delete this.world.dataset.bundled;
      if (changed && (this.pinnedBundleId || this.hoveredBundleId)) {
        this.pinnedBundleId = null;
        this.hoveredBundleId = null;
        window.clearTimeout(this.bundleRestTimer);
        this.pendingBundleId = null;
      }
    }
    return changed;
  }

  /** Pans and zooms the drawing to the screen, keeping what stands at a fixed size at that size, and settles the labels. */
  private applyCamera(): void {
    if (this.pending === "camera" || this.pending === "pan") {
      this.pending = null;
    }
    const hadBundle = this.pinnedBundleId !== null || this.hoveredBundleId !== null;
    const decision = cameraUpdateNeedsSettle(this.lastFixedK, this.screen.k, false);
    const updatedFixed = this.placeCamera(decision.updateFixed, this.fixedNodesSkippedOffscreen);
    if (!updatedFixed) {
      const vw = this.lastViewportWidth || window.innerWidth;
      const vh = this.lastViewportHeight || window.innerHeight;
      this.syncBundleMode(vw, vh, this.screen.k, this.screen.x, this.screen.y);
      if (this.ghostArmsSkippedOffscreen && this.lodBand !== "L0") {
        this.updateGhostArms(vw, vh);
      }
    }
    if (hadBundle && !this.bundlesActive) {
      this.applyHover();
      return;
    }
    if (decision.settleLabels) {
      this.settleLabels();
    }
  }

  /** Translates the board during an active pan drag without walking `[data-fixed]` or forcing synchronous label layout. */
  private panCamera(): void {
    if (this.pending === "pan") {
      this.pending = null;
    }
    const decision = cameraUpdateNeedsSettle(this.lastFixedK, this.screen.k, true);
    this.placeCamera(decision.updateFixed);
    if (decision.settleLabels) {
      this.settleLabels();
    }
  }

  private placeCamera(forceFixed = false, catchUpViewport = false): boolean {
    if (!Number.isFinite(this.screen.x) || !Number.isFinite(this.screen.y) || !Number.isFinite(this.screen.k) || this.screen.k <= 0) {
      return false;
    }
    this.camGroup.setAttribute("transform", `translate(${this.screen.x} ${this.screen.y}) scale(${this.screen.k})`);
    const lodChanged = this.syncLodBand();
    const scaleChanged = !Number.isFinite(this.lastFixedK) || Math.abs(this.screen.k - this.lastFixedK) >= 1e-9;
    if (!forceFixed && !scaleChanged && !lodChanged && !(catchUpViewport && this.fixedNodesSkippedOffscreen)) {
      return false;
    }
    const k = this.screen.k;
    const invK = 1 / k;
    const sx = this.screen.x;
    const sy = this.screen.y;
    const vw = this.lastViewportWidth || window.innerWidth;
    const vh = this.lastViewportHeight || window.innerHeight;
    const viewportCull = !forceFixed && this.model.pieces.length > DENSE_VIEWPORT_CULL_MIN;
    const pad = LABEL_VIEWPORT_MARGIN + 80;
    this.lastFixedK = k;
    const activePortRadius = this.activeDoorPortRadius();
    const portScale = activePortRadius / DOOR_PORT_RADIUS;
    const hitScale = this.lodBand === "L1" ? 0.6 : this.lodBand === "L3" ? Math.max(1, portScale * 0.75) : 1;
    const isL3 = this.lodBand === "L3";
    const denseDoors = this.model.pieces.length > DENSE_DOOR_HIDE_MIN;
    const clampDenseL12 = !isL3 && (this.lodBand === "L1" || this.lodBand === "L2") && denseDoors;
    let skippedAny = false;
    const updateFixedList = (list: readonly CachedFixedNode[]): void => {
      for (const entry of list) {
        if (viewportCull) {
          const px = entry.x * k + sx;
          const py = entry.y * k + sy;
          if (px < -pad || px > vw + pad || py < -pad || py > vh + pad) {
            skippedAny = true;
            continue;
          }
        }
        if (!forceFixed && entry.lastK === k && entry.lastLod === this.lodBand) {
          continue;
        }
        if (entry.kind === "port" && entry.doorKey && (isL3 || clampDenseL12)) {
          const meta = this.doorMetaByKey.get(entry.doorKey);
          if (meta) {
            const halfPx = resolvedDoorPortHalfPx(this.lodBand, denseDoors, activePortRadius, k, meta);
            if (isL3) {
              entry.node.setAttribute(
                "transform",
                doorPortSvgTransform(this.camera, this.pivot, this.screen, meta.door.anchor.p, meta.door.anchor.out, this.lodBand, DOOR_PORT_RADIUS, halfPx)
              );
            } else {
              entry.node.setAttribute("transform", `translate(${entry.x} ${entry.y}) scale(${(halfPx / DOOR_PORT_RADIUS) * invK})`);
            }
            entry.lastK = k;
            entry.lastLod = this.lodBand;
            continue;
          }
        }
        const factor = entry.kind === "port" ? portScale : entry.kind === "hit" ? hitScale : 1;
        entry.node.setAttribute("transform", `translate(${entry.x} ${entry.y}) scale(${factor * invK})`);
        entry.lastK = k;
        entry.lastLod = this.lodBand;
      }
    };
    updateFixedList(this.fixedNodes);
    updateFixedList(this.pinBadgeNodes);
    for (const dash of this.roadFrontDashPaths) {
      if (viewportCull) {
        const px = dash.x * k + sx;
        const py = dash.y * k + sy;
        if (px < -pad || px > vw + pad || py < -pad || py > vh + pad) {
          skippedAny = true;
          continue;
        }
      }
      if (!forceFixed && dash.lastK === k) {
        continue;
      }
      if (dash.declared) {
        dash.node.style.strokeDashoffset = String(dashPhaseOffsetPx(dash.prefixLength, k, 12));
      } else {
        dash.node.style.setProperty("--w-flow-offset", `${dashPhaseOffsetPx(dash.prefixLength, k, 24)}px`);
      }
      dash.lastK = k;
    }
    this.fixedNodesSkippedOffscreen = skippedAny;
    for (const wc of this.wallCapsules) {
      const next = shouldCollapseWallPorts(wc.wallCount, wc.wallSpanBoard * k, wc.wallHeightBoard * k, wc.isTank);
      if (next !== wc.collapsed) {
        wc.collapsed = next;
        wc.capsule.classList.toggle("w-wall-capsule-active", next);
        for (const dg of wc.doorGroups) {
          dg.classList.toggle("w-port-collapsed", next);
        }
      }
    }
    this.syncBundleMode(vw, vh, k, sx, sy);
    if (this.ghostArms.length > 0 && this.lodBand !== "L0") {
      this.updateGhostArms(vw, vh);
    } else {
      this.ghostArmsSkippedOffscreen = false;
    }
    return true;
  }

  /** Clamps visible ghost/declared stub arms away from neighboring silhouettes using cached picture-plane AABBs. */
  private updateGhostArms(width: number, height: number): void {
    this.ghostArmsSkippedOffscreen = false;
    if (this.ghostArms.length === 0 || this.lodBand === "L0") {
      return;
    }
    const armStart = DOOR_PORT_RADIUS;
    const minArm = armStart + 6;
    const maxArm = armStart + 20;
    const clearance = 9;
    const reachPx = maxArm + clearance;
    const k = this.screen.k > 0 ? this.screen.k : 1;
    const sx = this.screen.x;
    const sy = this.screen.y;
    const viewportCull = this.model.pieces.length > DENSE_VIEWPORT_CULL_MIN;
    for (const arm of this.ghostArms) {
      const origin: Point2 = [arm.bx * k + sx, arm.by * k + sy];
      if (
        viewportCull
        && (origin[0] < -LABEL_VIEWPORT_MARGIN || origin[0] > width + LABEL_VIEWPORT_MARGIN || origin[1] < -LABEL_VIEWPORT_MARGIN || origin[1] > height + LABEL_VIEWPORT_MARGIN)
      ) {
        this.ghostArmsSkippedOffscreen = true;
        continue;
      }
      const minPx = (origin[0] - reachPx - sx) / k;
      const maxPx = (origin[0] + reachPx - sx) / k;
      const minPy = (origin[1] - reachPx - sy) / k;
      const maxPy = (origin[1] + reachPx - sy) / k;
      const obstacles: Point2[][] = [];
      for (const [pieceName, sil] of this.pieceSilhouettes) {
        if (pieceName === arm.owner) {
          continue;
        }
        if (sil.bounds.right < minPx || sil.bounds.left > maxPx || sil.bounds.bottom < minPy || sil.bounds.top > maxPy) {
          continue;
        }
        obstacles.push(sil.poly.map((pt): Point2 => [pt[0] * k + sx, pt[1] * k + sy]));
      }
      const armEnd = obstacles.length > 0 ? clampStubArmLength(origin, [arm.ux, arm.uy], obstacles, minArm, maxArm, clearance) : maxArm;
      arm.armEnd = armEnd;
      const ex = String(arm.ux * armEnd);
      const ey = String(arm.uy * armEnd);
      for (const line of arm.lines) {
        line.setAttribute("x2", ex);
        line.setAttribute("y2", ey);
      }
      for (const circle of arm.circles) {
        circle.setAttribute("cx", ex);
        circle.setAttribute("cy", ey);
      }
    }
  }

  /**
   * Asks for the drawing to catch up with the camera, or with a piece being dragged, at the next frame. A browser may
   * deliver several pointer moves or wheel steps between two frames, and each was drawn in full (2026-11-13); now the
   * frame draws once, from where the last of them left the camera.
   */
  private request(work: "draw" | "camera" | "pan"): void {
    if (this.pending === "draw" || work === "draw") {
      this.pending = "draw";
    } else if (this.pending === "camera" || work === "camera") {
      this.pending = "camera";
    } else {
      this.pending = "pan";
    }
    if (this.frame === 0) {
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        this.flush();
      });
    }
  }

  /** Does now what the next frame was asked to do, so that the drawing and the camera agree, as when the pointer lets go. */
  private flush(): void {
    if (this.pending === "draw") {
      this.draw();
    } else if (this.pending === "camera") {
      this.applyCamera();
    } else if (this.pending === "pan") {
      this.panCamera();
    }
  }

  /** Round a room one turns, the names wait until it stands still. */
  private settleSoon = 0;
  private standsStill = false;

  /**
   * Settle nearer names first. Keep the previous position if it still fits as the camera orbits.
   * Kind and count move with the name or yield to it. Both remain available in the panel.
   * Read the resting boxes together, once per frame. All candidate moves are arithmetic on those boxes.
   */
  private settleLabels(): void {
    if (!this.world.isConnected) {
      return;
    }
    // Round a room one turns, the names at its edges keep to where they rest until it stands still again.
    window.clearTimeout(this.settleSoon);
    if (this.inside?.open === 1 && !this.standsStill) {
      this.settleSoon = window.setTimeout(() => { this.standsStill = true; this.settleLabels(); this.standsStill = false; }, 90);
      return;
    }
    if (shouldResetLabelSlots(this.lastSlotK, this.screen.k, this.lastSlotLod, this.lodBand)) {
      this.lastSlots.clear();
      this.lastSlotK = this.screen.k;
      this.lastSlotLod = this.lodBand;
    }
    // Use cached viewport dimensions for the pre-reset off-screen cull so we do not force a layout before batching
    // label `dy`/`dx` resets; the live `viewport()` read happens beside `svg.getBoundingClientRect()` below.
    const cullWidth = this.lastViewportWidth || window.innerWidth;
    const cullHeight = this.lastViewportHeight || window.innerHeight;
    const isL0 = this.lodBand === "L0";
    const isL1 = this.lodBand === "L1";
    const denseCull = this.model.pieces.length >= DENSE_LABEL_CULL_MIN;
    const shouldCullNames = denseCull && !isL0;
    const denseDoors = this.model.pieces.length > DENSE_DOOR_HIDE_MIN;
    const viewportCull = this.model.pieces.length > DENSE_VIEWPORT_CULL_MIN;
    const zonesFirst = denseCull || isL0 || isL1;
    const k = this.screen.k;
    const sx = this.screen.x;
    const sy = this.screen.y;
    const inViewportMargin = (ax: number, ay: number): boolean => {
      const x = ax * k + sx;
      const y = ay * k + sy;
      return x >= -LABEL_VIEWPORT_MARGIN && x <= cullWidth + LABEL_VIEWPORT_MARGIN && y >= -LABEL_VIEWPORT_MARGIN && y <= cullHeight + LABEL_VIEWPORT_MARGIN;
    };
    const focus = this.hover ?? this.pinned;
    const primaryPieces = new Set<string>();
    if (this.focused) {
      primaryPieces.add(this.focused);
    }
    const primaryFocuses: readonly Hover[] = focus ? [focus] : this.pins;
    for (const item of primaryFocuses) {
      if (item.kind === "piece") {
        primaryPieces.add(item.id);
      } else if (item.kind === "door") {
        const owner = this.doorMetaByKey.get(item.id)?.door.piece;
        if (owner) primaryPieces.add(owner);
      } else if (item.kind === "road") {
        const road = this.model.roads.find((candidate) => candidate.id === item.id);
        if (road) {
          primaryPieces.add(road.from);
          primaryPieces.add(road.to);
        }
      }
    }
    // Restore any names culled on a prior frame so zoom-in, pan, hover, and focus recover immediately.
    for (const culled of this.culledNames) {
      culled.removeAttribute("data-lod-culled");
      culled.style.visibility = "";
    }
    this.culledNames.length = 0;

    // A door's label rests on the side its door faces; when no step up or down clears it there, it may cross to the other side of the door.
    const sidesOf = (node: SVGElement): Array<{ anchor: string; dx: string } | undefined> => (node.dataset.anchor
      ? [{ anchor: node.dataset.anchor, dx: node.dataset.dx ?? "0" }, { anchor: node.dataset.anchor === "end" ? "start" : "end", dx: String(-Number(node.dataset.dx ?? "0")) }]
      : [undefined]);

    interface ActivePieceLabel {
      entry: CachedPieceLabel;
      readName: boolean;
      readSub: boolean;
      tier: 0 | 1 | 2;
      degree: number;
      depth: number;
    }
    const activePieces: ActivePieceLabel[] = [];
    for (const entry of this.pieceLabels.values()) {
      const isFocused = entry.group.classList.contains("is-focused");
      const readName = entry.name !== null && (!isL0 || isFocused);
      const readSub = entry.sub !== null && !isL0 && !isL1 && !entry.group.classList.contains("dim-soft");
      if (!readName && !readSub) {
        continue;
      }
      if (viewportCull && !isFocused && !primaryPieces.has(entry.piece) && !inViewportMargin(entry.anchorX, entry.anchorY)) {
        continue;
      }
      const tier: 0 | 1 | 2 = primaryPieces.has(entry.piece) ? 0 : isFocused ? 1 : 2;
      activePieces.push({
        entry,
        readName,
        readSub,
        tier,
        degree: this.pieceDegree.get(entry.piece) ?? 0,
        depth: this.pieceDepth.get(entry.piece) ?? 0
      });
    }
    if (shouldCullNames) {
      activePieces.sort(comparePieceLabelPriority);
    } else {
      activePieces.sort((a, b) => b.depth - a.depth);
    }

    const activeOthers: Record<OtherLabelKind, SVGElement[]> = { "w-zone": [], "w-tag": [], "w-tokenlabel": [], "w-doorlabel": [] };
    const anchorByNode = new Map<SVGElement, Point2>();
    for (const kind of OTHER_LABEL_KINDS) {
      if (kind === "w-tokenlabel" && !this.under) {
        continue;
      }
      if (kind === "w-zone" && denseDoors && this.lodBand === "L3") {
        continue;
      }
      const target = activeOthers[kind];
      for (const item of this.otherLabels[kind]) {
        const node = item.node;
        if (node.style.display === "none") {
          continue;
        }
        if (kind === "w-tag" && isL0 && !node.classList.contains("caption")) {
          continue;
        }
        if ((kind === "w-tag" || kind === "w-tokenlabel") && viewportCull && !node.classList.contains("is-focused") && !inViewportMargin(item.anchorX, item.anchorY)) {
          continue;
        }
        if (kind === "w-tag") {
          anchorByNode.set(node, [item.anchorX, item.anchorY]);
        }
        target.push(node);
      }
    }

    // Every visible label goes back to where it rests, and then every resting box is read at once, so that the page is
    // laid out once for all of them. Hidden LOD bands and far off-viewport labels on large boards are skipped outright.
    for (const { entry, readName, readSub } of activePieces) {
      if (readName && entry.name) {
        entry.name.setAttribute("dy", String(readSub ? NAME_DY : SUB_DY));
        entry.name.setAttribute("dx", "0");
      }
      if (readSub && entry.sub) {
        entry.sub.setAttribute("dy", String(SUB_DY));
        entry.sub.setAttribute("dx", "0");
        entry.sub.style.display = "";
      }
    }
    for (const kind of OTHER_LABEL_KINDS) {
      for (const node of activeOthers[kind]) {
        node.removeAttribute("data-lod-culled");
        node.style.visibility = "";
        const side = sidesOf(node)[0];
        if (side) {
          node.setAttribute("text-anchor", side.anchor);
        }
        node.setAttribute("dx", String(Number(side?.dx ?? "0")));
        node.setAttribute("dy", String(Number(node.dataset.dy ?? node.getAttribute("dy") ?? "0")));
      }
    }

    const svgRect = this.svg.getBoundingClientRect();
    const { width, height } = this.viewport();
    const left = svgRect.left;
    const top = svgRect.top;
    const right = left + width;
    const bottom = top + height;
    const dock = this.pinned ? this.evidence.getBoundingClientRect() : undefined;
    const rests = new Map<SVGElement, DOMRect>();
    for (const { entry, readName, readSub } of activePieces) {
      if (readName && entry.name) {
        rests.set(entry.name, entry.name.getBoundingClientRect());
      }
      if (readSub && entry.sub) {
        rests.set(entry.sub, entry.sub.getBoundingClientRect());
      }
    }
    for (const kind of OTHER_LABEL_KINDS) {
      for (const node of activeOthers[kind]) {
        rests.set(node, node.getBoundingClientRect());
      }
    }

    interface OutlineEntry {
      name: string;
      poly: Point2[];
      box: ScreenBox;
      stamp: number;
    }
    const outlineOf = new Map<string, OutlineEntry>();
    const outlineGrid = createSpatialBoxGrid<OutlineEntry>(128);
    const activePieceSet = viewportCull ? new Set(activePieces.map((item) => item.entry.piece)) : null;
    const outlineCullPad = 400;
    const offsetX = sx + left;
    const offsetY = sy + top;
    for (const [pieceName, sil] of this.pieceSilhouettes) {
      const box: ScreenBox = {
        left: sil.bounds.left * k + offsetX,
        top: sil.bounds.top * k + offsetY,
        right: sil.bounds.right * k + offsetX,
        bottom: sil.bounds.bottom * k + offsetY
      };
      if (
        viewportCull
        && !activePieceSet?.has(pieceName)
        && (box.right < left - outlineCullPad || box.left > right + outlineCullPad || box.bottom < top - outlineCullPad || box.top > bottom + outlineCullPad)
      ) {
        continue;
      }
      const poly = sil.poly.map((p): Point2 => [p[0] * k + offsetX, p[1] * k + offsetY]);
      const entry: OutlineEntry = { name: pieceName, poly, box, stamp: 0 };
      outlineOf.set(pieceName, entry);
      insertSpatialBox(outlineGrid, entry);
    }

    // Interior sample points of visible call wires and built-in stand lines in client coordinates, transformed from
    // cached picture-plane samples and indexed in a 64 px spatial-hash grid for O(1) candidate lookups.
    const wirePoints: IndexedPoint[] = [];
    const wireCullPad = LABEL_VIEWPORT_MARGIN + 40;
    for (const sample of this.roadSamples) {
      if (this.quiet.has(sample.roadId)) {
        continue;
      }
      const x = sample.px * k + offsetX;
      const y = sample.py * k + offsetY;
      if (viewportCull && (x < left - wireCullPad || x > right + wireCullPad || y < top - wireCullPad || y > bottom + wireCullPad)) {
        continue;
      }
      wirePoints.push({ x, y, key: sample.roadId });
    }
    if (this.under) {
      for (const sample of this.spokeSamples) {
        const x = sample.px * k + offsetX;
        const y = sample.py * k + offsetY;
        if (viewportCull && (x < left - wireCullPad || x > right + wireCullPad || y < top - wireCullPad || y > bottom + wireCullPad)) {
          continue;
        }
        wirePoints.push({ x, y, key: "" });
      }
    }
    const wireGrid = createSpatialPointGrid(wirePoints, 64);
    const wireHits = (box: ScreenBox, ignoreRoadId?: string): number =>
      countPointsInBox(wireGrid, { left: box.left - 3, right: box.right + 3, top: box.top - 3, bottom: box.bottom + 3 }, ignoreRoadId);

    // How far below its outline a piece's strands hang on the screen, which a label below the piece keeps clear of.
    const strands = LONGEST_STRAND * Math.cos(this.camera.phi) * k;
    // Visible HUD chrome (title crumbs, top toolbar, help button, cached pin-tray toggle / add-folder lot), grouped
    // unmatched badges, and active dense-wall port capsules are hard obstacles so labels never collide onto controls.
    const chromePad = 6;
    const doorsHiddenByLod = isL0 || (isL1 && denseDoors);
    const chromeNodes: Element[] = [this.crumbs, this.tools, this.helpButton, ...this.externalChromeNodes];
    for (const badge of this.unmatchedBadges) {
      if (!doorsHiddenByLod || badge.group?.classList.contains("is-focused")) {
        chromeNodes.push(badge.node);
      }
    }
    const chromeBoxes: ScreenBox[] = chromeNodes
      .map((node) => node.getBoundingClientRect())
      .filter((rect) => rect.width > 0 && rect.height > 0)
      .map((rect) => ({ left: rect.left - chromePad, top: rect.top - chromePad, right: rect.right + chromePad, bottom: rect.bottom + chromePad }));
    if (this.ghostArms.length > 0 && (!doorsHiddenByLod || focus !== null)) {
      const stubRadius = DOOR_PORT_RADIUS + 4;
      for (const arm of this.ghostArms) {
        const focused = arm.group?.classList.contains("is-focused") ?? false;
        if (doorsHiddenByLod && !focused) continue;
        if (arm.group?.classList.contains("dim-soft")) continue;
        const ox = arm.bx * k + offsetX;
        const oy = arm.by * k + offsetY;
        const ex = ox + arm.ux * arm.armEnd;
        const ey = oy + arm.uy * arm.armEnd;
        const minX = Math.min(ox, ex) - stubRadius;
        const maxX = Math.max(ox, ex) + stubRadius;
        const minY = Math.min(oy, ey) - stubRadius;
        const maxY = Math.max(oy, ey) + stubRadius;
        if (maxX < left || minX > right || maxY < top || minY > bottom) continue;
        chromeBoxes.push({ left: minX, top: minY, right: maxX, bottom: maxY });
      }
    }
    if (denseDoors && this.wallCapsules.length > 0) {
      const capPad = 4;
      const macroLod = isL0 || isL1;
      for (const wc of this.wallCapsules) {
        if (!wc.collapsed || wc.capsule.classList.contains("dim-soft")) {
          continue;
        }
        if (macroLod && !wc.capsule.classList.contains("is-focused")) {
          continue;
        }
        const cx = wc.x * k + offsetX;
        const cy = wc.y * k + offsetY;
        const hw = wc.width * 0.5 + capPad;
        const hh = wc.height * 0.5 + capPad;
        if (cx + hw < left || cx - hw > right || cy + hh < top || cy - hh > bottom) {
          continue;
        }
        chromeBoxes.push({ left: cx - hw, top: cy - hh, right: cx + hw, bottom: cy + hh });
      }
    }
    if (!doorsHiddenByLod || focus !== null) {
      const activePortRadius = this.activeDoorPortRadius();
      for (const entry of this.fixedNodes) {
        if (entry.kind !== "port") continue;
        const group = entry.group;
        if (group?.classList.contains("dim-soft")) continue;
        if (denseDoors && group?.classList.contains("w-port-collapsed")) continue;
        if (doorsHiddenByLod && !group?.classList.contains("is-focused")) continue;
        const px = entry.x * k + offsetX;
        const py = entry.y * k + offsetY;
        const meta = entry.doorKey ? this.doorMetaByKey.get(entry.doorKey) : undefined;
        const hr = resolvedDoorPortHalfPx(this.lodBand, denseDoors, activePortRadius, k, meta) + DOOR_PORT_LABEL_PAD;
        if (px + hr < left || px - hr > right || py + hr < top || py - hr > bottom) continue;
        chromeBoxes.push({ left: px - hr, top: py - hr, right: px + hr, bottom: py + hr });
      }
    }
    if (this.pinBadgeNodes.length > 0) {
      for (const badge of this.pinBadgeNodes) {
        if (!badge.width || !badge.height || badge.node.classList.contains("dim-soft")) continue;
        const cx = badge.x * k + offsetX;
        const cy = badge.y * k + offsetY;
        const hw = badge.width * 0.5 + DOOR_PORT_LABEL_PAD;
        const hh = badge.height * 0.5 + DOOR_PORT_LABEL_PAD;
        if (cx + hw < left || cx - hw > right || cy + hh < top || cy - hh > bottom) continue;
        chromeBoxes.push({ left: cx - hw, top: cy - hh, right: cx + hw, bottom: cy + hh });
      }
    }
    const chromeGrid = createSpatialBoxGrid<{ box: ScreenBox; stamp: number }>(64);
    for (const chrome of chromeBoxes) {
      insertSpatialBox(chromeGrid, { box: chrome, stamp: 0 });
    }

    interface PlacedEntry {
      box: ScreenBox;
      isSub: boolean;
      stamp: number;
    }
    const placedGrid = createSpatialBoxGrid<PlacedEntry>(128);
    const placedNameZoneGrid: SpatialBoxGrid<PlacedEntry> = createSpatialBoxGrid<PlacedEntry>(128);
    const placedForTokens: ScreenBox[] = [];
    const placedSubBoxes = new Set<ScreenBox>();
    const placedZoneBoxes: ScreenBox[] = [];
    let ignoreSubs = false;
    let queryStamp = 0;

    const recordPlaced = (box: ScreenBox, isSub: boolean, isNameOrZone: boolean, isZone = false): void => {
      insertSpatialBox(placedGrid, { box, isSub, stamp: 0 });
      if (isNameOrZone) {
        insertSpatialBox(placedNameZoneGrid, { box, isSub: false, stamp: 0 });
      }
      if (isZone) {
        placedZoneBoxes.push(box);
      }
      if (this.under) {
        placedForTokens.push(box);
        if (isSub) {
          placedSubBoxes.add(box);
        }
      }
    };

    const nameZonePadX = isL1 && denseCull ? 18 : 8;
    const nameZonePadY = isL1 && denseCull ? 12 : 4;
    const hasZoneOverlap = (box: ScreenBox): boolean => {
      for (const zone of placedZoneBoxes) {
        if (boxOverlapArea(box, { left: zone.left - nameZonePadX, right: zone.right + nameZonePadX, top: zone.top - nameZonePadY, bottom: zone.bottom + nameZonePadY }) > 0) {
          return true;
        }
      }
      return false;
    };
    const hasNameZoneOverlap = (box: ScreenBox): boolean => {
      if (placedNameZoneGrid.cells.size === 0) {
        return false;
      }
      let hit = false;
      queryStamp += 1;
      forEachSpatialBox(
        placedNameZoneGrid,
        { left: box.left - nameZonePadX, right: box.right + nameZonePadX, top: box.top - nameZonePadY, bottom: box.bottom + nameZonePadY },
        queryStamp,
        () => { hit = true; }
      );
      return hit;
    };

    const clipInset = 6;
    const clipsViewport = (box: ScreenBox): boolean =>
      box.left < left + clipInset || box.right > right - clipInset || box.top < top + clipInset || box.bottom > bottom - clipInset;

    const hitsChrome = (box: ScreenBox): boolean => {
      if (chromeGrid.cells.size === 0) {
        return false;
      }
      let hit = false;
      queryStamp += 1;
      forEachSpatialBox(chromeGrid, box, queryStamp, (entry) => {
        if (boxOverlapArea(box, entry.box) > 0) {
          hit = true;
        }
      });
      return hit;
    };

    const covered = (box: ScreenBox, ownPiece?: string): number => {
      const edgePad = shouldCullNames ? clipInset : 3;
      let total = (Math.max(left + edgePad - box.left, 0) + Math.max(box.right - right + edgePad, 0)) * (box.bottom - box.top);
      if (shouldCullNames) {
        total += (Math.max(top + edgePad - box.top, 0) + Math.max(box.bottom - bottom + edgePad, 0)) * (box.right - box.left);
      }
      queryStamp += 1;
      const paddedQuery: ScreenBox = { left: box.left - 3, right: box.right + 3, top: box.top - 1, bottom: box.bottom + 1 };
      forEachSpatialBox(placedGrid, paddedQuery, queryStamp, (entry) => {
        if (ignoreSubs && entry.isSub) {
          return;
        }
        total += boxOverlapArea(box, { left: entry.box.left - 3, right: entry.box.right + 3, top: entry.box.top - 1, bottom: entry.box.bottom + 1 });
      });
      queryStamp += 1;
      forEachSpatialBox(chromeGrid, box, queryStamp, (entry) => {
        total += boxOverlapArea(box, entry.box) * 8;
      });
      const foreignPad = ownPiece ? 4 : 0;
      const outlineQuery: ScreenBox = foreignPad > 0
        ? { left: box.left - foreignPad, right: box.right + foreignPad, top: box.top - foreignPad, bottom: box.bottom + foreignPad }
        : box;
      queryStamp += 1;
      forEachSpatialBox(outlineGrid, outlineQuery, queryStamp, (entry) => {
        total += coveredArea(foreignPad > 0 && entry.name !== ownPiece ? outlineQuery : box, entry.poly);
      });
      return total;
    };

    const moved = (box: ScreenBox, dx: number, dy: number): ScreenBox => ({ left: box.left + dx, right: box.right + dx, top: box.top + dy, bottom: box.bottom + dy });
    // A region's name labels an area, not a point, so it may travel further along the region's side than the others.
    // Door labels include fine vertical steps so dense multi-door walls (e.g. live-docs) stack with 0 px² overlap.
    const steps: Record<string, number[]> = { "w-zone": [0, -18, 18, -36, 36, -54, 54, -72, 72], "w-tag": [0, -14, 14, -26, 26, -38, 38], "w-doorlabel": [0, -4, 4, -8, 8, -14, 14, -20, 20, -28, 28, -42, 42, -56, 56, -70, 70, -84, 84] };
    const leaders: Array<{ x1: number; y1: number; x2: number; y2: number; cls: string }> = [];
    const doorBoxes: ScreenBox[] = [];
    const subsShown = new Map<SVGElement, ScreenBox>();
    const direct = focus?.kind === "door" || focus?.kind === "road";
    // A single wire or port leaves the others faded. Only its own ends compete for their names in that view.
    const ports = activeOthers["w-doorlabel"].length > 0
      ? this.doors.filter((door) => {
        if (focus?.kind === "door") return door.key === focus.id;
        if (focus?.kind === "road") return door.roads.includes(focus.id);
        return focus?.kind === "piece";
      }).map(({ key, piece, anchor }) => {
        const [x, y] = toScreen(this.screen, project(this.camera, this.pivot, ...anchor.p));
        return { key, piece, x: x + left, y: y + top };
      })
      : [];

    const settleOtherKind = (kind: OtherLabelKind, nodes: readonly SVGElement[]): void => {
      if (nodes.length === 0) {
        return;
      }
      // When someone asks about a ring or a wire, give its names priority over file counts and kinds.
      if (kind === "w-doorlabel" && direct) {
        ignoreSubs = true;
      }
      const tokenObstacles = kind === "w-tokenlabel"
        ? (ignoreSubs ? placedForTokens.filter((b) => !placedSubBoxes.has(b)) : placedForTokens)
        : placedForTokens;
      for (const node of nodes) {
        const resting = rests.get(node);
        if (!resting || resting.width <= 0) {
          continue;
        }
        const rest = Number(node.dataset.dy ?? node.getAttribute("dy") ?? "0");
        const sides = sidesOf(node);
        const door = node.dataset.doorLabel ? ports.find((p) => p.key === node.dataset.doorLabel) : undefined;
        // Regions and crossing tags can move further than the other names.
        const caption = node.classList.contains("caption");
        const shifts = caption ? [0, -0.12, 0.12] : kind === "w-zone"
          ? [0, -0.25, 0.25, -0.5, 0.5, -0.75, 0.75, -1, 1, -1.25, 1.25]
          : kind === "w-tag"
            ? [0, -0.18, 0.18, -0.36, 0.36]
            : SHIFTS;
        // At most two rows sideways from a door. Half a long address can leave it beside the wrong piece.
        const reach = kind === "w-doorlabel" ? Math.min(resting.width, 4 * resting.height) : resting.width;
        const zonePad = kind === "w-zone" || kind === "w-tag" ? 6 : 0;
        const ownPiece = node.dataset.piece ?? "";
        const foreignPadY = resting.height * 5;
        let best = { dy: rest, dx: Number(node.dataset.dx ?? "0"), cover: Number.POSITIVE_INFINITY, padded: Number.POSITIVE_INFINITY, wires: Number.POSITIVE_INFINITY, side: sides[0], box: resting as ScreenBox, sideDx: 0 };
        search: for (const [index, side] of sides.entries()) {
          const sideDx = Number(side?.dx ?? "0");
          let box: DOMRect = resting;
          if (index > 0 && side) {
            // The other side of a door is measured where it stands, only when the first side found no clear place.
            node.setAttribute("text-anchor", side.anchor);
            node.setAttribute("dx", String(sideDx));
            node.setAttribute("dy", String(rest));
            box = node.getBoundingClientRect();
          }
          // A door sits on its piece's wall, so its label starts just beyond the piece's outline at the label's height.
          const own = side ? outlineOf.get(ownPiece)?.poly : undefined;
          const rises = kind === "w-tokenlabel" ? tokenLabelSteps(resting, tokenObstacles, top, top + height)
            : caption ? [12, 0, 28, -14] : steps[kind];
          for (const step of rises) {
            for (const shift of shifts) {
              const candidate = moved(box, shift * reach, step);
              const span = own ? spanWithin(own, candidate.top, candidate.bottom) : undefined;
              const outside = !span ? 0 : side?.anchor === "end" ? Math.min(0, span[0] - 4 - candidate.right) : Math.max(0, span[1] + 4 - candidate.left);
              // Long doors can clear their own piece above or below it, and still keep both ends on screen.
              const beyond = side ? clamp(outside, left + 4 - candidate.left, right - 4 - candidate.right) : outside;
              const positioned = moved(candidate, beyond, 0);
              if (side && dock && boxOverlapArea(positioned, dock)) continue;
              const cover = covered(positioned);
              const gap = door ? doorLabelGap(positioned, door, ports) : 0;
              if (!Number.isFinite(gap)) continue;
              let foreignOverlap = 0;
              if (kind === "w-doorlabel") {
                queryStamp += 1;
                forEachSpatialBox(
                  outlineGrid,
                  { left: positioned.left - 4, right: positioned.right + 4, top: positioned.top - foreignPadY, bottom: positioned.bottom + foreignPadY },
                  queryStamp,
                  (entry) => {
                    if (entry.name !== ownPiece) {
                      foreignOverlap += boxOverlapArea(positioned, { left: entry.box.left - 4, right: entry.box.right + 4, top: entry.box.top - foreignPadY, bottom: entry.box.bottom + foreignPadY });
                    }
                  }
                );
              }
              const padded = zonePad > 0
                ? covered({ left: positioned.left - zonePad, right: positioned.right + zonePad, top: positioned.top - zonePad, bottom: positioned.bottom + zonePad })
                : cover + Math.max(0, gap - 10) + foreignOverlap * 2;
              const wires = zonePad ? wireHits(positioned, caption ? node.dataset.tagRoad : undefined) : 0;
              if (cover < best.cover || (cover === best.cover && (padded < best.padded || (padded === best.padded && wires < best.wires)))) {
                best = { dy: rest + step, dx: sideDx + shift * reach + beyond, cover, padded, wires, side, box, sideDx };
              }
              if (cover === 0 && padded === 0 && wires === 0) {
                break search;
              }
            }
          }
        }
        const box = moved(best.box, best.dx - best.sideDx, best.dy - rest);
        if (kind === "w-zone" && denseCull) {
          const visW = Math.min(box.right, right) - Math.max(box.left, left);
          const visH = Math.min(box.bottom, bottom) - Math.max(box.top, top);
          const clipsEdge = box.left < left - 4 || box.right > right + 4 || box.top < top - 4 || box.bottom > bottom + 4;
          if (clipsEdge && (visW < 18 || visW < resting.width * 0.25 || visH < resting.height * 0.5)) {
            node.setAttribute("data-lod-culled", "true");
            node.style.visibility = "hidden";
            continue;
          }
        }
        if (caption && (best.cover || box.left < left || box.right > right || (dock && boxOverlapArea(box, dock)))) {
          node.style.visibility = "hidden";
          continue;
        }
        if (kind === "w-doorlabel") {
          // A secondary line can still give way. When nothing fits, leave the ring and its full name in the panel.
          const subs = !direct && best.cover ? [...subsShown.values()].reduce((sum, sub) => sum + boxOverlapArea(box, sub), 0) : 0;
          if (best.cover > subs || resting.width > right - left - 8) {
            node.style.visibility = "hidden";
            continue;
          }
          doorBoxes.push(box);
        }
        if (best.side) {
          node.setAttribute("text-anchor", best.side.anchor);
        }
        node.setAttribute("dx", String(best.dx));
        node.setAttribute("dy", String(best.dy));
        recordPlaced(box, false, kind === "w-zone", kind === "w-zone");
        if (kind === "w-tag" && node.style.visibility !== "hidden" && k > 0) {
          const anchor = anchorByNode.get(node);
          if (anchor) {
            const ax = anchor[0] * k + offsetX;
            const ay = anchor[1] * k + offsetY;
            const near = closestBoxToPoint(box, ax, ay);
            if (near.dist > (caption ? 14 : 8)) {
              const cls = node.classList.contains("dim")
                ? "w-label-leader dim"
                : node.classList.contains("dim-trail")
                  ? "w-label-leader dim-trail"
                  : "w-label-leader";
              leaders.push({ x1: (near.x - offsetX) / k, y1: (near.y - offsetY) / k, x2: anchor[0], y2: anchor[1], cls });
            }
          }
        }
      }
    };

    if (zonesFirst) {
      settleOtherKind("w-zone", activeOthers["w-zone"]);
    }

    const viewportBox: ScreenBox = { left, top, right, bottom };
    const l1RegionCounts = isL1 && denseCull ? new Map<string, number>() : null;
    for (const { entry, readName, readSub, tier } of activePieces) {
      const { group, name, sub, nestedGlyph, nestedGlyphOffset } = entry;
      const rawNameBox = readName && name ? rests.get(name) : undefined;
      if (!name || !rawNameBox) {
        continue;
      }
      const showNestedGlyph = nestedGlyphOffset !== null && !isL0;
      const subRect = readSub && sub ? rests.get(sub) : undefined;
      const subBox = subRect && subRect.width > 0 ? subRect : undefined;
      // When a subtitle is hidden by CSS (e.g. mobile), pull the name baseline down to SUB_DY so it hugs the silhouette.
      const baseNameDy = subBox ? NAME_DY : SUB_DY;
      const dyAdjust = baseNameDy - (readSub ? NAME_DY : SUB_DY);
      const nameBox: ScreenBox = dyAdjust === 0
        ? rawNameBox
        : { left: rawNameBox.left, top: rawNameBox.top + dyAdjust, right: rawNameBox.right, bottom: rawNameBox.bottom + dyAdjust };
      const span = Math.max(rawNameBox.width, subBox?.width ?? 0);
      if (!span) continue;
      // Below its piece, the name's top stands a few pixels under the lowest of the outline and its strands.
      const id = group.dataset.piece!;
      const cullLabel = (): void => {
        name.setAttribute("data-lod-culled", "true");
        name.style.visibility = "hidden";
        this.culledNames.push(name);
        if (nestedGlyph) {
          nestedGlyph.setAttribute("data-lod-culled", "true");
          nestedGlyph.style.visibility = "hidden";
          this.culledNames.push(nestedGlyph);
        }
        this.lastSlots.delete(id);
        if (sub) {
          sub.style.display = "none";
        }
      };
      const topRegion = l1RegionCounts ? (this.pieceRegionNames.get(id)?.at(-1) ?? "") : "";
      if (l1RegionCounts && tier >= 2 && topRegion !== "" && (l1RegionCounts.get(topRegion) ?? 0) >= DENSE_L1_MAX_NAMES_PER_REGION) {
        cullLabel();
        continue;
      }
      const ownEntry = outlineOf.get(id);
      const hasOwn = ownEntry !== undefined && ownEntry.poly.length > 0;
      const barelyPeeking = tier >= 2 && hasOwn && isBarelyPeekingPiece(ownEntry.box, viewportBox);
      const below = hasOwn ? ownEntry.box.bottom + strands + 4 - nameBox.top : 0;
      const previous = this.lastSlots.get(id);
      // In portrait, try beside the piece first. Labels often have more room there than above or below.
      const cx = (nameBox.left + nameBox.right) / 2;
      const offset = (hasOwn ? Math.max(Math.abs(ownEntry.box.left - cx), Math.abs(ownEntry.box.right - cx)) : Number.NEGATIVE_INFINITY) + 6 + span / 2;
      const centre = hasOwn ? (ownEntry.box.bottom + ownEntry.box.top) / 2 : Number.NaN;
      const inward = cx < (left + right) / 2 ? 1 : -1;
      const rise = centre - (nameBox.top + (subBox?.bottom ?? nameBox.bottom)) / 2;
      const sides = hasOwn ? [inward, -inward].map((sign) => ({ rise, shift: sign * offset / span })) : [];
      const moves: LabelMove[] = right - left < 550 ? [...sides, ...LABEL_MOVES] : [...LABEL_MOVES, ...sides];
      if (previous) moves.unshift(previous);
      const drop = (move: LabelMove): number => move.rise + (move.below ? below : 0);
      const at = (box: ScreenBox, move: LabelMove): ScreenBox => moved(box, move.shift * span, drop(move));
      const candidates = moves.map((move) => {
        const rawNameAt = at(nameBox, move);
        const nameAt = showNestedGlyph
          ? { left: rawNameAt.left, top: rawNameAt.top, right: rawNameAt.right + NESTED_GLYPH_FOOTPRINT, bottom: rawNameAt.bottom }
          : rawNameAt;
        const subAt = subBox ? at(subBox, move) : undefined;
        const travel = previous ? Math.hypot((move.shift - previous.shift) * span, drop(move) - drop(previous)) : 0;
        const wires = wireHits(nameAt) + (subAt ? wireHits(subAt) : 0);
        const cost = travel * 0.35 + (wires > 0 ? 48 + wires * 18 : 0) + Math.abs(move.rise) * 0.25 + (move.below ? 6 : 0) + Math.abs(move.shift) * 1.5 + Math.max(0, Math.abs(move.shift) - 0.5) * 6;
        const cover = covered(nameAt, id);
        const overlapsZone = shouldCullNames ? hasZoneOverlap(nameAt) : false;
        const overlapsNameOrZone = shouldCullNames ? (overlapsZone || hasNameZoneOverlap(nameAt)) : false;
        const overlapsChrome = shouldCullNames && cover > 0 ? hitsChrome(nameAt) : false;
        const outOfView = shouldCullNames ? clipsViewport(nameAt) : false;
        let overlapsForeign = false;
        if (barelyPeeking) {
          queryStamp += 1;
          forEachSpatialBox(outlineGrid, nameAt, queryStamp, (outline) => {
            if (outline.name !== id && coveredArea(nameAt, outline.poly) > 0) {
              overlapsForeign = true;
            }
          });
        }
        return { move, nameAt, subAt, cover, overlapsZone, overlapsChrome, outOfView, overlapsObstacle: overlapsNameOrZone || overlapsChrome || outOfView, overlapsForeign, pair: !subAt || !covered(subAt, id), cost };
      });
      const clear = candidates.filter((c) => !c.cover && !c.overlapsObstacle && !c.overlapsForeign);
      // Preserve a subtitle until doing so would pull the name more than two rows away.
      const score = (candidate: typeof candidates[number]): number => candidate.cost + (candidate.pair ? 0 : 40);
      let best: typeof candidates[number];
      if (clear.length) {
        best = clear.reduce((a, b) => score(b) < score(a) ? b : a);
      } else if (shouldCullNames) {
        const nonColliding = candidates.filter((c) => !c.overlapsObstacle && !c.overlapsForeign);
        if (nonColliding.length) {
          best = nonColliding.reduce((a, b) => b.cover < a.cover ? b : a);
        } else if (tier >= 2) {
          cullLabel();
          continue;
        } else {
          const inViewZoneSafe = candidates.filter((c) => !c.overlapsZone && !c.outOfView);
          const chromeSafe = inViewZoneSafe.filter((c) => !c.overlapsChrome);
          const zoneSafe = chromeSafe.length ? chromeSafe : inViewZoneSafe.length ? inViewZoneSafe : candidates.filter((c) => !c.overlapsZone);
          const pool = zoneSafe.length ? zoneSafe : candidates;
          best = pool.reduce((a, b) => b.cover < a.cover ? b : a);
        }
      } else {
        const nonForeign = barelyPeeking ? candidates.filter((c) => !c.overlapsForeign) : candidates;
        if (barelyPeeking && nonForeign.length === 0) {
          cullLabel();
          continue;
        }
        best = nonForeign.reduce((a, b) => b.cover < a.cover ? b : a);
      }
      const { move, nameAt, subAt } = best;
      // Suppress dimmed peripheral piece names that cross a viewport edge or float detached from a mostly-offscreen piece (> 75% outside viewport).
      if (group.classList.contains("dim-soft")) {
        const clipsEdge = nameAt.left < left || nameAt.right > right || nameAt.top < top || nameAt.bottom > bottom;
        let detached = false;
        if (hasOwn && ownEntry) {
          const ob = ownEntry.box;
          const area = Math.max(0, ob.right - ob.left) * Math.max(0, ob.bottom - ob.top);
          if (area <= 0) {
            detached = true;
          } else {
            const visW = Math.max(0, Math.min(ob.right, right) - Math.max(ob.left, left));
            const visH = Math.max(0, Math.min(ob.bottom, bottom) - Math.max(ob.top, top));
            detached = (visW * visH) / area < 0.25;
          }
        }
        if (clipsEdge || detached) {
          cullLabel();
          continue;
        }
      }
      if (isCacheableLabelMove(move)) {
        this.lastSlots.set(id, move);
      } else {
        this.lastSlots.delete(id);
      }
      const dx = move.shift * span;
      const dy = baseNameDy + drop(move);
      name.setAttribute("dx", String(dx));
      name.setAttribute("dy", String(dy));
      if (showNestedGlyph && nestedGlyphOffset) {
        // Center the 14×10 vector glyph on the 15 px name's cap height (~10.8 px above alphabetic baseline).
        const gx = dx + rawNameBox.width / 2 + NESTED_GLYPH_GAP;
        const gy = dy - 10.8;
        nestedGlyphOffset.setAttribute("transform", `translate(${gx.toFixed(1)} ${gy.toFixed(1)})`);
      }
      recordPlaced(nameAt, false, true);
      if (l1RegionCounts && tier >= 2 && topRegion !== "") {
        l1RegionCounts.set(topRegion, (l1RegionCounts.get(topRegion) ?? 0) + 1);
      }
      let subVisible = false;
      if (readSub && sub) {
        subVisible = best.pair && !best.cover;
        sub.style.display = subVisible ? "" : "none";
        if (subVisible && subAt) {
          sub.setAttribute("dx", String(move.shift * span));
          sub.setAttribute("dy", String(SUB_DY + drop(move)));
          recordPlaced(subAt, true, shouldCullNames);
          subsShown.set(sub, subAt);
        }
      }
      if (hasOwn && ownEntry && k > 0 && !isL0) {
        const blockBox: ScreenBox = subVisible && subAt
          ? { left: Math.min(nameAt.left, subAt.left), top: Math.min(nameAt.top, subAt.top), right: Math.max(nameAt.right, subAt.right), bottom: Math.max(nameAt.bottom, subAt.bottom) }
          : nameAt;
        const gap = closestBoxToPolygon(blockBox, ownEntry.poly);
        if (gap.dist > 8) {
          const cls = group.classList.contains("dim-soft") ? "w-label-leader dim-soft" : "w-label-leader";
          leaders.push({ x1: (gap.a[0] - offsetX) / k, y1: (gap.a[1] - offsetY) / k, x2: (gap.b[0] - offsetX) / k, y2: (gap.b[1] - offsetY) / k, cls });
        }
      }
    }

    for (const kind of zonesFirst ? NON_ZONE_LABEL_KINDS : OTHER_LABEL_KINDS) {
      settleOtherKind(kind, activeOthers[kind]);
    }
    // A sub-line that a door's label still covers goes, as it does under a name: the pinned panel says the same words.
    for (const [node, box] of subsShown) {
      if (doorBoxes.some((other) => Math.min(box.right, other.right) - Math.max(box.left, other.left) > 1 && Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top) > 1)) {
        node.style.display = "none";
      }
    }
    const leaderLayer = this.layers.leaders;
    if (leaderLayer) {
      leaderLayer.innerHTML = "";
      for (const leader of leaders) {
        svgElement("line", { class: leader.cls, x1: leader.x1.toFixed(2), y1: leader.y1.toFixed(2), x2: leader.x2.toFixed(2), y2: leader.y2.toFixed(2) }, leaderLayer);
      }
    }
  }

  private fitParams(ignoreDock = false): Screen {
    const viewport = this.viewport();
    const { width, height } = viewport;
    const phone = width < 550 && width < height;
    const panel = !ignoreDock && this.pinned ? this.evidence.getBoundingClientRect() : undefined;
    const svgTop = this.svgTop();
    const svgLeft = this.svgLeft();
    const dock = panel?.height ? height - panel.top + svgTop : 0;
    const dockRight = panel?.width ? panel.right - svgLeft : 0;
    const room = this.panelRoom();
    const top = room.top;
    if ((!phone && !dock) || !this.model.pieces.length) {
      if (!this.model.pieces.length) {
        return fitScreen(this.camera, this.pivot, corners(this.bench), { width, height: Math.max(130, room.bottom - top) }, 28);
      }
      return this.fitOccupiedInBox(room.left, top, room.right, room.bottom, 48, 44, 24);
    }
    if (!phone && dock > 0) {
      const candidates: Array<[number, number, number, number]> = [
        [Math.max(room.left, dockRight + 16), top, room.right, room.bottom],
        [room.left, top, room.right, Math.min(room.bottom, height - dock - 16)]
      ].filter(([l, t, r, b]) => r - l >= 160 && b - t >= 130) as Array<[number, number, number, number]>;
      if (candidates.length > 0) {
        let best = this.fitOccupiedInBox(...candidates[0], 32, 40, 20);
        for (let i = 1; i < candidates.length; i += 1) {
          const next = this.fitOccupiedInBox(...candidates[i], 32, 40, 20);
          if (next.k > best.k) best = next;
        }
        return best;
      }
    }
    // Keep space for the panel between taps on a phone. Fitting or tilting while pinned must keep the subject above it.
    const bottomReserve = Math.max(dock, phone ? height * 0.33 + 14 : 0);
    const available = height - top - bottomReserve;
    const placed = this.model.pieces.map((piece) => this.place(piece.name));
    const bounds = placed.flatMap((piece) => corners(piece));
    const screen = fitScreen(this.camera, this.pivot, bounds, { width, height: Math.max(130, available) }, phone ? 18 : 40);
    screen.y += top;
    if (phone) {
      // Phone framing fits pieces rather than the outer bench slab, so keep the slab's top apex cleanly below the HUD strip.
      const benchTop = Math.min(...corners(this.bench).map(([x, y]) => toScreen(screen, project(this.camera, this.pivot, x, y, 0))[1]));
      const needed = top + 4 - benchTop;
      if (needed > 0) {
        const pieceBottom = Math.max(...bounds.map(([x, y]) => toScreen(screen, project(this.camera, this.pivot, x, y, 0))[1]));
        const roomBelow = height - bottomReserve - pieceBottom;
        if (needed <= roomBelow) {
          screen.y += needed;
        } else {
          const benchScreen = fitScreen(this.camera, this.pivot, corners(this.bench), { width, height: Math.max(130, available) }, 12);
          benchScreen.y += top;
          return !this.activeSlice ? benchScreen : ensureTopLabelClearance(this.camera, this.pivot, benchScreen, placed, top + 8, height - bottomReserve - 8, width);
        }
      }
      if (!this.activeSlice) {
        return screen;
      }
    }
    return ensureTopLabelClearance(this.camera, this.pivot, screen, placed, top + 8, height - bottomReserve - 8, width);
  }

  /** Stepping back ends with the whole board before one: it comes to the middle of the window as it comes to fit, and a little farther back than that is far enough. */
  private towardWhole(factor: number, x: number, y: number): Screen {
    const fit = this.fitParams(true), k = Math.max(this.screen.k * factor, Math.min(0.55 * fit.k, this.screen.k)), { width, height } = this.viewport();
    const share = 0.35 * clamp((1.5 * fit.k - k) / (0.5 * fit.k), 0, 1), held = zoomAt(this.screen, k / this.screen.k, x, y), whole = zoomAt(fit, k / fit.k, width / 2, height / 2);
    return { k, x: held.x + (whole.x - held.x) * share, y: held.y + (whole.y - held.y) * share };
  }

  /**
   * Coming back in by the way one went out: about the building itself, wherever the pointer is, so that it stands where
   * it stood by the time it is as large as it was. From there on one looks closer about the pointer, as inside.
   */
  private wayBackIn({ piece, at, size }: { piece: string; at: Point2; size: number }, factor: number, pointer: Point2): Screen {
    const { at: now, size: small } = this.seen(piece)!, held = zoomAt(this.screen, factor, now[0] - this.svgLeft(), now[1] - this.svgTop());
    const past = Math.max(1, small * factor / size), share = past > 1 ? 1 : Math.log(factor) / Math.log(size / small);
    const [x, y] = [0, 1].map((axis) => share * (pointer[axis] + (at[axis] - pointer[axis]) * past - now[axis]));
    return { k: held.k, x: held.x + x, y: held.y + y };
  }

  /** Fits occupied projected geometry (3D piece silhouettes and region extents) inside a screen box, ignoring bench margins. */
  private fitOccupiedInBox(left: number, top: number, right: number, bottom: number, padX: number, padTop: number, padBottom: number): Screen {
    const placed = this.model.pieces.map((piece) => this.place(piece.name));
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    const include = (px: number, py: number): void => {
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    };
    for (const piece of placed) {
      for (const [px, py] of silhouette(this.camera, this.pivot, piece)) include(px, py);
      const [lx, ly] = labelAnchor(this.camera, this.pivot, piece);
      include(lx, ly);
    }
    for (const region of this.regionRects().values()) {
      for (const [rx, ry] of corners(region)) {
        const [px, py] = project(this.camera, this.pivot, rx, ry, 0);
        include(px, py);
      }
    }
    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);
    const availW = Math.max(120, right - left - padX * 2);
    const availH = Math.max(100, bottom - top - padTop - padBottom);
    const k = clamp(Math.min(availW / spanX, availH / spanY), 0.08, 1.35);
    const base: Screen = {
      x: (left + right) / 2 - ((minX + maxX) / 2) * k,
      y: top + padTop + availH / 2 - ((minY + maxY) / 2) * k,
      k
    };
    return ensureTopLabelClearance(this.camera, this.pivot, base, placed, top + 8, bottom - 12, this.viewport().width);
  }

  /** Pans and zooms so that the whole board is in view. */
  fit(): void {
    this.lastSlots.clear();
    this.lastSlotK = Number.NaN;
    this.screen = this.fitParams();
    this.applyCamera();
  }

  /** The building one is inside of, while the board lies round its inside, and how the board was seen before that. */
  private inside: InsideView | null = null;
  private seenBefore: { camera: Camera; screen: Screen } | null = null;

  /**
   * The board lies round the inside of a building that another view shows, seen as that view sees it; with nothing, it is
   * the board again, seen as it last was, or `stay`ing as it lies. It takes no pointer then and says nothing of its own.
   */
  lieRound(view: InsideView | null, stay = false): void {
    const before = this.inside;
    if (!view && !before) return;
    // Said at every frame of a room at rest.
    if (view && before && view.piece === before.piece && view.open === before.open && view.size === before.size && view.at[0] === before.at[0] && view.at[1] === before.at[1]
      && view.camera.theta === before.camera.theta && view.camera.phi === before.camera.phi) return;
    if (!before) this.seenBefore = { camera: { ...this.camera }, screen: { ...this.screen } };
    this.inside = view;
    this.frameToken++;
    const container = this.root.closest<HTMLElement>(".view-container");
    for (const layer of [this.world, container]) layer?.classList.toggle("lies-round", Boolean(view));
    if (container) container.inert = Boolean(view);
    if (!view) {
      window.clearTimeout(this.turnEnds);
      this.world.classList.remove("turning");
      this.camGroup.style.opacity = "";
      if (!stay) ({ camera: this.camera, screen: this.screen } = this.seenBefore!);
      this.seenBefore = null;
      this.draw();
      return;
    }
    const { size, middle } = this.floorOf(view.piece), scale = view.size / size, k = this.screen.k, { theta, phi } = this.camera;
    this.camera = { theta: view.camera.theta, phi: clamp(view.camera.phi, MIN_ELEVATION, TOP_DOWN) };
    const [px, py] = project(this.camera, this.pivot, ...middle);
    this.screen = { k: scale, x: view.at[0] - this.svgLeft() - px * scale, y: view.at[1] - this.svgTop() - py * scale };
    if (before?.piece !== view.piece || this.turnedFrom || Math.abs(theta - this.camera.theta) > 1e-4 || Math.abs(phi - this.camera.phi) > 1e-4
      || this.unseen.size > 0 && (view.open < 1 || [...this.unseen.values()].some((box) => this.inWindow(box)))) {
      window.clearTimeout(this.turnEnds);
      if (before?.open !== 1 || view.open !== 1 || before.piece !== view.piece) { this.world.classList.remove("turning"); this.draw(); return; }
      if (performance.now() - this.drawnAs.at > REDRAW_MS) this.draw(); else this.turnPicture();
      this.turnEnds = window.setTimeout(() => { this.world.classList.remove("turning"); this.draw(); }, REDRAW_MS);
      return;
    }
    if (before.open !== view.open) this.openInside();
    if (k === scale) this.panCamera(); else this.applyCamera();
    if (view.open < 1) return;
    // As large as it lies round a room, soft shadows made each picture of a glide take three times as long.
    this.world.classList.add("turning");
    window.clearTimeout(this.turnEnds);
    this.turnEnds = window.setTimeout(() => this.world.classList.remove("turning"), REDRAW_MS);
  }

  /** How the board was drawn last, and when. */
  private drawnAs: { camera: Camera; screen: Screen; at: number } = { camera: this.camera, screen: this.screen, at: 0 };
  /** Where the drawing began before it was turned as it is, or nothing while it stands as it was drawn. */
  private turnedFrom: Point2 | null = null;
  private turnEnds = 0;

  /**
   * Round a room one turns, the board is drawn afresh a few times a second. In between the last drawing is turned as it
   * is, as the board's plane turns: true on the ground, and near enough for the moment on what stands on it.
   */
  private turnPicture(): void {
    this.turnedFrom ??= [this.svgLeft(), this.svgTop()];
    const on = ({ camera, screen }: { camera: Camera; screen: Screen }): [Point2, Point2, Point2] => {
      const { x, y } = this.pivot;
      return [toScreen(screen, project(camera, this.pivot, x, y)), toScreen(screen, project(camera, this.pivot, x + 100, y)), toScreen(screen, project(camera, this.pivot, x, y + 100))];
    };
    const [p, px, py] = on(this.drawnAs), [q, qx, qy] = on({ camera: this.camera, screen: this.screen }), [a, b, c, d] = [px[0] - p[0], px[1] - p[1], py[0] - p[0], py[1] - p[1]], whole = a * d - b * c;
    const across = (i: 0 | 1): [number, number] => [((qx[i] - q[i]) * d - (qy[i] - q[i]) * b) / whole, ((qy[i] - q[i]) * a - (qx[i] - q[i]) * c) / whole];
    const [xx, xy] = across(0), [yx, yy] = across(1);
    this.svg.style.transform = `matrix(${xx}, ${yx}, ${xy}, ${yy}, ${q[0] - xx * p[0] - xy * p[1]}, ${q[1] - yx * p[0] - yy * p[1]})`;
    // Shadows keep a hard edge meanwhile: softening them takes most of a drawing's time.
    this.world.classList.add("turning");
  }

  /** The longer side of a building's floor, in the board's own units, and its middle; without a name, of the whole board's ground. */
  private floorOf(piece: string): { size: number; middle: Point3 } {
    const { x, y, w, d } = this.bench, placed = piece ? this.place(piece) : null;
    return placed ? { size: WORLD_LOD_BASE_PIECE_PX, middle: [placed.cx, placed.cy, placed.z0] } : { size: Math.max(w, d), middle: [x + w / 2, y + d / 2, 0] };
  }

  /** The colour of the ground a building stands on: its region's, or the board's own. */
  groundUnder(piece: string): string {
    const colours = this.themeColours(), region = regionsOf(this.model, piece).sort((a, b) => b.depth - a.depth)[0];
    return region ? colours.tints[region.tint] : colours.board;
  }

  /** How the board is seen, or was before it lay round a building, and where a building's floor stands then, or without a name the whole ground. */
  seen(piece: string): FloorSeen | null {
    if (piece && !this.model.pieces.some((candidate) => candidate.name === piece)) return null;
    if (!this.inside) for (const end of [...this.moves]) end();
    this.flush();
    const { camera, screen } = this.seenBefore ?? { camera: this.camera, screen: this.screen }, { size, middle } = this.floorOf(piece);
    const [x, y] = toScreen(screen, project(camera, this.pivot, ...middle));
    return { camera: { ...camera }, size: size * screen.k, at: [x + this.svgLeft(), y + this.svgTop()] };
  }

  /** The building one is inside of stands open: what is drawn of it goes as far as its inside is shown in its place. */
  private openInside(): void {
    if (!this.inside) return;
    const { piece, open } = this.inside, shown = String(1 - open);
    this.camGroup.style.opacity = piece ? "" : shown;
    for (const node of this.camGroup.querySelectorAll<SVGElement>(`[data-piece="${CSS.escape(piece)}"]`)) {
      node.style.opacity = shown;
      // Its shadow is costly to blur, seen or not.
      node.style.visibility = open === 1 ? "hidden" : "";
    }
    this.world.style.setProperty("--shut", shown);
  }

  private zoomBy(factor: number, px: number, py: number): void {
    this.screen = zoomAt(this.screen, factor, px, py);
    this.applyCamera();
  }

  private setCamera(theta: number, phi: number, pivot?: OrbitPivot3D): void {
    this.turnTo(theta, phi, pivot);
    this.draw();
  }

  /** Turns the camera, keeping a 3D board point under the same screen point if one is given, and draws nothing. */
  private turnTo(theta: number, phi: number, pivot?: OrbitPivot3D): void {
    this.camera = { theta, phi: clamp(phi, MIN_ELEVATION, TOP_DOWN) };
    if (pivot) {
      this.screen = turnScreenAroundPivot(this.camera, this.pivot, this.screen, pivot);
    }
  }

  /**
   * Locks a 3D orbit anchor at pointer `(sx, sy)`: intersects the nearest visible roof or wall under the pointer
   * so that exact surface point stays nailed under the hand through release; on empty ground unprojects onto `z = 0`
   * clamped inside the board's padded bounds.
   */
  private orbitPivotForPointer(sx: number, sy: number): OrbitPivot3D {
    const [px, py] = fromScreen(this.screen, sx, sy);
    const placed = this.model.pieces.map((piece) => this.place(piece.name));
    const surfaceHit = hitPieceSurface3D(this.camera, this.pivot, placed, px, py);
    if (surfaceHit) {
      const projected = toScreen(this.screen, project(this.camera, this.pivot, surfaceHit.point[0], surfaceHit.point[1], surfaceHit.point[2]));
      return { s: projected, w: surfaceHit.point };
    }
    const ground = clampOrbitGroundPoint(unproject(this.camera, this.pivot, px, py), this.bench, 120);
    const w: Point3 = [ground[0], ground[1], 0];
    const projected = toScreen(this.screen, project(this.camera, this.pivot, w[0], w[1], 0));
    return { s: projected, w };
  }

  /**
   * Computes a 3D orbit anchor for toolbar/keyboard rotation: uses the active pinned piece's 3D center when pinned
   * and visible in the viewport, otherwise the board point at the center of the unobstructed viewport at `z = 55`.
   */
  private orbitPivotForView(): OrbitPivot3D {
    const { width, height } = this.viewport();
    const top = this.panelRoom().top;
    const panel = this.pinned ? this.evidence.getBoundingClientRect() : undefined;
    const dock = panel?.height ? height - panel.top + this.svgTop() : 0;
    const pinnedPieceName = this.pinned?.kind === "piece"
      ? this.pinned.id
      : this.pinned?.kind === "door"
        ? this.doors.find((candidate) => candidate.key === this.pinned?.id)?.piece
        : undefined;
    if (pinnedPieceName && this.model.pieces.some((piece) => piece.name === pinnedPieceName)) {
      const placed = this.place(pinnedPieceName);
      const w: Point3 = [placed.cx, placed.cy, placed.z0 + placed.h / 2];
      const s = toScreen(this.screen, project(this.camera, this.pivot, w[0], w[1], w[2]));
      if (s[0] >= 0 && s[0] <= width && s[1] >= top && s[1] <= height - dock) {
        return { s, w };
      }
    }
    const cx = width / 2;
    const cy = top + Math.max(80, height - top - dock) / 2;
    const [px, py] = fromScreen(this.screen, cx, cy);
    const [rawX, rawY, z] = unprojectAtHeight(this.camera, this.pivot, px, py, 55);
    const [clampedX, clampedY] = clampOrbitGroundPoint([rawX, rawY], this.bench, 120);
    const w: Point3 = [clampedX, clampedY, z];
    const s = toScreen(this.screen, project(this.camera, this.pivot, w[0], w[1], w[2]));
    return { s, w };
  }

  /**
   * Eases a change over `ms`, or makes it at once: for a test's handle, and for a person whose system asks for reduced
   * motion, read at each change so that a choice made while the page is open counts.
   */
  private tween(ms: number, step: (t: number) => void): Promise<void> {
    if (this.instant || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      step(1);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const start = performance.now();
      let asked = 0;
      const end = (): void => {
        cancelAnimationFrame(asked);
        this.moves.delete(end);
        step(1);
        resolve();
      };
      const frame = (now: number): void => {
        const t = Math.min(1, (now - start) / ms);
        if (t === 1) {
          end();
          return;
        }
        step(t);
        asked = requestAnimationFrame(frame);
      };
      this.moves.add(end);
      asked = requestAnimationFrame(frame);
    });
  }
  /** The motions of the camera under way, each to be brought to its end at once by whoever has to know where it leads. */
  private readonly moves = new Set<() => void>();

  /**
   * Eases the camera to an azimuth and elevation about the centre of the view; or, given where the picture should end,
   * eases the pan and zoom there with it: the board refitted, or a framing kept from before.
   */
  async orbitTo(theta: number, phi: number, ms = 520, finish?: "fit" | Screen): Promise<void> {
    const from = { ...this.camera };
    const to = { theta, phi: clamp(phi, MIN_ELEVATION, TOP_DOWN) };
    const pivot = this.orbitPivotForView();
    let end: Screen | null = null;
    if (finish === "fit") {
      const kept = this.camera;
      this.camera = to;
      end = this.fitParams();
      this.camera = kept;
    } else if (finish) {
      end = { ...finish };
    }
    const screen0 = { ...this.screen };
    // The pan and zoom move first, so that each frame is drawn once.
    await this.tween(ms, (t) => {
      const frame = orbitFrame(this.pivot, from, to, screen0, end, smooth(t));
      if (frame.screen) this.screen = frame.screen;
      this.setCamera(frame.camera.theta, frame.camera.phi, end ? undefined : pivot);
    });
    if (end) {
      this.screen = end;
    }
    this.setCamera(to.theta, to.phi, end ? undefined : pivot);
    this.syncButtons();
  }

  /** Turns the camera by an angle, easing. */
  rotateBy(radians: number): Promise<void> {
    return this.orbitTo(this.camera.theta + radians, this.camera.phi);
  }

  /**
   * Straight down, squared to the screen at the nearest squared azimuth, with the whole board in view, which from
   * straight above at another azimuth squares the board where it stands; or, once there, back up: to the view it looked
   * down from if the camera has not turned since, else on an eighth turn to the resting elevation.
   */
  topDown(): Promise<void> {
    if (looksDown(this.camera)) {
      const previous = this.lookedDown;
      const to = lookUp(this.camera, previous ?? undefined);
      this.lookedDown = null;
      const returning = previous && previous.pin === this.pinned && to.theta === previous.from.theta && to.phi === previous.from.phi;
      return this.orbitTo(to.theta, to.phi, 520, returning ? previous.screen : "fit");
    }
    const above = lookDown(this.camera);
    this.lookedDown = { from: { ...this.camera }, above, screen: { ...this.screen }, pin: this.pinned };
    return this.orbitTo(above.theta, above.phi, 520, "fit");
  }

  // ==========================================================================
  // Hover, pin, evidence
  // ==========================================================================

  private applyHover(): void {
    if (!this.inside) this.sayPoint(this.touched ?? this.hover);
    // Round a building one is inside of, the board is as it is when nothing is asked of it.
    const plan = this.inside ? computeWorldDimming(this.model, this.doors, this.tokens, this.pieceRegionNames, null, null, [])
      : computeWorldDimming(this.model, this.doors, this.tokens, this.pieceRegionNames, this.hover, this.activePin, this.pins);
    const visual = plan.visual;
    const hasFocus = plan.hasFocus;
    const roads = this.roadGroups;
    const pieces = this.pinBadgeNodes.length > 0
      ? [...this.pieceNodes, ...this.pinBadgeNodes.map((entry) => entry.node)]
      : this.pieceNodes;
    const tokens = this.tokenNodes;
    const tags = this.tagNodes;
    const doorLabels = this.doorLabelNodes;
    const zones = this.zoneNodes;
    const clearClasses = (list: readonly SVGElement[]): void => {
      for (const node of list) {
        node.classList.remove("dim", "dim-soft", "dim-trail", "dim-trail-piece", "is-focused");
      }
    };
    clearClasses(roads);
    clearClasses(pieces);
    clearClasses(tokens);
    clearClasses(tags);
    for (const node of zones) {
      node.classList.remove("dim-soft", "is-focused");
    }
    for (const node of doorLabels) {
      node.style.display = "none";
    }
    if (hasFocus) {
      if (plan.dimsRoads) {
        for (const node of roads) {
          const roadId = node.dataset.road;
          const crossingId = node.dataset.crossing;
          const bright = (roadId ? plan.brightRoads.has(roadId) : false)
            || (crossingId ? plan.brightCrossings.has(crossingId) : false);
          if (!bright) {
            node.classList.add("dim");
          }
        }
      }
      if (plan.dimsTags) {
        for (const node of tags) {
          const tagRoad = node.dataset.tagRoad;
          const tagCrossing = node.dataset.tagCrossing;
          const bright = (tagRoad ? plan.brightRoads.has(tagRoad) : false)
            || (tagCrossing ? plan.brightCrossings.has(tagCrossing) : false);
          if (!bright) {
            node.classList.add("dim");
          }
        }
      }
      if (plan.dimsPieces) {
        for (const node of pieces) {
          const pieceName = node.dataset.piece ?? "";
          const doorKey = node.dataset.door;
          const doorAllowed = !doorKey || plan.wholeDoorPieces.has(pieceName) || plan.brightDoorKeys.has(doorKey);
          if (!plan.brightPieces.has(pieceName) || !doorAllowed) {
            node.classList.add("dim-soft");
          }
        }
      } else if (visual?.kind === "road") {
        for (const node of pieces) {
          if (node.dataset.door && !plan.brightDoorKeys.has(node.dataset.door)) {
            node.classList.add("dim-soft");
          }
        }
      }
      if (plan.dimsTokens) {
        for (const node of tokens) {
          if (!plan.brightTokens.has(node.dataset.token ?? "")) {
            node.classList.add("dim");
          }
        }
      }
      if (visual?.kind === "road") {
        for (const node of doorLabels) {
          if (plan.brightDoorKeys.has(node.dataset.doorLabel ?? "") && !node.classList.contains("captioned")) {
            node.style.display = "inline";
          }
        }
      } else if (visual?.kind === "piece") {
        for (const node of doorLabels) {
          const usesTarget = node.dataset.usesTarget;
          if (usesTarget && this.pieceLabels.has(usesTarget)) {
            continue;
          }
          if (node.dataset.piece === visual.id && !node.classList.contains("captioned")) {
            node.style.display = "inline";
          }
        }
      } else if (visual?.kind === "door") {
        for (const node of doorLabels) {
          // Grouped unmatched capsules already render their counted pill directly, so omit the redundant text label.
          if (node.dataset.doorLabel === visual.id && !node.classList.contains("grouped-unmatched")) node.style.display = "inline";
        }
      }
    }

    // Earlier hops in a multi-pin trail stay gently visible beneath the active hop rather than snapping off (skipped during hover or panel-closed cumulative state).
    if (plan.includeTrail && this.activePin) {
      const doorRoads = new Map<string, readonly string[]>(this.doors.map((door) => [door.key, door.roads]));
      const trailRoads = new Set<string>();
      const trailPieces = new Set<string>();
      for (const prior of this.pins) {
        if (focusEquals(prior, this.activePin)) continue;
        for (const id of focusConnectionIds(this.model, prior, doorRoads)) {
          trailRoads.add(id);
        }
        if (prior.kind === "piece") {
          trailPieces.add(prior.id);
        } else if (prior.kind === "door") {
          const door = this.doors.find((candidate) => candidate.key === prior.id);
          if (door) trailPieces.add(door.piece);
        } else if (prior.kind === "road") {
          const road = this.model.roads.find((candidate) => candidate.id === prior.id);
          if (road) {
            trailPieces.add(road.from);
            trailPieces.add(road.to);
          }
        } else if (prior.kind === "region") {
          const region = this.model.regions.find((candidate) => candidate.name === prior.id);
          for (const piece of region?.pieces ?? []) trailPieces.add(piece);
        }
      }
      for (const node of roads) {
        const id = node.dataset.road ?? node.dataset.crossing ?? "";
        if (node.classList.contains("dim") && trailRoads.has(id)) {
          node.classList.remove("dim");
          node.classList.add("dim-trail");
        }
      }
      for (const node of tags) {
        const id = node.dataset.tagRoad ?? node.dataset.tagCrossing ?? "";
        if (node.classList.contains("dim") && trailRoads.has(id)) {
          node.classList.remove("dim");
          node.classList.add("dim-trail");
        }
      }
      for (const node of pieces) {
        const piece = node.dataset.piece ?? "";
        if (node.classList.contains("dim-soft") && trailPieces.has(piece)) {
          node.classList.remove("dim-soft");
          node.classList.add("dim-trail-piece");
        }
      }
    }

    // Mark actively hovered, pinned, or cumulatively held pieces, labels, doors, and roads so macro/neighborhood LOD keeps them legible and lively.
    if (hasFocus) {
      const activeRegions = new Set<string>(plan.activeRegions);
      if (plan.includeTrail && this.activePin) {
        for (const prior of this.pins) {
          if (prior.kind === "region") {
            activeRegions.add(prior.id);
          }
        }
      }
      for (const node of roads) {
        if (!node.classList.contains("dim") && !node.classList.contains("dim-trail")) {
          node.classList.add("is-focused");
        }
      }
      for (const node of pieces) {
        const isDimmed = node.classList.contains("dim-soft");
        if (!isDimmed && !node.classList.contains("dim-trail-piece")) {
          node.classList.add("is-focused");
        }
        if (!isDimmed && node.classList.contains("w-piece")) {
          for (const reg of this.pieceRegionNames.get(node.dataset.piece ?? "") ?? []) {
            activeRegions.add(reg);
          }
        }
      }
      for (const zone of zones) {
        if (activeRegions.has(zone.dataset.region ?? "")) {
          zone.classList.add("is-focused");
        } else {
          zone.classList.add("dim-soft");
        }
      }
    }

    const activeBundleId = !hasFocus ? (this.pinnedBundleId ?? this.hoveredBundleId) : null;
    this.layers.bundles.classList.toggle("has-focus", Boolean(hasFocus || (activeBundleId && this.bundlesActive)));
    if (activeBundleId && this.bundlesActive) {
      const selected = this.bundleGroups.find((bg) => bg.bundle.id === activeBundleId);
      if (selected) {
        const pieceSet = new Set([...selected.bundle.fromPieces, ...selected.bundle.toPieces]);
        for (const node of roads) {
          const id = node.dataset.road;
          if (id && selected.roadIdSet.has(id)) {
            node.classList.remove("dim", "dim-trail");
            node.classList.add("is-focused");
          } else {
            node.classList.add("dim");
          }
        }
        for (const node of pieces) {
          if (pieceSet.has(node.dataset.piece ?? "")) {
            node.classList.add("is-focused");
          } else {
            node.classList.add("dim-soft");
          }
        }
        for (const zone of zones) {
          const reg = zone.dataset.region ?? "";
          if (reg === selected.bundle.fromZone || reg === selected.bundle.toZone) {
            zone.classList.add("is-focused");
          } else {
            zone.classList.add("dim-soft");
          }
        }
        for (const bg of this.bundleGroups) {
          bg.node.classList.remove("dim", "w-bundle-expanded", "w-bundle-selected");
          bg.node.classList.add(bg === selected ? "w-bundle-selected" : "dim");
        }
      }
    } else if (this.bundleGroups.length > 0) {
      if (hasFocus) {
        const brightRoads = new Set<string>();
        for (const node of roads) {
          if (node.dataset.road && !node.classList.contains("dim")) {
            brightRoads.add(node.dataset.road);
          }
        }
        for (const bg of this.bundleGroups) {
          bg.node.classList.remove("dim", "w-bundle-expanded", "w-bundle-selected");
          const hasFocusedRoad = bg.bundle.roadIds.some((id) => brightRoads.has(id));
          bg.node.classList.add(hasFocusedRoad ? "w-bundle-expanded" : "dim");
        }
      } else {
        for (const bg of this.bundleGroups) {
          bg.node.classList.remove("dim", "w-bundle-expanded", "w-bundle-selected");
        }
      }
    }

    for (const node of roads) {
      const id = node.dataset.road;
      if (!id) {
        continue;
      }
      const front = this.roadFrontByRoadId.get(id);
      if (!front) {
        continue;
      }
      front.classList.toggle("dim", node.classList.contains("dim"));
      front.classList.toggle("dim-trail", node.classList.contains("dim-trail"));
      front.classList.toggle("is-focused", node.classList.contains("is-focused"));
    }

    // A pin fixes the dock before placing door names (and stays undisturbed while hovering another item). A peek fits around the names after they settle.
    this.quietRoads(visual);
    if (this.inside) { this.settleLabels(); return; }
    if (this.activePin) this.showEvidence(this.activePin);
    else if (this.pinnedBundleId && this.bundlesActive) this.showBundleEvidenceById(this.pinnedBundleId, true);
    this.settleLabels();
    if (!this.activePin && !this.pinnedBundleId && !this.drag?.moved) {
      if (visual) this.showEvidence(visual);
      else if (this.hoveredBundleId && this.bundlesActive) this.showBundleEvidenceById(this.hoveredBundleId, false);
      else this.showEvidence(null);
    }
  }

  /**
   * Quiet board when Show Connections is Off: every resting wire, dotted stand line and crossing goes undrawn while
   * things stay where they stand. Any hovered, focused or pinned item (including earlier hops in a multi-pin trail and
   * held pins while hovering another item so unrelated pinned roads stay rendered-dimmed) reveals its own connections,
   * and Built on still shows stand lines with its tokens.
   */
  private quietRoads(h: Hover | null): void {
    const doorRoads = new Map<string, readonly string[]>(this.doors.map((door) => [door.key, door.roads]));
    const focuses: readonly Hover[] = [...this.pins, ...(this.hover ? [this.hover] : [])];
    this.quiet = quietConnections(this.model, this.showConnections, this.under, focuses, doorRoads);
    for (const node of this.roadGroups) {
      const id = node.dataset.road ?? node.dataset.crossing ?? "";
      const isQuiet = this.quiet.has(id);
      node.classList.toggle("quiet", isQuiet);
      if (node.dataset.road) {
        this.roadFrontByRoadId.get(node.dataset.road)?.classList.toggle("quiet", isQuiet);
      }
    }
    for (const bg of this.bundleGroups) {
      bg.node.classList.toggle("quiet", bg.bundle.roadIds.every((id) => this.quiet.has(id)));
    }
    // A crossing's tag goes with its sleeve, by its own style, so that settling passes it by unread.
    for (const node of this.tagNodes) {
      const selected = (h?.kind === "piece" || h?.kind === "road" || h?.kind === "door")
        && !node.classList.contains("dim")
        && !node.classList.contains("dim-trail");
      const hidden = this.quiet.has(node.dataset.tagRoad ?? node.dataset.tagCrossing ?? "");
      node.style.display = hidden || (node.classList.contains("caption") && !selected) ? "none" : "";
    }
    this.syncConnectionsCue();
  }

  /**
   * Honest sign of hidden connections on the Show Connections button while resting wires are suppressed, matching the
   * 2D and 3D Local Maps' neutral dot cue and exact hidden count in the tooltip and accessible description.
   */
  private syncConnectionsCue(): void {
    const toggle = this.button("connections");
    if (!toggle) {
      return;
    }
    const hidden = formatHiddenConnections(this.quiet.size);
    toggle.classList.toggle("has-unshown-connections", !!hidden);
    if (this.showConnections) {
      toggle.title = CONNECTIONS_ON_WORDS;
      toggle.removeAttribute("aria-description");
    } else if (hidden) {
      const words = `${hidden} on this board. Show connections to draw them.`;
      toggle.title = words;
      toggle.setAttribute("aria-description", words);
    } else {
      toggle.title = CONNECTIONS_OFF_WORDS;
      toggle.removeAttribute("aria-description");
    }
    this.syncTooltip();
  }

  /** Shows the evidence panel for a macro inter-zone bundle without emitting a synthetic Format 4 pin. */
  private showBundleEvidenceById(bundleId: string, pinned: boolean): void {
    const entry = this.bundleGroups.find((bg) => bg.bundle.id === bundleId);
    if (!entry) {
      this.showEvidence(null);
      return;
    }
    const { bundle } = entry;
    const box = this.evidence;
    const pinId = pinned ? `bundle:${bundle.id}` : "";
    if (pinned && box.dataset.pin === pinId) {
      return;
    }
    const kindWord = bundle.kind === "declared"
      ? (bundle.count === 1 ? "declared connection" : "declared connections")
      : bundle.kind === "stands"
        ? (bundle.count === 1 ? "dependency" : "dependencies")
        : (bundle.count === 1 ? "call" : "calls");
    const matchingRoads = this.model.roads.filter((road) => entry.roadIdSet.has(road.id));
    const shown = pinned ? matchingRoads : matchingRoads.slice(0, 5);
    const links = shown.map((road) => `<div class="f">${this.roadLink(road, undefined, !pinned)}</div>`).join("");
    const more = !pinned && matchingRoads.length > shown.length ? `<div class="k">+${matchingRoads.length - shown.length} more</div>` : "";
    const head = `<div class="h world-bundle-head" id="world-evidence-title">${this.pinLink("region", bundle.fromZone)} <span>→</span> ${this.pinLink("region", bundle.toZone)} <span class="tier">${bundle.count} ${kindWord}</span></div>`;
    const body = `<div class="k world-bundle-summary">${bundle.fromPieces.length} ${bundle.fromPieces.length === 1 ? "piece" : "pieces"} → ${bundle.toPieces.length} ${bundle.toPieces.length === 1 ? "piece" : "pieces"}</div><div class="list">${links}${more}</div>`;
    box.innerHTML = `<div class="head">${head}</div><div class="ev-body">${body}</div>`;
    box.style.display = pinned ? "flex" : "block";
    box.classList.toggle("pinned", pinned);
    box.scrollTop = 0;
    const bundleBody = box.querySelector<HTMLElement>(".ev-body");
    if (bundleBody) bundleBody.scrollTop = 0;
    box.dataset.pin = pinId;
    box.dataset.pinCount = pinned ? "1" : "";
    if (pinned) {
      const close = iconButton("Close", CLOSE_ICON);
      close.className = "close";
      close.title = "Close (Esc)";
      close.setAttribute("aria-keyshortcuts", "Escape");
      close.addEventListener("click", () => {
        this.pinnedBundleId = null;
        this.hoveredBundleId = null;
        this.applyHover();
      });
      box.querySelector(".head")?.append(close);
      box.setAttribute("role", "region");
      box.setAttribute("aria-labelledby", "world-evidence-title");
      box.removeAttribute("data-overlaps-add-lot");
      box.style.left = "";
      box.style.top = "";
      box.style.bottom = "";
      this.snapPinnedEvidenceHeight(true);
      return;
    }
    box.removeAttribute("role");
    box.removeAttribute("aria-labelledby");
    box.removeAttribute("data-overlaps-add-lot");
    box.style.bottom = "";
    box.style.left = "0px";
    box.style.top = "0px";
    const rect = box.getBoundingClientRect();
    const related = new Set([...bundle.fromPieces, ...bundle.toPieces]);
    const avoid = this.panelAvoid(undefined, related, 2);
    const at = panelDocked(this.pointerBox(), { width: rect.width, height: rect.height }, this.panelRoom(), avoid);
    box.style.left = `${at.left}px`;
    box.style.top = `${at.top}px`;
  }

  private scheduleBundleHover(bundleId: string | null): void {
    if (this.pinned || this.pins.length > 0 || this.pinnedBundleId || this.drag) {
      return;
    }
    if (bundleId === this.pendingBundleId) {
      return;
    }
    window.clearTimeout(this.bundleRestTimer);
    this.pendingBundleId = bundleId;
    if (!bundleId) {
      if (this.hoveredBundleId !== null) {
        this.hoveredBundleId = null;
        this.applyHover();
      }
      return;
    }
    this.bundleRestTimer = window.setTimeout(() => {
      if (this.pendingBundleId === bundleId && !this.pinned && this.pins.length === 0 && !this.pinnedBundleId && !this.drag && this.bundlesActive) {
        this.hoveredBundleId = bundleId;
        this.applyHover();
      }
    }, 350);
  }

  private clearBundleSelection(): void {
    window.clearTimeout(this.bundleRestTimer);
    this.pendingBundleId = null;
    this.hoveredBundleId = null;
    this.pinnedBundleId = null;
  }

  private showEvidence(h: Hover | null): void {
    const box = this.evidence;
    if (!h) {
      box.style.display = "none";
      box.classList.remove("pinned");
      box.removeAttribute("data-overlaps-add-lot");
      return;
    }
    const pinned = this.pinned !== null && this.pinned.kind === h.kind && this.pinned.id === h.id;
    const pinId = pinned ? `${h.kind}:${h.id}` : "";
    const pinCount = pinned ? String(this.pins.length) : "";
    if (pinned && box.dataset.pin === pinId && box.dataset.pinCount === pinCount) {
      return;
    }
    const keyboardWasHere = box.contains(document.activeElement);
    const lists: Array<() => string> = [];
    const { head, body, footer } = this.evidenceFor(h, pinned, lists);
    // Pinned panels use a flex column: stationary head, scrollable .ev-body, and stationary .ev-footer for primary actions.
    box.innerHTML = `<div class="head">${head}</div><div class="ev-body">${body}</div>${pinned && footer ? `<div class="ev-footer">${footer}</div>` : ""}`;
    // A system can own the entire scan. Build the lists of files and sample evidence only on first opening.
    for (const details of box.querySelectorAll<HTMLDetailsElement>("details[data-list]")) {
      const content = lists[Number(details.dataset.list)];
      details.addEventListener("toggle", () => details.insertAdjacentHTML("beforeend", content()), { once: true });
      if (pinned) {
        details.addEventListener("toggle", () => this.snapPinnedEvidenceHeight(true));
      }
    }
    box.style.display = pinned ? "flex" : "block";
    box.classList.toggle("pinned", pinned);
    box.scrollTop = 0;
    const bodyEl = box.querySelector<HTMLElement>(".ev-body");
    if (bodyEl) bodyEl.scrollTop = 0;
    box.dataset.pin = pinId;
    box.dataset.pinCount = pinCount;
    if (pinned) {
      const headEl = box.querySelector(".head");
      if (this.pins.length > 1) {
        const clear = element("button", "world-clear-pins", undefined, `Clear ${this.pins.length} pins`);
        clear.type = "button";
        clear.title = "Clear all pinned items (Esc)";
        clear.addEventListener("click", (event) => this.unpin(true, false, event.detail === 0));
        headEl?.append(clear);
      }
      const close = iconButton("Close", CLOSE_ICON);
      close.className = "close";
      close.title = this.pins.length > 0 ? "Close panel (keeps pins on board)" : "Close";
      close.addEventListener("click", (event) => this.dismissPanel(event.detail === 0, event.detail > 0));
      headEl?.append(close);
      box.setAttribute("role", "region");
      box.setAttribute("aria-labelledby", "world-evidence-title");
    } else {
      box.removeAttribute("role");
      box.removeAttribute("aria-labelledby");
    }
    this.placeEvidence(h, pinned);
    // A name followed from the keyboard inside the panel draws a new panel: the keyboard stays in it.
    if (pinned && keyboardWasHere) {
      box.focus();
    }
  }

  /**
   * Where the panel stands. Pinned inspectors anchor cleanly to the bottom-left dock (via `.world-evidence.pinned`)
   * so walking links never teleports the card or its close control across the screen; hover peeks dock in the quiet
   * bottom-left corner when clear of the subject, its connected neighbours, and visible board labels, or step to the
   * least-occluding slot beside the subject so hovering never buries the graph under the pointer (2026-12-01).
   */
  private snapPinnedEvidenceHeight(force = false): void {
    const box = this.evidence;
    if (!box.classList.contains("pinned") || box.style.display === "none") {
      if (box.style.height) box.style.height = "";
      this.lastSnappedEvidenceKey = "";
      return;
    }
    // Put away while the board lies round a building, it keeps the height it had.
    if (!box.offsetHeight) return;
    const body = box.querySelector<HTMLElement>(".ev-body");
    if (!body || body.scrollTop > 0) return;
    const key = `${box.dataset.pin ?? ""}|${window.innerWidth}x${window.innerHeight}|${body.scrollHeight}`;
    if (!force && key === this.lastSnappedEvidenceKey) return;
    box.style.height = "";
    if (body.scrollHeight <= body.clientHeight + 0.5) {
      this.lastSnappedEvidenceKey = `${box.dataset.pin ?? ""}|${window.innerWidth}x${window.innerHeight}|${body.scrollHeight}`;
      return;
    }
    const panelRect = box.getBoundingClientRect();
    const bodyRect = body.getBoundingClientRect();
    if (panelRect.height <= 0 || bodyRect.height <= 0) return;
    const units: Array<{ top: number; bottom: number }> = [];
    const rectOf = (el: Element | null | undefined): DOMRect | null => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return r.height > 0.5 ? r : null;
    };
    const pushListAfter = (headRect: DOMRect | null, list: Element | null, outerTop?: number): void => {
      const items = list ? [...list.children] : [];
      const firstRect = items.length ? rectOf(items[0]) : null;
      const top = headRect ? Math.min(headRect.top, outerTop ?? headRect.top) : (outerTop ?? firstRect?.top ?? 0);
      if (headRect && firstRect) {
        units.push({ top, bottom: firstRect.bottom });
        for (let i = 1; i < items.length; i += 1) {
          const r = rectOf(items[i]);
          if (r) units.push({ top: r.top, bottom: r.bottom });
        }
        return;
      }
      if (headRect) units.push({ top, bottom: headRect.bottom });
      for (const item of items) {
        const r = rectOf(item);
        if (r) units.push({ top: r.top, bottom: r.bottom });
      }
    };
    const pushDetails = (details: HTMLDetailsElement, outerTop?: number): void => {
      const detailsRect = rectOf(details);
      const sumRect = rectOf(details.querySelector(":scope > summary"));
      if (!details.open) {
        const r = detailsRect ?? sumRect;
        if (r) units.push({ top: Math.min(r.top, outerTop ?? r.top), bottom: r.bottom });
        return;
      }
      pushListAfter(sumRect, details.querySelector(":scope > .list"), Math.min(detailsRect?.top ?? Infinity, outerTop ?? Infinity));
    };
    for (const child of [...body.children]) {
      const childRect = rectOf(child);
      if (!childRect) continue;
      if (child.classList.contains("relations")) {
        for (const grp of [...child.children]) {
          const grpRect = rectOf(grp);
          const heading = rectOf(grp.querySelector(":scope > .ev-heading"));
          const rels = [...grp.querySelectorAll(":scope > .relation")];
          const firstRel = rels.length ? rectOf(rels[0]) : null;
          if (heading && firstRel) {
            units.push({ top: Math.min(heading.top, grpRect?.top ?? heading.top), bottom: firstRel.bottom });
            for (let i = 1; i < rels.length; i += 1) {
              const r = rectOf(rels[i]);
              if (r) units.push({ top: r.top, bottom: r.bottom });
            }
          } else if (grpRect) {
            units.push({ top: grpRect.top, bottom: grpRect.bottom });
          }
        }
      } else if (child.classList.contains("ev-inventory")) {
        for (const item of [...child.children]) {
          if (item instanceof HTMLDetailsElement) pushDetails(item, item === child.firstElementChild ? childRect.top : undefined);
          else {
            const r = rectOf(item);
            if (r) units.push({ top: r.top, bottom: r.bottom });
          }
        }
      } else if (child instanceof HTMLDetailsElement) {
        pushDetails(child);
      } else if (child.classList.contains("ev-section") || child.classList.contains("world-nested-block")) {
        const nestedInv = child.querySelector(":scope > .ev-inventory");
        if (nestedInv) {
          for (const item of [...nestedInv.children]) {
            if (item instanceof HTMLDetailsElement) pushDetails(item, childRect.top);
          }
        } else {
          const headEl = child.querySelector(":scope > .ev-heading, :scope > .k");
          const listEl = child.querySelector(":scope > .list");
          if (listEl) pushListAfter(rectOf(headEl), listEl, childRect.top);
          else units.push({ top: childRect.top, bottom: childRect.bottom });
        }
      } else if (child.classList.contains("list")) {
        pushListAfter(null, child);
      } else {
        units.push({ top: childRect.top, bottom: childRect.bottom });
      }
    }
    if (units.length) {
      units.sort((a, b) => a.top - b.top);
      let lastFitBottom = bodyRect.top;
      let nextTop: number | null = null;
      for (const unit of units) {
        if (unit.bottom <= bodyRect.bottom - 1) {
          if (unit.bottom > lastFitBottom) lastFitBottom = unit.bottom;
        } else {
          nextTop = unit.top;
          break;
        }
      }
      if (nextTop !== null && lastFitBottom > bodyRect.top) {
        const padBottom = parseFloat(getComputedStyle(body).paddingBottom) || 0;
        let desiredBodyH = Math.ceil((lastFitBottom - bodyRect.top) + Math.min(padBottom, 10));
        desiredBodyH = Math.min(desiredBodyH, Math.floor(nextTop - bodyRect.top - 1));
        const delta = bodyRect.height - desiredBodyH;
        if (delta > 0.5 && desiredBodyH >= 48) {
          box.style.height = `${Math.floor(panelRect.height - delta)}px`;
        }
      }
    }
    this.lastSnappedEvidenceKey = `${box.dataset.pin ?? ""}|${window.innerWidth}x${window.innerHeight}|${body.scrollHeight}`;
  }

  private placeEvidence(h: Hover, pinned: boolean): void {
    const box = this.evidence;
    if (pinned) {
      box.removeAttribute("data-overlaps-add-lot");
      box.style.left = "";
      box.style.top = "";
      box.style.bottom = "";
      this.snapPinnedEvidenceHeight(true);
      return;
    }
    box.style.height = "";
    this.lastSnappedEvidenceKey = "";
    // Clear prior relocation before measuring so `#world-add-folder-lot` is read at its resting bottom-left slot.
    box.removeAttribute("data-overlaps-add-lot");
    // Measured at the left edge, where nothing narrows it, so that its size is its own wherever it then stands.
    box.style.bottom = "";
    box.style.left = "0px";
    box.style.top = "0px";
    const rect = box.getBoundingClientRect();
    let subject: ScreenBox;
    let avoid: Avoid[];
    if (h.kind === "piece") {
      const wired = new Set(this.model.roads.filter((road) => road.from === h.id || road.to === h.id).flatMap((road) => [road.from, road.to]));
      subject = this.pieceBox(h.id);
      avoid = this.panelAvoid(h.id, wired);
    } else if (h.kind === "road") {
      const road = this.model.roads.find((candidate) => candidate.id === h.id);
      const endpoints = new Set(road ? [road.from, road.to] : []);
      subject = road ? this.roadBox(road) : this.pointerBox();
      avoid = this.panelAvoid(undefined, endpoints, 3);
    } else if (h.kind === "door") {
      const door = this.doors.find((candidate) => candidate.key === h.id);
      const related = new Set(door ? [door.piece, ...this.model.roads.filter((road) => door.roads.includes(road.id)).flatMap((road) => [road.from, road.to])] : []);
      subject = door ? this.pieceBox(door.piece) : this.pointerBox();
      avoid = this.panelAvoid(door?.piece, related, 2);
    } else if (h.kind === "token") {
      const token = this.tokens.find((candidate) => candidate.key === h.id);
      const users = new Set(token?.users ?? []);
      if (token) {
        const at = toScreen(this.screen, project(this.camera, this.pivot, token.at[0], token.at[1], 0));
        subject = { left: at[0] - 18, top: at[1] - 18, right: at[0] + 18, bottom: at[1] + 18 };
      } else {
        subject = this.pointerBox();
      }
      avoid = this.panelAvoid(undefined, users, 2);
    } else if (h.kind === "region") {
      const region = this.model.regions.find((candidate) => candidate.name === h.id);
      const held = new Set(region?.pieces ?? []);
      subject = this.pointerBox();
      avoid = this.panelAvoid(undefined, held, 2);
    } else {
      const crossing = this.model.crossings.find((candidate) => candidate.id === h.id);
      const related = new Set(crossing ? this.model.pieces.filter((p) => regionsOf(this.model, p.name).some((r) => r.name === crossing.from || r.name === crossing.to)).map((p) => p.name) : []);
      subject = this.pointerBox();
      avoid = this.panelAvoid(undefined, related, 2);
    }
    const at = panelDocked(subject, { width: rect.width, height: rect.height }, this.panelRoom(), avoid);
    box.style.left = `${at.left}px`;
    box.style.top = `${at.top}px`;
    const addLot = this.addFolderLotElement();
    let overlapsAddLot = false;
    if (addLot) {
      const r = addLot.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        const left = this.svgLeft();
        const top = this.svgTop();
        overlapsAddLot = at.left < r.right - left + 4
          && at.left + rect.width > r.left - left - 4
          && at.top < r.bottom - top + 4
          && at.top + rect.height > r.top - top - 4;
      }
    }
    box.toggleAttribute("data-overlaps-add-lot", overlapsAddLot);
  }

  private addFolderLotElement(): HTMLElement | null {
    return this.world.parentElement?.querySelector<HTMLElement>("#world-add-folder-lot")
      ?? this.world.closest("#view-world")?.querySelector<HTMLElement>("#world-add-folder-lot")
      ?? null;
  }

  private pointerBox(): ScreenBox {
    const [x, y] = this.lastPointer;
    return { left: x - 12, top: y - 12, right: x + 12, bottom: y + 12 };
  }

  /**
   * Obstacles an evidence panel avoids, in view pixels: every other piece's footprint, every visible piece, door,
   * crossing, and region label on the board, and persistent corner chrome (the `?` button), weighted
   * so the panel never slices through a visible name, endpoint, or control when open board space exists.
   */
  private panelAvoid(excludePiece: string | undefined, priorityPieces: ReadonlySet<string>, priorityWeight = 1): Avoid[] {
    const { width, height } = this.viewport();
    const svgRect = this.svg.getBoundingClientRect();
    const left = svgRect.left;
    const top = svgRect.top;
    const k = this.screen.k;
    const sx = this.screen.x;
    const sy = this.screen.y;
    const viewportCull = this.model.pieces.length > DENSE_VIEWPORT_CULL_MIN;
    const isL0 = this.lodBand === "L0";
    const isL1 = this.lodBand === "L1";
    const inMargin = (ax: number, ay: number): boolean => {
      const px = ax * k + sx;
      const py = ay * k + sy;
      return px >= -LABEL_VIEWPORT_MARGIN && px <= width + LABEL_VIEWPORT_MARGIN && py >= -LABEL_VIEWPORT_MARGIN && py <= height + LABEL_VIEWPORT_MARGIN;
    };
    const isVisibleLabel = (node: SVGElement | null): node is SVGElement =>
      node !== null
      && node.style.display !== "none"
      && node.style.visibility !== "hidden"
      && node.dataset.lodCulled !== "true";

    const avoid: Avoid[] = [];
    for (const piece of this.model.pieces) {
      if (piece.name === excludePiece) {
        continue;
      }
      const box = this.pieceFootprintBox(piece.name);
      if (
        viewportCull
        && (box.right < -LABEL_VIEWPORT_MARGIN || box.left > width + LABEL_VIEWPORT_MARGIN || box.bottom < -LABEL_VIEWPORT_MARGIN || box.top > height + LABEL_VIEWPORT_MARGIN)
      ) {
        continue;
      }
      avoid.push({ box, weight: priorityPieces.has(piece.name) ? priorityWeight : 0.25 });
    }
    const pushText = (text: SVGElement, weight: number): void => {
      const r = text.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        avoid.push({ box: { left: r.left - left - 4, top: r.top - top - 3, right: r.right - left + 4, bottom: r.bottom - top + 3 }, weight });
      }
    };
    for (const entry of this.pieceLabels.values()) {
      if (excludePiece && entry.piece === excludePiece) {
        continue;
      }
      const isFocused = entry.group.classList.contains("is-focused");
      if (viewportCull && !isFocused && !inMargin(entry.anchorX, entry.anchorY)) {
        continue;
      }
      const weight = priorityPieces.has(entry.piece) ? 2 : 1.5;
      if ((!isL0 || isFocused) && isVisibleLabel(entry.name)) {
        pushText(entry.name, weight);
      }
      if (!isL0 && !isL1 && isVisibleLabel(entry.sub)) {
        pushText(entry.sub, weight);
      }
    }
    for (const kind of OTHER_LABEL_KINDS) {
      if (kind === "w-tokenlabel" && !this.under) {
        continue;
      }
      if (kind === "w-zone" && this.model.pieces.length > DENSE_DOOR_HIDE_MIN && this.lodBand === "L3") {
        continue;
      }
      for (const item of this.otherLabels[kind]) {
        const text = item.node;
        if (!isVisibleLabel(text)) {
          continue;
        }
        if (kind === "w-tag" && isL0 && !text.classList.contains("caption")) {
          continue;
        }
        if ((kind === "w-tag" || kind === "w-tokenlabel") && viewportCull && !text.classList.contains("is-focused") && !inMargin(item.anchorX, item.anchorY)) {
          continue;
        }
        const owner = text.dataset.piece;
        const weight = kind === "w-doorlabel" || (owner !== undefined && priorityPieces.has(owner)) ? 2 : 1.5;
        pushText(text, weight);
      }
    }
    const addLot = this.addFolderLotElement();
    for (const chrome of [this.helpButton, ...(addLot ? [addLot] : [])]) {
      const r = chrome.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        avoid.push({ box: { left: r.left - left - 6, top: r.top - top - 6, right: r.right - left + 6, bottom: r.bottom - top + 6 }, weight: 4 });
      }
    }
    return avoid;
  }

  private pointOnWire(curve: RoadCurve, t: number): Point2 {
    return toScreen(this.screen, project(this.camera, this.pivot, ...bezierAt(curve, t)));
  }

  /** A wire's screen bounds, in view pixels: its projected curve when drawn, or the midpoint between its two endpoints. */
  private roadBox(road: WorldRoad): ScreenBox {
    const curve = this.roadCurves.get(road.id);
    if (curve) {
      const pts: Point2[] = [];
      for (let i = 0; i <= 8; i += 1) {
        pts.push(this.pointOnWire(curve, i / 8));
      }
      return {
        left: Math.min(...pts.map((p) => p[0])) - 8,
        top: Math.min(...pts.map((p) => p[1])) - 8,
        right: Math.max(...pts.map((p) => p[0])) + 8,
        bottom: Math.max(...pts.map((p) => p[1])) + 8
      };
    }
    const a = this.pieceBox(road.from);
    const b = this.pieceBox(road.to);
    const cx = ((a.left + a.right) / 2 + (b.left + b.right) / 2) / 2;
    const cy = ((a.top + a.bottom) / 2 + (b.top + b.bottom) / 2) / 2;
    return { left: cx - 12, top: cy - 12, right: cx + 12, bottom: cy + 12 };
  }

  /** The room a panel or fit has, in the view's pixels: inside the view, clear of any active top chip and the bottom dock. */
  private panelRoom(): ScreenBox {
    const { width, height } = this.viewport();
    const svgTop = this.svgTop();
    const crumbsRect = this.crumbs.getBoundingClientRect();
    const toolsRect = this.tools.getBoundingClientRect();
    const top = crumbsRect.height > 0 ? Math.max(16, crumbsRect.bottom - svgTop + 8) : 16;
    const toolsIsBottom = toolsRect.height > 0 && toolsRect.top - svgTop > height * 0.5;
    const bottom = toolsIsBottom ? Math.min(height - 16, toolsRect.top - svgTop - 12) : height - 16;
    return { left: 16, top, right: width - 16, bottom };
  }

  /** Projected silhouette bounding box of a piece in view pixels, using cached picture-plane bounds when available. */
  private pieceFootprintBox(name: string): ScreenBox {
    const sil = this.pieceSilhouettes.get(name);
    const bounds = sil ? sil.bounds : polygonBounds(silhouette(this.camera, this.pivot, this.place(name)));
    const k = this.screen.k;
    return {
      left: bounds.left * k + this.screen.x,
      top: bounds.top * k + this.screen.y,
      right: bounds.right * k + this.screen.x,
      bottom: bounds.bottom * k + this.screen.y
    };
  }

  /** A piece on the screen, in the view's pixels: its outline and its visible label above it. */
  private pieceBox(name: string, svgOrigin?: { left: number; top: number }): ScreenBox {
    const box = this.pieceFootprintBox(name);
    const label = this.pieceLabels.get(name);
    if (!label) {
      return box;
    }
    const isFocused = label.group.classList.contains("is-focused");
    const isL0 = this.lodBand === "L0";
    const isL1 = this.lodBand === "L1";
    const canRead = (node: SVGElement | null): node is SVGElement =>
      node !== null
      && node.style.display !== "none"
      && node.style.visibility !== "hidden"
      && node.dataset.lodCulled !== "true";
    const nodes: SVGElement[] = [];
    if ((!isL0 || isFocused) && canRead(label.name)) {
      nodes.push(label.name);
    }
    if (!isL0 && !isL1 && canRead(label.sub)) {
      nodes.push(label.sub);
    }
    if (nodes.length === 0) {
      return box;
    }
    const origin = svgOrigin ?? this.svg.getBoundingClientRect();
    for (const text of nodes) {
      const rect = text.getBoundingClientRect();
      if (rect.width > 0) {
        box.left = Math.min(box.left, rect.left - origin.left);
        box.top = Math.min(box.top, rect.top - origin.top);
        box.right = Math.max(box.right, rect.right - origin.left);
        box.bottom = Math.max(box.bottom, rect.bottom - origin.top);
      }
    }
    return box;
  }

  /**
   * The panel's words for what the pointer is on, a peek on hover and everything when pinned: its head, the line that
   * names it, and its body.
   */
  private evidenceFor(h: Hover, full: boolean, lists: Array<() => string>): { head: string; body: string; footer?: string } {
    const nothing = { head: "", body: "" };
    const peekText = (text: string): string => (full ? text : hoverAddressLabel(text));
    const title = (name: string, tier: string): string => tier
      ? `<div class="h" id="world-evidence-title">${name} <span class="tier">${tier}</span></div>`
      : `<div class="h" id="world-evidence-title">${name}</div>`;
    if (h.kind === "road") {
      const road = this.model.roads.find((candidate) => candidate.id === h.id);
      if (!road) {
        return nothing;
      }
      const verb = road.incidental ? "→" : road.basis !== "declared" ? "uses" : road.kind === "stands" ? "depends on" : "→";
      const door = road.door ? `<div>${escapeBreakableText(peekText(road.door.name))}${road.door.kind ? ` <span class="k">· ${escapeHtml(road.door.kind)}</span>` : ""}</div>` : "";
      const over = road.over ? `<div>over ${escapeHtml(peekText(road.over))}</div>` : "";
      const crossingLine = road.kind === "call" ? this.crossingLinks(this.model.crossings.filter(c => this.crosses(road, c)), full) : "";
      const shown = full ? road.lines : road.lines.slice(0, 3);
      const lines = shown.map((line, index) => this.referenceRow(line, index, road, full)).join("");
      const source = road.basis === "declared" ? "" : `<div class="k">${referenceCount(road)} in this scan</div>`;
      // The wire's own way down (Tuning's Way Down): the files at its two ends, both kept. A
      // declared wire has no file behind it and offers none.
      const open = full && road.lines.length && this.onOpenWire && this.carriesQuestion()
        ? `<a href="#" class="open" data-open-road="${escapeHtml(road.id)}">Open ${escapeHtml(road.from)} and ${escapeHtml(road.to)}</a>` : "";
      const tier = road.proposed ? "proposed" : road.basis === "declared" ? "declared on the board" : BASIS_WORDS[road.basis];
      const scope = road.incidental ? "Tests or samples · " : "", said = this.saidOn?.(road.id);
      return {
        head: title(`${scope}${this.pinLink("piece", road.from)} ${verb} ${this.pinLink("piece", road.to)}`, tier),
        body: `${said ? `<p class="ev-about">${escapeHtml(said)}</p>` : ""}${door}${over}${crossingLine}${source}${lines}`,
        footer: open ? `<div class="world-panel-actions">${open}</div>` : ""
      };
    }
    if (h.kind === "piece") {
      const piece = this.model.pieces.find((candidate) => candidate.name === h.id);
      if (!piece) {
        return nothing;
      }
      const folder = piece.folder ?? "";
      const inside = (file: string): string => (folder && file.startsWith(`${folder}/`) ? file.slice(folder.length + 1) : file);
      const regions = regionsOf(this.model, piece.name);
      const roads = this.model.roads.filter(road => road.from === piece.name || road.to === piece.name);
      const connections = this.connectionsOf(piece.name, full, roads.filter(road => !road.incidental));
      const incidental = roads.filter(road => road.incidental);
      const ghostRow = (ghost: Ghost): string => full
        ? `<span class="f">${escapeBreakableText(ghost.label)} <span class="k">· ${BASIS_WORDS[ghost.basis]}, in ${ghost.files.map((file) => this.fileLink(file, inside(file))).join(", ")}</span></span>`
        : escapeBreakableText(hoverAddressLabel(ghost.label));
      const packages = piece.standsOn.filter((item) => item.label.includes("@"));
      const references = piece.standsOn.filter((item) => !item.label.includes("@"));
      const manifests = [...new Set(piece.standsOn.map((item) => item.manifest))];
      const stands = [
        packages.length ? `${packages.length} package${packages.length === 1 ? "" : "s"}` : "",
        references.length ? `${references.length} reference${references.length === 1 ? "" : "s"}` : ""
      ].filter(Boolean).join(", ");
      const doorRow = (door: ServedDoor): string => {
        if (!full) {
          return escapeBreakableText(hoverAddressLabel(door.name));
        }
        if (!door.file) {
          return `<span class="f">${escapeBreakableText(door.name)} <span class="k">· ${escapeHtml(door.kind)}, declared</span></span>`;
        }
        const symbol = resolveDoorSymbol(fileAt(this.graph.files, door.file), door.name, door.kind);
        const doorAttrs = `data-open-served-piece="${escapeHtml(piece.name)}" data-open-served-name="${escapeHtml(door.name)}" data-open-served-kind="${escapeHtml(door.kind)}" data-open-served-file="${escapeHtml(door.file)}"`;
        const doorLink = this.onOpenDoor
          ? `<a href="#" class="door" ${doorAttrs}${symbol ? ` data-open-served-symbol="${escapeHtml(symbol)}"` : ""} data-copy-file="${escapeHtml(door.file)}"${symbol ? ` data-copy-symbol="${escapeHtml(symbol)}"` : ""}>${escapeBreakableText(door.name)}</a>`
          : escapeBreakableText(door.name);
        const symbolPart = symbol && symbol !== door.name
          ? ` · ${this.onOpenDoor
            ? `<a href="#" class="door-symbol" ${doorAttrs} data-open-served-symbol-name="${escapeHtml(symbol)}" data-copy-file="${escapeHtml(door.file)}" data-copy-symbol="${escapeHtml(symbol)}">${escapeHtml(symbol)}</a>`
            : escapeHtml(symbol)}`
          : "";
        return `<span class="f">${doorLink} <span class="k">· ${escapeHtml(door.kind)}${symbolPart} in ${this.fileLink(door.file, inside(door.file))}</span></span>`;
      };
      const manifestRow = (item: StandsOn): string => `<span class="f">${escapeHtml(item.label)} <span class="k">in ${this.fileLink(item.manifest, inside(item.manifest))}</span></span>`;
      const list = (css: string, summary: string, content: () => string): string =>
        `<details class="${css}" data-list="${lists.push(content) - 1}"><summary>${summary}</summary></details>`;
      const served = piece.doors.map(doorRow);
      const ghosts = piece.ghosts.map(ghostRow);
      const standsList = full && piece.standsOn.length ? list("manifests", stands, () =>
        `<div class="list">${piece.standsOn.map(manifestRow).join("")}</div>`) : "";
      const extra = piece.incidental;
      const examples = full && (extra || incidental.length) ? list("incidental",
        [
          "In tests and samples",
          incidental.length ? `${incidental.length} connection${incidental.length === 1 ? "" : "s"}` : "",
          extra?.doors.length ? `${extra.doors.length} opening${extra.doors.length === 1 ? "" : "s"}` : ""
        ].filter(Boolean).join(" · "),
        () => this.connectionsOf(piece.name, true, incidental) + ([
          ["Openings", extra?.doors.map(doorRow)],
          ["Unmatched", extra?.ghosts.map(ghostRow)],
          ["In manifests", extra?.standsOn.map(manifestRow)]
        ] as const).map(([label, rows]) => rows?.length ? `<div class="via">${label}</div><div class="list">${rows.join("")}</div>` : "").join("")) : "";
      const named = piece.standsOn.length && !full ? `<div class="src">named in ${manifests.map((manifest) => this.fileLink(manifest, inside(manifest))).join(", ")}</div>` : "";
      // What the piece is, who it talks to, the way inside, and last its files, folded behind their count when pinned
      // (2026-11-12: a newcomer found 213 file names first and "called by" and "open" ten panel-heights down).
      const about = piece.about ? `<p class="ev-about">${escapeHtml(piece.about)}</p>` : "";
      const what = `${about}<div class="k">${piece.proposed ? "Proposed" : piece.folder === undefined ? "No folder in this scan" : escapeHtml(piece.folder || this.rootName)}</div>`;
      const unmatchedBlock = ghosts.length === 0
        ? ""
        : full && ghosts.length >= GROUPED_UNMATCHED_MIN
          ? `<div class="ev-section ev-unmatched"><div class="ev-inventory">${list("unmatched", `<span>Unmatched</span><span class="ev-count">${ghosts.length}</span>`, () => `<div class="list">${ghosts.join("")}</div>`)}</div></div>`
          : full
            ? `<div class="ev-section ev-unmatched"><div class="ev-heading"><span>Unmatched</span><span class="ev-count">${ghosts.length}</span></div><div class="list">${ghosts.join("")}</div></div>`
            : `<div class="via"><span class="k">unmatched</span> ${ghosts.slice(0, 3).join(", ") + (ghosts.length > 3 ? ` +${ghosts.length - 3} more` : "")}</div>`;
      const nestedRepos = piece.nestedRepositories;
      const parentLabel = piece.folder ? piece.name : this.rootName;
      const nestedRow = (repo: NestedRepository): string => {
        const rel = inside(repo.path);
        const status = formatNestedRepoStatus(repo, parentLabel);
        const glyph = nestedRepoGlyphMarkup("w-nested-svg");
        const isEmpty = repo.state === "empty";
        const namePart = full && repo.state === "initialized" && this.onOpenDirectory
          ? `<button type="button" class="file world-nested-btn" data-open-directory="${escapeHtml(repo.path)}">${escapeHtml(rel)}</button>`
          : isEmpty
            ? `<span class="world-nested-name--empty">${escapeHtml(rel)}</span>`
            : escapeHtml(rel);
        const statusPart = isEmpty
          ? `<span class="k">· <span class="world-nested-status--empty">${escapeHtml(status)}</span></span>`
          : `<span class="k">· ${escapeHtml(status)}</span>`;
        return `<span class="f world-nested-row">${glyph}<span>${namePart} ${statusPart}</span></span>`;
      };
      const nestedBlock = !nestedRepos || nestedRepos.length === 0
        ? ""
        : full && nestedRepos.length > 4
          ? list("nested-repos", `${nestedRepos.length} nested repositories`, () => `<div class="list">${nestedRepos.map(nestedRow).join("")}</div>`)
          : full
            ? `<div class="via world-nested-block"><div class="k">${nestedRepos.length === 1 ? "Nested repository" : `${nestedRepos.length} nested repositories`}</div><div class="list">${nestedRepos.map(nestedRow).join("")}</div></div>`
            : `<div class="via world-nested-block">${nestedRepos.slice(0, 3).map(nestedRow).join("")}${nestedRepos.length > 3 ? `<div class="k">+${nestedRepos.length - 3} more</div>` : ""}</div>`;
      const offersBlock = served.length
        ? full
          ? list("offers", `<span>Offers</span><span class="ev-count">${served.length}</span>`, () => `<div class="list">${served.join("")}</div>`)
          : `<div class="via"><span class="k">offers</span> ${served.join(", ")}</div>`
        : "";
      const open = piece.folder !== undefined && full ? `<a href="#" class="open" data-open="${escapeHtml(piece.name)}">Open ${escapeHtml(piece.name)}</a>` : "";
      const isFocusedSlice = this.activeSlice !== null
        && this.activeSlice.of.length === 1
        && (this.activeSlice.of[0] === piece.name || this.activeSlice.of[0] === `system:${piece.name}`);
      const filterAction = full && !isFocusedSlice ? pieceFilterAction(this.fullModel, piece.name) : null;
      const sliceAction = full && this.fullModel.pieces.length > 1
        ? isFocusedSlice
          ? `<button type="button" class="world-slice-btn" data-slice-reset="1">Show all</button>`
          : filterAction
            ? `<button type="button" class="world-slice-btn" data-slice-piece="${escapeHtml(piece.name)}" data-slice-show="${filterAction.show}">${filterAction.label}</button>`
            : ""
        : "";
      const actions = open || sliceAction ? `<div class="world-panel-actions">${[open, sliceAction].filter(Boolean).join(" ")}</div>` : "";
      const boundaryCount = full && this.sliceResult
        ? this.sliceResult.boundaryRoads.filter((boundary) => boundary.inside === piece.name).length
        : 0;
      const boundaryNote = boundaryCount > 0
        ? `<div class="world-slice-note">${boundaryCount} connection${boundaryCount === 1 ? "" : "s"} outside this filter${isFocusedSlice ? "" : ' · <button type="button" class="world-slice-inline" data-slice-reset="1">Show all</button>'}</div>`
        : "";
      const externalLinks = full ? this.externalLinksMarkup(piece.links) : "";
      const count = formatPieceCounts(piece.files.length, piece.symbols);
      const files = piece.proposed || piece.sealed
        ? ""
        : full && piece.files.length
          ? list("files", `<span title="${escapeHtml(count)}">Files</span><span class="ev-count">${piece.files.length.toLocaleString("en-US")}</span>`, () => `<div class="list">${piece.files.map((file) => `<span class="f">${this.fileLink(file, inside(file))}</span>`).join("")}</div>`)
          : `<div class="src">${count}</div>`;
      const tier = `${escapeHtml(capitalizeKind(piece.kind ?? "system"))}${regions.length ? ` · ${regions.map((region) => this.pinLink("region", region.name)).join(" · ")}` : ""}`;
      if (full) {
        const inventoryRows = [offersBlock, files, standsList, examples].filter(Boolean);
        const inventory = inventoryRows.length ? `<div class="ev-inventory">${inventoryRows.join("")}</div>` : "";
        return {
          head: title(escapeHtml(piece.name), tier),
          body: `${what}${connections}${unmatchedBlock}${nestedBlock}${boundaryNote}${externalLinks}${inventory}`,
          footer: actions
        };
      }
      const peekStands = stands ? `<div class="via">${stands}</div>${named}` : "";
      return { head: title(escapeHtml(piece.name), tier), body: `${what}${connections}${unmatchedBlock}${offersBlock}${nestedBlock}${peekStands}${files}` };
    }
    if (h.kind === "token") {
      const token = this.tokens.find((candidate) => candidate.key === h.id);
      if (!token) {
        return nothing;
      }
      const rows: string[] = [];
      for (const user of token.users) {
        const item = this.model.pieces.find((candidate) => candidate.name === user)?.standsOn.find((candidate) => candidate.label === token.label);
        rows.push(`<span class="f">${this.pinLink("piece", user)}${item ? ` <span class="k">in ${this.fileLink(item.manifest)}</span>` : ""}</span>`);
      }
      return {
        head: title(escapeHtml(token.label), token.kind),
        body: full ? `<div class="via"><span class="k">under</span></div><div class="list">${rows.join("")}</div>` : `<div><span class="k">under</span> ${token.users.map((user) => this.pinLink("piece", user)).join(", ")}</div><div class="src">named in the manifests</div>`
      };
    }
    if (h.kind === "door") {
      const door = this.doors.find((candidate) => candidate.key === h.id);
      if (!door) {
        return nothing;
      }
      if (door.ghosts?.length) {
        const owner = this.model.pieces.find((candidate) => candidate.name === door.piece);
        const folder = owner?.folder ?? "";
        const inside = (file: string): string => (folder && file.startsWith(`${folder}/`) ? file.slice(folder.length + 1) : file);
        const count = door.ghosts.length;
        const rows = full
          ? `<div class="list">${door.ghosts.map((ghost) => `<span class="f">${escapeBreakableText(ghost.label)} <span class="k">· ${BASIS_WORDS[ghost.basis]}, in ${ghost.files.map((file) => this.fileLink(file, inside(file))).join(", ")}</span></span>`).join("")}</div>`
          : `<div class="via">${door.ghosts.slice(0, 4).map((ghost) => escapeBreakableText(hoverAddressLabel(ghost.label))).join(", ")}${count > 4 ? ` <span class="k">+${count - 4} more</span>` : ""}</div>`;
        return {
          head: title(`${count} unmatched references`, ""),
          body: `<div class="k">${this.pinLink("piece", door.piece)} references these, but nothing on this board provides them</div>${rows}`
        };
      }
      if (door.ghost) {
        const from = door.ghost.files.map((file) => this.fileLink(file)).join(", ");
        return { head: title(escapeBreakableText(peekText(door.label)), "unmatched reference"), body: `<div class="k">${this.pinLink("piece", door.piece)} references this, but nothing on this board provides it</div><div><span class="k">from</span> ${from}</div><div class="src">${BASIS_WORDS[door.ghost.basis]}</div>` };
      }
      if (door.declared) {
        return { head: title(escapeBreakableText(peekText(door.label)), "unused endpoint"), body: `<div class="k">declared by ${this.pinLink("piece", door.piece)} · no callers on this board</div><div class="src">${escapeHtml(door.declared.kind)}, declared</div>` };
      }
      const target = this.doorTarget(door);
      const candidates = target ? [] : doorServingCandidates(this.model, this.graph, door);
      const symbolLink = target?.symbol && full && this.onOpenDoor
        ? `<a href="#" class="door-symbol" data-open-door-symbol="${escapeHtml(door.key)}" data-copy-file="${escapeHtml(target.file)}" data-copy-symbol="${escapeHtml(target.symbol)}">${escapeHtml(target.symbol)}</a>`
        : target?.symbol ? escapeHtml(target.symbol) : "";
      const candidateRows = candidates.map((candidate) => {
        const attrs = `data-open-served-piece="${escapeHtml(door.piece)}" data-open-served-name="${escapeHtml(candidate.name)}"${candidate.kind ? ` data-open-served-kind="${escapeHtml(candidate.kind)}"` : ""} data-open-served-file="${escapeHtml(candidate.file)}"`;
        const symPart = candidate.symbol && candidate.symbol !== candidate.name
          ? `${this.onOpenDoor
            ? `<a href="#" class="door-symbol" ${attrs} data-open-served-symbol-name="${escapeHtml(candidate.symbol)}" data-copy-file="${escapeHtml(candidate.file)}" data-copy-symbol="${escapeHtml(candidate.symbol)}">${escapeHtml(candidate.symbol)}</a>`
            : escapeHtml(candidate.symbol)} <span class="k">in</span> `
          : `<span class="k">in</span> `;
        return `<div class="f">${symPart}${this.fileLink(candidate.file)}</div>`;
      });
      const where = target
        ? target.symbol && target.symbol !== door.label
          ? `<div><span class="k">symbol</span> ${symbolLink} <span class="k">in</span> ${this.fileLink(target.file)}</div>`
          : `<div class="src">in ${this.fileLink(target.file)}</div>`
        : candidates.length > 1
          ? full
            ? `<div class="via">${candidateRows.join("")}</div>`
            : `<div class="src">in ${candidates.map((candidate) => this.fileLink(candidate.file)).join(", ")}</div>`
          : "";
      const openLabel = target?.symbol && target.symbol !== door.label
        ? `Open ${target.symbol} in Local Map`
        : "Open in Local Map";
      const open = full && target && this.onOpenDoor
        ? `<a href="#" class="open" data-open-door="${escapeHtml(door.key)}">${escapeHtml(openLabel)}</a>`
        : "";
      const connections = full ? this.connectionsOf(door.piece, true, this.model.roads.filter(road => door.roads.includes(road.id))) : "";
      const declared = door.roads.length && door.roads.every((id) => this.model.roads.find((road) => road.id === id)?.basis === "declared");
      const tier = declared ? "declared on the board" : door.role === "offers" ? "offers" : "uses";
      const sub = door.sub || `${door.roads.length} connections`;
      return {
        head: title(escapeBreakableText(peekText(door.label)), tier),
        body: `<div class="k">${escapeHtml(peekText(sub))}</div><div><span class="k">on</span> ${this.pinLink("piece", door.piece)}</div>${where}${connections}`,
        footer: open ? `<div class="world-panel-actions">${open}</div>` : ""
      };
    }
    if (h.kind === "region") {
      const region = this.model.regions.find((candidate) => candidate.name === h.id);
      if (!region) {
        return nothing;
      }
      const isRegion = (name: string): boolean => this.model.regions.some((candidate) => candidate.name === name);
      const crossings = this.crossingLinks(this.model.crossings.filter(c => c.from === h.id || c.to === h.id), full);
      const isRegionSlice = this.activeSlice !== null
        && this.activeSlice.of.length === 1
        && (this.activeSlice.of[0] === region.name || this.activeSlice.of[0] === `region:${region.name}`);
      const regionSliceAction = full && this.fullModel.pieces.length > region.pieces.length
        ? `<div class="world-panel-actions">${isRegionSlice
          ? `<button type="button" class="world-slice-btn" data-slice-reset="1">Show all</button>`
          : `<button type="button" class="world-slice-btn" data-slice-region="${escapeHtml(region.name)}">Only this region</button>`}</div>`
        : "";
      const externalLinks = full ? this.externalLinksMarkup(region.links) : "";
      return {
        head: title(escapeHtml(region.name), escapeHtml(region.kind ?? "region")),
        body: `${region.about ? `<p class="ev-about">${escapeHtml(region.about)}</p>` : ""}<div><span class="k">holds</span> ${region.holds.map((name) => this.pinLink(isRegion(name) ? "region" : "piece", name)).join(", ")}</div>${crossings}${externalLinks}`,
        footer: regionSliceAction
      };
    }
    const crossing = this.model.crossings.find((candidate) => candidate.id === h.id);
    return crossing
      ? { head: title(`${this.pinLink("region", crossing.from)} &rarr; ${this.pinLink("region", crossing.to)}`, "declared on the board"), body: escapeHtml(peekText(declarationDetail(crossing))) }
      : nothing;
  }

  /** A regional declaration supplies context. It cannot identify the transport of an individual call. */
  private crossingLinks(crossings: WorldCrossing[], full = true): string {
    if (!crossings.length) return "";
    return `<div class="via"><span class="k">Declared between regions</span> ${crossings.map(c => `<div>${this.crossingLink(c, full)}</div>`).join("")}</div>`;
  }

  private crossingLink(crossing: WorldCrossing, full = true): string {
    const { id, from, to } = crossing;
    const detail = declarationDetail(crossing);
    return this.pinLink("crossing", id, `${from} → ${to} · ${full ? detail : hoverAddressLabel(detail)}`);
  }

  /** A neighbour's name visits that piece. Its wire opens the evidence, including when no part of the line is exposed. */
  private connectionsOf(piece: string, full: boolean, touching: WorldRoad[]): string {
    const groups = ["used by", "uses", "declared", "from", "to"] as const;
    const labels: Record<(typeof groups)[number], string> = { "used by": "Used by", uses: "Uses", declared: "Declared", from: "From", to: "To" };
    const grouped = groups.map((heading) => {
      const rows = touching.filter((road) => heading === (road.incidental ? (road.from === piece ? "to" : "from") : road.basis === "declared" ? "declared" : road.from === piece ? "uses" : "used by"));
      if (!rows.length) return "";
      const names = rows.map((road) => road.from === piece ? road.to : road.from);
      if (!full) return `<div class="via"><span class="k">${heading}</span> ${[...new Set(names)].map(escapeHtml).join(", ")}</div>`;
      const items = rows.map((road, i) => {
        const direction = road.basis !== "declared" ? "" : road.kind === "stands"
          ? (road.from === piece ? "depends on " : "dependency of ")
          : (road.from === piece ? "to " : "from ");
        return `<div class="relation"><span>${direction}${this.pinLink("piece", names[i])}</span> ${this.roadLink(road, rows)}</div>`;
      }).join("");
      return `<div class="ev-rel-group"><div class="ev-heading"><span>${labels[heading]}</span><span class="ev-count">${rows.length}</span></div>${items}</div>`;
    }).join("");
    return full && grouped ? `<div class="relations">${grouped}</div>` : grouped;
  }

  private roadLink(road: WorldRoad, neighbours?: WorldRoad[], compact = false): string {
    const detail = road.basis === "declared" ? declarationDetail(road) : road.door?.name ?? referenceCount(road);
    const verb = road.basis === "declared" && road.kind === "stands" ? "depends on" : "→";
    const ends = `${road.from} ${verb} ${road.to}`;
    const scope = road.incidental ? "tests or samples · " : "";
    const label = escapeHtml(`Show ${scope}${ends} · ${detail} (${BASIS_WORDS[road.basis]})`);
    const copy = road.door ? ` data-copy-name="${escapeHtml(road.door.name)}"` : "";
    // A long address can crowd other neighbours off a relation row. Keep the verbatim URI in title/copy/panel.
    let text = detail;
    if (!neighbours) text = `${scope}${ends} · ${compact ? hoverAddressLabel(detail) : detail}`;
    else if (road.door?.kind === "address" && !neighbours.some(other => other !== road && other.from === road.from && other.to === road.to)) {
      text = road.over || shortAddressName(road.door.name) || detail;
    } else if (compact) {
      text = hoverAddressLabel(detail);
    }
    const labelHtml = escapeBreakableText(text).replace(/\bover ([^\s·<]+)/gu, '<span class="w-nowrap">over $1</span>');
    return `<button type="button" class="wire-link" data-pin-kind="road" data-pin-id="${escapeHtml(road.id)}"${copy} title="${label}" aria-label="${label}">${CONNECTION_ICON}<span>${labelHtml}</span></button>`;
  }

  /** A file-level import and a parameter on a named symbol can have the same two files and label. Keep the distinction. */
  private referenceRow(line: WireLine, index: number, road: WorldRoad, full: boolean): string {
    const from = referenceRowName(this.graph, line.from, line.fromSymbol);
    const to = referenceRowName(this.graph, line.to, line.toSymbol);
    const kind = line.kind === "import" && road.basis !== "source" ? "" : line.typeOnly ? "type import" : line.kind;
    const qualifier = [from, [kind, line.parameter].filter(Boolean).join(" ")].filter(Boolean).join(" · ");
    const target = to && to !== road.door?.name && to !== line.label && !line.label.endsWith(`.${to}`) ? to : "";
    const detail = (file: string, row: string): string => `<div class="f">${this.fileLink(file)}${row ? ` · <strong>${escapeHtml(row)}</strong>` : ""}</div>`;
    const shownVia = full ? line.label : hoverAddressLabel(line.label);
    const via = road.door && (line.label === road.door.name || line.label.endsWith(`.${road.door.name}`)) ? "" : `<div class="via">${escapeBreakableText(shownVia)}</div>`;
    const action = escapeHtml(`Show ${basename(line.from)}${qualifier ? ` · ${qualifier}` : ""} → ${basename(line.to)} · ${to || line.label} in Local Map`);
    const button = full && this.onOpenReference
      ? `<button type="button" class="follow" data-open-reference="${index}" title="${action}" aria-label="${action}">${CONNECTION_ICON}</button>`
      : "";
    return `<div class="reference">${button}<div>${via}${detail(line.from, qualifier)}${detail(line.to, target)}</div></div>`;
  }

  /** A name in a panel that pins the thing it names, styled as an internal map pill distinct from external links. */
  private pinLink(kind: Hover["kind"], id: string, label = id): string {
    return `<a href="#" class="pin world-nav-pill" data-pin-kind="${escapeHtml(kind)}" data-pin-id="${escapeHtml(id)}">${escapeHtml(label)}</a>`;
  }

  /** Authored external hyperlinks (`http:` / `https:` only), styled as standard underlined links opening a new tab, with a copy-URL button for sandboxed environments. */
  private externalLinksMarkup(links: readonly ExternalLink[] | undefined): string {
    if (!links || links.length === 0) {
      return "";
    }
    const safe = links.filter((link) => link.label.trim().length > 0 && isSafeExternalUrl(link.url));
    if (safe.length === 0) {
      return "";
    }
    const items = safe
      .map((link) => {
        const href = escapeHtml(link.url);
        const label = escapeHtml(link.label);
        return `<span class="world-external-item"><a class="world-external-link" href="${href}" target="_blank" rel="noopener noreferrer" title="${href}"><bdi>${label}</bdi>${EXTERNAL_LINK_ICON}</a><button type="button" class="world-copy-url" data-copy-url="${href}" title="Copy link URL" aria-label="Copy URL for ${label}">${COPY_URL_ICON}</button></span>`;
      })
      .join("");
    return `<div class="world-external-links">${items}</div>`;
  }

  /** A file in a panel that opens in the Local Map. */
  private fileLink(file: string, text = file): string {
    const href = localMapHref(file);
    if (!href) {
      return `<button type="button" class="file" data-file="${escapeHtml(file)}">${escapeHtml(text)}</button>`;
    }
    return `<a class="file" href="${escapeHtml(href)}" data-file="${escapeHtml(file)}">${escapeHtml(text)}</a>`;
  }

  /**
   * Pins a target into the multi-pin hop trail and makes it the active hop (promoting it if already pinned). Earlier
   * pinned targets remain in the trail with dimmed connections so hopping A → B → C keeps peripheral context.
   */
  pin(h: Hover, alternatives: string[] = [], fromCanvas = false): void {
    this.clearBundleSelection();
    window.clearTimeout(this.restTimer);
    this.rest = NO_REST;
    this.hover = null;
    if (this.pins.length === 0 && this.activePin === null && !this.beforePinView) {
      this.beforePinView = { camera: { ...this.camera }, screen: { ...this.screen } };
    }
    this.pins = [...this.pins.filter((item) => !focusEquals(item, h)), h];
    this.activePin = h;
    this.evidence.dataset.pin = "";
    this.applyHover();
    // A near tie belongs to this press only. Following or sharing any one of these pins that wire alone.
    if (alternatives.length) {
      const links = alternatives.map((id) => {
        const road = this.model.roads.find((candidate) => candidate.id === id);
        if (road) return this.roadLink(road);
        const crossing = this.model.crossings.find((candidate) => candidate.id === id);
        return crossing ? this.crossingLink(crossing) : "";
      });
      this.evidence.querySelector(".head")?.insertAdjacentHTML("afterend", `<div class="also"><span class="k">Also here</span> ${links.join(" ")}</div>`);
    }
    this.revealPin(h, true, fromCanvas);
    this.sayPinnedThing();
    this.emitStateChange();
  }

  /** Presses one thing with the way walked before it, and nothing else held: a step of a story. With nothing to press, the whole way is shown at once, each line of it as bright. */
  stand(before: readonly Hover[], h: Hover | null): void {
    if (h && !this.isValidFocus(h)) return;
    const way = before.filter((item) => this.isValidFocus(item) && !focusEquals(item, h));
    if (h) {
      this.pins = way;
      this.activePin = null;
      this.pin(h);
      return;
    }
    this.clearBundleSelection();
    this.hover = this.activePin = null;
    this.pins = way;
    this.evidence.dataset.pin = "";
    this.applyHover();
    this.revealPin(way, true);
    this.sayPinnedThing();
    this.emitStateChange();
  }

  /** Click semantics on the board: clicking the active pinned item unpins it; clicking anything else hops to it. */
  private togglePin(h: Hover, alternatives: string[] = [], fromCanvas = false): void {
    if (focusEquals(this.activePin, h)) {
      this.removePin(h);
      return;
    }
    this.pin(h, alternatives, fromCanvas);
  }

  /** Removes one pin from the trail, promoting the previous pin (or clearing cleanly when none remain). */
  private removePin(h: Hover): void {
    const remaining = this.pins.filter((item) => !focusEquals(item, h));
    if (remaining.length === 0) {
      this.unpin();
      return;
    }
    if (focusEquals(this.hover, h)) {
      window.clearTimeout(this.restTimer);
      this.rest = NO_REST;
      this.hover = null;
    }
    this.pins = remaining;
    this.activePin = remaining[remaining.length - 1];
    this.evidence.dataset.pin = "";
    this.applyHover();
    this.sayPinnedThing();
    this.emitStateChange();
  }

  /**
   * Frames the pinned subject, or several at once, and its 1-hop neighbours at the current bearing clear of the
   * bottom-left dock. Cancels immediately on any manual pan, orbit, wheel, or camera key so deliberate camera moves
   * always win.
   */
  private revealPin(pinned: Hover | readonly Hover[], animate: boolean, fromCanvas = false): void {
    const focuses = "kind" in pinned ? [pinned] : pinned, h = focuses[0], pin = this.activePin;
    if (!h || h.kind === "token") return;
    // The panel, and what stands in its place or under it.
    const standing = [this.evidence, this.lowerLeft?.()].map((element) => element?.getBoundingClientRect()).filter((box) => box !== undefined && box.width > 0) as DOMRect[];
    if (standing.length === 0) return;
    const rect = { top: Math.min(...standing.map((box) => box.top)), right: Math.max(...standing.map((box) => box.right)) };
    const { width, height } = this.viewport();
    const svgRect = this.svg.getBoundingClientRect();
    const dock = { left: 0, top: rect.top - svgRect.top - 16, right: rect.right - svgRect.left + 16, bottom: height };
    const room = this.panelRoom();
    const allPieces = this.model.pieces.map((piece) => this.pieceBox(piece.name, svgRect));
    let frame: ReturnType<typeof framePinSubjects> | undefined;
    if (fromCanvas && h.kind === "piece") {
      const clickedBox = this.pieceBox(h.id, svgRect);
      if (shouldPanOnlyOnCanvasPin(this.screen.k, this.fitParams(true).k, this.lodBand, clickedBox, room)) {
        frame = framePinSubjects([clickedBox], allPieces, dock, room, { minScale: 1, maxScale: 1 });
      }
    }
    if (frame === undefined) {
      const pieces = new Set<string>(), subjects: ScreenBox[] = [];
      for (const h of focuses) {
        const door = h.kind === "door" ? this.doors.find((candidate) => candidate.key === h.id) : undefined;
        const crossing = h.kind === "crossing" ? this.model.crossings.find((candidate) => candidate.id === h.id) : undefined;
        const regions = h.kind === "region" ? [h.id] : crossing ? [crossing.from, crossing.to] : [];
        for (const piece of h.kind === "piece" ? [h.id] : door ? [door.piece] : this.model.regions.filter((region) => regions.includes(region.name)).flatMap((region) => region.pieces)) pieces.add(piece);
        for (const road of this.model.roads) {
          const relevant = h.kind === "piece" ? road.from === h.id || road.to === h.id : door ? door.roads.includes(road.id) : road.id === h.id;
          if (!relevant) continue;
          pieces.add(road.from);
          pieces.add(road.to);
          const curve = this.roadCurves.get(road.id);
          if (!curve) continue;
          for (let i = 0; i <= 16; i++) {
            const [x, y] = this.pointOnWire(curve, i / 16);
            subjects.push({ left: x - 3, right: x + 3, top: y - 3, bottom: y + 3 });
          }
        }
      }
      for (const name of pieces) subjects.push(this.pieceBox(name, svgRect));
      // One thing is never stepped back from so far that it is lost; a whole way is seen whole.
      const minScale = focuses.length > 1 ? 0.05 : width <= 760 ? 0.8 : 0.45;
      const maxScale = width <= 760 ? 1 : Math.max(1, Math.min(2.4, 2.4 / Math.max(0.05, this.screen.k)));
      frame = framePinSubjects(subjects, allPieces, dock, room, { minScale, maxScale, enlargeDeadzone: 1.15, pad: 36 });
    }
    if (!frame || !Number.isFinite(frame.scale) || !Number.isFinite(frame.dx) || !Number.isFinite(frame.dy) || frame.scale <= 0) return;
    const token = ++this.frameToken;
    const start = this.screen;
    let previous = start;
    const pan = (t: number): void => {
      if (this.frameToken !== token || !(this.activePin === pin || focusEquals(this.activePin, pin)) || this.drag || this.screen !== previous || !this.world.isConnected) return;
      const step = smooth(t);
      const factor = 1 + (frame.scale - 1) * step;
      this.screen = previous = {
        x: frame.anchor[0] + (start.x - frame.anchor[0]) * factor + frame.dx * step,
        y: frame.anchor[1] + (start.y - frame.anchor[1]) * factor + frame.dy * step,
        k: start.k * factor
      };
      this.applyCamera();
    };
    if (animate) void this.tween(350, pan);
    else pan(1);
  }

  /** Restores pins from URL state without overwriting local preferences or emitting a redundant URL write. */
  private restorePinsFromUrl(pinned: Hover | null | undefined, trail: readonly Hover[] | undefined, keepSameRoad: boolean): void {
    const validTrail: Hover[] = [];
    for (const item of trail ?? []) {
      if (this.isValidFocus(item) && !validTrail.some((existing) => focusEquals(existing, item))) {
        validTrail.push(item);
      }
    }
    const validPin = pinned && this.isValidFocus(pinned) ? pinned : (validTrail.length ? validTrail[validTrail.length - 1] : null);
    if (validPin) {
      const nextPins = [...validTrail.filter((item) => !focusEquals(item, validPin)), validPin];
      const sameRoad = keepSameRoad && validPin.kind === "road" && this.activePin?.kind === "road" && validPin.id === this.activePin.id && nextPins.length === this.pins.length;
      this.pins = nextPins;
      this.activePin = validPin;
      if (!sameRoad) this.evidence.dataset.pin = "";
      this.applyHover();
      this.revealPin(validPin, false);
      if (sameRoad && this.world.closest(".view-container.active")) {
        this.evidence.querySelector<HTMLElement>(".follow[aria-current]")?.focus({ preventScroll: true });
        this.hideTooltip();
      }
    } else {
      this.pins = [];
      this.activePin = null;
      this.evidence.dataset.pin = "";
      this.applyHover();
    }
    this.sayPinnedThing();
  }

  /** On a return or a colleague’s first visit, identify the checked reference within this exact wire. */
  markReference(line: WireLine): void {
    if (this.pinned?.kind !== "road") return;
    const road = this.model.roads.find((candidate) => candidate.id === this.pinned?.id);
    if (!road) return;
    const key = referenceKey(line);
    const index = road.lines.findIndex((candidate) => referenceKey(candidate) === key);
    if (index < 0) return;
    const button = this.evidence.querySelector<HTMLElement>(`[data-open-reference="${index}"]`);
    if (!button) return;
    this.evidence.querySelector("[aria-current]")?.removeAttribute("aria-current");
    button.setAttribute("aria-current", "true");
    const body = this.evidence.querySelector<HTMLElement>(".ev-body")!, list = body.getBoundingClientRect();
    const row = button.parentElement!.getBoundingClientRect();
    if (row.top < list.top || row.bottom > list.bottom) body.scrollTop += row.top - list.top;
  }

  /** Current shareable World Map state for `?s=` links. */
  urlState(): BoardState {
    return { pinned: this.activePin, pins: [...this.pins], under: this.under, connections: this.showConnections };
  }

  /**
   * Applies World Map state restored from a shared `?s=` link or Back/Forward traversal without overwriting viewer
   * `localStorage` preferences or triggering a fresh URL write.
   */
  applyUrlState(next: BoardDisplayState): void {
    const savedBeforePin = this.beforePinView;
    this.beforePinView = null;
    this.pendingInitialPin = null;
    this.pendingInitialPins = [];
    const sliceChanged = "slice" in next ? this.applySliceModel(next.slice ?? null) : false;
    this.setConnectionVisibility(next.connections);
    const nextUnder = next.under === true;
    const underChanged = this.under !== nextUnder;
    this.under = nextUnder;
    this.world.classList.toggle("under", nextUnder);
    this.syncButtons();
    if (sliceChanged) {
      this.bench = this.benchAround();
      this.pivot = { x: this.bench.x + this.bench.w / 2, y: this.bench.y + this.bench.d / 2 };
      this.buildFocusTargets();
      this.syncSliceChip();
      this.draw();
      this.fit();
    } else if (underChanged || this.doors.length === 0 || (nextUnder && this.tokens.length === 0)) {
      this.draw();
    }
    this.restorePinsFromUrl(next.pinned, next.pins, true);
    if (!sliceChanged && !this.activePin && this.pins.length === 0 && savedBeforePin) {
      this.restorePrePinView(savedBeforePin, false);
    }
  }

  /** Returns the active derived World Map slice, or `null` when showing the full board. */
  getSlice(): WorldSlice | null {
    return this.activeSlice ? { of: [...this.activeSlice.of], show: this.activeSlice.show } : null;
  }

  /**
   * Derives and displays a subset of the board (`slice`), or restores the full board when `null`.
   * Orthogonal to pinned items and scan leave-out rules: hidden pieces keep their positions and honest boundary stubs
   * mark connections crossing outside the slice.
   */
  setSlice(slice: WorldSlice | null): void {
    this.beforePinView = null;
    this.clearBundleSelection();
    const changed = this.applySliceModel(slice);
    if (!changed) {
      return;
    }
    this.bench = this.benchAround();
    this.pivot = { x: this.bench.x + this.bench.w / 2, y: this.bench.y + this.bench.d / 2 };
    this.buildFocusTargets();
    this.syncSliceChip();
    this.draw();
    const validPins = this.pins.filter((item) => this.isValidFocus(item));
    const validActive = this.activePin
      ? (this.isValidFocus(this.activePin) ? this.activePin : (validPins.length > 0 ? validPins[validPins.length - 1] : null))
      : null;
    this.pins = validPins;
    this.activePin = validActive;
    if (this.hover && !this.isValidFocus(this.hover)) {
      this.hover = null;
    }
    this.evidence.dataset.pin = "";
    this.fit();
    this.applyHover();
    this.evidence.scrollTop = 0;
    this.sayPinnedThing();
    this.onSliceChange?.(this.getSlice());
  }

  private applySliceModel(slice: WorldSlice | null): boolean {
    let nextSlice: WorldSlice | null = null;
    let nextResult: SlicedWorldModel | null = null;
    let nextModel = this.fullModel;
    if (slice && slice.of.length > 0) {
      const sliced = sliceWorldModel(this.fullModel, slice);
      if (sliced.shownCount > 0) {
        nextSlice = { of: [...slice.of], show: slice.show };
        nextResult = sliced;
        nextModel = sliced.model;
      }
    }
    const prevKey = this.activeSlice ? `${this.activeSlice.show}:${this.activeSlice.of.join(",")}` : "";
    const nextKey = nextSlice ? `${nextSlice.show}:${nextSlice.of.join(",")}` : "";
    this.activeSlice = nextSlice;
    this.sliceResult = nextResult;
    this.model = nextModel;
    return prevKey !== nextKey;
  }

  private syncSliceChip(): void {
    if (!this.sliceChip) {
      return;
    }
    if (!this.activeSlice || !this.sliceResult) {
      this.sliceChip.hidden = true;
      return;
    }
    const count = this.sliceChip.querySelector<HTMLElement>(".world-slice-count");
    if (count) {
      count.textContent = `Showing ${this.sliceResult.shownCount} of ${this.sliceResult.totalCount}`;
    }
    const isRegionFilter = this.activeSlice.of.some((seed) =>
      seed.startsWith("region:") || this.fullModel.regions.some((region) => region.name === seed)
    );
    for (const btn of this.sliceChip.querySelectorAll<HTMLButtonElement>("[data-slice-dir]")) {
      const dir = btn.dataset.sliceDir as WorldSliceShow | undefined;
      if (!dir) continue;
      btn.hidden = dir === "only" && !isRegionFilter;
      btn.setAttribute("aria-pressed", String(this.activeSlice.show === dir));
    }
    this.sliceChip.hidden = false;
  }

  /** Clears every held World Map pin in one call, keeping the unified Pin Tray synchronized. */
  clearAllPins(): void {
    this.unpin(false, true);
  }

  /** Updates the retained Local Map pin count badges drawn on the roofs of owning World Map pieces. */
  setRetainedPinCounts(counts: ReadonlyMap<string, number>): void {
    const next = new Map<string, number>();
    for (const [name, count] of counts) {
      if (count > 0) {
        next.set(name, count);
      }
    }
    if (next.size === this.retainedPinCounts.size && [...next.entries()].every(([name, count]) => this.retainedPinCounts.get(name) === count)) {
      return;
    }
    this.retainedPinCounts = next;
    this.drawRetainedPinBadges();
  }

  /**
   * Produces a clean self-contained print-ready SVG snapshot of the current World Map view with namespaced `<defs>`
   * IDs and optional filter summary metadata for browser-native PDF export.
   */
  exportSvgForPrint(): WorldMapPrintExport | null {
    this.flush();
    const { width, height } = this.viewport();
    if (width <= 0 || height <= 0) {
      return null;
    }
    if (this.fixedNodesSkippedOffscreen) {
      this.placeCamera(true);
    }
    const clone = this.svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", SVG);
    clone.setAttribute("width", String(width));
    clone.setAttribute("height", String(height));
    clone.setAttribute("viewBox", `0 0 ${width} ${height}`);
    clone.setAttribute("class", "world-print-svg");

    const styles = window.getComputedStyle(this.world);
    const fallback = activePalette().world[this.theme];
    const prop = (name: string, value: string): string => styles.getPropertyValue(name).trim() || value;
    const bg = prop("--w-bg", fallback.page);
    const boardFill = prop("--w-board", fallback.board);
    const ink = prop("--w-text", fallback.text);
    const muted = prop("--w-muted", fallback.muted);
    const faint = prop("--w-faint", fallback.faint);
    const offers = prop("--w-offers", fallback.offers);
    const uses = prop("--w-uses", fallback.uses);
    const wireOffers = prop("--w-wire-offers", offers);
    const wireUses = prop("--w-wire-uses", uses);
    const halo = prop("--w-halo", rgba(fallback.board, 0.9));
    const warm = prop("--w-warm", fallback.warm);
    const line = prop("--w-line", fallback.line);
    const shadeCol = prop("--w-shade", fallback.shade);

    const defs = clone.querySelector("defs") ?? svgElement("defs", {});
    if (!defs.parentNode) {
      clone.insertBefore(defs, clone.firstChild);
    }
    const labelsLayer = clone.querySelector(".w-layer-labels");
    const benchEl = clone.querySelector(".w-bench");
    const benchParent = benchEl?.parentElement ?? null;
    let halosBg: SVGGElement | null = null;
    let halosBoard: SVGGElement | null = null;
    if (labelsLayer) {
      halosBg = document.createElementNS(SVG, "g");
      halosBg.setAttribute("class", "w-print-halos-bg");
      halosBg.setAttribute("aria-hidden", "true");
      if (benchEl && benchParent) {
        // Place halos right after .w-bench (before regions, shadows, wires, and blocks) so they
        // cleanly break the diagonal board outline behind labels without ever clipping piece
        // strokes, drop shadows, or region pads. Use an evenodd inverse clip on the outer layer
        // and a matching board clip on the inner layer so neither pass paints an AA fringe onto
        // the opposite surface.
        const points = benchEl.getAttribute("points")?.trim() ?? "";
        if (points) {
          const polyPath = points.split(/\s+/u).map((pt, i) => `${i === 0 ? "M" : "L"}${pt}`).join(" ");
          const outsideClip = document.createElementNS(SVG, "clipPath");
          outsideClip.setAttribute("id", "w-print-outside-clip");
          outsideClip.setAttribute("clipPathUnits", "userSpaceOnUse");
          const invPath = document.createElementNS(SVG, "path");
          invPath.setAttribute("clip-rule", "evenodd");
          invPath.setAttribute("d", `M-100000,-100000 H100000 V100000 H-100000 Z ${polyPath} Z`);
          outsideClip.appendChild(invPath);
          defs.appendChild(outsideClip);
          halosBg.setAttribute("clip-path", "url(#w-print-outside-clip)");
        }
        benchParent.insertBefore(halosBg, benchEl.nextSibling);
        const benchClip = document.createElementNS(SVG, "clipPath");
        benchClip.setAttribute("id", "w-print-bench-clip");
        benchClip.setAttribute("clipPathUnits", "userSpaceOnUse");
        const benchShape = benchEl.cloneNode(true) as Element;
        benchShape.removeAttribute("class");
        benchClip.appendChild(benchShape);
        defs.appendChild(benchClip);
        halosBoard = document.createElementNS(SVG, "g");
        halosBoard.setAttribute("class", "w-print-halos-board");
        halosBoard.setAttribute("aria-hidden", "true");
        halosBoard.setAttribute("clip-path", "url(#w-print-bench-clip)");
        benchParent.insertBefore(halosBoard, halosBg.nextSibling);
      } else {
        labelsLayer.insertBefore(halosBg, labelsLayer.firstChild);
      }
    }

    // Replace paint-order: stroke with non-text <rect> halos behind visible labels so Skia/PDF never emits doubled
    // Type 3 stroked glyphs in the selectable text layer while keeping labels readable over wires and borders.
    // Piece labels (.w-label) share one unified rounded backing rect; splitting into bg (outside) and
    // .w-bench-clipped board (inside) layers keeps the halo invisible on both the grey surround and white board.
    const haloToneClasses = ["caption", "dim", "dim-soft", "dim-trail"] as const;
    const appendHaloRect = (
      parent: Element,
      anchor: Element,
      box: PrintHaloBox,
      padX: number,
      padY: number,
      classes: readonly string[],
      transform: string | null,
      opacity: string
    ): void => {
      const parentDims = (["dim", "dim-soft", "dim-trail"] as const).filter((cls) => parent.classList.contains(cls) && !classes.includes(cls));
      const allClasses = ["w-print-halo", ...classes, ...parentDims];
      const backing = document.createElementNS(SVG, "rect");
      backing.setAttribute("class", allClasses.join(" "));
      backing.setAttribute("aria-hidden", "true");
      backing.setAttribute("x", String(box.x - padX));
      backing.setAttribute("y", String(box.y - padY));
      backing.setAttribute("width", String(box.width + padX * 2));
      backing.setAttribute("height", String(box.height + padY * 2));
      backing.setAttribute("rx", "3.5");
      if (transform) backing.setAttribute("transform", transform);
      if (opacity) backing.style.opacity = opacity;
      const inLabelsSpace = halosBg !== null && (parent === labelsLayer || (parent.parentElement === labelsLayer && !parent.getAttribute("transform")));
      if (inLabelsSpace && halosBg) {
        halosBg.appendChild(backing);
        if (halosBoard) {
          const boardBacking = backing.cloneNode(false) as SVGRectElement;
          boardBacking.setAttribute("class", [...allClasses, "board"].join(" "));
          halosBoard.appendChild(boardBacking);
        }
      } else {
        parent.insertBefore(backing, anchor);
      }
    };
    const groupedHalos = new Map<Element, {
      boxes: PrintHaloBox[];
      sharedClasses: Set<string>;
      transform: string | null;
      opacity: string;
    }>();
    const origLabels = this.svg.querySelectorAll<SVGGraphicsElement>(".w-layer-labels text");
    const cloneLabels = clone.querySelectorAll<SVGTextElement>(".w-layer-labels text");
    for (let i = 0; i < origLabels.length && i < cloneLabels.length; i++) {
      const orig = origLabels[i];
      const cloned = cloneLabels[i];
      if (orig.classList.contains("w-zone") || !orig.textContent?.trim()) continue;
      const computed = window.getComputedStyle(orig);
      if (computed.display === "none" || computed.visibility === "hidden") continue;
      let bbox: DOMRect | null;
      try {
        bbox = typeof orig.getBBox === "function" ? orig.getBBox() : null;
      } catch {
        bbox = null;
      }
      const parent = cloned.parentElement;
      if (!bbox || bbox.width <= 0 || bbox.height <= 0 || !parent) continue;
      const box: PrintHaloBox = { x: bbox.x, y: bbox.y, width: bbox.width, height: bbox.height };
      if (orig.classList.contains("w-name") && this.lodBand !== "L0" && orig.nextElementSibling?.classList.contains("w-nested-glyph")) {
        box.width += NESTED_GLYPH_FOOTPRINT;
      }
      const presentClasses = haloToneClasses.filter((cls) => orig.classList.contains(cls));
      const transform = cloned.getAttribute("transform");
      if (parent.classList.contains("w-label")) {
        const existing = groupedHalos.get(parent);
        if (!existing) {
          groupedHalos.set(parent, {
            boxes: [box],
            sharedClasses: new Set(presentClasses),
            transform,
            opacity: cloned.style.opacity
          });
          continue;
        }
        if (existing.transform === transform) {
          existing.boxes.push(box);
          for (const cls of [...existing.sharedClasses]) {
            if (!presentClasses.includes(cls as (typeof haloToneClasses)[number])) {
              existing.sharedClasses.delete(cls);
            }
          }
          if (!existing.opacity || !cloned.style.opacity || existing.opacity !== cloned.style.opacity) {
            existing.opacity = "";
          }
          continue;
        }
      }
      const isCaption = orig.classList.contains("caption");
      const anchor = parent.classList.contains("w-label") ? (parent.querySelector("text") ?? cloned) : cloned;
      appendHaloRect(parent, anchor, box, isCaption ? 4 : 3, 1.5, presentClasses, transform, cloned.style.opacity);
    }
    for (const [parent, entry] of groupedHalos) {
      const united = unionPrintBoxes(entry.boxes);
      const anchor = parent.querySelector("text");
      if (!united || !anchor) continue;
      appendHaloRect(parent, anchor, united, 4, 2, [...entry.sharedClasses], entry.transform, entry.opacity);
    }

    const styleNode = document.createElementNS(SVG, "style");
    styleNode.textContent = scopeWorldPrintCss(`
      svg { --w-bg: ${bg}; --w-board: ${boardFill}; --w-text: ${ink}; --w-muted: ${muted}; --w-faint: ${faint};
        --w-offers: ${offers}; --w-uses: ${uses}; --w-wire-offers: ${wireOffers}; --w-wire-uses: ${wireUses};
        --w-halo: ${halo}; --w-warm: ${warm}; --w-line: ${line}; --w-shade: ${shadeCol};
        font: 13px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; }
      .w-bench { fill: ${boardFill}; stroke: ${line}; stroke-width: 1; vector-effect: non-scaling-stroke; }
      .w-face { stroke-width: 0.65; stroke-opacity: 0.55; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
      .w-silhouette { fill: none; stroke-width: 1; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
      .w-piece.proposed .w-face { stroke-width: 1.5; stroke-opacity: 1; stroke-dasharray: none; }
      .w-piece.proposed .w-hollow-seam { fill: none; stroke-width: 0.85; stroke-opacity: 0.65; stroke-linecap: round; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
      .w-piece.proposed .w-hollow-rim { fill: none; stroke-width: 0.9; stroke-opacity: 0.5; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
      .w-label-leader { fill: none; stroke: ${muted}; stroke-opacity: 0.55; stroke-width: 1; stroke-linecap: round; vector-effect: non-scaling-stroke; }
      .w-shadow { fill: ${shadeCol}; }
      .w-road, .w-road-front { fill: none; stroke-width: 3; stroke-linecap: round; vector-effect: non-scaling-stroke; }
      .w-road-front { stroke-linecap: butt; }
      .w-road.declared, .w-road-front.declared, .w-stand.declared { stroke-dasharray: 6 6; stroke-width: 2; }
      .w-road.proposed, .w-road-front.proposed { stroke-width: 6; stroke-linecap: butt; }
      .w-road-core { fill: none; stroke: ${boardFill}; stroke-width: 3.5; vector-effect: non-scaling-stroke; }
      .w-stand { fill: none; stroke: ${muted}; stroke-opacity: 0.85; stroke-width: 2; stroke-dasharray: 2 5; stroke-linecap: round; vector-effect: non-scaling-stroke; }
      .w-stand.incidental { stroke-dasharray: 2 5 9 5; }
      .w-flow, .w-flow-front { display: none; }
      .w-road-hit, .w-door-hit, .w-spoke-hit, .w-focus { display: none; }
      .w-road-group.quiet, .w-road-front-group.quiet, .w-bundle-group.quiet { display: none; }
      ${this.bundlesActive ? `.w-layer-bundles { opacity: ${this.layers.bundles.classList.contains("has-focus") ? "1" : this.theme === "dark" ? "0.22" : "0.36"}; } .w-road-group.w-bundled:not(.is-focused):not(.dim-trail), .w-road-front-group.w-bundled:not(.is-focused):not(.dim-trail) { display: none; }` : ".w-layer-bundles { display: none; }"}
      .w-bundle { fill: none; stroke-linecap: round; stroke-opacity: 1; vector-effect: non-scaling-stroke; }
      .w-bundle.declared { stroke-dasharray: 8 6; }
      .w-bundle.stands { stroke: ${muted}; stroke-dasharray: 3 5; }
      .w-bundle-chevron { fill: none; stroke: ${ink}; stroke-opacity: 0.85; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
      .w-layer-bundles.has-focus .w-bundle-group.dim:not(.quiet) { opacity: ${this.theme === "dark" ? "0.10" : "0.12"}; }
      .w-bundle-group.w-bundle-expanded:not(.quiet) { opacity: 0.08; }
      .w-bundle-group.w-bundle-selected .w-bundle { stroke-opacity: 0.24; }
      .w-wall-capsule { display: none; }
      ${this.model.pieces.length > DENSE_DOOR_HIDE_MIN ? (this.lodBand === "L0" || this.lodBand === "L1" ? ".w-wall-capsule.w-wall-capsule-active.is-focused:not(.dim-soft) { display: inline; } .w-door-group.w-port-collapsed { display: none; }" : ".w-wall-capsule.w-wall-capsule-active:not(.dim-soft) { display: inline; } .w-door-group.w-port-collapsed { display: none; }") : ""}
      .w-wall-capsule-bg { fill: ${boardFill}; stroke: ${muted}; stroke-width: 1.5; stroke-dasharray: none; vector-effect: non-scaling-stroke; }
      .w-wall-capsule-bg.dashed { stroke-dasharray: 3 2; }
      .w-wall-capsule-bg.offers { stroke: ${offers}; }
      .w-wall-capsule-bg.uses { stroke: ${uses}; }
      .w-wall-capsule-text { font: 700 11px/1 system-ui, -apple-system, "Segoe UI", sans-serif; font-variant-numeric: tabular-nums; fill: ${ink}; stroke: none; }
      .w-tunnel { fill: none; stroke: ${warm}; stroke-width: 10; stroke-opacity: 0.22; vector-effect: non-scaling-stroke; }
      .w-tunnel-dashed { fill: none; stroke: ${warm}; stroke-width: 2; stroke-opacity: 0.6; stroke-dasharray: 6 6; vector-effect: non-scaling-stroke; }
      .w-portal { fill: none; stroke: ${warm}; stroke-width: 1.5; }
      .w-root { fill: none; stroke: ${muted}; stroke-opacity: 0.5; stroke-width: 1.4; stroke-linecap: round; vector-effect: non-scaling-stroke; }
      .w-root-cap { fill: ${muted}; fill-opacity: 0.55; }
      .w-door { stroke-width: 2; fill: ${boardFill}; vector-effect: non-scaling-stroke; }
      .w-door.offers { stroke: ${offers}; }
      .w-door.uses { stroke: ${uses}; }
      .w-door.ghost { stroke-dasharray: 3 2.5; }
      .w-door.declared { stroke-dasharray: 6 4; stroke-dashoffset: 3; }
      .w-stub { fill: none; stroke: ${uses}; stroke-width: 1.5; stroke-dasharray: 4 4; vector-effect: non-scaling-stroke; }
      .w-stub.offers { stroke: ${offers}; }
      .w-ghost-end { fill: none; stroke: ${muted}; stroke-width: 1.5; }
      .w-unmatched-badge-bg { fill: ${boardFill}; stroke: ${uses}; stroke-width: 1.5; }
      .w-unmatched-badge-text { font: 600 12px/1 system-ui, -apple-system, "Segoe UI", sans-serif; font-variant-numeric: tabular-nums; fill: ${ink}; stroke: none; }
      .w-pin-badge-bg { fill: ${ink}; stroke: ${boardFill}; stroke-width: 1.5; }
      .w-pin-badge-icon { fill: ${boardFill}; stroke: ${boardFill}; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
      .w-pin-badge-text { font: 700 11px/1 system-ui, -apple-system, "Segoe UI", sans-serif; font-variant-numeric: tabular-nums; fill: ${boardFill}; stroke: none; }
      .w-spoke { fill: none; stroke-width: 2.5; stroke-linecap: round; vector-effect: non-scaling-stroke; }
      .w-spoke.package { stroke: ${ink}; }
      .w-spoke.reference { stroke: ${faint}; }
      .w-station { fill: ${boardFill}; stroke: ${ink}; stroke-width: 1.5; }
      circle.w-station { fill: ${muted}; stroke: ${boardFill}; stroke-width: 1; }
      .w-print-halo { fill: ${bg}; fill-opacity: 1; stroke: none; }
      .w-print-halo.board { fill: ${boardFill}; fill-opacity: 1; }
      text { font: 600 15px/19px system-ui, -apple-system, "Segoe UI", sans-serif; fill: ${ink}; paint-order: normal; stroke: none; }
      .w-nested-glyph { color: ${muted}; }
      text.w-sub { font-weight: 400; font-size: 12px; fill: ${muted}; paint-order: normal; stroke: none; }
      text.w-zone { font-weight: 600; font-size: 12px; letter-spacing: 0.10em; fill: ${muted}; paint-order: normal; stroke: none; }
      text.w-zone.dim-soft { opacity: 0.28; }
      text.w-tag { font-weight: 500; font-size: 11px; fill: ${warm}; }
      text.w-tag.caption { fill: ${ink}; }
      text.w-tag.dim-trail, .w-print-halo.dim-trail { opacity: 0.42; }
      .dim { opacity: 0.12; }
      .dim-soft { opacity: 0.35; }
      .w-label.dim-soft text.w-sub { display: none; }
      ${this.under ? "" : ".w-layer-under { display: none; }"}
      ${this.lodBand === "L0" ? `.w-shadow { filter: none; opacity: 0.45; } .w-strands, .w-boundary-stub, .w-door-group:not(.is-focused), .w-label:not(.is-focused) text.w-name, text.w-sub, .w-nested-glyph { display: none; } text.w-zone { fill: ${ink}; font-weight: 700;${this.model.pieces.length > DENSE_DOOR_HIDE_MIN ? " font-size: 13px; letter-spacing: 0.14em;" : ""} }` : ""}
      ${this.lodBand === "L1" ? `text.w-sub { display: none; } text.w-zone { fill: ${ink}; font-weight: 700;${this.model.pieces.length > DENSE_DOOR_HIDE_MIN ? " font-size: 13px; letter-spacing: 0.14em;" : ""} }${this.model.pieces.length > DENSE_DOOR_HIDE_MIN ? " .w-door-group:not(.is-focused) { display: none; }" : ""}` : ""}
      ${this.lodBand === "L2" && this.model.pieces.length > DENSE_DOOR_HIDE_MIN ? "text.w-zone { font-size: 12px; letter-spacing: 0.12em; } .w-door-group.dim-soft { display: none; }" : ""}
      ${this.lodBand === "L3" && this.model.pieces.length > DENSE_DOOR_HIDE_MIN ? "text.w-zone { display: none; }" : ""}
      text.w-name[data-lod-culled="true"], text.w-zone[data-lod-culled="true"], .w-nested-glyph[data-lod-culled="true"] { visibility: hidden; }
    `);
    defs.appendChild(styleNode);

    const backdrop = document.createElementNS(SVG, "rect");
    backdrop.setAttribute("width", String(width));
    backdrop.setAttribute("height", String(height));
    backdrop.setAttribute("fill", bg);
    clone.insertBefore(backdrop, clone.firstChild);

    let filterLabel: string | undefined;
    if (this.activeSlice && this.sliceResult) {
      const names = this.activeSlice.of.map((seed) => seed.replace(/^(?:system|region):/u, "")).join(", ");
      const counts = `${this.sliceResult.shownCount} of ${this.sliceResult.totalCount}`;
      if (this.activeSlice.show === "only") {
        filterLabel = `Filtered to ${names} (${counts})`;
      } else {
        const dir = this.activeSlice.show === "uses" ? "uses" : this.activeSlice.show === "usedBy" ? "used by" : "connected";
        filterLabel = `Filtered to ${names} · ${dir} (${counts})`;
      }
    }

    namespaceWorldPrintIds(clone);
    return {
      svg: new XMLSerializer().serializeToString(clone),
      title: this.fullModel.title,
      width,
      height,
      hiddenConnectionsLabel: formatHiddenConnections(this.quiet.size),
      ...(filterLabel ? { filterLabel } : {})
    };
  }

  private isValidFocus(h: Hover): boolean {
    if (h.kind === "piece") return this.model.pieces.some((piece) => piece.name === h.id);
    if (h.kind === "region") return this.model.regions.some((region) => region.name === h.id);
    if (h.kind === "road") return this.model.roads.some((road) => road.id === h.id);
    if (h.kind === "crossing") return this.model.crossings.some((crossing) => crossing.id === h.id);
    if (h.kind === "door") return this.doors.some((door) => door.key === h.id);
    if (h.kind === "token") return this.tokens.some((token) => token.key === h.id);
    return false;
  }

  private emitStateChange(): void {
    this.onStateChange?.(this.urlState());
  }

  /**
   * Fits the board cleanly and pins a drawn exterior door (falling back to its piece when the door has no drawn wall
   * port), opening its detail panel when stepping back outside from the 3D Local Map through a wall door.
   */
  focusExternal(target: { pieceName: string; doorKey?: string }): void {
    this.hover = null;
    this.fit();
    const { width, height } = this.viewport();
    this.lastPointer = [width * 0.55, height * 0.4];
    if (target.doorKey && this.doors.some((door) => door.key === target.doorKey)) {
      this.pin({ kind: "door", id: target.doorKey });
      return;
    }
    if (this.model.pieces.some((piece) => piece.name === target.pieceName)) {
      this.pin({ kind: "piece", id: target.pieceName });
    }
  }

  /** Draws the pinned panel again where a setting has changed what it offers (Tuning's Way Down). */
  redrawPanel(): void {
    this.evidence.dataset.pin = "";
    this.showEvidence(this.pinned ?? this.hover);
  }

  /** What a thing on the board is called: a system, a door of one by its name, a road by its two ends. */
  private nameOf(h: Hover): WorldNamed | null {
    if (h.kind === "piece" || h.kind === "region") return { name: h.id, kind: "system" };
    if (h.kind === "road") { const road = this.model.roads.find((candidate) => candidate.id === h.id); return road ? { name: `${road.from} uses ${road.to}`, kind: "line" } : null; }
    if (h.kind === "door") { const door = this.doors.find((candidate) => candidate.key === h.id); return door ? { name: door.label, home: door.piece, kind: "name" } : null; }
    return null;
  }

  private saidPoint: string | null = null;
  private sayPoint(h: Hover | null): void {
    const key = h && focusKey(h);
    if (key === this.saidPoint) return;
    this.saidPoint = key;
    this.onPoint?.(h && this.nameOf(h));
  }

  /** Tells the page which thing with a folder is pinned, so that its bar can ask a path from it; none for any other pin. */
  private sayPinnedThing(): void {
    const last = this.pinned, named = last && this.nameOf(last);
    if (last && named) this.onLast?.({ ...named, go: () => { if (!focusEquals(this.pinned, last)) this.pin(last); this.revealPin(last, true); } });
    const piece = this.pinned?.kind === "piece" ? this.model.pieces.find((candidate) => candidate.name === this.pinned?.id) : undefined;
    this.onPinnedThing?.(piece?.folder !== undefined ? { name: piece.name, folder: piece.folder } : null);
  }

  /** Clears transient hover/peek and keyboard focus without disturbing held pins. */
  private clearTransientHover(apply = true): void {
    window.clearTimeout(this.restTimer);
    window.clearTimeout(this.bundleRestTimer);
    this.pendingBundleId = null;
    this.rest = NO_REST;
    this.touched = null;
    this.focused = null;
    const hadHover = this.hover !== null || this.hoveredBundleId !== null || this.pinnedBundleId !== null;
    this.hover = null;
    this.hoveredBundleId = null;
    this.pinnedBundleId = null;
    if (apply && hadHover) {
      this.applyHover();
    }
  }

  /** Where a door stands on the screen, or null where the board has none of that key. */
  getDoorPortalFrame(key: string): DoorPortalFrame | null {
    this.flush();
    const door = this.doors.find((candidate) => candidate.key === key);
    return door ? computeDoorPortalFrame(door, this.camera, this.pivot, this.screen, [this.svgLeft(), this.svgTop()], this.activeDoorPortRadius()) : null;
  }

  /** Returns keyboard focus from a closed pinned panel to its piece (a wire's source) or the board surface without re-opening a peek. */
  private returnFocusFromPanel(from: Hover): void {
    const piece = from.kind === "piece" ? from.id
      : from.kind === "road" ? this.model.roads.find((road) => road.id === from.id)?.from
      : from.kind === "door" ? this.doors.find((door) => door.key === from.id)?.piece
      : undefined;
    const target = piece ? this.focusTargets.get(piece) : this.world;
    this.suppressFocusPeek = true;
    try {
      target?.focus({ preventScroll: true });
    } finally {
      this.suppressFocusPeek = false;
    }
  }

  /**
   * Closes the active pinned panel while keeping held pins and the saved pre-pin camera intact (leaving all held pins
   * and their 1-hop interactors and roads undimmed while unrelated items dim).
   */
  dismissPanel(returnFocus = true, focusBoard = false): void {
    const from = this.activePin;
    if (!from) {
      return;
    }
    const keyboardWasHere = this.evidence.contains(document.activeElement);
    this.activePin = null;
    this.evidence.dataset.pin = "";
    this.applyHover();
    this.sayPinnedThing();
    this.emitStateChange();
    if (keyboardWasHere) {
      if (returnFocus) {
        this.returnFocusFromPanel(from);
      } else if (focusBoard) {
        this.world.focus({ preventScroll: true });
      }
    }
  }

  /**
   * Lets go of every pinned item. The keyboard returns from a panel to its piece (a wire's source), unless the caller
   * is leaving the board.
   */
  unpin(returnFocus = true, keepPrePin = false, focusPiece = true): void {
    const from = this.activePin;
    const hadPins = this.pins.length > 0 || from !== null;
    const restore = returnFocus && hadPins ? this.beforePinView : null;
    if (!keepPrePin) {
      this.beforePinView = null;
    }
    const keyboardWasHere = this.evidence.contains(document.activeElement);
    this.clearBundleSelection();
    window.clearTimeout(this.restTimer);
    this.rest = NO_REST;
    this.hover = null;
    this.pins = [];
    this.activePin = null;
    this.evidence.dataset.pin = "";
    this.applyHover();
    this.sayPinnedThing();
    if (hadPins) {
      this.emitStateChange();
    }
    if (restore) {
      this.restorePrePinView(restore);
    }
    if (returnFocus && keyboardWasHere && from) {
      if (focusPiece) this.returnFocusFromPanel(from);
      else this.world.focus({ preventScroll: true });
    }
  }

  /** Smoothly restores the exact pre-pin bearing, scale, and position on unpin unless cancelled by manual input. */
  private restorePrePinView(target: { camera: Camera; screen: Screen }, animate = true): void {
    const sameAngle = Math.abs(this.camera.theta - target.camera.theta) < 1e-4 && Math.abs(this.camera.phi - target.camera.phi) < 1e-4;
    const sameScreen = Math.abs(this.screen.x - target.screen.x) < 0.5
      && Math.abs(this.screen.y - target.screen.y) < 0.5
      && Math.abs(this.screen.k - target.screen.k) < 1e-4;
    if (sameAngle && sameScreen) return;
    const token = ++this.frameToken;
    const fromCam = { ...this.camera };
    const fromScreen = { ...this.screen };
    let previous = this.screen;
    const apply = (t: number): void => {
      if (this.frameToken !== token || this.pinned !== null || this.drag || this.screen !== previous || !this.world.isConnected) return;
      const step = smooth(t);
      if (sameAngle) {
        this.screen = previous = {
          x: fromScreen.x + (target.screen.x - fromScreen.x) * step,
          y: fromScreen.y + (target.screen.y - fromScreen.y) * step,
          k: fromScreen.k + (target.screen.k - fromScreen.k) * step
        };
        this.applyCamera();
        return;
      }
      const frame = orbitFrame(this.pivot, fromCam, target.camera, fromScreen, target.screen, step);
      if (frame.screen) this.screen = previous = frame.screen;
      this.setCamera(frame.camera.theta, frame.camera.phi);
    };
    if (animate) void this.tween(350, apply);
    else apply(1);
  }

  // ==========================================================================
  // Opening a thing
  // ==========================================================================

  /** The screen corners of a piece's lid, its top face. */
  private lidCorners(name: string): Point2[] {
    const placed = this.place(name);
    return corners({ x: placed.x, y: placed.y, w: placed.w, d: placed.d }).map(([x, y]) => toScreen(this.screen, project(this.camera, this.pivot, x, y, placed.z0 + placed.h)));
  }

  /** Opens a thing's folder in the Local Map. A board that the piece fills is pulled back meanwhile, so that one returns to a map. */
  enter(name: string, byHand?: { doorFile?: string }): void {
    const piece = this.model.pieces.find((candidate) => candidate.name === name);
    if (!piece) return;
    if (piece.folder === undefined) {
      // The board knows about this piece even though there is no folder to open.
      this.pin({ kind: "piece", id: name });
      return;
    }
    if (!this.onOpenThing) {
      return;
    }
    this.hover = null;
    // Where the way down carries the question (a trial, 2026-11-22), what was pinned on the board stays pinned there, so
    // that Back and the sidebar's World Map return to the question as it was left.
    const carries = this.carriesQuestion();
    if (!carries) {
      this.unpin(false, true);
    }
    this.onOpenThing({ name: piece.name, folder: piece.folder, ...(carries ? { wireFiles: wireFilesOf(this.model, piece.name) } : null), ...(byHand ? { byHand: true, ...byHand } : null) });
    this.pullBackFrom(name);
  }

  private pullBackFrom(name: string): void {
    const { width, height } = this.viewport(), { at, size } = this.seen(name)!, across = 2 * Math.SQRT1_2 * size;
    if (!width || across <= 0.5 * Math.min(width, height)) return;
    const nearer = (screen: Screen): Screen => zoomAt(screen, 0.3 * Math.min(width, height) / across, at[0] - this.svgLeft(), at[1] - this.svgTop());
    if (this.seenBefore) this.seenBefore.screen = nearer(this.seenBefore.screen);
    else { this.screen = nearer(this.screen); this.applyCamera(); }
  }

  /** When the wheel was last turned, and whether the board was that near already when the hand began. */
  private wheeledAt = Number.NEGATIVE_INFINITY;
  private wasNear = false;
  /** How near a building fills the board. */
  private fills(): boolean {
    const { width, height } = this.viewport();
    return 2 * Math.SQRT1_2 * WORLD_LOD_BASE_PIECE_PX * this.screen.k >= 0.95 * Math.min(width, height);
  }

  /**
   * Coming nearer to a building leads back into one just left. Into any other it leads once that fills the board and the
   * hand turns the wheel anew, through the door under the pointer where one is: a hand that flings the wheel only comes close.
   */
  private goIn(event: WheelEvent): void {
    const under = this.hoverAt(event.target as Element, [event.clientX - this.svgLeft(), event.clientY - this.svgTop()]), door = under?.kind === "door" ? this.doors.find((candidate) => candidate.key === under.id) : undefined;
    const name = under?.kind === "piece" ? under.id : door?.piece;
    if (this.onNearer?.(name) || name === undefined) return;
    const folder = this.model.pieces.find((piece) => piece.name === name)?.folder;
    if (folder === undefined) return;
    if (!this.wasNear) { this.onApproach?.({ name, folder }); return; }
    const file = door && this.doorTarget(door)?.file;
    this.enter(name, file ? { doorFile: file } : {});
  }

  /** Resolves a drawn door on the board to its declaring (or calling) file and real symbol in the graph. */
  private doorTarget(door: Door): ResolvedDoorTarget | null {
    return resolveDoorTarget(this.model, this.graph, door);
  }

  /**
   * Enters a door by its board key, drifting into the 2D Local Map pinned to its declaring symbol
   * (or primary calling file for a `uses` door); if nothing in the graph backs it (a ghost or declared-only door),
   * pins the door instead so its panel says why.
   */
  enterDoor(key: string): void {
    const door = this.doors.find((candidate) => candidate.key === key);
    if (!door) {
      return;
    }
    const target = this.doorTarget(door);
    if (!target) {
      this.pin({ kind: "door", id: door.key });
      return;
    }
    if (!this.onOpenDoor) {
      return;
    }
    this.hover = null;
    this.onOpenDoor(target);
  }

  /** Enters a file-backed served door directly from a piece's pinned panel `offers` list. */
  private enterServedDoor(piece: string, name: string, kind: string | undefined, file: string, symbol: string | undefined): void {
    if (!this.onOpenDoor || !fileAt(this.graph.files, file)) {
      return;
    }
    this.hover = null;
    this.onOpenDoor({ name, ...(kind ? { kind } : {}), piece, role: "offers", file, ...(symbol ? { symbol } : {}) });
  }

  /** Opens a wire as the files at its two ends, from the link in its pinned panel; the wire stays pinned on the board. */
  private openWire(id: string): void {
    const road = this.model.roads.find((candidate) => candidate.id === id);
    if (road && this.onOpenWire) {
      this.onOpenWire({ from: road.from, to: road.to, files: wireEndsOf(road) });
    }
  }

  // ==========================================================================
  // Input
  // ==========================================================================

  private attachInput(): void {
    const svg = this.svg;
    const on = <K extends keyof HTMLElementEventMap>(target: EventTarget, type: K | string, handler: (event: never) => void, options?: AddEventListenerOptions): void => {
      target.addEventListener(type, handler as EventListener, options);
      this.disposers.push(() => target.removeEventListener(type, handler as EventListener, options));
    };

    on(svg, "contextmenu", (event: Event) => event.preventDefault());

    on(svg, "pointerdown", (event: PointerEvent) => {
      this.frameToken++;
      const orbit = event.button === 2 || event.button === 1 || event.shiftKey;
      const target = event.target as Element;
      const origin: Point2 = [this.svgLeft(), this.svgTop()];
      const sx = event.clientX - origin[0];
      const sy = event.clientY - origin[1];
      const hitConnector = target.closest("[data-door], [data-road], [data-crossing], [data-bundle], .w-wall-capsule, [data-token], [data-door-label], [data-tag-road], [data-tag-crossing], .w-zone");
      const pieceNode = orbit || hitConnector ? null : target.closest<SVGElement>(".w-piece, .w-label");
      const piece = pieceNode?.dataset.piece ?? (orbit || hitConnector ? undefined : (this.pieceAtPoint(sx, sy) ?? undefined));
      svg.setPointerCapture(event.pointerId);
      window.clearTimeout(this.restTimer);
      window.clearTimeout(this.bundleRestTimer);
      this.pendingBundleId = null;
      const [px, py] = fromScreen(this.screen, sx, sy);
      this.drag = {
        x0: event.clientX,
        y0: event.clientY,
        target,
        moved: false,
        orbit,
        theta0: this.camera.theta,
        phi0: this.camera.phi,
        pivot: orbit ? this.orbitPivotForPointer(sx, sy) : undefined,
        piece,
        screen0: { ...this.screen },
        world0: unproject(this.camera, this.pivot, px, py),
        pos0: piece ? [...(this.positions.get(piece) ?? [0, 0])] as Point2 : undefined,
        origin
      };
      if (!piece) {
        svg.classList.add("panning");
      }
    });

    // The first press pins immediately and may pan to clear the dock. A second press at those same
    // pixels still belongs to that pin. MouseEvent.detail carries the browser’s own click count.
    on(svg, "mousedown", (event: MouseEvent) => {
      if (this.drag) this.drag.secondClick = event.detail === 2;
    });

    on(svg, "pointermove", (event: PointerEvent) => {
      // During a drag the drawing's corner is the one read when it began: reading it again could make the browser lay
      // the page out between frames, which the wires' flowing dashes leave due now and then.
      const origin = this.drag?.origin ?? [this.svgLeft(), this.svgTop()];
      this.lastPointer = [event.clientX - origin[0], event.clientY - origin[1]];
      if (this.drag) {
        svg.classList.remove("hover-piece");
        const drag = this.drag;
        if (Math.hypot(event.clientX - drag.x0, event.clientY - drag.y0) > 3) {
          drag.moved = true;
          if (!drag.piece) this.beforePinView = null;
        }
        if (drag.piece && drag.moved && drag.pos0) {
          const [px, py] = fromScreen(this.screen, this.lastPointer[0], this.lastPointer[1]);
          const w = unproject(this.camera, this.pivot, px, py);
          const placed = this.place(drag.piece);
          const padX = placed.w / 2;
          const padY = placed.d / 2;
          this.positions.set(drag.piece, [clamp(drag.pos0[0] + w[0] - drag.world0[0], this.bench.x + padX, this.bench.x + this.bench.w - padX), clamp(drag.pos0[1] + w[1] - drag.world0[1], this.bench.y + padY, this.bench.y + this.bench.d - padY)]);
          this.request("draw");
        } else if (drag.orbit) {
          // The world follows the pointer, as it does in the force graph: drag right and the camera turns left, drag down and the camera rises.
          this.turnTo(drag.theta0 - (event.clientX - drag.x0) * 0.006, drag.phi0 + (event.clientY - drag.y0) * 0.005, drag.pivot);
          this.request("draw");
        } else if (!drag.piece) {
          this.screen = { ...this.screen, x: drag.screen0.x + event.clientX - drag.x0, y: drag.screen0.y + event.clientY - drag.y0 };
          this.request("pan");
        }
        return;
      }
      const underPointer = this.hoverAt(event.target as Element, this.lastPointer);
      svg.classList.toggle("hover-piece", underPointer?.kind === "piece");
      const bundleNode = !underPointer && this.bundlesActive ? (event.target as Element).closest<SVGElement>("[data-bundle]") : null;
      this.scheduleBundleHover(bundleNode?.dataset.bundle ?? null);
      this.lookAtRest(underPointer);
    });

    on(svg, "pointerup", () => {
      // The picture catches up with the last move before anything else happens.
      this.flush();
      const drag = this.drag;
      this.drag = null;
      svg.classList.remove("panning");
      if (drag?.orbit) {
        this.syncButtons();
      }
      if (drag?.piece && drag.moved) {
        if (this.snap) {
          const [x, y] = this.positions.get(drag.piece) ?? [0, 0];
          this.positions.set(drag.piece, [Math.round(x / GRID) * GRID, Math.round(y / GRID) * GRID]);
        }
        this.forgetReset();
        this.savePositions();
        this.draw();
      } else if (drag?.moved) {
        if (!drag.orbit && !drag.piece) {
          const hadBundle = this.pinnedBundleId !== null || this.hoveredBundleId !== null;
          const updatedFixed = this.fixedNodesSkippedOffscreen ? this.placeCamera(false, true) : false;
          if (!updatedFixed) {
            const { width, height } = this.viewport();
            this.syncBundleMode(width, height, this.screen.k, this.screen.x, this.screen.y);
            if (this.ghostArmsSkippedOffscreen && this.lodBand !== "L0") {
              this.updateGhostArms(width, height);
            }
          }
          if (hadBundle && !this.bundlesActive) {
            this.applyHover();
            return;
          }
          this.settleLabels();
        }
        // The panel waited out the turn or the pan where it stood; it takes its place again now.
        if (this.pinnedBundleId && this.bundlesActive) {
          this.showBundleEvidenceById(this.pinnedBundleId, true);
        } else {
          this.showEvidence(this.pinned ?? this.hover);
        }
      } else if (drag && !drag.orbit && !drag.secondClick) {
        const alternatives: string[] = [];
        const h = this.hoverAt(drag.target, [drag.x0 - drag.origin[0], drag.y0 - drag.origin[1]], alternatives);
        const bundleEl = !h && this.bundlesActive ? drag.target.closest<SVGElement>("[data-bundle]") : null;
        if (bundleEl?.dataset.bundle) {
          const bid = bundleEl.dataset.bundle;
          const hadPins = this.pins.length > 0 || this.activePin !== null;
          this.pins = [];
          this.activePin = null;
          this.evidence.dataset.pin = "";
          this.pinnedBundleId = this.pinnedBundleId === bid ? null : bid;
          this.hoveredBundleId = null;
          window.clearTimeout(this.bundleRestTimer);
          this.pendingBundleId = null;
          this.applyHover();
          if (hadPins) {
            this.sayPinnedThing();
            this.emitStateChange();
          }
          return;
        }
        const action = resolveBoardClick(h, this.activePin);
        if (action === "dismiss-panel") {
          this.lastClickTarget = null;
          this.clearTransientHover(false);
          this.dismissPanel();
        } else if (action === "clear-hover") {
          this.lastClickTarget = null;
          this.clearTransientHover();
        } else if (h) {
          this.lastClickTarget = { h, at: performance.now() };
          this.togglePin(h, alternatives, true);
        }
      }
    });

    on(svg, "pointerleave", () => {
      window.clearTimeout(this.restTimer);
      window.clearTimeout(this.bundleRestTimer);
      this.pendingBundleId = null;
      this.rest = NO_REST;
      this.touched = null;
      svg.classList.remove("hover-piece");
      if (!this.drag) {
        const hadHover = this.hover !== null || (this.hoveredBundleId !== null && !this.pinned && !this.pinnedBundleId);
        this.hover = null;
        this.hoveredBundleId = null;
        if (hadHover) {
          this.applyHover();
        }
      }
    });
    this.disposers.push(() => { for (const timer of [this.restTimer, this.settleSoon, this.turnEnds]) window.clearTimeout(timer); });
    this.disposers.push(() => window.clearTimeout(this.bundleRestTimer));

    on(this.root, "wheel", (event: WheelEvent) => {
      if (event.target instanceof Element && event.target.closest(".world-help, .world-evidence")) {
        return;
      }
      this.frameToken++;
      this.beforePinView = null;
      event.preventDefault();
      window.clearTimeout(this.restTimer);
      window.clearTimeout(this.bundleRestTimer);
      this.pendingBundleId = null;
      this.rest = NO_REST;
      this.touched = null;
      const svgRect = this.svg.getBoundingClientRect();
      const sx = event.clientX - svgRect.left;
      const sy = event.clientY - svgRect.top;
      if (event.timeStamp - this.wheeledAt > 200) this.wasNear = this.fills();
      this.wheeledAt = event.timeStamp;
      const factor = Math.exp(-event.deltaY * 0.0016), left = event.deltaY < 0 ? this.leftJustNow?.() : null;
      this.screen = event.deltaY > 0 ? this.towardWhole(factor, sx, sy) : left ? this.wayBackIn(left, factor, [event.clientX, event.clientY]) : zoomAt(this.screen, factor, sx, sy);
      this.request("camera");
      if (event.deltaY < 0) this.goIn(event);
    }, { passive: false });

    on(svg, "dblclick", (event: MouseEvent) => {
      const recent = this.lastClickTarget && performance.now() - this.lastClickTarget.at < 600 ? this.lastClickTarget.h : null;
      const underPointer = this.hoverAt(event.target as Element, [event.clientX - this.svgLeft(), event.clientY - this.svgTop()]);
      const target = recent ?? this.pinned ?? underPointer;
      if (target?.kind === "door") this.enterDoor(target.id);
      else if (target?.kind === "piece") this.enter(target.id);
    });

    // A key is the map's while the World Map is the view, outside any field where it types, and not used by another
    // surface: Escape closing the reader, or a key typed inside a full-screen reader over the map.
    const isMine = (event: KeyboardEvent): boolean => this.world.isConnected && !document.body.classList.contains("scene-on") && !!this.world.closest(".view-container.active")
      && !isField(event.target) && !event.defaultPrevented && !(event.target instanceof Element && event.target.closest('[aria-modal="true"]'));

    // Escape lets go from anywhere on the page while the map is the view; ? also opens help when focus rests on the
    // page body itself (leaving top-bar breadcrumbs and modals unaffected).
    on(window, "keydown", (event: KeyboardEvent) => {
      if (
        event.key === "?"
        && !event.ctrlKey
        && !event.metaKey
        && !event.altKey
        && isMine(event)
        && !document.querySelector('[aria-modal="true"]')
        && (event.target === document.body || event.target === document.documentElement)
      ) {
        event.preventDefault();
        this.toggleHelp();
        return;
      }
      if (event.key !== "Escape" || !isMine(event)) {
        return;
      }
      if (!this.moreMenu.hidden) {
        this.hideTooltip();
        this.toggleMoreMenu(false, true);
      } else if (this.help.classList.contains("on")) {
        this.hideTooltip();
        this.toggleHelp(false);
      } else if (!this.tooltip.hidden) {
        this.hideTooltip();
      } else if (this.pinned || this.pins.length > 0) {
        this.unpin();
      } else if (this.pinnedBundleId || this.hoveredBundleId) {
        this.clearBundleSelection();
        this.applyHover();
      } else {
        this.hover = null;
        this.applyHover();
      }
    });

    // The letters and ? act only while the keyboard is on the board's own surface, and never with Ctrl, Meta or Alt held,
    // which are the browser's and the system's (WCAG 2.2, 2.1.4 Character Key Shortcuts). Bound to the whole page they
    // fired from the sidebar and from a speech user's words, and Ctrl+R reloaded the page and reset the layout with it
    // (the design system's check, 2026-11-18). A press on the board gives it focus (the constructor), so a pointer that
    // clicked the board finds them working.
    on(this.world, "keydown", (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || !isMine(event)) {
        return;
      }
      const key = event.key.toLowerCase();
      if (event.key === "?") {
        this.toggleHelp();
        return;
      }
      if (key === "d") {
        this.setTheme(this.theme === "dark" ? "light" : "dark");
        return;
      }
      if (key === "q") {
        this.frameToken++;
        this.beforePinView = null;
        void this.rotateBy(-Math.PI / 2);
      } else if (key === "e") {
        this.frameToken++;
        this.beforePinView = null;
        void this.rotateBy(Math.PI / 2);
      } else if (key === "f") {
        this.frameToken++;
        this.beforePinView = null;
        this.fit();
      } else if (key === "t") {
        this.frameToken++;
        this.beforePinView = null;
        void this.topDown();
      } else if (key === "u") {
        this.setUnder(!this.under);
      } else if (key === "r") {
        this.frameToken++;
        this.beforePinView = null;
        this.resetLayout();
      } else if (key === "g") {
        this.setSnap(!this.snap);
      }
    });

    const runToolAction = (act: string, button: HTMLButtonElement): void => {
      const actions: Record<string, () => void> = {
        rotl: () => { this.frameToken++; this.beforePinView = null; void this.rotateBy(-Math.PI / 2); },
        rotr: () => { this.frameToken++; this.beforePinView = null; void this.rotateBy(Math.PI / 2); },
        tilt: () => { this.frameToken++; this.beforePinView = null; void this.topDown(); },
        connections: () => this.setConnections(!this.showConnections),
        under: () => this.setUnder(!this.under),
        sky: () => this.setTheme(this.theme === "dark" ? "light" : "dark"),
        snap: () => this.setSnap(!this.snap),
        fit: () => { this.frameToken++; this.beforePinView = null; this.fit(); },
        reset: () => { this.frameToken++; this.beforePinView = null; this.resetLayout(); },
        save: () => this.saveBoard(),
        appearance: () => {
          this.hideTooltip();
          this.toggleMoreMenu(false);
          this.onToggleAppearance?.(button);
        },
        more: () => {
          this.hideTooltip();
          this.toggleMoreMenu();
        }
      };
      actions[act]?.();
    };
    on(this.tools, "click", (event: MouseEvent) => {
      const button = (event.target as Element).closest("button");
      if (!button) {
        return;
      }
      runToolAction(button.dataset.act ?? "", button);
    });
    on(this.moreMenu, "click", (event: MouseEvent) => {
      const button = (event.target as Element).closest("button");
      if (!button) {
        return;
      }
      runToolAction(button.dataset.act ?? "", button);
      this.toggleMoreMenu(false, event.detail === 0);
    });
    on(this.moreMenu, "keydown", (event: KeyboardEvent) => {
      if (event.key === "Tab") {
        this.toggleMoreMenu(false);
        return;
      }
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
        return;
      }
      const items = [...this.moreMenu.querySelectorAll<HTMLButtonElement>("button")];
      if (!items.length) {
        return;
      }
      event.preventDefault();
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === "Home" ? 0
        : event.key === "End" ? items.length - 1
          : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    });
    const onDocPointerDown = (event: PointerEvent): void => {
      if (this.moreMenu.hidden) {
        return;
      }
      const target = event.target instanceof Node ? event.target : null;
      const moreBtn = this.button("more");
      if (!target || this.moreMenu.contains(target) || moreBtn?.contains(target)) {
        return;
      }
      this.toggleMoreMenu(false);
    };
    document.addEventListener("pointerdown", onDocPointerDown);
    this.disposers.push(() => document.removeEventListener("pointerdown", onDocPointerDown));

    // The toolbar is one Tab stop, and the arrows, Home and End move between its tools, as the WAI-ARIA Authoring
    // Practices' toolbar does: nine stops before the board's things were nine presses of Tab for nothing. The tool last
    // on is the stop, so Tab back into the toolbar returns to it.
    const tools = (): HTMLButtonElement[] => [...this.tools.querySelectorAll<HTMLButtonElement>("button")];
    on(this.tools, "focusin", (event: FocusEvent) => {
      const at = (event.target as Element).closest("button");
      for (const button of tools()) {
        button.tabIndex = button === at ? 0 : -1;
      }
      if (at) {
        this.showTooltip(at);
      }
    });
    on(this.tools, "focusout", (event: FocusEvent) => {
      const related = event.relatedTarget as Element | null;
      if (!related || !this.tools.contains(related)) {
        this.hideTooltip();
      }
    });
    on(this.tools, "pointerover", (event: PointerEvent) => {
      const button = (event.target as Element).closest("button");
      if (button) {
        this.showTooltip(button);
      }
    });
    on(this.tools, "pointerout", (event: PointerEvent) => {
      const related = event.relatedTarget as Element | null;
      const next = related?.closest("button") ?? null;
      if (!next || !this.tools.contains(next)) {
        this.hideTooltip();
      }
    });
    const tipButtons = new Set<HTMLButtonElement>([this.helpButton, ...this.crumbs.querySelectorAll("button")]);
    if (this.bookButton) {
      tipButtons.add(this.bookButton);
    }
    for (const button of tipButtons) {
      const hide = (): void => {
        if (this.tooltipTarget === button) this.hideTooltip();
      };
      on(button, "pointerenter", () => this.showTooltip(button));
      on(button, "focus", () => this.showTooltip(button));
      on(button, "pointerleave", hide);
      on(button, "blur", hide);
    }
    on(this.tools, "keydown", (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      const all = tools();
      const at = all.indexOf(event.target as HTMLButtonElement);
      const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: all.length - 1 }[event.key];
      if (at < 0 || next === undefined) {
        return;
      }
      event.preventDefault();
      all[(next + all.length) % all.length].focus();
    });

    const explainButton = (event: Event): void => {
      const button = (event.target as Element).closest<HTMLButtonElement>("button.wire-link, button.follow");
      if (button) this.showTooltip(button);
    };
    on(this.evidence, "pointerover", explainButton);
    on(this.evidence, "focusin", explainButton);
    on(this.evidence, "focusout", () => this.hideTooltip());
    on(this.evidence, "pointerout", () => this.hideTooltip());
    on(this.evidence, "scroll", () => {
      this.hideTooltip();
    }, { capture: true });
    on(this.evidence, "click", (event: MouseEvent) => {
      this.hideTooltip();
      const anchor = (event.target as Element).closest<HTMLElement>("[data-open-reference], [data-pin-id], [data-file], [data-open-directory], a[data-open], a[data-open-road], a[data-open-door], a[data-open-door-symbol], a[data-open-served-file], [data-slice-piece], [data-slice-region], [data-slice-reset], [data-copy-url]");
      if (!anchor) {
        return;
      }
      const rect = this.evidence.getBoundingClientRect();
      this.lastPointer = [rect.left - this.svgLeft() - 18, rect.top - this.svgTop() - 18];
      if (anchor.dataset.copyUrl !== undefined) {
        event.preventDefault();
        const url = anchor.dataset.copyUrl;
        void this.copyExternalUrl(url, anchor as HTMLButtonElement);
      } else if (anchor.dataset.openReference !== undefined && this.pinned?.kind === "road") {
        const road = this.model.roads.find((candidate) => candidate.id === this.pinned?.id);
        const line = road?.lines[Number(anchor.dataset.openReference)];
        if (line && this.onOpenReference) {
          this.onOpenReference(line);
        }
      } else if (anchor.dataset.openDirectory !== undefined) {
        event.preventDefault();
        this.onOpenDirectory?.(anchor.dataset.openDirectory);
      } else if (anchor.dataset.open !== undefined) {
        event.preventDefault();
        this.enter(anchor.dataset.open);
      } else if (anchor.dataset.openDoor !== undefined) {
        event.preventDefault();
        this.enterDoor(anchor.dataset.openDoor);
      } else if (anchor.dataset.openDoorSymbol !== undefined) {
        event.preventDefault();
        this.enterDoor(anchor.dataset.openDoorSymbol);
      } else if (anchor.dataset.openServedFile !== undefined) {
        event.preventDefault();
        this.enterServedDoor(
          anchor.dataset.openServedPiece ?? "",
          anchor.dataset.openServedName ?? "",
          anchor.dataset.openServedKind || undefined,
          anchor.dataset.openServedFile,
          anchor.dataset.openServedSymbol || anchor.dataset.openServedSymbolName || undefined
        );
      } else if (anchor.dataset.openRoad !== undefined) {
        event.preventDefault();
        this.openWire(anchor.dataset.openRoad);
      } else if (anchor.dataset.slicePiece !== undefined) {
        event.preventDefault();
        const show = (anchor.dataset.sliceShow as WorldSliceShow | undefined) ?? "both";
        this.setSlice({ of: [anchor.dataset.slicePiece], show });
      } else if (anchor.dataset.sliceRegion !== undefined) {
        event.preventDefault();
        this.setSlice({ of: [`region:${anchor.dataset.sliceRegion}`], show: "only" });
      } else if (anchor.dataset.sliceReset !== undefined) {
        event.preventDefault();
        this.setSlice(null);
      } else if (anchor.dataset.pinId !== undefined) {
        event.preventDefault();
        this.pin({ kind: anchor.dataset.pinKind as Hover["kind"], id: anchor.dataset.pinId });
      } else if (anchor.dataset.file !== undefined && this.onOpenFile
          && (anchor instanceof HTMLButtonElement || (!event.ctrlKey && !event.metaKey && !event.shiftKey))) {
        event.preventDefault();
        this.onOpenFile(anchor.dataset.file);
      }
    });

    // A pinned panel that changes size, its files unfolded or folded, is placed again, beside its piece and in the view.
    // A resize observer answers after the browser lays the panel out and before it paints it, so no frame shows it
    // grown where it stood. The `toggle` event it replaces comes in a task of its own, which may follow a painted frame
    // with the unfolded panel's foot below the view (2026-11-19).
    const resized = new ResizeObserver(() => {
      if ((this.pinned || this.pinnedBundleId) && this.evidence.style.display !== "none") {
        this.snapPinnedEvidenceHeight(false);
      }
    });
    resized.observe(this.evidence);
    this.disposers.push(() => resized.disconnect());

    // The keyboard on a piece or grouped unmatched stub peeks at it as the pointer does; Enter or Space pins it.
    const focusedPiece = (event: Event): string | undefined => (event.target as Element).closest<SVGElement>(".w-focus")?.dataset.focus;
    const focusedDoor = (event: Event): string | undefined => (event.target as Element).closest<SVGElement>(".w-unmatched-group")?.dataset.door;
    on(this.world, "focusin", (event: FocusEvent) => {
      const name = focusedPiece(event);
      if (name) {
        this.focused = name;
        if (!this.pinned && !this.suppressFocusPeek) {
          this.hover = { kind: "piece", id: name };
          this.applyHover();
        }
        return;
      }
      const doorKey = focusedDoor(event);
      if (doorKey && !this.pinned && !this.suppressFocusPeek) {
        this.hover = { kind: "door", id: doorKey };
        this.applyHover();
      }
    });
    on(this.world, "focusout", (event: FocusEvent) => {
      if (!focusedPiece(event) && !focusedDoor(event)) {
        return;
      }
      this.focused = null;
      if (!this.pinned) {
        this.hover = null;
        this.applyHover();
      }
    });
    on(this.world, "keydown", (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") {
        return;
      }
      const name = focusedPiece(event);
      if (name) {
        event.preventDefault();
        this.pin({ kind: "piece", id: name });
        this.evidence.focus();
        return;
      }
      const doorKey = focusedDoor(event);
      if (doorKey) {
        event.preventDefault();
        this.pin({ kind: "door", id: doorKey });
        this.evidence.focus();
      }
    });

    on(this.helpButton, "click", () => this.toggleHelp());
    const onWindowResize = (): void => {
      this.resizeHandler();
      this.snapPinnedEvidenceHeight(true);
    };
    window.addEventListener("resize", onWindowResize);
    this.disposers.push(() => window.removeEventListener("resize", onWindowResize));
  }

  private svgLeft(): number {
    return this.turnedFrom?.[0] ?? this.svg.getBoundingClientRect().left;
  }

  private svgTop(): number {
    return this.turnedFrom?.[1] ?? this.svg.getBoundingClientRect().top;
  }

  /**
   * "A hover peeks; a click pins": the peek waits until the pointer has rested on a thing (`pointerRest.ts`,
   * 2026-11-19), and goes as soon as the pointer is on something else. A moving pointer shows at once only that a
   * thing can be pressed, by the cursor and silhouette highlight. Under an active pin, the pinned panel stays open and
   * undisturbed while a rested pointer still previews the hovered item's 1-hop graph and dims unrelated pinned items.
   * Keyboard focus peeks at once (`attachInput`); a click pins at once.
   */
  private lookAtRest(h: Hover | null): void {
    // A drag is no rest, and a peek that came in its middle would lay the page out again on every frame of it.
    if (this.drag) {
      window.clearTimeout(this.restTimer);
      return;
    }
    const now = performance.now();
    this.touched = h;
    this.sayPoint(h);
    this.rest = restAt(this.rest, h && `${h.kind}:${h.id}`, { x: this.lastPointer[0], y: this.lastPointer[1] }, now);
    window.clearTimeout(this.restTimer);
    const due = restsAt(this.rest);
    const rested = restedOn(this.rest, now) !== null ? h : null;
    if (!rested && due !== null) {
      this.restTimer = window.setTimeout(() => this.lookAtRest(this.touched), Math.max(0, due - now) + 1);
    }
    if (!focusEquals(rested, this.hover)) {
      this.hover = rested;
      this.applyHover();
    }
  }

  private pieceAtPoint(sx: number, sy: number): string | null {
    const [px, py] = fromScreen(this.screen, sx, sy);
    const placed = this.model.pieces.map((piece) => this.place(piece.name));
    return hitPieceFootprint(this.camera, this.pivot, placed, [px, py]);
  }

  private hoverAt(target: Element, point?: Point2, alternatives?: string[]): Hover | null {
    const label = target.closest<SVGElement>("text")?.dataset;
    if (label?.doorLabel) return { kind: "door", id: label.doorLabel };
    if (label?.tagRoad) return { kind: "road", id: label.tagRoad };
    if (label?.tagCrossing) return { kind: "crossing", id: label.tagCrossing };
    if (label?.region) return { kind: "region", id: label.region };
    const door = target.closest<SVGElement>("[data-door]");
    const road = target.closest<SVGElement>("[data-road]");
    const crossing = target.closest<SVGElement>("[data-crossing]");
    const token = target.closest<SVGElement>("[data-token]");
    const piece = target.closest<SVGElement>(".w-piece, .w-label, .w-wall-capsule");
    const region = target.closest<SVGElement>("[data-region]");
    if (door?.dataset.door) {
      return { kind: "door", id: door.dataset.door };
    }
    if (point && (road || crossing)) {
      // Only consider wires the browser actually hit. A solid piece, a door or the inspector above them still wins.
      const beneath = document.elementsFromPoint(point[0] + this.svgLeft(), point[1] + this.svgTop());
      const groups = new Set(beneath.map((node) => node.closest<SVGElement>(".w-road-group")));
      const hits = [...groups].flatMap((group) => {
        const id = group?.dataset.road ?? group?.dataset.crossing;
        const curve = id && this.roadCurves.get(id);
        if (!group || !id || !curve || this.quiet.has(id)) return [];
        const dim = group.classList.contains("dim") || (this.under && !group.classList.contains("w-stand-group"));
        return [{ id, curve, dim }];
      });
      const [id, ...also] = nearestRoads(fromScreen(this.screen, ...point), hits, this.camera, this.pivot, this.screen.k);
      if (id) {
        alternatives?.push(...also);
        return { kind: this.model.crossings.some((candidate) => candidate.id === id) ? "crossing" : "road", id };
      }
    }
    if (token?.dataset.token) {
      return { kind: "token", id: token.dataset.token };
    }
    if (piece?.dataset.piece) {
      return { kind: "piece", id: piece.dataset.piece };
    }
    if (point) {
      const hit = this.pieceAtPoint(point[0], point[1]);
      if (hit) {
        return { kind: "piece", id: hit };
      }
    }
    if (region?.dataset.region) {
      return { kind: "region", id: region.dataset.region };
    }
    return null;
  }

  private showTooltip(button: HTMLButtonElement): void {
    const text = button.title.trim();
    if (!text) {
      this.hideTooltip();
      return;
    }
    if (this.tooltipTarget && this.tooltipTarget !== button) {
      this.tooltipTarget.removeAttribute("aria-describedby");
    }
    this.tooltipTarget = button;
    this.tooltip.textContent = text;
    this.tooltip.hidden = false;
    button.setAttribute("aria-describedby", this.tooltip.id);
    this.positionTooltip(button);
  }

  private positionTooltip(button: HTMLButtonElement): void {
    const worldRect = this.world.getBoundingClientRect();
    const btnRect = (button.closest(".reference") ?? button).getBoundingClientRect();
    const tipRect = this.tooltip.getBoundingClientRect();
    const pad = 12;
    const centeredLeft = btnRect.left - worldRect.left + (btnRect.width - tipRect.width) / 2;
    const left = clamp(centeredLeft, pad, Math.max(pad, worldRect.width - tipRect.width - pad));
    const inDock = this.tools.contains(button);
    const placeAbove = inDock || button === this.helpButton || (btnRect.bottom + 6 + tipRect.height > worldRect.bottom - pad);
    const anchorTop = inDock ? Math.min(btnRect.top, this.tools.getBoundingClientRect().top) : btnRect.top;
    const top = placeAbove
      ? Math.max(pad, anchorTop - worldRect.top - tipRect.height - 8)
      : Math.max(8, btnRect.bottom - worldRect.top + 6);
    this.tooltip.style.left = `${Math.round(left)}px`;
    this.tooltip.style.top = `${Math.round(top)}px`;
  }

  private syncTooltip(): void {
    if (!this.tooltip.hidden && this.tooltipTarget) {
      this.showTooltip(this.tooltipTarget);
    }
  }

  private hideTooltip(): void {
    if (this.tooltipTarget) {
      this.tooltipTarget.removeAttribute("aria-describedby");
      this.tooltipTarget = null;
    }
    this.tooltip.hidden = true;
  }

  // ==========================================================================
  // Tools
  // ==========================================================================

  private button(act: string): HTMLButtonElement | null {
    return this.tools.querySelector<HTMLButtonElement>(`[data-act="${act}"]`)
      ?? this.moreMenu.querySelector<HTMLButtonElement>(`[data-act="${act}"]`);
  }

  private toggleMoreMenu(value?: boolean, restoreFocus = false): void {
    const moreBtn = this.button("more");
    if (!moreBtn || this.moreMenu.children.length === 0) {
      return;
    }
    const open = value === undefined ? this.moreMenu.hidden : value;
    if (!open && this.moreMenu.hidden) {
      return;
    }
    if (open) {
      this.toggleHelp(false);
      this.hideTooltip();
    }
    this.moreMenu.hidden = !open;
    moreBtn.setAttribute("aria-expanded", String(open));
    if (open) {
      const worldRect = this.world.getBoundingClientRect();
      const toolsRect = this.tools.getBoundingClientRect();
      const btnRect = moreBtn.getBoundingClientRect();
      const menuRect = this.moreMenu.getBoundingClientRect();
      const pad = 12;
      const width = Math.min(Math.max(menuRect.width, 210), Math.max(160, worldRect.width - pad * 2));
      const left = clamp(btnRect.right - worldRect.left - width, pad, Math.max(pad, worldRect.width - width - pad));
      const bottom = Math.max(pad, Math.round(worldRect.bottom - toolsRect.top + 8));
      this.moreMenu.style.minWidth = `${Math.round(width)}px`;
      this.moreMenu.style.left = `${Math.round(left)}px`;
      this.moreMenu.style.bottom = `${bottom}px`;
      this.moreMenu.querySelector<HTMLButtonElement>("button")?.focus();
    } else if (restoreFocus) {
      moreBtn.focus();
    }
  }

  /**
   * Each toggle says whether it is on, for the eye by its fill and for a screen reader by its pressed or checked state.
   * Reset is active while a reset stands that it can take back, and its tooltip says which of the two it will do; its
   * name stays, as a toggle's does.
   */
  private syncButtons(): void {
    const resetStands = this.beforeReset !== null;
    for (const [act, on] of [["tilt", looksDown(this.camera)], ["connections", this.showConnections], ["under", this.under], ["sky", this.theme === "dark"]] as Array<[string, boolean]>) {
      this.button(act)?.setAttribute("aria-pressed", String(on));
    }
    for (const [act, on] of [["snap", this.snap], ["reset", resetStands]] as Array<[string, boolean]>) {
      this.button(act)?.setAttribute("aria-checked", String(on));
    }
    const reset = this.button("reset");
    if (reset) {
      reset.title = resetStands ? "Put things back where you had them (R)" : "Reset layout (R)";
    }
    this.syncTooltip();
  }

    /** Shows the grid and snaps a dropped piece to it, or stops. */
  setSnap(value: boolean): void {
    this.snap = value;
    this.syncButtons();
    this.draw();
  }

    /** Shows the built-on layer, what two or more pieces share, or hides it. */
  setUnder(value: boolean): void {
    this.under = value;
    this.world.classList.toggle("under", value);
    this.syncButtons();
    this.draw();
    this.emitStateChange();
  }

  /** Current World Map board sky theme (`"light"` or `"dark"`). */
  getTheme(): "light" | "dark" {
    return this.theme;
  }

  /** Switches between the light board and the dark one, remembering the choice. */
  setTheme(theme: BoardLight): void {
    this.rememberTheme(theme);
    this.displayTheme(theme);
    this.emitStateChange();
  }

  /** Shows the light board or the dark one, as a link asks, and leaves the reader's own choice as it is. */
  displayTheme(theme: BoardLight): void {
    if (this.theme === theme) return;
    this.takeLight(theme);
    this.draw();
  }

  private takeLight(theme: BoardLight): void {
    this.theme = theme;
    this.world.dataset.theme = theme;
    syncWorldSky(theme);
    this.syncButtons();
    this.onThemeChange?.(this.theme);
  }

  /** Whether resting connections on this board are shown (`true`) or revealed interactively (`false`). */
  showsConnections(): boolean {
    return this.showConnections;
  }

  private setConnectionVisibility(value: boolean): void {
    this.showConnections = value;
    this.world.dataset.connections = value ? "on" : "off";
  }

  /** Refresh just the wires and their controls, preserving the open panel, held pins, camera and preferences. */
  displayConnections(value: boolean): void {
    if (this.showConnections === value) return;
    this.setConnectionVisibility(value);
    this.syncButtons();
    this.applyHover();
  }

  /** The viewer chose Show connections on this board. */
  setConnections(value: boolean): void {
    this.rememberConnections(value);
    this.displayConnections(value);
    this.emitStateChange();
  }

  /**
   * Puts every piece back where the board's Layout rests it, keeping where they stood; or, pressed again before any
   * piece is moved, puts them back there. An act is undone by repeating it, as a second click releases a pin
   * (2026-11-18: the reset threw every position away at once, saved, with no way back). Nothing moved, nothing to reset.
   */
  resetLayout(): void {
    if (this.beforeReset) {
      this.positions = this.beforeReset;
      this.beforeReset = null;
    } else {
      const atRest = [...this.positions].every(([name, [x, y]]) => {
        const [rx, ry] = this.restPositions.get(name) ?? [x, y];
        return Math.abs(x - rx) < 1e-6 && Math.abs(y - ry) < 1e-6;
      });
      if (atRest) {
        return;
      }
      this.beforeReset = this.positions;
      this.positions = new Map(this.restPositions);
    }
    this.savePositions();
    this.syncButtons();
    this.draw();
  }

  /** A piece was moved: what a reset discarded is gone for good, and the control resets again. */
  private forgetReset(): void {
    if (this.beforeReset) {
      this.beforeReset = null;
      this.syncButtons();
    }
  }

  /** The board text with its Layout replaced by where the pieces sit now. */
  boardText(): string {
    const layout = this.fullModel.pieces.map((piece) => {
      const [x, y] = pixelsToUnits(this.positions.get(piece.name) ?? [0, 0]);
      return { name: piece.name, x, y };
    });
    return renderBoard({ ...this.board, layout });
  }

  private saveBoard(): void {
    const text = this.boardText();
    const blob = new Blob([text], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = this.boardPath.split("/").pop() ?? "board.md";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private async copyExternalUrl(url: string, button: HTMLButtonElement): Promise<void> {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const input = document.createElement("textarea");
        input.value = url;
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        copied = document.execCommand("copy");
        input.remove();
      } catch {
        copied = false;
      }
    }
    if (copied) {
      button.classList.add("copied");
      button.innerHTML = COPIED_URL_ICON;
      this.status.textContent = "Copied link URL.";
      window.setTimeout(() => {
        if (button.isConnected) {
          button.classList.remove("copied");
          button.innerHTML = COPY_URL_ICON;
        }
      }, 1400);
    }
  }

  private writeCrumbs(onReadBoard?: () => void): void {
    const n = this.fullModel.pieces.length;
    const r = this.fullModel.regions.length;
    const parts = [`${n} system${n === 1 ? "" : "s"}`];
    if (r) {
      parts.push(`${r} region${r === 1 ? "" : "s"}`);
    }
    if (this.fullModel.crossings.length) {
      parts.push(`${this.fullModel.crossings.length} crossing${this.fullModel.crossings.length === 1 ? "" : "s"}`);
    }
    if (onReadBoard) {
      const book = iconButton(`Read ${this.fullModel.title}`, '<path d="M12 6C9 4 6 4 2 4v15q5 0 10 2q5-2 10-2V4c-4 0-7 0-10 2Zm0 0v15"/>');
      book.title = `Read ${this.fullModel.title} · ${parts.join(", ")}`;
      book.dataset.docPath = this.boardPath;
      book.className = "frame-board-book";
      book.addEventListener("click", () => {
        this.hideTooltip();
        onReadBoard();
      });
      this.bookButton = book;
      if (this.onBoardBook) {
        this.onBoardBook(book);
      } else {
        this.crumbs.append(book);
      }
    } else if (!this.onBoardBook) {
      element("b", "", this.crumbs, this.fullModel.title);
    }
    if (this.fullModel.issues.length) {
      const count = this.fullModel.issues.length;
      const issues = element("a", "w-wanting", this.crumbs, `${count} board ${count === 1 ? "issue" : "issues"}`);
      issues.href = "#";
      issues.addEventListener("click", (event) => {
        event.preventDefault();
        this.toggleHelp(true);
      });
    }
    this.sliceChip = element("span", "world-slice-chip", this.crumbs);
    this.sliceChip.hidden = true;
    element("span", "world-slice-count", this.sliceChip);
    const dirs = element("span", "world-slice-dirs", this.sliceChip);
    dirs.setAttribute("role", "group");
    dirs.setAttribute("aria-label", "Filter direction");
    for (const [dir, label] of [
      ["only", "Only"],
      ["both", "Both"],
      ["uses", "Uses"],
      ["usedBy", "Used by"]
    ] as const) {
      const btn = element("button", "world-slice-dir", dirs, label);
      btn.type = "button";
      btn.dataset.sliceDir = dir;
      btn.setAttribute("aria-pressed", "false");
      btn.addEventListener("click", () => {
        if (!this.activeSlice) return;
        this.hideTooltip();
        this.setSlice({ of: [...this.activeSlice.of], show: dir });
      });
    }
    const resetSlice = element("button", "world-slice-reset", this.sliceChip, "Show all");
    resetSlice.type = "button";
    resetSlice.title = "Show every system on this board";
    resetSlice.addEventListener("click", () => {
      this.hideTooltip();
      this.setSlice(null);
    });
    this.syncSliceChip();
  }

  // ==========================================================================
  // Help
  // ==========================================================================

  private saveBoardHint(): string {
    return this.moreMenu.querySelector("[data-act=save]") ? " Save board downloads a new board file with the updated positions." : "";
  }

  private writeHelp(): void {
    const issues = this.model.issues.length ? `<h4>Board issues</h4><p>Issues found while matching this board against the scan.</p><ul class="w-wanting-list">${this.model.issues.map((issue) => `<li>${escapeHtml(issue)}</li>`).join("")}</ul>` : "";
    this.help.innerHTML = `<h3>World Map</h3><p>Each system on the board can represent an application, service, database, or site. A black piece is there, and this scan has not read what is inside. A clear piece is only proposed. Click one for its facts. A tinted region groups the systems inside it.</p>${issues}
<h4>Doors and wires</h4><p><i class="offers" style="border-color:var(--w-offers)"></i><b>offers</b>, <i style="border-color:var(--w-uses)"></i><b>uses</b>, as inside a system. A dot marks the using end of a code dependency on the ground. A still dashed wire is a connection declared on the board, and a clear one is only proposed. A warm sleeve marks a crossing. A reference alone cannot tell us what ran. A dashed door with a short stub marks an unmatched reference or an unused endpoint.</p>
<h4>Show connections</h4><p><b>Show connections</b> toggles resting wires, dependency lines, and crossings without moving anything on the board. Off keeps the board quiet and marks the button with a dot while connections stay hidden; hovering, focusing, or pinning a system reveals its own, and <b>Built on</b> still lays out shared packages and references.</p>
<h4>Dependencies</h4><p>Dotted lines join systems whose files refer to one another. Longer dashes on the ground mark dependencies declared on the board. Dots alternating with dashes join files through tests or samples. The strands underneath include packages named in manifests. <b>Built on</b> lays out what two or more systems share.</p>
<h4>Pinned trail</h4><p>Click a system to pin it and hop across neighbours by clicking another system or following pills in its panel—earlier hops stay gently visible beneath the active hop. Click the active pinned item again to unpin it, or press <kbd>Esc</kbd> / click Clear all to release every pin.</p>
<h4>Inside a system</h4><p>Double-click a system or click <b>Open</b> in its pinned panel to enter the Local Map. Double-click a door, or click <b>Open</b> in its panel, to enter the 2D Local Map in <b>Flow</b> pinned straight to that doorway's symbol. Back or the top bar returns to the World Map.</p>
<h4>Moving around</h4><p>Drag to pan. Right-drag or <kbd>Shift</kbd>-drag to orbit around the point under your pointer. Wheel to zoom. Drag a system to move it.${this.saveBoardHint()}</p>
<p><kbd>Q</kbd> <kbd>E</kbd> turn · <kbd>T</kbd> top-down · <kbd>F</kbd> fit · <kbd>U</kbd> built on · <kbd>G</kbd> snap · <kbd>D</kbd> dark · <kbd>R</kbd> reset, and again to put back · <kbd>Esc</kbd> let go</p><p>The keys work while the board has the keyboard: click it, or <kbd>Tab</kbd> to it.</p>`;
  }

    /** Opens or closes the help panel. */
  toggleHelp(value?: boolean): void {
    const on = value === undefined ? !this.help.classList.contains("on") : value;
    this.help.classList.toggle("on", on);
    this.helpButton.classList.toggle("on", on);
    this.helpButton.setAttribute("aria-expanded", String(on));
    if (on) {
      this.toggleMoreMenu(false);
      this.hideTooltip();
    }
  }

  // ==========================================================================
  // The window's handle, for tests and screenshots
  // ==========================================================================

  /** What a test or a screenshot script may drive. */
  get api(): WorldMapApi {
    return {
      ready: true,
      instant: (value) => { this.instant = value; },
      rotate: (quarters = 1) => this.rotateBy((quarters * Math.PI) / 2),
      tilt: () => this.topDown(),
      orbit: (azimuthDegrees, elevationDegrees, ms) => this.orbitTo((azimuthDegrees * Math.PI) / 180, (elevationDegrees * Math.PI) / 180, ms),
      under: (value) => this.setUnder(value),
      connections: (value) => this.setConnections(value),
      snap: (value) => this.setSnap(value),
      theme: (theme) => this.setTheme(theme),
      help: (value) => this.toggleHelp(value),
      hover: (kind, id) => {
        const { width, height } = this.viewport();
        this.hover = kind ? { kind, id: id ?? "" } : null;
        this.lastPointer = [width * 0.5, height * 0.42];
        this.applyHover();
      },
      pin: (kind, id) => {
        const { width, height } = this.viewport();
        this.lastPointer = [width * 0.55, height * 0.4];
        this.pin({ kind, id });
      },
      unpin: () => this.unpin(),
      clearAllPins: () => this.clearAllPins(),
      exportSvgForPrint: () => this.exportSvgForPrint(),
      fit: () => this.fit(),
      zoom: (k) => { const { width, height } = this.viewport(); this.zoomBy(k / this.screen.k, width / 2, height / 2); return this.screen.k; },
      move: (name, x, y) => { if (this.positions.has(name)) { this.positions.set(name, unitsToPixels([x, y])); this.forgetReset(); this.savePositions(); this.draw(); } },
      reset: () => this.resetLayout(),
      boardText: () => this.boardText(),
      setSlice: (slice) => this.setSlice(slice),
      getSlice: () => this.getSlice(),
      sliceSummary: () => this.sliceResult
        ? {
          shownCount: this.sliceResult.shownCount,
          totalCount: this.sliceResult.totalCount,
          hiddenCount: this.sliceResult.hiddenCount,
          boundaryCount: this.sliceResult.boundaryRoads.length
        }
        : null,
      lodBand: () => this.lodBand,
      state: () => ({ theta: this.camera.theta, phi: this.camera.phi, k: this.screen.k, lodBand: this.lodBand, slice: this.getSlice(), under: this.under, connections: this.showConnections, snap: this.snap, theme: this.theme, hover: this.hover, pinned: this.pinned, pins: [...this.pins], positions: Object.fromEntries([...this.positions].map(([name, pixels]) => [name, pixelsToUnits(pixels)])) }),
      pieces: () => this.model.pieces.map((piece) => piece.name),
      roads: () => this.model.roads.map((road) => road.id),
      doors: () => this.doors.map((door) => door.key),
      ghostGroupCount: (key) => this.doors.find((door) => door.key === key)?.ghosts?.length,
      tokens: () => this.model.tokens.map((token) => token.key),
      screenPointOf: (name) => {
        const placed = this.place(name);
        const p = toScreen(this.screen, project(this.camera, this.pivot, placed.cx, placed.cy, placed.z0 + placed.h / 2));
        return [p[0] + this.svgLeft(), p[1] + this.svgTop()];
      },
      doorPointOf: (key) => {
        const door = this.doors.find((candidate) => candidate.key === key);
        if (!door) {
          return null;
        }
        return screenPointOf3D(this.camera, this.pivot, this.screen, door.anchor.p, [this.svgLeft(), this.svgTop()]);
      },
      getDoorPortalFrame: (key) => this.getDoorPortalFrame(key),
      lidCorners: (name) => {
        this.flush();
        const left = this.svgLeft();
        const top = this.svgTop();
        return this.lidCorners(name).map(([x, y]) => [x + left, y + top]);
      },
      pointInLid: (name, sx, sy) => pointInPolygon(this.lidCorners(name), [sx, sy]),
      enter: (name) => this.enter(name),
      enterDoor: (key) => this.enterDoor(key)
    };
  }
}

/** How often the board is drawn afresh while it is turned round a room, in milliseconds. */
const REDRAW_MS = 110;

/** How another view shows the inside of a building, for the board that lies round it. */
export interface InsideView extends FloorSeen {
  /** The building's name, or none for the inside of everything on the board. */
  piece: string;
  /** How far the building stands open, from 0, closed as on the board, to 1, its inside alone. */
  open: number;
}

/** The handle a test or a screenshot script drives, at `window.__worldMap`. */
export interface WorldMapApi {
  ready: boolean;
  instant: (value: boolean) => void;
  rotate: (quarters?: number) => Promise<void>;
  tilt: () => Promise<void>;
  orbit: (azimuthDegrees: number, elevationDegrees: number, ms?: number) => Promise<void>;
  under: (value: boolean) => void;
  /** Toggles resting connections on or off without moving pieces. */
  connections: (value: boolean) => void;
  snap: (value: boolean) => void;
  theme: (theme: "light" | "dark") => void;
  help: (value?: boolean) => void;
  hover: (kind: Hover["kind"] | null, id?: string) => void;
  pin: (kind: Hover["kind"], id: string) => void;
  unpin: () => void;
  /** Clears every held World Map pin cleanly in one call. */
  clearAllPins: () => void;
  /** Returns a standalone print-ready SVG snapshot of the current World Map view and optional filter summary. */
  exportSvgForPrint: () => WorldMapPrintExport | null;
  fit: () => void;
  zoom: (k: number) => number;
  move: (name: string, x: number, y: number) => void;
  reset: () => void;
  boardText: () => string;
  /** Derives and displays a subset of the board, or restores the full board when `null`. */
  setSlice: (slice: WorldSlice | null) => void;
  /** Returns the active derived World Map slice, or `null` when showing the full board. */
  getSlice: () => WorldSlice | null;
  /** Counts for the active derived slice, or `null` when unsliced. */
  sliceSummary: () => { shownCount: number; totalCount: number; hiddenCount: number; boundaryCount: number } | null;
  /** Active continuous semantic zoom LOD band (`L0`–`L3`). */
  lodBand: () => WorldZoomLodBand;
  state: () => { theta: number; phi: number; k: number; lodBand: WorldZoomLodBand; slice: WorldSlice | null; under: boolean; connections: boolean; snap: boolean; theme: string; hover: Hover | null; pinned: Hover | null; pins: Hover[]; positions: Record<string, Point2> };
  pieces: () => string[];
  roads: () => string[];
  doors: () => string[];
  /** Distinct unmatched-reference count for a grouped wall door key, or `undefined` if not a grouped stub. */
  ghostGroupCount: (key: string) => number | undefined;
  tokens: () => string[];
  screenPointOf: (name: string) => Point2;
  /** Screen coordinates of a drawn door port by its key, or `null` if absent. */
  doorPointOf: (key: string) => Point2 | null;
  /** Where a door stands on the screen, for the way in through it, or `null` if absent. */
  getDoorPortalFrame: (key: string) => DoorPortalFrame | null;
  /** Exact viewport/client CSS-pixel corners of a piece's top lid (matching `screenPointOf` and `getDoorPortalFrame`). */
  lidCorners: (name: string) => Point2[];
  /** Whether an SVG-local point `(sx, sy)` lies inside a piece's top lid polygon. */
  pointInLid: (name: string, sx: number, sy: number) => boolean;
  enter: (name: string) => void;
  /** Enters a door by its key into the 2D Local Map, pinned to its symbol. */
  enterDoor: (key: string) => void;
}

// ============================================================================
// Helpers
// ============================================================================

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent?: Element, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (text !== undefined) {
    node.textContent = text;
  }
  parent?.appendChild(node);
  return node;
}

/** Whether a key pressed here types into a field of any kind, where a letter is the person's and never a command. */
function isField(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || target.closest("input, textarea, select") !== null);
}

function svgElement(tag: string, attributes: Record<string, string | number>, parent?: Element): SVGElement {
  const node = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attributes)) {
    if (value !== "") {
      node.setAttribute(key, String(value));
    }
  }
  parent?.appendChild(node);
  return node;
}

function referenceCount(road: WorldRoad): string {
  return `${road.count} reference${road.count === 1 ? "" : "s"}`;
}

function declarationDetail({ door, over }: WorldRoad | WorldCrossing): string {
  return [door?.name, over && `over ${over}`].filter(Boolean).join(" · ") || "connection";
}

function basename(path: string): string {
  return path.split("/").pop() ?? path;
}

/** The board by day or by night. */
export type BoardLight = "light" | "dark";

/** LocalStorage key persisting the World Map's light/dark sky board theme. */
export const WORLD_THEME_STORAGE_KEY = "live-docs.world.theme";

/** Reads the remembered World Map sky theme (`"light"` daytime default, or `"dark"` moonlit board). */
export function readStoredWorldTheme(): BoardLight {
  try {
    return window.localStorage.getItem(WORLD_THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

/** The board's light as the page shows it now: the reader's own, or a link's. */
export function shownWorldTheme(): BoardLight {
  return typeof document !== "undefined" && document.documentElement.dataset.worldSky === "dark" ? "dark" : "light";
}

/** Synchronizes `html[data-world-sky]` so 2D doorway sunlight/moonlight tracks the World Map's sky across deep zoom. */
export function syncWorldSky(theme: BoardLight): void {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.worldSky = theme;
  }
}

