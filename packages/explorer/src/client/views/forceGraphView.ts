/**
 * Force Graph View
 *
 * Renders the 3D force-directed graph view for the Live Documentation Explorer using
 * direct instance buffers. Supports Related Documentation overlay nodes when enabled.
 *
 * Since 2026-10-31 the picture is discovered rather than shown whole (the
 * owner's direction): it holds what a person asked about, the tuning's hops of
 * connections around it with the last hop dimmed as the frontier, and, since
 * 2026-11-02, the seed of every group the hops do not reach, dimmed too, so
 * that no island is more than a click away; a click on a sphere pins it, and
 * the pinned file is asked about, so the picture grows from it, and a second
 * click takes back that pin alone, the subject staying the subject (2026-11-27).
 * With nothing asked about, the layout's start is shown
 * (`forceGraphScope.ts`): in Flow the archipelago, every group's seed
 * and nothing grown; in Structure the root with its children. The whole
 * picture is the root opened, the Whole toggle of the toolbar. Names stand at
 * rest only beside what was asked about and the hovered sphere; the rest are
 * named when their sphere draws at the tuning's `nameAt` (the owner, 2026-11-02:
 * "until _the very last second_"). While a moment of the history is shown, the
 * files the step changed glow or the rest dim, by the tuning; since 2026-11-11
 * inside the wrappers too, each change at the innermost thing drawn for it: a
 * dot, or the veiled bubble or skin that holds it (`emphasizeBodies`); since
 * 2026-11-19 what was asked about, a pin or the subject, is never dimmed by it.
 *
 * While the map builds (2026-11-15, the owner's decision), a body packing, the
 * reveal bringing spheres in, a perspective change or the camera's framing
 * flight that goes with them, its nodes take no hover and no click, a press is
 * dropped, and the container's `data-building` says so to the stylesheet; a
 * pointer that has not moved since building began starts nothing until its
 * first move (`forceGraphBuilding.ts`). `aria-busy` still says the settle.
 *
 * Two layouts share the renderer (2026-10-14): in the connections layout the
 * documented references pull and are drawn; in the structure layout every file
 * hangs from its directory's hub and the references pull nothing, drawn only
 * for the hovered file or hub, the retained files and a path. Retention and
 * hover decide which parts of either picture receive attention.
 *
 * Since 2026-10-18 the view can show a moment of the history in place of
 * today's docs (the change-over-time plan's C4): the moment's snapshot is the
 * data, its renames re-key the cached spheres and lines so that a renamed file
 * or hub keeps its object under its new id, today's pins, subject and open
 * directories are read where they stand at that moment, and the step is fed
 * through the one update path at the energy asked, zero while a thumb drags.
 *
 * Since 2026-11-22, a trial for the owner's eye (Tuning's Scan Growth, off by default): the view can be fed today's
 * graph cut to the files a scan has finished so far, step after step through the same update path, so that the picture
 * fills while a person watches and explores (`scanGrowth.ts`, `scanGrowthPlay.ts`). While it is fed so the building
 * rule is suspended: the nodes take hover and press throughout, since the owner asked to explore during a scan of a
 * minute or more, where the rule was made for a transition of a few seconds.
 */

import { forceSimulation } from "d3-force-3d";
import { Matrix4, PerspectiveCamera, Vector3, type Camera } from "three";

import type { RelatedDocLink } from "../../shared/staticExplorerData";
import type {
  ExplorerGraphPayload,
  ExplorerLinkPayload,
  ExplorerNodePayload
} from "../../shared/types";
import { requireElement, whenHeld } from "../dom";
import { isDocumentArchetypeLike } from "../graph-helpers";
import type { HistoryChanges, HistoryMoment } from "../history/moment";
import { composedRenames, hasRenames, NO_RENAMES, rekeyedCaches, renamedId, type Renames } from "../history/rekey";
import { layoutSettingsOf } from "../layout-presets";
import { formatNestedRepoStatus, indexNestedReposByPath, nestedRepoGlyphMarkup, type NestedRepository } from "../nested-repos";
import { activePalette, channels, groundKey, marblesDrawn, rgba, whenPaletteChanges, type Colour } from "../palette";
import { CENTRE_ICON, DIRECTORY_ICON, FILE_ICON, iconButton, MORE_ICON, PIN_ICON } from "../panels/icon-button";
import { createItemMenu } from "../panels/item-menu";
import { renderSpatialLegend } from "../panels/spatial-legend";
import { CHAMBER_STYLE_CHOICES, fileAllowedByFilters, FLOW_POLARITIES, isShowConnectionsEnabled, type ChamberStyleChoice, type DocCoverageMap, type ExplorerState, type ForceGraphTuning, type TestCoverageMap } from "../types";
import { marbleCounts, marbleOf, marbleTint, spatialNodeStyle, veiledBagTint, type Marble, type MarbleCounts } from "./forceGraphAppearance";
import { backingFacts, legendBacking, sphereBacking, type SphereBacking } from "./forceGraphBackingMarks";
import { overviewRadius, SPATIAL_RING_OUTER_RADIUS, type FocusedWireEndpoint, type SpatialPeekWire, type SpatialWrapperUnit } from "./forceGraphBatches";
import { buildingPhase, isInterveningPinChange, matchesRapidInspect, nextBuilding, nodePointer, NOT_BUILDING, shouldClearLastPinnedOnPointerEnd, type Building, type LastPinnedFile } from "./forceGraphBuilding";
import {
  applyOrbitPreservingDrift,
  clearLandingSightlines,
  cornerPanelInsets,
  cursorWheelZoomCamera,
  cursorZoomPoint,
  dampedFollowAlpha,
  focusedCameraPosition,
  frameCameraSpheres,
  middleSeen,
  towardWhole,
  slideFromUnder,
  stepBackFactor,
  orbitCameraBy,
  panCameraBy,
  screenAnchorTranslation,
  SIGHTLINE_MAX_BODIES,
  SIGHTLINE_MAX_EDGES,
  subjectCentroid,
  wheelZoomCamera,
  type CameraPoint,
  type CameraSphere,
  type SightlineBody,
  type SightlineEdge
} from "./forceGraphCamera";
import { cloudDensity, usersOf, type Leaning } from "./forceGraphClouds";
import { directoryNodeId, labelNamesOf, spatialGraphOf, type SpatialGraphData, type SpatialGraphNode, type SpatialLinkKind } from "./forceGraphData";
import { documentsBesideAsked } from "./forceGraphDocuments";
import { bodyChanges, deletionHomes, emphasizedSkin, emphasizedSphere, emphasizedUnits, emphasizedWireAlpha, glows, pairKey, rimmed } from "./forceGraphEmphasis";
import {
  ASKED_NAME,
  advanceSpatialLabelGesture,
  beginSpatialLabelGesture,
  disambiguateFlowClusterNames,
  dockSpatialAccessory,
  executePeekedFilePress,
  fallbackSpatialLabelBox,
  flowClusterLandmarkTooltip,
  INTERIOR_PEEK_ENTER_PX,
  INTERIOR_PEEK_EXIT_PX,
  isMixedFlowCluster,
  isPeekHoverDwellReady,
  isPeekInspectionKeptInPlace,
  LARGE_BODY_INTERIOR_LABEL_RADIUS_PX,
  pickNearestProjectedNode,
  placeSpatialLabels,
  PEEK_WIRE_HOVER_REST_MS,
  resolveActivePeekTarget,
  resolvePeekWires,
  resolveSpatialLabelClick,
  resolveSpatialLabelRightUp,
  segmentIntersectsBox,
  SPATIAL_LABEL_GAP,
  spatialLabelAttention,
  updatePeekingShells,
  updatePeekZoomGate,
  type LabelBox,
  type PeekedFileSelection,
  type ProjectedHitCandidate,
  type ProjectedWireSegment,
  type SpatialDockedAccessory,
  type SpatialLabel,
  type SpatialLabelBody,
  type SpatialLabelGesture
} from "./forceGraphLabels";
import { ARRIVED_PACE, FILTER_RETURN_STEPS, FilterPoseCache, linkPulls, motionForce, motionFrameBudget, placeNewSpheres, spatialNodeRadius, symbolCountOf, type MemberLift, type MotionForce, type MotionStart, type Placed, type SpatialNodeWeights } from "./forceGraphLayout";
import { externalDoorwayOpeningCount, hasServedOpening } from "./forceGraphLighting";
import { collectMembraneGroups, openMembranePads } from "./forceGraphMembranes";
import { aggregateShellPolarities, computeFilePolarities, FLOW_POLARITY_PRESETS, type SpatialNodePolarity } from "./forceGraphPolarity";
import { SPATIAL_DRAG_SLOP, SpatialRenderer } from "./forceGraphRenderer";
import { nextRevealCount, REVEAL, revealCorresponding, revealLayers } from "./forceGraphReveal";
import { canExpandConnected, componentLandmarks, componentMembers, connectedNeighbours, defaultHops, directoryHubOf, discoveredDirectoryMembers, emergentCommunities, isCommunityShellId, isConnectionsReferenceVisibleAtRest, mostConnectedFirst, pinnedDirectories, spatialScope, startHops, startOf, structureSeeds, wiresFromAsked, withoutUnreachedSeeds, type EmergentCommunityShell } from "./forceGraphScope";
import { allocatePictureUnits, bodySteps, communityBodySteps, communityPicture, innerChamberSdf, poppedAfter, releaseOf, shellId, shellPicture, structureCells, structureSpokes, type BodyBuilding, type BodyFlowEdge, type CommunityShell, type DirectoryShell, type PictureBodyAllocation, type Spoke,
  type StructureCell } from "./forceGraphShells";
import { shownPlaces, visiblyMoved, type ShownPlaces } from "./forceGraphShown";
import { spatialSizeScale } from "./forceGraphSizing";
import { BURST, burstProgress, hullExit, ringedSpheres, wrappedSeeds, wrapperHull, type BodyUnit, type GroupShape, type WrapperHull } from "./forceGraphWrappers";
import { parentDirectory } from "./localView/directory-bands";
import { under } from "./localView/directory-state";
import type { FloorSeen } from "./passage";
import { capturedSphereScreenRadius } from "./perspectiveGeometry";
import type { ForceScene, SceneFile } from "./perspectiveTransition";
import { getVisibleConnections, EMPTY_PIN_SET, type PinSet } from "./pin-state";
import { NO_REST, onTheWay, restAt, restedOn, WAY_SLACK, type PointerRest, type RestBox, type RestPoint } from "./pointerRest";
import type { ChamberShape } from "./roomLight";
import { wheelPixels } from "./wheel";

/**
 * Target milliseconds for the physics part of a frame once the first picture is on screen. A tick that needs more is
 * taken in parts across frames. Drawing and input have their own costs: this target alone is not a frame-time guarantee.
 */
const FRAME_BUDGET = 10;
/**
 * Target milliseconds a frame spends building the wrappers' hulls waiting to be drawn, at least one a frame (2026-11-05):
 * a hull costs one to three milliseconds, and this repository's first pinned picture asks for fifty at once.
 */
const WRAPPER_BUDGET = 8;

/**
 * Target milliseconds the frame that names new bodies spends packing them, and each frame after it while the picture
 * waits for the rest (2026-11-07, third round): a body's size is its node's in the field, so the picture that holds it
 * waits until it is packed, the page drawing meanwhile, rather than stalling one frame for the T3 sample's 722 bodies,
 * one to two seconds; a frame packs at least one bubble. Since the picture is built only once every body is packed,
 * how the packing is spread over frames changes nothing of the picture or its motion, only when it begins.
 */
const PACKING_BUDGET = 24;
/** How many times as far as shows what is in a room the camera may stand for its floor to be seen too. */
const ROOM_BACK = 1.35;
/** The nearest the camera comes by itself to what was pressed, as a share of how far it stood. */
const COMES_NEARER = .1;
/** The most things a picture may hold for every name in it to be said at rest, where they find room. */
const NAMED_WHOLE = 24;
/** The slice of the page's time that a picture made while another view is shown takes at once. */
const PREPARING_SLICE = 12;
/** A sphere of this radius can be told from the others in a crowd, and coming nearer leads into it. */
const OPENS_PX = 8;

/**
 * A requested folder is bright at rest. Preview it first if it appears inside every
 * nearer shell. Compare the angular bounds of the hulls from this camera, since two
 * unrelated folders can line up. Only actual triangle hits can enter the menu.
 */
export function shellPickerOrder(
  hits: readonly string[], pinned: ReadonlySet<string>, eye: CameraPoint,
  bounds: (id: string) => CameraSphere | undefined
): readonly string[] {
  const bright = hits.filter(id => pinned.has(id));
  if (bright.length !== 1 || bright[0] === hits[0]) return hits;
  const projection = (id: string) => {
    const sphere = bounds(id);
    if (!sphere) return;
    const direction = new Vector3().copy(sphere.center).sub(eye);
    const distance = direction.length();
    if (!(sphere.radius > 0 && distance > sphere.radius && Number.isFinite(distance))) return;
    return { direction, halfAngle: Math.asin(sphere.radius / distance) };
  };
  const inner = projection(bright[0]);
  if (!inner) return hits;
  for (const id of hits) {
    if (id === bright[0]) break;
    const outer = projection(id);
    if (!outer || inner.direction.angleTo(outer.direction) + inner.halfAngle >= outer.halfAngle) return hits;
  }
  return [bright[0], ...hits.filter(id => id !== bright[0])];
}

/** Placement side of the out-of-flow `.force-graph-action-note` relative to `.force-graph-actions`. */
export type ActionNoteSide = "right" | "left" | "below" | "above";

const ACTION_NOTE_ORDERS: Readonly<Record<ActionNoteSide, readonly ActionNoteSide[]>> = {
  right: ["right", "below", "above", "left"],
  left: ["left", "below", "above", "right"],
  above: ["above", "right", "left", "below"],
  below: ["below", "right", "left", "above"]
};

function rectOverlapArea(a: LabelBox, b: LabelBox): number {
  return Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
    * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
}

/**
 * Choose the side and cross-axis clamp shift for `.force-graph-action-note` beside `strip` from a single measurement
 * of its size, minimizing viewport overflow first, then obstacle overlap, breaking ties outward from `preferred`.
 */
export function chooseActionNotePlacement(
  strip: LabelBox,
  note: { readonly width: number; readonly height: number },
  viewport: { readonly width: number; readonly height: number },
  obstacles: readonly LabelBox[],
  preferred: ActionNoteSide,
  gap = 6,
  margin = 8
): { side: ActionNoteSide; shiftX: number; shiftY: number } {
  const safeW = Math.max(0, viewport.width - 2 * margin);
  const safeH = Math.max(0, viewport.height - 2 * margin);
  const area = note.width * note.height;
  let best = { side: preferred, shiftX: 0, shiftY: 0, overflow: Number.POSITIVE_INFINITY, overlap: Number.POSITIVE_INFINITY };
  for (const side of ACTION_NOTE_ORDERS[preferred]) {
    let rawX: number;
    let rawY: number;
    let shiftX = 0;
    let shiftY = 0;
    if (side === "right" || side === "left") {
      rawX = side === "right" ? strip.x + strip.width + gap : strip.x - gap - note.width;
      rawY = strip.y + strip.height / 2 - note.height / 2;
      const clampedY = Math.max(margin, Math.min(margin + Math.max(0, safeH - note.height), rawY));
      shiftY = clampedY - rawY;
    } else {
      rawX = strip.x + strip.width / 2 - note.width / 2;
      rawY = side === "above" ? strip.y - gap - note.height : strip.y + strip.height + gap;
      const clampedX = Math.max(margin, Math.min(margin + Math.max(0, safeW - note.width), rawX));
      shiftX = clampedX - rawX;
    }
    const box: LabelBox = { x: rawX + shiftX, y: rawY + shiftY, width: note.width, height: note.height };
    const insideW = Math.max(0, Math.min(box.x + box.width, viewport.width - margin) - Math.max(box.x, margin));
    const insideH = Math.max(0, Math.min(box.y + box.height, viewport.height - margin) - Math.max(box.y, margin));
    const overflow = Math.max(0, area - insideW * insideH);
    let overlap = 0;
    for (const obstacle of obstacles) overlap += rectOverlapArea(box, obstacle);
    if (overflow < best.overflow || (overflow === best.overflow && overlap < best.overlap)) {
      best = { side, shiftX, shiftY, overflow, overlap };
      if (overflow === 0 && overlap === 0) break;
    }
  }
  return { side: best.side, shiftX: best.shiftX, shiftY: best.shiftY };
}

/** Keep the choice beside the press and clear of the names it offers, even at the edge of the map. */
export function shellPickerPosition(
  press: { x: number; y: number }, size: { width: number; height: number },
  viewport: { width: number; height: number }, labels: readonly LabelBox[]
): { x: number; y: number } {
  const menu = { ...press, width: size.width, height: size.height, id: "picker", priority: 1, radius: 56 };
  const obstacles = [...labels, { x: press.x - 12, y: press.y - 12, width: 24, height: 24 }];
  // Prefer the side, leaving the contents above and below the press exposed.
  const preferred = new Map([[menu.id, 2]]);
  for (let radius = menu.radius; radius < Math.max(viewport.width, viewport.height); radius += 32) {
    const spot = placeSpatialLabels([{ ...menu, radius }], viewport, obstacles, preferred).get(menu.id);
    if (spot) return spot;
  }
  return fallbackSpatialLabelBox(menu, viewport, obstacles) ?? { x: 8, y: 8 };
}

/** The pin's glyph a pinned file's name carries (2026-11-27), the application's own drawing, hidden from assistive technology, which hears `aria-pressed`. */
function pinGlyph(): HTMLSpanElement {
  const glyph = document.createElement("span");
  glyph.className = "force-graph-pin";
  glyph.setAttribute("aria-hidden", "true");
  glyph.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${PIN_ICON}</svg>`;
  return glyph;
}

/** Compact connections glyph prepended on mixed Flow community pills so they read apart from pure folder containment. */
function communityGlyph(): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "force-graph-community-glyph");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("width", "12");
  svg.setAttribute("height", "12");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `<circle cx="3.5" cy="8" r="2" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="12.5" cy="4" r="2" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="12.5" cy="12" r="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.3 7.2 10.7 4.8M5.3 8.8 10.7 11.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>`;
  return svg;
}

  /** Compact reader cue glyph beside a packed interior filename so reading in place reads apart from pinning a free sphere. */
function readerGlyph(): HTMLSpanElement {
  const glyph = document.createElement("span");
  glyph.className = "force-graph-peek-doc";
  glyph.setAttribute("aria-hidden", "true");
  glyph.style.cssText = "display:inline-block;flex:0 0 auto;width:11px;height:11px;margin-right:4px;vertical-align:-1px;opacity:0.72;pointer-events:none;";
  glyph.innerHTML = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="display:block;width:100%;height:100%;pointer-events:none"><path d="M3.5 2.25h6l3 3v8.5a.75.75 0 0 1-.75.75h-8.25a.75.75 0 0 1-.75-.75V3a.75.75 0 0 1 .75-.75Z"/><path d="M9.5 2.25v3h3"/><path d="M5.5 8.5h5"/><path d="M5.5 11h3.5"/></svg>`;
  return glyph;
}

/** Linear sRGB hex blend of two active palette colours (defaults to midpoint for reciprocal peek wires). */
function blendRoleColors(a: Colour, b: Colour, t = 0.5): string {
  const k = Math.max(0, Math.min(1, t));
  const [ar, ag, ab] = channels(a);
  const [br, bg, bb] = channels(b);
  const hex = (v: number): string => Math.round(v).toString(16).padStart(2, "0");
  return `#${hex(ar + (br - ar) * k)}${hex(ag + (bg - ag) * k)}${hex(ab + (bb - ab) * k)}`;
}

// ─────────────────────────────────────────────────────────────────────────
// Force Graph Types
// ─────────────────────────────────────────────────────────────────────────

/** A link in the Force Graph between two nodes. */
export interface ForceGraphLink {
  source: string | ForceGraphNode;
  target: string | ForceGraphNode;
  kind: SpatialLinkKind;
  count: number;
  /** The references in which the source uses the target, and those in which the target uses the source. */
  forward: number;
  backward: number;
  /** A structure spoke's rest length from its hub's packing, with Group Wrappers on (2026-11-08). */
  rest?: number;
}

/** A node in the Force Graph, extending the payload with optional archetype. */
export type ForceGraphNode = SpatialGraphNode & {
  overview?: Readonly<{ maxPx: number; baseDist: number }>;
  /** Archetype for Related Documentation nodes */
  archetype?: string;
  x?: number;
  y?: number;
  z?: number;
};

/** Complete data structure for the Force Graph view. */
export interface ForceGraphData {
  nodes: ForceGraphNode[];
  links: ForceGraphLink[];
}


// ─────────────────────────────────────────────────────────────────────────
// Factory
// ─────────────────────────────────────────────────────────────────────────

/**
 * Compute per-file exterior opening counts for a room:
 * 1. Every served opening and runtime entry on each node (`externalDoorwayOpeningCount`, preserving multi-route
 *    controllers such as `GET` + `POST` on `PaymentsController.cs` instead of collapsing them to `1`).
 * 2. When viewing inside a scoped World Map piece room (`hasBoard && roomDirs.length > 0`), outgoing cross-room
 *    calls targeting a served opening outside the room (e.g. `Gateway/Web.config` calling `Hub/App.config`),
 *    deduplicated per external target directory to match the World Map's outgoing door count (`uses:<from>:<to>`).
 */
export function computeRoomDoorwayOpenings(
  nodes: readonly ExplorerNodePayload[],
  roomShape: ChamberShape,
  roomDirs: readonly string[],
  hasBoard: boolean
): Map<string, number> {
  const openings = new Map<string, number>();
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const served = externalDoorwayOpeningCount(n, { roomShape });
    if (served > 0) openings.set(n.id, served);
  }
  if (!hasBoard || roomDirs.length === 0) return openings;

  const byId = new Map<string, ExplorerNodePayload>();
  const insideRoom: ExplorerNodePayload[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    byId.set(n.id, n);
    if (roomDirs.some(dir => under(n.codeRelativePath, dir))) insideRoom.push(n);
  }
  insideRoom.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const seenExternalTargetDirs = new Set<string>();
  for (let i = 0; i < insideRoom.length; i++) {
    const n = insideRoom[i];
    const deps = n.dependencies;
    if (!deps?.length) continue;
    for (let j = 0; j < deps.length; j++) {
      const dep = deps[j];
      if (!dep.resolved || !dep.targetId || dep.kind !== "dependency") continue;
      const target = byId.get(dep.targetId);
      if (!target || target.id === n.id) continue;
      if (roomDirs.some(dir => under(target.codeRelativePath, dir))) continue;
      if (!hasServedOpening(target, true)) continue;
      const targetDir = parentDirectory(target.codeRelativePath) || target.id;
      if (seenExternalTargetDirs.has(targetDir)) continue;
      seenExternalTargetDirs.add(targetDir);
      openings.set(n.id, (openings.get(n.id) ?? 0) + 1);
    }
  }
  return openings;
}

/**
 * Of a scan's openings, those of the systems whose walls one stands in: a door of another system that is in the picture
 * is a window of that system's walls and not of these, so a system without doors is a room without light. With no
 * folders the room is the whole scan.
 */
export function windowsOfRoom(openings: Map<string, number>, nodes: readonly ExplorerNodePayload[], folders: readonly string[]): Map<string, number> {
  if (folders.length === 0) return openings;
  const windows = new Map<string, number>();
  for (const node of nodes) {
    const count = openings.get(node.id);
    if (count && folders.some(folder => under(node.codeRelativePath, folder))) windows.set(node.id, count);
  }
  return windows;
}

/** Exterior World Map destination resolved for a hovered or clicked Terrarium wall doorway. */
export interface WorldDoorExitTarget {
  pieceName: string;
  doorKey?: string;
  label: string;
  /** Optional verbatim endpoint URI or namespace-qualified door identifier shown on a muted second line. */
  detail?: string;
}

/**
 * Format a Terrarium wall-door hover target into a crisp primary line (`piece · shortDoor (+N)`) and an optional
 * muted monospace detail line carrying the verbatim endpoint URI (e.g. `net.tcp://...`) when the raw door name is a
 * full URI or namespace-qualified identifier.
 */
export function formatDoorTooltipParts(pieceName: string, doorName: string, extra: number): { label: string; detail?: string } {
  const trimmed = doorName.trim();
  let shortDoor = trimmed.replace(/^\{[^}]+\}/u, "");
  let detail: string | undefined;
  if (/^[a-z][a-z0-9+.-]*:\/\//iu.test(shortDoor)) {
    detail = trimmed;
    const withoutQuery = shortDoor.split(/[?#]/u, 1)[0].replace(/\/+$/u, "");
    const afterScheme = withoutQuery.replace(/^[a-z][a-z0-9+.-]*:\/\//iu, "");
    const segments = afterScheme.split("/").filter(Boolean);
    shortDoor = segments.length > 1 ? segments[segments.length - 1] : (segments[0] ?? trimmed);
  } else if (shortDoor !== trimmed) {
    detail = trimmed;
  }
  const suffix = extra > 0 ? ` (+${extra})` : "";
  return {
    label: `${pieceName} \u00b7 ${shortDoor}${suffix}`,
    ...(detail ? { detail } : null)
  };
}

/** Options passed to the Force Graph view factory. */
export interface ForceGraphViewOptions {
  rootName?: string;
  state: ExplorerState;
  graphData: ExplorerGraphPayload;
  nodesById: Map<string, ExplorerNodePayload>;
  resolveLinkEndpoint: (endpoint: ExplorerLinkPayload["source"]) => string;
  relatedDocLinks?: RelatedDocLink[];
  /** Whether today's bundle carries a document, so that a past moment's link to one gone since opens nothing. */
  hasBundledDoc?: (docPath: string) => boolean;
  onShowBundledDoc: (docPath: string) => void;
  /**
   * A press on a file: pin it, or on a pinned file take back that pin alone, so that a second press returns to what the
   * first found (2026-11-27); on a file discovered and not pinned, let the discovery go. What it let go of can be held
   * again as it was, a row's pin as that row's, by the function it returns.
   */
  onToggleNode: (nodeId: string) => (() => void) | undefined;
  /** What the pointer or the keyboard is on, for the page's line of names. */
  onPoint?: (what: { file: string } | { directory: string } | null) => void;
  /** Explicit Pin retains even a file already discovered through inspection; Unpin takes back that pin alone. */
  onTogglePin: (nodeId: string) => void;
  /** Open the Evidence Reader for a file inspected in place (optionally preserving its pinned symbol) without altering pins. */
  onInspectNode?: (node: ExplorerNodePayload, symbol?: string) => void;
  /** Optional alias for in-place file inspection when provided by the shell host. */
  onSelectNode?: (node: ExplorerNodePayload, symbol?: string) => void;
  onRecenterNode: (node: ExplorerNodePayload) => void;
  onShowNodeActions: (node: ExplorerNodePayload, symbol: string | undefined, point: { x: number; y: number }, onClose?: () => void) => void;
  onShowDirectoryActions: (directory: string, point: { x: number; y: number }, onClose?: () => void) => void;
  onCentreDirectory: (directory: string) => void;
  /** Toggle local discovery; opening every descendant remains a separate action. */
  onToggleDirectory: (directory: string) => void;
  onOpenDirectory: (directory: string) => void;
  onCloseDirectory: (directory: string) => void;
  /** The drawn path's files as the picture shown names them: a moment's names while a moment is shown, asked over its wires (2026-10-30). */
  getPath?: () => readonly string[] | undefined;
  /** Step along an active FROM/TO path from keyboard or gamepad input (`-1` = previous hop, `1` = next hop). */
  onStepPath?: (delta: -1 | 1) => void;
  /** The system on the World Map a directory belongs to: the shape of its walls, and its folder, whose openings are its windows. */
  worldRoomOfDirectory?: (directory: string) => { shape: ChamberShape; folder: string } | undefined;
  /** Whether the bundle carries a valid World Map board that Terrarium wall doors can step outside to (2026-12-07). */
  hasWorldMap?: () => boolean;
  /** Resolves an exterior World Map door or piece for a Terrarium wall aperture, or `null` when none applies (2026-12-07). */
  resolveWorldDoorExit?: (fileIds: readonly string[], openDirs: readonly string[]) => WorldDoorExitTarget | null;
  /** Steps back outside from a clicked Terrarium wall door to the World Map focused on that door or piece (2026-12-07). */
  onExitToWorldMap?: (target: WorldDoorExitTarget) => void;
  /** The room's floor as it has just been drawn, each frame while the view is shown, nothing where there is no room; whether the view frames it, not a hand; and its longer side in the room's own units. */
  onFloor?: (floor: FloorSeen | null, framed: boolean, side: number) => void;
  /**
   * The wheel comes nearer by so many pixels, the camera standing so near already, 1 where the view frames the picture;
   * and to this file, where one that can be told from the others is under the pointer. Says whether another view takes
   * over from there.
   */
  onNearer?: (nearer: { pixels: number; nearness: number; file: { id: string; at: { x: number; y: number } } | null }) => boolean;
  /** How many files (or documents, in docs-only mode) the picture shows of those the filters allow, and when all file groups are shown, the groups of two or more files and the lone files (2026-11-02, scoped 2026-12-01, docs-only 2026-12-05). */
  onShown?: (shown: number, total: number, groups?: number, alone?: number, kind?: "files" | "documents") => void;
  /** How many file-to-file reference links among currently shown files are not drawn as opaque wires (2026-11-24, extended to 3D Flow C-mode 2026-12-15). */
  onUnshownConnections?: (count: number) => void;
  /** Initial popped 3D directory bubbles restored from the URL (2026-12-01). */
  initialPopped?: ReadonlySet<string>;
  /** Called whenever the user pops or wraps a 3D directory bubble so the URL stays in sync (2026-12-01). */
  onPoppedChange?: (popped: ReadonlySet<string>) => void;
  /**
   * The browser took the 3D map's WebGL context back (`webglcontextlost`: a remote desktop that disconnects, a driver
   * reset, a tab put away), or gave it back (`webglcontextrestored`), 2026-12-04. While it is lost the picture is not
   * shown and takes no press; the page decides where the person stands meanwhile.
   */
  onContextLost?: (lost: boolean) => void;
  /**
   * The tests that use each file and the documentation that backs it, today's: the very maps the 2D cards read their
   * marks from, for the spheres' backing marks (the trial of 2026-11-27, `forceGraphBackingMarks.ts`).
   */
  testCoverage?: TestCoverageMap;
  docCoverage?: DocCoverageMap;
  /** Separately versioned submodules and nested repositories recorded in the scan (omitted when empty). */
  nestedRepositories?: readonly NestedRepository[];
}

/** Public API surface of the Force Graph view. */
export interface ForceGraphViewApi {
  render(): void;
  /** Re-applies connection visibility & dimming in place (Show Connections toggle) with zero physics rerun. */
  refreshConnections(): void;
  /** The picture as it stands, for the turn into the plan; by hand, whatever is asked about motion. */
  captureScene(byHand?: boolean): ForceScene;
  /** Reveal in-scope counterparts before the 2D/3D handoff; changes neither pins nor logical scope. */
  revealForTransition(nodeIds: readonly string[]): void;
  whenReady(): Promise<void>;
  /**
   * Brings a picture to rest and into its frame while another view is shown, for as long as it is wanted, and tells
   * how long it took to draw then; null where it did not get there. It is the picture of what is asked while `asking`
   * runs what it is given. `pause` says how many milliseconds the page has for itself between two slices.
   */
  prepare(wanted: () => boolean, asking?: (render: () => void) => void, pause?: () => number): Promise<number | null>;
  /** Stand the camera where it frames the picture, at once. */
  standFramed(): void;
  /** Go on by the wheel, as a hand on the picture would: back where it is positive. */
  wheelOn(pixels: number): void;
  setActive(active: boolean): void;
  /** End this Explorer mount, including any 3D work still waiting for a frame. */
  dispose(): void;
  getSubjectAnchor(nodeId: string): { x: number; y: number } | null;
  placeSubjectAnchor(nodeId: string, anchor: { x: number; y: number }): void;
  /** Release a transition screen anchor and smoothly frame the 3D subject and neighborhood in the viewport. */
  settleIntoFrame(): void;
  /** Restore the saved camera pose for the active 3D arrangement within this scope, or start clean automatic arrival (preserving Flow core framing). */
  arriveForLayout(): void;
  /** Frame a file explicitly, for the retained-item tray, without changing the selected subject. */
  focusNode(nodeId: string): void;
  /** Light a file as the pointer would, for a name pointed at in the small panel; null puts it out. */
  lightNode(nodeId: string | null): void;
  focusDirectory(directory: string): void;
  /** Fit the current path or retained scope without changing the exploration. */
  fit(): void;
  /** Orbit around the current pivot by `(deltaAzimuth, deltaPolar)` radians (preserves damped subject tracking). */
  orbitBy(deltaAzimuth: number, deltaPolar: number): void;
  /** Pan the 3D camera in screen space by `(dxPx, dyPx)` pixels (releases subject tracking cleanly). */
  panBy(dxPx: number, dyPx: number): void;
  /** Dolly/zoom the 3D camera toward or away from the active focus/pivot (`delta > 0` zooms out, `< 0` zooms in). */
  dollyBy(delta: number): void;
  /** Keep newly opened evidence from covering the file being inspected, without changing its selected identity. */
  keepInspectionVisible(): void;
  /** The room's floor as the camera sees it (views/passage.ts). */
  floor(): FloorSeen | null;
  /** Stand the camera so that it sees the floor so, as a hand would. */
  standAt(seen: FloorSeen): void;
  /** The colour of the ground outside the room's windows, which the light brings in with it. */
  setGroundOutside(colour: string | null): void;
  /** See the room otherwise than the camera does, on the way in or out. */
  setGlance(glance: ((own: FloorSeen) => FloorSeen) | null): void;
  /** Whether what lies round the room is drawn behind the view, and how far the room is drawn as high as its building, 0 to 1, or as flat as the ground of them all. */
  setSurrounded(surrounded: boolean, settled?: number, flat?: boolean): void;
  /** The room the camera frames the picture in, within the view: beside the reader and clear of the history's controls. */
  cameraRoom(): { left: number; top: number; width: number; height: number };
  /**
   * Show a moment of the history in place of today, or today again (null), re-keying the picture through the renames
   * from the moment shown before; the change is fed at `energy`, or at the tuning's when none is given. Drawn at once
   * when the view is shown, else at its next render.
   */
  setMoment(moment: HistoryMoment | null, renames: Renames, energy?: number, changes?: HistoryChanges | null): void;
  /** The directories the Flow layout has popped open; none where it draws no shells. */
  poppedGroups(): ReadonlySet<string>;
  /** Restore popped 3D directory bubbles from a URL snapshot (2026-12-01); applied at the next render. */
  setPoppedGroups(popped: ReadonlySet<string>): void;
  /** Wrap every pop but these again, at the next render: Fold others away and Unpin others. */
  keepPoppedGroups(kept: ReadonlySet<string>): void;
  /** The nearest popped directory a file stands inside, or null: what "Wrap this group again" wraps. */
  groupHolding(nodeId: string): string | null;
  /** Wrap a popped directory again, with every pop beneath it, as its chip does. */
  wrapGroup(directory: string): void;
  /** Feed the standing picture at the tuning's energy, after a drag placed it without a tick. */
  settle(): void;
  /**
   * The scan trial (2026-11-22): show today's graph cut to the files a scan has finished so far, or today's whole graph
   * again (null). Drawn at once when the view is shown, else at its next render.
   */
  setArrived(graph: ExplorerGraphPayload | null): void;
  /** Whether a picture waits for its bodies to be packed, so that a feeder of pictures does not ask for the next before this one stands. */
  packing(): boolean;
}

interface PackedBodyPlan {
  id: string;
  files: readonly string[];
  centre?: string;
  directory?: string;
  subCommunities?: EmergentCommunityShell["subCommunities"];
}

/**
 * Partition internal Flow bonds once, before consulting either the finished or the in-progress cache.
 * A history step can rewire the same files. Record both ends and the count, using local file indices
 * so a busy file's full path need not be copied into the key for every reference.
 */
export function bodyPackingInputs(
  plans: readonly PackedBodyPlan[],
  byId: ReadonlyMap<string, SpatialGraphNode>,
  links: SpatialGraphData["links"],
  tuning: ForceGraphTuning,
  priorityOf?: (file: SpatialGraphNode) => number
) {
  const owner = new Map<string, PackedBodyPlan>();
  const bonds = new Map<PackedBodyPlan, BodyFlowEdge[]>();
  if (priorityOf && plans.length) {
    for (const plan of plans) for (const id of plan.files) owner.set(id, plan);
    for (const { source, target, kind, count } of links) {
      if (kind === "containment" || kind === "related-doc" || kind === "cited-by") continue;
      const plan = owner.get(source);
      if (!plan || plan !== owner.get(target)) continue;
      let edges = bonds.get(plan);
      if (!edges) { edges = []; bonds.set(plan, edges); }
      edges.push({ source, target, count });
    }
  }
  return plans.map(plan => {
    const files = plan.files.flatMap(id => byId.get(id) ?? []);
    const edges = bonds.get(plan);
    const index = edges && new Map(files.map((file, i) => [file.id, i]));
    const key = JSON.stringify([
      plan.id, plan.centre, plan.directory, tuning.collisionGap,
      plan.subCommunities?.map(sub => [sub.id, sub.files]),
      files.map(file => [file.id, file.codeRelativePath === file.id ? null : file.codeRelativePath,
        file.archetype, spatialNodeRadius(file, tuning), priorityOf?.(file)]),
      edges?.map(edge => [index!.get(edge.source), index!.get(edge.target), edge.count])
    ]);
    return { ...plan, key, files, edges };
  });
}

/**
 * Computes Flow root peripheral-speck charge/gravity while capping `gSpeck` so even massive isolate belts
 * (`outerCount >= 1,000`) stay strictly more buoyant than every main community without pushing main gravity past `maxMainG`.
 */
export function computeFlowRootWeights(inputs: {
  qMain: number;
  maxMainCharge: number;
  outerCount: number;
  mainExtent: number;
  forceRatio: number;
  maxMainG: number;
}): { qSpeck: number; gSpeck: number; speckBuoyancy: number; mainGravityOf: (charge: number, baseG: number) => number } {
  const outer = Math.max(1, inputs.outerCount);
  const qMain = Math.max(1, inputs.qMain);
  const qSpeck = Math.max(0.05, Math.min(0.35, (1.8 * qMain) / outer));
  const rBelt = Math.max(inputs.mainExtent * 1.65, inputs.mainExtent + 120);
  const qEff = qMain + 0.5 * outer * qSpeck;
  const rawGSpeck = Math.min(0.8, (qEff * qSpeck * inputs.forceRatio) / (rBelt * rBelt));
  const maxAllowedGSpeck = inputs.maxMainCharge > 0
    ? (qSpeck * inputs.maxMainG) / (2.3 * inputs.maxMainCharge)
    : 0.8;
  const floorG = Math.min(0.03, maxAllowedGSpeck);
  const gSpeck = Math.max(1e-4, Math.min(maxAllowedGSpeck, Math.max(floorG, rawGSpeck)));
  const speckBuoyancy = qSpeck / gSpeck;
  const mainGravityOf = (charge: number, baseG: number): number => {
    const buoyantG = (2.3 * charge) / Math.max(1e-4, speckBuoyancy);
    return Math.min(inputs.maxMainG, Math.max(baseG, buoyantG));
  };
  return { qSpeck, gSpeck, speckBuoyancy, mainGravityOf };
}

/** Only disconnected individual files become stars. Use the pulling graph before folding. */
export function flowIsolates(nodes: readonly { id: string; shellFiles?: number }[], main: ReadonlySet<string>,
  groups: ReadonlyMap<string, number>, links: SpatialGraphData["links"], tuning?: Pick<ForceGraphTuning, "citedByPull">): Set<string> {
  const ids = new Set(nodes.filter(n => !main.has(n.id) && n.shellFiles === undefined && (groups.get(n.id) ?? 1) === 1).map(n => n.id));
  for (const link of links) if (linkPulls(link, "flow", tuning)) {
    ids.delete(link.source);
    ids.delete(link.target);
  }
  return ids;
}

/** Connect the visible rim to the closest point on a detached name (omits snug gaps below `minGap` CSS px). */
export function labelStem(
  body: Pick<SpatialLabelBody, "x" | "y" | "radius">,
  box: LabelBox,
  minGap = 4
) {
  const x2 = Math.max(box.x, Math.min(body.x, box.x + box.width));
  const y2 = Math.max(box.y, Math.min(body.y, box.y + box.height));
  const dx = x2 - body.x, dy = y2 - body.y, d = Math.hypot(dx, dy);
  if (d - body.radius < minGap) return null;
  return { x1: body.x + dx * body.radius / d, y1: body.y + dy * body.radius / d, x2, y2 };
}

/**
 * Exact maximum CSS-pixel silhouette half-extent of a perspective-projected sphere from its projected center,
 * accounting for both finite-distance tangent-cone expansion and off-axis horizontal/vertical perspective stretch
 * (Mara & McGuire / exact tangent planes in camera space). Returns `null` when the sphere grazes or crosses the camera.
 */
export function projectedSphereHalfExtentPx(
  xEye: number,
  yEye: number,
  zEye: number,
  radius: number,
  proj00: number,
  proj11: number,
  width: number,
  height: number
): number | null {
  const z = -zEye;
  if (!(z > radius * 1.05 && radius > 0)) return null;
  const r2 = radius * radius;
  const denom = z * z - r2;
  const ndcX = (proj00 * xEye) / z;
  const ndcY = (proj11 * yEye) / z;
  const sx = radius * Math.sqrt(Math.max(0, xEye * xEye + z * z - r2));
  const sy = radius * Math.sqrt(Math.max(0, yEye * yEye + z * z - r2));
  const ndcLeft = (proj00 * (xEye * z - sx)) / denom;
  const ndcRight = (proj00 * (xEye * z + sx)) / denom;
  const ndcBottom = (proj11 * (yEye * z - sy)) / denom;
  const ndcTop = (proj11 * (yEye * z + sy)) / denom;
  const rx = Math.max(Math.abs(ndcRight - ndcX), Math.abs(ndcX - ndcLeft)) * width * 0.5;
  const ry = Math.max(Math.abs(ndcTop - ndcY), Math.abs(ndcY - ndcBottom)) * height * 0.5;
  return Math.max(rx, ry);
}

/**
 * Connect the closest sampled silhouette point on a concave wrapped hull to the nearest point on a detached name.
 * When `avoidBoxes` is supplied, prefers the closest unobstructed hull point (within a bounded detour) so a vertical
 * or diagonal stem from an offset lobe does not slice behind a neighbouring placed pill.
 */
export function hullLabelStem(
  points: ReadonlyArray<{ x: number; y: number }>,
  box: LabelBox,
  minGap = 4,
  avoidBoxes?: readonly LabelBox[],
  avoidPad = 2
) {
  let bestAnyDist2 = Infinity;
  let anyX1 = 0, anyY1 = 0, anyX2 = 0, anyY2 = 0;
  let bestClearDist2 = Infinity;
  let clearX1 = 0, clearY1 = 0, clearX2 = 0, clearY2 = 0;
  const xMax = box.x + box.width, yMax = box.y + box.height;
  const checkAvoid = Boolean(avoidBoxes && avoidBoxes.length > 0);
  const minGap2 = minGap * minGap;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const x2 = Math.max(box.x, Math.min(p.x, xMax));
    const y2 = Math.max(box.y, Math.min(p.y, yMax));
    const dx = x2 - p.x, dy = y2 - p.y, d2 = dx * dx + dy * dy;
    if (d2 < bestAnyDist2) {
      bestAnyDist2 = d2;
      anyX1 = p.x; anyY1 = p.y; anyX2 = x2; anyY2 = y2;
    }
    if (checkAvoid && d2 < bestClearDist2) {
      let blocked = false;
      for (let j = 0; j < avoidBoxes!.length; j++) {
        const other = avoidBoxes![j];
        if (segmentIntersectsBox(p.x, p.y, x2, y2, {
          x: other.x - avoidPad,
          y: other.y - avoidPad,
          width: other.width + avoidPad * 2,
          height: other.height + avoidPad * 2
        })) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        bestClearDist2 = d2;
        clearX1 = p.x; clearY1 = p.y; clearX2 = x2; clearY2 = y2;
      }
    }
  }
  if (!Number.isFinite(bestAnyDist2) || bestAnyDist2 < minGap2) return null;
  if (checkAvoid && Number.isFinite(bestClearDist2)) {
    const anyDist = Math.sqrt(bestAnyDist2);
    const maxDetour = Math.max(anyDist + 64, anyDist * 3);
    if (bestClearDist2 <= maxDetour * maxDetour) {
      return { x1: clearX1, y1: clearY1, x2: clearX2, y2: clearY2 };
    }
  }
  return { x1: anyX1, y1: anyY1, x2: anyX2, y2: anyY2 };
}

const TRAILING_LABEL_COUNT = /^(.*?\s)?(\S+ · [\d,]+)$/u;

/** Formats explicitly pinned symbol names for a 3D file label using non-breaking spaces (` · Post` or ` · Post, +1`). */
export function formatPinnedSymbolSuffix(symbols: readonly string[]): string {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < symbols.length; i++) {
    const sym = symbols[i]?.trim();
    if (!sym || sym === "*" || seen.has(sym)) continue;
    seen.add(sym);
    unique.push(sym);
  }
  if (unique.length === 0) return "";
  if (unique.length === 1) return `\u00A0·\u00A0${unique[0]}`;
  return `\u00A0·\u00A0${unique[0]},\u00A0+${unique.length - 1}`;
}

/** Splits a trailing `" · <count>"` suffix so the middot and digits stay glued on one line without altering `textContent`. */
export function splitLabelCount(name: string): [string, string] | null {
  const match = TRAILING_LABEL_COUNT.exec(name);
  return match ? [match[1] ?? "", match[2]] : null;
}

/**
 * Computes the minimal CSS-pixel screen translation keeping all `boxes` inside `room` with `margin` spare clearance,
 * falling back to `"fit"` only when the union is wider or taller than the unobstructed room.
 */
export function computeInspectionShiftPx(
  boxes: ReadonlyArray<{ left: number; right: number; top: number; bottom: number }>,
  room: { left: number; right: number; top: number; bottom: number },
  margin = 24
): { kind: "none" } | { kind: "shift"; dx: number; dy: number } | { kind: "fit" } {
  if (boxes.length === 0) return { kind: "none" };
  let minL = Infinity;
  let maxR = -Infinity;
  let minT = Infinity;
  let maxB = -Infinity;
  for (const box of boxes) {
    if (box.left < minL) minL = box.left;
    if (box.right > maxR) maxR = box.right;
    if (box.top < minT) minT = box.top;
    if (box.bottom > maxB) maxB = box.bottom;
  }
  const safeL = room.left + margin;
  const safeR = room.right - margin;
  const safeT = room.top + margin;
  const safeB = room.bottom - margin;
  if (minL >= safeL && maxR <= safeR && minT >= safeT && maxB <= safeB) {
    return { kind: "none" };
  }
  if (maxR - minL <= safeR - safeL && maxB - minT <= safeB - safeT) {
    const dx = minL < safeL ? safeL - minL : maxR > safeR ? safeR - maxR : 0;
    const dy = minT < safeT ? safeT - minT : maxB > safeB ? safeB - maxB : 0;
    return { kind: "shift", dx, dy };
  }
  return { kind: "fit" };
}

/** Saved camera pose paired with the layout-independent scope key it belongs to. */
export interface LayoutCameraPose {
  position: CameraPoint;
  target: CameraPoint;
  scopeKey: string;
}

/** Saved In-Place Interior Peek zoom-gate state for one 3D layout within a scope. */
export interface LayoutPeekState {
  arrivalDistance: number;
  zoomEngaged: boolean;
  shells: string[];
}

/**
 * Coordinates per-layout camera poses, peek zoom-gate state, settled label sides, and settled node positions across
 * Structure <-> Flow toggles within the same scope, capturing each outgoing arrangement exactly once before async
 * body packing begins (so framing cannot chase or overwrite the outgoing pose) and clearing cleanly when scope or
 * force tuning changes.
 */
export class LayoutPoseMemory {
  readonly nodes = new FilterPoseCache();
  private readonly cameras = new Map<"structure" | "flow", LayoutCameraPose>();
  private readonly peeks = new Map<"structure" | "flow", { state: LayoutPeekState; scopeKey: string }>();
  private readonly sides = new Map<"structure" | "flow", { sides: Map<string, number>; scopeKey: string }>();
  private scopeKey = "";
  private tuningKey = "";
  private inFlight: "structure" | "flow" | null = null;
  private pendingArrival = false;

  /**
   * Reconcile scope and outgoing-layout state at the start of a render (before async packing may return early).
   * Returns `"departed"` on the first frame of a layout switch so the caller can freeze camera framing during packing.
   */
  beginRender(params: {
    hasInstance: boolean;
    nextScopeKey: string;
    shownLayout: "structure" | "flow" | null;
    nextLayout: "structure" | "flow";
    readCamera: () => { position: CameraPoint; target: CameraPoint } | null;
    readPeek?: () => LayoutPeekState;
    readLabelSides?: () => ReadonlyMap<string, number>;
    captureNodes: () => void;
  }): "scope-changed" | "departed" | "reversed" | "steady" {
    const { hasInstance, nextScopeKey, shownLayout, nextLayout, readCamera, readPeek, readLabelSides, captureNodes } = params;
    if (this.scopeKey !== "" && nextScopeKey !== this.scopeKey) {
      this.cameras.clear();
      this.peeks.clear();
      this.sides.clear();
      this.nodes.clear();
      this.inFlight = null;
      this.pendingArrival = false;
      this.scopeKey = nextScopeKey;
      return "scope-changed";
    }
    this.scopeKey = nextScopeKey;
    if (hasInstance && shownLayout !== null && shownLayout !== nextLayout && this.inFlight !== nextLayout) {
      const pose = readCamera();
      if (pose && this.scopeKey
        && Number.isFinite(pose.position.x) && Number.isFinite(pose.position.y) && Number.isFinite(pose.position.z)) {
        this.cameras.set(shownLayout, {
          position: { ...pose.position },
          target: { ...pose.target },
          scopeKey: this.scopeKey
        });
      }
      if (readPeek && this.scopeKey) {
        const peek = readPeek();
        this.peeks.set(shownLayout, {
          state: { arrivalDistance: peek.arrivalDistance, zoomEngaged: peek.zoomEngaged, shells: [...peek.shells] },
          scopeKey: this.scopeKey
        });
      }
      if (readLabelSides && this.scopeKey) {
        this.sides.set(shownLayout, { sides: new Map(readLabelSides()), scopeKey: this.scopeKey });
      }
      captureNodes();
      this.inFlight = nextLayout;
      return "departed";
    }
    if (shownLayout === nextLayout && this.inFlight !== null) {
      this.inFlight = null;
      this.pendingArrival = false;
      return "reversed";
    }
    return "steady";
  }

  /** Clear cached node positions and label sides only when force-field tuning changes (not on Structure <-> Flow toggles). */
  updateTuning(nextTuningKey: string): void {
    if (this.tuningKey !== "" && this.tuningKey !== nextTuningKey) {
      this.nodes.clear();
      this.sides.clear();
    }
    this.tuningKey = nextTuningKey;
  }

  /** Mark `layout` as actively displayed, finishing any in-flight departure switch. */
  completeLayout(layout: "structure" | "flow"): void {
    if (this.inFlight === layout) this.inFlight = null;
  }

  /** Request layout arrival; returns `true` to apply immediately, or `false` to defer until packing finishes. */
  requestArrival(waiting: boolean): boolean {
    if (waiting) {
      this.pendingArrival = true;
      return false;
    }
    this.pendingArrival = false;
    return true;
  }

  /** Consume a deferred arrival once the incoming layout is packed and mounted. */
  consumeArrival(waiting: boolean): boolean {
    if (!this.pendingArrival || waiting) return false;
    this.pendingArrival = false;
    return true;
  }

  /** Return the saved camera pose for `layout` if it matches the active scope. */
  cameraFor(layout: "structure" | "flow"): LayoutCameraPose | undefined {
    const saved = this.cameras.get(layout);
    return saved && saved.scopeKey === this.scopeKey ? saved : undefined;
  }

  /** Return a fresh copy of the saved peek zoom-gate state for `layout` if it matches the active scope. */
  peekFor(layout: "structure" | "flow"): LayoutPeekState | undefined {
    const saved = this.peeks.get(layout);
    return saved && saved.scopeKey === this.scopeKey
      ? { arrivalDistance: saved.state.arrivalDistance, zoomEngaged: saved.state.zoomEngaged, shells: [...saved.state.shells] }
      : undefined;
  }

  /** Return a fresh copy of the saved label sides for `layout` if they match the active scope. */
  labelSidesFor(layout: "structure" | "flow"): Map<string, number> | undefined {
    const saved = this.sides.get(layout);
    return saved && saved.scopeKey === this.scopeKey ? new Map(saved.sides) : undefined;
  }
}

/**
 * Select the top detached Flow-root communities meeting the minimum file count so automatic core framing and
 * priority landmark labelling always agree on the exact same secondary set (never picking single-file isolates).
 */
export function selectSecondaryFlowLandmarks<T extends { id: string }>(
  nodes: readonly T[],
  mainIds: ReadonlySet<string>,
  sizeOf: (node: T) => number,
  minFiles = 25,
  limit = 4
): T[] {
  return nodes
    .filter(node => !mainIds.has(node.id) && sizeOf(node) >= minFiles)
    .sort((a, b) => sizeOf(b) - sizeOf(a) || a.id.localeCompare(b.id))
    .slice(0, limit);
}

/** One endpoint's world position, world-space drawn radius, and projected silhouette radius in CSS pixels. */
export interface FocusedWireEndInput {
  x: number;
  y: number;
  z: number;
  worldRadius: number;
  radiusPx: number;
}

const tmpEndpointProj = new Matrix4();
const tmpEndpointInvProj = new Matrix4();
const tmpEndpointSrc = new Vector3();
const tmpEndpointDst = new Vector3();
const tmpEndpointView = new Vector3();
const tmpEndpointRay = new Vector3();

/** Unproject a 2D screen-space CSS-pixel coordinate `(px, py)` onto the viewing plane just in front of `end`. */
function unprojectFocusedEndpoint(
  px: number,
  py: number,
  end: FocusedWireEndInput,
  camera: PerspectiveCamera,
  width: number,
  height: number,
  role: "offers" | "uses"
): { x: number; y: number; z: number; role: "offers" | "uses" } | null {
  const ndcX = (px / width) * 2 - 1;
  const ndcY = 1 - (py / height) * 2;
  tmpEndpointView.set(end.x, end.y, end.z).applyMatrix4(camera.matrixWorldInverse);
  if (!(tmpEndpointView.z < -1e-4)) return null;
  // Place slightly forward of the sphere center solely for tangent rim grazing; depth testing still applies to occluders.
  const depth = Math.max(camera.near * 1.01, -tmpEndpointView.z - 0.02 * end.worldRadius);
  tmpEndpointRay.set(ndcX, ndcY, -1).applyMatrix4(tmpEndpointInvProj);
  if (!(tmpEndpointRay.z < -1e-6)) return null;
  tmpEndpointRay.multiplyScalar(depth / -tmpEndpointRay.z).applyMatrix4(camera.matrixWorld);
  if (!Number.isFinite(tmpEndpointRay.x) || !Number.isFinite(tmpEndpointRay.y) || !Number.isFinite(tmpEndpointRay.z)) return null;
  return { x: tmpEndpointRay.x, y: tmpEndpointRay.y, z: tmpEndpointRay.z, role };
}

/**
 * Compute depth-tested world coordinates for directional port glyphs (`offers` square / `uses` circle) sitting
 * `clearancePx` outside each sphere's projected 2D silhouette along the projected wire direction, so glyphs stay
 * crisp and unclipped by their own sphere while remaining depth-tested against intervening objects.
 */
export function projectFocusedWireEndpoints(
  src: FocusedWireEndInput,
  dst: FocusedWireEndInput,
  camera: PerspectiveCamera,
  width: number,
  height: number,
  fwd: boolean,
  clearancePx = 5.5
): Array<{ x: number; y: number; z: number; role: "offers" | "uses" }> {
  if (!(width > 0 && height > 0)) return [];
  camera.updateMatrixWorld();
  tmpEndpointProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  tmpEndpointSrc.set(src.x, src.y, src.z).applyMatrix4(tmpEndpointProj);
  tmpEndpointDst.set(dst.x, dst.y, dst.z).applyMatrix4(tmpEndpointProj);
  if (tmpEndpointSrc.z < -1 || tmpEndpointSrc.z > 1 || tmpEndpointDst.z < -1 || tmpEndpointDst.z > 1) return [];
  const sx = (tmpEndpointSrc.x + 1) * width * 0.5;
  const sy = (1 - tmpEndpointSrc.y) * height * 0.5;
  const dx = (tmpEndpointDst.x + 1) * width * 0.5;
  const dy = (1 - tmpEndpointDst.y) * height * 0.5;
  const vx = dx - sx;
  const vy = dy - sy;
  const distPx = Math.hypot(vx, vy);
  if (!(distPx > 1e-3)) return [];
  const room = distPx - src.radiusPx - dst.radiusPx;
  if (room < 6) return [];
  const pad = distPx < src.radiusPx + dst.radiusPx + 14 ? Math.min(clearancePx, room * 0.4) : clearancePx;
  const ux = vx / distPx;
  const uy = vy / distPx;
  tmpEndpointInvProj.copy(camera.projectionMatrix).invert();

  // `forward` means `source` uses `target` (`target` offers to `source`); `backward` is the reverse.
  const out: Array<{ x: number; y: number; z: number; role: "offers" | "uses" }> = [];
  const a = unprojectFocusedEndpoint(sx + ux * (src.radiusPx + pad), sy + uy * (src.radiusPx + pad), src, camera, width, height, fwd ? "uses" : "offers");
  const b = unprojectFocusedEndpoint(dx - ux * (dst.radiusPx + pad), dy - uy * (dst.radiusPx + pad), dst, camera, width, height, fwd ? "offers" : "uses");
  if (a) out.push(a);
  if (b) out.push(b);
  return out;
}

/** A sphere-attached focused port glyph anchored at `(cx, cy)` with screen-space orbit radius `orbitPx`. */
export interface SphereAnchoredEndpoint {
  nodeId: string;
  cx: number;
  cy: number;
  orbitPx: number;
  px: number;
  py: number;
  angle: number;
}

/**
 * Symmetrically fan focused wire-endpoint glyphs attached to the same projected sphere whenever adjacent centers fall
 * closer than `minSpacingPx` CSS pixels along its perimeter (seam-safe across `±π`, leaving already-separated glyphs
 * untouched and preserving each glyph's silhouette offset `orbitPx`).
 */
export function fanOverlappingSphereEndpoints<T extends SphereAnchoredEndpoint>(
  items: readonly T[],
  minSpacingPx = 12
): Array<T & { moved: boolean }> {
  const result = items.map(item => ({ ...item, moved: false }));
  const byNode = new Map<string, number[]>();
  for (let i = 0; i < result.length; i++) {
    const id = result[i].nodeId;
    const list = byNode.get(id);
    if (list) list.push(i);
    else byNode.set(id, [i]);
  }
  const TWO_PI = Math.PI * 2;
  for (const indices of byNode.values()) {
    const n = indices.length;
    if (n < 2) continue;
    const norm = (a: number): number => {
      const m = ((a + Math.PI) % TWO_PI + TWO_PI) % TWO_PI;
      return m - Math.PI;
    };
    const sorted = indices.map(idx => ({ idx, angle: norm(result[idx].angle) })).sort((a, b) => a.angle - b.angle);
    // Rotate to start immediately after the largest circular gap so clusters straddling `±π` stay contiguous.
    let maxGap = -1;
    let start = 0;
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      const gap = next === 0 ? sorted[0].angle + TWO_PI - sorted[i].angle : sorted[next].angle - sorted[i].angle;
      if (gap > maxGap) {
        maxGap = gap;
        start = next;
      }
    }
    const ordered: Array<{ idx: number; angle: number }> = [];
    for (let i = 0; i < n; i++) {
      const entry = sorted[(start + i) % n];
      let angle = entry.angle;
      if (i > 0 && angle < ordered[i - 1].angle) angle += TWO_PI;
      ordered.push({ idx: entry.idx, angle });
    }
    let minOrbit = Infinity;
    for (let i = 0; i < n; i++) minOrbit = Math.min(minOrbit, Math.max(8, result[ordered[i].idx].orbitPx));
    const step = Math.min((Math.PI * 1.85) / n, Math.min(Math.PI * 0.45, minSpacingPx / minOrbit));
    // Pool-adjacent-violators merge: evenly space overlapping contiguous runs around their weighted mean angle.
    const clusters: Array<{ start: number; count: number; center: number }> = [];
    for (let i = 0; i < n; i++) {
      clusters.push({ start: i, count: 1, center: ordered[i].angle });
      while (clusters.length >= 2) {
        const curr = clusters[clusters.length - 1];
        const prev = clusters[clusters.length - 2];
        const prevRight = prev.center + ((prev.count - 1) * step) / 2;
        const currLeft = curr.center - ((curr.count - 1) * step) / 2;
        if (prevRight + step <= currLeft + 1e-6) break;
        const total = prev.count + curr.count;
        prev.center = (prev.center * prev.count + curr.center * curr.count) / total;
        prev.count = total;
        clusters.pop();
      }
    }
    for (const cluster of clusters) {
      if (cluster.count < 2) continue;
      const left = cluster.center - ((cluster.count - 1) * step) / 2;
      for (let k = 0; k < cluster.count; k++) {
        const entry = ordered[cluster.start + k];
        const nextAngle = left + k * step;
        if (Math.abs(nextAngle - entry.angle) <= 1e-6) continue;
        const item = result[entry.idx];
        item.angle = norm(nextAngle);
        item.px = item.cx + Math.cos(nextAngle) * item.orbitPx;
        item.py = item.cy + Math.sin(nextAngle) * item.orbitPx;
        item.moved = true;
      }
    }
  }
  return result;
}

/** A projected focused wire endpoint paired with its screen-space centre for hover-isolation ordering. */
export interface ProjectedFocusedEndpoint extends FocusedWireEndpoint {
  px: number;
  py: number;
}

/** Opacity multiplier applied to competing wires and endpoint glyphs while hovering one wire around a focused subject. */
export const FOCUSED_WIRE_HOVER_DIM_FACTOR = 0.22;
/** Maximum opacity of a dimmed competing wire while hovering one wire around a focused subject. */
export const FOCUSED_WIRE_HOVER_DIM_CAP = 0.16;
/** Minimum full-emphasis opacity of the hovered wire during focused wire-hover isolation (below the 0.85 path threshold). */
export const FOCUSED_WIRE_HOVER_ACTIVE_FLOOR = 0.82;
const SHARED_ENDPOINT_COINCIDENCE_PX = 3;

/**
 * Adjust a wire's opacity during focused wire-hover isolation. Returns `baseAlpha` unchanged when isolation is inactive
 * (`hoveredWireKey === null`) or when the wire is hidden (`baseAlpha <= 0`).
 */
export function focusedWireHoverAlpha(baseAlpha: number, wireKey: string, hoveredWireKey: string | null): number {
  if (hoveredWireKey === null || baseAlpha <= 0) return baseAlpha;
  if (wireKey === hoveredWireKey) return Math.min(0.84, Math.max(baseAlpha, FOCUSED_WIRE_HOVER_ACTIVE_FLOOR));
  return Math.min(FOCUSED_WIRE_HOVER_DIM_CAP, baseAlpha * FOCUSED_WIRE_HOVER_DIM_FACTOR);
}

/**
 * Order and emphasize focused directional wire endpoints when hovering a single wire: competing glyphs fade to
 * `dimOpacity` (omitting same-role duplicates coincident with a hovered endpoint), and the hovered wire's own glyphs
 * are emitted last at full emphasis so they draw crisply above dimmed neighbours.
 */
export function isolateHoveredWireEndpoints(
  competing: readonly ProjectedFocusedEndpoint[],
  hovered: readonly ProjectedFocusedEndpoint[],
  dimOpacity = FOCUSED_WIRE_HOVER_DIM_FACTOR
): FocusedWireEndpoint[] {
  const out: FocusedWireEndpoint[] = [];
  for (let i = 0; i < competing.length; i++) {
    const ep = competing[i];
    const coincides = hovered.some(h => h.role === ep.role && Math.hypot(h.px - ep.px, h.py - ep.py) < SHARED_ENDPOINT_COINCIDENCE_PX);
    if (!coincides) out.push({ x: ep.x, y: ep.y, z: ep.z, role: ep.role, opacity: dimOpacity });
  }
  for (let i = 0; i < hovered.length; i++) {
    const ep = hovered[i];
    out.push({ x: ep.x, y: ep.y, z: ep.z, role: ep.role, opacity: 1 });
  }
  return out;
}

/** Minimum drawn CSS-pixel radius at which an unselected overview isolate behaves like a normal sphere for drag/pick priority. */
export const QUIET_STAR_MIN_PX = 8;

/** Whether a node is an unselected, unpinned quiet overview isolate drawn below `QUIET_STAR_MIN_PX`. */
export function isQuietOverviewNode(input: {
  readonly hasOverview: boolean;
  readonly isIsolate: boolean;
  readonly isSelectedOrPinned: boolean;
  readonly isHoveredOrPartner: boolean;
  readonly drawnRadiusPx: number;
}): boolean {
  if (!input.hasOverview && !input.isIsolate) return false;
  if (input.isSelectedOrPinned || input.isHoveredOrPartner) return false;
  return input.drawnRadiusPx < QUIET_STAR_MIN_PX;
}

/** Whether a small peripheral wrapped island (`< 12` files, non-main, non-landmark) yields to larger shells when picked. */
export function isQuietPeripheralWrapper(input: {
  readonly scanRootFlow: boolean;
  readonly hasMain: boolean;
  readonly isMain: boolean;
  readonly isSecondaryLandmark: boolean;
  readonly isWrapped: boolean;
  readonly groupFiles: number;
  readonly isSelectedOrPinned: boolean;
  readonly isHoveredOrPartner: boolean;
  readonly drawnRadiusPx: number;
}): boolean {
  if (!input.scanRootFlow || !input.hasMain || input.isMain || input.isSecondaryLandmark || !input.isWrapped) return false;
  if (input.isSelectedOrPinned || input.isHoveredOrPartner) return false;
  return input.groupFiles < 12 && input.drawnRadiusPx < QUIET_STAR_MIN_PX;
}

const MAX_LABEL_BODY_CORRIDOR_GAP_PX = 112;
const MAX_ACTION_CORRIDOR_GAP_PX = 80;

/** Surface of a rested 3D target that the pointer most recently touched directly. */
export type HoverCorridorSurface = "label" | "body" | "actions";

function pointToBoxDistance(point: RestPoint, box: RestBox): number {
  const dx = Math.max(box.left - point.x, 0, point.x - box.right);
  const dy = Math.max(box.top - point.y, 0, point.y - box.bottom);
  return Math.hypot(dx, dy);
}

/**
 * Whether `at` lies inside the WCAG 1.4.13 safe hover corridor (`onTheWay` from `pointerRest.ts`) bridging the last
 * direct point on a rested 3D target (`from`) to its contextual action strip or between its label pill and projected
 * body rim. Releases immediately once the pointer leaves the convex corridor so nothing becomes sticky.
 */
export function isWithinSpatialHoverCorridor(input: {
  readonly at: RestPoint;
  readonly from: RestPoint;
  readonly surface: HoverCorridorSurface;
  readonly actionBox?: RestBox | null;
  readonly labelBox?: RestBox | null;
  readonly body?: { readonly x: number; readonly y: number; readonly radius: number } | null;
  readonly slack?: number;
}): boolean {
  const { at, from, surface, actionBox, labelBox, body, slack = WAY_SLACK } = input;
  if (actionBox && pointToBoxDistance(from, actionBox) <= MAX_ACTION_CORRIDOR_GAP_PX
    && onTheWay(at, from, actionBox, slack)) {
    return true;
  }
  if (surface !== "label" && labelBox && pointToBoxDistance(from, labelBox) <= MAX_LABEL_BODY_CORRIDOR_GAP_PX
    && onTheWay(at, from, labelBox, slack)) {
    return true;
  }
  if (surface !== "body" && body && body.radius > 0) {
    const dx = body.x - from.x;
    const dy = body.y - from.y;
    const dist = Math.hypot(dx, dy);
    const gap = Math.max(0, dist - body.radius);
    if (gap <= MAX_LABEL_BODY_CORRIDOR_GAP_PX) {
      const rx = dist > body.radius ? body.x - (dx / dist) * body.radius : body.x;
      const ry = dist > body.radius ? body.y - (dy / dist) * body.radius : body.y;
      const pad = dist > body.radius ? Math.min(20, Math.max(8, body.radius * 0.25)) : Math.min(24, Math.max(8, body.radius));
      const rimBox: RestBox = { left: rx - pad, top: ry - pad, right: rx + pad, bottom: ry + pad };
      if (onTheWay(at, from, rimBox, slack)) return true;
    }
  }
  return false;
}

/**
 * Decide whether the safe hover corridor should override a raw canvas pick upstream of `restAt`: only across empty
 * space or quiet overview stars (so `hoveredNode` never flashes false), while letting a different real target reach
 * `restAt` so dwelling on it hands off cleanly after `REST_DWELL`.
 */
export function shouldOverrideHoverPickInCorridor(input: {
  readonly activeHoverId: string | null;
  readonly rawId: string | null;
  readonly rawIsEmptyOrQuiet: boolean;
  readonly onDifferentLabel: boolean;
  readonly inCorridor: boolean;
}): boolean {
  return Boolean(
    input.activeHoverId
    && input.rawId !== input.activeHoverId
    && input.rawIsEmptyOrQuiet
    && !input.onDifferentLabel
    && input.inCorridor
  );
}

/**
 * Decide whether `settleRest` should keep the current `restedId` while `restedOn` is `null` (during the `REST_DWELL`
 * window): hold when the pointer has already returned directly onto `restedId`, is near its action strip, or is in
 * transit inside its safe hover corridor; hand off immediately once `restedOn` resolves to a different target (`node !== null`).
 */
export function shouldHoldRestedHover(input: {
  readonly restedId: string | null;
  readonly nextRested: string | null;
  readonly currentRestTarget: string | null;
  readonly nearActionStrip: boolean;
  readonly inCorridor: boolean;
}): boolean {
  if (input.nextRested !== null || input.restedId === null) return false;
  return input.currentRestTarget === input.restedId || input.nearActionStrip || input.inCorridor;
}

/**
 * Merge newly placed label sides with the previous map, keeping resting sides of unrelated labels when temporary
 * hover isolation hides them so exiting hover (e.g. opening Tuning or switching palettes) does not shuffle them.
 */
export function nextRememberedLabelSides(
  previous: ReadonlyMap<string, number>,
  placements: ReadonlyMap<string, { readonly side: number }>,
  preserveHidden: boolean
): Map<string, number> {
  const next = preserveHidden ? new Map<string, number>(previous) : new Map<string, number>();
  for (const [id, box] of placements) next.set(id, box.side);
  return next;
}

/** Partition mixed popped-group entries into directory paths and emergent community shell IDs. */
export function partitionPoppedEntries(entries: Iterable<string>): { directories: Set<string>; communities: Set<string> } {
  const directories = new Set<string>();
  const communities = new Set<string>();
  for (const entry of entries) {
    if (isCommunityShellId(entry)) communities.add(entry);
    else directories.add(entry);
  }
  return { directories, communities };
}

/** Format the visible-count part of a 3D Structure directory-hub tooltip without miscounting docs-only folders as zero. */
export function formatDirectoryHubCount(files: number | undefined, docs: number | undefined): string {
  const fileCount = files ?? 0;
  const docCount = docs ?? 0;
  if (fileCount === 0 && docCount > 0) return `${docCount} visible ${docCount === 1 ? "document" : "documents"}`;
  return `${fileCount} visible ${fileCount === 1 ? "file" : "files"}`;
}

const tmpQuietPos = new Vector3();
const tmpQuietProj = new Vector3();
const tmpQuietRight = new Vector3();
const tmpQuietEdge = new Vector3();
const tmpCorridorPos = new Vector3();

/** Creates the Force Graph (3D) view for the Live Documentation Explorer. */
export function createForceGraphView(options: ForceGraphViewOptions): ForceGraphViewApi {
  // A scanner may replace the Explorer long after this view first mounts its canvas and input handlers.
  const lifetime = new AbortController();
  const { signal } = lifetime;
  let resizeObserver: ResizeObserver | undefined;
  const rootName = options.rootName || ".";
  const nestedReposByPath = indexNestedReposByPath(options.nestedRepositories);
  const nestedRepoDirs: ReadonlySet<string> | undefined = nestedReposByPath.size > 0
    ? new Set([...nestedReposByPath.values()].filter(repo => repo.state === "initialized").map(repo => repo.path))
    : undefined;
  let hoveredNestedDir: string | null = null;
  const nestedRepoGlyph = (repo: NestedRepository): HTMLSpanElement => {
    const span = document.createElement("span");
    span.className = "force-graph-nested-glyph";
    span.dataset.nestedPath = repo.path;
    span.title = formatNestedRepoStatus(repo, rootName);
    span.setAttribute("aria-hidden", "true");
    span.innerHTML = nestedRepoGlyphMarkup("force-graph-nested-svg");
    span.addEventListener("pointerenter", () => {
      if (!pointerMay().hover || draggingCamera || draggingNode) return;
      if (hoveredNestedDir !== repo.path) {
        hoveredNestedDir = repo.path;
        updateAttention();
      }
    });
    span.addEventListener("pointerleave", () => {
      if (hoveredNestedDir === repo.path) {
        hoveredNestedDir = null;
        updateAttention();
      }
    });
    return span;
  };
  const {
    state,
    graphData,
    nodesById,
    resolveLinkEndpoint,
    relatedDocLinks,
    hasBundledDoc = () => true,
    onShowBundledDoc
  } = options;

  const currentDirectories = new Set<string>();
  for (const node of graphData.nodes) {
    for (let directory = parentDirectory(node.codeRelativePath); ; directory = parentDirectory(directory)) {
      currentDirectories.add(directory);
      if (!directory) break;
    }
  }
  for (const link of relatedDocLinks ?? []) {
    const docPaths = link.sourceId.startsWith("related:") ? [link.sourceId.slice(8), link.targetPath] : [link.targetPath];
    for (const docPath of docPaths) {
      if (!docPath) continue;
      for (let directory = parentDirectory(docPath); ; directory = parentDirectory(directory)) {
        currentDirectories.add(directory);
        if (!directory) break;
      }
    }
  }

  const emptyHint = document.createElement("div");
  emptyHint.className = "force-graph-empty";
  emptyHint.hidden = true;
  const emptyWords = document.createElement("span"), openDeeper = document.createElement("button");
  openDeeper.type = "button";
  let deeperDirectory: string | null = null;
  let emptyBox = "";
  openDeeper.addEventListener("click", () => { if (deeperDirectory !== null) options.onOpenDirectory(deeperDirectory); });
  emptyHint.append(emptyWords, openDeeper);
  requireElement("view-graph").append(emptyHint);

  let forceGraphInstance: SpatialRenderer<ForceGraphNode, ForceGraphLink> | null = null;
  const simulation = forceSimulation<ForceGraphNode>([], 3).stop();
  const nodeCache = new Map<string, ForceGraphNode>();
  const linkCache = new Map<string, ForceGraphLink>();
  let dataById: ReadonlyMap<string, SpatialGraphNode> = new Map();
  let fullGraphLinks: readonly SpatialGraphData["links"][number][] = [];
  /** Whether a sphere is a document (`document` or legacy `related:*`), kept visible and un-dimmed when Show Docs is on. */
  const isDocument = (id: string): boolean =>
    id.startsWith("related:") || isDocumentArchetypeLike((dataById.get(id) ?? nodeCache.get(id) ?? nodesById.get(id))?.archetype);
  // The one force that moves the spheres, the links it builds its springs from, the constant strength it eases at (one for
  // the first picture, a change of the forces and a hand; the update energy from a membership change until the next of
  // those, ticket C2), and the layout last fed, since a new layout unfolds the picture afresh (2026-10-21).
  let motion: MotionForce<ForceGraphNode> | null = null;
  let heldLinks: readonly ForceGraphLink[] = [];
  /** The hands' and plates' members the motion holds round their hubs (Structure Members, 2026-12-02). */
  let heldLifts: readonly MemberLift[] = [];
  let strength = 1;
  let shownLayout: string | null = null;
  let shownWholeRoot = false;
  // The moment of the history shown in place of today, the renames to re-key the caches by before the next render,
  // and the energy that render feeds the change at (ticket C4, 2026-10-18).
  let moment: HistoryMoment | null = null;
  let historyChanges: HistoryChanges | null = null;
  /** Today's graph cut to the files a scan has finished so far, while the scan trial plays; null otherwise (2026-11-22). */
  let arriving: ExplorerGraphPayload | null = null;
  /**
   * What a person asked about directly and the picture holds, the pins, the subject, the inspected file or hub, a path's
   * files; none while the picture is the layout's start. A step of the history never dims it (2026-11-19).
   */
  let askedAbout: ReadonlySet<string> = new Set();
  let pendingRenames: Renames = NO_RENAMES;
  let pendingEnergy: number | undefined;
  let membership = "";
  let forceSettings = "";
  let sizeSettings = "";
  /** Remember each settled arrangement and camera pose across Display switches, Connected group, and Structure <-> Flow. */
  const layoutPoseMemory = new LayoutPoseMemory();
  const filterPoseCache = layoutPoseMemory.nodes;
  let showingConnected = false;
  let lastExtentKey = "";
  let lastPoppedCommunitiesKey = "[]";
  let changingExtent = false;
  let lastScopeKey = "";
  let lastFilterKey = "";
  let poseSettled = false;
  let lastWasFilterToggle = false;
  /** The focused id of the last completed render, to frame a subject that changes at zero hops (2026-12-01). */
  let previousFocusedId: string | null = null;
  /** Pin signature of the last completed render so pinning a neighbor never steers or drift-tracks an idle camera. */
  let previousPinsKey = "";
  let wireWidth: number | undefined;
  let shownVeilFrost = -1;
  let shownChamberStyle: ChamberStyleChoice | null = null;
  let shownChamberShape: ChamberShape = "cube";
  let reportedUnshown = -1;
  let lastReportedMembraneSig = "";
  let activeHopId: string | null = null;
  let syncUnshownCount = (): void => {};
  let pictureRevision = 0;
  let motionRevision = 0;
  /** The places last drawn for a change of the motion's, whether a change has been held back since, and how many were. */
  let drawnPlaces: ShownPlaces | null = null;
  let motionHeld = false;
  let motionUndrawn = 0;
  let placedNames = "";
  let attentionSettings = "";
  let focusedId: string | null = null;
  /** Whether wheel-zoom keeps `focusedId` anchored in place on screen until the user manually orbits or pans away. */
  let wheelTracksFocus = false;
  let selectedId: string | null = null;
  let focusedDirectory: string | null = null;
  let explicitDirectoryFocus = false;
  let explicitNodeFocus = false;
  let hoveredId: string | null = null;
  let updateAttention = (): void => {};
  let active = false;
  let animation = 0;
  let focusMotion: { started: number; camera: CameraPoint; target: CameraPoint; anchor?: CameraPoint } | null = null;
  let following = false;
  let userNavigatedCamera = false;
  /** Whether the camera stands where a change of layout put it back, and no hand has moved it since: nobody has stepped back from the room. */
  let cameraPutBack = false;
  let landingSightlineApplied = false;
  let landingBearingDir: CameraPoint | null = null;
  let suppressNextCanvasPressUntil = 0;
  /** Orbit-preserving damped tracking of the active subject or pinned/path centroid while physics evolves. */
  let trackingLocked = false;
  let trackingAnchor: CameraPoint | null = null;
  let lastFocusFrameAt = 0;
  let historyCameraIntent: "scope" | "subject" | null = null;
  let framedPicture = "";
  let fittingScope = false;
  let retainedScope = new Set<string>();
  let pathScope: readonly string[] = [];
  let zoomMotion: {
    started: number;
    from: CameraPoint;
    fromTarget: CameraPoint;
    to: CameraPoint;
    toTarget: CameraPoint;
    /** How long it takes, in milliseconds; a turn of the wheel's when it says nothing. */
    lasts?: number;
    cursor?: { x: number; y: number; anchor: CameraPoint };
  } | null = null;
  /** The camera a person had set when they left for 2D, and the picture it looked at: coming back to that picture gives it back. */
  let leftCamera: { position: CameraPoint; target: CameraPoint; tracking: boolean; scope: string } | null = null;
  let leaders: SVGSVGElement;
  let actionBody: SpatialLabelBody | undefined;
  let focusLabel: HTMLButtonElement | null = null;
  const nameLabels = new Map<string, HTMLButtonElement>();
  let labelSides = new Map<string, number>();
  /** Saved layout label sides re-applied once a cached-pose return glide settles (subject to fresh collision checks). */
  let pendingRestoredLabelSides: Map<string, number> | null = null;
  let movingName: { id: string; at: number; travel: number } | undefined;
  let labelSizes = new WeakMap<HTMLButtonElement, { width: number; height: number; text: string; availableWidth: number; role: string }>();
  let labelPriorities = new Map<string, number>();
  let labelNames = new Map<string, string>();
  /** The reveal of the picture (2026-10-28): the order its spheres enter in, the live objects and wires of the whole, and how many have entered. */
  let reveal: { order: string[]; nodes: Map<string, ForceGraphNode>; links: ForceGraphLink[]; shown: number } = { order: [], nodes: new Map(), links: [], shown: 0 };
  // Grow only after the current piece has been drawn. Each piece receives a physics call and a visible frame.
  let spheresOnScreen = 0;
  /**
   * The scope of the picture (2026-10-31): each shown sphere's hop from what was asked about, how many connected spheres
   * each leaves out, and which hop is the frontier, drawn dimmed.
   */
  let scopeHops = new Map<string, number>();
  let scopeBeyond = new Map<string, number>();
  /** The spheres that wear a ring: with Group Wrappers Off, those with connections left out; with any wrapper on, none (2026-11-18). */
  let ringed = new Set<string>();
  /** The groups shown only by their seed: the seed's id to the group's size in files (2026-11-02). */
  let scopeGroups = new Map<string, number>();
  let frontierHop = Infinity;
  /**
   * The wrappers, the Group Wrappers experiment (2026-11-05): each wrapped body's phantom packing and hull, by a key of its
   * packing inputs, built as the picture asks for them; the nodes wrapped in the picture with their keys,
   * a group's seed or a directory shell; the wrappers bursting open, with the place a popped shell stood; the
   * places the files and shells a pop releases are born at; and the directories popped open, the view's own memory for
   * this experiment rather than the URL's.
   */
  const bodies = new Map<string, { shape: GroupShape; hull?: WrapperHull }>();
  let bodyWork: string[] = [];
  /**
   * The bodies a picture waits for, each part packed, by key (2026-11-07, third round), with the frame that packs on; and
   * the bodies of the bubbles a pop releases, taken from the popped body's packing, by the shell id each becomes.
   */
  let packing = new Map<string, BodyBuilding>();
  let packingFrame = 0;
  const releasedBodies = new Map<string, GroupShape>();
  // A popped child can inherit its parent's packing only within the same snapshot and size settings.
  let wrappedSettings = "";
  /** The bodies with veiled chambers under the picture's outside-in fair budget (`allocatePictureUnits`, 2026-12-06). */
  let pictureVeiled = new Set<string>();
  /** Per-body unit allocations from the outside-in fair budget allocator (`allocatePictureUnits`, 2026-12-06). */
  let pictureAllocations = new Map<string, PictureBodyAllocation>();
  /** Per-body hop priority saved from the last render so dynamic frustum re-allocation preserves hop tiers. */
  let bodyHops = new Map<string, number>();
  /** True when the current picture exceeded `DRAWN_FILES` so camera-proximity unit prioritization stays active. */
  let hadBudgetPressure = false;
  let lastProximityAllocKey = "";
  let lastProximityAllocAt = -Infinity;
  let lastShellScreenRadii = new Map<string, number>();
  let lastShellInFrustum = new Map<string, boolean>();
  /** Closed shells currently expanded for In-Place Interior Peek (`R_px >= 95`, collapse hysteresis `< 75`). */
  let peekingShells = new Set<string>();
  /** Camera-to-target distance at the last auto-framed arrival/fit pose; peek unlocks only when zooming closer. */
  let peekArrivalDistance = Number.NaN;
  /** Hysteresis latch recording whether the camera has zoomed closer than resting arrival framing. */
  let peekZoomEngaged = false;
  /** Interior file currently hovered inside a peeking shell (`null` when none). */
  let hoveredUnitFile: { seed: string; id: string; enteredAt: number; immediate?: boolean } | null = null;
  /** Interior file currently selected / inspected in place inside a closed peeking shell (`null` when none). */
  let selectedUnitFile: PeekedFileSelection | null = null;
  /** Timestamp of the last wheel zoom tick so stationary-cursor hover wires wait 350 ms after scrolling stops. */
  let lastWheelAt = -Infinity;
  /** Cached state for live pooled peek wires drawn from the active hovered/inspected interior file. */
  let activePeekWireKey = "";
  let activePeekWireCount = 0;
  let peekPartnerRoles = new Map<string, "offers" | "uses" | "both">();
  let peekPinButton: HTMLButtonElement | null = null;
  let pointerOverPeekPin = false;
  let communityLandmarkNames = new Map<string, string>();
  let communityTooltips = new Map<string, string>();
  let mixedCommunityIds = new Set<string>();
  const peekLabels = new Map<string, HTMLButtonElement>();
  const folderSkinChips = new Map<string, HTMLButtonElement>();
  let allocatedShown = new WeakMap<readonly BodyUnit[], SpatialWrapperUnit[]>();
  let wrapped = new Map<string, string>();
  /** A burst's clock starts at the first frame after its pop, since the pop's own render can outlast the burst (found 2026-11-05). */
  const bursts = new Map<string, { started: number | null; key: string; fit: number; place?: Placed }>();
  const bornAt = new Map<string, Placed>();
  let popped = new Set<string>();
  /** Popped directories and communities restored from URL/history state before the next render applies them. */
  const initialPoppedPartitions = options.initialPopped?.size ? partitionPoppedEntries(options.initialPopped) : null;
  let pendingPopped: Set<string> | null = initialPoppedPartitions?.directories.size ? initialPoppedPartitions.directories : null;
  let pendingPoppedCommunities: Set<string> | null = initialPoppedPartitions?.communities.size ? initialPoppedPartitions.communities : null;
  /**
   * Zero hops, a trial (2026-11-27): the directories the picture draws as bubbles of their own, asked about whole at zero
   * hops in the connections layout, none otherwise; the shells that draw them, at hop 0; and the pops of those bubbles and
   * of the bubbles inside them, kept apart from `popped` so that opening what was asked about never cuts the shells of
   * what stands around it, and ignored while no directory is drawn so.
   */
  let pinnedNow: readonly string[] = [];
  let pinnedShells = new Set<string>();
  let pinnedPopped = new Set<string>();
  /**
   * The lone files, documents, and neighbour directory bubbles one step away at zero hops, named at rest whatever size
   * they draw (2026-11-27; extended to small neighbour shells 2026-12-14): the picture holds only a handful of one-hop
   * neighbours around a pinned subject, and beside a large pinned directory bubble even a two-file neighbour bubble can
   * project below `nameAt` while a one-file lone neighbour is named.
   */
  let namedAtRest = new Set<string>();
  /** Whether a directory is one drawn as a pinned bubble, or stands inside one, so that its pop is the pinned bubble's. */
  const inPinned = (directory: string): boolean => pinnedNow.some(root => under(directory, root));
  /** Every pop the picture draws now: the shells', and the pinned bubbles' while any is drawn. */
  const poppedNow = (): Set<string> => new Set([...popped, ...[...pinnedPopped].filter(inPinned)]);
  /** The directory shells of the picture, by id, and the names a popped directory keeps, a click on which wraps it again. */
  let shells = new Map<string, DirectoryShell>();
  /** Whether unpinned Scan-root 3D Flow overview with emergent Leiden communities is active for the current render (2026-12-06). */
  let scanRootFlowActive = false;
  /** Emergent community and sub-community shells currently drawn in Scan-root 3D Flow, by shell id. */
  let communityShells = new Map<string, CommunityShell>();
  /** Macro emergent communities for the current main component, retained for wrap-back chips. */
  let macroCommunities: readonly EmergentCommunityShell[] = [];
  /** Popped emergent community and sub-community shell ids. */
  let poppedCommunities = new Set<string>();
  /** Node ids belonging to the main connected mass at the root (for Kuiper-belt physics and smart framing). */
  const starOverview = { maxPx: 2.8, baseDist: Infinity };
  let flowRootIsolateIds = new Set<string>();
  let flowRootMainIds = new Set<string>();
  /** Top detached Flow-root communities (>= 25 files) shared by both automatic core framing and priority labelling. */
  let secondaryLandmarkIds = new Set<string>();
  /** Wrapped group seeds packed with internal `bubbleOf` chambers (`centre: undefined`), whose duplicate center dot is hidden. */
  let chamberedGroups = new Set<string>();
  /** Mass-weighted per-node charge/gravity/files overrides active in Scan-root 3D Flow overview. */
  let flowNodeWeights = new Map<string, SpatialNodeWeights>();
  /** Cached per-file apical/basal polarity and external doorway opening counts derived once per source/room snapshot. */
  let polaritySource: ExplorerGraphPayload | null = null;
  let doorwayShape: ChamberShape = "cube";
  let doorwayScopeKey = "";
  /** The openings that are windows of the room one stands in. */
  let roomWindowsById = new Map<string, number>();
  let baseFilePolarities = new Map<string, SpatialNodePolarity>();
  let doorwayOpeningsById = new Map<string, number>();
  /** Live studio visual study state preserved across renderer construction and toggled synchronously with zero re-layout. */
  /** Active per-node polarities (files + macro/directory/island shells) for the current 3D Flow render. */
  let flowNodePolarities = new Map<string, SpatialNodePolarity>();
  /** Popped emergent-community wrap-back chips. */
  const poppedCommunityChips = new Map<string, HTMLButtonElement>();
  /** The hidden files the pops show (2026-11-06): with the shells, drawn as bright as a shown file. */
  let released = new Set<string>();
  /** The lone files (2026-11-18): each the only hidden file of its directory, standing where its shell would stand. */
  let loneFiles = new Set<string>();
  /**
   * The bubbles of the Structure layout (2026-11-07, the bag of cells), by their hubs' ids: each a hub the picture shows
   * none of whose children it shows, drawn as the body of what stands under its directory. Their pops are the opened
   * directories (`state.openDirectories`, the 2D's and the address's), never the view's own `popped`, the Connections'.
   */
  let cells = new Map<string, StructureCell>();
  /**
   * The files standing in their hubs' places, by id, with the names their hubs' chains give them: a hub at the frontier
   * with one file under it, which no bubble wraps since none may show one cell (the owner, 2026-11-07).
   */
  let loneNames = new Map<string, string>();
  /** Canonical single-file directory hubs replaced by their files in the Structure picture. */
  let directoryRepresentatives = new Map<string, string>();
  /** The bubbles popped for the picture waiting to be built, whose bursts have begun: a burst plays once, however long the wait. */
  let poppingCells = new Set<string>();
  /** The structure layout's spokes with Group Wrappers on (2026-11-08): each child's rest length and place about its hub. */
  let spokesOf: Map<string, Spoke> | null = null;
  /** What each shell's skin shows within it, with its files' colours, by its packing. */
  let shownUnits = new WeakMap<GroupShape, SpatialWrapperUnit[]>();
  // A palette chosen later (the colour pass, 2026-11-16): the files within a skin take their kinds' new colours, the
  // ground, lights and skins theirs, and every sphere, wire, ring and the key are read again. Nothing is laid out
  // again, and the camera and what is pinned stay as they are.
  const stopPalette = whenPaletteChanges(() => {
    shownUnits = new WeakMap();
    allocatedShown = new WeakMap();
    fileLooks = new Map();
    activePeekWireKey = "";
    const instance = forceGraphInstance;
    if (!instance) return;
    emphasizeBodies(instance.graphData().nodes);
    instance.repaint();
    refreshWrappers();
    syncPeekWires(performance.now());
    drawLegend();
    pictureChanged();
  });
  /**
   * The step of the history inside the wrappers (2026-11-11, the owner's "Is it possible to still get the illumination of
   * the changed node even if it's buried deep in the bubbles?"): each wrapped body's units as the step colours them and how
   * its skin carries the step, by the body's node, with the units they were coloured from and what of the step they were
   * coloured for, so that a body is coloured again only when that changes; and the files each packing holds, by path.
   */
  let emphasized = new Map<string, { base: readonly SpatialWrapperUnit[] | undefined; key: string; units: readonly SpatialWrapperUnit[] | undefined; skin: { lit: boolean; alpha: number } }>();
  const bodyMembers = new WeakMap<GroupShape, ReadonlySet<string>>();
  const poppedChips = new Map<string, HTMLButtonElement>();
  /** The radius each popped directory's skin had when it was popped, which its name stands beside (2026-11-07, third round). */
  const poppedSkins = new Map<string, number>();
  let onScreenIds = new Set<string>();
  /** The room each wrapped group's seed keeps in the field, its wrapper's radius; a shell's body is its own radius. */
  let wrapperRoom = new Map<string, number>();
  /** Whether the renderer was last handed wrappers to draw: while off and never on, nothing of this is touched. */
  let wrappersHanded = false;
  let attentionAlpha: (id: string) => number = () => 1;
  let drawLegend = (): void => {};
  /**
   * Whether the picture is wrapped, by the tuning's choice: in the connections layout its unreached groups and its
   * directory shells, and since 2026-11-07 in the structure layout its hubs at the frontier, as bubbles (`cells`).
   */
  const wrapping = (): boolean => state.tuning.forceGraph.groupWrappers !== "off";
  /** Whether the connections layout's shells are drawn, whose pops are the view's own (`popped`). */
  const shelling = (): boolean => wrapping() && state.spatialLayout === "flow";
  const hullOf = (id: string): WrapperHull | undefined => {
    const key = wrapped.get(id) ?? bursts.get(id)?.key;
    return key === undefined ? undefined : bodies.get(key)?.hull;
  };
  /** A wrapped node's body, its packing built from the leaves when the picture names it (2026-11-06, second round). */
  const shapeOf = (id: string): GroupShape | undefined => {
    const key = wrapped.get(id) ?? bursts.get(id)?.key;
    return key === undefined ? undefined : bodies.get(key)?.shape;
  };
  /**
   * How much a wrapper is drawn smaller than its hull: never, since the second round of November 6, when a wrapped
   * group's skin, like a directory shell's, is drawn at its body's true size.
   */
  const fitOf = (id: string): number => bursts.get(id)?.fit ?? 1;
  /**
   * The scan's two counts of every file, for the marbles (2026-11-17): today's, or the moment's of the history shown,
   * never what the picture happens to show, so that a filter such as Show Tests repaints no ball.
   */
  let scanCounts: ReadonlyMap<string, MarbleCounts> = new Map();
  /** Each file's colour and marble under the palette in force and the scan's counts, by id, drawn afresh when either changes. */
  let fileLooks = new Map<string, { color: Colour; marble: Marble | null }>();
  /**
   * How a file or hub is coloured: its kind's colour; or, with the marbles on, a file's far tint, its glass and veins
   * mixed as from far away, with the marble drawn on it at close range. A hub is its kind's colour in both.
   */
  const fileLook = (id: string, archetype: string | undefined): { color: Colour; marble: Marble | null } => {
    let look = fileLooks.get(id);
    if (!look) {
      const marble = marblesDrawn() ? marbleOf(id, archetype, scanCounts) : null;
      fileLooks.set(id, look = { color: marble ? marbleTint(marble.glass, marble) : spatialNodeStyle(archetype).color, marble });
    }
    return look;
  };
  /** Map pure `BodyUnit` records to `SpatialWrapperUnit`s with palette-derived file colours and cached bottom-up concave SDF inner chambers. */
  const mapBodyUnits = (shape: GroupShape, raw: readonly BodyUnit[]): SpatialWrapperUnit[] => raw.map(unit => {
    if (unit.kind !== "file") {
      const veilTint = unit.veiled && unit.veiledContents ? veiledBagTint(unit.veiledContents.archetypes) : undefined;
      const chamber = innerChamberSdf(shape, unit);
      return { ...unit, color: undefined, chamber, ...(veilTint !== undefined ? { veilTint } : null), ...(unit.veiled && unit.veiledContents ? { veilContents: unit.veiledContents } : null) };
    }
    const look = fileLook(unit.id, unit.archetype);
    const hollow = Boolean(spatialNodeStyle(unit.archetype).hollow);
    const openings = roomWindowsById.get(unit.id) ?? 0;
    return {
      ...unit, color: look.color,
      ...(look.marble ? { marble: look.marble } : null),
      ...(hollow ? { hollow: true } : null),
      ...(openings > 0 ? { doorway: true, openingCount: openings } : null)
    };
  });
  /** What a wrapped body's skin shows within it: every allocated file, in its kind's colour, and every inner or veiled concave SDF chamber. */
  const plainUnitsOf = (id: string): readonly SpatialWrapperUnit[] | undefined => {
    const shape = wrapped.has(id) ? shapeOf(id) : undefined;
    if (!shape?.units) return undefined;
    const allocated = pictureAllocations.get(id);
    if (allocated) {
      let mapped = allocatedShown.get(allocated.units);
      if (!mapped) allocatedShown.set(allocated.units, mapped = mapBodyUnits(shape, allocated.units));
      return mapped;
    }
    let units = shownUnits.get(shape);
    if (!units) shownUnits.set(shape, units = mapBodyUnits(shape, shape.units));
    return units;
  };
  /** What a wrapped body's skin shows within it, as the step of the history shown colours it (`emphasizeBodies`). */
  const unitsOf = (id: string): readonly SpatialWrapperUnit[] | undefined => {
    const plain = plainUnitsOf(id), coloured = emphasized.get(id);
    return coloured && coloured.base === plain ? coloured.units : plain;
  };
  /** How a wrapped body's skin carries the step of the history shown. */
  const PLAIN_SKIN = { lit: false, alpha: 1 };
  const skinOf = (id: string): { lit: boolean; alpha: number } => emphasized.get(id)?.skin ?? PLAIN_SKIN;
  /** Whether a node stands wrapped now: wrapping, and a group's seed or a directory shell with its hull built. */
  const isWrapped = (id: string): boolean => wrapping() && wrapped.has(id) && !!bodies.get(wrapped.get(id)!)?.hull;
  /** A ring marks connections beyond the picture, the sign of more only while no wrapper is drawn (`ringedSpheres`). */
  const hasRing = (id: string): boolean => ringed.has(id);
  /** How many files use each file, today or at the moment shown. */
  const usersByGraph = new WeakMap<ExplorerGraphPayload, Map<string, number>>();
  const usersNow = (): Map<string, number> => {
    const graph = moment?.graph ?? graphData;
    let users = usersByGraph.get(graph);
    if (!users) {
      const documents = new Set(graph.nodes.filter(node => isDocumentArchetypeLike(node.archetype)).map(node => node.id));
      usersByGraph.set(graph, users = usersOf(graph.links, id => documents.has(id)));
    }
    return users;
  };
  const noCoverage = new Map<never, never>();
  /**
   * The marks of its backing a sphere wears (the trial of 2026-11-27, historical parity 2026-12-12): the 2D cards'
   * facts, whatever kinds the sidebar shows, computed from each moment's own edges and doc links while scrubbing
   * history, and no ring of backing while a ring means more (Group Wrappers Off); `historyRim` says the history's
   * change rim is drawn on it, which wins its edge while leaving the test-backed ring intact.
   */
  const backingOf = (node: { id: string; archetype?: string }, historyRim: boolean): SphereBacking =>
    sphereBacking(
      backingFacts(
        node.id,
        node.archetype,
        (moment ? moment.testCoverage : options.testCoverage) ?? noCoverage,
        (moment ? moment.docCoverage : options.docCoverage) ?? noCoverage
      ),
      { wrappersOff: !wrapping() },
      historyRim
    );
  /**
   * Whether a shown sphere is dimmed: at the last hop shown, or an unreached group's seed or a lone file one past it
   * (2026-11-18); never at hop 0. A directory shell and the files a pop shows stand one past the hops too, and are
   * never dimmed for it (2026-11-06): the shell is a body the eye should find at once, and what a pop releases is what was
   * asked to be seen. Nor is a bubble of the structure layout, which stands at the frontier as a shell does (2026-11-07).
   * Nor is a document (2026-11-27): a switch asked for it, as a pop asks for what it releases; dimmed at the last hop and
   * drawn as small as a file with no symbols, the seven of `types.ts` at one hop could not be found by eye.
   */
  const atFrontier = (id: string): boolean => {
    const hop = scopeHops.get(id);
    return hop !== undefined && hop > 0 && hop >= frontierHop && !shells.has(id) && !communityShells.has(id) && !released.has(id) && !cells.has(id) && !loneNames.has(id) && !isDocument(id);
  };
  let actionStrip: HTMLDivElement | null = null;
  let actionNote: HTMLDivElement | null = null;
  let doorTooltip: HTMLDivElement | null = null;
  let hoveredApertureIndex = -1;
  let actionTargetId: string | null = null;
  /** Nodes currently lit by hover or active path attention, shared with label styling. */
  let attentionNodes: Set<string> | null = null;
  /** Role of each reference partner of a hovered file sphere (`offers` = partner offers to hovered, `uses` = partner uses hovered, `both` = reciprocal; 2026-11-25). */
  let hoverPartnerRoles = new Map<string, "offers" | "uses" | "both">();
  let menuTargetId: string | null = null;
  let shellPicker: { ids: ReadonlySet<string>; close(): void } | null = null;
  let menuEpoch = 0;
  let inspectedActionId: string | null = null;
  let seenInspectionKey = "";
  /** The node the pointer touches now: it shows at once only that it can be pressed (the cursor, a wrapper's rim). */
  let pointerHoverId: string | null = null;
  /** The wire the pointer touches now, by its key, when it touches no node. */
  let touchedWire: string | null = null;
  let hoveredWireLink: ForceGraphLink | null = null;
  let linkVisibleFn: (link: ForceGraphLink) => boolean = () => true;
  let lastFocusedEndpointsSig = "";
  /**
   * The pointer's rest (`pointerRest.ts`, 2026-11-19), and the node it has rested on, whose name, actions, lit wires
   * and the fading of the rest show; kept while the pointer crosses to that node's actions.
   */
  let rest: PointerRest = NO_REST;
  let restedId: string | null = null;
  let lastDirectPointerSurface: HoverCorridorSurface = "body";
  let lastDirectRested: { id: string; at: RestPoint; surface: HoverCorridorSurface } | null = null;
  /** A finger on the picture: a touch is deliberate, so what it touches is rested on at once. */
  let touching = false;
  /**
   * The building (2026-11-15, `forceGraphBuilding.ts`): when it began and when its work last stopped, the phase the
   * container shows, whether a perspective change into this view is playing, and whether the pointer has moved since
   * building last began or one last stepped back, from where its events last stood.
   */
  let building: Building = NOT_BUILDING;
  let shownBuilding: "idle" | "begun" | "shown" = "idle";
  let transitioning = false;
  let movedSinceBuilding = false;
  let lastPointer: { x: number; y: number } | null = null;
  let pointerPosition: { x: number; y: number } | null = null;
  let pointerPickNeeded = false;
  let pickedCamera: number[] = [];
  let pickedProjection: number[] = [];
  let pickedFrame: DOMRect | null = null;
  let pointerOverActions = false;
  let overFocusLabel = false;
  let draggingNode = false;
  /**
   * Whether the picture is arriving after an act a person asked for, a change of what is shown or of the forces, during
   * which the motion takes a larger part of each frame (`arrivingBudget`, 2026-12-03); and the measures that part is
   * paced by: when the last frame began, the drawing's own milliseconds a frame, and the motion's in the frame now.
   */
  let afterAct = false, lastFrameAt = 0, drawingMs = 40, physicsMs = 0;
  let draggingCamera = false;
  /** The file a direct primary click last pinned or let go; a second click close on it reads that file, even while building. */
  let lastPinnedFile: LastPinnedFile | null = null;
  let lastReleasedPointerId: number | null = null;
  let forwardingLabelOrbit = false;
  const setCameraDragCursor = (mode: "pan" | "orbit" | null): void => {
    const el = document.getElementById("graph-svg");
    if (!el) return;
    if (mode) el.dataset.cameraDrag = mode;
    else delete el.dataset.cameraDrag;
  };
  const setNodeDragCursor = (dragging: boolean): void => {
    const el = document.getElementById("graph-svg");
    if (!el) return;
    if (dragging) el.dataset.nodeDrag = "true";
    else delete el.dataset.nodeDrag;
  };
  let pendingLabelPress: { button: HTMLButtonElement; gesture: SpatialLabelGesture; startOrbit: () => void; cancel: () => void } | null = null;
  let activeLabelRightPointer: number | null = null;
  let suppressLabelContextMenu = false;
  let clearContextMenuSuppressionTimer = 0;
  const activePointers = new Set<number>();
  const pointerCoords = new Map<number, { x: number; y: number }>();
  let touchMidStart: { x: number; y: number } | null = null;
  let cancelCanvasPress = (): void => {};
  let cancelPress = (): void => {};
  let interrupt: (releaseTracking?: boolean) => void = () => {};
  let cancelGesture = (): void => {};
  let hideActionsTimer = 0;
  let primaryAction: HTMLButtonElement | null = null;
  let centreAction: HTMLButtonElement | null = null;
  let moreAction: HTMLButtonElement | null = null;
  let pausedAt = 0;
  let subjectAnchor: { x: number; y: number } | null = null;
  let simulationRunning = true;
  let ready = false;
  let framedDirectoryScope = "";
  let frameDirectory = (): void => {};
  /**
   * Those waiting for the view to be ready: a frame drawn, and no picture waiting for its bodies to be packed, since a
   * picture that waits stands as it was and the perspective transition into it must see the picture it arrives at, not
   * the one before (the root's check of the third round, 2026-11-07).
   */
  const readyWaiters: Array<() => void> = [];
  /** The files a transition asked to reveal while the picture waited for its bodies; revealed once it is built. */
  let pendingReveal: readonly string[] | null = null;
  const linkKey = (link: { kind: string; source: string | { id: string }; target: string | { id: string } }): string =>
    `${link.kind}|${resolveLinkEndpoint(link.source)}|${resolveLinkEndpoint(link.target)}`;

  /** Active hovered reference-wire key when isolating a single wire around a focused subject (null at rest or on a path). */
  const activeFocusedWireHoverKey = (): string | null =>
    !hoveredId && touchedWire !== null && hoveredWireLink !== null
      && hoveredWireLink.kind !== "containment" && hoveredWireLink.kind !== "related-doc" && hoveredWireLink.kind !== "cited-by"
      && focusedId !== null && !pathScope.length
      && (Boolean(state.selectedNode) || (state.pins?.entries.length ?? 0) > 0)
      ? touchedWire
      : null;

  /** Today's file, by its id, as it stands at the moment shown; today's id when today is shown. */
  const fileAt = (id: string): string | undefined => (moment ? moment.fileAt(id) : id);
  /** Today's directory as it stands at the moment shown. */
  const directoryAt = (directory: string): string => (moment ? moment.directoryAt(directory) : directory);
  function pictureChanged(): void {
    pictureRevision++;
    pointerPickNeeded = true;
  }

  /** Projected drawn CSS-pixel radius of `node`, matching wrapper and overview-star sizing. */
  function drawnScreenRadiusOf(node: ForceGraphNode, camera: Camera, target: Vector3, viewportWidth: number, sphereScale: number): number | null {
    if (node.x === undefined || node.y === undefined || node.z === undefined
      || !Number.isFinite(node.x) || !Number.isFinite(node.y) || !Number.isFinite(node.z)) return null;
    const worldR = visualWorldRadiusOf(node, sphereScale);
    tmpQuietPos.set(node.x, node.y, node.z);
    tmpQuietProj.copy(tmpQuietPos).project(camera);
    if (tmpQuietProj.z < -1 || tmpQuietProj.z > 1) return null;
    tmpQuietRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    tmpQuietEdge.copy(tmpQuietPos).addScaledVector(tmpQuietRight, worldR).project(camera);
    const perspR = Math.abs(tmpQuietEdge.x - tmpQuietProj.x) * viewportWidth * 0.5;
    return node.overview
      ? overviewRadius(perspR, node.overview.maxPx, camera.position.distanceTo(target), node.overview.baseDist)
      : perspR;
  }

  function measureNodeRadiusPx(node: ForceGraphNode, knownRadiusPx?: number): number | null {
    if (knownRadiusPx !== undefined) return knownRadiusPx;
    const instance = forceGraphInstance;
    if (!instance) return 0;
    const rect = instance.renderer().domElement.getBoundingClientRect();
    if (!(rect.width > 0 && rect.height > 0)) return 0;
    const camera = instance.camera();
    const target = (instance.controls() as { target: Vector3 }).target;
    const sphereScale = spatialSizeScale(target, camera, rect.height, state.tuning.forceGraph.nodeZoomResistance);
    return drawnScreenRadiusOf(node, camera, target, rect.width, sphereScale);
  }

  /** Shared predicate for unselected, unpinned quiet overview isolates below `QUIET_STAR_MIN_PX` (also guards `labelBodies`). */
  function isQuietNode(node: ForceGraphNode, knownRadiusPx?: number): boolean {
    const hasOverview = node.overview !== undefined;
    const isIsolate = flowRootIsolateIds.has(node.id);
    if (!hasOverview && !isIsolate) return false;
    const isSelectedOrPinned = node.id === focusedId || node.id === selectedId || isRetainedFile(fileAt(node.id) ?? node.id);
    if (isSelectedOrPinned) return false;
    const isHoveredOrPartner = node.id === hoveredId || node.id === restedId || Boolean(attentionNodes?.has(node.id));
    if (isHoveredOrPartner) return false;
    const drawnRadiusPx = measureNodeRadiusPx(node, knownRadiusPx);
    if (drawnRadiusPx === null) return true;
    return isQuietOverviewNode({ hasOverview, isIsolate, isSelectedOrPinned, isHoveredOrPartner, drawnRadiusPx });
  }

  /**
   * Picking/corridor predicate: extends `isQuietNode` with tiny (`< 12`-file, `< QUIET_STAR_MIN_PX`) peripheral wrapped
   * fixture islands so they yield to larger shells behind them (while staying clickable in empty space and staying in
   * `labelBodies` at rest via `isQuietNode` so pills still clear 2-sphere satellite clusters).
   */
  function isQuietPickNode(node: ForceGraphNode, knownRadiusPx?: number): boolean {
    if (isQuietNode(node, knownRadiusPx)) return true;
    if (!scanRootFlowActive || flowRootMainIds.size === 0 || flowRootMainIds.has(node.id)
      || secondaryLandmarkIds.has(node.id) || !isWrapped(node.id)) return false;
    const isSelectedOrPinned = node.id === focusedId || node.id === selectedId || isRetainedFile(fileAt(node.id) ?? node.id);
    if (isSelectedOrPinned) return false;
    const isHoveredOrPartner = node.id === hoveredId || node.id === restedId || Boolean(attentionNodes?.has(node.id));
    if (isHoveredOrPartner) return false;
    const drawnRadiusPx = measureNodeRadiusPx(node, knownRadiusPx);
    if (drawnRadiusPx === null) return false;
    return isQuietPeripheralWrapper({
      scanRootFlow: scanRootFlowActive,
      hasMain: flowRootMainIds.size > 0,
      isMain: false,
      isSecondaryLandmark: false,
      isWrapped: true,
      groupFiles: scopeGroups.get(node.id) ?? 1,
      isSelectedOrPinned,
      isHoveredOrPartner,
      drawnRadiusPx
    });
  }

  /**
   * Pick the actual uploaded sphere or wrapper under the pointer, including a press with no preceding hover frame.
   * When direct mesh/wrapper raycast misses (or hits only a quiet overview star), falls back to tiered projected
   * screen-space picking (direct sphere > direct shell > padded sphere > padded shell > quiet star) so interactive
   * targets stay easy to hit while tiny background isolates never steal nearby shells.
   */
  function nodeAt(clientX: number, clientY: number): string | undefined {
    const instance = forceGraphInstance;
    if (!instance) return undefined;
    const directNode = instance.nodeAt(clientX, clientY);
    if (directNode && !isQuietPickNode(directNode)) return directNode.id;
    const rect = instance.renderer().domElement.getBoundingClientRect();
    if (!(rect.width > 0 && rect.height > 0)) return directNode?.id;
    const px = clientX - rect.left, py = clientY - rect.top;
    if (px < 0 || py < 0 || px > rect.width || py > rect.height) return directNode?.id;
    const camera = instance.camera();
    const target = (instance.controls() as { target: Vector3 }).target;
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const projection = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const sphereScale = spatialSizeScale(target, camera, rect.height, state.tuning.forceGraph.nodeZoomResistance);
    const point = new Vector3(), projected = new Vector3(), edge = new Vector3();
    const candidates: ProjectedHitCandidate[] = [];
    for (const node of instance.graphData().nodes) {
      const { x, y, z } = node;
      if (x === undefined || y === undefined || z === undefined || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
      point.set(x, y, z);
      projected.copy(point).applyMatrix4(projection);
      if (projected.z < -1 || projected.z > 1) continue;
      const sx = (projected.x + 1) * rect.width / 2;
      const sy = (1 - projected.y) * rect.height / 2;
      const isShell = node.shellFiles !== undefined || chamberedGroups.has(node.id) || isWrapped(node.id);
      const worldRadius = visualWorldRadiusOf(node, sphereScale);
      edge.copy(point).addScaledVector(right, worldRadius).applyMatrix4(projection);
      const perspRadius = Math.abs(edge.x - projected.x) * rect.width / 2;
      const radius = node.overview
        ? overviewRadius(perspRadius, node.overview.maxPx, camera.position.distanceTo(target), node.overview.baseDist)
        : perspRadius;
      candidates.push({ id: node.id, x: sx, y: sy, radius, depth: projected.z, isShell, quiet: isQuietPickNode(node, radius) });
    }
    return pickNearestProjectedNode(candidates, px, py) ?? directNode?.id;
  }

  /** Whether the map is building now, as the container shows it. */
  const isBuilding = (): boolean => shownBuilding !== "idle";
  /** Keep `aria-busy` scoped to simulation and body packing (`data-building` separately guards reveal/hold/flight). */
  const syncBusy = (container = requireElement("graph-svg")): void => {
    const value = String(simulationRunning || packing.size > 0);
    if (container.getAttribute("aria-busy") !== value) container.setAttribute("aria-busy", value);
  };
  /** What the pointer may begin on a node now (`forceGraphBuilding.ts`). */
  const pointerMay = (): { hover: boolean; press: boolean } => nodePointer({ building: isBuilding(), movedSinceBuilding });

  /**
   * Look at the map's work and show the building it makes: `beginning` when a change of what is shown has just been
   * asked, which begins a building even when its picture is in at once. As building begins, a hover the pointer held
   * ends at once and the pointer counts as still; the wires' hover tooltip is a hover too.
   */
  const isPendingLandingSightline = (): boolean => {
    const nodeCount = forceGraphInstance?.graphData().nodes.length ?? 0;
    return active
      && following
      && !landingSightlineApplied
      && !userNavigatedCamera
      && !fittingScope
      && state.spatialLayout === "flow"
      && !focusedId
      && focusedDirectory === null
      && !pathScope.length
      && !retainedScope.size
      && (state.pins ?? EMPTY_PIN_SET).entries.length === 0
      && nodeCount >= 3
      && nodeCount <= SIGHTLINE_MAX_BODIES;
  };

  function updateBuilding(beginning = false): void {
    const now = performance.now(), reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // While a scan fills the picture (the trial of 2026-11-22) the map does not build: every arrival is a change of what
    // is shown, and a rule that refuses the pointer for the length of a scan would refuse the exploring it was asked for.
    const work = !arriving && (beginning || transitioning || packing.size > 0 || reveal.shown < reveal.order.length || Boolean(motion?.gliding) || isPendingLandingSightline());
    // The flight is the 650 ms from its start; a camera that follows without one, as when the picture has no room to be
    // framed in, is no flight (a history step built for ever so, measured on the scripted sample).
    const flight = !arriving && following && !!focusMotion && !reduced && now - focusMotion.started < 650;
    building = nextBuilding(building, { work, flight }, now);
    const phase = buildingPhase(building, now);
    if (phase === shownBuilding) return;
    const began = shownBuilding === "idle";
    shownBuilding = phase;
    const container = requireElement("graph-svg");
    if (phase === "idle") delete container.dataset.building;
    else container.dataset.building = phase;
    syncBusy(container);
    if (!began) return;
    shellPicker?.close();
    movedSinceBuilding = false;
    window.clearTimeout(hideActionsTimer);
    overFocusLabel = false;
    pointerOverActions = false;
    releasePointerHover();
  }

  /**
   * Whether the pointer itself moved: a move to a new place, or the first move the page sees. An element moving under a
   * still pointer is given a `pointerover` at the same place, and no move (seen in Chromium on 2026-11-11), so it is none;
   * nor does a `pointerover` stand for the first place, which only a move gives.
   */
  function notePointer(event: PointerEvent): void {
    const at = { x: event.clientX, y: event.clientY };
    if (event.type !== "pointermove" && !lastPointer) return;
    if (!lastPointer || lastPointer.x !== at.x || lastPointer.y !== at.y) movedSinceBuilding = true;
    lastPointer = at;
  }

  /**
   * One application-owned pointer target, coalesced with the existing frame loop as the picture changes. What the
   * pointer touches shows at once only that it can be pressed: the cursor, and a wrapper's rim. Its name, its actions,
   * its lit wires, the fading of the rest and a wire's words wait until the pointer has rested on it (the owner,
   * 2026-11-19: no "random text at me every which way as I scroll my mouse across the screen"); the rest is looked at
   * every frame, since it ripens with time alone.
   */
  function clearApertureHover(): void {
    if (doorTooltip) doorTooltip.hidden = true;
    if (hoveredApertureIndex !== -1) {
      hoveredApertureIndex = -1;
      if (forceGraphInstance?.setHoveredAperture(-1)) pictureChanged();
    }
  }

  function clearUnitFileHover(): void {
    if (hoveredUnitFile !== null) {
      hoveredUnitFile = null;
      pointerOverPeekPin = false;
      placedNames = "";
      if (forceGraphInstance?.setHoveredUnit(null)) pictureChanged();
      syncPeekWires(performance.now());
    }
  }

  function setSelectedUnitFile(next: PeekedFileSelection | null): void {
    if (next) lastPinnedFile = null;
    const same = selectedUnitFile?.id === next?.id
      && selectedUnitFile?.seed === next?.seed
      && selectedUnitFile?.openedInspection === next?.openedInspection;
    if (same) return;
    selectedUnitFile = next;
    placedNames = "";
    if (forceGraphInstance?.setSelectedUnit(next?.id ?? null)) pictureChanged();
    syncPeekWires(performance.now());
  }

  /** Whether the pointer lies on or in the short bridge to the active peek-file Pin button. */
  function nearPeekPin(at: { x: number; y: number }): boolean {
    if (pointerOverPeekPin) return true;
    if (!peekPinButton || peekPinButton.hidden) return false;
    const box = peekPinButton.getBoundingClientRect();
    return at.x >= box.left - 18 && at.x <= box.right + 18 && at.y >= box.top - 12 && at.y <= box.bottom + 12;
  }

  /**
   * Active packed interior file owning the docked Pin button, hover highlight, and active label priority.
   * Keeps ownership on an already-selected file until a different hovered file passes the dwell rest
   * (or receives keyboard focus / touch), while preserving instant feedback on first hover.
   */
  function activePeekOwner(now: number): { seed: string; id: string } | null {
    return resolveActivePeekTarget<{ seed: string; id: string }>({
      hovered: hoveredUnitFile && peekingShells.has(hoveredUnitFile.seed) ? hoveredUnitFile : null,
      selected: selectedUnitFile && peekingShells.has(selectedUnitFile.seed) ? selectedUnitFile : null,
      now,
      lastWheelAt,
      touching,
      restMs: PEEK_WIRE_HOVER_REST_MS
    });
  }

  /** Active packed interior file eligible to show live peek wires right now (`350 ms` hover rest after entering & wheel stop, immediate on inspect/focus/tap). */
  function activePeekWireTarget(now: number): { seed: string; id: string } | null {
    if (hoveredUnitFile && peekingShells.has(hoveredUnitFile.seed)) {
      if (isPeekHoverDwellReady({
        now,
        enteredAt: hoveredUnitFile.enteredAt,
        lastWheelAt,
        immediate: hoveredUnitFile.immediate,
        touching,
        restMs: PEEK_WIRE_HOVER_REST_MS
      })) {
        return hoveredUnitFile;
      }
    }
    if (selectedUnitFile && peekingShells.has(selectedUnitFile.seed)) {
      return selectedUnitFile;
    }
    return null;
  }

  /**
   * Synchronize pooled 1-draw-call live wires for an active packed interior file during In-Place Interior Peek:
   * straight, depth-tested, surface-clipped segments in active palette role endpoint colours (`offers` / `uses`),
   * connecting to sibling packed spheres inside the same closed folder or straight through the translucent skin
   * to external free spheres, neighbor unveiled files, or neighbor closed folders (omitting unlocated endpoints).
   */
  function syncPeekWires(now: number): void {
    const instance = forceGraphInstance;
    const owner = instance && !draggingNode && !shellPicker ? activePeekOwner(now) : null;
    if (instance) {
      const visualHoverId = hoveredUnitFile && owner?.id === hoveredUnitFile.id ? hoveredUnitFile.id : null;
      if (instance.setHoveredUnit(visualHoverId)) pictureChanged();
    }
    const activeTarget = instance && !draggingNode && !shellPicker ? activePeekWireTarget(now) : null;
    if (!instance || !activeTarget) {
      if (activePeekWireKey !== "" || activePeekWireCount > 0 || peekPartnerRoles.size > 0) {
        instance?.setPeekWires([]);
        activePeekWireKey = "";
        activePeekWireCount = 0;
        peekPartnerRoles = new Map();
        placedNames = "";
        pictureChanged();
      }
      return;
    }
    const palette = activePalette();
    const baseWidth = state.tuning.forceGraph.linkWidth;
    const nextKey = `${activeTarget.seed}\0${activeTarget.id}\0${pictureRevision}\0${baseWidth}\0${palette.role.offers}\0${palette.role.uses}\0${palette.kind.document}\0${palette.scene.citedBy}`;
    if (nextKey === activePeekWireKey) return;

    const allUnits = instance.allDrawnUnitFiles();
    const unitMap = new Map<string, { seed: string; x: number; y: number; z: number; radius: number }>();
    for (let i = 0; i < allUnits.length; i++) {
      const u = allUnits[i];
      unitMap.set(u.id, u);
    }
    const srcUnit = unitMap.get(activeTarget.id);
    if (!srcUnit) {
      if (activePeekWireKey !== "" || activePeekWireCount > 0 || peekPartnerRoles.size > 0) {
        instance.setPeekWires([]);
        activePeekWireKey = "";
        activePeekWireCount = 0;
        peekPartnerRoles = new Map();
        placedNames = "";
        pictureChanged();
      }
      return;
    }

    const camera = instance.camera();
    const controls = instance.controls() as { target: Vector3 };
    const sphereScale = spatialSizeScale(controls.target, camera, Math.max(1, instance.height()), state.tuning.forceGraph.nodeZoomResistance);
    const freeNodes = new Map<string, { x: number; y: number; z: number; radius: number }>();
    const wrappedShellEndpoints: Array<{ id: string; x: number; y: number; z: number; radius: number; members: ReadonlySet<string> }> = [];
    for (const node of instance.graphData().nodes) {
      if (!Number.isFinite(node.x) || !Number.isFinite(node.y) || !Number.isFinite(node.z)) continue;
      if (node.shellFiles === undefined && node.directoryPath === undefined && !isWrapped(node.id)) {
        freeNodes.set(node.id, {
          x: node.x!,
          y: node.y!,
          z: node.z!,
          radius: spatialNodeRadius(node, state.tuning.forceGraph) * sphereScale
        });
      }
      if (isWrapped(node.id) && node.id !== activeTarget.seed) {
        const shape = shapeOf(node.id);
        let memberSet = shape ? bodyMembers.get(shape) : undefined;
        if (shape && !memberSet) {
          memberSet = new Set(shape.members.map(m => m.id));
          bodyMembers.set(shape, memberSet);
        }
        if (memberSet) {
          wrappedShellEndpoints.push({
            id: node.id,
            x: node.x!,
            y: node.y!,
            z: node.z!,
            radius: (hullOf(node.id)?.radius ?? shape?.radius ?? spatialNodeRadius(node, state.tuning.forceGraph)) * fitOf(node.id),
            members: memberSet
          });
        }
      }
    }

    const shellOfFile = (fileId: string): { id: string; x: number; y: number; z: number; radius: number } | undefined => {
      for (let i = 0; i < wrappedShellEndpoints.length; i++) {
        const s = wrappedShellEndpoints[i];
        if (s.members.has(fileId)) return s;
      }
      return undefined;
    };

    const resolved = resolvePeekWires({
      source: {
        seed: srcUnit.seed,
        id: activeTarget.id,
        x: srcUnit.x,
        y: srcUnit.y,
        z: srcUnit.z,
        radius: srcUnit.radius
      },
      links: fullGraphLinks,
      unitFiles: unitMap,
      freeNodes,
      shellOfFile
    });

    const mutualColor = blendRoleColors(palette.role.offers, palette.role.uses);
    const spatialWires: SpatialPeekWire[] = resolved.wires.map(w => {
      let color: string;
      let colorEnd: string;
      if (w.role === "offers") {
        // Partner offers to active source file (source uses partner): uses -> offers gradient along the segment.
        color = palette.role.uses;
        colorEnd = palette.role.offers;
      } else if (w.role === "uses") {
        // Partner uses active source file (source offers to partner): offers -> uses gradient along the segment.
        color = palette.role.offers;
        colorEnd = palette.role.uses;
      } else if (w.role === "both") {
        color = mutualColor;
        colorEnd = mutualColor;
      } else if (w.role === "related-doc") {
        color = palette.kind.document;
        colorEnd = palette.kind.document;
      } else {
        color = palette.scene.citedBy;
        colorEnd = palette.scene.citedBy;
      }
      const width = baseWidth * Math.min(2.2, 1 + 0.25 * Math.log2(Math.max(1, w.count)));
      return {
        ax: w.ax,
        ay: w.ay,
        az: w.az,
        ar: w.ar,
        bx: w.bx,
        by: w.by,
        bz: w.bz,
        br: w.br,
        color,
        colorEnd,
        width,
        opacity: w.internal ? 0.86 : 0.74,
        internal: w.internal
      };
    });

    instance.setPeekWires(spatialWires);
    activePeekWireKey = nextKey;
    activePeekWireCount = spatialWires.length;
    peekPartnerRoles = resolved.partnerRoles;
    placedNames = "";
    pictureChanged();
  }

  /**
   * Inspect/select a packed interior file strictly in place inside its closed peeking shell:
   * opens its Evidence Reader (or action menu offering Inspect & explicit Pin) with 0 px layout jump,
   * never calling `onToggleNode` or popping/repacking the enclosing shell.
   */
  function activatePeekedFile(fileId: string, seedId: string, anchor?: { x: number; y: number }): void {
    const inspectNode = options.onInspectNode ?? options.onSelectNode;
    const fallbackAnchor = anchor ?? pointerPosition ?? (() => {
      const rect = requireElement("graph-svg").getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    })();
    executePeekedFilePress({
      fileId,
      seedId,
      hasBundledDoc,
      resolveFileNode: id => {
        const todayId = moment ? moment.fileReference(id) : id;
        return todayId ? nodesById.get(todayId) : undefined;
      },
      onShowBundledDoc,
      onSelectInPlace: selection => {
        setSelectedUnitFile(selection);
      },
      ...(inspectNode ? { onInspectNode: inspectNode } : {}),
      onShowNodeActions: node => {
        const epoch = ++menuEpoch;
        menuTargetId = fileId;
        refreshActionStrip();
        options.onShowNodeActions(node, undefined, fallbackAnchor, () => {
          if (epoch !== menuEpoch) return;
          menuTargetId = null;
          refreshActionStrip();
          deferHoverExit();
        });
      }
    });
    syncInspectionAction();
    placedNames = "";
    refreshActionStrip();
  }

  /** Open the file action menu for an interior file right-clicked inside a peeking shell. */
  function showPeekedFileActions(fileId: string, at: { x: number; y: number }): void {
    if (fileId.startsWith("related:")) return;
    const todayId = moment ? moment.fileReference(fileId) : fileId;
    const node = todayId ? nodesById.get(todayId) : undefined;
    if (!node) return;
    const epoch = ++menuEpoch;
    menuTargetId = fileId;
    refreshActionStrip();
    options.onShowNodeActions(node, undefined, at, () => {
      if (epoch !== menuEpoch) return;
      menuTargetId = null;
      refreshActionStrip();
      deferHoverExit();
    });
  }

  let doorTooltipKey = "";
  function showDoorTooltip(target: WorldDoorExitTarget, clientX: number, clientY: number): void {
    if (!doorTooltip) return;
    const primaryText = `Outside \u2192 ${target.label}`;
    const detailText = target.detail ?? "";
    const key = `${primaryText}\0${detailText}`;
    if (doorTooltipKey !== key) {
      doorTooltipKey = key;
      doorTooltip.textContent = "";
      const primary = document.createElement("div");
      primary.className = "spatial-door-tooltip__primary";
      primary.textContent = primaryText;
      doorTooltip.appendChild(primary);
      if (detailText) {
        const uri = document.createElement("div");
        uri.className = "spatial-door-tooltip__uri";
        uri.textContent = detailText;
        doorTooltip.appendChild(uri);
      }
    }
    doorTooltip.hidden = false;
    const container = requireElement("graph-svg");
    const rect = container.getBoundingClientRect();
    const left = Math.max(8, Math.min(container.clientWidth - doorTooltip.offsetWidth - 8, clientX - rect.left + 12));
    const top = Math.max(8, Math.min(container.clientHeight - doorTooltip.offsetHeight - 8, clientY - rect.top + 12));
    doorTooltip.style.left = `${left}px`;
    doorTooltip.style.top = `${top}px`;
  }

  function updatePointerHover(): void {
    if (shellPicker || !forceGraphInstance || !pointerPosition || draggingNode || draggingCamera) return;
    // While the map builds, and after it until the pointer moves, nothing under the pointer begins a hover.
    if (!pointerMay().hover) { forceGraphInstance.hideWire(); clearApertureHover(); return; }
    pickPointer();
    rest = restAt(rest, pointerHoverId ?? (touchedWire && `wire:${touchedWire}`), pointerPosition, performance.now());
    settleRest();
  }

  /** What the pointer touches, picked again only when the pointer, the picture or the camera has changed. */
  function pickPointer(): void {
    const instance = forceGraphInstance!, at = pointerPosition!;
    const canvas = instance.renderer().domElement;
    const frame = canvas.getBoundingClientRect();
    const camera = instance.camera();
    camera.updateMatrixWorld();
    const pointed = document.elementFromPoint(at.x, at.y);
    const onCanvas = pointed === canvas;
    if (onCanvas) {
      const unchanged = pickedFrame && pickedFrame.left === frame.left && pickedFrame.top === frame.top
        && pickedFrame.width === frame.width && pickedFrame.height === frame.height
        && camera.matrixWorld.elements.every((value, index) => Math.fround(value) === pickedCamera[index])
        && camera.projectionMatrix.elements.every((value, index) => Math.fround(value) === pickedProjection[index]);
      if (!pointerPickNeeded && unchanged) return;
    }
    pointerPickNeeded = false;
    pickedFrame = onCanvas ? frame : null;
    pickedCamera = camera.matrixWorld.elements.map(Math.fround);
    pickedProjection = camera.projectionMatrix.elements.map(Math.fround);
    const pointedLabel = pointed instanceof Element ? pointed.closest<HTMLElement>(".force-graph-focus, .force-graph-label") : null;
    const pointedPeekId = pointedLabel?.dataset.peekFileId ?? null;
    const pointedPeekSeed = pointedLabel?.dataset.peekSeed ?? null;
    if (peekingShells.size > 0) {
      // Keep the active peeked file's Pin button protected while the pointer crosses onto it, and discard any
      // un-dwelled graze on a neighbour so pausing on the selected file's Pin cannot steal it when dwell expires.
      const owner = activePeekOwner(performance.now());
      if (owner && (pointerOverPeekPin || (pointed && (pointed === peekPinButton || peekPinButton?.contains(pointed))) || nearPeekPin(at))) {
        if (hoveredUnitFile && hoveredUnitFile.id !== owner.id) {
          hoveredUnitFile = null;
          if (instance.setHoveredUnit(null)) pictureChanged();
        }
        return;
      }
      // Contested overlapping shells stay shell-addressable rather than reaching through an outer shell to a packed file.
      const contestedShells = onCanvas && instance.directoryShellsAt(at.x, at.y, isDirectorySkin).length > 1;
      const unitHit = onCanvas
        ? (contestedShells ? undefined : instance.unitFileAt(at.x, at.y, peekingShells))
        : (pointedPeekId && pointedPeekSeed && peekingShells.has(pointedPeekSeed)
            ? { seed: pointedPeekSeed, id: pointedPeekId, distance: 0 }
            : undefined);
      if (unitHit) {
        clearApertureHover();
        if (touchedWire !== null) {
          const hadFocusedWire = activeFocusedWireHoverKey() !== null;
          touchedWire = null;
          hoveredWireLink = null;
          if (hadFocusedWire) updateAttention();
          else syncFocusedEndpoints();
        }
        const container = requireElement("graph-svg");
        if (container.dataset.hoveredNode !== "true") container.dataset.hoveredNode = "true";
        const pressable = String(unitHit.id.startsWith("related:") ? hasBundledDoc(unitHit.id.slice(8)) : Boolean(nodesById.get(moment ? (moment.fileReference(unitHit.id) ?? unitHit.id) : unitHit.id)));
        if (container.dataset.pressableNode !== pressable) container.dataset.pressableNode = pressable;
        markCanvas(onCanvas ? unitHit.id : null);
        if (hoveredUnitFile?.id !== unitHit.id) {
          const now = performance.now();
          hoveredUnitFile = { seed: unitHit.seed, id: unitHit.id, enteredAt: now, immediate: touching };
          const nextOwner = activePeekOwner(now);
          if (nextOwner?.id === unitHit.id) {
            placedNames = "";
            if (instance.setHoveredUnit(unitHit.id)) pictureChanged();
          }
          syncPeekWires(now);
        }
        if (pointerHoverId !== null) {
          const rim = isWrapped(pointerHoverId);
          pointerHoverId = null;
          if (rim) { styleWrappers(); pictureChanged(); }
        }
        return;
      }
    }
    clearUnitFileHover();
    const container = requireElement("graph-svg");
    const rawId = onCanvas ? nodeAt(at.x, at.y) ?? null
      : pointed && actionStrip?.contains(pointed) ? actionTargetId
      : pointedLabel ? pointedLabel.dataset.nodeId ?? null : null;
    const rawSurface: HoverCorridorSurface = onCanvas ? "body"
      : pointed && actionStrip?.contains(pointed) ? "actions" : "label";
    if (rawId !== null) lastDirectPointerSurface = rawSurface;
    const activeHoverId = restedId ?? hoveredId;
    const onDifferentLabel = Boolean(pointedLabel && pointedLabel.dataset.nodeId && pointedLabel.dataset.nodeId !== activeHoverId);
    const rawNode = rawId ? nodeCache.get(rawId) : undefined;
    const rawIsEmptyOrQuiet = rawId === null || (rawNode !== undefined && isQuietPickNode(rawNode));
    let id = rawId;
    if (activeHoverId && rawId === activeHoverId) {
      lastDirectRested = { id: activeHoverId, at: { x: at.x, y: at.y }, surface: rawSurface };
    } else if (activeHoverId && rawId !== activeHoverId && rawIsEmptyOrQuiet && !onDifferentLabel
      && (onCanvas || !pointed || pointed === container)
      && lastDirectRested?.id === activeHoverId
      && shouldOverrideHoverPickInCorridor({
        activeHoverId,
        rawId,
        rawIsEmptyOrQuiet,
        onDifferentLabel,
        inCorridor: inHoverCorridor(at, activeHoverId, lastDirectRested)
      })) {
      id = activeHoverId;
    }
    const wire = onCanvas && !id ? instance.wireAt(at.x, at.y) : undefined;
    const nextTouchedWire = wire ? linkKey(wire) : null;
    if (nextTouchedWire !== touchedWire) {
      const hadFocusedWire = activeFocusedWireHoverKey() !== null;
      touchedWire = nextTouchedWire;
      hoveredWireLink = wire ?? null;
      if (hadFocusedWire || activeFocusedWireHoverKey() !== null) updateAttention();
      else syncFocusedEndpoints();
    }
    const canExit = Boolean(options.resolveWorldDoorExit && options.onExitToWorldMap && (options.hasWorldMap ? options.hasWorldMap() : true));
    const aperture = onCanvas && !id && !wire && canExit ? instance.apertureAt(at.x, at.y) : null;
    const exitTarget = aperture ? options.resolveWorldDoorExit!(aperture.fileIds, [...(state.openDirectories ?? [])]) : null;
    const nextApertureIndex = aperture && exitTarget ? aperture.index : -1;
    if (nextApertureIndex !== hoveredApertureIndex) {
      hoveredApertureIndex = nextApertureIndex;
      if (instance.setHoveredAperture(nextApertureIndex)) pictureChanged();
    }
    if (exitTarget) showDoorTooltip(exitTarget, at.x, at.y);
    else if (doorTooltip) doorTooltip.hidden = true;
    const hovered = String(!!id);
    if (container.dataset.hoveredNode !== hovered) container.dataset.hoveredNode = hovered;
    // The hand is a press's promise (2026-12-02): it is shown only on what a press acts on. A bubble of documents alone
    // (`.mdmd`, the workspace's notes) is no directory of the Live Docs, has nothing to open, and showed it, pressed to no end.
    const pressable = String((!!id && isPressable(id)) || Boolean(exitTarget));
    if (container.dataset.pressableNode !== pressable) container.dataset.pressableNode = pressable;
    markCanvas(onCanvas ? id : null);
    if (pointerHoverId === id) return;
    const rim = (pointerHoverId !== null && isWrapped(pointerHoverId)) || (id !== null && isWrapped(id));
    pointerHoverId = id;
    if (rim) { styleWrappers(); pictureChanged(); }
  }

  /**
   * What the canvas stands for under the pointer, for the keyboard's copy (2026-12-02): a sphere or a bubble has no
   * element of its own, so while the pointer rests on one the canvas carries the marks its name would (`copy/subject.ts`),
   * from the pick already made: a file its id, a directory's hub, bubble or shell its directory, a document its path.
   */
  function markCanvas(id: string | null): void {
    const canvas = forceGraphInstance?.renderer().domElement;
    if (!canvas) return;
    const node = id ? nodeCache.get(id) : undefined, shell = id ? shells.get(id) : undefined;
    const directory = shell ? shell.directory : node?.directoryPath !== undefined ? (moment ? moment.directoryToday(node.directoryPath) : node.directoryPath) : null;
    const marks: Record<string, string | null> = {
      "data-directory": directory,
      "data-doc-path": directory === null && id?.startsWith("related:") ? id.slice(8) : null,
      "data-node-id": directory === null && id && !id.startsWith("related:") ? id : null
    };
    for (const [name, value] of Object.entries(marks)) {
      if (value === null) canvas.removeAttribute(name);
      else if (canvas.getAttribute(name) !== value) canvas.setAttribute(name, value);
    }
  }

  /** Projected circle of `targetId` in client coordinates for the label-to-body safe hover corridor. */
  function projectedClientBody(targetId: string): { x: number; y: number; radius: number } | null {
    const instance = forceGraphInstance;
    const node = nodeCache.get(targetId);
    if (!instance || !node || node.x === undefined || node.y === undefined || node.z === undefined || !Number.isFinite(node.x)) return null;
    const rect = instance.renderer().domElement.getBoundingClientRect();
    if (!(rect.width > 0 && rect.height > 0)) return null;
    const camera = instance.camera();
    const target = (instance.controls() as { target: Vector3 }).target;
    camera.lookAt(target);
    camera.updateMatrixWorld();
    tmpCorridorPos.set(node.x, node.y, node.z).project(camera);
    if (tmpCorridorPos.z < -1 || tmpCorridorPos.z > 1) return null;
    const sphereScale = spatialSizeScale(target, camera, rect.height, state.tuning.forceGraph.nodeZoomResistance);
    const radius = drawnScreenRadiusOf(node, camera, target, rect.width, sphereScale);
    if (radius === null || !(radius > 0)) return null;
    return {
      x: rect.left + (tmpCorridorPos.x + 1) * rect.width * 0.5,
      y: rect.top + (1 - tmpCorridorPos.y) * rect.height * 0.5,
      radius
    };
  }

  /** Whether `at` lies inside the safe hover corridor bridging `from` to `targetId`'s own actions, label, or body rim. */
  function inHoverCorridor(at: RestPoint, targetId: string, from: { at: RestPoint; surface: HoverCorridorSurface }): boolean {
    const pill = targetId === focusedId ? focusLabel : nameLabels.get(targetId);
    const labelRect = pill && !pill.hidden ? pill.getBoundingClientRect() : null;
    const labelBox = labelRect && labelRect.width > 0 && labelRect.height > 0 ? labelRect : null;
    const actionRect = actionStrip && !actionStrip.hidden && actionTargetId === targetId ? actionStrip.getBoundingClientRect() : null;
    const actionBox = actionRect && actionRect.width > 0 && actionRect.height > 0 ? actionRect : null;
    const body = from.surface !== "body" ? projectedClientBody(targetId) : null;
    return isWithinSpatialHoverCorridor({ at, from: from.at, surface: from.surface, actionBox, labelBox, body });
  }

  /** Whether a point is on the way into the actions shown, or on them: the grace that lets a pointer reach them. */
  function nearActions(at: { x: number; y: number }): boolean {
    if (pointerOverActions) return true;
    if (!actionStrip || actionStrip.hidden) return false;
    const activeHoverId = restedId ?? hoveredId;
    if (activeHoverId && lastDirectRested?.id === activeHoverId && actionTargetId === activeHoverId) {
      return isWithinSpatialHoverCorridor({ at, from: lastDirectRested.at, surface: lastDirectRested.surface, actionBox: actionStrip.getBoundingClientRect() });
    }
    const box = actionStrip.getBoundingClientRect();
    return at.x >= box.left - WAY_SLACK && at.x <= box.right + WAY_SLACK && at.y >= box.top - WAY_SLACK && at.y <= box.bottom + WAY_SLACK;
  }

  /**
   * Show what the pointer has rested on, and let go at once of what it has left; but a node whose actions the pointer
   * is crossing to keeps them, so that a person heading for Pin, Centre or More reaches them across the gap and over
   * any other sphere on the way.
   */
  function settleRest(): void {
    const rested = touching ? rest.on : restedOn(rest, performance.now());
    if (rested?.startsWith("wire:")) forceGraphInstance?.showWireAt(pointerPosition!.x, pointerPosition!.y);
    else forceGraphInstance?.hideWire();
    const node = rested?.startsWith("wire:") ? null : rested;
    if (node === restedId) return;
    if (node === null && restedId !== null && shouldHoldRestedHover({
      restedId,
      nextRested: node,
      currentRestTarget: rest.on,
      nearActionStrip: Boolean(pointerPosition && nearActions(pointerPosition)),
      inCorridor: Boolean(pointerPosition && lastDirectRested?.id === restedId && inHoverCorridor(pointerPosition, restedId, lastDirectRested))
    })) return;
    restedId = node;
    if (node === null) {
      lastDirectRested = null;
    } else if (pointerPosition && lastDirectRested?.id !== node) {
      lastDirectRested = { id: node, at: { x: pointerPosition.x, y: pointerPosition.y }, surface: lastDirectPointerSurface };
    }
    window.clearTimeout(hideActionsTimer);
    hoveredId = node ?? menuTargetId ?? keyboardActionTarget();
    updateAttention();
    refreshActionStrip();
  }

  function releasePointerHover(): void {
    if (signal.aborted) return;
    // A touch lifts and the pointer leaves the canvas as the menu takes focus. Keep its preview.
    if (shellPicker) return;
    forceGraphInstance?.hideWire();
    clearApertureHover();
    clearUnitFileHover();
    pointerPosition = null;
    const rim = pointerHoverId !== null && isWrapped(pointerHoverId);
    pointerHoverId = null;
    if (touchedWire !== null) { touchedWire = null; hoveredWireLink = null; }
    rest = NO_REST;
    restedId = null;
    lastDirectRested = null;
    if (rim) styleWrappers();
    pointerPickNeeded = false;
    pickedFrame = null;
    hoveredId = menuTargetId ?? keyboardActionTarget();
    requireElement("graph-svg").dataset.hoveredNode = "false";
    requireElement("graph-svg").dataset.pressableNode = "false";
    markCanvas(null);
    updateAttention();
    refreshActionStrip();
  }

  /**
   * As the wheel leads back from the room, or in again, it passes under a pointer that stands still. What comes
   * beneath it is not what a hand points at: it is not lit, and the rest does not fade for it, until the pointer moves.
   */
  function countPointerStill(): void {
    movedSinceBuilding = false;
    if (pointerPosition) releasePointerHover();
  }

  function getSubjectAnchor(nodeId: string): { x: number; y: number } | null {
    const node = nodeCache.get(fileAt(nodeId) ?? nodeId);
    if (!forceGraphInstance || !node || !Number.isFinite(node.x)) return null;
    const point = forceGraphInstance.graph2ScreenCoords(node.x!, node.y!, node.z!);
    const rect = requireElement("graph-svg").getBoundingClientRect();
    return { x: rect.left + point.x, y: rect.top + point.y };
  }

  /** Translate the camera in its image plane; preserve its bearing and the subject's screen point. */
  function alignSubject(point: CameraPoint, anchor = subjectAnchor): void {
    if (!forceGraphInstance || !anchor) return;
    const camera = forceGraphInstance.camera();
    const controls = forceGraphInstance.controls() as { target: Vector3 };
    camera.lookAt(controls.target);
    camera.updateMatrixWorld();
    const offset = screenAnchorTranslation(camera, point, anchor);
    forceGraphInstance.cameraPosition(camera.position.clone().add(offset), controls.target.clone().add(offset));
    camera.lookAt(controls.target);
    camera.updateMatrixWorld();
  }

  /** What a hand has pressed, and where in the view it stood then, as shares of it: it stays there while the picture changes round it. */
  let underHand: { id: string; at: { x: number; y: number }; nears: boolean; returns: boolean; left: number } | null = null;
  /** How many times nearer the camera has come to what was pressed last, and stands still: a second press there takes it back as far. */
  let pressedLast = { id: "", nearer: 1 };

  /**
   * Whatever is pressed stays under the hand. The camera steps back from it only as far as shows what it is wired to, and
   * comes nearer only where the whole picture would stand less than half as large as it can, as when one group is pressed
   * among all of them.
   */
  function keepUnderHand(id: string, at: { x: number; y: number }): void {
    underHand = { id, at, nears: false, returns: pressedLast.id === id, left: pressedLast.nearer };
    pressedLast = { id, nearer: 1 };
    following = false;
    trackingLocked = false;
    trackingAnchor = null;
    focusMotion = null;
    zoomMotion = null;
    subjectAnchor = null;
  }

  function followHand(dtMs: number, reducedMotion: boolean): void {
    const instance = forceGraphInstance, node = underHand && nodeCache.get(underHand.id), camera = instance?.camera();
    if (!instance || !underHand || !node || !Number.isFinite(node.x) || !(camera instanceof PerspectiveCamera)) { underHand = null; return; }
    const point = { x: node.x!, y: node.y!, z: node.z! }, { target } = instance.controls() as { target: Vector3 };
    alignSubject(point, underHand.at);
    const wired = new Set<string>(), scale = spatialSizeScale(target, camera, instance.height(), state.tuning.forceGraph.nodeZoomResistance), { nodes, links } = instance.graphData();
    for (const link of links) if (linkVisibleFn(link)) {
      const [a, b] = [resolveLinkEndpoint(link.source), resolveLinkEndpoint(link.target)];
      if (a === underHand.id) wired.add(b); else if (b === underHand.id) wired.add(a);
    }
    const insets = cameraInsets(), margin = 28, frame = requireElement("graph-svg").getBoundingClientRect(), panel = document.getElementById("small-panel")?.getBoundingClientRect();
    const viewport = { width: instance.width(), height: instance.height(), insets: { left: insets.left + margin, right: insets.right + margin, top: insets.top + margin, bottom: insets.bottom + margin } };
    const pressed = underHand.id, spheres = nodes.filter(each => each.id !== pressed && Number.isFinite(each.x)).map(each => ({ id: each.id, center: { x: each.x!, y: each.y!, z: each.z! }, radius: visualWorldRadiusOf(each, scale) }));
    let back = underHand.returns ? underHand.left : stepBackFactor(camera, point, spheres.filter(({ id }) => wired.has(id)), viewport);
    const whole = !packing.size && reveal.shown >= reveal.order.length;
    if (!underHand.returns && back <= 1.002 && whole && spheres.length) {
      const nearest = ROOM_BACK * stepBackFactor(camera, point, spheres, viewport, 4, COMES_NEARER / ROOM_BACK);
      underHand.nears ||= nearest < .5;
      if (underHand.nears) back = Math.min(1, nearest);
    }
    // It leaves the hand only for what would lie under the panel that tells of it, and by the least.
    const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const slide = panel?.width ? slideFromUnder({ left: panel.left - frame.left, right: panel.right - frame.left + margin, top: panel.top - frame.top - margin, bottom: panel.bottom - frame.top }, spheres.filter(({ id }) => wired.has(id)).map(({ center: { x, y, z }, radius }) => {
      const at = instance.graph2ScreenCoords(x, y, z), edge = instance.graph2ScreenCoords(x + right.x * radius, y + right.y * radius, z + right.z * radius);
      return { ...at, radius: Math.hypot(edge.x - at.x, edge.y - at.y) };
    })) : { x: 0, y: 0 };
    const slides = Math.hypot(slide.x, slide.y) > 1;
    if (slides) {
      const part = dampedFollowAlpha(dtMs, 160, reducedMotion);
      underHand.at = { x: underHand.at.x + part * slide.x / frame.width, y: underHand.at.y + part * slide.y / frame.height };
      alignSubject(point, underHand.at);
    }
    if (Math.abs(Math.log(back)) > .002) {
      const { x, y, z } = target, way = Math.log(back) * dampedFollowAlpha(dtMs, 160, reducedMotion), next = wheelZoomCamera(instance.cameraPosition(), { x, y, z }, point, way / .0015);
      instance.cameraPosition(next.camera, next.target);
      alignSubject(point, underHand.at);
      underHand.left /= Math.exp(way);
      pressedLast.nearer /= Math.exp(way);
    } else if (!simulationRunning && whole && !slides) underHand = null;
  }

  function placeSubjectAnchor(todayId: string, anchor: { x: number; y: number }): void {
    if (!forceGraphInstance) return;
    const nodeId = fileAt(todayId) ?? todayId;
    const node = nodeCache.get(nodeId);
    const rect = requireElement("graph-svg").getBoundingClientRect();
    subjectAnchor = { x: (anchor.x - rect.left) / rect.width, y: (anchor.y - rect.top) / rect.height };
    if (!node || !Number.isFinite(node.x)) return;
    const controls = forceGraphInstance.controls() as { target: CameraPoint };
    const camera = forceGraphInstance.cameraPosition();
    const point = node as ForceGraphNode & CameraPoint;
    // Re-entering an existing camera preserves its distance and viewing angle.
    const distance = Math.hypot(camera.x - controls.target.x, camera.y - controls.target.y, camera.z - controls.target.z);
    const position = focusedCameraPosition(camera, controls.target, point, distance || 600);
    forceGraphInstance.cameraPosition(position, point);
    alignSubject(point);
    focusMotion = null;
    following = false;
    focusedId = nodeId;
    wheelTracksFocus = true;
    focusedDirectory = node.directoryPath ?? null;
    explicitDirectoryFocus = false;
    if (focusLabel) {
      focusLabel.textContent = node.name;
      focusLabel.dataset.nodeId = nodeId;
      focusLabel.title = focusedDirectory !== null ? `Inspect ${focusedDirectory || rootName}` : `${node.codeRelativePath} — Show details`;
    }
    // Track a still-running simulation without introducing a second camera flight.
    if (focusLabel) { focusLabel.style.left = `${anchor.x - rect.left}px`; focusLabel.style.top = `${anchor.y - rect.top}px`; }
  }

  /**
   * Release a 2D -> 3D transition screen anchor and smoothly frame the 3D subject and neighborhood in the viewport,
   * symmetric with `localView.settleIntoFrame()` on 3D -> 2D so off-center 2D cards never strand the 3D graph in a corner.
   * A picture a person had moved before they left for 2D goes back to where they had it.
   */
  function settleIntoFrame(): void {
    subjectAnchor = null;
    if (!forceGraphInstance) return;
    focusMotion = null;
    framedPicture = "";
    fittingScope = false;
    explicitNodeFocus = false;
    following = true;
    trackingLocked = true;
    trackingAnchor = null;
    wheelTracksFocus = focusedId !== null;
    if (leftCamera && leftCamera.scope === lastScopeKey) {
      const { x, y, z } = (forceGraphInstance.controls() as { target: CameraPoint }).target;
      following = false;
      trackingLocked = leftCamera.tracking;
      zoomMotion = { started: performance.now(), lasts: 650, from: { ...forceGraphInstance.cameraPosition() }, fromTarget: { x, y, z }, to: leftCamera.position, toTarget: leftCamera.target };
    }
    if (active) updateFocus(performance.now());
  }

  /** Apply the saved camera, peek zoom gate, and label sides for the active layout within this scope, or start clean arrival. */
  function applyLayoutArrival(): void {
    lastPinnedFile = null;
    const instance = forceGraphInstance;
    const saved = layoutPoseMemory.cameraFor(state.spatialLayout);
    if (instance && saved) {
      instance.cameraPosition(saved.position, saved.target);
      const savedPeek = layoutPoseMemory.peekFor(state.spatialLayout);
      if (savedPeek) {
        peekArrivalDistance = savedPeek.arrivalDistance;
        peekZoomEngaged = savedPeek.zoomEngaged;
        peekingShells = new Set(savedPeek.shells.filter(id => wrapped.has(id)));
      } else {
        peekArrivalDistance = Number.NaN;
        peekZoomEngaged = false;
        peekingShells = new Set();
      }
      if (hoveredUnitFile && !peekingShells.has(hoveredUnitFile.seed)) clearUnitFileHover();
      if (selectedUnitFile && !peekingShells.has(selectedUnitFile.seed)) setSelectedUnitFile(null);
      const restoredSides = layoutPoseMemory.labelSidesFor(state.spatialLayout);
      labelSides = restoredSides ?? new Map<string, number>();
      pendingRestoredLabelSides = restoredSides && simulationRunning ? new Map(restoredSides) : null;
      placedNames = "";
      following = false;
      fittingScope = false;
      focusMotion = null;
      zoomMotion = null;
      subjectAnchor = null;
      framedPicture = "";
      // Disable orbit-preserving drift tracking during cached-pose glide so returning nodes do not pull the restored camera.
      trackingLocked = false;
      trackingAnchor = null;
      userNavigatedCamera = true;
      cameraPutBack = true;
      landingSightlineApplied = true;
      landingBearingDir = null;
      pictureChanged();
      return;
    }
    // Clean automatic arrival without setting `fittingScope = true` so Flow's core-framing policy still applies.
    // Reset peek gate and label sides so the outgoing layout's arrival distance or sides cannot leak into a fresh layout.
    peekArrivalDistance = Number.NaN;
    peekZoomEngaged = false;
    peekingShells = new Set();
    if (hoveredUnitFile) clearUnitFileHover();
    if (selectedUnitFile) setSelectedUnitFile(null);
    labelSides = new Map<string, number>();
    pendingRestoredLabelSides = null;
    placedNames = "";
    subjectAnchor = null;
    focusMotion = null;
    zoomMotion = null;
    framedPicture = "";
    fittingScope = false;
    explicitNodeFocus = false;
    wheelTracksFocus = focusedId !== null;
    following = true;
    landingSightlineApplied = false;
    landingBearingDir = null;
    trackingLocked = true;
    trackingAnchor = null;
  }

  function arriveForLayout(): void {
    const waiting = packing.size > 0 || (shownLayout !== null && shownLayout !== state.spatialLayout);
    if (!layoutPoseMemory.requestArrival(waiting)) return;
    applyLayoutArrival();
  }

  /** Effective world-space visual radius of `node` (used for endpoint rim markers and drag/grab checks). */
  function visualWorldRadiusOf(node: ForceGraphNode, sphereScale: number): number {
    const base = spatialNodeRadius(node, state.tuning.forceGraph);
    const wrappedR = isWrapped(node.id)
      ? (hullOf(node.id)?.radius ?? shapeOf(node.id)?.radius ?? wrapperRoom.get(node.id) ?? 0) * fitOf(node.id)
      : (scanRootFlowActive ? wrapperRoom.get(node.id) ?? 0 : 0);
    return node.shellFiles !== undefined || wrappedR > base ? Math.max(base, wrappedR) : base * sphereScale;
  }

  /** Push focused directional wire endpoint markers (`offers` square / `uses` circle) to the renderer, or `[]` at rest. */
  function syncFocusedEndpoints(): void {
    const instance = forceGraphInstance;
    if (!instance) return;
    const camera = instance.camera();
    const width = Math.max(1, instance.width());
    const height = Math.max(1, instance.height());
    const endpoints: FocusedWireEndpoint[] = [];
    if (camera instanceof PerspectiveCamera) {
      const target = (instance.controls() as { target: Vector3 }).target;
      camera.lookAt(target);
      camera.updateMatrixWorld();
      const targetDist = camera.position.distanceTo(target);
      const sphereScale = spatialSizeScale(target, camera, height, state.tuning.forceGraph.nodeZoomResistance);
      const focalY = height * Math.abs(camera.projectionMatrix.elements[5]) * 0.5;
      const viewVec = new Vector3();
      const endInput = (node: ForceGraphNode, dirX: number, dirY: number, dirZ: number): FocusedWireEndInput | null => {
        const nx = node.x!, ny = node.y!, nz = node.z ?? 0;
        const base = spatialNodeRadius(node, state.tuning.forceGraph);
        const hull = isWrapped(node.id) ? hullOf(node.id) : undefined;
        const exit = hull ? hullExit(hull, dirX, dirY, dirZ) : undefined;
        const wrappedR = exit !== undefined
          ? exit * fitOf(node.id)
          : isWrapped(node.id)
            ? (hull?.radius ?? shapeOf(node.id)?.radius ?? wrapperRoom.get(node.id) ?? 0) * fitOf(node.id)
            : (scanRootFlowActive ? wrapperRoom.get(node.id) ?? 0 : 0);
        const worldRadius = (node.shellFiles !== undefined || wrappedR > base ? Math.max(base, wrappedR) : base * sphereScale)
          * (hasRing(node.id) ? SPATIAL_RING_OUTER_RADIUS : 1);
        viewVec.set(nx, ny, nz).applyMatrix4(camera.matrixWorldInverse);
        const depth = -viewVec.z;
        if (!(depth > 1e-4)) return null;
        const camDist = Math.hypot(viewVec.x, viewVec.y, viewVec.z);
        const perspFactor = camDist > worldRadius * 1.01 ? camDist / Math.sqrt(camDist * camDist - worldRadius * worldRadius) : 1;
        const rawPx = (focalY * worldRadius / depth) * perspFactor;
        const radiusPx = node.overview ? overviewRadius(rawPx, node.overview.maxPx, targetDist, node.overview.baseDist) : rawPx;
        return { x: nx, y: ny, z: nz, worldRadius, radiusPx };
      };
      type AnchoredProjectedEndpoint = ProjectedFocusedEndpoint & SphereAnchoredEndpoint & {
        end: FocusedWireEndInput;
        key: string;
      };
      const projectLink = (link: ForceGraphLink): AnchoredProjectedEndpoint[] => {
        if (link.kind === "containment" || link.kind === "related-doc" || link.kind === "cited-by") return [];
        const fwd = link.forward > 0;
        const bwd = link.backward > 0;
        // Omit unresolved or reciprocal/balanced aggregates so no false direction is claimed.
        if (fwd === bwd) return [];
        const srcId = resolveLinkEndpoint(link.source);
        const dstId = resolveLinkEndpoint(link.target);
        const src = nodeCache.get(srcId);
        const dst = nodeCache.get(dstId);
        if (!src || !dst || src.x === undefined || src.y === undefined || dst.x === undefined || dst.y === undefined) return [];
        const vx = dst.x - src.x, vy = dst.y - src.y, vz = (dst.z ?? 0) - (src.z ?? 0);
        const len = Math.hypot(vx, vy, vz);
        if (!(len > 1e-4)) return [];
        const ux = vx / len, uy = vy / len, uz = vz / len;
        const srcEnd = endInput(src, ux, uy, uz);
        const dstEnd = endInput(dst, -ux, -uy, -uz);
        if (!srcEnd || !dstEnd) return [];
        const raw = projectFocusedWireEndpoints(srcEnd, dstEnd, camera, width, height, fwd);
        if (raw.length === 0) return [];
        const key = linkKey(link);
        const srcRole: "offers" | "uses" = fwd ? "uses" : "offers";
        const scx = (tmpEndpointSrc.x + 1) * width * 0.5;
        const scy = (1 - tmpEndpointSrc.y) * height * 0.5;
        const dcx = (tmpEndpointDst.x + 1) * width * 0.5;
        const dcy = (1 - tmpEndpointDst.y) * height * 0.5;
        return raw.map(ep => {
          viewVec.set(ep.x, ep.y, ep.z).applyMatrix4(tmpEndpointProj);
          const px = (viewVec.x + 1) * width * 0.5;
          const py = (1 - viewVec.y) * height * 0.5;
          const isSrc = ep.role === srcRole;
          const cx = isSrc ? scx : dcx;
          const cy = isSrc ? scy : dcy;
          return {
            ...ep,
            px,
            py,
            nodeId: isSrc ? srcId : dstId,
            cx,
            cy,
            orbitPx: Math.hypot(px - cx, py - cy),
            angle: Math.atan2(py - cy, px - cx),
            end: isSrc ? srcEnd : dstEnd,
            key
          };
        });
      };
      const fanDirect = (raw: readonly AnchoredProjectedEndpoint[]): ProjectedFocusedEndpoint[] => {
        if (raw.length < 2) return raw.map(ep => ({ x: ep.x, y: ep.y, z: ep.z, role: ep.role, px: ep.px, py: ep.py }));
        const fanned = fanOverlappingSphereEndpoints(raw, 12);
        tmpEndpointInvProj.copy(camera.projectionMatrix).invert();
        return fanned.map(ep => {
          if (!ep.moved) return { x: ep.x, y: ep.y, z: ep.z, role: ep.role, px: ep.px, py: ep.py };
          const moved = unprojectFocusedEndpoint(ep.px, ep.py, ep.end, camera, width, height, ep.role);
          return moved ? { ...moved, px: ep.px, py: ep.py } : { x: ep.x, y: ep.y, z: ep.z, role: ep.role, px: ep.px, py: ep.py };
        });
      };
      const collectDirectLinks = (): ForceGraphLink[] => {
        const direct: ForceGraphLink[] = [];
        for (const link of instance.graphData().links) {
          if (link.kind === "containment" || link.kind === "related-doc" || link.kind === "cited-by") continue;
          if (!linkVisibleFn(link)) continue;
          const a = resolveLinkEndpoint(link.source);
          const b = resolveLinkEndpoint(link.target);
          if (a === focusedId || b === focusedId) direct.push(link);
        }
        return direct;
      };
      const singleFocused = Boolean(focusedId && state.selectedNode && (state.pins?.entries.length ?? 0) <= 1 && !pathScope.length);
      const focusedWireKey = activeFocusedWireHoverKey();
      if (focusedWireKey && singleFocused && hoveredWireLink) {
        const direct = collectDirectLinks();
        const allRaw: AnchoredProjectedEndpoint[] = [];
        if (direct.length <= 12) {
          for (const link of direct) allRaw.push(...projectLink(link));
        }
        if (!allRaw.some(ep => ep.key === focusedWireKey)) allRaw.push(...projectLink(hoveredWireLink));
        const fanned = fanDirect(allRaw);
        const competing: ProjectedFocusedEndpoint[] = [];
        const hovered: ProjectedFocusedEndpoint[] = [];
        for (let i = 0; i < allRaw.length; i++) {
          if (allRaw[i].key === focusedWireKey) hovered.push(fanned[i]);
          else competing.push(fanned[i]);
        }
        endpoints.push(...isolateHoveredWireEndpoints(competing, hovered));
      } else if (hoveredWireLink) {
        for (const ep of projectLink(hoveredWireLink)) endpoints.push({ x: ep.x, y: ep.y, z: ep.z, role: ep.role });
      } else if (singleFocused) {
        const direct = collectDirectLinks();
        if (direct.length <= 12) {
          const allRaw: AnchoredProjectedEndpoint[] = [];
          for (const link of direct) allRaw.push(...projectLink(link));
          for (const ep of fanDirect(allRaw)) endpoints.push({ x: ep.x, y: ep.y, z: ep.z, role: ep.role });
        }
      }
    }
    const sig = endpoints.length === 0
      ? ""
      : endpoints.map(e => `${Math.round(e.x * 16)},${Math.round(e.y * 16)},${Math.round(e.z * 16)},${e.role[0]},${Math.round((e.opacity ?? 1) * 100)}`).join("|");
    if (sig === lastFocusedEndpointsSig) return;
    lastFocusedEndpointsSig = sig;
    instance.setFocusedEndpoints(endpoints);
  }

  /** Current live 3D world point to track across physics ticks: focused subject, else centroid of pins/path. */
  function trackedSubjectPoint(): CameraPoint | null {
    const pointOf = (id: string | null | undefined): CameraPoint | null => {
      if (!id) return null;
      const n = nodeCache.get(id);
      return n && Number.isFinite(n.x) && Number.isFinite(n.y) && Number.isFinite(n.z)
        ? { x: n.x!, y: n.y!, z: n.z! }
        : null;
    };
    if (explicitNodeFocus && focusedId) return pointOf(focusedId);
    const pinPoints: CameraPoint[] = [];
    const seen = new Set<string>();
    for (const pin of (state.pins ?? EMPTY_PIN_SET).entries) {
      const id = fileAt(pin.nodeId);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const pt = pointOf(id);
      if (pt) pinPoints.push(pt);
    }
    if (focusedId && !seen.has(focusedId)) {
      const pt = pointOf(focusedId);
      if (pt) {
        if (pinPoints.length === 0) return pt;
        pinPoints.push(pt);
      }
    }
    if (pinPoints.length > 0) return subjectCentroid(pinPoints);
    if (pathScope.length > 0) {
      const pathPts = pathScope.map(id => pointOf(id)).filter((p): p is CameraPoint => p !== null);
      if (pathPts.length > 0) return subjectCentroid(pathPts);
    }
    return null;
  }

  function setActive(value: boolean): void {
    if (value && signal.aborted) return;
    if (value && !active && focusMotion && pausedAt) focusMotion.started += performance.now() - pausedAt;
    // Shown again after a perspective change has played: its spheres enter now, and the building goes on with them.
    if (value && !active) transitioning = false;
    if (!value && active) {
      if (forceGraphInstance && !transitioning) {
        const { x, y, z } = (forceGraphInstance.controls() as { target: CameraPoint }).target;
        leftCamera = userNavigatedCamera ? { position: { ...forceGraphInstance.cameraPosition() }, target: { x, y, z }, tracking: trackingLocked, scope: lastScopeKey } : null;
      }
      leaders?.replaceChildren();
      placedNames = "";
      lastFocusedEndpointsSig = "";
      pausedAt = performance.now();
      zoomMotion = null;
      cancelGesture();
      clearUnitFileHover();
      activePeekWireKey = "";
      activePeekWireCount = 0;
      peekPartnerRoles = new Map();
      if (peekPinButton) {
        peekPinButton.hidden = true;
        peekPinButton.style.display = "";
        delete peekPinButton.dataset.peekPinFor;
      }
    }
    active = value;
    forceGraphInstance?.setActive(value);
    if (value) {
      if (!animation && forceGraphInstance) animation = requestAnimationFrame(animateFocus);
      // A picture waiting for its bodies packs on while the view is shown.
      if (!packingFrame && packing.size) packingFrame = requestAnimationFrame(packOn);
    } else {
      cancelAnimationFrame(animation);
      animation = 0;
      cancelAnimationFrame(packingFrame);
      packingFrame = 0;
    }
  }

  function animateFocus(): void {
    animation = 0;
    // The drawing's own time a frame: the time since the last frame, less the motion's part of it.
    { const now = performance.now(); if (lastFrameAt) drawingMs = 0.8 * drawingMs + 0.2 * Math.max(0, Math.min(2000, now - lastFrameAt) - physicsMs); lastFrameAt = now; physicsMs = 0; }
    const instance = forceGraphInstance;
    if (!active || !instance) return;
    if (simulationRunning && motion) {
      const physicsAt = performance.now();
      simulation.tick();
      physicsMs = performance.now() - physicsAt;
      // Arrived: back to the frame budget for the rest of the way to stillness.
      if (afterAct && motion.pace < ARRIVED_PACE) afterAct = false;
      // A change of place no person can see is not drawn (2026-12-04, `forceGraphShown.ts`): drawn once some sphere stands a
      // quarter of a pixel from where it was last drawn, and once more when the motion comes to rest.
      if (motion.revision !== motionRevision) {
        motionRevision = motion.revision;
        const nodes = instance.graphData().nodes;
        if (visiblyMoved(drawnPlaces, nodes, (x, y, z) => instance.graph2ScreenCoords(x, y, z))) { drawnPlaces = shownPlaces(nodes); motionHeld = false; pictureChanged(); }
        else { motionHeld = true; motionUndrawn++; }
      }
      // How many of the motion's changes of place were too small to draw, a count for whoever reads the page.
      const undrawn = String(motionUndrawn);
      if (requireElement("graph-svg").dataset.motionUndrawn !== undrawn) requireElement("graph-svg").dataset.motionUndrawn = undrawn;
      // How many substeps the motion has taken, a settle's own measure, which no longer counts in frames (2026-11-19).
      const substeps = String(Math.floor(motion.evaluations));
      const container = requireElement("graph-svg");
      if (container.dataset.motionSubsteps !== substeps) container.dataset.motionSubsteps = substeps;
      // Whether the picture is still arriving after the last act, for whoever reads the page.
      const arrivingNow = String(afterAct);
      if (container.dataset.motionArriving !== arrivingNow) container.dataset.motionArriving = arrivingNow;
    }
    // At rest, whatever stopped the motion, the places it held back are drawn once: the picture at rest is where it stands.
    if (motionHeld && !simulationRunning) { drawnPlaces = shownPlaces(instance.graphData().nodes); motionHeld = false; pictureChanged(); }
    ready = true;
    instance.setMembraneDeferred(deferMembranes());
    frameDirectory();
    buildBodies();
    advanceBursts();
    instance.updateControls();
    updateFocus(performance.now());
    updateBuilding();
    syncBusy();
    syncPeekWires(performance.now());
    const floor = instance.draw(pictureRevision);
    options.onFloor?.(floor, !userNavigatedCamera || cameraPutBack, instance.floorSide());
    const nextMemSig = instance.membraneMembershipSig();
    if (nextMemSig !== lastReportedMembraneSig) {
      lastReportedMembraneSig = nextMemSig;
      syncUnshownCount();
      pictureChanged();
    }
    updatePointerHover();
    spheresOnScreen = instance.graphData().nodes.length;
    grow();
    if (!packing.size) for (const resolve of readyWaiters.splice(0)) resolve();
    animation = requestAnimationFrame(animateFocus);
  }

  function updateFocus(now: number, advanceCamera = true): void {
    if (!active || !forceGraphInstance) return;
    if (syncInspectionAction() || (inspectedActionId && !actionTargetId)) refreshActionStrip();
    if (zoomMotion && advanceCamera) {
      const motion = zoomMotion;
      const t = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : Math.min(1, (now - motion.started) / (motion.lasts ?? 180));
      const k = 1 - Math.pow(1 - t, 3);
      const mix = (a: CameraPoint, b: CameraPoint): CameraPoint => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });
      forceGraphInstance.cameraPosition(mix(motion.from, motion.to), mix(motion.fromTarget, motion.toTarget));
      if (t === 1) zoomMotion = null;
    }
    const insets = following || !emptyHint.hidden ? cameraInsets() : undefined;
    if (!emptyHint.hidden && insets) {
      const width = forceGraphInstance.width() - insets.left - insets.right;
      const height = forceGraphInstance.height() - insets.top - insets.bottom;
      const key = JSON.stringify([insets, width, height]);
      if (key !== emptyBox) {
        emptyBox = key;
        emptyHint.style.left = `${insets.left + width / 2}px`;
        emptyHint.style.top = `${insets.top + height * .45}px`;
        emptyHint.style.maxWidth = `${Math.max(0, Math.min(440, width - 40))}px`;
      }
    }
    const dtMs = lastFocusFrameAt > 0 ? Math.min(100, Math.max(1, now - lastFocusFrameAt)) : 16;
    lastFocusFrameAt = now;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const framingKey = following ? JSON.stringify([pictureRevision, focusedId, focusedDirectory, fittingScope, insets,
      pathScope, [...retainedScope], state.tuning.forceGraph.nodeZoomResistance, wrapping(), forceGraphInstance.membraneMembershipSig(), forceGraphInstance.width(), forceGraphInstance.height(),
      forceGraphInstance.camera().matrixWorld.elements.map(Math.fround)]) : "";
    const needLandingSightline = isPendingLandingSightline()
      && !simulationRunning
      && !packing.size
      && reveal.shown >= reveal.order.length;
    if (following && advanceCamera && (framingKey !== framedPicture || !focusMotion || now - focusMotion.started < 650 || needLandingSightline)) {
      framedPicture = framingKey;
      const instance = forceGraphInstance;
      const camera = instance.camera();
      const controls = instance.controls() as { target: Vector3 };
      camera.lookAt(controls.target);
      camera.updateMatrixWorld();
      const subject = focusedId ? nodeCache.get(focusedId) : undefined;
      const ids = pathScope.length || retainedScope.size || focusedId || focusedDirectory !== null ? framingIds() : null;
      const sphereScale = spatialSizeScale(controls.target, camera, instance.height(), state.tuning.forceGraph.nodeZoomResistance);
      const drawnNodes = instance.graphData().nodes.filter(node => Number.isFinite(node.x) && Number.isFinite(node.y) && Number.isFinite(node.z));
      // Include open-membrane SDF padding for free spheres in >= 2-member groups so tight folder framing clears the
      // membrane crown without shifting `cameraInsets().top` (`uGroupDoubleRule` is fragment-only: 0 extra radius).
      let membranePads: ReadonlyMap<string, number> | null = null;
      if (wrapping() && drawnNodes.some(node => node.shellFiles === undefined && !isWrapped(node.id))) {
        const collectNodes = drawnNodes.map(node => {
          const base = spatialNodeRadius(node, state.tuning.forceGraph);
          return {
            id: node.id,
            x: node.x!,
            y: node.y!,
            z: node.z!,
            radius: node.shellFiles !== undefined ? base : base * sphereScale,
            codeRelativePath: node.codeRelativePath,
            directoryPath: node.directoryPath,
            shellFiles: node.shellFiles,
            enabled: true
          };
        });
        const groups = collectMembraneGroups({ mode: state.spatialLayout, nodes: collectNodes, wrappedSeeds: new Set(wrapped.keys()) });
        if (groups.length > 0) membranePads = openMembranePads(groups);
      }
      const rawSpheres = drawnNodes.filter(node => !ids || ids.has(node.id))
        .map(node => {
          const base = spatialNodeRadius(node, state.tuning.forceGraph);
          // A shell is drawn at its body's true size regardless of zoom resistance; include its packing radius before its hull builds.
          const drawn = node.shellFiles !== undefined ? base : base * sphereScale;
          const wrappedRadius = isWrapped(node.id) ? (hullOf(node.id)?.radius ?? shapeOf(node.id)?.radius ?? 0) * fitOf(node.id)
            : (scanRootFlowActive ? wrapperRoom.get(node.id) ?? 0 : 0);
          const membranePad = node.shellFiles === undefined && !isWrapped(node.id) ? (membranePads?.get(node.id) ?? 0) : 0;
          return { id: node.id, center: { x: node.x!, y: node.y!, z: node.z! }, radius: Math.max(drawn + membranePad, wrappedRadius) };
        });
      // At the root in 3D Flow (when not explicitly pressing Fit), frame the main connected mass with breathing room
      // for perimeter labels and the surrounding Kuiper belt, without letting distant outer specks shrink the main codebase.
      let spheres = rawSpheres;
      let frameMargin = 36;
      if (!fittingScope && scanRootFlowActive && !focusedId && focusedDirectory === null && !pathScope.length) {
        const connected = rawSpheres.filter(s => !flowRootIsolateIds.has(s.id));
        if (connected.length) spheres = connected;
        frameMargin = 44;
        const mainSpheres = rawSpheres.filter(s => flowRootMainIds.has(s.id));
        if (mainSpheres.length > 0) {
          let cx = 0, cy = 0, cz = 0;
          for (const s of mainSpheres) { cx += s.center.x; cy += s.center.y; cz += s.center.z; }
          cx /= mainSpheres.length; cy /= mainSpheres.length; cz /= mainSpheres.length;
          let mainReach = 0;
          for (const s of mainSpheres) {
            mainReach = Math.max(mainReach, Math.hypot(s.center.x - cx, s.center.y - cy, s.center.z - cz) + s.radius);
          }
          const haloLimit = Math.max(mainReach * 1.18, mainReach + 40);
          const core = spheres.filter(s =>
            flowRootMainIds.has(s.id)
            || secondaryLandmarkIds.has(s.id)
            || Math.hypot(s.center.x - cx, s.center.y - cy, s.center.z - cz) + s.radius <= haloLimit
          );
          if (core.length > 0) spheres = core;
        }
      }
      // A room is shown as one stands in it, down to its floor, where the ground outside begins, as far as what is in it
      // can still be told apart from there.
      const corners = explicitNodeFocus || !options.hasWorldMap?.() ? [] : instance.floorCorners();
      const room = corners.length ? [...spheres, ...corners.map((center, i) => ({ id: `floor:${i}`, center, radius: 0 }))] : null;
      const hasOtherPins = !explicitNodeFocus && (state.pins ?? EMPTY_PIN_SET).entries.some(pin => {
        const pinId = fileAt(pin.nodeId);
        return Boolean(pinId && pinId !== focusedId);
      });
      const centered = !fittingScope && !hasOtherPins && focusedDirectory === null && subject && Number.isFinite(subject.x)
        ? { x: subject.x!, y: subject.y!, z: subject.z! } : undefined;
      let framing: { camera: CameraPoint; target: CameraPoint } | null = null;
      if (camera instanceof PerspectiveCamera) {
        const viewport = { width: instance.width(), height: instance.height(), insets };
        const frameAlongBearing = (dir: CameraPoint): { camera: CameraPoint; target: CameraPoint } | null => {
          const bearingCam = new PerspectiveCamera(camera.fov, camera.aspect, camera.near, camera.far);
          bearingCam.zoom = camera.zoom;
          bearingCam.updateProjectionMatrix();
          bearingCam.position.set(controls.target.x + dir.x * 1000, controls.target.y + dir.y * 1000, controls.target.z + dir.z * 1000);
          bearingCam.lookAt(controls.target.x, controls.target.y, controls.target.z);
          bearingCam.updateMatrixWorld();
          return frameCameraSpheres(bearingCam, spheres, viewport, frameMargin, centered);
        };
        const useSavedBearing = landingBearingDir !== null
          && !userNavigatedCamera
          && !fittingScope
          && state.spatialLayout === "flow"
          && !focusedId
          && focusedDirectory === null
          && !pathScope.length;
        if (!useSavedBearing) landingBearingDir = null;
        framing = useSavedBearing && landingBearingDir
          ? frameAlongBearing(landingBearingDir)
          : frameCameraSpheres(camera, spheres, viewport, frameMargin, centered);
        // The subject stays in the middle.
        const whole = room && framing && frameCameraSpheres(camera, room, viewport, frameMargin, centered ?? middleSeen(camera, room));
        if (whole && framing) framing = towardWhole(framing, whole, ROOM_BACK);
        if (framing && needLandingSightline) {
          landingSightlineApplied = true;
          if (drawnNodes.length <= SIGHTLINE_MAX_BODIES) {
            const visibleEdges: SightlineEdge[] = [];
            for (const link of instance.graphData().links) {
              if (link.kind === "contains" || !linkVisibleFn(link)) continue;
              visibleEdges.push({ source: resolveLinkEndpoint(link.source), target: resolveLinkEndpoint(link.target) });
              if (visibleEdges.length > SIGHTLINE_MAX_EDGES) break;
            }
            if (visibleEdges.length > 0 && visibleEdges.length <= SIGHTLINE_MAX_EDGES) {
              const bodiesForSightline: SightlineBody[] = drawnNodes.map(node => {
                const base = spatialNodeRadius(node, state.tuning.forceGraph);
                const drawn = node.shellFiles !== undefined ? base : base * sphereScale;
                const wrappedRadius = isWrapped(node.id)
                  ? (hullOf(node.id)?.radius ?? shapeOf(node.id)?.radius ?? 0) * fitOf(node.id)
                  : (scanRootFlowActive ? wrapperRoom.get(node.id) ?? 0 : 0);
                return { id: node.id, center: { x: node.x!, y: node.y!, z: node.z! }, radius: Math.max(drawn, wrappedRadius) };
              });
              const cleared = clearLandingSightlines(
                camera,
                framing.camera,
                framing.target,
                { width: viewport.width, height: viewport.height },
                bodiesForSightline,
                visibleEdges,
                4
              );
              if (cleared.deltaAzimuthDeg !== 0 || cleared.deltaElevationDeg !== 0) {
                const dx = cleared.camera.x - cleared.target.x;
                const dy = cleared.camera.y - cleared.target.y;
                const dz = cleared.camera.z - cleared.target.z;
                const len = Math.hypot(dx, dy, dz);
                if (len > 1e-4) {
                  landingBearingDir = { x: dx / len, y: dy / len, z: dz / len };
                  framing = frameAlongBearing(landingBearingDir) ?? framing;
                  if (focusMotion && now - focusMotion.started >= 650 && !reducedMotion) {
                    focusMotion = {
                      started: now,
                      camera: { ...instance.cameraPosition() },
                      target: { x: controls.target.x, y: controls.target.y, z: controls.target.z }
                    };
                    updateBuilding(true);
                  }
                }
              }
            }
          }
        }
      }
      if (framing) {
        peekArrivalDistance = Math.hypot(
          framing.camera.x - framing.target.x,
          framing.camera.y - framing.target.y,
          framing.camera.z - framing.target.z
        );
        if (scanRootFlowActive && !fittingScope) starOverview.baseDist = peekArrivalDistance;
        peekZoomEngaged = false;
        if (!focusMotion) focusMotion = { started: now, camera: { ...instance.cameraPosition() },
          target: { x: controls.target.x, y: controls.target.y, z: controls.target.z },
          anchor: centered && changingExtent ? trackingAnchor ?? centered : undefined };
        const activeFlight = focusMotion;
        const t = reducedMotion ? 1 : Math.min(1, (now - activeFlight.started) / 650);
        if (t < 1) {
          const k = 1 - Math.pow(1 - t, 3);
          const mix = (a: CameraPoint, b: CameraPoint): CameraPoint => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });
          // On a change of extent the subject moves with the layout. Interpolate both ends of the flight in
          // its moving frame, so an already centred subject doesn't drift off centre and then snap back.
          const from = activeFlight.anchor && centered
            ? applyOrbitPreservingDrift(activeFlight.camera, activeFlight.target, activeFlight.anchor, centered, 1) : activeFlight;
          instance.cameraPosition(mix(from.camera, framing.camera), mix(from.target, framing.target));
        } else {
          // Past the initial 650 ms flight, smoothly track evolving live physics with framerate-independent
          // exponential damping, while locking exact framing (`alpha = 1`) once physics stops or during an active
          // deterministic filter/packing glide so cached straight-line glides never suffer damping overshoot.
          // Checking `motion?.gliding` restores damped follow once a cut glide hands back to live physics while keeping
          // `lastWasFilterToggle` intact so interrupted post-cut poses are never cached into `filterPoseCache`.
          const curCam = instance.cameraPosition();
          const curTgt: CameraPoint = { x: controls.target.x, y: controls.target.y, z: controls.target.z };
          const settleStill = !simulationRunning && reveal.shown >= reveal.order.length && !packing.size;
          const deterministicGlide = !simulationRunning || (lastWasFilterToggle && Boolean(motion?.gliding)) || packing.size > 0;
          const alpha = settleStill || deterministicGlide ? 1 : dampedFollowAlpha(dtMs, 140, reducedMotion);
          const mix = (a: CameraPoint, b: CameraPoint): CameraPoint => ({ x: a.x + (b.x - a.x) * alpha, y: a.y + (b.y - a.y) * alpha, z: a.z + (b.z - a.z) * alpha });
          instance.cameraPosition(mix(curCam, framing.camera), mix(curTgt, framing.target));
          if (settleStill) {
            following = false;
            landingBearingDir = null;
          }
        }
        const liveTracked = trackedSubjectPoint();
        if (liveTracked) trackingAnchor = liveTracked;
      } else if (!spheres.length) following = false;
    } else if (!following && trackingLocked && advanceCamera && !draggingNode && !zoomMotion) {
      // Orbit-preserving damped tracking: carry camera + orbit target together as the focused subject or pinned
      // centroid drifts during force simulation so users can freely orbit and zoom around moving points.
      const liveTracked = trackedSubjectPoint();
      if (liveTracked) {
        if (!trackingAnchor) {
          trackingAnchor = { ...liveTracked };
        } else {
          const controls = forceGraphInstance.controls() as { target: Vector3 };
          const curCam = forceGraphInstance.cameraPosition();
          const curTgt: CameraPoint = { x: controls.target.x, y: controls.target.y, z: controls.target.z };
          const alpha = changingExtent ? 1 : dampedFollowAlpha(dtMs, 140, reducedMotion);
          const drifted = applyOrbitPreservingDrift(curCam, curTgt, trackingAnchor, liveTracked, alpha);
          if (drifted.moved) {
            trackingAnchor = drifted.anchor;
            forceGraphInstance.cameraPosition(drifted.camera, drifted.target);
          }
        }
      }
    }
    if (underHand && advanceCamera) followHand(dtMs, reducedMotion);
    const node = focusedId ? nodeCache.get(focusedId) : undefined;
    if (node && Number.isFinite(node.x) && Number.isFinite(node.y) && Number.isFinite(node.z)) {
      const point = node as ForceGraphNode & CameraPoint;
      const camera = forceGraphInstance.camera();
      camera.lookAt((forceGraphInstance.controls() as { target: Vector3 }).target);
      camera.updateMatrixWorld();
      if (subjectAnchor && advanceCamera) alignSubject(point);
    }
    const targetIsShell = !!actionTargetId && nodeCache.get(actionTargetId)?.shellFiles !== undefined;
    if (targetIsShell) {
      positionNames();
      positionActionStrip();
    } else {
      positionActionStrip();
      positionNames();
    }
  }

  /** Project the names at reading size, placing the important identities before contextual names. */
  function positionNames(): void {
    const instance = forceGraphInstance;
    if (!instance || !focusLabel) return;
    const container = requireElement("graph-svg");
    const frame = container.getBoundingClientRect();
    const camera = instance.camera();
    camera.lookAt((instance.controls() as { target: Vector3 }).target);
    camera.updateMatrixWorld();
    // A room of a few things says what each of them is, as its plan does.
    const everyName = instance.graphData().nodes.length <= NAMED_WHOLE;
    const obstacles: LabelBox[] = [];
    const targetIsShell = !!actionTargetId && nodeCache.get(actionTargetId)?.shellFiles !== undefined;
    for (const element of document.querySelectorAll<HTMLElement>(".perspective-controls, .pin-tray, .pin-tray-toggle, #detail-panel.visible, .history-scrubber, .history-step-panel, .force-graph-actions, .force-graph-picker, .spatial-wire-tooltip, .scan-progress")) {
      // A shell's action strip anchors beside its own placed label pill, so it must not push that label away on the next frame.
      if (targetIsShell && element === actionStrip) continue;
      const box = element.getBoundingClientRect();
      if (box.width && box.height && getComputedStyle(element).visibility !== "hidden") obstacles.push({ x: box.left - frame.left, y: box.top - frame.top, width: box.width, height: box.height });
    }
    const readerLeft = settledReaderLeftEdge(frame);
    const nowState = performance.now();
    const peekOwnerNow = !draggingNode && !draggingCamera && !shellPicker ? activePeekOwner(nowState) : null;
    const keepFocusSide = (changingExtent && (simulationRunning || following)) || (showingConnected && draggingCamera);
    const nameState = JSON.stringify([pictureRevision, keepFocusSide, focusedId, hoveredId, inspectedActionId, actionTargetId,
      peekOwnerNow?.id ?? null,
      Boolean(peekOwnerNow && hoveredUnitFile?.id === peekOwnerNow.id),
      selectedUnitFile?.id ?? null,
      activePeekWireKey,
      readerLeft,
      peekingShells.size ? [...peekingShells].sort() : null,
      shellPicker ? [...shellPicker.ids] : null,
      attentionNodes ? [...attentionNodes].sort() : null,
      hoverPartnerRoles.size ? [...hoverPartnerRoles.entries()].sort() : null,
      state.tuning.forceGraph.nodeZoomResistance, frame.x, frame.y, frame.width, frame.height,
      camera.matrixWorld.elements.map(Math.fround), camera.projectionMatrix.elements.map(Math.fround), instance.controls().target.toArray().map(Math.fround), obstacles]);
    if (nameState === placedNames && !movingName) return;
    placedNames = nameState;
    const candidates: SpatialLabel[] = [];
    const labelBodies: SpatialLabelBody[] = [];
    const measuring: Array<Omit<SpatialLabel, "width" | "height"> & { label: HTMLButtonElement; name: string }> = [];
    const buttons = new Map<string, HTMLButtonElement>();
    const shellScreenRadii = new Map<string, number>();
    const shellInFrustum = new Map<string, boolean>();
    const eligiblePeekShells = new Set<string>();
    // A directory's framing scope includes its entire subtree, but its deep descendants are not all label priorities.
    const projection = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const point = new Vector3(), projected = new Vector3(), edge = new Vector3(), eyePoint = new Vector3();
    const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const isPerspective = camera instanceof PerspectiveCamera;
    const proj00 = camera.projectionMatrix.elements[0];
    const proj11 = camera.projectionMatrix.elements[5];
    const sphereScale = spatialSizeScale(instance.controls().target, camera, frame.height, state.tuning.forceGraph.nodeZoomResistance);
    for (const node of instance.graphData().nodes) {
      if (!Number.isFinite(node.x)) continue;
      point.set(node.x!, node.y!, node.z);
      projected.copy(point).applyMatrix4(projection);
      const x = (projected.x + 1) * frame.width / 2, y = (1 - projected.y) * frame.height / 2;
      const inDepth = projected.z >= -1 && projected.z <= 1;
      const baseWorldRadius = spatialNodeRadius(node, state.tuning.forceGraph);
      const wrappedWorldRadius = isWrapped(node.id)
        ? (hullOf(node.id)?.radius ?? shapeOf(node.id)?.radius ?? wrapperRoom.get(node.id) ?? 0) * fitOf(node.id)
        : (scanRootFlowActive ? wrapperRoom.get(node.id) ?? 0 : 0);
      const effectiveWorldRadius = Math.max(baseWorldRadius, wrappedWorldRadius);
      const isWrappedBody = node.shellFiles !== undefined || wrappedWorldRadius > baseWorldRadius;
      edge.copy(point).addScaledVector(right, effectiveWorldRadius).applyMatrix4(projection);
      const rawPerspectiveRadius = inDepth ? Math.abs(edge.x - projected.x) * frame.width / 2 : 0;
      let perspectiveRadius = rawPerspectiveRadius;
      if (inDepth && isPerspective && effectiveWorldRadius > 0) {
        eyePoint.copy(point).applyMatrix4(camera.matrixWorldInverse);
        perspectiveRadius = projectedSphereHalfExtentPx(
          eyePoint.x, eyePoint.y, eyePoint.z, effectiveWorldRadius, proj00, proj11, frame.width, frame.height
        ) ?? rawPerspectiveRadius;
      }
      const isClosedWrappedShell = isWrapped(node.id) && !bursts.has(node.id) && !poppingCells.has(node.id);
      if (isClosedWrappedShell) {
        const inView = inDepth && x + perspectiveRadius >= 0 && y + perspectiveRadius >= 0
          && x - perspectiveRadius <= frame.width && y - perspectiveRadius <= frame.height;
        shellScreenRadii.set(node.id, inView ? perspectiveRadius : 0);
        shellInFrustum.set(node.id, inView);
        if (inView && state.tuning.forceGraph.groupWrappers === "skin"
          && (unitsOf(node.id)?.some(unit => unit.kind === "file") ?? false)) {
          eligiblePeekShells.add(node.id);
        }
      }
      if (!inDepth) continue;
      // During a choice the other names stay in place as the preview moves through them.
      const candidate = shellPicker?.ids.has(node.id);
      const { isHovered, isPartner, isFadedByHover, priority } = spatialLabelAttention({
        id: node.id,
        basePriority: candidate ? 1 : labelPriorities.get(node.id) ?? 5,
        focusedId,
        hoveredId: candidate && node.id !== hoveredId ? null : hoveredId,
        inspectedActionId,
        actionTargetId,
        attentionNodes
      });
      // A choice must keep the same physical obstacles while the preview changes.
      if (priority === null && !shellPicker) continue;
      // A shell or wrapped body is drawn at its body's size, whatever the zoom's resistance does to a sphere. A ring belongs to the
      // same visible identity and extends beyond its sphere; use the renderer's outer edge for both label clearances.
      const radius = (node.overview ? overviewRadius(perspectiveRadius, node.overview.maxPx,
        camera.position.distanceTo(instance.controls().target), node.overview.baseDist)
        : isWrappedBody ? perspectiveRadius : perspectiveRadius * sphereScale)
        * (hasRing(node.id) ? SPATIAL_RING_OUTER_RADIUS : 1);
      // Bodies reserve room even without an eligible name, including a body whose edge enters the viewport.
      if (x + radius < 0 || y + radius < 0 || x - radius > frame.width || y - radius > frame.height) continue;
      // When a closed shell enters In-Place Interior Peek (R_px >= 95, collapse < 75), drop its outer clearance
      // so interior file labels place cleanly right over the dissolved shell footprint without popping the shell.
      const willPeek = peekZoomEngaged
        && eligiblePeekShells.has(node.id)
        && perspectiveRadius >= (peekingShells.has(node.id) ? INTERIOR_PEEK_EXIT_PX : INTERIOR_PEEK_ENTER_PX);
      // Giant translucent concave skins protect their interior core while letting nearby sibling shells, lone
      // neighbours, and cited documents place collision-free labels cleanly outside their concave waists.
      const clear = willPeek
        ? 0
        : node.shellFiles !== undefined && radius > 88
          ? radius * (state.spatialLayout === "flow" ? 0.9 : 0.78)
          : undefined;
      // Skip unselected quiet overview stars from label-body avoidance so hundreds of faint 2.8 px background specks
      // cannot force community pills out of the strict pass and across real neighboring clusters.
      if (!isQuietNode(node, radius)) {
        const isCluster = isWrappedBody && (node.shellFiles !== undefined || (scopeGroups.get(node.id) ?? 0) >= 2);
        labelBodies.push({ id: node.id, x, y, radius, clear, priority: priority ?? 5, ...(isCluster ? { cluster: true } : null) });
      }
      if (priority === null) continue;
      const centerOnScreen = x >= 0 && y >= 0 && x <= frame.width && y <= frame.height;
      const penetration = Math.min(x + radius, frame.width - (x - radius), y + radius, frame.height - (y - radius));
      if (!centerOnScreen && !(radius >= LARGE_BODY_INTERIOR_LABEL_RADIUS_PX && penetration >= Math.min(radius * 0.25, 48))) continue;
      // Disclosure follows proximity, at the tuning's size (2026-11-02; six pixels before, which named far too much):
      // resistance changes the sphere's outline, not when a name becomes useful. In Scan-root 3D Flow, tiny peripheral
      // disconnected islands stay quiet until approached closely so fixture clusters never drown macro community names.
      const isPeripheral = scanRootFlowActive && flowRootMainIds.size > 0 && !flowRootMainIds.has(node.id);
      const peripheralFiles = isPeripheral ? (scopeGroups.get(node.id) ?? 1) : 0;
      const restThreshold = isPeripheral
        ? (peripheralFiles >= 25 ? Math.max(state.tuning.forceGraph.nameAt * 2, 24) : 96)
        : state.tuning.forceGraph.nameAt;
      if (priority >= 5 && perspectiveRadius < restThreshold && !namedAtRest.has(node.id) && !everyName) continue;
      let label = node.id === focusedId ? focusLabel : nameLabels.get(node.id);
      if (!label) {
        label = document.createElement("button");
        label.type = "button";
        label.className = "force-graph-label";
        label.dataset.nodeId = node.id;
        bindNodeActivation(label);
        label.addEventListener("pointerenter", () => { if (!pointerMay().hover || draggingCamera || draggingNode) return; overFocusLabel = true; window.clearTimeout(hideActionsTimer); });
        label.addEventListener("pointerleave", () => { overFocusLabel = false; deferHoverExit(); });
        label.addEventListener("focus", focusActions);
        label.addEventListener("blur", () => { requestAnimationFrame(refreshActionStrip); deferHoverExit(); });
        container.append(label);
        nameLabels.set(node.id, label);
      }
      const name = labelNames.get(node.id) ?? node.name;
      const count = symbolCountOf(node);
      const more = scopeBeyond.get(node.id);
      const action = currentAction(node.id);
      const retained = action?.kind === "file" && isRetainedFile(action.node.id);
      const pinnedSymbols = retained && node.shellFiles === undefined && node.directoryPath === undefined
        ? (state.pins ?? EMPTY_PIN_SET).entries
          .filter(pin => pin.nodeId === action.node.id && pin.symbol && pin.symbol !== "*")
          .map(pin => pin.symbol)
        : [];
      const displayName = pinnedSymbols.length > 0 ? name + formatPinnedSymbolSuffix(pinnedSymbols) : name;
      const community = communityShells.get(node.id);
      const isMixed = community ? mixedCommunityIds.has(community.id) : mixedCommunityIds.has(node.id);
      const nodeNestedRepo = nestedReposByPath.size > 0
        ? nestedReposByPath.get(node.directoryPath ?? (node.shellFiles !== undefined ? node.codeRelativePath : ""))
        : undefined;
      writeName(label, displayName, retained, isMixed, nodeNestedRepo);
      const discovered = action?.kind === "file" ? state.discovery?.kind === "file" && state.discovery.nodeId === action.node.id
        : action?.kind === "directory" && state.discovery?.kind === "directory" && state.discovery.directory === action.directory;
      // A bubble a press can do nothing to holds documents alone, and is counted in them.
      const mixedTooltip = community ? communityTooltips.get(community.id) : communityTooltips.get(node.id);
      const title = mixedTooltip
        ? `${mixedTooltip}${community ? " · Open this cluster" : ""}`
        : (community
          ? `Emergent cluster around ${community.hub.replace(/^related:/, "")} · ${community.files.length.toLocaleString("en-US")} files · Open this cluster`
          : (node.shellFiles !== undefined ? `${node.codeRelativePath || rootName} · ${node.shellFiles.toLocaleString("en-US")} ${action ? "files" : "documents"}`
          : node.directoryPath !== undefined ? `${node.directoryPath || rootName} · ${formatDirectoryHubCount(node.directoryFileCount, node.directoryDocCount)}`
          : node.id.startsWith("related:") ? `${node.codeRelativePath}${hasBundledDoc(node.id.slice(8)) ? "" : " · not in this bundle"}`
          : `${node.codeRelativePath} · ${count} public ${count === 1 ? "symbol" : "symbols"}`)
          + (scopeGroups.has(node.id) && scopeGroups.get(node.id)! > 1 ? ` · ${scopeGroups.get(node.id)!.toLocaleString("en-US")} files in this group` : "")
          + (more ? ` · ${more} more connected, not shown` : "")
          + (action?.kind === "file" ? ` · ${retained ? "Inspect this file" : discovered ? "Release this discovery" : isWrapped(node.id) ? "Open this group and pin this file" : "Pin this file"}`
            : action?.kind === "directory" ? ` · ${cells.has(node.id) ? "Open this directory" : discovered ? "Release this discovery" : "Explore this directory"}`
            : action?.kind === "shell" ? " · Open this shell"
            : action?.kind === "document" ? " · Open this document"
            // A directory of documents alone holds no file to open: say so, as the arrow in place of the hand does.
            : node.directoryPath !== undefined ? " · Documents only, nothing to open" : ""));
      const finalTitle = nodeNestedRepo ? `${title} · ${formatNestedRepoStatus(nodeNestedRepo, rootName)}` : title;
      if (label.title !== finalTitle) label.title = finalTitle;
      if (mixedTooltip) label.setAttribute("aria-label", `${displayName} — ${mixedTooltip}`);
      else if (label.hasAttribute("aria-label")) label.removeAttribute("aria-label");
      label.dataset.nodeId = node.id;
      label.dataset.kind = node.shellFiles !== undefined ? "shell" : node.directoryPath !== undefined ? "directory" : "file";
      if (action) label.setAttribute("aria-pressed", String(retained || discovered));
      else label.removeAttribute("aria-pressed");
      if (isPressable(node.id)) label.removeAttribute("aria-disabled");
      else label.setAttribute("aria-disabled", "true");
      label.toggleAttribute("data-picker-choice", !!candidate);
      const peekPartnerRole = !hoveredId && !isPartner ? (peekPartnerRoles.get(node.id) ?? "") : "";
      const isLit = isHovered || isPartner || Boolean(peekPartnerRole);
      label.dataset.priority = String(priority);
      label.dataset.hovered = String(isHovered);
      label.dataset.lit = String(isLit);
      const isFrontierShell = node.shellFiles !== undefined && askedAbout.size > 0 && !askedAbout.has(node.id);
      const isCoreLandmark = priority <= 4 && node.shellFiles === undefined;
      label.dataset.context = String(isLit ? false : candidate || isFadedByHover || isFrontierShell || (!isCoreLandmark && atFrontier(node.id)));
      const hoverRole = isPartner ? (hoverPartnerRoles.get(node.id) ?? "") : peekPartnerRole;
      if ((label.dataset.hoverRole ?? "") !== hoverRole) {
        if (hoverRole) label.dataset.hoverRole = hoverRole;
        else delete label.dataset.hoverRole;
        labelSizes.delete(label);
      }
      const size = labelSizes.get(label);
      if (!size || size.text !== displayName || size.availableWidth !== frame.width || size.role !== hoverRole) label.hidden = false;
      const allowOuterRings = priority === ASKED_NAME || priority <= 4
        && (node.shellFiles !== undefined || (isWrapped(node.id) && (scopeGroups.get(node.id) ?? 0) >= 2));
      const pinRemembered = !shellPicker && (hoveredId !== null || restedId !== null || actionTargetId !== null || isHovered);
      measuring.push({
        id: node.id, x, y, radius, priority, label, name: displayName,
        ...(allowOuterRings ? { allowOuterRings: true } : null),
        ...(pinRemembered ? { pinRemembered: true } : null)
      });
      buttons.set(node.id, label);
    }
    // A popped directory keeps its name, dimmed, at the centroid of what it released, a click on which wraps it again
    // (2026-11-05). Since the third round of 2026-11-07 the name stands beside the skin the directory had, as a file's
    // beside its sphere, that skin's radius about that centroid, so that it no longer lands on the bubble it released,
    // whose own name stood beside it at nearly one place, and the names of directories popped one inside another stand
    // apart at their skins' sizes. What it released is the hidden files the pops show and the shells under it, never a
    // file the picture showed anyway, which may stand anywhere in it.
    const poppedShown = shelling() && !showingConnected ? poppedNow() : new Set<string>();
    for (const [directory, chip] of poppedChips) if (!poppedShown.has(directory)) { chip.remove(); poppedChips.delete(directory); }
    for (const directory of [...poppedShown].sort()) {
      const beneath = instance.graphData().nodes.filter(node => Number.isFinite(node.x) && under(node.codeRelativePath, directory));
      const releasedHere = beneath.filter(node => released.has(node.id) || node.shellFiles !== undefined);
      const inside = releasedHere.length ? releasedHere : beneath;
      if (!inside.length) continue;
      let sx = 0, sy = 0, sz = 0;
      for (const node of inside) { sx += node.x!; sy += node.y!; sz += node.z!; }
      point.set(sx / inside.length, sy / inside.length, sz / inside.length);
      projected.copy(point).applyMatrix4(projection);
      const x = (projected.x + 1) * frame.width / 2, y = (1 - projected.y) * frame.height / 2;
      if (projected.z < -1 || projected.z > 1 || x < 0 || y < 0 || x > frame.width || y > frame.height) continue;
      edge.copy(point).addScaledVector(right, poppedSkins.get(directory) ?? 0).applyMatrix4(projection);
      const radius = Math.abs(edge.x - projected.x) * frame.width / 2;
      let chip = poppedChips.get(directory);
      if (!chip) {
        chip = document.createElement("button");
        chip.type = "button";
        chip.className = "force-graph-label";
        chip.dataset.kind = "popped";
        chip.dataset.context = "true";
        chip.dataset.directory = directory;
        const whole = directory || rootName;
        chip.title = `${whole} · opened · Wrap its files again`;
        chip.setAttribute("aria-label", `Wrap ${whole} again`);
        bindSpatialLabel(chip, { onActivate: () => wrapShell(directory) });
        container.append(chip);
        poppedChips.set(directory, chip);
      }
      const id = `popped:${directory}`, name = labelNames.get(id) ?? directory;
      const poppedNested = nestedReposByPath.size > 0 ? nestedReposByPath.get(directory) : undefined;
      if (poppedNested) {
        writeName(chip, name, false, false, poppedNested);
        const whole = directory || rootName;
        const poppedTitle = `${whole} · opened · ${formatNestedRepoStatus(poppedNested, rootName)} · Wrap its files again`;
        if (chip.title !== poppedTitle) chip.title = poppedTitle;
      } else if (chip.textContent !== name || chip.dataset.nestedRepo !== undefined) {
        delete chip.dataset.nestedRepo;
        chip.textContent = name;
        labelSizes.delete(chip);
      }
      const size = labelSizes.get(chip);
      if (!size || size.text !== name || size.availableWidth !== frame.width) chip.hidden = false;
      measuring.push({ id, x, y, radius, clear: 0, priority: 1.5, label: chip, name });
      buttons.set(id, chip);
    }
    const poppedCommShown = scanRootFlowActive ? new Set(macroCommunities.filter(c => poppedCommunities.has(c.id)).map(c => c.id)) : new Set<string>();
    for (const [cid, chip] of poppedCommunityChips) if (!poppedCommShown.has(cid)) { chip.remove(); poppedCommunityChips.delete(cid); }
    for (const community of macroCommunities) {
      if (!poppedCommShown.has(community.id)) continue;
      const memberSet = new Set(community.files);
      const inside = instance.graphData().nodes.filter(node => Number.isFinite(node.x) && (memberSet.has(node.id) || communityShells.get(node.id)?.parentId === community.id));
      if (!inside.length) continue;
      let sx = 0, sy = 0, sz = 0;
      for (const node of inside) { sx += node.x!; sy += node.y!; sz += node.z!; }
      point.set(sx / inside.length, sy / inside.length, sz / inside.length);
      projected.copy(point).applyMatrix4(projection);
      const x = (projected.x + 1) * frame.width / 2, y = (1 - projected.y) * frame.height / 2;
      if (projected.z < -1 || projected.z > 1 || x < 0 || y < 0 || x > frame.width || y > frame.height) continue;
      edge.copy(point).addScaledVector(right, poppedSkins.get(community.id) ?? 0).applyMatrix4(projection);
      const radius = Math.abs(edge.x - projected.x) * frame.width / 2;
      let chip = poppedCommunityChips.get(community.id);
      if (!chip) {
        chip = document.createElement("button");
        chip.type = "button";
        chip.className = "force-graph-label";
        chip.dataset.kind = "popped";
        chip.dataset.context = "true";
        const landmark = communityLandmarkNames.get(community.id) ?? community.name;
        chip.title = `${landmark} · opened · Wrap group again`;
        chip.setAttribute("aria-label", `Wrap group ${landmark} again`);
        bindSpatialLabel(chip, { onActivate: () => wrapCommunity(community.id) });
        container.append(chip);
        poppedCommunityChips.set(community.id, chip);
      }
      const name = communityLandmarkNames.get(community.id) ?? community.name, id = `popped-comm:${community.id}`;
      if (chip.textContent !== name) { chip.textContent = name; labelSizes.delete(chip); }
      const size = labelSizes.get(chip);
      if (!size || size.text !== name || size.availableWidth !== frame.width) chip.hidden = false;
      measuring.push({ id, x, y, radius, clear: 0, priority: 1.5, label: chip, name });
      buttons.set(id, chip);
    }
    // Dynamic frustum/distance unit budget prioritization: under tight scenes (> DRAWN_FILES), flying close to any
    // veiled shell smoothly unpacks its packed interior file spheres in place (zero physics reheat, zero pop mutation).
    const nowPeek = performance.now();
    if (hadBudgetPressure && wrapping() && state.tuning.forceGraph.groupWrappers === "skin" && wrapped.size > 1) {
      const approachedKey = [...wrapped.keys()]
        .map(id => {
          const r = shellScreenRadii.get(id) ?? 0;
          const inV = shellInFrustum.get(id) ? 1 : 0;
          const bucket = r >= INTERIOR_PEEK_ENTER_PX ? 2 : r >= INTERIOR_PEEK_EXIT_PX ? 1 : 0;
          return `${id}:${inV}:${bucket}`;
        })
        .sort()
        .join("|");
      if (approachedKey !== lastProximityAllocKey && nowPeek - lastProximityAllocAt >= 140) {
        lastProximityAllocKey = approachedKey;
        lastProximityAllocAt = nowPeek;
        pictureAllocations = allocatePictureUnits([...wrapped].map(([id, key]) => ({
          id,
          shape: bodies.get(key)!.shape,
          hop: bodyHops.get(id),
          whole: !shells.has(id) && !communityShells.has(id) && !cells.has(id),
          screenRadius: shellScreenRadii.get(id) ?? 0,
          inFrustum: shellInFrustum.get(id) ?? false
        })));
        pictureVeiled = new Set([...pictureAllocations.entries()].filter(([, alloc]) => alloc.hasVeiled).map(([id]) => id));
        emphasizeBodies(instance.graphData().nodes);
        refreshWrappers();
        for (const id of wrapped.keys()) {
          if (shellInFrustum.get(id) && (unitsOf(id)?.some(unit => unit.kind === "file") ?? false)) {
            eligiblePeekShells.add(id);
          }
        }
      }
    }
    lastShellScreenRadii = shellScreenRadii;
    lastShellInFrustum = shellInFrustum;
    const controlsTarget = (instance.controls() as { target: Vector3 }).target;
    const liveCameraDistance = camera.position.distanceTo(controlsTarget);
    if (!Number.isFinite(peekArrivalDistance) && Number.isFinite(liveCameraDistance) && liveCameraDistance > 0) {
      peekArrivalDistance = liveCameraDistance;
      peekZoomEngaged = false;
    }
    if (scanRootFlowActive && !Number.isFinite(starOverview.baseDist) && liveCameraDistance > 0) starOverview.baseDist = liveCameraDistance;
    peekZoomEngaged = updatePeekZoomGate(peekZoomEngaged, liveCameraDistance, peekArrivalDistance);
    peekingShells = updatePeekingShells(peekingShells, shellScreenRadii, eligiblePeekShells, peekZoomEngaged);
    if (hoveredUnitFile && !peekingShells.has(hoveredUnitFile.seed)) clearUnitFileHover();
    if (selectedUnitFile && !peekingShells.has(selectedUnitFile.seed)) setSelectedUnitFile(null);
    // Compute the active peek-file Pin accessory once against the settled desktop Reader edge before label placement,
    // keeping ownership on a selected file until deliberate hover dwell so returning from the Reader cannot shift Pin.
    const peekOwner = !shellPicker ? activePeekOwner(nowPeek) : null;
    const pinTarget = peekPinButton && !draggingNode && !draggingCamera && !shellPicker ? peekOwner : null;
    const pinTodayId = pinTarget && !pinTarget.id.startsWith("related:")
      ? (moment ? moment.fileReference(pinTarget.id) : pinTarget.id)
      : undefined;
    const pinNode = pinTodayId ? nodesById.get(pinTodayId) : undefined;
    const pinKey = pinTarget && pinNode ? `peek:${pinTarget.id}` : "";
    const pinAccessory: SpatialDockedAccessory | null = pinKey
      ? (() => {
        const coarse = touching || window.matchMedia("(pointer: coarse)").matches;
        const size = coarse ? 44 : 26;
        const liveRightEdge = frame.width - cameraInsets().right - SPATIAL_LABEL_GAP;
        const rightEdge = readerLeft !== null ? Math.min(liveRightEdge, readerLeft - SPATIAL_LABEL_GAP) : liveRightEdge;
        return { size, gap: 4, rightEdge };
      })()
      : null;
    const peekLeftSides = [3, 7, 5] as const;
    // In-Place Interior Peek labels: surface readable, priority-culled filenames directly on packed interior spheres
    // of approached closed shells (R_px >= 95 px, collapse < 75 px) without popping or reheating layout physics.
    const activePeekIds = new Set<string>();
    if (peekingShells.size > 0 && !shellPicker) {
      const unitInfos = instance.peekingUnitFiles(peekingShells);
      const bySeed = new Map<string, Array<{
        seed: string; id: string; x: number; y: number; sr: number;
        hovered: boolean; selected: boolean; partner: boolean; doorway: boolean; retained: boolean;
      }>>();
      for (let i = 0; i < unitInfos.length; i++) {
        const u = unitInfos[i];
        point.set(u.x, u.y, u.z);
        projected.copy(point).applyMatrix4(projection);
        if (projected.z < -1 || projected.z > 1) continue;
        const ux = (projected.x + 1) * frame.width / 2;
        const uy = (1 - projected.y) * frame.height / 2;
        if (ux < 8 || uy < 8 || ux > frame.width - 8 || uy > frame.height - 8) continue;
        edge.copy(point).addScaledVector(right, u.radius).applyMatrix4(projection);
        const sr = Math.abs(edge.x - projected.x) * frame.width / 2;
        const isHov = peekOwner?.id === u.id && hoveredUnitFile?.id === u.id;
        const isSel = selectedUnitFile?.id === u.id;
        const isPartner = peekPartnerRoles.has(u.id);
        if (!isHov && !isSel && !isPartner && sr < 4.5) continue;
        const todayId = moment ? (moment.fileReference(u.id) ?? u.id) : u.id;
        const retained = isRetainedFile(todayId);
        let list = bySeed.get(u.seed);
        if (!list) { list = []; bySeed.set(u.seed, list); }
        list.push({ seed: u.seed, id: u.id, x: ux, y: uy, sr, hovered: isHov, selected: isSel, partner: isPartner, doorway: u.doorway, retained });
      }
      for (const list of bySeed.values()) {
        list.sort((a, b) =>
          Number(b.hovered) - Number(a.hovered)
          || Number(b.selected) - Number(a.selected)
          || Number(b.partner) - Number(a.partner)
          || Number(b.retained) - Number(a.retained)
          || Number(b.doorway) - Number(a.doorway)
          || b.sr - a.sr
          || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
        );
        const top = list.slice(0, 24);
        for (let i = 0; i < top.length; i++) {
          const item = top[i];
          const key = `peek:${item.id}`;
          activePeekIds.add(key);
          const todayId = moment ? (moment.fileReference(item.id) ?? item.id) : item.id;
          const fileNode = nodesById.get(todayId) ?? dataById.get(item.id);
          const displayName = fileNode?.name ?? item.id.replace(/^related:/u, "").split("/").pop() ?? item.id;
          const fullPath = fileNode?.codeRelativePath ?? item.id.replace(/^related:/u, "");
          const partnerRole = item.hovered || item.selected ? "" : (peekPartnerRoles.get(item.id) ?? "");
          const priority = (item.hovered || item.selected) ? 1 : partnerRole ? 2.4 : (item.retained || item.doorway) ? 3.2 : 4.4;
          labelBodies.push({ id: key, x: item.x, y: item.y, radius: Math.max(4, item.sr), priority });
          let chip = peekLabels.get(key);
          if (!chip) {
            chip = document.createElement("button");
            chip.type = "button";
            chip.className = "force-graph-label";
            chip.dataset.kind = "peek-file";
            bindSpatialLabel(chip, {
              captureId: () => chip!.dataset.peekFileId,
              onActivate: id => {
                if (!id) return;
                const rect = chip!.getBoundingClientRect();
                activatePeekedFile(id, chip!.dataset.peekSeed ?? "", { x: rect.left + rect.width / 2, y: rect.bottom });
              },
              onRightClick: id => {
                if (!id) return;
                const rect = chip!.getBoundingClientRect();
                showPeekedFileActions(id, { x: rect.left + rect.width / 2, y: rect.bottom });
              }
            });
            chip.addEventListener("focus", () => {
              const fid = chip!.dataset.peekFileId;
              const fseed = chip!.dataset.peekSeed;
              if (!fid || !fseed || !peekingShells.has(fseed)) return;
              hoveredUnitFile = { seed: fseed, id: fid, enteredAt: performance.now(), immediate: true };
              placedNames = "";
              if (forceGraphInstance?.setHoveredUnit(fid)) pictureChanged();
              syncPeekWires(hoveredUnitFile.enteredAt);
            });
            chip.addEventListener("blur", () => {
              requestAnimationFrame(() => {
                if (signal.aborted) return;
                if (document.activeElement === peekPinButton) return;
                if (hoveredUnitFile && hoveredUnitFile.id === chip!.dataset.peekFileId && hoveredUnitFile.immediate) {
                  clearUnitFileHover();
                }
              });
            });
            container.append(chip);
            peekLabels.set(key, chip);
          }
          chip.dataset.peekFileId = item.id;
          chip.dataset.peekSeed = item.seed;
          chip.dataset.nodeId = item.id;
          chip.dataset.priority = String(priority);
          chip.dataset.hovered = String(item.hovered);
          chip.dataset.selected = String(item.selected);
          chip.dataset.lit = String(item.hovered || item.selected || Boolean(partnerRole));
          chip.dataset.context = String(!item.hovered && !item.selected && !partnerRole && !item.retained);
          if ((chip.dataset.hoverRole ?? "") !== partnerRole) {
            if (partnerRole) chip.dataset.hoverRole = partnerRole;
            else delete chip.dataset.hoverRole;
            labelSizes.delete(chip);
          }
          chip.title = `${fullPath} · Click to read in place (use Pin to pull into map)`;
          writePeekName(chip, displayName, item.retained);
          const size = labelSizes.get(chip);
          if (!size || size.text !== displayName || size.availableWidth !== frame.width || size.role !== partnerRole) chip.hidden = false;
          // Prefer left, upper-left, and lower-left sides (`3`, `7`, `5`) on the right half and reserve the settled
          // desktop Evidence Reader edge + docked Pin footprint so opening the Reader keeps both rectangles still.
          const preferredSides = item.x > frame.width * 0.55 ? peekLeftSides : undefined;
          measuring.push({
            id: key, x: item.x, y: item.y, radius: Math.max(4, item.sr), priority, label: chip, name: displayName,
            ...(preferredSides ? { preferredSides } : null),
            ...(readerLeft !== null ? { reservedRightEdge: readerLeft } : null),
            ...(pinAccessory && key === pinKey ? { docked: pinAccessory } : null)
          });
          buttons.set(key, chip);
        }
      }
    }
    for (const [key, chip] of peekLabels) {
      if (!activePeekIds.has(key)) { chip.remove(); peekLabels.delete(key); labelSizes.delete(chip); }
    }
    // Each skin round an open folder in Flow is named for that folder, as its outline in the plan is, wherever there is room.
    const shownFolders = new Set<string>();
    if (state.spatialLayout === "flow" && !scanRootFlowActive && !shellPicker) for (const { directoryPath, nodes, alphaMemberIds } of instance.openSkins()) {
      if (!directoryPath) continue;
      const [cx, cy, cz] = (["x", "y", "z"] as const).map(axis => nodes.reduce((sum, node) => sum + node[axis], 0) / nodes.length);
      point.set(cx, cy, cz);
      projected.copy(point).applyMatrix4(projection);
      if (projected.z < -1 || projected.z > 1) continue;
      const lx = (projected.x + 1) * frame.width / 2, ly = (1 - projected.y) * frame.height / 2;
      if (lx < 16 || ly < 16 || lx > frame.width - 16 || ly > frame.height - 16) continue;
      edge.copy(point).addScaledVector(right, Math.max(...nodes.map(node => Math.hypot(node.x - cx, node.y - cy, node.z - cz) + node.radius))).applyMatrix4(projection);
      const lr = Math.abs(edge.x - projected.x) * frame.width / 2;
      if (lr < 26) continue;
      const key = `folder-skin:${directoryPath}`;
      shownFolders.add(key);
      let chip = folderSkinChips.get(key);
      if (!chip) {
        chip = document.createElement("button");
        chip.type = "button";
        chip.className = "force-graph-label";
        chip.dataset.kind = "folder-skin";
        chip.dataset.context = "true";
        chip.addEventListener("click", event => { event.stopPropagation(); if (event.detail === 0 || !isBuilding()) options.onOpenDirectory(directoryPath); });
        container.append(chip);
        folderSkinChips.set(key, chip);
      }
      const name = directoryPath.split("/").pop()!, nested = nestedReposByPath.get(directoryPath), title = `${directoryPath} · ${alphaMemberIds.length.toLocaleString("en-US")} here`;
      chip.title = nested ? `${title} · ${formatNestedRepoStatus(nested, rootName)}` : title;
      writeName(chip, name, false, false, nested);
      const size = labelSizes.get(chip);
      if (!size || size.text !== name || size.availableWidth !== frame.width) chip.hidden = false;
      measuring.push({ id: key, x: lx, y: ly, radius: Math.min(lr, 72), clear: 0, priority: 4.3, label: chip, name });
      buttons.set(key, chip);
    }
    for (const [key, chip] of folderSkinChips) if (!shownFolders.has(key)) { chip.remove(); folderSkinChips.delete(key); labelSizes.delete(chip); }
    // Finish all DOM writes before measuring any new name. A large reveal otherwise forces a layout per new label.
    for (const { label, name, ...candidate } of measuring) {
      const role = label.dataset.hoverRole ?? "";
      let size = labelSizes.get(label);
      if (!size || size.text !== name || size.availableWidth !== frame.width || size.role !== role) {
        size = { width: label.offsetWidth, height: label.offsetHeight, text: name, availableWidth: frame.width, role };
        labelSizes.set(label, size);
      }
      candidates.push({ ...candidate, width: size.width, height: size.height });
    }
    // Collect up to 120 projected visible solid dependency wires so labels & stems avoid sitting atop them.
    const projectedWires: ProjectedWireSegment[] = [];
    const graphLinks = instance.graphData().links;
    if (candidates.length > 0 && graphLinks.length > 0) {
      const scored: Array<{ link: ForceGraphLink; weight: number }> = [];
      for (let i = 0; i < graphLinks.length; i++) {
        const link = graphLinks[i];
        if (link.kind === "containment" || link.kind === "related-doc" || link.kind === "cited-by") continue;
        if (!linkVisibleFn(link)) continue;
        const a = resolveLinkEndpoint(link.source), b = resolveLinkEndpoint(link.target);
        if (flowRootIsolateIds.has(a) || flowRootIsolateIds.has(b)) continue;
        const focusBoost = (focusedId && (a === focusedId || b === focusedId)) ? 10_000 : 0;
        scored.push({ link, weight: focusBoost + link.count });
      }
      if (scored.length > 120) scored.sort((x, y) => y.weight - x.weight);
      const limit = Math.min(120, scored.length);
      for (let i = 0; i < limit; i++) {
        const link = scored[i].link;
        const src = nodeCache.get(resolveLinkEndpoint(link.source));
        const dst = nodeCache.get(resolveLinkEndpoint(link.target));
        if (!src || !dst || src.x === undefined || src.y === undefined || dst.x === undefined || dst.y === undefined) continue;
        point.set(src.x, src.y, src.z ?? 0);
        projected.copy(point).applyMatrix4(projection);
        if (projected.z < -1 || projected.z > 1) continue;
        const x1 = (projected.x + 1) * frame.width * 0.5, y1 = (1 - projected.y) * frame.height * 0.5;
        point.set(dst.x, dst.y, dst.z ?? 0);
        projected.copy(point).applyMatrix4(projection);
        if (projected.z < -1 || projected.z > 1) continue;
        const x2 = (projected.x + 1) * frame.width * 0.5, y2 = (1 - projected.y) * frame.height * 0.5;
        if ((x1 < 0 && x2 < 0) || (x1 > frame.width && x2 > frame.width) || (y1 < 0 && y2 < 0) || (y1 > frame.height && y2 > frame.height)) continue;
        projectedWires.push({ x1, y1, x2, y2 });
      }
    }
    const now = performance.now();
    const prior = movingName?.id === focusedId ? movingName : undefined;
    const move = (changingExtent || showingConnected || prior) && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (pendingRestoredLabelSides && !simulationRunning && !motionHeld && hoveredId === null && attentionNodes === null) {
      labelSides = pendingRestoredLabelSides;
      pendingRestoredLabelSides = null;
    }
    const placements = placeSpatialLabels(candidates, { width: frame.width, height: frame.height }, obstacles, labelSides, labelBodies,
      move && !shellPicker ? { hold: keepFocusSide, travel: prior?.travel, pixels: prior ? Math.min(20, (now - prior.at) * .7) : 11 } : undefined,
      shellPicker?.ids, projectedWires);
    syncFocusedEndpoints();
    const travel = focusedId ? placements.get(focusedId)?.travel : undefined;
    movingName = focusedId && travel !== undefined ? { id: focusedId, at: now, travel } : undefined;
    if (!simulationRunning && !following) changingExtent = false;
    // Never float an anonymous 3D action bar over an unnamed dot (2026-12-01): if all 8 un-clamped sides around the
    // active action target were blocked, fall back to a clamped slot opposite the action strip.
    if (actionTargetId && !placements.has(actionTargetId)) {
      const targetCandidate = candidates.find(candidate => candidate.id === actionTargetId);
      if (targetCandidate) {
        const fallback = fallbackSpatialLabelBox(targetCandidate, { width: frame.width, height: frame.height }, obstacles);
        if (fallback) placements.set(actionTargetId, fallback);
      }
    }
    // Keep every popped emergent-community wrap-back chip visible even inside dense sibling skins so a click can always wrap it back.
    for (const cid of poppedCommShown) {
      const chipId = `popped-comm:${cid}`;
      if (placements.has(chipId)) continue;
      const chipCandidate = candidates.find(candidate => candidate.id === chipId);
      if (chipCandidate) {
        const fallback = fallbackSpatialLabelBox(chipCandidate, { width: frame.width, height: frame.height }, obstacles);
        if (fallback) placements.set(chipId, fallback);
      }
    }
    if (state.spatialLayout === "structure" && !focusedId && !attentionNodes) {
      const major = candidates.filter(c => c.priority >= 2.3 && c.priority <= 2.45)
        .sort((a,b) => a.priority - b.priority).slice(0, 3);
      for (const item of major) {
        if (placements.has(item.id)) continue;
        const fallback = fallbackSpatialLabelBox(item, frame, [...obstacles, ...placements.values()]);
        if (fallback) placements.set(item.id, fallback);
      }
    }
    actionBody = labelBodies.find(body => body.id === actionTargetId);
    let lineCount = 0;
    labelSides = nextRememberedLabelSides(labelSides, placements, hoveredId !== null && attentionNodes !== null);
    for (const label of [focusLabel, ...nameLabels.values()]) {
      const id = label.dataset.nodeId ?? "";
      label.hidden = buttons.get(id) !== label || !placements.has(id);
    }
    for (const [directory, chip] of poppedChips) chip.hidden = !placements.has(`popped:${directory}`);
    for (const [cid, chip] of poppedCommunityChips) chip.hidden = !placements.has(`popped-comm:${cid}`);
    for (const [key, chip] of peekLabels) chip.hidden = !placements.has(key);
    for (const [key, chip] of folderSkinChips) chip.hidden = !placements.has(key);
    const hullPts: Array<{ x: number; y: number }> = [];
    const placedEntries = [...placements.entries()];
    const otherPlacedBoxes: LabelBox[] = [];
    for (const item of candidates) {
      const box = placements.get(item.id);
      if (!box) continue;
      let stem = labelStem(item, box);
      if (isWrapped(item.id) && item.radius >= 16) {
        const bx0 = Math.max(box.x, Math.min(item.x, box.x + box.width));
        const by0 = Math.max(box.y, Math.min(item.y, box.y + box.height));
        const dCenter = Math.hypot(bx0 - item.x, by0 - item.y);
        // Leave pills clamped strictly inside a giant clipped shell stemless; anchor waist-tucked & exterior pills to the true hull skin.
        const node = dCenter >= item.radius * 0.45 ? nodeCache.get(item.id) : undefined;
        if (node && Number.isFinite(node.x)) {
          const fit = fitOf(item.id);
          const hull = hullOf(item.id);
          const nz = node.z ?? 0;
          hullPts.length = 0;
          if (hull && hull.positions.length >= 3) {
            const verts = hull.positions.length / 3;
            const stride = Math.max(1, Math.floor(verts / 96));
            for (let v = 0; v < verts; v += stride) {
              const o = v * 3;
              point.set(node.x! + hull.positions[o] * fit, node.y! + hull.positions[o + 1] * fit, nz + hull.positions[o + 2] * fit);
              projected.copy(point).applyMatrix4(projection);
              if (projected.z < -1 || projected.z > 1) continue;
              hullPts.push({ x: (projected.x + 1) * frame.width / 2, y: (1 - projected.y) * frame.height / 2 });
            }
          } else {
            const units = unitsOf(item.id);
            if (units && units.length > 0) {
              const stride = Math.max(1, Math.floor(units.length / 64));
              for (let u = 0; u < units.length; u += stride) {
                const unit = units[u];
                point.set(node.x! + unit.x * fit, node.y! + unit.y * fit, nz + unit.z * fit);
                projected.copy(point).applyMatrix4(projection);
                if (projected.z < -1 || projected.z > 1) continue;
                const ux = (projected.x + 1) * frame.width / 2, uy = (1 - projected.y) * frame.height / 2;
                edge.copy(point).addScaledVector(right, unit.radius * fit).applyMatrix4(projection);
                const ur = Math.abs(edge.x - projected.x) * frame.width / 2;
                const tx = Math.max(box.x, Math.min(ux, box.x + box.width)) - ux;
                const ty = Math.max(box.y, Math.min(uy, box.y + box.height)) - uy;
                const td = Math.hypot(tx, ty);
                hullPts.push(td > ur && td > 1e-4 ? { x: ux + tx * ur / td, y: uy + ty * ur / td } : { x: ux + tx, y: uy + ty });
              }
            }
          }
          if (hullPts.length > 0) {
            otherPlacedBoxes.length = 0;
            for (let p = 0; p < placedEntries.length; p++) {
              if (placedEntries[p][0] !== item.id) otherPlacedBoxes.push(placedEntries[p][1]);
            }
            stem = hullLabelStem(hullPts, box, 4, otherPlacedBoxes, 3);
          }
        }
      }
      if (stem) {
        const line = leaders.children[lineCount++] ?? leaders.appendChild(document.createElementNS(leaders.namespaceURI, "line"));
        for (const [key, value] of Object.entries(stem)) line.setAttribute(key, String(value));
        const len = Math.hypot(stem.x2 - stem.x1, stem.y2 - stem.y1);
        // Center a full 2 px dash inside short 4–11 px stems so at least one dot always clears both pill border and hull rim.
        if (len < 12) line.setAttribute("stroke-dashoffset", String(-(len * 0.5 - 1)));
        else line.removeAttribute("stroke-dashoffset");
      }
      const label = buttons.get(item.id)!;
      label.hidden = false;
      if (label === focusLabel) {
        label.style.left = `${item.x}px`;
        label.style.top = `${item.y}px`;
        label.style.transform = `translate(${box.x - item.x}px, ${box.y - item.y}px)`;
      } else {
        label.style.transform = `translate(${box.x}px, ${box.y}px)`;
      }
    }
    while (leaders.childElementCount > lineCount) leaders.lastElementChild!.remove();
    // Dock a dedicated compact Pin button (>= 24 px desktop, 44 px touch) beside the active hovered or inspected
    // peek-file label so users can extract/pin that single file into scope without popping its enclosing closed folder.
    if (peekPinButton) {
      const pinBox = pinKey ? placements.get(pinKey) : undefined;
      if (pinTarget && pinBox && pinNode && pinAccessory) {
        const retained = isRetainedFile(pinNode.id);
        const docked = dockSpatialAccessory(pinBox, pinBox.side, pinAccessory, frame.height);
        peekPinButton.dataset.peekPinFor = pinTarget.id;
        peekPinButton.setAttribute("aria-pressed", String(retained));
        const actionText = retained ? `Unpin ${pinNode.name}` : `Pin ${pinNode.name} into map`;
        peekPinButton.setAttribute("aria-label", actionText);
        peekPinButton.title = actionText;
        peekPinButton.style.minWidth = `${pinAccessory.size}px`;
        peekPinButton.style.minHeight = `${pinAccessory.size}px`;
        peekPinButton.style.display = "inline-flex";
        peekPinButton.style.transform = `translate(${docked.x}px, ${docked.y}px)`;
        peekPinButton.hidden = false;
      } else {
        peekPinButton.hidden = true;
        peekPinButton.style.display = "";
        delete peekPinButton.dataset.peekPinFor;
        pointerOverPeekPin = false;
      }
    }
  }

  /** Packed interior filename with compact reader cue glyph so reading in place stays visibly distinct from free-sphere pinning. */
  function writePeekName(label: HTMLButtonElement, name: string, pinned: boolean): void {
    const pinnedStr = String(pinned);
    if (label.dataset.peekName === name && label.dataset.pinned === pinnedStr) return;
    label.dataset.peekName = name;
    label.dataset.pinned = pinnedStr;
    label.replaceChildren(readerGlyph(), name, ...(pinned ? [pinGlyph()] : []));
    labelSizes.delete(label);
  }

  /**
   * A name's words, and after them the pin's glyph while its file is pinned (2026-11-27): the owner found that a press
   * that pinned "makes no visible change", the name's border alone changing colour. The glyph is the one the sphere's
   * actions and the tray's count show, in the colour a pressed Pin wears in both maps, after the words as the 2D card's
   * Pin follows its name; the subject's own name, which stands for the subject, carries it only while the subject is pinned.
   */
  function writeName(label: HTMLButtonElement, name: string, pinned: boolean, mixed = false, nestedRepo?: NestedRepository): void {
    label.dataset.pinned = String(pinned);
    if (mixed) label.dataset.community = "mixed";
    else delete label.dataset.community;
    const nestedKey = nestedRepo ? `${nestedRepo.path}:${nestedRepo.state}:${nestedRepo.pinnedSha ?? ""}` : "";
    if (nestedRepo) label.dataset.nestedRepo = nestedRepo.state;
    else delete label.dataset.nestedRepo;
    const carries = label.lastElementChild?.classList.contains("force-graph-pin") ?? false;
    const hasGlyph = label.firstElementChild?.classList.contains("force-graph-community-glyph") ?? false;
    const prevNestedKey = label.dataset.nestedKey ?? "";
    if (label.textContent === name && carries === pinned && hasGlyph === mixed && prevNestedKey === nestedKey) return;
    if (nestedKey) label.dataset.nestedKey = nestedKey;
    else delete label.dataset.nestedKey;
    const prefix = mixed ? [communityGlyph()] : [];
    const suffix = [
      ...(nestedRepo ? [nestedRepoGlyph(nestedRepo)] : []),
      ...(pinned ? [pinGlyph()] : [])
    ];
    const parts = splitLabelCount(name);
    if (parts) {
      const countSpan = document.createElement("span");
      countSpan.className = "force-graph-label-count";
      countSpan.textContent = parts[1];
      label.replaceChildren(...prefix, parts[0], countSpan, ...suffix);
    } else {
      label.replaceChildren(...prefix, name, ...suffix);
    }
    labelSizes.delete(label);
  }

  function focusSelection(force = false): void {
    const node = state.selectedNode;
    if (!force && (node?.id ?? null) === selectedId) return;
    const clearing = selectedId !== null && !node && !userNavigatedCamera;
    selectedId = node?.id ?? null;
    inspectedActionId = null;
    focusedDirectory = null;
    explicitDirectoryFocus = false;
    explicitNodeFocus = false;
    focusedId = node ? fileAt(node.id) ?? null : null;
    wheelTracksFocus = focusedId !== null;
    zoomMotion = null;

    subjectAnchor = null;
    fittingScope = false;
    following = !!node || clearing;
    if (clearing) framedPicture = "";
    trackingLocked = Boolean(node || (state.pins ?? EMPTY_PIN_SET).entries.length || pathScope.length);
    trackingAnchor = null;
    historyCameraIntent = node ? "subject" : null;
    focusMotion = null;
    if (focusLabel) {
      focusLabel.textContent = node?.name ?? "";
      focusLabel.title = node ? `${node.codeRelativePath} — Show details` : "";
      focusLabel.dataset.nodeId = node?.id ?? "";
      focusLabel.hidden = true;
    }
  }

  /** A restored inspection offers the same actions without steering the selected subject's camera. */
  function syncInspectionAction(): boolean {
    const key = JSON.stringify([state.inspection, state.selectedNode?.id ?? null, state.spatialLayout, moment?.step ?? null]);
    if (key === seenInspectionKey) return false;
    seenInspectionKey = key;
    const inspection = state.inspection;
    const inspectedFile = inspection?.kind === "file" ? fileAt(inspection.nodeId) ?? null : null;
    if (selectedUnitFile) {
      if (inspectedFile === selectedUnitFile.id) {
        if (!selectedUnitFile.openedInspection) {
          selectedUnitFile = { ...selectedUnitFile, openedInspection: true };
        }
      } else if (selectedUnitFile.openedInspection) {
        setSelectedUnitFile(null);
      }
    }
    inspectedActionId = inspectedFile
      ?? (inspection?.kind === "directory" && state.spatialLayout === "structure"
        ? directoryNodeId(directoryAt(inspection.directory)) : null);
    return true;
  }

  function focusDirectory(directory: string): void {
    lastPinnedFile = null;
    historyCameraIntent = "scope";
    focusedDirectory = directory;
    explicitDirectoryFocus = true;
    explicitNodeFocus = false;
    focusedId = state.spatialLayout === "structure" ? directoryNodeId(directoryAt(directory)) : null;
    wheelTracksFocus = focusedId !== null;
    following = false;
    subjectAnchor = null;
    zoomMotion = null;
    focusMotion = null;
    if (focusLabel) {
      focusLabel.textContent = directory.split("/").pop() || rootName;
      focusLabel.title = `Inspect ${directory || rootName}`;
      focusLabel.dataset.nodeId = focusedId ?? "";
      focusLabel.hidden = true;
    }
    fittingScope = false;
    following = true;
    trackingLocked = true;
    trackingAnchor = null;
    updateAttention();
  }

  /** A tray request moves the camera by an explicit action, without making its file the map subject. */
  function lightNode(todayId: string | null): void {
    const next = todayId === null ? menuTargetId ?? keyboardActionTarget() : fileAt(todayId) ?? todayId;
    if (next === hoveredId || next !== null && !nodeCache.has(next)) return;
    hoveredId = next;
    updateAttention();
  }

  function focusNode(todayId: string): void {
    const id = fileAt(todayId);
    const node = id ? nodeCache.get(id) : undefined;
    if (!id || !node || node.directoryPath !== undefined) return;
    if (lastPinnedFile?.id !== id) lastPinnedFile = null;
    historyCameraIntent = "subject";
    focusedDirectory = null;
    explicitDirectoryFocus = false;
    explicitNodeFocus = true;
    focusedId = id;
    wheelTracksFocus = true;
    fittingScope = false;
    following = true;
    trackingLocked = true;
    trackingAnchor = null;
    subjectAnchor = null;
    zoomMotion = null;
    focusMotion = null;
    if (focusLabel) {
      focusLabel.textContent = node.name;
      focusLabel.title = `${node.codeRelativePath} — Show details`;
      focusLabel.dataset.nodeId = id;
      focusLabel.hidden = true;
    }
    if (active && !animation) animation = requestAnimationFrame(animateFocus);
  }

  /** Act on the file at the displayed moment, retaining its historical identity when it no longer exists today. */
  function currentAction(id: string): { kind: "file"; node: ExplorerNodePayload } | { kind: "directory"; directory: string } | { kind: "shell"; directory: string } | { kind: "community"; id: string; name: string } | { kind: "document"; path: string } | null {
    const rendered = nodeCache.get(id);
    if (!rendered || !forceGraphInstance?.hasNode(id)) {
      if (selectedUnitFile?.id === id && peekingShells.has(selectedUnitFile.seed) && !id.startsWith("related:")) {
        const todayId = moment ? moment.fileReference(id) : id;
        const node = todayId ? nodesById.get(todayId) : undefined;
        return node ? { kind: "file", node } : null;
      }
      return null;
    }
    const community = communityShells.get(id);
    if (community) return { kind: "community", id: community.id, name: community.name };
    const shell = shells.get(id);
    if (shell) return { kind: "shell", directory: shell.directory };
    if (rendered.directoryPath !== undefined) {
      const today = moment ? moment.directoryToday(rendered.directoryPath) : rendered.directoryPath;
      return moment || currentDirectories.has(today) ? { kind: "directory", directory: today } : null;
    }
    if (id.startsWith("related:")) {
      const path = id.slice(8);
      return hasBundledDoc(path) ? { kind: "document", path } : null;
    }
    const todayId = moment ? moment.fileReference(id) : id;
    const node = todayId ? nodesById.get(todayId) : undefined;
    return node ? { kind: "file", node } : null;
  }

  /** Whether a press on this sphere does anything (`activateNode`): a document its reader opens, or any other action. */
  function isPressable(id: string): boolean {
    return id.startsWith("related:") ? hasBundledDoc(id.slice(8)) : currentAction(id) !== null;
  }

  /** Only real directory skins compete. Communities, wrapped file seeds and bare hubs keep their own gestures. */
  function isDirectorySkin(id: string): boolean {
    return (shells.has(id) || cells.has(id)) && isPressable(id);
  }

  /** Reuse the map's command menu for keyboard, touch, outside dismissal and focus return. */
  function chooseDirectory(at: { x: number; y: number }, ids: readonly string[]): void {
    const container = requireElement("graph-svg");
    container.focus({ preventScroll: true });
    releasePointerHover();
    const menu = createItemMenu();
    shellPicker = { ids: new Set(ids), close: () => menu.close() };
    refreshActionStrip();
    const folders = ids.map(id => ({
      id, label: labelNames.get(id) ?? nodeCache.get(id)!.name,
      path: (shells.get(id) ?? cells.get(id))!.directory || rootName
    }));
    // Two Structure chains can have the same short name and count. A touch has no tooltip.
    menu.show(at, folders.map(({ id, label, path }) => ({
      label,
      detail: folders.some(other => other.id !== id && other.label === label) ? path : undefined,
      run: () => { if (active && pointerMay().press && isDirectorySkin(id)) activateNode(id); }
    })), () => {
      shellPicker = null;
      menu.dispose();
      releasePointerHover();
    }, "Open folder");

    // show() focuses the first command. Measure the actual panel before placing it, including
    // wrapped names, then keep it fixed while the pointer crosses from the map to a command.
    const panel = document.activeElement?.closest<HTMLElement>(".item-menu");
    if (!panel) { menu.close(); return; }
    // The shared menu has already announced its accessible name. Show only the folder choices.
    panel.querySelector(".item-menu-heading")?.remove();
    const room = cameraRoom(), frame = container.getBoundingClientRect();
    const left = frame.left + room.left, top = frame.top + room.top;
    panel.style.boxSizing = "border-box";
    panel.style.width = "max-content";
    panel.style.maxWidth = `min(320px, ${Math.max(0, room.width - 16)}px)`;
    panel.style.maxHeight = `${Math.min(room.height - 16, Math.max(132, room.height * .55))}px`;
    panel.style.overflowWrap = "anywhere";
    panel.style.overscrollBehavior = "contain";
    const preview = (id: string): void => {
      hoveredId = id;
      updateAttention();
      positionNames();
    };
    panel.querySelectorAll<HTMLButtonElement>("button").forEach((button, index) => {
      const { id, path } = folders[index];
      button.style.minHeight = "44px";
      button.title = path;
      button.addEventListener("focus", () => preview(id));
    });
    preview(ids[0]);
    const labels: LabelBox[] = [];
    for (const id of ids) {
      const pill = id === focusedId ? focusLabel : nameLabels.get(id);
      if (!pill || pill.hidden) continue;
      const box = pill.getBoundingClientRect();
      labels.push({ x: box.left - left, y: box.top - top, width: box.width, height: box.height });
    }
    const spot = shellPickerPosition({ x: at.x - left, y: at.y - top }, panel.getBoundingClientRect(), room, labels);
    panel.style.left = `${left + spot.x}px`;
    panel.style.top = `${top + spot.y}px`;
    panel.classList.add("force-graph-picker");
  }

  function isRetainedFile(id: string): boolean {
    return (state.pins ?? EMPTY_PIN_SET).entries.some(pin => pin.nodeId === id);
  }

  /** The pinned file currently leading the multi-pin hop trail (`activeHopId` if still pinned, else selected or latest pinned file). */
  function currentPrimaryPinnedFile(): string | null {
    const entries = (state.pins ?? EMPTY_PIN_SET).entries;
    if (activeHopId && entries.some(pin => pin.nodeId === activeHopId)) return activeHopId;
    const selectedId = state.selectedNode?.id ?? null;
    if (selectedId && entries.some(pin => pin.nodeId === selectedId)) return selectedId;
    for (let i = entries.length - 1; i >= 0; i--) {
      const id = entries[i].nodeId;
      const n = nodeCache.get(id);
      if (!n || (n.directoryPath === undefined && n.shellFiles === undefined)) return id;
    }
    return null;
  }

  function scheduleContextMenuSuppressionReset(): void {
    window.clearTimeout(clearContextMenuSuppressionTimer);
    clearContextMenuSuppressionTimer = window.setTimeout(() => {
      clearContextMenuSuppressionTimer = 0;
      suppressLabelContextMenu = false;
    }, 0);
  }

  /**
   * Hand an active pointer drag that started on a 3D label or focus chip over to the
   * WebGL canvas `OrbitControls` without grabbing any sphere sitting behind the label.
   */
  function handoffLabelOrbit(button: HTMLButtonElement, gesture: SpatialLabelGesture): void {
    const canvas = forceGraphInstance?.renderer().domElement;
    if (!canvas || !active) return;
    wheelTracksFocus = false;
    const modified = gesture.shiftKey || gesture.ctrlKey || gesture.metaKey;
    const isExplicitPan = gesture.button === 0 && !modified;
    lastPinnedFile = null;
    interrupt(isExplicitPan);
    cancelPress();
    draggingCamera = true;
    setCameraDragCursor(isExplicitPan ? "pan" : "orbit");
    overFocusLabel = false;
    window.clearTimeout(hideActionsTimer);
    if (gesture.button === 2) {
      window.clearTimeout(clearContextMenuSuppressionTimer);
      clearContextMenuSuppressionTimer = 0;
      suppressLabelContextMenu = true;
    }
    releasePointerHover();
    if (document.activeElement === button) button.blur();
    activePointers.add(gesture.pointerId);
    if (!gesture.isTrusted) return;
    forwardingLabelOrbit = true;
    try {
      const synthetic = new PointerEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        pointerId: gesture.pointerId,
        pointerType: gesture.pointerType,
        isPrimary: gesture.isPrimary,
        button: gesture.button,
        buttons: gesture.buttons,
        clientX: gesture.startX,
        clientY: gesture.startY,
        ctrlKey: gesture.ctrlKey,
        shiftKey: gesture.shiftKey,
        metaKey: gesture.metaKey,
        altKey: gesture.altKey
      });
      if (gesture.pageX !== synthetic.pageX) Object.defineProperty(synthetic, "pageX", { value: gesture.pageX });
      if (gesture.pageY !== synthetic.pageY) Object.defineProperty(synthetic, "pageY", { value: gesture.pageY });
      canvas.dispatchEvent(synthetic);
    } catch {
      // Untrusted or already-released pointer cannot transfer capture; OrbitControls stays idle cleanly.
    } finally {
      forwardingLabelOrbit = false;
    }
  }

  /**
   * Bind click, right-click, keyboard activation, and drag-to-orbit handoff on a 3D label
   * or focus chip: small movement stays a click on the target pressed, while dragging past
   * the threshold orbits/pans the camera seamlessly and suppresses the subsequent click.
   */
  function bindSpatialLabel(
    button: HTMLButtonElement,
    config: {
      onActivate: (capturedId: string | undefined, clickPoint?: { x: number; y: number }) => void;
      onRightClick?: (capturedId: string | undefined) => void;
      captureId?: () => string | undefined;
    }
  ): void {
    let down: { gesture: SpatialLabelGesture; id: string | undefined } | null = null;
    const startOrbit = (): void => {
      if (!down || down.gesture.forwarded) return;
      const gesture: SpatialLabelGesture = { ...down.gesture, moved: true, forwarded: true };
      down = { ...down, gesture };
      if (pendingLabelPress?.button === button) pendingLabelPress = null;
      handoffLabelOrbit(button, gesture);
    };
    button.addEventListener("pointerdown", event => {
      const gesture = beginSpatialLabelGesture(event);
      if (!gesture) return;
      const id = config.captureId?.();
      if (pendingLabelPress && pendingLabelPress.gesture.pointerId !== event.pointerId) {
        pendingLabelPress.startOrbit();
        const forwarded: SpatialLabelGesture = { ...gesture, moved: true, forwarded: true };
        down = { gesture: forwarded, id };
        if (gesture.button === 2) activeLabelRightPointer = gesture.pointerId;
        handoffLabelOrbit(button, forwarded);
        return;
      }
      down = { gesture, id };
      pendingLabelPress = {
        button,
        gesture,
        startOrbit,
        cancel: () => {
          if (down?.gesture.pointerId === gesture.pointerId && !down.gesture.forwarded) {
            down = { ...down, gesture: { ...down.gesture, moved: true } };
          }
          if (pendingLabelPress?.button === button) pendingLabelPress = null;
        }
      };
      if (gesture.button === 2) {
        window.clearTimeout(clearContextMenuSuppressionTimer);
        clearContextMenuSuppressionTimer = 0;
        activeLabelRightPointer = gesture.pointerId;
      }
      cancelCanvasPress();
      if (event.isTrusted) button.setPointerCapture(event.pointerId);
    });
    button.addEventListener("pointermove", event => {
      if (!down) return;
      const next = advanceSpatialLabelGesture(down.gesture, event);
      if (next.action !== "start-orbit") return;
      down = { ...down, gesture: next.gesture! };
      if (pendingLabelPress?.button === button) pendingLabelPress = null;
      handoffLabelOrbit(button, next.gesture!);
    });
    button.addEventListener("pointerup", event => {
      if (!down || down.gesture.pointerId !== event.pointerId) return;
      if (pendingLabelPress?.button === button) pendingLabelPress = null;
      if (activeLabelRightPointer === event.pointerId) activeLabelRightPointer = null;
      const right = resolveSpatialLabelRightUp(down.gesture, {
        pointerId: event.pointerId,
        button: event.button,
        building: isBuilding()
      });
      if (right !== "ignore") {
        const capturedId = down.id;
        const wasForwarded = down.gesture.forwarded;
        down = null;
        suppressLabelContextMenu = true;
        scheduleContextMenuSuppressionReset();
        if (!wasForwarded) {
          cancelCanvasPress();
          suppressNextCanvasPressUntil = performance.now() + 80;
        }
        if (right === "open-menu") config.onRightClick?.(capturedId);
      }
    });
    button.addEventListener("pointercancel", event => {
      if (down?.gesture.pointerId === event.pointerId) {
        if (pendingLabelPress?.button === button) pendingLabelPress = null;
        if (activeLabelRightPointer === event.pointerId) activeLabelRightPointer = null;
        down = null;
      }
    });
    button.addEventListener("click", event => {
      const decision = resolveSpatialLabelClick(down?.gesture ?? null, {
        detail: event.detail,
        building: isBuilding()
      });
      const currentId = config.captureId?.();
      const capturedId = event.detail === 0 ? currentId : down?.id;
      const recycledOrHidden = event.detail !== 0
        && (!button.isConnected || button.hidden || (config.captureId !== undefined && currentId !== down?.id));
      down = null;
      if (pendingLabelPress?.button === button) pendingLabelPress = null;
      if (decision !== "activate" || recycledOrHidden) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      event.stopPropagation();
      cancelCanvasPress();
      if (event.detail !== 0) suppressNextCanvasPressUntil = performance.now() + 80;
      config.onActivate(capturedId, event.detail !== 0 ? { x: event.clientX, y: event.clientY } : undefined);
    });
  }

  /** A moving name acts on the node pressed, ordinary pointer jitter stays a click, and drags orbit the scene. */
  function bindNodeActivation(button: HTMLButtonElement): void {
    bindSpatialLabel(button, {
      captureId: () => button.dataset.nodeId,
      onActivate: (id, point) => { if (id) activateNode(id, point); },
      onRightClick: id => {
        if (!id) return;
        const rect = button.getBoundingClientRect();
        showActions(id, { x: rect.left + rect.width / 2, y: rect.bottom });
      }
    });
  }

  /** Spheres and their keyboard-accessible names perform the same action, including historical files. */
  function activateNode(id: string, clickPoint?: { x: number; y: number }): void {
    let nextPinnedFile: LastPinnedFile | null = null;
    const stood = clickPoint && getSubjectAnchor(id), view = requireElement("graph-svg").getBoundingClientRect();
    if (id.startsWith("related:")) {
      if (hasBundledDoc(id.slice(8))) onShowBundledDoc(id.slice(8));
    } else {
      const action = currentAction(id);
      if (action?.kind === "file" && isWrapped(id) && !isRetainedFile(action.node.id)) popWrapper(id);
      if (action?.kind === "community") popCommunity(action.id);
      else if (action?.kind === "shell") popShell(action.directory);
      // A bubble of the structure layout opens its directory, as a shell pops (2026-11-07); a hub explores its own.
      else if (action?.kind === "directory" && cells.has(id)) options.onOpenDirectory(action.directory);
      else if (action?.kind === "directory") options.onToggleDirectory(action.directory);
      else if (action?.kind === "file") {
        const nodeId = action.node.id;
        if (isRetainedFile(nodeId) && currentPrimaryPinnedFile() !== nodeId) {
          // Clicking an earlier pinned sphere promotes it to the active hop (refocusing its direct wires and dimming
          // older hops) instead of unpinning it, matching World Map multi-pin hop semantics (2026-12-15).
          activeHopId = nodeId;
          updateAttention();
        } else {
          // A press holds the file, and a press on the active one lets it go: attention falls back to the newest pin left.
          const wasDiscovered = state.discovery?.kind === "file" && state.discovery.nodeId === nodeId;
          lastPinnedFile = null;
          activeHopId = isRetainedFile(nodeId) ? null : nodeId;
          const holdAgain = options.onToggleNode(nodeId);
          if (!wasDiscovered && clickPoint && nodeCache.has(nodeId)) {
            const pinsKey = JSON.stringify((state.pins ?? EMPTY_PIN_SET).entries.map(pin => [pin.nodeId, pin.symbol]));
            nextPinnedFile = { id: nodeId, x: clickPoint.x, y: clickPoint.y, at: performance.now(), pinsKey, ...(holdAgain ? { holdAgain } : {}) };
          }
        }
      }
    }
    lastPinnedFile = nextPinnedFile;
    if (stood && onScreenIds.has(id)) keepUnderHand(id, { x: (stood.x - view.left) / view.width, y: (stood.y - view.top) / view.height });
    syncInspectionAction();
    placedNames = "";
    refreshActionStrip();
  }

  function showActions(id: string, point: { x: number; y: number }): void {
    lastPinnedFile = null;
    const action = currentAction(id);
    if (!action || action.kind === "community" || action.kind === "document") return;
    const epoch = ++menuEpoch;
    menuTargetId = id;
    refreshActionStrip();
    const onClose = (): void => {
      if (epoch !== menuEpoch) return;
      menuTargetId = null;
      refreshActionStrip();
      deferHoverExit();
    };
    if (action.kind === "file") options.onShowNodeActions(action.node, undefined, point, onClose);
    else options.onShowDirectoryActions(action.directory, point, onClose);
  }

  /** Keyboard navigation previews its named target; mouse-created focus only keeps the controls reachable. */
  function keyboardActionTarget(): string | null {
    const focused = document.activeElement;
    if (!(focused instanceof HTMLElement) || !focused.matches(":focus-visible")) return null;
    if (actionStrip?.contains(focused)) return actionTargetId;
    return focused.matches(".force-graph-focus, .force-graph-label") ? focused.dataset.nodeId ?? null : null;
  }

  function focusActions(): void {
    refreshActionStrip();
    const target = keyboardActionTarget();
    if (target) {
      hoveredId = target;
      updateAttention();
    }
  }

  /**
   * Keep the accessible controls with the sphere while the simulation or camera moves: a thing's actions go with what
   * they act on, except under the pointer or an open menu, where they stand still on the screen so that a settling
   * sphere does not pull a control away from a person aiming at it. Keyboard focus is no place on the screen, and goes
   * with the control; a control holding it is not hidden from under it. Until 2026-11-20 keyboard focus held the actions
   * still on the screen too, so that the camera's flight left them behind over whatever it brought under them: Centre
   * on in the reader gives focus back to More, and the file it centred came to rest under its own actions, which hid
   * its name.
   */
  function collectActionObstacles(frame: { readonly left: number; readonly top: number }, excludePill: HTMLElement | null = null): LabelBox[] {
    const obstacles: LabelBox[] = [];
    if (actionBody && actionBody.id === actionTargetId) {
      const { x, y, radius } = actionBody;
      obstacles.push({ x: x - radius, y: y - radius, width: 2 * radius, height: 2 * radius });
    }
    for (const element of document.querySelectorAll<HTMLElement>(".force-graph-label, .force-graph-focus, .perspective-controls, .pin-tray, .pin-tray-toggle, #detail-panel.visible, .history-scrubber, .history-step-panel, .spatial-wire-tooltip")) {
      if (element === excludePill || element.hidden) continue;
      const box = element.getBoundingClientRect();
      if (box.width && box.height && getComputedStyle(element).visibility !== "hidden") {
        obstacles.push({ x: box.left - frame.left, y: box.top - frame.top, width: box.width, height: box.height });
      }
    }
    return obstacles;
  }

  function positionActionNote(
    preferred: ActionNoteSide,
    strip: LabelBox,
    viewport: { readonly width: number; readonly height: number },
    obstacles?: readonly LabelBox[]
  ): void {
    if (!actionNote || actionNote.hidden) return;
    const rect = actionNote.getBoundingClientRect();
    if (!(rect.width > 0 && rect.height > 0)) return;
    const resolvedObstacles = obstacles ?? collectActionObstacles(requireElement("graph-svg").getBoundingClientRect());
    const placed = chooseActionNotePlacement(strip, { width: rect.width, height: rect.height }, viewport, resolvedObstacles, preferred);
    if (placed.side === "below") delete actionNote.dataset.side;
    else actionNote.dataset.side = placed.side;
    if (placed.shiftX !== 0) actionNote.style.setProperty("--action-note-shift", `${Math.round(placed.shiftX)}px`);
    else actionNote.style.removeProperty("--action-note-shift");
    if (placed.shiftY !== 0) actionNote.style.setProperty("--action-note-shift-y", `${Math.round(placed.shiftY)}px`);
    else actionNote.style.removeProperty("--action-note-shift-y");
  }

  function positionActionStrip(): void {
    if (!actionStrip || !actionTargetId || !forceGraphInstance) return;
    if (draggingNode || draggingCamera) { actionStrip.hidden = true; return; }
    if (!actionStrip.hidden && (menuTargetId || pointerOverActions)) return;
    const focusHeld = !actionStrip.hidden && actionStrip.contains(document.activeElement);
    const node = nodeCache.get(actionTargetId);
    const instance = forceGraphInstance;
    const camera = instance.camera();
    camera.lookAt((instance.controls() as { target: Vector3 }).target);
    camera.updateMatrixWorld();
    if (!node || !Number.isFinite(node.x) || !Number.isFinite(node.y) || !Number.isFinite(node.z)) {
      if (selectedUnitFile?.id === actionTargetId && peekingShells.has(selectedUnitFile.seed)) {
        const unit = instance.peekingUnitFiles(peekingShells).find(u => u.id === actionTargetId);
        if (unit) {
          const point = new Vector3(unit.x, unit.y, unit.z);
          const depth = point.clone().project(camera).z;
          const screen = instance.graph2ScreenCoords(point.x, point.y, point.z);
          if (depth >= -1 && depth <= 1 && screen.x >= 0 && screen.y >= 0 && screen.x <= instance.width() && screen.y <= instance.height()) {
            actionStrip.hidden = false;
            const edge = point.clone().add(new Vector3(unit.radius, 0, 0).applyQuaternion(camera.quaternion));
            const radius = Math.abs(instance.graph2ScreenCoords(edge.x, edge.y, edge.z).x - screen.x);
            const width = actionStrip.offsetWidth;
            const height = actionStrip.offsetHeight;
            const x = Math.max(width / 2 + 8, Math.min(instance.width() - width / 2 - 8, screen.x));
            const clearance = Math.max(10, radius + 10);
            const above = screen.y - clearance - height;
            const below = screen.y + clearance;
            const top = Math.max(8, Math.min(instance.height() - height - 8, above >= 8 ? above : below));
            actionStrip.style.left = `${x}px`;
            actionStrip.style.top = `${top}px`;
            positionActionNote(above >= 8 ? "above" : "below", { x: x - width / 2, y: top, width, height }, { width: instance.width(), height: instance.height() });
            return;
          }
        }
      }
      if (!focusHeld) actionStrip.hidden = true;
      return;
    }
    // Anchor a shell's single Open button directly beside its placed label pill rather than floating hundreds of
    // pixels away over the huge translucent sphere cloud (2026-11-24).
    if (node.shellFiles !== undefined) {
      const pill = actionTargetId === focusedId ? focusLabel : nameLabels.get(actionTargetId);
      if (pill && !pill.hidden) {
        const frame = requireElement("graph-svg").getBoundingClientRect();
        const pillRect = pill.getBoundingClientRect();
        if (pillRect.width > 0 && pillRect.height > 0) {
          actionStrip.hidden = false;
          const width = actionStrip.offsetWidth;
          const height = actionStrip.offsetHeight;
          const pLeft = pillRect.left - frame.left, pRight = pillRect.right - frame.left;
          const pTop = pillRect.top - frame.top, pBottom = pillRect.bottom - frame.top;
          const pMidX = (pLeft + pRight) / 2, pMidY = (pTop + pBottom) / 2;
          const gap = 6;
          const obstacles = collectActionObstacles(frame, pill);
          const clampSpot = (left: number, top: number): { left: number; top: number } => ({
            left: Math.max(8, Math.min(instance.width() - width - 8, left)),
            top: Math.max(8, Math.min(instance.height() - height - 8, top))
          });
          const overlapArea = (spot: { left: number; top: number }, box: LabelBox): number =>
            rectOverlapArea({ x: spot.left, y: spot.top, width, height }, box);
          const pillBox: LabelBox = { x: pLeft, y: pTop, width: pillRect.width, height: pillRect.height };
          const candidates = [
            clampSpot(pRight + gap, pMidY - height / 2),
            clampSpot(pLeft - width - gap, pMidY - height / 2),
            clampSpot(pMidX - width / 2, pTop - height - gap),
            clampSpot(pMidX - width / 2, pBottom + gap)
          ];
          let best = { spot: candidates[0], own: Number.POSITIVE_INFINITY, others: Number.POSITIVE_INFINITY };
          for (const spot of candidates) {
            const own = overlapArea(spot, pillBox);
            const others = obstacles.reduce((sum, box) => sum + overlapArea(spot, box), 0);
            if (own < best.own || (own === best.own && others < best.others)) best = { spot, own, others };
          }
          actionStrip.style.left = `${best.spot.left + width / 2}px`;
          actionStrip.style.top = `${best.spot.top}px`;
          const noteSide: ActionNoteSide = best.spot.left >= pRight - 1 ? "right"
            : best.spot.left + width <= pLeft + 1 ? "left"
            : best.spot.top + height <= pTop + 1 ? "above"
            : "below";
          positionActionNote(noteSide, { x: best.spot.left, y: best.spot.top, width, height }, { width: instance.width(), height: instance.height() }, [...obstacles, pillBox]);
          return;
        }
      }
    }
    const point = new Vector3(node.x, node.y, node.z);
    const depth = point.clone().project(camera).z;
    const screen = instance.graph2ScreenCoords(point.x, point.y, point.z);
    if (depth < -1 || depth > 1 || screen.x < 0 || screen.y < 0 || screen.x > instance.width() || screen.y > instance.height()) {
      if (!focusHeld) actionStrip.hidden = true;
      return;
    }
    actionStrip.hidden = false;
    const baseRadius = spatialNodeRadius(node, state.tuning.forceGraph);
    const wrappedRadius = isWrapped(node.id)
      ? (hullOf(node.id)?.radius ?? shapeOf(node.id)?.radius ?? wrapperRoom.get(node.id) ?? 0) * fitOf(node.id)
      : (scanRootFlowActive ? wrapperRoom.get(node.id) ?? 0 : 0);
    const worldRadius = (node.shellFiles !== undefined || wrappedRadius > baseRadius ? Math.max(baseRadius, wrappedRadius)
      : baseRadius * spatialSizeScale(instance.controls().target, camera, instance.height(), state.tuning.forceGraph.nodeZoomResistance))
      * (hasRing(node.id) ? SPATIAL_RING_OUTER_RADIUS : 1);
    const edge = point.clone().add(new Vector3(worldRadius, 0, 0).applyQuaternion(camera.quaternion));
    const rim = instance.graph2ScreenCoords(edge.x, edge.y, edge.z);
    const radius = Math.abs(rim.x - screen.x);
    const width = actionStrip.offsetWidth;
    const height = actionStrip.offsetHeight;
    const x = Math.max(width / 2 + 8, Math.min(instance.width() - width / 2 - 8, screen.x));
    // Clear the full sphere cap (plus 10 px of air) so the strip never bites into the top rim of the hovered sphere.
    const clearance = Math.max(10, radius + 10);
    const above = screen.y - clearance - height;
    const below = screen.y + clearance;
    const top = Math.max(8, Math.min(instance.height() - height - 8, above >= 8 ? above : below));
    actionStrip.style.left = `${x}px`;
    actionStrip.style.top = `${top}px`;
    positionActionNote(above >= 8 ? "above" : "below", { x: x - width / 2, y: top, width, height }, { width: instance.width(), height: instance.height() });
  }

  /** An inspection persists as a named target; a hover is only a temporary offer of actions. */
  function refreshActionStrip(): void {
    if (signal.aborted) return;
    if (!actionStrip || !primaryAction || !centreAction || !moreAction) return;
    if (shellPicker) { actionTargetId = null; actionStrip.hidden = true; return; }
    if (draggingNode || draggingCamera) { actionStrip.hidden = true; return; }
    const held = pointerOverActions || actionStrip.contains(document.activeElement);
    const id = menuTargetId ?? (held ? actionTargetId : keyboardActionTarget() ?? restedId ?? inspectedActionId ?? selectedUnitFile?.id ?? (document.activeElement === focusLabel ? focusedId : null));
    // While a selected file lives inside a peeking shell with its dedicated docked Pin button mounted, never pop a
    // second floating file action strip above it (even if a deliberate dwell temporarily borrows Pin for a neighbour).
    if (id && !menuTargetId && selectedUnitFile?.id === id && peekingShells.has(selectedUnitFile.seed) && peekPinButton) {
      actionStrip.hidden = true;
      actionTargetId = null;
      return;
    }
    const action = id ? currentAction(id) : null;
    if (!id || !action) {
      actionStrip.hidden = true;
      actionTargetId = null;
      return;
    }
    actionTargetId = id;
    actionStrip.hidden = false;
    primaryAction.dataset.kind = action.kind === "shell" || action.kind === "community" ? "directory" : action.kind;
    // A closed folder, emergent group, or bundled related document offers its primary button alone.
    centreAction.hidden = moreAction.hidden = action.kind === "shell" || action.kind === "community" || action.kind === "document";
    if (action.kind === "document") {
      const name = action.path.split("/").pop() ?? action.path;
      actionStrip.setAttribute("aria-label", `Actions for document ${name}`);
      primaryAction.setAttribute("aria-label", `Read document ${name}`);
      primaryAction.setAttribute("aria-pressed", "false");
      primaryAction.title = "Open this document in the reader";
    } else if (action.kind === "community") {
      const groupName = communityLandmarkNames.get(action.id) ?? action.name;
      actionStrip.setAttribute("aria-label", `Actions for group ${groupName}`);
      primaryAction.setAttribute("aria-label", `Open group ${groupName}`);
      primaryAction.setAttribute("aria-pressed", "false");
      primaryAction.title = peekingShells.has(id)
        ? "Unpack for room — spread this group into its sub-groups and wired files"
        : "Open this group into its sub-groups and wired files";
    } else if (action.kind === "shell") {
      const name = action.directory || rootName;
      actionStrip.setAttribute("aria-label", `Actions for folder ${name}`);
      primaryAction.setAttribute("aria-label", `Open folder ${name}`);
      primaryAction.setAttribute("aria-pressed", "false");
      primaryAction.title = peekingShells.has(id)
        ? "Unpack for room — spread this folder's files and nested folders out into the room"
        : "Open this folder into its files and nested folders";
    } else if (action.kind === "directory") {
      // Open and Close as the 2D label offers them, by the directory's state.
      const opened = state.openDirectories?.has(action.directory) ?? false;
      actionStrip.setAttribute("aria-label", `Actions for ${action.directory || rootName}`);
      primaryAction.setAttribute("aria-label", `${opened ? "Close" : "Open"} ${action.directory || rootName}`);
      primaryAction.setAttribute("aria-pressed", String(opened));
      primaryAction.title = opened ? "Close this directory; what other pins need stays" : "Open this directory on the map";
      centreAction.setAttribute("aria-label", `Centre on ${action.directory || rootName}`);
      centreAction.title = "Centre the map on this directory";
      moreAction.setAttribute("aria-label", `More actions for ${action.directory || rootName}`);
    } else {
      const pinned = isRetainedFile(action.node.id);
      actionStrip.setAttribute("aria-label", `Actions for ${action.node.name}`);
      primaryAction.setAttribute("aria-label", `${pinned ? "Unpin" : "Pin"} ${action.node.name}`);
      primaryAction.setAttribute("aria-pressed", String(pinned));
      primaryAction.title = pinned ? "Unpin this file" : "Pin this file and its connections";
      centreAction.setAttribute("aria-label", `Centre on ${action.node.name}`);
      centreAction.title = "Make this file the subject";
      moreAction.setAttribute("aria-label", `More actions for ${action.node.name}`);
    }
    moreAction.title = moreAction.getAttribute("aria-label")!;
    actionStrip.dataset.nodeId = id;
    if (actionNote) {
      const noteText = action.kind === "community"
        ? (communityTooltips.get(action.id) ?? null)
        : (communityTooltips.get(id) ?? null);
      if (noteText) {
        if (actionNote.textContent !== noteText) actionNote.textContent = noteText;
        actionNote.hidden = false;
        actionStrip.setAttribute("aria-describedby", actionNote.id);
      } else {
        actionNote.hidden = true;
        actionStrip.removeAttribute("aria-describedby");
      }
    }
    placedNames = "";
    if (action.kind === "shell" || action.kind === "community") {
      positionNames();
      positionActionStrip();
    } else {
      positionActionStrip();
      positionNames();
    }
  }

  /** A short exit grace lets a pointer cross from a sphere to its controls without losing them. */
  function deferHoverExit(): void {
    if (signal.aborted) return;
    window.clearTimeout(hideActionsTimer);
    hideActionsTimer = window.setTimeout(() => {
      if (shellPicker || restedId || pointerOverActions || overFocusLabel) return;
      hoveredId = menuTargetId ?? keyboardActionTarget();
      updateAttention();
      refreshActionStrip();
    }, 180);
  }

  /** The requested file's immediate neighbourhood, or the explicit recovery scope. */
  function framingIds(): Set<string> {
    const data = forceGraphInstance?.graphData();
    if (!data) return new Set();
    if (fittingScope || (showingConnected && !explicitNodeFocus && !explicitDirectoryFocus)) return new Set(data.nodes.map(node => node.id));
    if (pathScope.length) return new Set(pathScope);
    if (focusedDirectory !== null) return new Set(data.nodes.filter(node =>
      under(node.directoryPath ?? node.codeRelativePath, directoryAt(focusedDirectory!))).map(node => node.id));
    if (focusedId) {
      const ids = new Set([focusedId]);
      // Shared links or initial multi-pin views carry explicit pins beyond the focused subject: include them in the
      // framed scope so Door Pull or polarity spread never strands an asked-about pinned sphere off-screen (2026-12-07).
      if (!explicitNodeFocus) {
        for (const pin of (state.pins ?? EMPTY_PIN_SET).entries) {
          const pinId = fileAt(pin.nodeId);
          if (pinId) ids.add(pinId);
        }
      }
      for (const link of data.links) {
        const a = resolveLinkEndpoint(link.source), b = resolveLinkEndpoint(link.target);
        if (a === focusedId || b === focusedId) { ids.add(a); ids.add(b); }
      }
      if (state.spatialLayout === "structure" && nodeCache.get(focusedId)?.directoryPath === undefined) {
        // In Structure, a file's containment neighbourhood stands on its parent directory hub: include the parent's
        // direct children so framing holds the file's siblings and child folders together (2026-11-24).
        for (const link of data.links) {
          if (link.kind !== "containment") continue;
          const parent = resolveLinkEndpoint(link.source), child = resolveLinkEndpoint(link.target);
          if (ids.has(parent)) ids.add(child);
        }
      } else if (state.spatialLayout === "flow") {
        // Include next-step directory shells attached to the focused file's 1-hop neighbourhood so frontier shells
        // (e.g. Hub · 2, SqlServer · 2) frame wholly inside the canvas margins (2026-11-24).
        const direct = new Set(ids);
        for (const link of data.links) {
          const a = resolveLinkEndpoint(link.source), b = resolveLinkEndpoint(link.target);
          if (direct.has(a) && nodeCache.get(b)?.shellFiles !== undefined) ids.add(b);
          else if (direct.has(b) && nodeCache.get(a)?.shellFiles !== undefined) ids.add(a);
        }
      }
      return ids;
    }
    return new Set(data.nodes.map(node => node.id));
  }

  function fit(): void {
    lastPinnedFile = null;
    historyCameraIntent = "scope";
    fittingScope = true;
    userNavigatedCamera = false;
    explicitNodeFocus = false;
    wheelTracksFocus = false;
    following = true;
    landingBearingDir = null;
    trackingLocked = true;
    trackingAnchor = null;
    focusMotion = null;
    subjectAnchor = null;
    zoomMotion = null;
  }

  function orbitBy(deltaAzimuth: number, deltaPolar: number): void {
    const instance = forceGraphInstance;
    if (!active || !instance || (!deltaAzimuth && !deltaPolar)) return;
    interrupt(false);
    const controls = instance.controls() as { target: Vector3 };
    const tgt: CameraPoint = { x: controls.target.x, y: controls.target.y, z: controls.target.z };
    const nextCam = orbitCameraBy(instance.cameraPosition(), tgt, deltaAzimuth, deltaPolar);
    instance.cameraPosition(nextCam, tgt);
    pictureChanged();
  }

  function panBy(dxPx: number, dyPx: number): void {
    const instance = forceGraphInstance;
    if (!active || !instance || (!dxPx && !dyPx)) return;
    interrupt(true);
    const camera = instance.camera();
    const controls = instance.controls() as { target: Vector3 };
    const tgt: CameraPoint = { x: controls.target.x, y: controls.target.y, z: controls.target.z };
    if (!(camera instanceof PerspectiveCamera)) return;
    const moved = panCameraBy(camera, tgt, dxPx, dyPx, instance.height());
    instance.cameraPosition(moved.camera, moved.target);
    pictureChanged();
  }

  function dollyBy(delta: number): void {
    const instance = forceGraphInstance;
    if (!active || !instance || !delta) return;
    interrupt(false);
    const camera = instance.camera();
    const controls = instance.controls() as { target: Vector3 };
    const node = wheelTracksFocus && focusedId ? nodeCache.get(focusedId) : null;
    const pivot: CameraPoint = { x: controls.target.x, y: controls.target.y, z: controls.target.z };
    const point = node && Number.isFinite(node.x) ? { x: node.x!, y: node.y!, z: node.z! } : pivot;
    const next = wheelZoomCamera(instance.cameraPosition(), pivot, point, delta);
    instance.cameraPosition(next.camera, next.target);
    void camera;
    pictureChanged();
  }

  /**
   * Settled left CSS x (relative to `frame`) of the docked desktop Evidence Reader even while closed or sliding in.
   * Returns `null` when absent, rendered as a centered modal dialog, or taking the full width on compact viewports.
   */
  function settledReaderLeftEdge(frame: DOMRect): number | null {
    const reader = document.querySelector<HTMLElement>("#detail-panel:not(.reading-dialog)");
    if (!reader) return null;
    if (window.matchMedia("(max-width: 760px), (max-height: 480px)").matches) return null;
    const width = Math.max(reader.offsetWidth, reader.getBoundingClientRect().width);
    if (!(width > 0) || frame.width - width < 240) return null;
    const parentRight = reader.offsetParent instanceof HTMLElement
      ? reader.offsetParent.getBoundingClientRect().right
      : frame.right;
    let settled = Math.floor(parentRight - width - frame.left);
    if (reader.classList.contains("visible")) {
      settled = Math.min(settled, Math.floor(reader.getBoundingClientRect().left - frame.left));
    }
    return Math.max(0, Math.min(frame.width, settled));
  }

  /**
   * The rectangular space left by evidence and timeline controls; a full-screen reader leaves framing unchanged. The
   * history's step panel, in the top left corner, takes the room beside it, or, where too little would be left there,
   * the room above its lower edge (`cornerPanelInsets`, 2026-11-11, when the panel became a few lines high).
   */
  function cameraInsets(): { left: number; right: number; top: number; bottom: number } {
    const frame = requireElement("graph-svg").getBoundingClientRect();
    const inset = { left: 0, right: 0, top: 0, bottom: 0 };
    const reader = document.querySelector<HTMLElement>("#detail-panel.visible");
    if (reader) {
      const settledLeft = settledReaderLeftEdge(frame);
      inset.right = settledLeft !== null
        ? Math.max(0, Math.min(frame.width, frame.width - settledLeft))
        : Math.max(0, Math.min(frame.width, reader.offsetWidth));
    }
    if (frame.width - inset.right < 240) inset.right = 0;
    for (const controls of document.querySelectorAll<HTMLElement>(".perspective-controls:not([hidden]), .history-scrubber:not([hidden])")) {
      const box = controls.getBoundingClientRect();
      if (box.width && box.top > frame.top && box.bottom <= frame.bottom + 1) inset.bottom = Math.max(inset.bottom, frame.bottom - box.top);
    }
    const history = document.querySelector<HTMLElement>(".history-step-panel:not([hidden])");
    if (history) {
      const box = history.getBoundingClientRect();
      Object.assign(inset, cornerPanelInsets({ width: frame.width - inset.right, height: frame.height - inset.bottom }, { right: box.right - frame.left, bottom: box.bottom - frame.top }));
    }
    return inset;
  }

  /** The room the camera frames the picture in, within the view: what the evidence and the history's controls leave uncovered. */
  function cameraRoom(): { left: number; top: number; width: number; height: number } {
    const frame = requireElement("graph-svg").getBoundingClientRect(), inset = cameraInsets();
    return { left: inset.left, top: inset.top, width: frame.width - inset.left - inset.right, height: frame.height - inset.top - inset.bottom };
  }

  function keepInspectionVisible(): void {
    const instance = forceGraphInstance;
    if (!instance || !state.inspection || !active || draggingCamera) return;
    const id = state.inspection.kind === "file" ? fileAt(state.inspection.nodeId)
      : state.inspection.kind === "directory" ? directoryNodeId(directoryAt(state.inspection.directory)) : undefined;
    const node = id ? nodeCache.get(id) : undefined;
    if (!node || !Number.isFinite(node.x)) return;
    const frame = requireElement("graph-svg").getBoundingClientRect();
    const insets = cameraInsets();
    const relevant = new Set(retainedScope);
    relevant.add(id!);
    for (const link of instance.graphData().links) {
      const from = resolveLinkEndpoint(link.source), to = resolveLinkEndpoint(link.target);
      if (from === id || to === id) { relevant.add(from); relevant.add(to); }
    }
    const camera = instance.camera();
    const controls = instance.controls() as { target: Vector3 };
    const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const sphereScale = spatialSizeScale(controls.target, camera, frame.height, state.tuning.forceGraph.nodeZoomResistance);
    const boxes: Array<{ left: number; right: number; top: number; bottom: number }> = [];
    for (const member of instance.graphData().nodes) {
      if (!relevant.has(member.id) || !Number.isFinite(member.x)) continue;
      const at = instance.graph2ScreenCoords(member.x!, member.y!, member.z!);
      const baseWorldRadius = spatialNodeRadius(member, state.tuning.forceGraph);
      const wrappedWorldRadius = isWrapped(member.id)
        ? (hullOf(member.id)?.radius ?? shapeOf(member.id)?.radius ?? wrapperRoom.get(member.id) ?? 0) * fitOf(member.id)
        : 0;
      const effectiveWorldRadius = Math.max(baseWorldRadius, wrappedWorldRadius);
      const isWrappedBody = member.shellFiles !== undefined || wrappedWorldRadius > baseWorldRadius;
      const edge = instance.graph2ScreenCoords(
        member.x! + right.x * effectiveWorldRadius,
        member.y! + right.y * effectiveWorldRadius,
        member.z! + right.z * effectiveWorldRadius
      );
      const radiusPx = Math.abs(edge.x - at.x) * (isWrappedBody ? 1 : sphereScale) * (hasRing(member.id) ? SPATIAL_RING_OUTER_RADIUS : 1);
      boxes.push({ left: at.x - radiusPx, right: at.x + radiusPx, top: at.y - radiusPx, bottom: at.y + radiusPx });
      const label = member.id === focusedId ? focusLabel : nameLabels.get(member.id);
      if (label && label.isConnected && !label.hidden) {
        const lb = label.getBoundingClientRect();
        if (lb.width > 0 && lb.height > 0) {
          boxes.push({ left: lb.left - frame.left, right: lb.right - frame.left, top: lb.top - frame.top, bottom: lb.bottom - frame.top });
        }
      }
    }
    const move = computeInspectionShiftPx(
      boxes,
      { left: insets.left, right: frame.width - insets.right, top: insets.top, bottom: frame.height - insets.bottom },
      24
    );
    if (move.kind === "shift" && camera instanceof PerspectiveCamera) {
      const tgt: CameraPoint = { x: controls.target.x, y: controls.target.y, z: controls.target.z };
      const moved = panCameraBy(camera, tgt, move.dx, move.dy, instance.height());
      instance.cameraPosition(moved.camera, moved.target);
      pictureChanged();
    } else if (move.kind === "fit") {
      fit();
    }
  }

  function render(): void {
    if (signal.aborted) return;
    shellPicker?.close();
    const container = requireElement<HTMLDivElement>("graph-svg");
    placedNames = "";
    pointerPickNeeded = true;
    // A moment of the history re-keys the caches through its renames before anything is read from them, so that a
    // renamed file or hub keeps its sphere, its lines and its place under the new id; the hovered and focused ids follow.
    if (hasRenames(pendingRenames)) {
      const moved = rekeyedCaches(nodeCache, linkCache, pendingRenames, linkKey);
      nodeCache.clear();
      for (const [id, node] of moved.nodes) nodeCache.set(id, node);
      linkCache.clear();
      for (const [key, link] of moved.links) linkCache.set(key, link);
      if (hoveredId) hoveredId = renamedId(hoveredId, pendingRenames);
      if (pointerHoverId) pointerHoverId = renamedId(pointerHoverId, pendingRenames);
      if (restedId) restedId = renamedId(restedId, pendingRenames);
      if (actionTargetId) actionTargetId = renamedId(actionTargetId, pendingRenames);
      if (menuTargetId) menuTargetId = renamedId(menuTargetId, pendingRenames);
      if (inspectedActionId) inspectedActionId = renamedId(inspectedActionId, pendingRenames);
      if (focusedId) focusedId = renamedId(focusedId, pendingRenames);
      if (selectedUnitFile) setSelectedUnitFile(null);
    }
    pendingRenames = NO_RENAMES;
    const energy = pendingEnergy;
    pendingEnergy = undefined;
    // The data: the moment's snapshot, or today's docs; today's pins, subject and open directories are read where they
    // stand at the moment, and a pin that does not stand there retains nothing. The path is already the moment's.
    const source = moment?.graph ?? arriving ?? graphData;
    // The marbles' counts are the scan's: a moment of the history has its own, and the files within the skins take them.
    const counts = marbleCounts(source);
    if (counts !== scanCounts) { scanCounts = counts; fileLooks = new Map(); shownUnits = new WeakMap(); allocatedShown = new WeakMap(); }
    const todayPins = state.pins ?? EMPTY_PIN_SET;
    const pins: PinSet = moment
      ? { entries: todayPins.entries.flatMap(pin => { const at = fileAt(pin.nodeId); return at ? [{ ...pin, nodeId: at }] : []; }) }
      : todayPins;
    const subject = state.selectedNode;
    const subjectAt = subject ? fileAt(subject.id) ?? null : null;
    const selectedAt = state.selectedNode ? fileAt(state.selectedNode.id) ?? null : null;
    const path = options.getPath?.();
    const directories = [...(state.openDirectories ?? [])].map(directoryAt).sort();
    /** The walls one stands in, and the folders of the systems they belong to: none where the room is the whole scan. */
    const resolveRoom = (): { shape: ChamberShape; folders: string[] } => {
      const whole = { shape: "cube", folders: [] } as const satisfies { shape: ChamberShape; folders: string[] };
      if (!options.worldRoomOfDirectory) return { ...whole };
      // The empty directory is the scan root. A board can give the whole scan a room of its own.
      const candidates = [...directories];
      if (!candidates.length) {
        if (subjectAt) candidates.push(parentDirectory(subjectAt));
        for (const pin of pins.entries) candidates.push(parentDirectory(pin.nodeId));
        if (!candidates.length) candidates.push("");
      }
      const rooms = candidates.map(options.worldRoomOfDirectory), folders = new Set<string>();
      for (const room of rooms) {
        if (!room) return { ...whole };
        folders.add(room.folder);
      }
      const shape = rooms.every(room => room!.shape === rooms[0]!.shape) ? rooms[0]!.shape : "cube";
      // Following a path from one system into another, one stands in both.
      for (const file of path ?? []) {
        const room = options.worldRoomOfDirectory(parentDirectory(file));
        if (room) folders.add(room.folder);
      }
      return { shape, folders: folders.has("") ? [] : [...folders].sort() };
    };
    const { shape: activeChamberShape, folders: nextRoomFolders } = resolveRoom();
    const hasBoard = Boolean(options.hasWorldMap ? options.hasWorldMap() : false);
    const nextDoorwayScopeKey = hasBoard ? JSON.stringify([directories, nextRoomFolders]) : "";
    if (polaritySource !== source) {
      wrappedSettings = "";
      polaritySource = source;
      baseFilePolarities = computeFilePolarities(source.nodes, source.links);
      doorwayShape = activeChamberShape;
      doorwayScopeKey = nextDoorwayScopeKey;
      doorwayOpeningsById = computeRoomDoorwayOpenings(source.nodes, activeChamberShape, directories, hasBoard);
      roomWindowsById = windowsOfRoom(doorwayOpeningsById, source.nodes, nextRoomFolders);
      shownUnits = new WeakMap();
      allocatedShown = new WeakMap();
    } else if (doorwayShape !== activeChamberShape || doorwayScopeKey !== nextDoorwayScopeKey) {
      doorwayShape = activeChamberShape;
      doorwayScopeKey = nextDoorwayScopeKey;
      doorwayOpeningsById = computeRoomDoorwayOpenings(source.nodes, activeChamberShape, directories, hasBoard);
      roomWindowsById = windowsOfRoom(doorwayOpeningsById, source.nodes, nextRoomFolders);
      shownUnits = new WeakMap();
      allocatedShown = new WeakMap();
      forceGraphInstance?.invalidateAppearance();
    }
    const discovery = state.discovery === undefined ? state.inspection : state.discovery;
    const rawDiscoveredFile = discovery?.kind === "file" ? fileAt(discovery.nodeId) : undefined;
    const pinnedIdSet = new Set(pins.entries.map(pin => pin.nodeId));
    if (selectedUnitFile && (pinnedIdSet.has(selectedUnitFile.id) || subjectAt === selectedUnitFile.id)) {
      setSelectedUnitFile(null);
    }
    const peekInspected = isPeekInspectionKeptInPlace({
      selectedUnit: selectedUnitFile,
      discoveredFileId: rawDiscoveredFile,
      pinnedIds: pinnedIdSet,
      subjectId: subjectAt
    });
    const discoveredFile = peekInspected ? undefined : rawDiscoveredFile;
    const directoryScope = directories.length && !state.selectedNode && !path?.length ? JSON.stringify(directories) : "";
    container.dataset.directoryScope = directoryScope;
    container.dataset.historyStep = moment ? String(moment.step) : "";
    // The files a scan has finished so far, while the scan trial plays: what a test and a person's tools can read.
    if (arriving && !moment) container.dataset.scanArrived = String(arriving.nodes.length); else delete container.dataset.scanArrived;

    const includeNode = (node: ExplorerNodePayload): boolean => {
      if (path?.includes(node.id) || subjectAt === node.id || discoveredFile === node.id || pins.entries.some(pin => pin.nodeId === node.id)) {
        return true;
      }
      return fileAllowedByFilters(node.archetype, state.filters);
    };

    const filteredNodes = source.nodes.filter(includeNode);
    // A moment's Docs are the links its files' authored words made then, which the history carries since 2026-10-20;
    // today's are the bundle's linked and citing documents, controlled by Display's unified Show Docs switch.
    const shownDocLinks = state.filters.showDocs !== false
      ? (moment ? moment.relatedDocLinks : relatedDocLinks ?? [])
      : [];
    const data = spatialGraphOf(source, includeNode, shownDocLinks, state.spatialLayout, rootName);
    // A room holds what is in its system, or in those of the files that are held. The others stand outside its windows, as
    // buildings on the board, and are not drawn a second time.
    const systems = state.spatialLayout === "structure" && nextRoomFolders.length && !path?.length
      ? [...directories, ...[...pins.entries.map(pin => pin.nodeId), ...subjectAt ? [subjectAt] : []].map(parentDirectory)].map(directory => options.worldRoomOfDirectory!(directory)?.folder) : [];
    if (systems.length && systems.every(folder => folder)) {
      data.nodes = data.nodes.filter(({ directoryPath, codeRelativePath }) => systems.some(folder => under(directoryPath ?? codeRelativePath, folder!)));
      const kept = new Set(data.nodes.map(({ id }) => id));
      data.links = data.links.filter(({ source, target }) => kept.has(source) && kept.has(target));
    }
    dataById = new Map(data.nodes.map(node => [node.id, node]));
    fullGraphLinks = data.links;
    activePeekWireKey = "";
    // What is shown (discovery, the owner's direction of 2026-10-31): what was asked about, directly (the pins, the
    // subject, the inspected file or hub, a path) or as a set (an open directory's files), and the tuning's hops of
    // connections around it, the last hop the frontier; nothing beyond. With nothing asked about, the layout's start.
    const pulls = (link: { kind?: string }): boolean => linkPulls(link, state.spatialLayout);
    const asked = new Set<string>();
    for (const pin of pins.entries) asked.add(pin.nodeId);
    if (subjectAt) asked.add(subjectAt);
    const inspected = discoveredFile
      ?? (discovery?.kind === "directory" && state.spatialLayout === "structure" ? directoryHubOf(data.nodes, directoryAt(discovery.directory)) : undefined);
    if (inspected) asked.add(inspected);
    // An open directory's files are asked about as a set; in the structure layout its hub and every hub under it too,
    // so that the directory stands whole with its tree, the root opened with every hub.
    const members = new Set<string>();
    // The hops drawn: 1 hop in Structure or with Group Wrappers Off, 0 hops in Flow with wrappers on.
    const hops = defaultHops(state.spatialLayout, state.tuning.forceGraph.groupWrappers);
    if (discovery?.kind === "directory" && state.spatialLayout === "flow") {
      const explored = directoryAt(discovery.directory);
      // At zero hops a directory is one thing (a trial, 2026-11-27): explored, as opened, it asks about every file under it.
      if (hops === 0) {
        for (const node of data.nodes) if (node.directoryPath === undefined && under(node.codeRelativePath, explored)) members.add(node.id);
      } else {
        const tree = spatialGraphOf(source, includeNode, shownDocLinks, "structure", rootName);
        for (const id of discoveredDirectoryMembers(tree.nodes, tree.links, explored, hops)) members.add(id);
      }
    }
    // The bag of cells (2026-11-07): in the structure layout with Group Wrappers on, an opened directory is asked about as
    // its hub alone, so that it stands with its hops around it, its files and its subdirectories' bubbles, as the 2D opens
    // a directory one level deep, and the start stands with it; what lies deeper stands in the bubbles (`cells`).
    const cellsMode = wrapping() && state.spatialLayout === "structure";
    // Whole is the scan root opened: unlike an ordinary bubble, it asks for every filtered file and hub.
    const wholeRoot = directories.includes("");
    if (cellsMode && !wholeRoot) for (const directory of directories) {
      const hub = directoryHubOf(data.nodes, directory);
      if (hub) members.add(hub);
    }
    else for (const node of data.nodes) {
      if (node.directoryPath === undefined ? directories.some(directory => under(node.codeRelativePath, directory))
        : directories.some(directory => node.directoryPath === directory || under(node.directoryPath!, directory))) members.add(node.id);
    }
    if (path?.length) { asked.clear(); members.clear(); for (const id of path) asked.add(id); }
    const inPicture = new Set(data.nodes.map(node => node.id));
    for (const id of asked) if (!inPicture.has(id)) asked.delete(id);
    const hasQuestion = todayPins.entries.length > 0 || !!subject || (directories.length > 0 && (!cellsMode || wholeRoot)) || (!!discovery && !peekInspected) || !!path?.length;
    const absentRequest = hasQuestion && asked.size === 0 && members.size === 0;
    askedAbout = hasQuestion ? new Set(asked) : new Set();
    const own = cellsMode ? nextRoomFolders.flatMap(folder => directoryHubOf(data.nodes, folder) ?? []) : [];
    if (!hasQuestion) for (const id of own.length ? own : startOf(data.nodes, data.links, state.spatialLayout, pulls)) asked.add(id);
    // The hops shown: around a question the layout's default hops; around a start what the start shows, the
    // archipelago's seeds alone in Flow and the root's children in Structure (2026-11-02).
    const hopsShown = hasQuestion ? hops : startHops(state.spatialLayout);
    // Capture outgoing layout camera and settled node poses BEFORE async body packing may return early, so
    // `updateFocus()` cannot chase or overwrite the outgoing pose while the incoming layout's bodies pack.
    const nextPoseScopeKey = JSON.stringify([
      pins.entries.map(pin => [pin.nodeId, pin.symbol]),
      subjectAt,
      directories,
      discovery ?? null,
      path ?? null,
      state.tuning.forceGraph.groupWrappers,
      moment?.step ?? null
    ]);
    const poseTransition = layoutPoseMemory.beginRender({
      hasInstance: Boolean(forceGraphInstance),
      nextScopeKey: nextPoseScopeKey,
      shownLayout: shownLayout === "structure" || shownLayout === "flow" ? shownLayout : null,
      nextLayout: state.spatialLayout,
      readCamera: () => {
        if (!forceGraphInstance) return null;
        const pos = forceGraphInstance.cameraPosition();
        const tgt = (forceGraphInstance.controls() as { target: Vector3 }).target;
        return { position: { x: pos.x, y: pos.y, z: pos.z }, target: { x: tgt.x, y: tgt.y, z: tgt.z } };
      },
      readPeek: () => ({
        arrivalDistance: peekArrivalDistance,
        zoomEngaged: peekZoomEngaged,
        shells: [...peekingShells].sort()
      }),
      readLabelSides: () => labelSides,
      captureNodes: () => {
        if (poseSettled || (!lastWasFilterToggle && !filterPoseCache.get(lastScopeKey, lastFilterKey))) {
          captureFilterPose();
        }
      }
    });
    if (poseTransition === "scope-changed" || poseTransition === "departed" || poseTransition === "reversed") {
      pendingRestoredLabelSides = null;
    }
    if (poseTransition === "departed") {
      following = false;
      focusMotion = null;
    }
    const connected = Boolean(state.connectedGroup && !path?.length && canExpandConnected(state));
    // Horizon: with wrappers on in the Flow layout while something is asked about, unreached groups' seeds are not
    // drawn and shells hold only files one step past what stands (`nextStepFiles`).
    const horizon = hasQuestion && wrapping() && state.spatialLayout === "flow";
    const scopeSeeds = state.spatialLayout === "structure" && hasQuestion
      ? new Set([...structureSeeds(data.nodes, data.links, asked), ...members])
      : new Set([...asked, ...members]);
    const reached = spatialScope(data.nodes, data.links, scopeSeeds, connected ? "connected" : hopsShown, pulls, { question: hasQuestion });
    // Zero hops in the connections layout with the wrappers on (a trial, 2026-11-27): each directory asked about whole,
    // opened or explored, is drawn as one bubble of its files, its subdirectories bubbles inside it and no wire among its
    // own cells, wired once to each thing one step away; a file asked about directly stands for itself.
    const pinnedRoots = hasQuestion && (connected || hopsShown === 0 && shelling()) && !path?.length
      ? pinnedDirectories([...directories, ...(discovery?.kind === "directory" ? [directoryAt(discovery.directory)] : [])]) : [];
    pinnedNow = pinnedRoots;
    if (pendingPopped !== null) {
      const restored = new Set([...pendingPopped].map(directoryAt));
      popped = new Set([...restored].filter(dir => !inPinned(dir)));
      pinnedPopped = new Set([...restored].filter(inPinned));
      pendingPopped = null;
    }
    const scope = horizon && !connected ? withoutUnreachedSeeds(reached, hopsShown) : reached;
    // Unwrap the files in place. Keep the person's earlier pops so the same bubbles return on closing.
    if (connected && !showingConnected) for (const id of shells.keys()) {
      const key = wrapped.get(id), node = nodeCache.get(id);
      if (!key || !node || !onScreenIds.has(id) || !Number.isFinite(node.x)) continue;
      const place = { x: node.x!, y: node.y!, z: node.z! };
      releaseAt(key, place);
      burst(id, key, place);
    }
    // While a scan fills the picture, a group's seed is whichever of its files is the most connected so far, so a group
    // changes its seed as it grows and two groups become one under a third file. The new seed is born where the group
    // stood, at the seed that held the most room among its files, and not outside the mass as a stranger is.
    if (arriving) for (const [seed, files] of scope.groupFiles) {
      if (onScreenIds.has(seed) || bornAt.has(seed)) continue;
      let stood: ForceGraphNode | undefined, room = -1;
      for (const file of files) {
        const node = onScreenIds.has(file) ? nodeCache.get(file) : undefined;
        if (!node || !Number.isFinite(node.x) || !Number.isFinite(node.y) || !Number.isFinite(node.z)) continue;
        const held = wrapperRoom.get(file) ?? 0;
        if (held > room) { stood = node; room = held; }
      }
      if (stood) bornAt.set(seed, { x: stood.x!, y: stood.y!, z: stood.z! });
    }
    // The wrappers (2026-11-05): in the connections layout, by the tuning's choice, every group the picture shows only by
    // its seed, of two files or more, and, inside the groups it shows in part, the directory shells of the files it leaves
    // out, each one body of the picture with its members' references bundled into its wires; the files a pop releases
    // join the picture one past the hops shown, as the unreached groups' seeds stand. Each body's packing is built once
    // per set of packing inputs before the picture that names it, and its hull a few a frame after (`buildBodies`); the
    // page's timeline measures this partition as "live-docs:shells" and each frame's hulls as "live-docs:wrapper-hulls".
    // In the structure layout (2026-11-07) the bodies are the bubbles of its hubs at the frontier (`cells`), packed alike.
    const building = performance.now();
    // Defer Scan-root Leiden community partitioning while a scan is actively streaming files in (`!arriving`):
    // partial graphs re-partition every cut, discarding in-progress skins and turning clickable growing seeds into
    // transient unskinned shells. Once the scan ends (`arriving === null`), the finished graph partitions identically to off.
    const scanRootFlow = !hasQuestion && !arriving && state.spatialLayout === "flow" && wrapping();
    if (scanRootFlow && !scanRootFlowActive) starOverview.baseDist = Infinity;
    scanRootFlowActive = scanRootFlow;
    if (!scanRootFlow) {
      poppedCommunities = new Set();
      macroCommunities = [];
      // Drop pending restored communities only when leaving Flow itself; a transient pre-restore render can still hold a prior subject.
      if (state.spatialLayout !== "flow") pendingPoppedCommunities = null;
    }
    const nextWrapped = new Map<string, string>();
    const shellNodes: SpatialGraphNode[] = [];
    let shellWires: SpatialGraphData["links"] = [];
    communityShells = new Map();
    flowRootMainIds = new Set();
    secondaryLandmarkIds = new Set();
    chamberedGroups = new Set();
    flowNodeWeights = new Map();
    if (wrapping() && !connected) {
      const tuning = { ...state.tuning.forceGraph };
      const settings = JSON.stringify([state.spatialLayout, activeChamberShape, tuning.nodeSize, tuning.symbolScale, tuning.collisionGap]);
      const byId = new Map(data.nodes.map(node => [node.id, node]));
      const plans: PackedBodyPlan[] = [];
      let held: ReturnType<typeof shellPicture> | null = null, heldCells: StructureCell[] = [], lone: ReturnType<typeof structureCells>["lone"] = [];
      let heldCommunities: ReturnType<typeof communityPicture> | null = null;
      let removedMainSeed: string | null = null;
      if (cellsMode) {
        // The structure layout's bubbles (2026-11-07): one hub tree, no islands and no shells. A hub that was a bubble
        // and stands open now, its directory opened, pops: what its skin showed enters where the skin showed it, its
        // subdirectories' bubbles with their packings, so that the pop waits for nothing.
        // An absent request keeps the scope's dim root marker, without turning it into a container of unrelated files.
        if (!absentRequest) {
          ({ cells: heldCells, lone } = structureCells(data.nodes, data.links, new Set(scope.hops.keys()), members));
          const still = new Set(heldCells.map(cell => cell.id));
          // Whole opens every directory at once: the newly revealed subtrees grow from their hubs, rather than being
          // crammed, several levels of them, into the bubbles that leave (2026-11-24).
          if (!wholeRoot) for (const id of cells.keys()) if (!still.has(id) && scope.hops.has(id)) popCell(id);
        }
        for (const cell of heldCells) plans.push({ id: cell.id, files: cell.files, directory: cell.directory });
      } else if (scanRootFlow) {
        // Scan-root 3D Flow (2026-12-06): partition the main connected component purely from its weighted reference
        // graph via the shared deterministic Leiden engine (zero directory stamps, modularity Q >= 0.15 guard,
        // internal-centrality hub naming, coarsened 6-12 recursive pops, zero 1-cell embryos), while keeping
        // disconnected islands honestly present with nested chambers in the surrounding Kuiper belt.
        const seeds = wrappedSeeds(scope.groups);
        const mainSeed = [...seeds].sort((a, b) => (scope.groupFiles.get(b)?.length ?? 0) - (scope.groupFiles.get(a)?.length ?? 0) || a.localeCompare(b))[0];
        const mainMembers = mainSeed ? (scope.groupFiles.get(mainSeed) ?? []) : [];
        const communities = mainSeed && mainMembers.length >= 2
          ? emergentCommunities(data.nodes, data.links, mainMembers, pulls)
          : [];
        const pushIsland = (seed: string, files: readonly string[]): void => {
          if (files.length >= 12) {
            plans.push({ id: seed, files, directory: "" });
            chamberedGroups.add(seed);
          } else {
            plans.push({ id: seed, files, centre: seed });
          }
        };
        if (mainSeed && communities.length >= 2) {
          removedMainSeed = mainSeed;
          macroCommunities = communities;
          if (pendingPoppedCommunities !== null) {
            const valid = new Set<string>();
            for (const comm of communities) {
              valid.add(comm.id);
              for (const sub of comm.subCommunities) valid.add(sub.id);
            }
            poppedCommunities = new Set([...pendingPoppedCommunities].filter(id => valid.has(id)));
            pendingPoppedCommunities = null;
          }
          for (const seed of seeds) {
            if (seed === mainSeed) continue;
            pushIsland(seed, scope.groupFiles.get(seed) ?? []);
          }
          const hasCodeInMain = mainMembers.some(id => !isDocumentArchetypeLike(byId.get(id)?.archetype));
          heldCommunities = communityPicture({
            communities,
            links: data.links,
            popped: poppedCommunities,
            bundles: link => pulls(link) && (!hasCodeInMain || (link.kind !== "related-doc" && link.kind !== "cited-by"))
          });
          for (const comm of heldCommunities.shells) {
            plans.push({
              id: comm.id,
              files: comm.files,
              subCommunities: comm.subCommunities
            });
            flowRootMainIds.add(comm.id);
          }
          for (const id of heldCommunities.released) flowRootMainIds.add(id);
        } else {
          // Component refused to split (too small, flat, or modularity Q below floor): keep it intact as one wrapped body.
          macroCommunities = [];
          poppedCommunities = new Set();
          pendingPoppedCommunities = null;
          if (mainSeed) flowRootMainIds.add(mainSeed);
          for (const seed of seeds) pushIsland(seed, scope.groupFiles.get(seed) ?? []);
          held = shellPicture({ rootName, nodes: byId, links: data.links, shown: new Set(scope.hops.keys()), hidden: scope.hidden,
            depth: tuning.shellDepth, popped, beside: scope.beside, expandPops: true,
            bundles: link => pulls(link) && link.kind !== "related-doc" && link.kind !== "cited-by" });
        }
      } else {
        for (const seed of wrappedSeeds(scope.groups)) {
          const files = scope.groupFiles.get(seed) ?? [];
          plans.push({ id: seed, files, centre: seed });
        }
        held = shellPicture({ rootName, nodes: byId, links: data.links, shown: new Set(scope.hops.keys()), hidden: scope.hidden,
          depth: tuning.shellDepth, popped, beside: scope.beside,
          expandPops: !(hasQuestion && hopsShown === 0),
          bundles: link => pulls(link) && link.kind !== "related-doc" && link.kind !== "cited-by",
          pinned: pinnedRoots.map(directory => ({ directory, files: [...members].filter(id => !asked.has(id) && under(byId.get(id)?.codeRelativePath ?? id, directory)).sort() })), pinnedPopped });
        for (const shell of [...held.shells, ...held.pinned.shells]) plans.push({ id: shell.id, files: shell.files, directory: shell.directory });
      }
      // A body's packing is built from the leaves before the picture that names it, since its radius is its node's size in
      // the field (2026-11-07, third round): what fits in the frame's budget at once, the rest a few bubbles a frame while
      // the picture waits, as it stands, and this render returns. A bubble a pop releases is the shell of its directory
      // packed as the popped body packed it, so a pop waits for nothing.
      const flowPriorityOf = state.spatialLayout === "flow"
        ? (file: SpatialGraphNode): number => {
            if (doorwayOpeningsById.has(file.id)) return 1;
            const p = baseFilePolarities.get(file.id);
            return p ? Math.max(-0.85, Math.min(0.45, p.vertical * 0.7)) : 0;
          }
        : undefined;
      const named = bodyPackingInputs(plans, byId, data.links, tuning, flowPriorityOf);
      const next = new Map<string, BodyBuilding>();
      for (const body of named) {
        if (bodies.has(body.key) || next.has(body.key)) continue;
        const kept = settings === wrappedSettings ? releasedBodies.get(body.id) : undefined;
        if (kept && kept.members.length === body.files.length) {
          const ids = new Set(body.files.map(file => file.id));
          if (kept.members.every(member => ids.has(member.id))) {
            bodies.set(body.key, { shape: kept });
            continue;
          }
        }
        next.set(body.key, packing.get(body.key) ?? (body.subCommunities
          ? communityBodySteps(body.id, body.files, body.subCommunities, tuning, flowPriorityOf, body.edges)
          : bodySteps(body.id, body.files, tuning, body.centre, body.directory, flowPriorityOf, body.edges)));
      }
      packing = next;
      releasedBodies.clear();
      if (!packBodies()) {
        pendingEnergy = energy;
        container.setAttribute("aria-busy", "true");
        updateBuilding(true);
        // A picture made while another view is shown packs in its own time (`prepare`): packed here it would take itself for the one shown.
        if (!packingFrame && !preparing) packingFrame = requestAnimationFrame(packOn);
        return;
      }
      wrappedSettings = settings;
      const hulling = performance.now();
      for (const body of named) {
        nextWrapped.set(body.id, body.key);
        const built = bodies.get(body.key)!;
        // While a scan fills the picture, a group that gains a file is a new body: its skin is built before the frame
        // that would draw it without one, within the frame's share for hulls, so that a growing skin does not blink.
        if (arriving && !built.hull && isWrapped(body.id) && performance.now() - hulling < WRAPPER_BUDGET) built.hull = wrapperHull(built.shape, built.shape.margin ?? 0);
        if (!built.hull && !bodyWork.includes(body.key)) bodyWork.push(body.key);
      }
      if (heldCommunities) {
        shellWires = heldCommunities.wires;
        released = new Set(heldCommunities.released);
        loneFiles = new Set();
        scopeHops = new Map(scope.hops);
        if (removedMainSeed) scopeHops.delete(removedMainSeed);
        for (const id of heldCommunities.released) scopeHops.set(id, 0);
        scopeBeyond = new Map();
        shells = new Map();
        communityShells = new Map(heldCommunities.shells.map(comm => [comm.id, comm]));
        cells = new Map(); loneNames = new Map(); directoryRepresentatives = new Map(); spokesOf = null;
        pinnedShells = new Set(); namedAtRest = new Set();
        for (const comm of heldCommunities.shells) {
          const body = bodies.get(nextWrapped.get(comm.id)!)!.shape;
          scopeHops.set(comm.id, 0);
          shellNodes.push({ id: comm.id, name: comm.name, codePath: comm.hub, codeRelativePath: byId.get(comm.hub)?.codeRelativePath ?? comm.hub,
            archetype: "shell", shellFiles: comm.files.length, shellBody: body.radius, publicSymbols: [], dependencies: [], dependents: [], missingDependencies: [] });
        }
      } else if (held) {
        shellWires = held.wires;
        released = new Set(held.released);
        loneFiles = new Set(held.lone);
        scopeHops = new Map(scope.hops);
        // What a pop shows, and the lone files (2026-11-18): the only file of a directory beyond the hops, which makes no
        // shell, stands for itself where its shell would stand, one past the hops, dimmed as the frontier is since it is
        // not among what a pop shows, and a press on it pins it as a press on any dimmed sphere asks about it. Until then
        // it was not drawn, and its shown neighbour wore a ring for it.
        for (const id of [...held.released, ...held.lone]) scopeHops.set(id, hopsShown + 1);
        scopeBeyond = held.beyond;
        shells = new Map([...held.shells, ...held.pinned.shells].map(shell => [shell.id, shell]));
        cells = new Map(); loneNames = new Map(); directoryRepresentatives = new Map(); spokesOf = null;
        // A pinned directory's bubble stands for its files where they stood, at hop 0, what was asked about; its files
        // are its cells, not spheres of their own (2026-11-27).
        pinnedShells = new Set(held.pinned.shells.map(shell => shell.id));
        namedAtRest = hasQuestion && hopsShown === 0 ? new Set([...held.lone, ...held.shells.map(shell => shell.id)]) : new Set();
        for (const shell of held.pinned.shells) for (const file of shell.files) scopeHops.delete(file);
        // A document one step from what was asked about stands as itself at zero hops, as a lone file does (2026-11-27,
        // `documentsBesideAsked`): a shell holds files and never a document, so until then a document switch drew none.
        // It is named at rest by the lone file's rule, the other thing that stands alone one step away there.
        if (hasQuestion && hopsShown === 0) {
          const documents = documentsBesideAsked({ hops: scopeHops, beyond: scopeBeyond }, scope.beside, isDocument);
          for (const id of documents.documents) { scopeHops.set(id, hopsShown + 1); namedAtRest.add(id); }
          scopeBeyond = documents.beyond;
        }
        for (const shell of [...held.shells, ...held.pinned.shells]) {
          const body = bodies.get(nextWrapped.get(shell.id)!)!.shape;
          scopeHops.set(shell.id, pinnedShells.has(shell.id) ? 0 : hopsShown + 1);
          shellNodes.push({ id: shell.id, name: shell.name, codePath: shell.directory, codeRelativePath: shell.directory,
            archetype: "shell", shellFiles: shell.files.length, shellBody: body.radius, publicSymbols: [], dependencies: [], dependents: [], missingDependencies: [] });
        }
      } else {
        // A bubble is its hub's node, at its body's size and named by what it holds; its skin says there is more.
        shells = new Map(); released = new Set(); loneFiles = new Set(); poppingCells = new Set(); pinnedShells = new Set(); namedAtRest = new Set();
        cells = new Map(heldCells.map(cell => [cell.id, cell]));
        scopeHops = new Map(scope.hops);
        for (const cell of heldCells) {
          const hub = byId.get(cell.id)!;
          hub.shellFiles = cell.files.length;
          hub.shellBody = bodies.get(nextWrapped.get(cell.id)!)!.shape.radius;
        }
        // A hub of one file is that file, at the hub's hop and on its wire, named by the hub's chain and its own name.
        loneNames = new Map();
        directoryRepresentatives = new Map(lone.map(({ hub, file }) => [hub, file]));
        for (const { hub, file, parent } of lone) {
          scopeHops.set(file, Math.min(scopeHops.get(file) ?? Infinity, scopeHops.get(hub)!));
          scopeHops.delete(hub);
          loneNames.set(file, `${byId.get(hub)!.name}/${byId.get(file)?.name ?? file}`);
          if (parent !== undefined && scopeHops.has(parent)) shellWires.push({ source: parent, target: file, kind: "containment", count: 1, forward: 1, backward: 0 });
        }
        scopeBeyond = new Map([...scope.beyond].filter(([id]) => !cells.has(id) && !loneNames.has(id) && scopeHops.has(id)));
        // Each open hub packed with its children in a hand facing away from its parent (root uses the active layout variant), apart by the link gap.
        // A hand is at least twice as wide as the widest hand in it, so with every folder open at once each level doubles the
        // last: the twelve levels of this repository threw its files 90,000 units out, past what the camera sees, and Whole
        // and History showed no room at all (found 2026-12-30). There the tree hangs by its springs alone, as without skins.
        spokesOf = wholeRoot ? null : structureSpokes([...data.links, ...shellWires], new Set(scopeHops.keys()), id => spatialNodeRadius(byId.get(id)!, tuning), tuning.linkGap);
      }
    } else {
      cancelPacking();
      releasedBodies.clear();
      scopeHops = scope.hops;
      scopeBeyond = scope.beyond;
      shells = new Map(); released = new Set(); loneFiles = new Set(); cells = new Map(); loneNames = new Map(); directoryRepresentatives = new Map(); spokesOf = null;
      pinnedShells = new Set(); namedAtRest = new Set();
    }
    // A pinned directory's bubble is what was asked about, as a pinned file is (2026-11-27).
    if (pinnedShells.size) askedAbout = new Set([...askedAbout, ...pinnedShells]);
    ringed = ringedSpheres(scopeBeyond, state.tuning.forceGraph.groupWrappers);
    scopeGroups = scope.groups;
    frontierHop = hopsShown;
    wrapped = nextWrapped;
    // Each body's hop from what was asked about, for the picture's budget: a wrapped group's seed stands at its own hop;
    // a shell at the nearest hop of a shown file its wires join, or one past a shell's that joins it, or none.
    const bodyHop = new Map<string, number>();
    for (const id of wrapped.keys()) {
      if (!shells.has(id) && !communityShells.has(id) && scope.hops.has(id)) {
        // When main emergent communities stand at hop 0 in Scan-root Flow, outer Kuiper-belt islands take hop 1 so
        // the 4,096 drawn-file budget serves the central communities first before allocating leftover detail outside.
        bodyHop.set(id, scanRootFlow && communityShells.size > 0 ? 1 : scope.hops.get(id)!);
      }
    }
    for (const id of pinnedShells) bodyHop.set(id, 0);
    for (const id of communityShells.keys()) bodyHop.set(id, 0);
    const between: Array<[string, string]> = [];
    for (const wire of shellWires) {
      const [a, b] = [wire.source, wire.target];
      for (const [shell, other] of [[a, b], [b, a]] as const) {
        if (!shells.has(shell)) continue;
        if (shells.has(other)) between.push([shell, other]);
        else if (scope.hops.has(other)) bodyHop.set(shell, Math.min(bodyHop.get(shell) ?? Infinity, scope.hops.get(other)!));
      }
    }
    for (let settled = false; !settled;) {
      settled = true;
      for (const [shell, other] of between) {
        const through = bodyHop.get(other);
        if (through !== undefined && through + 1 < (bodyHop.get(shell) ?? Infinity)) { bodyHop.set(shell, through + 1); settled = false; }
      }
    }
    bodyHops = bodyHop;
    const keepCameraAlloc = !(shownLayout !== null && shownLayout !== state.spatialLayout)
      && hadBudgetPressure && peekingShells.size > 0 && lastShellScreenRadii.size > 0;
    pictureAllocations = allocatePictureUnits([...wrapped].map(([id, key]) => ({
      id,
      shape: bodies.get(key)!.shape,
      hop: bodyHop.get(id),
      whole: !shells.has(id) && !communityShells.has(id) && !cells.has(id),
      ...(keepCameraAlloc ? { screenRadius: lastShellScreenRadii.get(id) ?? 0, inFrustum: lastShellInFrustum.get(id) ?? false } : null)
    })));
    pictureVeiled = new Set([...pictureAllocations.entries()].filter(([, alloc]) => alloc.hasVeiled).map(([id]) => id));
    hadBudgetPressure = hadBudgetPressure || pictureVeiled.size > 0;
    if (!keepCameraAlloc) {
      lastProximityAllocKey = "";
      lastProximityAllocAt = -Infinity;
    }
    const wanted = new Set(wrapped.values());
    bodyWork = bodyWork.filter(key => wanted.has(key)).sort((a, b) => (bodies.get(a)!.shape.files ?? 0) - (bodies.get(b)!.shape.files ?? 0) || (a < b ? -1 : a > b ? 1 : 0));
    if (wrapped.size) performance.measure("live-docs:shells", { start: building });
    emphasizeBodies(data.nodes);
    // A wrapped group's seed keeps its body's room in the field, its own sphere or its group's volume and a wrapper's
    // padding, known before its hull is built, so that no wrapper covers another or what is shown and the room does not
    // change when the hull arrives; the hull is drawn to fit it.
    const roomTuning = state.tuning.forceGraph, nodeOf = new Map(data.nodes.map(node => [node.id, node]));
    const room = new Map([...wrapped.keys()].filter(id => !shells.has(id) && !communityShells.has(id) && !cells.has(id)).map(id => [id, Math.max(nodeOf.has(id) ? spatialNodeRadius(nodeOf.get(id)!, roomTuning) : 0, shapeOf(id)?.radius ?? 0)]));
    const roomChanged = JSON.stringify([...room]) !== JSON.stringify([...wrapperRoom]);
    wrapperRoom = room;
    const hasFrontier = [...scopeHops.keys()].some(atFrontier);
    const isFile = (node: SpatialGraphNode): boolean => node.directoryPath === undefined && node.shellFiles === undefined && !isDocumentArchetypeLike(node.archetype) && !node.id.startsWith("related:");
    const isScannedFile = (node: SpatialGraphNode): boolean => node.directoryPath === undefined && node.shellFiles === undefined && !node.id.startsWith("related:");
    const isDoc = (node: SpatialGraphNode): boolean => node.directoryPath === undefined && node.shellFiles === undefined && (isDocumentArchetypeLike(node.archetype) || node.id.startsWith("related:"));
    const totalFiles = data.nodes.filter(isFile).length;
    const totalScannedFiles = data.nodes.filter(isScannedFile).length;
    const totalDocs = data.nodes.filter(isDoc).length;
    const docsOnly = totalFiles === 0 && totalDocs > 0;
    // Only report repository-wide group/alone counts when source files are eligible and every group is represented on screen
    // (unpinned overview, Whole, or Group Wrappers Off / Beyond Hops: Everything); when a pinned question hides unreached groups
    // behind the horizon or no source files are eligible (docs-only / empty), printing stale or zero group counts contradicts the picture.
    const showGroups = totalFiles > 0 && !connected && ((!horizon && !(cellsMode && hasQuestion)) || wholeRoot);
    const groupSizes = showGroups
      ? [...componentLandmarks(connectedNeighbours(data.nodes.filter(node => node.directoryPath === undefined && !isDocumentArchetypeLike(node.archetype)), data.links, link => linkPulls(link, "flow"))).values()]
      : null;
    const shownLinks = [...data.links.filter(link => scopeHops.has(link.source) && scopeHops.has(link.target)), ...shellWires];
    // At zero hops (a trial, 2026-11-27) only the wires from what was asked about are drawn: one to each thing one step
    // away, none among them.
    const picture: SpatialGraphData = { nodes: [...data.nodes.filter(node => scopeHops.has(node.id)), ...shellNodes],
      links: hasQuestion && hopsShown === 0 ? wiresFromAsked(shownLinks, scopeHops) : shownLinks };
    // Compute buoyantly stratified repulsion and gravity for Scan-root 3D Flow overview: under SpatialField's 1/r
    // repulsion and harmonic gravity, species stratify radially by charge-to-gravity ratio (q / g). Setting the outer
    // specks' equilibrium belt radius r_belt > 1.6 * mainExtent and keeping every main community strictly less buoyant
    // (q_main / g_main < q_speck / g_speck) anchors the connected codebase stably at the origin while outer specks and
    // secondary islands float symmetrically in a non-colliding surrounding Kuiper belt (zero hand-placed coordinates).
    flowRootIsolateIds = scanRootFlow
      ? flowIsolates(picture.nodes, flowRootMainIds, scopeGroups, data.links, roomTuning) : new Set();
    if (scanRootFlow) {
      let maxMainR = 0, sumMainR3 = 0, mainCount = 0;
      for (const node of picture.nodes) {
        if (!flowRootMainIds.has(node.id)) continue;
        const r = Math.max(spatialNodeRadius(node, roomTuning), wrapperRoom.get(node.id) ?? 0);
        if (r > maxMainR) maxMainR = r;
        sumMainR3 += r * r * r;
        mainCount++;
      }
      const mainExtent = mainCount <= 1
        ? Math.max(40, maxMainR)
        : Math.max(maxMainR * 1.15, Math.cbrt(sumMainR3) * 1.55);
      const mainCharges = new Map<string, { charge: number; files: number }>();
      let mainChargeSum = 0;
      for (const node of picture.nodes) {
        if (!flowRootMainIds.has(node.id)) continue;
        const files = node.shellFiles ?? scopeGroups.get(node.id) ?? 1;
        const charge = communityShells.size > 0
          ? (files >= 2 ? Math.min(2.2, 1.35 + 0.14 * Math.cbrt(files)) : 0.7)
          : 1.8;
        mainChargeSum += charge;
        mainCharges.set(node.id, { charge, files });
      }
      const outerCount = Math.max(1, picture.nodes.length - flowRootMainIds.size);
      const effectiveGravity = Math.max(1e-4, roomTuning.gravity * (1 - (roomTuning.componentSeparation ?? 0)));
      const forceRatio = Math.max(1, roomTuning.charge) / effectiveGravity;
      const maxMainG = communityShells.size > 0 ? 8.5 : 24;
      let maxMainCharge = 0;
      for (const { charge } of mainCharges.values()) {
        if (charge > maxMainCharge) maxMainCharge = charge;
      }
      const { qSpeck, gSpeck, mainGravityOf } = computeFlowRootWeights({
        qMain: mainChargeSum,
        maxMainCharge,
        outerCount,
        mainExtent,
        forceRatio,
        maxMainG
      });
      for (const [id, { charge, files }] of mainCharges) {
        const baseG = communityShells.size > 0 ? (files >= 2 ? 1.4 : 1.0) : 2.5;
        flowNodeWeights.set(id, { charge, gravity: mainGravityOf(charge, baseG), files });
      }
      for (const node of picture.nodes) {
        if (flowRootMainIds.has(node.id)) continue;
        const files = node.shellFiles ?? scopeGroups.get(node.id) ?? 1;
        const islandBoost = files >= 2 ? 1 + 0.18 * Math.log2(files) : 1;
        flowNodeWeights.set(node.id, { charge: qSpeck * islandBoost, gravity: gSpeck * islandBoost, files, isolate: flowRootIsolateIds.has(node.id) });
      }
    }
    // Compute per-node apical/basal and outward doorway polarities strictly in 3D Flow mode (zero effect in Structure).
    flowNodePolarities = new Map();
    if (state.spatialLayout === "flow") {
      for (const node of picture.nodes) {
        const p = baseFilePolarities.get(node.id);
        if (p) flowNodePolarities.set(node.id, p);
      }
      if (communityShells.size > 0) {
        const commAgg = aggregateShellPolarities([...communityShells.values()], baseFilePolarities, shellWires);
        for (const [id, p] of commAgg) flowNodePolarities.set(id, p);
      }
      if (shells.size > 0) {
        const dirAgg = aggregateShellPolarities([...shells.values()], baseFilePolarities, shellWires);
        for (const [id, p] of dirAgg) flowNodePolarities.set(id, p);
      }
      const wrappedIslands: Array<{ id: string; files: readonly string[] }> = [];
      for (const [seed, files] of scope.groupFiles) {
        if (files.length >= 2 && !communityShells.has(seed) && !shells.has(seed)) {
          wrappedIslands.push({ id: seed, files });
        }
      }
      if (wrappedIslands.length > 0) {
        for (const [id, p] of aggregateShellPolarities(wrappedIslands, baseFilePolarities)) {
          flowNodePolarities.set(id, p);
        }
      }
    }
    // A scan that has finished no file yet shows no absence: its own sign says what it is doing.
    emptyHint.hidden = picture.nodes.length > 0 || (!!arriving && !moment);
    deeperDirectory = !picture.nodes.length && discovery?.kind === "directory" && state.spatialLayout === "flow"
      && filteredNodes.some(node => under(node.id, directoryAt(discovery.directory))) ? discovery.directory : null;
    const directoryFilteredOut = discovery?.kind === "directory"
      && source.nodes.some(node => under(node.id, directoryAt(discovery.directory)))
      && !filteredNodes.some(node => under(node.id, directoryAt(discovery.directory)));
    emptyWords.textContent = deeperDirectory !== null ? "This neighborhood contains folders; its files are deeper inside."
      : directoryFilteredOut ? "No files in this directory match the current filters."
      : !source.nodes.length ? "No files in this graph." : !data.nodes.length ? "No files match the current filters."
      : "No files from this selection are present here.";
    openDeeper.hidden = deeperDirectory === null;
    const deeperPath = deeperDirectory === null ? "" : directoryAt(deeperDirectory);
    openDeeper.textContent = `Open ${deeperPath.split("/").pop() || rootName}`;
    openDeeper.setAttribute("aria-label", `Open ${deeperPath || rootName}`);
    openDeeper.title = `Show every eligible file under ${deeperPath || rootName}`;
    if (!preparing) options.onShown?.(
      docsOnly ? picture.nodes.filter(isDoc).length : picture.nodes.filter(isScannedFile).length,
      docsOnly ? totalDocs : totalScannedFiles,
      groupSizes ? groupSizes.filter(size => size > 1).length : undefined,
      groupSizes ? groupSizes.filter(size => size === 1).length : undefined,
      docsOnly ? "documents" : "files"
    );
    // Keep node data by id and link data by pair across membership changes. Positions and stable instance bindings
    // follow those data objects, including through historical renames; the 2D wires keep their elements the same way.
    const graphNodes: ForceGraphNode[] = picture.nodes.map(node => {
      const cached = nodeCache.get(node.id);
      if (!cached) { nodeCache.set(node.id, node); return node; }
      Object.assign(cached, node);
      // A past moment's count or byte size would otherwise linger on the cached object when another moment omits it.
      if (node.symbolCount === undefined) delete cached.symbolCount;
      if (node.fileBytes === undefined) delete cached.fileBytes;
      if (node.scaleRef === undefined) delete cached.scaleRef;
      // A hub that was a bubble of the structure layout and stands open now is a hub again, at a hub's size (2026-11-07).
      if (node.shellFiles === undefined) { delete cached.shellFiles; delete cached.shellBody; }
      return cached;
    });
    if (scanRootFlow || graphNodes.some(n => n.overview)) attentionSettings = "";
    const liveNodes = new Map(graphNodes.map(node => [node.id, node]));
    // A shell a pop releases is born at the centroid of its files' places in the popped wrapper; one wrapped again, at
    // the centroid of its files where they stood. So is a bubble of the structure layout that no bubble's place names, a
    // subdirectory of one file, which its parent's packing held as that file (2026-11-07).
    for (const shell of [...shells.values(), ...communityShells.values(), ...cells.values()]) {
      if (onScreenIds.has(shell.id) || bornAt.has(shell.id)) continue;
      let sx = 0, sy = 0, sz = 0, count = 0;
      for (const file of shell.files) {
        const at = bornAt.get(file) ?? (onScreenIds.has(file) ? nodeCache.get(file) : undefined);
        if (!at || !Number.isFinite(at.x) || !Number.isFinite(at.y) || !Number.isFinite(at.z)) continue;
        sx += at.x!; sy += at.y!; sz += at.z!; count++;
      }
      if (count) bornAt.set(shell.id, { x: sx / count, y: sy / count, z: sz / count });
    }
    // A containment spoke of the bag of cells is as long as its hub's packing holds the child from it (2026-11-08).
    const restOf = (link: { kind: string; source: string | { id: string }; target: string | { id: string } }): number | undefined => {
      if (!spokesOf || link.kind !== "containment") return undefined;
      const spoke = spokesOf.get(resolveLinkEndpoint(link.target));
      return spoke && spoke.hub === resolveLinkEndpoint(link.source) ? spoke.rest : undefined;
    };
    const graphLinks: ForceGraphLink[] = picture.links.map(link => {
      const cached = linkCache.get(linkKey(link)), rest = restOf(link);
      if (!cached) {
        if (rest !== undefined) (link as ForceGraphLink).rest = rest;
        linkCache.set(linkKey(link), link);
        return link;
      }
      if (rest !== undefined) cached.rest = rest; else delete cached.rest;
      cached.count = link.count; cached.forward = link.forward; cached.backward = link.backward;
      // A kept link's ends are the live objects for its ids, never an object a rename or a death left behind in the
      // cache, which D3 would keep as the end once resolved: a line to it leads nowhere (found 2026-10-18).
      cached.source = liveNodes.get(resolveLinkEndpoint(link.source)) ?? link.source;
      cached.target = liveNodes.get(resolveLinkEndpoint(link.target)) ?? link.target;
      return cached;
    });
    // A history step may change only a file's exposed surface or byte footprint. Its physical size belongs to the
    // field's input too, even when every node and wire keeps its identity.
    const nextMembership = JSON.stringify([graphNodes.map(node => [node.id, symbolCountOf(node), node.fileBytes ?? null, node.scaleRef?.medianSymbols ?? null, node.scaleRef?.medianBytes ?? null, node.directoryPath, node.shellFiles, node.shellBody]),
      picture.links.map(link => { const rest = restOf(link); return rest === undefined ? [linkKey(link), link.count] : [linkKey(link), link.count, rest]; })]);
    const membershipChanged = nextMembership !== membership;
    // Display filters and Connected group change what stands in the same question. Use the same settle and
    // glide back to its exact cached pose. A switch of group can replace every bubble with its files.
    const poppedCommunitiesSorted = scanRootFlow ? [...poppedCommunities].sort() : [];
    const poppedCommunitiesKey = JSON.stringify(poppedCommunitiesSorted);
    const extentKey = JSON.stringify([connected, [...poppedNow()].sort(), poppedCommunitiesSorted]);
    const nextFilterKey = JSON.stringify([
      state.filters.showCode !== false,
      Boolean(state.filters.showTests),
      Boolean(state.filters.showAssets),
      state.filters.showDocs !== false,
      state.filters.showUnsupported !== false,
      extentKey
    ]);
    const tf = state.tuning.forceGraph;
    const nextScopeKey = JSON.stringify([
      pins.entries.map(pin => [pin.nodeId, pin.symbol]),
      subjectAt,
      directories,
      discovery ?? null,
      path ?? null,
      state.spatialLayout,
      hopsShown,
      tf.groupWrappers,
      tf.shellDepth,
      scanRootFlow,
      moment?.step ?? null,
      arriving ? arriving.nodes.length : null,
      tf.nodeSize, tf.symbolScale, tf.linkGap, tf.charge, tf.collisionGap, tf.coupling,
      tf.gravity, tf.componentSeparation, tf.chargeRange, tf.approximation, tf.linkStrength, tf.tether, tf.citedByPull,
      tf.flowPolarity ?? FLOW_POLARITIES[0],
      tf.doorPull
    ]);
    const groupChanged = showingConnected !== connected;
    showingConnected = connected;
    const extentChanged = extentKey !== lastExtentKey;
    const poppedCommunitiesChanged = scanRootFlow && poppedCommunitiesKey !== lastPoppedCommunitiesKey;
    lastExtentKey = extentKey;
    lastPoppedCommunitiesKey = poppedCommunitiesKey;
    const pureFilterToggle = Boolean(
      forceGraphInstance
      && membershipChanged
      && lastScopeKey !== ""
      && nextScopeKey === lastScopeKey
      && nextFilterKey !== lastFilterKey
      && !arriving
      && reveal.shown >= reveal.order.length
      && (extentChanged || graphNodes.some(node => onScreenIds.has(node.id) && Number.isFinite(node.x) && Number.isFinite(node.y) && Number.isFinite(node.z))
        || Boolean(filterPoseCache.get(nextScopeKey, nextFilterKey)))
    );
    let filterStayingIds: Set<string> | null = null;
    let filterCachedPose: ReadonlyMap<string, Placed> | undefined;
    if (pureFilterToggle) {
      if (poseSettled || (!lastWasFilterToggle && !filterPoseCache.get(lastScopeKey, lastFilterKey))) {
        captureFilterPose();
      }
      const cached = filterPoseCache.get(nextScopeKey, nextFilterKey);
      if (cached && graphNodes.every(node => cached.has(node.id))) filterCachedPose = cached;
      filterStayingIds = new Set(graphNodes.filter(node => onScreenIds.has(node.id)).map(node => node.id));
      for (const node of graphNodes) {
        if (filterStayingIds.has(node.id)) continue;
        if (filterCachedPose && !extentChanged) {
          bornAt.set(node.id, filterCachedPose.get(node.id)!);
        } else if (!bornAt.has(node.id)) {
          delete node.x; delete node.y; delete node.z;
        }
      }
    }

    const layoutSwitch = Boolean(
      forceGraphInstance
      && shownLayout !== null
      && shownLayout !== state.spatialLayout
      && !arriving
      && !moment
    );
    let layoutCachedPose: ReadonlyMap<string, Placed> | undefined;
    if (layoutSwitch) {
      const cached = filterPoseCache.get(nextScopeKey, nextFilterKey);
      if (cached && graphNodes.length > 0 && graphNodes.every(node => cached.has(node.id))) {
        layoutCachedPose = cached;
        for (const node of graphNodes) {
          if (!onScreenIds.has(node.id)) {
            bornAt.set(node.id, cached.get(node.id)!);
          }
        }
      }
    }

    /** Build the field again when the forces' settings changed; unfold at full strength for a change of the forces alone, since a membership change is fed at the update energy instead. */
    const updateForces = (reheat: boolean): void => {
      const instance = forceGraphInstance!;
      const { updateEnergy, settleHold, linkWidth, nodeZoomResistance, wireZoomResistance, veilFrost, groupWrappers, shellDepth, scanGrowth, scanPace, chamberStyle, ...forces } = state.tuning.forceGraph;
      // The energy feeds the next membership change and the Settle Hold the next settle; neither changes a force.
      void updateEnergy; void settleHold;
      // The scan trial feeds the picture what it shows; it changes no force.
      void scanGrowth; void scanPace;
      // What is wrapped changes what is shown, which the membership carries; a wrapper's room is its seed's clearance.
      void groupWrappers; void shellDepth;
      void nodeZoomResistance; void wireZoomResistance; // Appearance does not change the layout's physical sizes.
      pointerPickNeeded = true;
      // The layout settings as a shared link carries them, the wrappers' look among them (2026-11-06).
      container.dataset.layoutSettings = JSON.stringify(layoutSettingsOf(state.tuning).forceGraph);
      const nextChamberStyle = chamberStyle ?? CHAMBER_STYLE_CHOICES[0];
      if (shownChamberStyle !== nextChamberStyle) {
        shownChamberStyle = nextChamberStyle;
        instance.setChamberStyle(nextChamberStyle);
        pictureChanged();
      }
      if (shownChamberShape !== activeChamberShape) {
        shownChamberShape = activeChamberShape;
        instance.setChamberShape(activeChamberShape);
        pictureChanged();
      }
      instance.setChamberInteractive(Boolean(options.resolveWorldDoorExit && options.onExitToWorldMap && (options.hasWorldMap ? options.hasWorldMap() : true)));
      if (shownVeilFrost !== veilFrost) {
        shownVeilFrost = veilFrost;
        instance.veilFrost(veilFrost);
        pictureChanged();
      }
      if (wireWidth !== linkWidth) {
        // The widths are the attention's to set, with the path's emphasis; a changed scale is a change of attention.
        wireWidth = linkWidth;
        attentionSettings = "";
        updateAttention();
      }
      const nextSettings = JSON.stringify([forces, state.spatialLayout]);
      if (forceSettings === nextSettings) return;
      layoutPoseMemory.updateTuning(JSON.stringify(forces));
      pendingRestoredLabelSides = null;
      const subjectId = focusedDirectory !== null
        ? state.spatialLayout === "structure" ? directoryNodeId(directoryAt(focusedDirectory)) : null
        : subjectAt;
      const anchor = subjectId ? getSubjectAnchor(subjectId) : null;
      const tuning = { ...state.tuning.forceGraph };
      const nextSize = JSON.stringify([tuning.nodeSize, tuning.symbolScale]);
      if (sizeSettings !== nextSize) {
        instance.nodeRadius((node: ForceGraphNode) => Math.max(spatialNodeRadius(node, tuning), chamberedGroups.has(node.id) ? (wrapperRoom.get(node.id) ?? 0) : 0));
        pictureChanged();
        sizeSettings = nextSize;
      }
      if (!motion) {
        // The page resolves endpoints when feeding the graph. A zero-strength link force would still walk every
        // wire on every partial physics tick, although the motion is the only force allowed to move a sphere.
        motion = motionForce<ForceGraphNode>({
          tuning: () => state.tuning.forceGraph,
          layout: () => state.spatialLayout,
          links: () => heldLinks,
          lifts: () => heldLifts,
          strength: () => strength,
          readyToAnchor: () => reveal.shown >= reveal.order.length,
          // A wrapped group's seed keeps the room its wrapper takes, so that no wrapper covers another or what is shown.
          clearance: node => wrapperRoom.get(node.id),
          weights: node => flowNodeWeights.get(node.id),
          polarity: node => (state.spatialLayout === "flow" ? flowNodePolarities.get(node.id) : undefined),
          polaritySettings: () => (state.spatialLayout === "flow" ? FLOW_POLARITY_PRESETS[state.tuning.forceGraph.flowPolarity ?? FLOW_POLARITIES[0]] : undefined),
          doorPull: () => (state.spatialLayout === "flow" ? state.tuning.forceGraph.doorPull : 0),
          // A picture still part way through its reveal is not still: the rest enters first.
          onStill: () => {
            if (reveal.shown === reveal.order.length) {
              simulationRunning = false;
              poseSettled = true;
              if (pendingRestoredLabelSides) placedNames = "";
              if (following && !landingSightlineApplied) pictureChanged();
              captureFilterPose();
            }
          },
          onNodes: () => { pictureChanged(); },
          // A whole tick at a call until the first picture has warmed up hidden; a part within the frame's budget after.
          // Exclude `motion.gliding` from `afterAct` escalation so an ahead-of-draw solve stays capped at `3 * FRAME_BUDGET`
          // (`30 ms`/frame) and yields cleanly every frame even when triggered while a prior arrival is still finishing.
          budget: () => !ready ? undefined : motionFrameBudget(afterAct && !motion?.gliding, draggingNode || draggingCamera, drawingMs, FRAME_BUDGET),
          inSubpixelTail: () => !afterAct && motionHeld && !draggingNode && !draggingCamera
            && Boolean(forceGraphInstance)
            && !visiblyMoved(drawnPlaces, forceGraphInstance!.graphData().nodes, (x, y, z) => forceGraphInstance!.graph2ScreenCoords(x, y, z))
        });
        simulation.force("motion", motion);
      } else motion.invalidate();
      forceSettings = nextSettings;
      container.dataset.spatialLayout = state.spatialLayout;
      if (reheat) { afterAct = true; move(1, "unfold"); }
      if (subjectId && anchor) placeSubjectAnchor(subjectId, anchor);
    };

    /**
     * The one update path for a membership change (a pin, a filter, a directory, a layout, a step of history): the spheres
     * carried, the piece that enters now placed beside what holds it, and the motion eased at the update energy, held
     * from where the spheres stand, or unfolding afresh for a new layout; the rest of the picture enters a share at a
     * tick (`grow`). Only the first picture warms up.
     */
    const feed = (): void => {
      const placed = graphNodes.some(node => Number.isFinite(node.x) && Number.isFinite(node.y) && Number.isFinite(node.z));
      const start: MotionStart = !placed || shownLayout !== null && shownLayout !== state.spatialLayout
        || (cellsMode && wholeRoot !== shownWholeRoot) ? "unfold" : "hold";
      if (wholeRoot && !shownWholeRoot && !userNavigatedCamera && !focusedId) {
        following = true;
        framedPicture = "";
        focusMotion = null;
      }
      shownLayout = state.spatialLayout;
      layoutPoseMemory.completeLayout(state.spatialLayout);
      shownWholeRoot = wholeRoot;
      const shown = shownData();
      const at = energy ?? state.tuning.forceGraph.updateEnergy;
      if (layoutCachedPose && !(at > 0)) {
        for (const node of shown.nodes) {
          const target = layoutCachedPose.get(node.id);
          if (target) { node.x = target.x; node.y = target.y; node.z = target.z; }
        }
      }
      setPiece(shown);
      const cachedPose = filterCachedPose ?? layoutCachedPose;
      const coldLayoutGlide = Boolean(layoutSwitch && !layoutCachedPose && !pureFilterToggle);
      if ((pureFilterToggle || layoutCachedPose || coldLayoutGlide) && motion && at > 0 && shown.nodes.length > 0) {
        strength = at;
        poseSettled = false;
        // Both ways glide to the arrangement for the new set of switches (or 3D layout switch), in one step under
        // reduced motion: to the one cached when it was last at rest, or to the one the motion finds ahead (2026-12-02).
        // Cold Structure <-> Flow passes `stayingIds = null` so outgoing-layout coordinates never tether the new layout.
        const steps = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : FILTER_RETURN_STEPS;
        const communityPop = Boolean(scanRootFlow && poppedCommunitiesChanged && !coldLayoutGlide);
        if (cachedPose) motion.wakeFilterReturn(cachedPose, steps);
        else motion.wakeFilterToggle(coldLayoutGlide || groupChanged ? null : filterStayingIds, {
          steps,
          // Keep surrounding Flow macro communities tethered (`releaseAtCalm: false`) when popping a community so the
          // second untethered unfold does not shove neighbours aside; folder pops and cold switches keep their release.
          releaseAtCalm: (extentChanged && !communityPop) || coldLayoutGlide,
          aheadMs: communityPop ? 650 : (coldLayoutGlide || extentChanged ? 500 : undefined)
        });
        simulationRunning = true;
        requireElement("graph-svg").setAttribute("aria-busy", "true");
        return;
      }
      afterAct = true;
      move(at, start);
    };
    const present = new Set(graphNodes.map(node => node.id));
    if (hoveredId && !present.has(hoveredId)) hoveredId = null;
    if (touchedWire && !graphLinks.some(link => linkKey(link) === touchedWire)) { touchedWire = null; hoveredWireLink = null; }
    if (pointerHoverId && !present.has(pointerHoverId)) { pointerHoverId = null; markCanvas(null); }
    if (restedId && !present.has(restedId)) { restedId = null; lastDirectRested = null; }
    if (actionTargetId && !present.has(actionTargetId)) actionTargetId = null;
    if (menuTargetId && !present.has(menuTargetId)) menuTargetId = null;
    if (inspectedActionId && !present.has(inspectedActionId)) inspectedActionId = null;
    if (focusedDirectory !== null && !explicitDirectoryFocus && !state.openDirectories?.has(focusedDirectory)) {
      focusedDirectory = null;
      selectedId = null;
      focusedId = null;
      wheelTracksFocus = false;
      if (focusLabel) focusLabel.hidden = true;
    }
    if (focusedDirectory !== null) {
      const id = directoryNodeId(directoryAt(focusedDirectory));
      focusedId = state.spatialLayout === "structure" && present.has(id) ? id : null;
      if (!focusedId) wheelTracksFocus = false;
      if (focusLabel) {
        focusLabel.dataset.nodeId = focusedId ?? "";
        if (!focusedId) focusLabel.hidden = true;
      }
    } else if (moment) {
      // At a moment of the history the subject is followed where it stands; absent there, nothing is in focus.
      focusedId = subjectAt;
      if (!focusedId) wheelTracksFocus = false;
      if (focusLabel) {
        focusLabel.dataset.nodeId = focusedId ?? "";
        if (!focusedId) focusLabel.hidden = true;
      }
    }
    const retained = new Set(pins.entries.map(pin => pin.nodeId));
    for (const link of getVisibleConnections(pins, source.links)) {
      retained.add(resolveLinkEndpoint(link.source)); retained.add(resolveLinkEndpoint(link.target));
    }
    for (const node of filteredNodes) if (directories.some(directory => under(node.id, directory))) retained.add(node.id);
    if (selectedAt) retained.add(selectedAt);
    if (path?.length) { retained.clear(); for (const id of path) retained.add(id); }
    const retainedFiles = [...retained];
    /** The pins, what they retain and the subject: the files whose references the structure layout draws at rest. */
    const pinnedScope = new Set<string>(pins.entries.map(pin => pin.nodeId));
    for (const link of getVisibleConnections(pins, source.links)) { pinnedScope.add(resolveLinkEndpoint(link.source)); pinnedScope.add(resolveLinkEndpoint(link.target)); }
    if (selectedAt) pinnedScope.add(selectedAt);
    retainedScope = pins.entries.length || directories.length || path?.length ? retained : new Set();
    pathScope = path ?? [];
    for (const node of graphNodes) {
      if (node.directoryPath !== undefined && retainedFiles.some(id => under(id, node.directoryPath!))) retained.add(node.id);
    }
    // The picture enters in pieces (2026-10-28): what a person asked about first, then what the pulling links reach, a
    // share more at every tick, each sphere placed beside what holds it as it enters. A membership change keeps what is
    // shown and carries on from there in the new order; the attention set is in the piece that enters now.
    if (membershipChanged) {
      const kept = reveal.order.slice(0, reveal.shown).filter(id => liveNodes.has(id));
      const keptIds = new Set(kept);
      // A pinned directory's bubble enters first, as what was asked about directly does (2026-11-27).
      const enteringFirst = pinnedShells.size ? new Set([...asked, ...pinnedShells]) : asked;
      const layers = revealLayers(graphNodes, graphLinks, { asked: enteringFirst, members }, link => linkPulls(link, state.spatialLayout, state.tuning.forceGraph));
      // What a pop releases, the popped shell's files and its subdirectories' shells, or a shell wrapped again, enters at
      // once where the skin showed it (2026-11-06), so that the pop removes the skin and leaves standing what was inside.
      const born = layers.flat().filter(id => !keptIds.has(id) && bornAt.has(id));
      const bornIds = new Set(born);
      const order = kept.concat(born, layers.flat().filter(id => !keptIds.has(id) && !bornIds.has(id)));
      // What was asked about directly is on screen at once, with its first hop when it was asked about directly, so that
      // the 2D picture's neighbourhood crosses into 3D together; the rest, an open directory's files among them, at the pace.
      const entering = [...enteringFirst].filter(id => liveNodes.has(id) && !keptIds.has(id)).length;
      const first = (layers[0]?.length ?? 0) + (enteringFirst.size ? layers[1]?.length ?? 0 : 0);
      // A Display switch's newcomers enter in pieces too, nearest first, the visible answer to the press; the kept
      // spheres stand until the whole is in, then glide (2026-12-02). December 1 had admitted them all in one frame,
      // since the motion then ran on screen as they dripped in, froze the kept spheres and jolted them after.
      const shown = Math.min(order.length, Math.max(kept.length ? nextRevealCount(kept.length, order.length, state.tuning.forceGraph.revealFrames) : first, kept.length + born.length + entering));
      reveal = { order, nodes: liveNodes, links: graphLinks, shown };
    }
    const coreLandmarks = new Set<string>();
    // An open folder has no shell to carry its name in Connected group. Name a real file inside it, using
    // the same choice as the start of a group, so that even a directory-only question has a landmark.
    if (connected && pinnedRoots.length) {
      const before = mostConnectedFirst(scope.beside);
      for (const directory of pinnedRoots) {
        let first: string | undefined;
        for (const id of members) {
          const node = liveNodes.get(id);
          if (!node || !isFile(node) || !under(node.codeRelativePath, directory)) continue;
          if (first === undefined || before(id, first) < 0) first = id;
        }
        if (first && !asked.has(first)) coreLandmarks.add(first);
      }
    }
    const openBubbles = shelling() && !connected ? [...poppedNow()].map(directory => ({
      id: `popped:${directory}`, codeRelativePath: directory, name: directory.split("/").pop() || rootName
    })) : [];
    labelNames = labelNamesOf(openBubbles.length ? [...graphNodes, ...openBubbles] : graphNodes, coreLandmarks, data.nodes);
    // Keep the distinguishing folder on a Flow shell when adding its count. Structure bubbles use the tree's compact chain.
    // Prefer meaningful dominant folder/package landmark names across sibling Flow community shells (never opaque single-file
    // hub names like `forceGraphView.ts · 94` or synthetic `"Cluster N"`), disambiguating collisions by hub stem.
    const communityNameInputs: Array<{ id: string; files: string[]; hubPath?: string; fallback?: string }> = [];
    const seenCommIds = new Set<string>();
    for (const comm of communityShells.values()) {
      seenCommIds.add(comm.id);
      communityNameInputs.push({
        id: comm.id,
        files: comm.files.map(fid => dataById.get(fid)?.codeRelativePath ?? fid),
        hubPath: dataById.get(comm.hub)?.codeRelativePath ?? comm.hub,
        fallback: comm.name
      });
    }
    for (const comm of macroCommunities) {
      if (seenCommIds.has(comm.id)) continue;
      seenCommIds.add(comm.id);
      communityNameInputs.push({
        id: comm.id,
        files: comm.files.map(fid => dataById.get(fid)?.codeRelativePath ?? fid),
        hubPath: dataById.get(comm.hub)?.codeRelativePath ?? comm.hub,
        fallback: comm.name
      });
    }
    communityLandmarkNames = communityNameInputs.length > 0 ? disambiguateFlowClusterNames(communityNameInputs) : new Map<string, string>();
    communityTooltips = new Map<string, string>();
    mixedCommunityIds = new Set<string>();
    for (const input of communityNameInputs) {
      const tip = flowClusterLandmarkTooltip(input.files);
      if (tip) communityTooltips.set(input.id, tip);
      if (isMixedFlowCluster(input.files)) mixedCommunityIds.add(input.id);
    }
    for (const node of graphNodes) if (node.shellFiles !== undefined) {
      const comm = communityShells.get(node.id);
      const name = comm
        ? (communityLandmarkNames.get(comm.id) ?? node.name)
        : (node.directoryPath === undefined ? labelNames.get(node.id) : node.name);
      const countText = node.shellFiles.toLocaleString("en-US");
      const base = name ?? node.name;
      labelNames.set(node.id, base.endsWith(`/${countText})`) ? base : `${base} · ${countText}`);
    }
    for (const [id, name] of loneNames) labelNames.set(id, name);
    // A group the picture's budget veils is named with the files its veil hides, as a shell is (2026-11-22): a veil is
    // an honest sign only if it says how many. Multi-file Flow islands derive meaningful folder/package landmark names
    // disambiguated across siblings instead of opaque single-file seed names.
    const wrappedIslandCandidates: Array<{ id: string; files: string[]; hubPath?: string; fallback?: string; count: number }> = [];
    for (const id of scanRootFlow ? wrapped.keys() : pictureVeiled) {
      const files = scopeGroups.get(id);
      if (files !== undefined && files >= 2 && !shells.has(id) && !communityShells.has(id) && !cells.has(id)) {
        wrappedIslandCandidates.push({
          id,
          files: (scope.groupFiles.get(id) ?? []).map(fid => dataById.get(fid)?.codeRelativePath ?? fid),
          hubPath: dataById.get(id)?.codeRelativePath ?? id,
          fallback: labelNames.get(id) ?? id,
          count: files
        });
      }
    }
    const islandLandmarkNames = wrappedIslandCandidates.length > 0
      ? disambiguateFlowClusterNames(wrappedIslandCandidates)
      : new Map<string, string>();
    for (const item of wrappedIslandCandidates) {
      const baseName = islandLandmarkNames.get(item.id) ?? item.fallback ?? item.id;
      const countText = item.count.toLocaleString("en-US");
      labelNames.set(item.id, baseName.endsWith(`/${countText})`) ? baseName : `${baseName} · ${countText}`);
      const tip = flowClusterLandmarkTooltip(item.files);
      if (tip) communityTooltips.set(item.id, tip);
      if (isMixedFlowCluster(item.files)) mixedCommunityIds.add(item.id);
    }
    const changedNames = new Set(historyChanges?.changedFiles ?? []);
    const changedNodes = new Set(historyChanges?.changed ?? []);
    if (historyChanges && state.spatialLayout === "structure") {
      for (const path of new Set([...historyChanges.changedFiles, ...historyChanges.deletedFiles])) {
        for (let directory = parentDirectory(path); ; directory = parentDirectory(directory)) {
          changedNames.add(directoryNodeId(directory));
          changedNodes.add(directoryNodeId(directory));
          if (!directory) break;
        }
      }
    }
    // Keep the directories asked about named, not every ancestor of every retained file nor their children. Deeper
    // folders use the same proximity disclosure as files; opening a whole tree must not turn its overview into a wall of paths.
    const directoryRoots = new Set([directoryNodeId(""), ...directories.map(directoryNodeId)]);
    for (const id of asked) if (liveNodes.get(id)?.directoryPath !== undefined) directoryRoots.add(id);
    for (const link of graphLinks) {
      if (link.kind === "containment" && asked.has(resolveLinkEndpoint(link.target))) directoryRoots.add(resolveLinkEndpoint(link.source));
    }
    const isReferenceLink = (link: { kind?: SpatialLinkKind }): boolean =>
      link.kind !== "containment" && link.kind !== "related-doc" && link.kind !== "cited-by";
    // Precompute direct-partner salience around `askedAbout` in 3D Connections so strong multi-reference partners
    // lead visually over weak 1-reference leaves and large hubs surface up to five core architectural landmarks (2026-11-25).
    const directSalience = new Map<string, { refs: number; mutual: boolean }>();
    if (state.spatialLayout === "flow" && askedAbout.size > 0) {
      for (const link of graphLinks) {
        if (!isReferenceLink(link)) continue;
        const a = resolveLinkEndpoint(link.source), b = resolveLinkEndpoint(link.target);
        if (shells.has(a) || shells.has(b)) continue;
        const aAsked = askedAbout.has(a), bAsked = askedAbout.has(b);
        if (aAsked === bAsked) continue;
        const other = aAsked ? b : a;
        // What stands past the hops is the frontier, dimmed as such, never graded as a partner: at zero hops the files one
        // step away (2026-11-27), so that none outshines what was asked about. At one hop or more none is a direct partner.
        if ((scopeHops.get(other) ?? 0) > hopsShown) continue;
        const prev = directSalience.get(other);
        const mutual = (link.forward > 0 && link.backward > 0) || Boolean(prev?.mutual);
        directSalience.set(other, { refs: (prev?.refs ?? 0) + link.count, mutual });
      }
    }
    if (askedAbout.size > 0 && !path?.length) {
      let hubSalience = directSalience;
      if (state.spatialLayout === "structure") {
        hubSalience = new Map<string, { refs: number; mutual: boolean }>();
        for (const link of data.links) {
          if (!isReferenceLink(link)) continue;
          const a = resolveLinkEndpoint(link.source), b = resolveLinkEndpoint(link.target);
          if (shells.has(a) || shells.has(b)) continue;
          const aAsked = askedAbout.has(a), bAsked = askedAbout.has(b);
          if (aAsked === bAsked) continue;
          const other = aAsked ? b : a;
          if (!present.has(other)) continue;
          const prev = hubSalience.get(other);
          const mutual = (link.forward > 0 && link.backward > 0) || Boolean(prev?.mutual);
          hubSalience.set(other, { refs: (prev?.refs ?? 0) + link.count, mutual });
        }
      }
      const askedNode = askedAbout.size === 1 ? liveNodes.get([...askedAbout][0]) : undefined;
      const singleAskedFile = askedNode !== undefined && isFile(askedNode);
      const qualify = state.spatialLayout === "structure" ? singleAskedFile && hubSalience.size > 0 : hubSalience.size >= 10;
      if (qualify) {
        const eligible = [...hubSalience.entries()]
          .filter(([id]) => {
            const node = liveNodes.get(id);
            if (!node || !isFile(node) || isDocumentArchetypeLike(node.archetype)) return false;
            return (node.archetype || "").toLowerCase() !== "test";
          })
          .sort(([idA, a], [idB, b]) =>
            b.refs - a.refs
            || symbolCountOf(liveNodes.get(idB)!) - symbolCountOf(liveNodes.get(idA)!)
            || idA.localeCompare(idB)
          );
        const strong = eligible.filter(([, info]) => info.refs >= 4);
        const picked = strong.length >= 4 ? strong : eligible;
        for (const [id] of picked.slice(0, 5)) coreLandmarks.add(id);
      }
    }
    // Names at rest only beside what was asked about: the pins, the inspected file, a path's ends and, in the tree, the
    // root and the directories opened (2026-11-02, the owner: "we don't draw a node's name (unless hovered over) until
    // _the very last second_"); a path's inner files and a step's changed files keep their names where they fit; large
    // hubs (>= 10 direct partners) surface up to 5 strongest non-test partners at priority 4; the rest, the archipelago's
    // seeds and every landmark among them, are named only on approach, at the tuning's size.
    // In Scan-root 3D Flow, rank emergent communities and major wrapped islands by represented file count so
    // `placeSpatialLabels` places the largest architectural bodies first at rest with zero collisions.
    const flowRootPriority = new Map<string, number>();
    if (scanRootFlow) {
      const subBodies = graphNodes
        .filter(node => communityShells.get(node.id)?.parentId !== undefined)
        .sort((a, b) => (b.shellFiles ?? 0) - (a.shellFiles ?? 0) || a.id.localeCompare(b.id));
      subBodies.forEach((node, rank) => {
        if (rank < 12) flowRootPriority.set(node.id, 1.8 + rank * 0.04);
      });
      const mainBodies = graphNodes
        .filter(node => flowRootMainIds.has(node.id) && !flowRootPriority.has(node.id) && (node.shellFiles !== undefined || (scopeGroups.get(node.id) ?? 0) >= 2))
        .sort((a, b) => (b.shellFiles ?? scopeGroups.get(b.id) ?? 0) - (a.shellFiles ?? scopeGroups.get(a.id) ?? 0) || a.id.localeCompare(b.id));
      mainBodies.forEach((node, rank) => {
        const files = node.shellFiles ?? scopeGroups.get(node.id) ?? 0;
        // Stagger priorities strictly by descending file-count rank so the largest communities claim label space
        // before smaller siblings regardless of alphabetical id order, and never collide with one another.
        if (rank < 10) flowRootPriority.set(node.id, 2.3 + rank * 0.05);
        else if (rank < 20) flowRootPriority.set(node.id, 3 + (rank - 10) * 0.05);
        else if (files >= 20) flowRootPriority.set(node.id, 4);
      });
      const secondaryIslands = selectSecondaryFlowLandmarks(
        graphNodes,
        flowRootMainIds,
        node => node.shellFiles ?? scopeGroups.get(node.id) ?? 0
      );
      secondaryIslands.forEach((node, rank) => {
        secondaryLandmarkIds.add(node.id);
        flowRootPriority.set(node.id, 3.6 + rank * 0.1);
      });
    }
    const structureRootPriority = new Map<string, number>();
    if (state.spatialLayout === "structure") {
      // Combine file count with occupied hull area. Re-rank on packing, never on orbit.
      const prominence = (node: ForceGraphNode): number => {
        const files = node.shellFiles ?? cells.get(node.id)?.files.length ?? 0;
        const radius = Math.max(spatialNodeRadius(node, roomTuning), shapeOf(node.id)?.radius ?? 0);
        return Math.sqrt(files) * radius;
      };
      const structureBodies = graphNodes
        .filter(node => !directoryRoots.has(node.id) && (node.shellFiles !== undefined || (cells.get(node.id)?.files.length ?? 0) >= 2))
        .sort((a, b) =>
          prominence(b) - prominence(a)
          || a.id.localeCompare(b.id)
        );
      structureBodies.forEach((node, rank) => {
        const files = node.shellFiles ?? cells.get(node.id)?.files.length ?? 0;
        if (rank < 10) structureRootPriority.set(node.id, 2.3 + rank * 0.05);
        else if (rank < 20) structureRootPriority.set(node.id, 3 + (rank - 10) * 0.05);
        else if (files >= 20) structureRootPriority.set(node.id, 4);
      });
    }
    labelPriorities = new Map(graphNodes.map(node => [node.id,
      pins.entries.some(pin => pin.nodeId === node.id) || node.id === inspected || pinnedShells.has(node.id) || !hasQuestion && asked.has(node.id) && state.spatialLayout === "structure"
        || node.id === path?.[0] || node.id === path?.[path.length - 1] ? ASKED_NAME
      : state.tuning.history.changeEmphasis !== "none" && changedNames.has(node.id) ? 2
      : node.directoryPath !== undefined && directoryRoots.has(node.id) ? 1
      : flowRootPriority.has(node.id) ? flowRootPriority.get(node.id)!
      : structureRootPriority.has(node.id) ? structureRootPriority.get(node.id)!
      : node.directoryPath !== undefined ? 5
      : path?.includes(node.id) ? 3
      : coreLandmarks.has(node.id) ? 4
      : 5]));
    for (const [id, label] of nameLabels) if (!present.has(id)) { label.remove(); nameLabels.delete(id); labelSizes.delete(label); }
    const rootOverview = directories.includes("");
    const pathPairs = new Set(path?.slice(1).map((id, index) => JSON.stringify([id, path[index]].sort())));
    const connectionsShown = (): boolean => isShowConnectionsEnabled(
      state.showConnections,
      state.spatialLayout === "flow" ? "3d-flow" : "3d-structure"
    );
    const engagedFiles = (): { ids: Set<string>; primary: string | null } => {
      const ids = new Set<string>();
      const addFile = (id: string | null | undefined): void => {
        if (!id) return;
        const n = liveNodes.get(id);
        if (n && n.directoryPath === undefined && n.shellFiles === undefined) ids.add(id);
      };
      // Only concrete file pins engage file-level wire policy; directory pins keep intra-membrane quiet rest (`C`) intact.
      for (const pin of pins.entries) addFile(pin.nodeId);
      addFile(focusedId);
      addFile(inspected);
      let lastPinnedFile: string | null = null;
      for (let i = pins.entries.length - 1; i >= 0; i--) {
        if (ids.has(pins.entries[i].nodeId)) {
          lastPinnedFile = pins.entries[i].nodeId;
          break;
        }
      }
      const pinnedActive = activeHopId && isRetainedFile(activeHopId) && ids.has(activeHopId) ? activeHopId : null;
      const inspectedRetainedOrDiscovered = inspected && ids.has(inspected)
        && (isRetainedFile(inspected) || (state.discovery?.kind === "file" && state.discovery.nodeId === inspected))
        ? inspected : null;
      const primary = pinnedActive
        ?? inspectedRetainedOrDiscovered
        ?? lastPinnedFile
        ?? (inspected && ids.has(inspected) ? inspected : null)
        ?? (focusedId && ids.has(focusedId) ? focusedId : null);
      return { ids, primary };
    };
    const isReferenceVisible = (link: ForceGraphLink, hovered: string | null, hoveredDirectory: string | undefined): boolean => {
      const showConns = connectionsShown();
      if (state.spatialLayout !== "structure") {
        // In 3D Flow: Show Connections On (`D`) draws all resting reference links softly; Off (`C`) suppresses
        // unpinned peer-to-peer chords at rest while revealing direct links on hover/pin/path (2026-12-15).
        if (isReferenceLink(link)) {
          if (showConns) return true;
          const a = resolveLinkEndpoint(link.source), b = resolveLinkEndpoint(link.target);
          const { ids } = engagedFiles();
          if (ids.size > 0 && (ids.has(a) || ids.has(b))) return true;
          return isConnectionsReferenceVisibleAtRest(a, b, { askedAbout, scopeHops, shells, lone: loneFiles, hovered, hasPath: Boolean(path?.length) });
        }
        return true;
      }
      if (link.kind === "containment") return true;
      // Hovering a directory hub highlights its subtree's containment without enabling zero-alpha ghost reference wires (2026-11-24).
      if (hoveredDirectory !== undefined) return false;
      const a = resolveLinkEndpoint(link.source), b = resolveLinkEndpoint(link.target);
      if (hovered) return a === hovered || b === hovered;
      // Explicit From -> To paths always draw even when Show Connections is Off (2026-12-15).
      if (path?.length) return pathPairs.has(JSON.stringify([a, b].sort()));
      if (isReferenceLink(link)) {
        if (showConns) return true;
        const { ids } = engagedFiles();
        return ids.size > 0 && (ids.has(a) || ids.has(b));
      }
      return pinnedScope.has(a) && pinnedScope.has(b);
    };
    /** The balls that use one another, directly or through others, numbered: at rest the lines between them are counted, not drawn. */
    const clusters = new Map<string, number>();
    if (state.spatialLayout === "flow" && wrapping()) {
      const isBall = (id: string): boolean => { const node = liveNodes.get(id); return node !== undefined && node.shellFiles === undefined && !wrapped.has(id); };
      const beside = connectedNeighbours(graphNodes, graphLinks, link =>
        isReferenceLink(link) && isBall(resolveLinkEndpoint(link.source)) && isBall(resolveLinkEndpoint(link.target)));
      let number = 0;
      for (const group of componentMembers(beside).values()) {
        if (group.length > 1) for (const id of group) clusters.set(id, number);
        number++;
      }
    }
    const computeWirePolicy = (
      link: ForceGraphLink,
      onPath: boolean,
      hovered: string | null,
      showConns: boolean,
      engaged: { ids: Set<string>; primary: string | null }
    ): "normal" | "trail" | "whisper" | "hide" => {
      if (state.spatialLayout !== "flow" || onPath || !isReferenceLink(link)) return "normal";
      const a = resolveLinkEndpoint(link.source), b = resolveLinkEndpoint(link.target);
      const cluster = clusters.get(a), intra = cluster !== undefined && cluster === clusters.get(b);
      if (hovered) {
        if (a === hovered || b === hovered) return "normal";
        if (intra) return cluster === clusters.get(hovered) || showConns ? "whisper" : "hide";
        return "normal";
      }
      if (engaged.ids.size > 0) {
        if (engaged.ids.size > 1 && engaged.primary !== null) {
          if (a === engaged.primary || b === engaged.primary) return "normal";
          if (engaged.ids.has(a) || engaged.ids.has(b)) return "trail";
        } else if (engaged.ids.has(a) || engaged.ids.has(b)) {
          return "normal";
        }
        if (intra) {
          return showConns ? "whisper" : "hide";
        }
        return "normal";
      }
      if (intra) {
        return showConns ? "whisper" : "hide";
      }
      return "normal";
    };
    const referenceCounts = (hovered: string | null, hoveredDirectory: string | undefined): { opaque: number; unshown: number } => {
      const showConns = connectionsShown();
      const engaged = engagedFiles();
      const emphasisNow = historyChanges ? state.tuning.history.changeEmphasis : "none";
      let opaque = 0, unshown = 0;
      for (const link of graphLinks) {
        if (!isReferenceLink(link)) continue;
        const a = resolveLinkEndpoint(link.source), b = resolveLinkEndpoint(link.target);
        const nodeA = liveNodes.get(a), nodeB = liveNodes.get(b);
        const allowShellRef = state.spatialLayout === "flow" && scanRootFlow;
        const okA = nodeA && (isFile(nodeA) || (allowShellRef && nodeA.shellFiles !== undefined));
        const okB = nodeB && (isFile(nodeB) || (allowShellRef && nodeB.shellFiles !== undefined));
        if (!okA || !okB) continue;
        const visible = isReferenceVisible(link, hovered, hoveredDirectory);
        const onPath = !!path?.length && pathPairs.has(JSON.stringify([a, b].sort()));
        if (state.spatialLayout === "flow") {
          const policy = computeWirePolicy(link, onPath, hovered, showConns, engaged);
          const changedGlow = Boolean(historyChanges?.changedPairs.has(pairKey(a, b))) && glows(emphasisNow);
          if (visible && (policy !== "hide" || changedGlow)) opaque++;
          else unshown++;
        } else {
          const attended = hovered ? a === hovered || b === hovered : path?.length ? onPath : true;
          if (visible && (onPath || attended)) opaque++;
          else unshown++;
        }
      }
      return { opaque, unshown };
    };
    // A picture made while another view is shown says nothing of itself: it is drawn anew before anybody sees it.
    const reportUnshown = (count: number): void => {
      if (preparing || count === reportedUnshown) return;
      reportedUnshown = count;
      options.onUnshownConnections?.(count);
    };
    syncUnshownCount = (): void => {
      const hoverDir = hoveredId ? nodeCache.get(hoveredId)?.directoryPath : undefined;
      const counts = referenceCounts(hoveredId, hoverDir);
      opaqueReferences = counts.opaque;
      reportUnshown(counts.unshown);
      drawLegend();
    };
    // The key says what is drawn: References only when at least one opaque file-to-file reference wire is drawn on screen
    // (2026-11-24), Path when path wires are drawn, and the fading, rings, wrapped groups and shells as drawn.
    const initialHoverDir = hoveredId ? nodeCache.get(hoveredId)?.directoryPath : undefined;
    const initialCounts = referenceCounts(hoveredId, initialHoverDir);
    let opaqueReferences = initialCounts.opaque;
    reportUnshown(initialCounts.unshown);
    const keyed: SpatialGraphData = { nodes: picture.nodes.filter(node => node.shellFiles === undefined), links: picture.links };
    drawLegend = (): void => renderSpatialLegend(keyed, state.tuning.forceGraph.symbolScale, { references: opaqueReferences > 0,
      // The backing marks the spheres of the picture wear, in the shapes they wear them (the trial of 2026-11-27).
      ...legendBacking(keyed.nodes.map(node => backingOf(node, false))),
      clouds: keyed.nodes.some(node => cloudDensity(usersNow().get(node.id) ?? 0) > 0),
      path: !!path?.length, frontier: hasFrontier, rings: ringed.size > 0,
      wrapped: [...wrapped.keys()].some(id => !shells.has(id) && !communityShells.has(id) && !cells.has(id) && isWrapped(id)), shells: [...shells.keys(), ...communityShells.keys(), ...cells.keys()].some(isWrapped),
      // The files a skin draws within it, as cells, are files of the picture too, and their kinds are keyed with the spheres'.
      inside: state.tuning.forceGraph.groupWrappers === "skin" ? [...new Set([...wrapped.keys()].filter(isWrapped)
        .flatMap(id => (pictureAllocations.get(id)?.units ?? shapeOf(id)?.units ?? []).filter(unit => unit.kind === "file").map(unit => unit.archetype ?? "")))] : [] });
    drawLegend();
    frameDirectory = (): void => {
      if (directoryScope && directoryScope !== framedDirectoryScope) {
        focusedDirectory = directories[0] ?? null;
        fit();
      }
      framedDirectoryScope = directoryScope;
    };
    updateAttention = (): void => {
      // Hover is a temporary look at a file's connections among what is shown. Leaving restores the picture; it never
      // restores a snapshot from graph entry. Since 2026-10-31 nothing fades for standing outside the pins: the picture
      // shows only what was asked about and its hops, and the last hop shown is dimmed as the frontier.
      const hovered = hoveredId;
      const showConns = connectionsShown();
      const engaged = engagedFiles();
      // The hover isolates a file and its connections; a drawn path isolates its files; otherwise nothing is faded.
      const attention = hovered ? new Set([hovered]) : hoveredNestedDir !== null ? new Set<string>() : path?.length ? new Set(path) : null;
      const hoveredNode = hovered ? nodeCache.get(hovered) : undefined;
      const hoveredDirectory = hoveredNestedDir ?? hoveredNode?.directoryPath;
      const pointed = hovered ? currentAction(hovered) : null;
      options.onPoint?.(pointed?.kind === "file" ? { file: pointed.node.id } : pointed?.kind === "directory" || pointed?.kind === "shell" ? { directory: pointed.directory } : null);
      const hoveredFile = Boolean(hovered && hoveredNode && hoveredDirectory === undefined && (hoveredNode.shellFiles === undefined || scanRootFlowActive) && !isDocument(hovered));
      const directoryAttention = hoveredDirectory ?? (hovered ? undefined : focusedDirectory ?? undefined);
      const nextPartnerRoles = new Map<string, "offers" | "uses" | "both">();
      if (hoveredDirectory !== undefined) {
        for (const node of graphNodes) {
          if (under(node.directoryPath ?? node.codeRelativePath, hoveredDirectory)) attention!.add(node.id);
        }
      } else if (hovered) {
        for (const link of graphLinks) {
          const a = resolveLinkEndpoint(link.source), b = resolveLinkEndpoint(link.target);
          if (a === hovered || b === hovered) {
            attention!.add(a); attention!.add(b);
            if (hoveredFile && isReferenceLink(link)) {
              const partner = a === hovered ? b : a;
              // `forward` counts references where `source` uses `target` (`target` offers to `source`);
              // `backward` counts references where `target` uses `source` (`source` offers to `target`).
              const partnerOffers = a === hovered ? link.forward > 0 : link.backward > 0;
              const partnerUses = a === hovered ? link.backward > 0 : link.forward > 0;
              if (partnerOffers || partnerUses) {
                const prev = nextPartnerRoles.get(partner);
                const role: "offers" | "uses" | "both" = (partnerOffers && partnerUses) || prev === "both"
                  || (prev === "offers" && partnerUses) || (prev === "uses" && partnerOffers)
                  ? "both" : partnerOffers ? "offers" : "uses";
                nextPartnerRoles.set(partner, role);
              }
            }
          }
        }
      }
      // Two candidates can be wired together. Keep only the one being previewed bright.
      if (shellPicker && attention) {
        for (const id of shellPicker.ids) if (id !== hovered) attention.delete(id);
      }
      const counts = referenceCounts(hovered, hoveredDirectory);
      opaqueReferences = counts.opaque;
      reportUnshown(counts.unshown);
      // A force or camera edit with identical attention needs no buffer appearance update. History emphasis is
      // constant within a displayed commit, so its mode and step identify that appearance.
      const emphasis = historyChanges ? state.tuning.history.changeEmphasis : "none";
      const focusedWireKey = !path?.length ? activeFocusedWireHoverKey() : null;
      const nextAttention = JSON.stringify([
        attention ? [...attention].sort() : null,
        hovered,
        focusedId,
        focusedWireKey,
        engaged.primary,
        [...engaged.ids].sort(),
        path ?? null,
        directoryAttention ?? null,
        hoveredNestedDir,
        state.spatialLayout,
        showConns,
        opaqueReferences,
        rootOverview,
        connected,
        frontierHop,
        emphasis,
        historyChanges?.step ?? null,
        [...askedAbout].sort()
      ]);
      if (engaged.primary) container.dataset.activeHop = engaged.primary;
      else delete container.dataset.activeHop;
      if (attentionSettings === nextAttention) { drawLegend(); return; }
      attentionSettings = nextAttention;
      attentionNodes = attention;
      hoverPartnerRoles = nextPartnerRoles;
      placedNames = "";
      pictureChanged();
      drawLegend();
      const frontier = atFrontier;
      // A wrapper takes its seed's attention: faded for hover/path isolation; frontier directory shells calm down behind
      // an asked subject's active 1-hop neighbourhood (0.38) while jumping to 1.0 on hover or on the unpinned archipelago (2026-11-25).
      // A pinned directory's bubble, asked about itself at zero hops (2026-11-27), stands at full strength as a pinned file does.
      const quietStar = (id: string): boolean => flowRootIsolateIds.has(id) && !attention?.has(id)
        && !askedAbout.has(id) && !pinnedIdSet.has(id) && id !== focusedId && id !== hoveredId;
      for (const node of graphNodes) {
        if (quietStar(node.id)) node.overview = starOverview;
        else if (node.overview) delete node.overview;
      }
      attentionAlpha = id => flowRootIsolateIds.has(id) && !quietStar(id) ? 1 : attention ? (attention.has(id) ? 1 : 0.14)
        : askedAbout.has(id) ? 1
        : (askedAbout.size > 0 && shells.has(id)) ? 0.38
        : flowRootIsolateIds.has(id) ? 0.22
        : (scanRootFlowActive && flowRootMainIds.size > 0 && !flowRootMainIds.has(id)) ? 0.78
        : frontier(id) ? 0.6 : 1;
      forceGraphInstance?.setAttentionIsolated(Boolean(attention));
      styleWrappers();
      forceGraphInstance?.nodeColor((node: ForceGraphNode) => {
        const color = fileLook(node.id, node.archetype).color;
        // Faded for hover or path isolation (0.14 for non-attended clutter); at rest in 3D Connections with an asked
        // subject/pin, salience-tier direct partners so spheres always read brighter than their wires (0.95 strong,
        // 0.76 medium, 0.56/0.50 weak 1-ref leaves) and dim hop-2+ frontier to 0.36; under history emphasis keep asked
        // subjects un-dimmed (2026-11-19, 2026-11-25).
        let alpha: number;
        if (flowRootIsolateIds.has(node.id)) {
          alpha = quietStar(node.id) ? (attention ? 0.14 : 0.22) : 1;
        } else if (attention) {
          alpha = attention.has(node.id) ? 1 : 0.14;
        } else if (state.spatialLayout === "flow" && askedAbout.size > 0) {
          if (askedAbout.has(node.id) || members.has(node.id)) {
            alpha = 1;
          } else {
            const salience = directSalience.get(node.id);
            if (salience) {
              alpha = salience.refs >= 4 || salience.mutual ? 0.95
                : salience.refs >= 2 ? 0.76
                : (node.archetype || "").toLowerCase() === "test" ? 0.50 : 0.56;
            } else if (released.has(node.id) || isDocument(node.id)) {
              // What a pop releases, and a document a switch shows (2026-11-27): each was asked to be seen.
              alpha = 1;
            } else {
              alpha = frontier(node.id) ? 0.36 : 0.56;
            }
          }
        } else if (scanRootFlowActive && flowRootMainIds.size > 0 && !flowRootMainIds.has(node.id)) {
          alpha = 0.78;
        } else {
          alpha = frontier(node.id) ? 0.4 : 1;
        }
        if (emphasis === "none") return alpha === 1 ? color : emphasizedSphere(color, alpha, false, "none");
        return emphasizedSphere(color, alpha, changedNodes.has(node.id), emphasis, askedAbout.has(node.id));
      });
      // A marble stays drawn on every file it colours, faded and dimmed with it; the history rim draws over the glass and veins (2026-11-24).
      forceGraphInstance?.nodeMarble((node: ForceGraphNode) => fileLook(node.id, node.archetype).marble);
      forceGraphInstance?.nodeHollow((node: ForceGraphNode) => Boolean(spatialNodeStyle(node.archetype).hollow));
      forceGraphInstance?.nodeChanged((node: ForceGraphNode) => rimmed(changedNodes.has(node.id), emphasis));
      // Foreground subjects, hovered/attention targets and history-changed files stay exempt from distant depth fog (2026-11-25).
      forceGraphInstance?.nodeFogExempt((node: ForceGraphNode) => askedAbout.has(node.id) || node.id === hovered || node.id === focusedId || Boolean(attention?.has(node.id)) || changedNodes.has(node.id));
      // With Group Wrappers Off, a ring around every sphere with connections the picture does not show, a click on which
      // shows them: the owner's choice of 2026-11-02, B over A, the frontier's dimming kept and the ring saying where there
      // is more. The ring keeps its strength at the frontier, where it is the cue, and fades with the hover's attention.
      // With any wrapper on there is none (2026-11-18): the wrappers and shells say what is held back.
      forceGraphInstance?.nodeRing((node: ForceGraphNode) => {
        if (!hasRing(node.id)) return null;
        if (rimmed(changedNodes.has(node.id), emphasis)) return rgba(activePalette().history.changed, "1.000");
        const alpha = attention ? (attention.has(node.id) ? .85 : .15) : .85;
        return emphasizedSphere(spatialNodeStyle(node.archetype).color, alpha, changedNodes.has(node.id), emphasis, askedAbout.has(node.id));
      });
      // The marks of a sphere's backing (the trial of 2026-11-27), facts and never doors: drawn by a batch that takes no
      // pointer, fading as their sphere fades.
      forceGraphInstance?.nodeBacking((node: ForceGraphNode) => backingOf(node, rimmed(changedNodes.has(node.id), emphasis)));
      const users = usersNow(), read = new Map<string, Leaning | undefined>();
      forceGraphInstance?.leaning((id: string) => {
        if (!read.has(id)) {
          const file = dataById.get(id);
          read.set(id, file && { users: users.get(id) ?? 0, radius: spatialNodeRadius(file, state.tuning.forceGraph) });
        }
        return read.get(id);
      });
      /** Whether a wire has the picture's attention, whether it is a step of the drawn path, whether it reaches the frontier, and whether the step changed it. */
      const regard = (link: ForceGraphLink): { visible: boolean; onPath: boolean; dimmed: boolean; changed: boolean } => {
        const a = resolveLinkEndpoint(link.source), b = resolveLinkEndpoint(link.target);
        const onPath = !!path?.length && pathPairs.has(JSON.stringify([a, b].sort()));
        const visible = hovered ? a === hovered || b === hovered : path?.length ? onPath : true;
        return { visible, onPath: onPath && visible, dimmed: frontier(a) || frontier(b), changed: !!historyChanges?.changedPairs.has(pairKey(a, b)) };
      };
      // Slice 2A + Track 2 (2026-12-14 / 2026-12-15): in 3D Flow, Show Connections Off (`C`) hides resting intra-group
      // wires while Show Connections On (`D`) whispers them at `0.105`; hopping across pins keeps the active hop bright
      // and dims earlier pins' non-direct wires cleanly (`trail`) instead of snapping them off.
      const intraMembraneWirePolicy = (link: ForceGraphLink, onPath: boolean): "normal" | "trail" | "whisper" | "hide" =>
        computeWirePolicy(link, onPath, hovered, showConns, engaged);
      forceGraphInstance?.linkColor((link: ForceGraphLink) => {
        const { visible, onPath, dimmed, changed } = regard(link), { kind, scene, history } = activePalette();
        const a = resolveLinkEndpoint(link.source), b = resolveLinkEndpoint(link.target);
        // Containment is the structure itself, drawn as a line; a reference revealed in the structure layout reads
        // against the tree rather than as the faint web of the connections layout. A path's wires are drawn at full
        // strength (2026-10-30), so that the route reads over the web around it. A wire to the frontier is dimmed with it.
        if (link.kind === "containment") {
          if (!visible) return rgba(kind.directory, 0.08);
          if (dimmed) return rgba(groundKey(activePalette()) === "light" ? blendRoleColors(kind.directory, activePalette().text.secondary, 0.45) : kind.directory, groundKey(activePalette()) === "light" ? 0.36 : 0.15);
          if (groundKey(activePalette()) === "light") {
            // Bare light-ground `kind.directory` slate falls below 2:1 over the warm floor; blend toward `text.secondary`
            // while staying below the 0.85 path-wire threshold so even diagonal AA spokes clear 3.0:1 cleanly.
            return rgba(blendRoleColors(kind.directory, activePalette().text.secondary, 0.72), 0.84);
          }
          return rgba(kind.directory, 0.35);
        }
        if (link.kind === "related-doc") {
          const docAlpha = !visible ? 0.04 : dimmed ? 0.15 : 0.4;
          return rgba(kind.document, focusedWireHoverAlpha(docAlpha, linkKey(link), focusedWireKey));
        }
        // A document's citation of a file, in the documents' violet lightened toward white, drawn from the document.
        if (link.kind === "cited-by") {
          const citeAlpha = !visible ? 0.06 : dimmed ? 0.2 : 0.55;
          return rgba(scene.citedBy, focusedWireHoverAlpha(citeAlpha, linkKey(link), focusedWireKey));
        }
        if (onPath) return rgba(scene.wire, 0.9);
        if (state.spatialLayout === "structure") {
          let structAlpha: number;
          if (!visible) structAlpha = 0;
          else if (hovered) structAlpha = 0.42;
          else if (engaged.ids.size > 1 && engaged.primary !== null) {
            if (a === engaged.primary || b === engaged.primary) structAlpha = 0.5;
            else if (engaged.ids.has(a) || engaged.ids.has(b)) structAlpha = 0.18;
            else structAlpha = showConns ? 0.20 : 0;
          } else if (engaged.ids.size > 0 && !(engaged.ids.has(a) || engaged.ids.has(b))) {
            structAlpha = showConns ? 0.24 : 0;
          } else {
            structAlpha = showConns && engaged.ids.size === 0 ? 0.34 : 0.5;
          }
          return rgba(scene.wire, focusedWireHoverAlpha(structAlpha, linkKey(link), focusedWireKey));
        }
        const wirePolicy = intraMembraneWirePolicy(link, onPath);
        if (wirePolicy === "hide" && !(changed && glows(emphasis))) return rgba(scene.wire, 0);
        // In 3D Connections, salience-grade direct reference wires touching asked subjects by reference count (0.22..0.56),
        // keep shell attachments quiet (0.28 direct / 0.10 frontier), keep whole-root/unpinned overviews at 0.14 (depth-fogged),
        // and reveal any hovered sphere's wires at 0.50 (2026-11-25). Under history emphasis changed wires glow in `history.changed`.
        let alpha: number;
        if (wirePolicy === "whisper") {
          alpha = 0.105;
        } else if (wirePolicy === "trail") {
          alpha = 0.16;
        } else if (!visible) {
          alpha = 0.025;
        } else if (hovered) {
          alpha = 0.5;
        } else if (showConns && !isConnectionsReferenceVisibleAtRest(a, b, { askedAbout, scopeHops, shells, lone: loneFiles, hovered, hasPath: Boolean(path?.length) })) {
          alpha = 0.18;
        } else if (askedAbout.size === 0) {
          alpha = scanRootFlowActive && communityShells.size > 0
            ? Math.min(0.58, 0.20 + 0.065 * Math.log2(Math.max(1, link.count)))
            : 0.22;
        } else {
          const touchesAsked = askedAbout.has(a) || askedAbout.has(b) || scopeHops.get(a) === 0 || scopeHops.get(b) === 0;
          if (shells.has(a) || shells.has(b)) {
            alpha = touchesAsked ? 0.42 : 0.10;
          } else if (touchesAsked) {
            alpha = Math.min(0.78, 0.50 + 0.08 * Math.log2(Math.max(1, link.count)));
          } else {
            alpha = dimmed ? 0.08 : 0.12;
          }
        }
        const finalAlpha = focusedWireHoverAlpha(alpha, linkKey(link), focusedWireKey);
        return rgba(changed && glows(emphasis) ? history.changed : scene.wire, emphasis === "none" ? finalAlpha : emphasizedWireAlpha(finalAlpha, changed, emphasis).toFixed(3));
      });
      // A common scale for every wire; reference counts retain their relative weight while camera motion and spring
      // stretch change no base width, and a path's wires are twice as wide. Zoom resistance controls the projection.
      forceGraphInstance?.linkWidth((link: ForceGraphLink) => {
        const onPath = regard(link).onPath;
        const policy = intraMembraneWirePolicy(link, onPath);
        if (policy === "whisper") return state.tuning.forceGraph.linkWidth * 0.72;
        if (policy === "trail") return state.tuning.forceGraph.linkWidth * 0.85;
        const macroFlow = askedAbout.size === 0 && scanRootFlowActive && communityShells.size > 0 && isReferenceLink(link);
        const weight = link.kind === "related-doc" || link.kind === "cited-by" ? 0.5
          : link.kind === "containment" ? 1
          : macroFlow ? Math.min(2.6, 0.85 + 0.26 * Math.log2(Math.max(1, link.count)))
          : Math.min(3, 1 + 0.375 * Math.log2(Math.max(1, link.count)));
        return state.tuning.forceGraph.linkWidth * (onPath ? 2 : 1) * weight;
      });
      // Hovered wires, active path wires, light-ground non-dimmed containment spokes, focused single/pair-subject direct
      // wires (bounded to avoid un-fogging giant hubs), strong direct references (`count >= 4`), and strong macro bundled
      // community wires (`count >= 8`) stay exempt from depth fog so entry/focused wires hold >= 3.0:1 contrast.
      const focusDirectExempt = focusedId !== null && askedAbout.size <= 2 && directSalience.size <= 24;
      forceGraphInstance?.linkFogExempt((link: ForceGraphLink) => {
        const a = resolveLinkEndpoint(link.source), b = resolveLinkEndpoint(link.target);
        if (path?.length && pathPairs.has(JSON.stringify([a, b].sort()))) return true;
        if (hovered && (a === hovered || b === hovered)) return true;
        if (link.kind === "containment" && groundKey(activePalette()) === "light" && !regard(link).dimmed) return true;
        if (focusedWireKey !== null) return isReferenceLink(link) && linkKey(link) === focusedWireKey;
        if (askedAbout.size === 0 && scanRootFlowActive && communityShells.size > 0 && isReferenceLink(link) && link.count >= 8) return true;
        const touchesAsked = askedAbout.has(a) || askedAbout.has(b) || scopeHops.get(a) === 0 || scopeHops.get(b) === 0;
        if (!isReferenceLink(link) || !touchesAsked) return false;
        return link.count >= 4 || (focusDirectExempt && (a === focusedId || b === focusedId));
      });
      linkVisibleFn = (link: ForceGraphLink) => isReferenceVisible(link, hovered, hoveredDirectory);
      forceGraphInstance?.linkVisibility(linkVisibleFn);
      syncFocusedEndpoints();
    };

    const nextPinsKey = JSON.stringify(pins.entries.map(pin => [pin.nodeId, pin.symbol]));
    if (forceGraphInstance) {
      const pinsChanged = nextPinsKey !== previousPinsKey;
      previousPinsKey = nextPinsKey;
      if (lastPinnedFile && (!present.has(lastPinnedFile.id) || isInterveningPinChange(lastPinnedFile, pinsChanged, nextPinsKey) || layoutSwitch || (focusedId !== previousFocusedId && focusedId !== lastPinnedFile.id))) {
        lastPinnedFile = null;
      }
      membership = nextMembership;
      // Cached data objects can carry new sizes or archetypes even when attention is unchanged.
      forceGraphInstance.invalidateAppearance();
      // Asking for the entire group or returning to the neighbourhood explicitly reframes it. A file and
      // its direct neighbours stay in view through the change, with the current viewing direction.
      const reframe = groupChanged && (connected || nextScopeKey === lastScopeKey);
      focusSelection(reframe);
      if (reframe) {
        if (!focusedId) fit();
        else trackingAnchor = trackedSubjectPoint();
      }
      // Frame the subject when it changes at zero hops, so that its neighbourhood comes into view instead of staying a
      // tiny clump in empty space (2026-12-01). A pin never steers the camera: the subject, the pins, the evidence and the
      // camera's frame are separate (the owner, 2026-10-19 and 20). The same pass had also framed the picture when the
      // first pin was made from the unpinned overview; that was taken back on 2026-12-03.
      const wasEmpty = onScreenIds.size === 0;
      if (!moment && !arriving && ((!path?.length && hopsShown === 0 && focusedId !== null && focusedId !== previousFocusedId) || (wasEmpty && graphNodes.length > 0))) {
        following = true;
        wheelTracksFocus = focusedId !== null;
        focusMotion = null;
        framedPicture = "";
        fittingScope = false;
        subjectAnchor = null;
        zoomMotion = null;
      }
      // Pinning a neighbor or toggling a Display filter without an explicit focus/step/fit gesture must never
      // steer or lag-drift an idle camera (preserves exact Show Tests straight-line glide & Pin camera stillness).
      if (!following && (pinsChanged || (pureFilterToggle && !extentChanged))) {
        trackingLocked = false;
        trackingAnchor = null;
      }
      previousFocusedId = focusedId;
      syncInspectionAction();
      updateAttention();
      refreshActionStrip();
      const coldLayoutGlide = Boolean(layoutSwitch && !layoutCachedPose && !pureFilterToggle);
      if (nextScopeKey !== lastScopeKey || coldLayoutGlide) {
        landingSightlineApplied = false;
        landingBearingDir = null;
      }
      updateForces(!membershipChanged && !layoutCachedPose && !coldLayoutGlide);
      lastScopeKey = nextScopeKey;
      lastFilterKey = nextFilterKey;
      if (membershipChanged || layoutCachedPose || coldLayoutGlide) {
        lastWasFilterToggle = pureFilterToggle || Boolean(layoutCachedPose) || coldLayoutGlide;
        changingExtent = extentChanged && pureFilterToggle;
        feed();
        updateBuilding(true);
      } else if (roomChanged && motion) {
        // A change of room alone rearranges the whole: held from where the spheres stood, their tethers fought the
        // wrappers' room, so that switching Off to Skin at rest took a minute to fall still against some 25 s unfolding (2026-11-05).
        motion.invalidate();
        afterAct = true;
        if (simulationRunning) motion.wake("unfold"); else move(state.tuning.forceGraph.updateEnergy, "unfold");
      }
      if (layoutSwitch && shownLayout !== state.spatialLayout) {
        shownLayout = state.spatialLayout;
        layoutPoseMemory.completeLayout(state.spatialLayout);
      }
      frameDirectory();
      refreshWrappers();
      if (layoutPoseMemory.consumeArrival(packing.size > 0 || shownLayout !== state.spatialLayout)) {
        applyLayoutArrival();
      }
      if (!preparing) setActive(true);
      return;
    }

    let press: { x: number; y: number; id: string | undefined; rapidInspectId?: string; peekFileId?: string; peekSeedId?: string; choices?: readonly string[]; apertureExit: WorldDoorExitTarget | null; pointerId: number; button: number; held: boolean; dropped: boolean } | null = null;
    let letGo = (): void => {};
    cancelCanvasPress = (): void => {
      letGo();
      press = null;
    };
    cancelPress = (): void => {
      cancelCanvasPress();
      pendingLabelPress?.cancel();
      pendingLabelPress = null;
    };
    interrupt = (releaseTracking = false): void => {
      lastPinnedFile = null;
      shellPicker?.close();
      following = false;
      userNavigatedCamera = true;
      cameraPutBack = false;
      landingSightlineApplied = true;
      landingBearingDir = null;
      historyCameraIntent = null;
      focusMotion = null;
      subjectAnchor = null;
      underHand = null;
      pressedLast = { id: "", nearer: 1 };
      zoomMotion = null;
      if (releaseTracking) {
        trackingLocked = false;
        trackingAnchor = null;
      }
    };
    cancelGesture = (): void => {
      lastPinnedFile = null;
      shellPicker?.close();
      cancelPress();
      window.clearTimeout(clearContextMenuSuppressionTimer);
      clearContextMenuSuppressionTimer = 0;
      activeLabelRightPointer = null;
      suppressLabelContextMenu = false;
      activePointers.clear();
      pointerCoords.clear();
      touchMidStart = null;
      draggingNode = false;
      draggingCamera = false;
      setCameraDragCursor(null);
      setNodeDragCursor(false);
      releasePointerHover();
    };
    container.dataset.hoveredNode = "false";
    container.dataset.pressableNode = "false";
    const firstPiece = shownData();
    forceGraphInstance = new SpatialRenderer<ForceGraphNode, ForceGraphLink>(container, {
      style: {
        radius: node => Math.max(spatialNodeRadius(node, state.tuning.forceGraph), chamberedGroups.has(node.id) ? (wrapperRoom.get(node.id) ?? 0) : 0),
        nodeColor: node => fileLook(node.id, node.archetype).color,
        marble: node => fileLook(node.id, node.archetype).marble,
        hollow: node => Boolean(spatialNodeStyle(node.archetype).hollow),
        doorwayOpenings: node => roomWindowsById.get(node.id) ?? 0,
        changed: () => false,
        fogExempt: () => false,
        linkColor: () => rgba(activePalette().scene.wire, 0.14),
        linkWidth: () => state.tuning.forceGraph.linkWidth,
        linkFogExempt: () => false,
        linkVisible: () => true,
        arrowLength: link => link.kind === "related-doc" || link.kind === "cited-by" ? 4 : 0,
        ring: () => null,
        sphere: node => node.shellFiles === undefined && !chamberedGroups.has(node.id)
      },
      resistance: () => ({ nodes: state.tuning.forceGraph.nodeZoomResistance, wires: state.tuning.forceGraph.wireZoomResistance }),
      linkLabel: link => {
        if (link.kind === "containment") return "Directory membership";
        if (link.kind === "related-doc") {
          const sourceIsDoc = isDocument(resolveLinkEndpoint(link.source));
          return sourceIsDoc
            ? `Cites the document: ${link.count} ${link.count === 1 ? "link" : "links"}`
            : `Cites the document: ${link.count} ${link.count === 1 ? "link" : "links"} in the file's words`;
        }
        if (link.kind === "cited-by") return `Cited by the document: ${link.count} ${link.count === 1 ? "link" : "links"} to the file`;
        // Which file uses which, each direction with its count (2026-10-30).
        const nameOf = (endpoint: string | ForceGraphNode): string => { const id = resolveLinkEndpoint(endpoint); return labelNames.get(id) ?? nodeCache.get(id)?.name ?? id; };
        const uses = (user: string, offerer: string, count: number): string => `${user} uses ${offerer}: ${count} ${count === 1 ? "reference" : "references"}`;
        return [link.forward ? uses(nameOf(link.source), nameOf(link.target), link.forward) : "",
          link.backward ? uses(nameOf(link.target), nameOf(link.source), link.backward) : ""].filter(Boolean).join("; ");
      },
      onDrag: () => {
        lastPinnedFile = null;
        pictureChanged(); cancelPress(); interrupt(true);
        filterPoseCache.clear();
        if (!draggingNode) move(1, "hold");
        draggingNode = true;
        setNodeDragCursor(true);
        if (actionStrip) actionStrip.hidden = true;
      },
      onDragEnd: () => { draggingNode = false; setNodeDragCursor(false); pointerPickNeeded = true; refreshActionStrip(); move(1, "hold"); },
      // Protect background camera pans from grabbing tiny (< 8 CSS px) or quiet-isolate nodes; keep pinned/selected nodes draggable.
      grabs: (node?: ForceGraphNode) => {
        if (isBuilding() || forwardingLabelOrbit || hoveredUnitFile !== null || !node) return false;
        if (node.id === focusedId || node.id === selectedId || isRetainedFile(fileAt(node.id) ?? node.id)) return true;
        if (isQuietPickNode(node)) return false;
        const instance = forceGraphInstance;
        if (!instance) return false;
        const rect = instance.renderer().domElement.getBoundingClientRect();
        if (!(rect.width > 0 && rect.height > 0)) return false;
        const camera = instance.camera();
        const target = (instance.controls() as { target: Vector3 }).target;
        const sphereScale = spatialSizeScale(target, camera, rect.height, state.tuning.forceGraph.nodeZoomResistance);
        const drawnR = drawnScreenRadiusOf(node, camera, target, rect.width, sphereScale);
        return drawnR !== null && drawnR >= QUIET_STAR_MIN_PX;
      },
      isQuietNode: isQuietPickNode,
      // While Moving, a trial of 2026-12-04 (`forceGraphResolution.ts`): paced by the drawing's own time a frame.
      drawScale: () => ({ choice: state.tuning.appearance.whileMoving, drawingMs })
    });
    setGlance(glance);
    setSurrounded(surrounded);
    setGroundOutside(groundOutside);
    // A context taken back by the browser (2026-12-04): Three keeps the context restorable and builds every buffer again
    // when it returns, and the next frame draws, since a restore clears the last frame's record. Meanwhile the picture and
    // its names are hidden, so that nothing invisible takes a press, and the page is told.
    const canvas = forceGraphInstance.renderer().domElement;
    // Allow canvas focus for WCAG 2.1.1 keyboard orbit/pan/zoom without adding a surprise focus ring on mouse click.
    if (!container.hasAttribute("tabindex")) container.tabIndex = 0;
    // Manual camera orbit/dolly hands wheel-zoom back to the orbit pivot while preserving damped subject tracking.
    forceGraphInstance.controls().addEventListener("start", () => { shellPicker?.close(); wheelTracksFocus = false; });
    canvas.addEventListener("webglcontextlost", () => {
      shellPicker?.close();
      container.dataset.contextLost = "true";
      releasePointerHover();
      options.onContextLost?.(true);
    }, { signal });
    canvas.addEventListener("webglcontextrestored", () => {
      delete container.dataset.contextLost;
      pictureChanged();
      options.onContextLost?.(false);
    }, { signal });
    updateAttention();
    forceGraphInstance.veilFrost(state.tuning.forceGraph.veilFrost);
    shownVeilFrost = state.tuning.forceGraph.veilFrost;
    shownChamberStyle = state.tuning.forceGraph.chamberStyle ?? CHAMBER_STYLE_CHOICES[0];
    shownChamberShape = activeChamberShape;
    forceGraphInstance.setChamberStyle(shownChamberStyle);
    forceGraphInstance.setChamberShape(shownChamberShape);
    forceGraphInstance.setChamberInteractive(Boolean(options.resolveWorldDoorExit && options.onExitToWorldMap && (options.hasWorldMap ? options.hasWorldMap() : true)));
    updateForces(true);
    setPiece(firstPiece);
    refreshWrappers();
    simulation.tick(REVEAL.warmup);
    shownLayout = state.spatialLayout;
    layoutPoseMemory.completeLayout(state.spatialLayout);
    shownWholeRoot = wholeRoot;
    membership = nextMembership;
    lastScopeKey = nextScopeKey;
    lastFilterKey = nextFilterKey;
    lastWasFilterToggle = false;
    previousFocusedId = focusedId;
    previousPinsKey = nextPinsKey;
    focusLabel = document.createElement("button");
    focusLabel.type = "button";
    focusLabel.className = "force-graph-focus";
    focusLabel.hidden = true;
    bindNodeActivation(focusLabel);
    focusLabel.addEventListener("pointerenter", () => { if (!pointerMay().hover || draggingCamera || draggingNode) return; overFocusLabel = true; window.clearTimeout(hideActionsTimer); refreshActionStrip(); });
    focusLabel.addEventListener("pointerleave", () => { overFocusLabel = false; deferHoverExit(); });
    focusLabel.addEventListener("focus", focusActions);
    focusLabel.addEventListener("blur", () => { requestAnimationFrame(refreshActionStrip); deferHoverExit(); });
    leaders = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    leaders.setAttribute("class", "force-graph-leaders");
    leaders.setAttribute("aria-hidden", "true");
    leaders.setAttribute("stroke", "var(--text-secondary, currentColor)");
    leaders.setAttribute("stroke-width", "1");
    leaders.setAttribute("stroke-opacity", "0.42");
    leaders.setAttribute("stroke-linecap", "round");
    Object.assign(leaders.style, { position: "absolute", inset: "0", width: "100%", height: "100%", zIndex: "1", pointerEvents: "none", overflow: "visible" });
    container.append(leaders, focusLabel);

    actionStrip = document.createElement("div");
    actionStrip.className = "force-graph-actions";
    actionStrip.setAttribute("role", "group");
    actionStrip.hidden = true;
    primaryAction = iconButton("Pin", `<g class="force-graph-file-action">${PIN_ICON}</g><g class="force-graph-directory-action">${DIRECTORY_ICON}</g><g class="force-graph-document-action">${FILE_ICON}</g>`);
    centreAction = iconButton("Centre", CENTRE_ICON);
    moreAction = iconButton("More actions for this file", MORE_ICON);
    moreAction.setAttribute("aria-haspopup", "menu");
    // A node's actions act on the pointer's press only while the map is not building; on the keyboard's, always.
    const refused = (event: MouseEvent): boolean => event.detail !== 0 && isBuilding();
    primaryAction.addEventListener("click", event => {
      event.stopPropagation();
      if (refused(event)) return;
      lastPinnedFile = null;
      const action = actionTargetId ? currentAction(actionTargetId) : null;
      if (action?.kind === "document") onShowBundledDoc(action.path);
      else if (action?.kind === "community") popCommunity(action.id);
      else if (action?.kind === "shell") popShell(action.directory);
      else if (action?.kind === "directory") {
        if (state.openDirectories?.has(action.directory)) options.onCloseDirectory(action.directory);
        else options.onOpenDirectory(action.directory);
      } else if (action?.kind === "file") {
        if (selectedUnitFile?.id === actionTargetId) setSelectedUnitFile(null);
        if (isWrapped(actionTargetId!) && !isRetainedFile(action.node.id)) popWrapper(actionTargetId!);
        activeHopId = isRetainedFile(action.node.id)
          ? (activeHopId === action.node.id ? null : activeHopId)
          : action.node.id;
        options.onTogglePin(action.node.id);
      }
      refreshActionStrip();
    });
    centreAction.addEventListener("click", event => {
      event.stopPropagation();
      if (refused(event)) return;
      const action = actionTargetId ? currentAction(actionTargetId) : null;
      if (action?.kind === "directory") options.onCentreDirectory(action.directory);
      else if (action?.kind === "file") {
        if (selectedUnitFile?.id === actionTargetId) setSelectedUnitFile(null);
        options.onRecenterNode(action.node);
      }
      refreshActionStrip();
    });
    moreAction.addEventListener("click", event => {
      event.stopPropagation();
      if (!actionTargetId || refused(event)) return;
      const rect = moreAction!.getBoundingClientRect();
      showActions(actionTargetId, { x: rect.left + rect.width / 2, y: rect.bottom });
    });
    actionNote = document.createElement("div");
    actionNote.id = "force-graph-action-note";
    actionNote.className = "force-graph-action-note";
    actionNote.hidden = true;
    actionStrip.append(primaryAction, centreAction, moreAction, actionNote);
    actionStrip.addEventListener("pointerenter", () => { if (!pointerMay().hover) return; pointerOverActions = true; window.clearTimeout(hideActionsTimer); refreshActionStrip(); });
    actionStrip.addEventListener("pointerleave", () => { pointerOverActions = false; deferHoverExit(); });
    actionStrip.addEventListener("focusin", focusActions);
    actionStrip.addEventListener("focusout", () => { requestAnimationFrame(refreshActionStrip); deferHoverExit(); });
    container.append(actionStrip);

    peekPinButton = document.createElement("button");
    peekPinButton.type = "button";
    peekPinButton.className = "force-graph-label force-graph-peek-pin";
    peekPinButton.dataset.kind = "peek-pin";
    peekPinButton.hidden = true;
    peekPinButton.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block;pointer-events:none">${PIN_ICON}</svg>`;
    peekPinButton.style.cssText = "align-items:center;justify-content:center;padding:4px;z-index:3;min-width:26px;min-height:26px;";
    peekPinButton.addEventListener("pointerenter", () => {
      if (!pointerMay().hover || draggingCamera || draggingNode) return;
      pointerOverPeekPin = true;
    });
    peekPinButton.addEventListener("pointerleave", () => {
      pointerOverPeekPin = false;
    });
    peekPinButton.addEventListener("pointerdown", event => {
      event.stopPropagation();
    });
    peekPinButton.addEventListener("click", event => {
      event.stopPropagation();
      if (event.detail !== 0 && isBuilding()) return;
      const fileId = peekPinButton?.dataset.peekPinFor;
      if (!fileId || fileId.startsWith("related:")) return;
      const todayId = moment ? moment.fileReference(fileId) : fileId;
      if (!todayId || !nodesById.get(todayId)) return;
      const wasRetained = isRetainedFile(todayId);
      pointerOverPeekPin = false;
      clearUnitFileHover();
      setSelectedUnitFile(null);
      activeHopId = wasRetained
        ? (activeHopId === todayId ? null : activeHopId)
        : todayId;
      // Pinning a file out of a zoomed-in closed peeking folder expands its neighborhood in place; smoothly
      // reframe the combined held scope against the uncovered viewport (including any open Evidence Reader inset).
      if (!wasRetained) {
        following = true;
        fittingScope = true;
        explicitNodeFocus = false;
        focusMotion = null;
        framedPicture = "";
        subjectAnchor = null;
        zoomMotion = null;
        trackingLocked = true;
        trackingAnchor = null;
        wheelTracksFocus = false;
      }
      options.onTogglePin(todayId);
      refreshActionStrip();
    });
    container.append(peekPinButton);

    doorTooltip = document.createElement("div");
    doorTooltip.className = "spatial-door-tooltip";
    doorTooltip.setAttribute("role", "tooltip");
    doorTooltip.hidden = true;
    container.append(doorTooltip);

    container.addEventListener("pointerleave", releasePointerHover, { signal });
    // Seen before any name's or the actions' own pointer events, whatever the target.
    container.addEventListener("pointermove", notePointer, { capture: true, signal });
    container.addEventListener("pointerover", notePointer, { capture: true, signal });
    container.addEventListener("pointerenter", event => {
      pointerPosition = { x: event.clientX, y: event.clientY };
      pointerPickNeeded = true;
      touching = event.pointerType === "touch";
    }, { signal });
    container.addEventListener("pointerdown", event => {
      if (forwardingLabelOrbit) return;
      if (event.target !== forceGraphInstance?.renderer().domElement) return;
      if (performance.now() < suppressNextCanvasPressUntil && event.pointerType !== "mouse") return;
      if (pendingLabelPress && pendingLabelPress.gesture.pointerId !== event.pointerId) {
        const pending = pendingLabelPress;
        pendingLabelPress = null;
        pending.startOrbit();
      }
      if (lastReleasedPointerId === event.pointerId) lastReleasedPointerId = null;
      activePointers.add(event.pointerId);
      pointerCoords.set(event.pointerId, { x: event.clientX, y: event.clientY });
      cancelPress();
      if (activePointers.size > 1) {
        lastPinnedFile = null;
        draggingCamera = true;
        wheelTracksFocus = false;
        clearApertureHover();
        // Record the two-finger midpoint so pure pinch keeps subject tracking while deliberate two-finger pan releases it.
        const pts = [...pointerCoords.values()];
        if (pts.length >= 2) {
          touchMidStart = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
        }
        interrupt(false);
        refreshActionStrip();
        return;
      }
      // A press while the map builds is dropped, never kept for later: it acts on no node and may still turn the camera.
      // Once built, a press is the pointer's own act, as a move is.
      const may = pointerMay().press;
      if (may) movedSinceBuilding = true;
      // Contested overlapping shells always yield to the contested-press picker rather than picking a packed file through an outer shell.
      const shellHits = may && event.button === 0 && forceGraphInstance
        ? forceGraphInstance.directoryShellsAt(event.clientX, event.clientY, isDirectorySkin)
        : [];
      const peekHit = may && peekingShells.size > 0 && shellHits.length <= 1
        ? forceGraphInstance?.unitFileAt(event.clientX, event.clientY, peekingShells)
        : undefined;
      const pressedId = peekHit ? undefined : (may ? nodeAt(event.clientX, event.clientY) : undefined);
      const rapidCandidate = matchesRapidInspect(lastPinnedFile, { x: event.clientX, y: event.clientY, at: performance.now(), button: event.button });
      if (!rapidCandidate) lastPinnedFile = null;
      const rapidInspectId = rapidCandidate && nodeCache.has(rapidCandidate) && (isRetainedFile(rapidCandidate) || lastPinnedFile?.holdAgain)
        && (!may || following || !pressedId || pressedId === rapidCandidate)
        ? rapidCandidate
        : undefined;
      let apertureExit: WorldDoorExitTarget | null = null;
      const canExit = Boolean(options.resolveWorldDoorExit && options.onExitToWorldMap && (options.hasWorldMap ? options.hasWorldMap() : true));
      if (may && !peekHit && !pressedId && event.button === 0 && canExit) {
        const wire = forceGraphInstance?.wireAt(event.clientX, event.clientY);
        const ap = !wire ? forceGraphInstance?.apertureAt(event.clientX, event.clientY) : null;
        if (ap) apertureExit = options.resolveWorldDoorExit!(ap.fileIds, [...(state.openDirectories ?? [])]);
      }
      press = { x: event.clientX, y: event.clientY, id: pressedId,
        ...(rapidInspectId ? { rapidInspectId } : null),
        ...(peekHit ? { peekFileId: peekHit.id, peekSeedId: peekHit.seed } : null),
        apertureExit,
        pointerId: event.pointerId, button: event.button, held: false, dropped: !may };
      // Capture depth in the same picture as the press, before the layout can drift. A
      // projected fallback alone cannot start a choice. Leave drag and hold handling intact.
      if (event.button === 0 && pressedId && isDirectorySkin(pressedId)) {
        if (shellHits.length > 1 && shellHits[0] === pressedId) {
          press.choices = shellPickerOrder(shellHits, pinnedShells, forceGraphInstance.cameraPosition(), id => {
            const node = nodeCache.get(id), hull = hullOf(id);
            if (!hull || node?.x === undefined || node.y === undefined || node.z === undefined) return;
            return { center: { x: node.x, y: node.y, z: node.z }, radius: hull.radius };
          });
          // Suppress the touch's synthetic mouse-down at lift, which would take focus back from the menu.
          if (event.pointerType === "touch") event.preventDefault();
        }
      }
      const started = press;
      if (started.button === 0 && started.id && currentAction(started.id)) {
        letGo = whenHeld(() => {
          if (press !== started || activePointers.size !== 1 || isBuilding()) return;
          started.held = true;
          showActions(started.id!, { x: started.x, y: started.y });
        });
      }
    }, { capture: true, signal });
    container.addEventListener("pointermove", event => {
      pointerPosition = { x: event.clientX, y: event.clientY };
      pointerPickNeeded = true;
      if (pointerCoords.has(event.pointerId)) {
        pointerCoords.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (touchMidStart && pointerCoords.size >= 2) {
          const pts = [...pointerCoords.values()];
          const midX = (pts[0].x + pts[1].x) / 2;
          const midY = (pts[0].y + pts[1].y) / 2;
          if (Math.hypot(midX - touchMidStart.x, midY - touchMidStart.y) > 18) {
            interrupt(true);
            touchMidStart = null;
          }
        }
      }
      if (press && event.pointerId === press.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > SPATIAL_DRAG_SLOP) {
        const modified = event.shiftKey || event.ctrlKey || event.metaKey;
        // Option A: left-drag pans the camera; right-drag or Shift/Ctrl/Meta-left-drag orbits.
        const isExplicitPan = press.button === 0 && !modified;
        wheelTracksFocus = false; interrupt(isExplicitPan); cancelPress(); draggingCamera = true;
        setCameraDragCursor(isExplicitPan ? "pan" : "orbit");
        clearApertureHover(); refreshActionStrip();
      }
      // The offer is kept while the pointer crosses the small gap above a sphere to its actions: `settleRest`.
    }, { signal });
    // Resolve each press against the uploaded instances, including fast clicks and touch taps
    // that have never produced a hover frame.
    container.addEventListener("pointerup", event => {
      lastReleasedPointerId = event.pointerId;
      letGo();
      const allowRapidMouse = Boolean(press?.rapidInspectId && event.pointerType === "mouse");
      if (!allowRapidMouse && performance.now() < suppressNextCanvasPressUntil) { cancelCanvasPress(); return; }
      if (!press || press.held || activePointers.size !== 1 || event.pointerId !== press.pointerId
        || event.button !== press.button || event.target !== forceGraphInstance?.renderer().domElement) return;
      if (press.rapidInspectId && press.button === 0) {
        const rapidId = matchesRapidInspect(lastPinnedFile, { x: event.clientX, y: event.clientY, at: performance.now(), button: 0 });
        const holdAgain = lastPinnedFile?.holdAgain;
        lastPinnedFile = null;
        if (rapidId === press.rapidInspectId && (holdAgain || isRetainedFile(rapidId))) {
          const rapidNode = nodeCache.get(rapidId);
          if (rapidNode) {
            // The first of the two presses let this file go. They were meant as one, so it is held again as it was.
            if (holdAgain) { activeHopId = rapidId; holdAgain(); }
            (options.onInspectNode ?? options.onSelectNode)?.(rapidNode);
            syncInspectionAction();
            placedNames = "";
            refreshActionStrip();
            return;
          }
        }
      }
      // A press that the map began building under, or that was made while it built, does nothing.
      if (press.dropped || !pointerMay().press) return;
      // The sphere pressed is the one acted on: a settling layout can carry it a little way under a still pointer.
      if (press.peekFileId) {
        if (press.button === 2) {
          showPeekedFileActions(press.peekFileId, { x: event.clientX, y: event.clientY });
          return;
        }
        if (press.button === 0) {
          activatePeekedFile(press.peekFileId, press.peekSeedId ?? "", { x: event.clientX, y: event.clientY });
          return;
        }
        return;
      }
      const id = press.id;
      if (press.button === 2) {
        if (id) showActions(id, { x: event.clientX, y: event.clientY });
        return;
      }
      if (press.button !== 0) return;
      if (!id) {
        if (press.apertureExit && options.onExitToWorldMap) {
          const exitTarget = press.apertureExit;
          clearApertureHover();
          options.onExitToWorldMap(exitTarget);
          return;
        }
        setSelectedUnitFile(null);
        inspectedActionId = null; refreshActionStrip(); return;
      }
      const choices = press.choices?.filter(isDirectorySkin);
      if (choices && choices.length > 1 && choices.includes(id)) chooseDirectory(press, choices);
      else activateNode(id, { x: event.clientX, y: event.clientY });
    }, { signal });
    const finishPointer = (event: PointerEvent): void => {
      if (event.type === "lostpointercapture" && event.target !== forceGraphInstance?.renderer().domElement) return;
      const pointerActive = activePointers.has(event.pointerId) && lastReleasedPointerId !== event.pointerId;
      if (shouldClearLastPinnedOnPointerEnd(event.type, pointerActive)) lastPinnedFile = null;
      if (event.pointerType === "touch" || event.type === "pointercancel") { touching = false; releasePointerHover(); }
      if (pendingLabelPress?.gesture.pointerId === event.pointerId && event.type === "pointercancel") {
        pendingLabelPress.cancel();
        pendingLabelPress = null;
      }
      if (activeLabelRightPointer === event.pointerId) {
        activeLabelRightPointer = null;
        if (suppressLabelContextMenu) scheduleContextMenuSuppressionReset();
      }
      pointerCoords.delete(event.pointerId);
      if (pointerCoords.size < 2) touchMidStart = null;
      if (lastReleasedPointerId === event.pointerId) lastReleasedPointerId = null;
      if (!activePointers.delete(event.pointerId)) return;
      cancelPress();
      if (activePointers.size === 0) { draggingCamera = false; draggingNode = false; setCameraDragCursor(null); setNodeDragCursor(false); }
      refreshActionStrip();
    };
    window.addEventListener("pointerup", finishPointer, { signal });
    window.addEventListener("pointercancel", finishPointer, { signal });
    container.addEventListener("lostpointercapture", finishPointer, { signal });
    window.addEventListener("blur", cancelGesture, { signal });
    window.addEventListener("keydown", event => {
      if (event.key === "Escape") { lastPinnedFile = null; shellPicker?.close(); cancelPress(); }
    }, { signal });
    // A right press opens on release so a right drag can orbit/pan without opening a menu first.
    container.addEventListener("contextmenu", event => {
      event.preventDefault();
      if (activeLabelRightPointer !== null || suppressLabelContextMenu) return;
      const label = event.target instanceof Element ? event.target.closest<HTMLElement>(".force-graph-focus, .force-graph-label") : null;
      if (label?.dataset.nodeId) {
        const rect = label.getBoundingClientRect();
        showActions(label.dataset.nodeId, { x: rect.left + rect.width / 2, y: rect.bottom });
      }
    }, { signal });
    container.addEventListener("keydown", event => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target && (target.matches("input, textarea, select") || target.isContentEditable || target.closest('[role="menu"], [role="dialog"]'))) return;
      if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
        const targetLabel = event.target instanceof Element ? event.target.closest<HTMLElement>(".force-graph-focus, .force-graph-label") : null;
        const id = actionStrip?.contains(event.target as Node) ? actionTargetId : targetLabel ? targetLabel.dataset.nodeId : null;
        if (!id) return;
        event.preventDefault();
        event.stopPropagation();
        const rect = (event.target as HTMLElement).getBoundingClientRect();
        showActions(id, { x: rect.left + rect.width / 2, y: rect.bottom });
        return;
      }
      // Canvas-scoped keyboard orbit/pan/zoom/fit/path-step (WCAG 2.1.1 / 2.1.4 safe: active only inside #graph-svg focus).
      if (!active || event.ctrlKey || event.metaKey) return;
      if (event.altKey && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        if (options.getPath?.()?.length) {
          event.preventDefault();
          options.onStepPath?.(event.key === "ArrowLeft" ? -1 : 1);
        }
        return;
      }
      if (event.altKey) return;
      const onInteractiveControl = Boolean(target?.closest("button, a, [role='button'], [role='menuitem']"));
      const orbitStep = 0.14;
      const panStep = 90;
      switch (event.key) {
        case "ArrowLeft":
          event.preventDefault();
          if (event.shiftKey) panBy(panStep, 0);
          else orbitBy(-orbitStep, 0);
          return;
        case "ArrowRight":
          event.preventDefault();
          if (event.shiftKey) panBy(-panStep, 0);
          else orbitBy(orbitStep, 0);
          return;
        case "ArrowUp":
          event.preventDefault();
          if (event.shiftKey) panBy(0, panStep);
          else orbitBy(0, -orbitStep);
          return;
        case "ArrowDown":
          event.preventDefault();
          if (event.shiftKey) panBy(0, -panStep);
          else orbitBy(0, orbitStep);
          return;
        case "+":
        case "=":
          event.preventDefault();
          dollyBy(-140);
          return;
        case "-":
        case "_":
          event.preventDefault();
          dollyBy(140);
          return;
        case "[":
          if (options.getPath?.()?.length) {
            event.preventDefault();
            options.onStepPath?.(-1);
          }
          return;
        case "]":
          if (options.getPath?.()?.length) {
            event.preventDefault();
            options.onStepPath?.(1);
          }
          return;
        case "f":
        case "F":
          if (!onInteractiveControl) {
            event.preventDefault();
            fit();
          }
          return;
        case "a":
        case "A":
          if (!onInteractiveControl) { event.preventDefault(); orbitBy(-orbitStep, 0); }
          return;
        case "d":
        case "D":
          if (!onInteractiveControl) { event.preventDefault(); orbitBy(orbitStep, 0); }
          return;
        case "w":
        case "W":
          if (!onInteractiveControl) { event.preventDefault(); orbitBy(0, -orbitStep); }
          return;
        case "s":
        case "S":
          if (!onInteractiveControl) { event.preventDefault(); orbitBy(0, orbitStep); }
          return;
      }
    }, { signal });
    container.addEventListener("wheel", event => {
      if (!forceGraphInstance) return;
      lastPinnedFile = null;
      cancelPress();
      event.preventDefault(); event.stopPropagation();
      const wheelNow = performance.now();
      lastWheelAt = wheelNow;
      // Reset the 350 ms peek-wire hover dwell timer during active wheel zoom so stationary-cursor scrolling stays calm.
      if (hoveredUnitFile && !hoveredUnitFile.immediate) {
        hoveredUnitFile = { ...hoveredUnitFile, enteredAt: wheelNow };
      }
      syncPeekWires(wheelNow);
      const instance = forceGraphInstance;
      const camera = instance.camera();
      const controls = instance.controls() as { target: Vector3 };
      const previous = zoomMotion;
      const delta = wheelPixels(event.deltaY, event.deltaMode, container.clientHeight);
      if (delta > 0 || settledBy > 0) countPointerStill();
      const startCam = previous?.to ?? camera.position;
      const pivot = previous?.toTarget ?? controls.target;
      const rect = instance.renderer().domElement.getBoundingClientRect();
      const insideCanvas = rect.width > 0 && rect.height > 0
        && event.clientX >= rect.left && event.clientX <= rect.right
        && event.clientY >= rect.top && event.clientY <= rect.bottom;
      const focusedNode = wheelTracksFocus && focusedId ? nodeCache.get(focusedId) : null;
      const hasFocused = Boolean(focusedNode && Number.isFinite(focusedNode.x));

      let next: { camera: CameraPoint; target: CameraPoint };
      let nextCursor: { x: number; y: number; anchor: CameraPoint } | undefined;

      // Coming nearer to a file that is as large as a thing one can press leads on into it.
      if (delta < 0 && insideCanvas && options.onNearer) {
        const file = fileUnder(event.clientX, event.clientY);
        if (options.onNearer({ pixels: delta, nearness: nearness(), file: file && file.radius >= OPENS_PX ? file : null })) return;
      }

      if (delta < 0 && insideCanvas && camera instanceof PerspectiveCamera) {
        // Resolve what stands under the pointer so scrolling IN over an off-center shell or sphere glides both
        // camera and orbit target smoothly toward that world point instead of pushing it off-screen.
        const reused = previous?.cursor
          && Math.hypot(event.clientX - previous.cursor.x, event.clientY - previous.cursor.y) <= 4
          ? previous.cursor.anchor
          : undefined;
        let hoveredAnchor: CameraPoint | undefined;
        let hoveredTargetId: string | null = null;
        if (!reused) {
          const peekHit = peekingShells.size > 0 ? instance.unitFileAt(event.clientX, event.clientY, peekingShells) : undefined;
          if (peekHit) {
            const unit = instance.peekingUnitFiles(peekingShells).find(u => u.id === peekHit.id);
            if (unit && Number.isFinite(unit.x)) {
              hoveredAnchor = { x: unit.x, y: unit.y, z: unit.z };
              hoveredTargetId = unit.id;
            }
          }
          if (!hoveredAnchor) {
            const hitId = nodeAt(event.clientX, event.clientY) ?? null;
            if (hitId) {
              const hitNode = nodeCache.get(hitId);
              if (hitNode && Number.isFinite(hitNode.x) && Number.isFinite(hitNode.y) && Number.isFinite(hitNode.z)) {
                hoveredAnchor = { x: hitNode.x!, y: hitNode.y!, z: hitNode.z! };
                hoveredTargetId = hitId;
              }
            }
          }
        }
        const lockToFocused = hasFocused && !reused && (!hoveredTargetId || hoveredTargetId === focusedId);
        if (lockToFocused && focusedNode) {
          const point = { x: focusedNode.x!, y: focusedNode.y!, z: focusedNode.z! };
          next = wheelZoomCamera(startCam, pivot, point, delta);
        } else {
          wheelTracksFocus = false;
          if (reused) {
            const minTargetDistance = Math.max(12, camera.near * 10);
            next = wheelZoomCamera(startCam, pivot, reused, delta, { minDistance: 28, maxDistance: 20000, minTargetDistance });
            nextCursor = { x: event.clientX, y: event.clientY, anchor: reused };
          } else {
            const ndc = {
              x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
              y: -(((event.clientY - rect.top) / rect.height) * 2 - 1)
            };
            const virtualCam = camera.clone();
            virtualCam.position.set(startCam.x, startCam.y, startCam.z);
            virtualCam.lookAt(pivot.x, pivot.y, pivot.z);
            virtualCam.updateMatrixWorld();
            const anchor = cursorZoomPoint(virtualCam, pivot, ndc, hoveredAnchor);
            const zoomed = cursorWheelZoomCamera(virtualCam, pivot, ndc, delta, { depthAnchor: anchor });
            next = zoomed;
            nextCursor = { x: event.clientX, y: event.clientY, anchor: zoomed.anchor };
          }
        }
      } else {
        // Zooming out recedes smoothly along the camera-to-focus (when locked) or camera-to-orbit-pivot axis
        // so pulling back to the wider room never flings the orbit pivot sideways.
        const point = hasFocused && focusedNode
          ? { x: focusedNode.x!, y: focusedNode.y!, z: focusedNode.z! }
          : pivot;
        next = wheelZoomCamera(startCam, pivot, point, delta);
      }
      interrupt();
      zoomMotion = {
        started: performance.now(),
        from: camera.position.clone(),
        fromTarget: controls.target.clone(),
        to: next.camera,
        toTarget: next.target,
        ...(nextCursor ? { cursor: nextCursor } : null)
      };
    }, { passive: false, capture: true, signal });
    resizeObserver = new ResizeObserver(() => {
      pointerPickNeeded = true;
      labelSizes = new WeakMap();
      if (container.clientWidth && container.clientHeight) forceGraphInstance?.width(container.clientWidth).height(container.clientHeight);
    });
    resizeObserver.observe(container);
    focusSelection();
    if (!state.selectedNode || state.discovery) {
      if (!state.selectedNode && !state.discovery && scanRootFlowActive) {
        historyCameraIntent = "scope";
        fittingScope = false;
        wheelTracksFocus = false;
        following = true;
        focusMotion = null;
        subjectAnchor = null;
        zoomMotion = null;
      } else {
        fit();
      }
    }
    syncInspectionAction();
    refreshActionStrip();
    if (!preparing) setActive(true);
    updateBuilding(true);
  }

  /** Whether the picture is made while another view is shown. */
  let preparing = false;

  /**
   * The picture comes to rest unseen, so that whoever turns to it finds it standing (the owner, December 27). It takes
   * slices of the page's time and gives way between them. Its motion is the one a person would watch, tick for tick, but
   * for the pieces it enters in, one a tick as it does headlessly; and it is drawn twice, for what only a drawing builds.
   *
   * @param wanted whether it still is; @param pause how many milliseconds the page has for itself between two slices.
   * @returns how long the picture took to draw, in milliseconds; null where none came of it.
   */
  async function prepare(wanted: () => boolean, asking: (render: () => void) => void = run => run(), pause: () => number = () => 0): Promise<number | null> {
    const shown = (): number | null => active ? 0 : null;
    if (active || signal.aborted) return shown();
    const renderAside = (): void => { preparing = true; try { asking(render); } finally { preparing = false; } };
    renderAside();
    const going = (): boolean => wanted() && !active && !signal.aborted;
    while (going()) {
      const until = performance.now() + PREPARING_SLICE;
      let rests = false;
      while (!rests && performance.now() < until) {
        if (packing.size) { if (packBodies()) renderAside(); continue; }
        // Where nothing is to be drawn there is no picture.
        if (!forceGraphInstance) return null;
        if (simulationRunning) simulation.tick();
        spheresOnScreen = forceGraphInstance.graphData().nodes.length;
        grow();
        buildBodies();
        rests = !simulationRunning && !bodyWork.length && reveal.shown >= reveal.order.length;
      }
      if (rests) {
        forceGraphInstance!.setMembraneDeferred(false);
        await forceGraphInstance!.warm();
        if (!going()) break;
        forceGraphInstance!.draw(pictureRevision);
        standFramed();
        pictureChanged();
        await forceGraphInstance!.drawn();
        const drawing = performance.now();
        forceGraphInstance!.draw(pictureRevision);
        await forceGraphInstance!.drawn();
        ready = true;
        for (const resolve of readyWaiters.splice(0)) resolve();
        return performance.now() - drawing;
      }
      await new Promise(resolve => setTimeout(resolve, pause()));
    }
    return shown();
  }

  function standFramed(): void {
    if (!forceGraphInstance) return;
    leftCamera = null;
    userNavigatedCamera = false;
    settleIntoFrame();
    const was = active;
    active = true;
    // The second time for the turn that brings a wire out from behind a sphere, which is a flight of its own.
    for (let i = 0; i < 2 && following; i++) {
      const { x, y, z } = (forceGraphInstance.controls() as { target: CameraPoint }).target;
      focusMotion = { started: Number.NEGATIVE_INFINITY, camera: { ...forceGraphInstance.cameraPosition() }, target: { x, y, z } };
      framedPicture = "";
      updateFocus(performance.now());
    }
    active = was;
  }

  /** How near the camera stands, 1 where the view frames the picture. */
  function nearness(): number {
    const instance = forceGraphInstance;
    if (!instance || !Number.isFinite(peekArrivalDistance)) return 1;
    const { x, y, z } = zoomMotion?.to ?? instance.cameraPosition(), at = zoomMotion?.toTarget ?? (instance.controls() as { target: CameraPoint }).target;
    return Math.hypot(x - at.x, y - at.y, z - at.z) / peekArrivalDistance;
  }

  /** The file drawn at this point of the page, in the open or within a skin one has come near to, and how large and where it stands on the screen. */
  function fileUnder(clientX: number, clientY: number): { id: string; radius: number; at: { x: number; y: number } } | null {
    const instance = forceGraphInstance;
    if (!instance) return null;
    const { left, top } = instance.renderer().domElement.getBoundingClientRect(), onPage = (at: { x: number; y: number }): { x: number; y: number } => ({ x: left + at.x, y: top + at.y });
    const within = peekingShells.size > 0 ? instance.unitFileAt(clientX, clientY, peekingShells) : undefined;
    if (within) {
      const unit = instance.peekingUnitFiles(peekingShells).find(each => each.id === within.id), camera = instance.camera();
      if (!unit) return null;
      const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion), at = instance.graph2ScreenCoords(unit.x, unit.y, unit.z), edge = instance.graph2ScreenCoords(unit.x + right.x * unit.radius, unit.y + right.y * unit.radius, unit.z + right.z * unit.radius);
      return { id: unit.id, radius: Math.hypot(edge.x - at.x, edge.y - at.y), at: onPage(at) };
    }
    const id = nodeAt(clientX, clientY), node = id === undefined ? undefined : nodeCache.get(id);
    if (!node || node.directoryPath !== undefined || node.shellFiles !== undefined || isWrapped(node.id)) return null;
    return { id: node.id, radius: measureNodeRadiusPx(node) ?? 0, at: onPage(instance.graph2ScreenCoords(node.x!, node.y!, node.z!)) };
  }

  function wheelOn(pixels: number): void {
    const instance = forceGraphInstance;
    if (!instance || !pixels) return;
    const from = instance.cameraPosition(), { x, y, z } = (instance.controls() as { target: CameraPoint }).target, pivot = { x, y, z };
    interrupt();
    const next = wheelZoomCamera(from, pivot, pivot, pixels);
    zoomMotion = { started: performance.now(), from, fromTarget: pivot, to: next.camera, toTarget: next.target };
  }

  function captureScene(byHand = false): ForceScene {
    if (!forceGraphInstance) return { files: [], links: [] };
    const instance = forceGraphInstance;
    const camera = instance.camera();
    camera.lookAt((instance.controls() as { target: Vector3 }).target);
    camera.updateMatrixWorld();
    const rect = requireElement("graph-svg").getBoundingClientRect();
    const colorForNode = instance.nodeColor();
    const bodyStarted = performance.now();
    // Every group drawn closed: Structure's cells, and what stands for a folder's or a community's files in Flow.
    const closed = new Set([...cells.keys(), ...shells.keys(), ...communityShells.keys()]);
    const bodyCarriers = closed.size ? instance.captureBodies(closed) : null;
    if (closed.size) performance.measure("live-docs:capture-bodies", { start: bodyStarted });
    const changed = new Set(historyChanges?.changed ?? []), emphasis = historyChanges ? state.tuning.history.changeEmphasis : "none";
    const files = (instance.graphData().nodes).flatMap((node): SceneFile[] => {
      if (!Number.isFinite(node.x)) return [];
      const body = bodyCarriers?.get(node.id);
      if (body) return [{ id: node.id, folder: cells.get(node.id)?.directory ?? shells.get(node.id)?.directory, name: node.name, x: rect.left + body.x, y: rect.top + body.y,
        radius: Math.max(0, ...body.boundary.map(point => point.y)), color: activePalette().scene.skin, body }];
      if (closed.has(node.id)) return [];
      const point = new Vector3(node.x, node.y, node.z);
      const ndc = point.clone().project(camera);
      if (ndc.z < -1 || ndc.z > 1 || Math.abs(ndc.x) > 1.35 || Math.abs(ndc.y) > 1.35) return [];
      const viewDepth = -point.clone().applyMatrix4(camera.matrixWorldInverse).z;
      const center = instance.graph2ScreenCoords(point.x, point.y, point.z);
      const radius = spatialNodeRadius(node, state.tuning.forceGraph) * spatialSizeScale(instance.controls().target, camera, rect.height, state.tuning.forceGraph.nodeZoomResistance);
      const edge = point.clone().add(new Vector3(radius, 0, 0).applyQuaternion(camera.quaternion));
      const screenEdge = instance.graph2ScreenCoords(edge.x, edge.y, edge.z);
      const screenRadius = capturedSphereScreenRadius(viewDepth, radius, Math.abs(screenEdge.x - center.x), camera.near);
      if (screenRadius === null) return [];
      // A token carries its sphere's backing marks through the change of perspective (the trial of 2026-11-27).
      const backing = node.shellFiles === undefined ? backingOf(node, rimmed(changed.has(node.id), emphasis)) : undefined;
      return [{ id: node.id, name: node.name, x: rect.left + center.x, y: rect.top + center.y,
        radius: screenRadius, color: typeof colorForNode === "function" ? colorForNode(node) : activePalette().kind.other,
        ...(backing && (backing.rim || backing.rings.length) ? { backing } : null) }];
    });
    return { files, room: instance.captureRoom(rect, byHand), directoryRepresentatives: new Map(directoryRepresentatives), links: instance.captureLinks().map(link => ({ source: resolveLinkEndpoint(link.source as string | { id: string }), target: resolveLinkEndpoint(link.target as string | { id: string }) }))
      .filter(link => !shells.has(link.source) && !shells.has(link.target) && !communityShells.has(link.source) && !communityShells.has(link.target)) };
  }

  function setMoment(next: HistoryMoment | null, renames: Renames, energy?: number, changes: HistoryChanges | null = next): void {
    lastPinnedFile = null;
    const intent = historyCameraIntent;
    moment = next;
    historyChanges = changes;
    pendingRenames = composedRenames(pendingRenames, renames);
    pendingEnergy = energy;
    if (active && forceGraphInstance) render();
    if (intent) {
      following = true;
      fittingScope = intent === "scope";
      focusMotion = null;
      subjectAnchor = null;
    }
  }

  /**
   * Feed the picture today's graph cut to the files a scan has finished so far, or today's whole graph again (null):
   * a step of the scan trial, through the one update path at the tuning's energy. The camera keeps framing the growing
   * picture, as it keeps a Fit across the history's steps, until a hand takes it.
   */
  function setArrived(next: ExplorerGraphPayload | null): void {
    const intent = historyCameraIntent;
    arriving = next;
    if (active && forceGraphInstance) render();
    // A flight under way is left to end: begun again at every arrival, it would never leave its start.
    if (intent && !following) {
      following = true;
      fittingScope = intent === "scope";
      focusMotion = null;
      subjectAnchor = null;
    }
  }

  /**
   * The piece of the picture currently shown: the spheres that have entered, in the order the picture lists them, and
   * the wires among them. A sphere that was in the picture keeps its place; a new one starts beside what holds it, so
   * that the structure layout folds the network into the tree from where the eye left it and a born file does not fly
   * in from the origin.
   */
  function shownData(): ForceGraphData {
    const shown = new Set(reveal.order.slice(0, reveal.shown));
    const nodes = [...reveal.nodes.values()].filter(node => shown.has(node.id));
    const links = reveal.links.filter(link => shown.has(resolveLinkEndpoint(link.source)) && shown.has(resolveLinkEndpoint(link.target)));
    for (const link of links) {
      link.source = reveal.nodes.get(resolveLinkEndpoint(link.source))!;
      link.target = reveal.nodes.get(resolveLinkEndpoint(link.target))!;
    }
    // A file or shell a pop releases enters where the popped wrapper's packing held it (2026-11-05); one already on
    // screen keeps its place.
    for (const node of nodes) {
      const at = bornAt.get(node.id);
      if (!at || onScreenIds.has(node.id)) continue;
      node.x = at.x; node.y = at.y; node.z = at.z;
      bornAt.delete(node.id);
    }
    if (reveal.shown >= reveal.order.length) bornAt.clear();
    const spokes = spokesOf;
    const radiusOf = scanRootFlowActive
      ? (node: ForceGraphNode): number => Math.max(spatialNodeRadius(node, state.tuning.forceGraph), wrapperRoom.get(node.id) ?? 0)
      : undefined;
    for (const [id, start] of placeNewSpheres(nodes, links, state.tuning.forceGraph, state.spatialLayout, spokes ? child => spokes.get(child) : undefined, radiusOf)) {
      const node = reveal.nodes.get(id)!;
      node.x = start.x; node.y = start.y; node.z = start.z;
    }
    onScreenIds = new Set(nodes.map(node => node.id));
    return { nodes, links };
  }

  /**
   * Colour what each wrapped body shows within its skin, and its skin, by the step of the history shown (2026-11-11): a
   * change is shown at the innermost thing the picture draws for it (`bodyChanges`). A body is coloured again only when
   * what the step changes in it, the mode or the look does, so that a step recolours the bodies it or the step before
   * touched and nothing else: no packing, hull or list of units is built again, and the work is bounded by the units
   * drawn. A file the step deleted is shown in the body of the deepest directory drawn that held it, none when that is a
   * hub drawn as a sphere, which lights by its own emphasis (`deletionHomes`). What was asked about keeps its look within
   * a body as a sphere does (2026-11-19). A skin bursting open keeps what it carried
   * until it is gone. The page's timeline measures this as "live-docs:history-units".
   */
  function emphasizeBodies(nodes: readonly SpatialGraphNode[]): void {
    const changes = historyChanges, mode = changes ? state.tuning.history.changeEmphasis : "none";
    if (!changes || mode === "none") { emphasized = new Map(); return; }
    const started = performance.now();
    const look = state.tuning.forceGraph.groupWrappers;
    const homes = new Map<string, string | null>();
    for (const shell of shells.values()) homes.set(shell.directory, shell.id);
    for (const cell of cells.values()) homes.set(cell.directory, cell.id);
    if (state.spatialLayout === "structure") for (const node of nodes) {
      if (node.directoryPath !== undefined && scopeHops.has(node.id) && !homes.has(node.directoryPath)) homes.set(node.directoryPath, null);
    }
    const gone = deletionHomes(changes.deletedFiles, homes), changed = [...changes.changed];
    const next: typeof emphasized = new Map();
    let coloured = 0, units = 0;
    for (const id of wrapped.keys()) {
      const shape = shapeOf(id);
      if (!shape) continue;
      let members = bodyMembers.get(shape);
      if (!members) bodyMembers.set(shape, members = new Set(shape.members.map(member => member.id)));
      const base = plainUnitsOf(id), deleted = gone.get(id) ?? [];
      const touched = changed.filter(file => file !== id && members.has(file));
      const asked = [...askedAbout].filter(file => members.has(file));
      const key = JSON.stringify([mode, look, touched, deleted, asked]);
      const kept = emphasized.get(id);
      if (kept && kept.base === base && kept.key === key) { next.set(id, kept); continue; }
      // The cloud looks draw nothing within a skin, so the skin is the innermost thing drawn for every change in it.
      const where = bodyChanges(look === "skin" ? base ?? [] : [], members, id, touched, deleted, asked);
      next.set(id, { base, key, units: base && emphasizedUnits(base, where, mode), skin: emphasizedSkin(where, mode) });
      coloured++; units += base?.length ?? 0;
    }
    // A skin bursting open after its pop keeps the step it carried until it is gone.
    for (const id of bursts.keys()) if (!next.has(id) && emphasized.has(id)) next.set(id, emphasized.get(id)!);
    emphasized = next;
    performance.measure("live-docs:history-units", { start: started, detail: { bodies: wrapped.size, coloured, units } });
  }

  /** Pack the bodies the picture waits for, a bubble at a time, within a part of the frame and at least one a frame; whether all are packed. */
  function packBodies(budget = PACKING_BUDGET): boolean {
    const started = performance.now();
    for (const [key, steps] of packing) {
      for (;;) {
        const step = steps.next();
        if (step.done) { bodies.set(key, { shape: step.value }); packing.delete(key); break; }
        if (performance.now() - started >= budget) break;
      }
      if (performance.now() - started >= budget) break;
    }
    if (performance.now() > started) performance.measure("live-docs:body-packing", { start: started });
    return packing.size === 0;
  }

  /** Pack on in the next frame while the picture waits, and build the picture once every body it names is packed. */
  function packOn(): void {
    packingFrame = 0;
    if (!packing.size) return;
    if (!packBodies()) { packingFrame = requestAnimationFrame(packOn); return; }
    render();
    if (!packing.size && pendingReveal) { const ids = pendingReveal; pendingReveal = null; revealForTransition(ids); }
  }

  /** Stop the packing a picture waits for, when wrapping no longer asks for it. */
  function cancelPacking(): void {
    packing = new Map();
    pendingReveal = null;
    cancelAnimationFrame(packingFrame);
    packingFrame = 0;
  }

  /** Build the hulls waiting to be drawn, the smallest first, within a part of the frame and at least one a frame. */
  function buildBodies(budget = WRAPPER_BUDGET): void {
    if (!bodyWork.length) return;
    const started = performance.now();
    do {
      const body = bodies.get(bodyWork.shift()!);
      if (body && !body.hull) body.hull = wrapperHull(body.shape, body.shape.margin ?? 0);
    } while (bodyWork.length && performance.now() - started < budget);
    performance.measure("live-docs:wrapper-hulls", { start: started });
    // Bodies built for files or sizes no longer shown are let go once they outnumber those in use, but not while a picture
    // waits for its own, which are not yet in use.
    if (!packing.size && bodies.size > 64 + 4 * wrapped.size) {
      const used = new Set([...wrapped.values(), ...[...bursts.values()].map(burst => burst.key)]);
      for (const key of [...bodies.keys()]) if (!used.has(key)) bodies.delete(key);
    }
    refreshWrappers();
  }

  /**
   * Where the members of a wrapped body are born when it pops: its packing about the place it stood, at the packing's own
   * size, so that the files are not born on top of one another; an island's skin is drawn to fit its seed's room, a
   * directory shell's at the packing's size, so that its files and its subdirectories' shells stand where its skin showed
   * them (2026-11-06). Born at the size of the skin drawn smaller, the estate's pop of its portal took 19 s to fall still
   * (measured 2026-11-05).
   */
  function releaseAt(key: string, place: Placed, bubbleId: (directory: string) => string = shellId): void {
    const shape = bodies.get(key)?.shape;
    if (!shape) return;
    // Each bubble the skin showed is born as the body of its directory, at its place, its packing the bubble's own, taken
    // from the popped body's rather than packed again (2026-11-07, third round): a shell, or in the structure layout the
    // directory's hub drawn as a bubble.
    const release = releaseOf(shape, place, bubbleId);
    for (const [id, at] of release.born) bornAt.set(id, at);
    for (const [id, body] of release.bodies) releasedBodies.set(id, body);
  }

  /**
   * Pop a bubble of the structure layout (2026-11-07): its directory was opened, so its hub stands open with its files and
   * its subdirectories' bubbles, each born where the skin showed it, and its skin bursts where it stood. A render that
   * waits for other bodies to be packed asks again, and the release is the same; the burst begins once (`poppingCells`).
   */
  function popCell(id: string): void {
    const key = wrapped.get(id), node = nodeCache.get(id);
    if (key === undefined || !node || !Number.isFinite(node.x)) return;
    const place = { x: node.x!, y: node.y!, z: node.z! };
    releaseAt(key, place, directoryNodeId);
    if (!poppingCells.has(id)) burst(id, key, place);
    poppingCells.add(id);
  }

  /** A wrapper bursts open, a tenth larger and fading over a quarter of a second, but not under reduced motion. */
  function burst(id: string, key: string, place?: Placed): void {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) bursts.set(id, { started: null, key, fit: fitOf(id), place });
  }

  /**
   * Begin a wrapped group's pop (2026-11-05): the click that pins its seed bursts its wrapper, and the files that enter
   * fill the shape it held about the seed, which keeps its place.
   */
  function popWrapper(seed: string): void {
    const key = wrapped.get(seed), node = nodeCache.get(seed);
    if (key === undefined || !node || !Number.isFinite(node.x)) return;
    releaseAt(key, { x: node.x!, y: node.y!, z: node.z! });
    bornAt.delete(seed);
    burst(seed, key);
  }

  /**
   * Pop a directory shell open (2026-11-05): it bursts where it stood, its own files enter where its packing held them,
   * and the hidden files of each of its subdirectories become a shell of their own, born at their centroid there: a
   * balloon full of balloons. Its directory keeps a name a click on which wraps it again.
   */
  function popShell(directory: string): void {
    lastPinnedFile = null;
    const id = shellId(directory), key = wrapped.get(id), node = nodeCache.get(id);
    const skin = key === undefined ? undefined : bodies.get(key)?.shape.radius;
    if (skin !== undefined) poppedSkins.set(directory, skin);
    if (key !== undefined && node && Number.isFinite(node.x)) {
      const place = { x: node.x!, y: node.y!, z: node.z! };
      releaseAt(key, place);
      burst(id, key, place);
    }
    if (inPinned(directory)) pinnedPopped = poppedAfter(pinnedPopped, directory, true);
    else popped = poppedAfter(popped, directory, true);
    render();
    options.onPoppedChange?.(poppedGroups());
  }

  /** Wrap a popped directory's files again, with every directory popped beneath it. */
  function wrapShell(directory: string): void {
    lastPinnedFile = null;
    if (inPinned(directory)) pinnedPopped = poppedAfter(pinnedPopped, directory, false);
    else popped = poppedAfter(popped, directory, false);
    render();
    options.onPoppedChange?.(poppedGroups());
  }

  /** Pop an emergent community (or sub-community) shell open in place into its coarsened sub-clusters and wired files. */
  function popCommunity(id: string): void {
    lastPinnedFile = null;
    const key = wrapped.get(id), node = nodeCache.get(id);
    const skin = key === undefined ? undefined : bodies.get(key)?.shape.radius;
    if (skin !== undefined) poppedSkins.set(id, skin);
    if (key !== undefined && node && Number.isFinite(node.x)) {
      const place = { x: node.x!, y: node.y!, z: node.z! };
      releaseAt(key, place, subId => subId);
      burst(id, key, place);
    }
    poppedCommunities = new Set([...poppedCommunities, id]);
    render();
    options.onPoppedChange?.(poppedGroups());
  }

  /** Wrap a popped emergent community (and any sub-communities opened inside it) back into one shell. */
  function wrapCommunity(id: string): void {
    lastPinnedFile = null;
    const next = new Set(poppedCommunities);
    next.delete(id);
    const parent = macroCommunities.find(c => c.id === id);
    if (parent) for (const sub of parent.subCommunities) next.delete(sub.id);
    poppedCommunities = next;
    render();
    options.onPoppedChange?.(poppedGroups());
  }

  /** The directories and emergent communities popped open where the picture draws shells; none where it draws none. */
  function poppedGroups(): ReadonlySet<string> {
    if (!shelling()) return new Set();
    const dirs = pendingPopped !== null ? pendingPopped : poppedNow();
    const comms = pendingPoppedCommunities !== null ? pendingPoppedCommunities : poppedCommunities;
    return comms.size > 0 ? new Set([...dirs, ...comms]) : new Set(dirs);
  }

  /** Restore popped 3D directory bubbles and Flow communities from URL/history state; applied at the next render. */
  function setPoppedGroups(next: ReadonlySet<string>): void {
    const { directories, communities } = partitionPoppedEntries(next);
    popped = new Set();
    pinnedPopped = new Set();
    pendingPopped = directories.size > 0 ? directories : null;
    poppedCommunities = new Set();
    pendingPoppedCommunities = communities.size > 0 ? communities : null;
  }

  /** Keep only these pops, for Fold others away and Unpin others (2026-11-19); drawn at the next render. */
  function keepPoppedGroups(kept: ReadonlySet<string>): void {
    if (pendingPopped !== null) pendingPopped = new Set([...pendingPopped].filter(directory => kept.has(directory)));
    popped = new Set([...popped].filter(directory => kept.has(directory)));
    pinnedPopped = new Set([...pinnedPopped].filter(directory => kept.has(directory) || !inPinned(directory)));
  }

  /** The nearest popped directory a shown file stands inside, whose pop a menu can wrap again; null when none. */
  function groupHolding(nodeId: string): string | null {
    if (showingConnected) return null;
    const path = nodeCache.get(fileAt(nodeId) ?? nodeId)?.codeRelativePath;
    if (path === undefined) return null;
    const holding = [...poppedGroups()].filter(directory => !isCommunityShellId(directory) && under(path, directory));
    return holding.sort((a, b) => b.length - a.length)[0] ?? null;
  }

  /** Advance the wrappers bursting open; one that has burst is gone from the picture. */
  function advanceBursts(): void {
    if (!bursts.size) return;
    const now = performance.now(), reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let done = false;
    for (const [seed, burst] of bursts) {
      burst.started ??= now;
      if (burstProgress(now - burst.started, BURST.duration, reduced) >= 1) { bursts.delete(seed); done = true; }
    }
    if (done) refreshWrappers();
    else { styleWrappers(); pictureChanged(); }
  }

  /** Packing can still be displaying the previous layout, regardless of the previous node count. */
  function deferMembranes(): boolean {
    return packing.size > 0 || reveal.shown < reveal.order.length || (simulationRunning && reveal.order.length > 120);
  }

  /** Sync mode-symmetric 3D electron-density membrane context without forcing geometry rebuilds on pure hover/History changes. */
  function syncMembraneContext(): void {
    const instance = forceGraphInstance;
    if (!instance) return;
    const askedHubIds = new Set<string>();
    const considerHub = (id: string | null | undefined): void => {
      if (id && nodeCache.get(id)?.directoryPath !== undefined) askedHubIds.add(id);
    };
    for (const id of askedAbout) considerHub(id);
    considerHub(hoveredId);
    considerHub(state.selectedNode?.id);
    const directDeletedDirs = new Set<string>();
    if (historyChanges) {
      for (const path of historyChanges.deletedFiles) directDeletedDirs.add(parentDirectory(path));
    }
    instance.setMembraneContext({
      layout: state.spatialLayout,
      enabled: wrapping(),
      askedHubIds,
      directDeletedDirs,
      ...(nestedRepoDirs ? { doubleRuleDirs: nestedRepoDirs } : {})
    });
    instance.setMembraneDeferred(deferMembranes());
  }

  /**
   * Each wrapper's opacity, as its node's, a bursting one's growth and fading, the hovered or focused node's, for the rim,
   * and how each skin carries the step of the history shown.
   */
  function styleWrappers(): void {
    if (!forceGraphInstance) return;
    syncMembraneContext();
    const now = performance.now(), reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const burst = (seed: string): number => { const at = bursts.get(seed); return at ? burstProgress(now - (at.started ?? now), BURST.duration, reduced) : 0; };
    forceGraphInstance.wrapperStyle({
      alpha: seed => attentionAlpha(seed) * (1 - burst(seed)),
      scale: seed => fitOf(seed) * (1 + BURST.growth * burst(seed)),
      // The rim is the touched wrapper's own sign that it can be pressed, shown at once; else the rested or focused one's.
      hovered: [pointerHoverId, hoveredId].find(id => id !== null && isWrapped(id)) ?? null,
      popping: new Set(bursts.keys()),
      skin: skinOf
    });
  }

  /** Hand the renderer the wrappers drawn now, those bursting open among them, and restyle them and the key. */
  function refreshWrappers(): void {
    const instance = forceGraphInstance;
    if (!instance) return;
    syncMembraneContext();
    if (!wrapping() && !wrappersHanded && !bursts.size) return;
    const look = wrapping() ? state.tuning.forceGraph.groupWrappers : "off";
    wrappersHanded = look !== "off";
    instance.wrappers([...wrapped.keys(), ...[...bursts.keys()].filter(id => !wrapped.has(id))], hullOf, look, id => bursts.get(id)?.place, unitsOf);
    instance.invalidateAppearance();
    styleWrappers();
    drawLegend();
    pictureChanged();
  }

  /**
   * The next piece enters, once the last is on screen: a share more of the spheres, placed beside what holds them, and the
   * motion counts stillness afresh and runs on. A piece a frame, whatever the motion's ticks take: headlessly a piece
   * enters a tick, which is the same while a tick fits a frame, and at sizes where a tick spans frames the page's picture
   * is in sooner than the twin's while its motion catches up, paced within the frame's budget (2026-10-28).
   */
  function grow(): void {
    const instance = forceGraphInstance;
    if (!instance || !motion || reveal.shown >= reveal.order.length || spheresOnScreen !== reveal.shown) return;
    reveal.shown = nextRevealCount(reveal.shown, reveal.order.length, state.tuning.forceGraph.revealFrames);
    const shown = shownData();
    setPiece(shown);
    // At zero energy nothing moves, while the pieces still enter, placed, one a frame.
    motion.stir();
  }

  function revealForTransition(nodeIds: readonly string[]): void {
    if (!forceGraphInstance || !motion) return;
    // A perspective change into this view is playing: the map builds until it has and its spheres have entered.
    transitioning = true;
    updateBuilding(true);
    // A picture waiting for its bodies is not the one these files belong to; they are revealed once it is built.
    if (packing.size) { pendingReveal = nodeIds; return; }
    const next = revealCorresponding(reveal.order, reveal.shown, new Set(nodeIds.map(id => directoryRepresentatives.get(id) ?? id)));
    if (next.shown === reveal.shown) return;
    Object.assign(reveal, next);
    setPiece(shownData());
    motion.stir();
  }

  function settle(): void {
    if (forceGraphInstance) move(state.tuning.forceGraph.updateEnergy, "hold");
  }

  /** Apply one revealed piece to the force and the instance buffers without creating scene objects. */
  function setPiece(shown: ForceGraphData): void {
    // The motion holds a hand's or a plate's members in front of their hubs by lifts, as far as the piece shows them (2026-12-02).
    const spokes = spokesOf;
    heldLifts = spokes ? shown.nodes.flatMap(node => {
      const spoke = spokes.get(node.id);
      return spoke?.away !== undefined ? [{ member: node.id, hub: spoke.hub, away: spoke.away, at: spoke.at }] : [];
    }) : [];
    heldLinks = shown.links;
    simulation.nodes(shown.nodes);
    forceGraphInstance!.setData(shown);
    simulationRunning = strength > 0 && shown.nodes.length > 0;
    syncBusy();
  }

  /** Save the settled positions of the current `(scopeKey, filterKey)` so toggling a Display filter back restores them. */
  function captureFilterPose(): void {
    if (!forceGraphInstance || !lastScopeKey || !lastFilterKey || arriving || draggingNode) return;
    if (reveal.shown < reveal.order.length) return;
    const currentNodes = forceGraphInstance.graphData().nodes;
    if (currentNodes.length > 0 && currentNodes.every(node => Number.isFinite(node.x) && Number.isFinite(node.y) && Number.isFinite(node.z))) {
      filterPoseCache.set(lastScopeKey, lastFilterKey, currentNodes);
    }
  }

  /**
   * Begin a motion at this strength, held where the spheres stand or unfolding first, and run the engine until the motion
   * finds them still; at zero nothing moves and only the placed picture is drawn.
   */
  function move(at: number, start: MotionStart): void {
    const instance = forceGraphInstance;
    if (!instance || !motion) return;
    const container = requireElement("graph-svg");
    changingExtent = false;
    strength = at;
    if (!(at > 0) || !instance.graphData().nodes.length) {
      simulationRunning = false;
      syncBusy(container);
      return;
    }
    poseSettled = false;
    motion.wake(start);
    simulationRunning = true;
    container.setAttribute("aria-busy", "true");
  }

  function refreshConnections(): void {
    if (!forceGraphInstance) return;
    updateAttention();
    forceGraphInstance.invalidateAppearance();
    pictureChanged();
  }

  function dispose(): void {
    if (signal.aborted) return;
    lifetime.abort();
    stopPalette();
    resizeObserver?.disconnect();
    menuEpoch++;
    setActive(false);
    cancelPacking();
    window.clearTimeout(hideActionsTimer);
    // A cancelled arrival never became ready. Its continuations belong to the departing Explorer.
    readyWaiters.length = 0;
    forceGraphInstance?.dispose();
    forceGraphInstance = null;
    emptyHint.remove();
  }

  let glance: ((own: FloorSeen) => FloorSeen) | null = null, surrounded = false, groundOutside: string | null = null;
  /** How far one has stepped back from the room, 0 to 1. */
  let settledBy = 0;
  const setGroundOutside = (next: string | null): void => { groundOutside = next; forceGraphInstance?.setGroundOutside(next); };
  const floor = (): FloorSeen | null => forceGraphInstance?.floor() ?? null;
  const standAt = (seen: FloorSeen): void => { interrupt(); zoomMotion = null; forceGraphInstance?.standAt(seen); pictureChanged(); };
  // What is written beside the spheres follows the camera itself, and is put away while the room is seen otherwise.
  const setGlance = (next: typeof glance): void => { glance = next; forceGraphInstance?.setGlance(next); requireElement("graph-svg").toggleAttribute("data-glance", Boolean(next)); };
  const setSurrounded = (next: boolean, settled = 0, flat = false): void => {
    surrounded = next;
    forceGraphInstance?.setSurrounded(next);
    forceGraphInstance?.setSettled(settled, flat);
    settledBy = settled;
  };

  return { dispose, render, refreshConnections, setActive, floor, standAt, setGlance, setSurrounded, setGroundOutside, focusNode, lightNode, focusDirectory, fit, orbitBy, panBy, dollyBy, keepInspectionVisible, cameraRoom, getSubjectAnchor, placeSubjectAnchor, settleIntoFrame, arriveForLayout, captureScene, revealForTransition, prepare, standFramed, wheelOn, setMoment, setArrived, packing: () => packing.size > 0, settle, poppedGroups, setPoppedGroups, keepPoppedGroups, groupHolding, wrapGroup: wrapShell, whenReady: () => ready && !packing.size ? Promise.resolve() : new Promise(resolve => readyWaiters.push(resolve)) };
}
