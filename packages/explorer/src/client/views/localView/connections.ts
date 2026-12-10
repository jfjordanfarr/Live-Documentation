/**
 * Measures DOM anchor pins and renders all 2D Local Map SVG wires: threaded
 * symbol splines, bundle shared runs, self-loop and cycle laces, overview
 * gathered wires, closed-directory conduits, and Structure hover lines.
 *
 * Executes all geometry reads inside a single transform reset before writing
 * SVG updates, reuses existing path elements by key across animation frames,
 * and reports the count of backward-running connections for the 3D cue.
 */

import type { ExplorerGraphPayload, ExplorerNodePayload } from "../../../shared/types";
import { syncLocalGatheredLegend } from "../../panels/spatial-legend";
import type { BezierTuning, DirectionMarks, DirectoryLayout, ExplorerState, LocalMapTuning, MapReads } from "../../types";
import { computeSelfLoopStubs, DEFAULT_SELF_LOOP_PARAMS, type LaceEdges, type SelfLoopParams } from "../connection-geometry";
import { normalizeSymbolIdentifier } from "../symbolAnchors";
import { canThreadDuringMove, curveTo, LANE_MARGIN, routeBacktracks, threadedRoute, type Clearance, type Passage, type RoutePiece } from "./branch-routing";
import { edgeKey, isClosedDirectory, type BranchGraph } from "./branches";
import {
  computeDirectoryConduits,
  conduitDescription,
  conduitKey,
  conduitRoute,
  conduitStrokeWidth,
  visibleDirectoryConduits,
  type ConduitEndpointKind,
  type ConduitRect,
  type DirectoryConduit
} from "./directory-conduits";
import { isPairLine, linksOf } from "./directory-flow";
import { measureElementBounds, measureElementsBounds, withTransformReset } from "./layout-measure";
import { OVERVIEW_FILES_ATTRIBUTE, OVERVIEW_LINES_ATTRIBUTE } from "./overview-files";
import { effectiveReads, isMirrored, shownSpan, spanInLayout, type LayoutSpan } from "./reading-direction";
import { foldedCycleConnections, returningConnections, returnRoute, type LaidBox, type ReturningConnections } from "./returning-connections";
import type { LocalViewRuntime, WireLayer } from "./runtime";
import type { PathResult } from "./state";
import { attendConnections, registerWireRoute, releaseConnections, syncWireFlowPulses } from "./symbol-highlight";
import type { ColumnRole, LayoutExtents, LocalEdge } from "./types";
import { setAnswer, type WireAnswer } from "./wire-answers";
import { gatheredCount, gatheredDescription, gatheredWidth, gatherWires, NODE_HUB, ownWires, wireDescription } from "./wire-gathering";
import { markStrokes } from "./wire-marks";
import { runWords, wireWords } from "./wire-words";

/**
 * Ambient context required by {@link drawConnections} to measure DOM
 * anchors, read explorer state, and emit SVG paths.
 */
export interface ConnectionsContext {
  branches?: BranchGraph;
  runtime: LocalViewRuntime;
  state: ExplorerState;
  svgNamespace: string;
  getAnchor: (nodeId: string, columnRole: ColumnRole, direction: "inbound" | "outbound", symbol?: string) => HTMLElement | null;
  measureLayoutExtents: () => LayoutExtents | null;
  /** Receives layout extents measured inside the shared transform reset so callers avoid a second reset pass. */
  onLayoutExtents?: (extents: LayoutExtents | null) => void;
  /** Active FROM/TO path, used to focus directional flow pulses on consecutive path steps. */
  activePath?: PathResult | null;
  /** Full graph payload for aggregating closed-directory macro conduits. */
  graph?: ExplorerGraphPayload;
  /** Active display-filter predicate so macro conduits respect hidden tests/assets. */
  includeNode?: (node: ExplorerNodePayload) => boolean;
  /** Stable cache key describing active filter/pin/subject inclusion so conduit aggregation skips rescanning links on move frames. */
  includeSignature?: string;
  /** Currently hovered or keyboard-focused closed directory box path, or null. */
  hoveredClosedDirectory?: string | null;
  /** Effective 2D layout (`"structure"` or `"flow"`) from the controller. */
  effectiveLayout?: DirectoryLayout;
  /** Currently hovered or focused card ID when 2D Structure shows on-demand hover wires (pinned/selected scope). */
  structureHoverId?: string | null;
}

interface AnchorMeasurement {
  centerX: number;
  centerY: number;
  leftX: number;
  rightX: number;
  topY: number;
  bottomY: number;
  isSymbol: boolean;
  cardLeft: number;
  cardRight: number;
  columnPosition: "left" | "center" | "right";
  presence: number;
}

interface Point {
  x: number;
  y: number;
}

/**
 * Pin radius in CSS pixels (half of the 11.33px anchor width).
 * Paths stop one radius shy of the pin center so they don't overlap the circle.
 */
const PIN_RADIUS = 6;

/** The laces' shape from the Local Map's tuning: its three dials and the taper. */
function laceShape(tuning: Partial<LocalMapTuning> | undefined): SelfLoopParams {
  return {
    reach: tuning?.laceReach ?? DEFAULT_SELF_LOOP_PARAMS.reach,
    curlAmount: tuning?.laceCurl ?? DEFAULT_SELF_LOOP_PARAMS.curlAmount,
    baseWidth: tuning?.laceWidth ?? DEFAULT_SELF_LOOP_PARAMS.baseWidth,
    taper: tuning?.selfLoopTaper ?? DEFAULT_SELF_LOOP_PARAMS.taper
  };
}

/** The card edges a reference's laces are cut by, from the two pins' cards, in the overlay's frame. */
function cardEdgesOf(provider: AnchorMeasurement, consumer: AnchorMeasurement, bounds: { left: number }): LaceEdges {
  return { provider: provider.cardRight - bounds.left, consumer: consumer.cardLeft - bounds.left };
}

/** Measures layout extents using an already-reset container rect (mirrors `computeLayoutExtents`). */
function measureExtentsInReset(contentRoot: HTMLElement | null, containerRect: DOMRect): LayoutExtents | null {
  if (!contentRoot) return null;
  const trackedElements = contentRoot.querySelectorAll<HTMLElement>(
    ".layout-node, .layout-box, .node-card, .local-pass-through, .local-directory-closed, .local-directory-band, .local-directory-label"
  );
  const content = measureElementsBounds(trackedElements, containerRect);
  if (!content) return null;
  const focus = measureElementBounds(contentRoot.querySelector<HTMLElement>(".node-card.local-focus"), containerRect);
  return { content, focus };
}

/**
 * Draw every Local Map scope with the shared directory-aware router. The
 * wires' elements are kept by key across drawings and their geometry written
 * in place, so that a move, which draws every frame, measures the page and
 * writes each wire's shape and nothing else; an element whose wire the picture
 * no longer has leaves with its gradient (2026-10-16; the drawing of
 * 2026-10-07 built the SVG anew each frame and reconciled it by key, which
 * cost more than the measuring and the routing together).
 *
 * All DOM reads (extents, reading axis, column bounds, lanes, anchors, and
 * closed-directory conduit boxes/labels) run inside ONE single
 * `withTransformReset` before any DOM/SVG writes (2026-12-01), eliminating
 * repeated transform-reset and write-before-read reflows on every move frame.
 *
 * Returns, and writes on the overlay as `data-backward-connections`, how many connections the picture draws against
 * its left-to-right order: the returning references, as the cards' feet count them, each once, and the forward wires
 * whose route doubles back. The 3D button lights for that number (2026-11-15; until then only the doubling wires
 * counted, and the cycles' returns, the ordinary case, never lit it).
 */
export function drawConnections(context: ConnectionsContext): number {
  const { runtime, state, branches } = context;
  const pathPairs = activePathPairs(context.activePath);
  const conduitPlan = prepareDirectoryConduits(context);
  const structureHoverPlan = prepareStructureHoverWires(context);
  const isOverview = runtime.container.dataset.lod === "overview" || runtime.container.hasAttribute(OVERVIEW_LINES_ATTRIBUTE);

  // SINGLE DOM-READ PASS: all geometry reads execute inside one transform reset before any DOM/SVG writes.
  const measured = withTransformReset(runtime.container, containerRect => {
    const extents = measureExtentsInReset(runtime.contentRoot, containerRect);
    if (!extents) {
      return {
        extents: null as LayoutExtents | null,
        reading: null as PictureReading | null,
        lookup: null as ((anchor: HTMLElement | null) => AnchorMeasurement | null) | null,
        columnBounds: null as ColumnBoundsEntry[] | null,
        allColumnBounds: null as ColumnBoundsEntry[] | null,
        lanes: null as Map<string, { top: number; slots: number[]; presence: number }> | null,
        conduitBoxes: null as Array<[string, AnchorMeasurement]> | null,
        conduitPins: null as Map<string, MeasuredEntityPins> | null,
        conduitLabels: null as AnchorMeasurement[] | null,
        structureHoverCards: null as Array<[string, AnchorMeasurement]> | null,
        structureHoverClosed: null as AnchorMeasurement[] | null
      };
    }

    const reading = pictureReading(runtime, effectiveReads(state), containerRect);
    const { measure, lookup } = createAnchorMeasurer(runtime.container, reading, containerRect);

    const movingNow = runtime.contentRoot?.dataset.moving === "true";
    let columnBounds: ColumnBoundsEntry[] | null = null;
    let allColumnBounds: ColumnBoundsEntry[] | null = null;
    let lanes: Map<string, { top: number; slots: number[]; presence: number }> | null = null;
    if (branches) {
      // Each column's horizontal extent, from the wrappers of its items as the renderer placed them: a card's and a
      // closed directory's box alike, which has no pin to measure (2026-10-08). Leaving wrappers carry stale column
      // indices while fading out and are always excluded. During a layout move, retained column bounds exclude entering
      // wrappers so gliding cards' clearances never jump to destination x, while passage bounds include entering cards
      // so wires whose endpoints already clear a column thread cleanly through lanes without popping on the final frame.
      allColumnBounds = branches.columns.map((_, column) => {
        const wrappers = [...runtime.container.querySelectorAll<HTMLElement>(`.local-column[data-column="${column}"]`)]
          .filter(element => !element.dataset.leaving)
          .flatMap(element => { const m = measure(element); return m ? [m] : []; });
        return {
          left: wrappers.length ? Math.min(...wrappers.map(wrapper => wrapper.leftX)) : Infinity,
          right: wrappers.length ? Math.max(...wrappers.map(wrapper => wrapper.rightX)) : -Infinity,
          wrappers
        };
      });
      columnBounds = movingNow
        ? branches.columns.map((_, column) => {
          const wrappers = [...runtime.container.querySelectorAll<HTMLElement>(`.local-column[data-column="${column}"]`)]
            .filter(element => !element.dataset.leaving && !element.dataset.entering)
            .flatMap(element => { const m = measure(element); return m ? [m] : []; });
          return wrappers.length
            ? { left: Math.min(...wrappers.map(wrapper => wrapper.leftX)), right: Math.max(...wrappers.map(wrapper => wrapper.rightX)), wrappers }
            : allColumnBounds![column];
        })
        : allColumnBounds;
      // Each lane as the renderer placed it: its top, slot offsets, and opacity presence (entering lanes fade in).
      lanes = new Map<string, { top: number; slots: number[]; presence: number }>();
      runtime.container.querySelectorAll<HTMLElement>(".local-pass-through[data-lane]").forEach(element => {
        if (element.dataset.leaving) return;
        const m = measure(element);
        if (m) lanes!.set(element.dataset.lane!, { top: m.topY, slots: (element.dataset.slots ?? "").split(",").filter(Boolean).map(Number), presence: m.presence });
      });
      // Pre-measure every link endpoint (and every node hub in overview) inside the single reset pass.
      for (const edge of branches.subgraph.links) {
        measure(context.getAnchor(edge.targetId, "center", "outbound", edge.targetSymbol));
        measure(context.getAnchor(edge.sourceId, "center", "inbound", edge.sourceSymbol));
      }
      if (isOverview) {
        for (const node of branches.subgraph.nodes) {
          measure(context.getAnchor(node.id, "center", "outbound", NODE_HUB));
          measure(context.getAnchor(node.id, "center", "inbound", NODE_HUB));
        }
      }
    }

    let conduitBoxes: Array<[string, AnchorMeasurement]> | null = null;
    let conduitPins: Map<string, MeasuredEntityPins> | null = null;
    let conduitLabels: AnchorMeasurement[] | null = null;
    if (conduitPlan) {
      conduitBoxes = [];
      conduitPlan.closedBoxes.forEach((el, dir) => {
        const m = measure(el);
        if (m) conduitBoxes!.push([`dir:${dir}`, m]);
      });
      conduitPlan.openCards.forEach((el, id) => {
        const m = measure(el);
        if (m) conduitBoxes!.push([`file:${id}`, m]);
      });
      conduitPins = measureConduitPins(context, conduitPlan, measure);
      conduitLabels = [...runtime.container.querySelectorAll<HTMLElement>(".local-directory-label")]
        .flatMap(el => { const m = measure(el); return m ? [m] : []; });
    }

    let structureHoverCards: Array<[string, AnchorMeasurement]> | null = null;
    let structureHoverClosed: AnchorMeasurement[] | null = null;
    if (structureHoverPlan) {
      structureHoverCards = [];
      structureHoverPlan.cards.forEach((el, id) => {
        const m = measure(el);
        if (m) structureHoverCards!.push([id, m]);
      });
      structureHoverClosed = [...runtime.container.querySelectorAll<HTMLElement>(".local-directory-closed[data-directory]")]
        .flatMap(el => { const m = measure(el); return m ? [m] : []; });
      if (!conduitLabels) {
        conduitLabels = [...runtime.container.querySelectorAll<HTMLElement>(".local-directory-label")]
          .flatMap(el => { const m = measure(el); return m ? [m] : []; });
      }
    }

    return { extents, reading, lookup, columnBounds, allColumnBounds, lanes, conduitBoxes, conduitPins, conduitLabels, structureHoverCards, structureHoverClosed };
  });

  if (context.onLayoutExtents) {
    context.onLayoutExtents(measured.extents);
  } else {
    context.measureLayoutExtents();
  }

  // DOM/SVG WRITE PHASE: zero layout reads from here on.
  const layer = layerOf(runtime, context.svgNamespace);
  const seen = new Set<string>();
  let drawn = 0, doubling = 0, conduitsDrawn = 0, hoverWiresDrawn = 0;

  if (measured.extents && measured.reading && measured.lookup) {
    const { extents, reading, lookup, columnBounds, allColumnBounds, lanes, conduitBoxes, conduitPins, conduitLabels, structureHoverCards, structureHoverClosed } = measured;
    const shown = shownSpan({ start: extents.content.left, end: extents.content.right }, reading.axisInLayer, reading.mirrored);
    const bounds = { ...extents.content, left: shown.left, right: shown.right };
    if (branches || conduitPlan || structureHoverPlan) {
      runtime.overlay.style.transformOrigin = reading.mirrored ? `${reading.axisInLayer}px 0` : "";
      placeOverlay(layer, bounds);
    }
    if (branches && columnBounds && lanes) {
      const result = drawBranchWires(context, layer, seen, pathPairs, branches, bounds, columnBounds, allColumnBounds ?? columnBounds, lanes, lookup, isOverview);
      drawn = result.drawn;
      doubling = result.doubling;
    }
    if (conduitPlan && conduitBoxes && conduitLabels) {
      conduitsDrawn = writeDirectoryConduits(context, layer, conduitPlan, bounds, conduitBoxes, conduitLabels, conduitPins, columnBounds, lanes);
    } else {
      clearDirectoryConduits(layer, runtime.container);
    }
    if (structureHoverPlan && structureHoverCards && conduitLabels) {
      hoverWiresDrawn = writeStructureHoverWires(context, layer, structureHoverPlan, bounds, structureHoverCards, [...conduitLabels, ...(structureHoverClosed ?? [])]);
    } else {
      clearStructureHoverWires(layer);
    }
  } else {
    clearDirectoryConduits(layer, runtime.container);
    clearStructureHoverWires(layer);
  }

  for (const [key, element] of layer.elements) {
    if (seen.has(key)) continue;
    // A returning lace that leaves under the pointer or the focus puts out the connection it lit.
    if (element.classList.contains("returning")) releaseConnections(runtime.container, runtime.overlay, element);
    element.remove();
    layer.elements.delete(key);
    layer.gradients.get(key)?.remove();
    layer.gradients.delete(key);
  }
  layer.fileWiresDrawn = drawn;

  const backward = (branches ? settledReturning(context, branches).total : 0) + doubling;
  const foldedCycles = cachedFoldedCycleConnections(context);
  runtime.overlay.classList.toggle("path-active", pathPairs !== null);
  runtime.overlay.dataset.active = String(drawn > 0 || conduitsDrawn > 0 || hoverWiresDrawn > 0);
  syncLocalGatheredLegend();
  runtime.overlay.dataset.backwardConnections = String(backward);
  runtime.overlay.dataset.foldedCycleConnections = String(foldedCycles);
  runtime.overlay.dataset.unshownConnections = String(branches?.unshownConnections ?? 0);
  syncWireFlowPulses(runtime.overlay);
  return backward;
}

/**
 * Updates only the closed-directory macro conduits and their flow pulses (e.g. when hovering or
 * focusing a closed directory box) without re-measuring or redrawing file-to-file wires.
 */
export function refreshDirectoryConduits(context: ConnectionsContext): void {
  const existing = context.runtime.wires;
  if (!existing || existing.svg.parentNode !== context.runtime.overlay) {
    drawConnections(context);
    return;
  }
  const conduitPlan = prepareDirectoryConduits(context);
  if (!conduitPlan) {
    clearDirectoryConduits(existing, context.runtime.container);
    context.runtime.overlay.dataset.active = String(existing.fileWiresDrawn > 0);
    syncWireFlowPulses(context.runtime.overlay);
    return;
  }
  const { runtime, state, branches } = context;
  const measured = withTransformReset(runtime.container, containerRect => {
    const extents = measureExtentsInReset(runtime.contentRoot, containerRect);
    if (!extents) {
      return {
        extents: null as LayoutExtents | null,
        reading: null as PictureReading | null,
        boxes: [] as Array<[string, AnchorMeasurement]>,
        pins: null as Map<string, MeasuredEntityPins> | null,
        columnBounds: null as ColumnBoundsEntry[] | null,
        allColumnBounds: null as ColumnBoundsEntry[] | null,
        lanes: null as Map<string, { top: number; slots: number[]; presence: number }> | null,
        labels: [] as AnchorMeasurement[]
      };
    }
    const reading = pictureReading(runtime, effectiveReads(state), containerRect);
    const { measure } = createAnchorMeasurer(runtime.container, reading, containerRect);
    const boxes: Array<[string, AnchorMeasurement]> = [];
    conduitPlan.closedBoxes.forEach((el, dir) => {
      const m = measure(el);
      if (m) boxes.push([`dir:${dir}`, m]);
    });
    conduitPlan.openCards.forEach((el, id) => {
      const m = measure(el);
      if (m) boxes.push([`file:${id}`, m]);
    });
    const pins = measureConduitPins(context, conduitPlan, measure);
    let columnBounds: ColumnBoundsEntry[] | null = null;
    let lanes: Map<string, { top: number; slots: number[]; presence: number }> | null = null;
    if (branches) {
      columnBounds = branches.columns.map((_, column) => {
        const wrappers = [...runtime.container.querySelectorAll<HTMLElement>(`.local-column[data-column="${column}"]`)]
          .filter(element => !element.dataset.leaving)
          .flatMap(element => { const m = measure(element); return m ? [m] : []; });
        return { left: Math.min(...wrappers.map(wrapper => wrapper.leftX)), right: Math.max(...wrappers.map(wrapper => wrapper.rightX)), wrappers };
      });
      lanes = new Map<string, { top: number; slots: number[]; presence: number }>();
      runtime.container.querySelectorAll<HTMLElement>(".local-pass-through[data-lane]").forEach(element => {
        if (element.dataset.leaving) return;
        const m = measure(element);
        if (m) lanes!.set(element.dataset.lane!, { top: m.topY, slots: (element.dataset.slots ?? "").split(",").filter(Boolean).map(Number), presence: m.presence });
      });
    }
    const labels = [...runtime.container.querySelectorAll<HTMLElement>(".local-directory-label")]
      .flatMap(el => { const m = measure(el); return m ? [m] : []; });
    return { extents, reading, boxes, pins, columnBounds, lanes, labels };
  });
  if (context.onLayoutExtents) {
    context.onLayoutExtents(measured.extents);
  } else {
    context.measureLayoutExtents();
  }
  if (!measured.extents || !measured.reading) {
    clearDirectoryConduits(existing, runtime.container);
    runtime.overlay.dataset.active = String(existing.fileWiresDrawn > 0);
    syncWireFlowPulses(runtime.overlay);
    return;
  }
  const shownExtents = shownSpan({ start: measured.extents.content.left, end: measured.extents.content.right }, measured.reading.axisInLayer, measured.reading.mirrored);
  const bounds = { ...measured.extents.content, left: shownExtents.left, right: shownExtents.right };
  runtime.overlay.style.transformOrigin = measured.reading.mirrored ? `${measured.reading.axisInLayer}px 0` : "";
  placeOverlay(existing, bounds);
  const conduitsDrawn = writeDirectoryConduits(context, existing, conduitPlan, bounds, measured.boxes, measured.labels, measured.pins, measured.columnBounds, measured.lanes);
  runtime.overlay.dataset.active = String(existing.fileWiresDrawn > 0 || conduitsDrawn > 0);
  syncWireFlowPulses(runtime.overlay);
}

/** Directed pairs of consecutive hops in an active FROM/TO path, or null outside path mode. */
function activePathPairs(path: PathResult | null | undefined): Set<string> | null {
  if (!path || path.nodeIds.length < 2) return null;
  const pairs = new Set<string>();
  for (let i = 0; i < path.nodeIds.length - 1; i++) {
    const a = path.nodeIds[i];
    const b = path.nodeIds[i + 1];
    pairs.add(`${a}\0${b}`);
    pairs.add(`${b}\0${a}`);
  }
  return pairs;
}

/**
 * Whether the picture draws a reference: both of its rows disclosed, neither hidden by the picture's disclosure. A row
 * keeps its disclosure at every look, laid out or not, so the answer is the same at reading, connections and overview,
 * and with files only (2026-11-15). The card's foot asks it before the picture is placed, the drawing at every frame.
 */
export function drawsReference(getAnchor: ConnectionsContext["getAnchor"], edge: LocalEdge): boolean {
  const disclosed = (anchor: HTMLElement | null): boolean => !!anchor && !anchor.closest(".symbol-row.branch-symbol-hidden");
  return disclosed(getAnchor(edge.targetId, "center", "outbound", edge.targetSymbol)) && disclosed(getAnchor(edge.sourceId, "center", "inbound", edge.sourceSymbol));
}

/**
 * The returning references the picture draws at full presence, as the cards' feet count them: one still fading in or
 * out of a move does not count, as a forward wire that doubles back while it moves does not.
 */
function settledReturning(context: ConnectionsContext, branches: BranchGraph): ReturningConnections {
  const container = context.runtime.container;
  const settled = (anchor: HTMLElement | null): boolean => presenceOf(anchor, container) >= 1;
  return returningConnections(branches.subgraph.links, edge => branches.back.has(edgeKey(edge)), edge => drawsReference(context.getAnchor, edge)
    && settled(context.getAnchor(edge.targetId, "center", "outbound", edge.targetSymbol)) && settled(context.getAnchor(edge.sourceId, "center", "inbound", edge.sourceSymbol)));
}

/** How present an element is in a move's fade: the product of the opacities its ancestors were given, up to the container. */
function presenceOf(element: HTMLElement | null, container: HTMLElement): number {
  let presence = 1;
  for (let at: HTMLElement | null = element; at && at !== container; at = at.parentElement) {
    if (at.style.opacity !== "") presence *= Number(at.style.opacity);
  }
  return presence;
}

/** The overlay's one SVG, with the wires' elements by key, made at the first drawing and kept until the overlay is cleared. */
function layerOf(runtime: LocalViewRuntime, svgNamespace: string): WireLayer {
  const existing = runtime.wires;
  if (existing && existing.svg.parentNode === runtime.overlay) return existing;
  const svg = document.createElementNS(svgNamespace, "svg") as SVGSVGElement;
  svg.classList.add("connection-svg");
  svg.style.position = "absolute";
  svg.style.pointerEvents = "none";
  const defs = document.createElementNS(svgNamespace, "defs") as SVGDefsElement;
  const conduitsGroup = document.createElementNS(svgNamespace, "g") as SVGGElement;
  conduitsGroup.classList.add("directory-conduits-layer");
  conduitsGroup.setAttribute("aria-hidden", "true");
  const pulsesGroup = document.createElementNS(svgNamespace, "g") as SVGGElement;
  pulsesGroup.classList.add("wire-flow-pulses");
  pulsesGroup.setAttribute("aria-hidden", "true");
  svg.append(defs, conduitsGroup, pulsesGroup);
  runtime.overlay.replaceChildren(svg);
  runtime.wires = {
    svg,
    defs,
    conduitsGroup,
    pulsesGroup,
    elements: new Map(),
    conduitElements: new Map(),
    gradients: new Map(),
    gradientsMade: 0,
    fileWiresDrawn: 0
  };
  return runtime.wires;
}

/** Takes every wire off the overlay and forgets the layer; the next drawing makes a new one. */
export function clearConnections(runtime: LocalViewRuntime): void {
  runtime.overlay.replaceChildren();
  runtime.overlay.classList.remove("path-active");
  runtime.overlay.dataset.active = "false";
  syncLocalGatheredLegend();
  runtime.overlay.dataset.backwardConnections = "0";
  runtime.overlay.dataset.foldedCycleConnections = "0";
  runtime.overlay.dataset.unshownConnections = "0";
  runtime.wires = null;
}

/**
 * The element a key names, made by `create` when the key is new and placed before the pulse layer, or beneath all
 * file wires (after the macro-conduits group) when `beneath`; an element the layer has keeps its place and whatever
 * classes a hover gave it.
 */
function elementFor<T extends SVGElement>(layer: WireLayer, seen: Set<string>, key: string, create: () => T, beneath = false): T {
  let element = layer.elements.get(key) as T | undefined;
  if (!element) {
    element = create();
    element.dataset.connectionKey = key;
    if (beneath) layer.svg.insertBefore(element, layer.conduitsGroup.nextSibling);
    else layer.svg.insertBefore(element, layer.pulsesGroup);
    layer.elements.set(key, element);
  }
  seen.add(key);
  return element;
}

interface ColumnBoundsEntry {
  left: number;
  right: number;
  wrappers: AnchorMeasurement[];
}

/**
 * Returns `measure` (reads & caches element positions inside `withTransformReset`) and
 * `lookup` (pure O(1) cache lookup safe to call after the transform reset has ended,
 * guaranteeing zero DOM layout reads during the SVG write phase). Hidden elements
 * (`display: none` or collapsed) return zero-sized rects and are treated as unmeasurable.
 */
function createAnchorMeasurer(
  container: HTMLElement,
  reading: PictureReading,
  rootRect: DOMRect
): {
  measure: (anchor: HTMLElement | null) => AnchorMeasurement | null;
  lookup: (anchor: HTMLElement | null) => AnchorMeasurement | null;
} {
  const across = (rect: DOMRect): LayoutSpan => spanInLayout(rect, rootRect.left, reading.axis, 1, reading.mirrored);
  const positionCache = new Map<HTMLElement, AnchorMeasurement | null>();
  const cardRectCache = new Map<HTMLElement, DOMRect>();
  const measure = (anchor: HTMLElement | null): AnchorMeasurement | null => {
    if (!anchor) {
      return null;
    }
    if (positionCache.has(anchor)) {
      return positionCache.get(anchor) ?? null;
    }
    const rect = anchor.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      positionCache.set(anchor, null);
      return null;
    }
    const cardElem = anchor.closest(".node-card");
    let cardRect: DOMRect | null = null;
    if (cardElem instanceof HTMLElement) {
      cardRect = cardRectCache.get(cardElem) ?? null;
      if (!cardRect) {
        cardRect = cardElem.getBoundingClientRect();
        cardRectCache.set(cardElem, cardRect);
      }
    }
    const columnElem = anchor.closest(".local-column");
    let columnPosition: "left" | "center" | "right" = "center";
    const position = columnElem instanceof HTMLElement ? columnElem.dataset.position : undefined;
    if (position === "left" || position === "right" || position === "center") {
      columnPosition = position;
    }
    const presence = presenceOf(anchor, container);
    // Across is the layout's own, from its start to its end, whichever way the picture is drawn (reading-direction.ts):
    // "left" and "right" below are the layout's, which a mirrored picture shows the other way round.
    const own = across(rect), ofCard = cardRect ? across(cardRect) : own;
    const measurement: AnchorMeasurement = {
      centerX: (own.start + own.end) / 2,
      centerY: rect.top - rootRect.top + rect.height / 2,
      leftX: own.start,
      rightX: own.end,
      topY: rect.top - rootRect.top,
      bottomY: rect.bottom - rootRect.top,
      isSymbol: anchor.classList.contains("symbol-anchor"),
      cardLeft: ofCard.start,
      cardRight: ofCard.end,
      columnPosition,
      presence
    };
    positionCache.set(anchor, measurement);
    return measurement;
  };
  const lookup = (anchor: HTMLElement | null): AnchorMeasurement | null => (anchor ? positionCache.get(anchor) ?? null : null);
  return { measure, lookup };
}

/**
 * The point a wire meets a pin: one pin radius outside its centre, to the
 * right of an outbound pin (wires leave to the right) and to the left of an
 * inbound pin (wires arrive from the left), level with the pin.
 */
function offsetToEdge(anchor: AnchorMeasurement, pinDirection: "inbound" | "outbound"): Point {
  const offsetX = pinDirection === "outbound"
    ? anchor.centerX + PIN_RADIUS
    : anchor.centerX - PIN_RADIUS;
  return { x: offsetX, y: anchor.centerY };
}

/** Which way the picture reads, and the upright line a mirrored one is reflected about: on the page, and in the layer's own units. */
interface PictureReading { mirrored: boolean; axis: number; axisInLayer: number }

/**
 * Reads the reflection's axis from the page: the content root's own edge, which the stylesheet reflects it about. The
 * root's box lies to the right of that edge unmirrored and to its left mirrored. Read, as the anchors are, with the camera
 * at identity (createAnchorMeasurer).
 */
function pictureReading(runtime: LocalViewRuntime, reads: MapReads, containerRect: DOMRect): PictureReading {
  const mirrored = isMirrored(reads), root = runtime.contentRoot;
  if (!mirrored || !root) return { mirrored: false, axis: 0, axisInLayer: 0 };
  const axis = root.getBoundingClientRect().right;
  return { mirrored, axis, axisInLayer: axis - containerRect.left };
}

/** Sizes and places the layer's SVG over the content bounds. */
function placeOverlay(layer: WireLayer, bounds: { left: number; top: number; width: number; height: number }): void {
  const width = Math.max(bounds.width, 1);
  const height = Math.max(bounds.height, 1);
  const { svg } = layer;
  svg.setAttribute("width", `${width}`);
  svg.setAttribute("height", `${height}`);
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.style.left = `${bounds.left}px`;
  svg.style.top = `${bounds.top}px`;
  svg.style.width = `${width}px`;
  svg.style.height = `${height}px`;
}

/**
 * Draws a wire between two pins: the path kept by its key, the gradient with it; returns the gradient's id for a bundle's
 * run. A forward wire whose drawn route doubles back, which the 3D button's cue counts, is marked `doubling`, and the
 * stylesheet draws it in the cue's colour (2026-11-19), so that what the button counts can be found on the map.
 */
function drawWire(
  layer: WireLayer,
  seen: Set<string>,
  source: Point,
  target: Point,
  renderDirection: "inbound" | "outbound",
  edge: LocalEdge,
  svgNamespace: string,
  tuning: BezierTuning,
  routedPath?: string,
  extraClass?: string,
  presence = 1,
  doubling = false,
  pathWire = false
): string {
  const key = JSON.stringify([edgeKey(edge), extraClass ?? "wire"]);
  const gradientId = gradientFor(layer, key, source, target, svgNamespace);
  const path = elementFor(layer, seen, key, () => {
    const made = document.createElementNS(svgNamespace, "path") as SVGPathElement;
    made.classList.add("connection-path", renderDirection);
    if (extraClass) made.classList.add(extraClass);
    made.setAttribute("stroke", `url(#${gradientId})`);
    made.dataset.kind = edge.kind;
    // Normalize symbols for consistent selector matching (fixes duplicate edge format mismatch)
    made.dataset.sourceSymbol = normalizeSymbolIdentifier(edge.sourceSymbol) ?? "";
    made.dataset.targetSymbol = normalizeSymbolIdentifier(edge.targetSymbol) ?? "";
    made.dataset.sourceId = edge.sourceId;
    made.dataset.targetId = edge.targetId;
    return made;
  });
  const baseD = routedPath ?? `M ${source.x} ${source.y} ${curveTo(source, target, tuning)}`;
  path.setAttribute("d", baseD);
  registerWireRoute(path, baseD);
  path.style.strokeOpacity = String(presence);
  path.classList.toggle("doubling", doubling);
  if (pathWire) path.dataset.pathWire = "true";
  else delete path.dataset.pathWire;
  return gradientId;
}

/**
 * What a drawn wire takes beside its stroke under the two wire trials of 2026-11-21: with Wire Answers on, its band, an
 * undrawn stroke along the same route that takes the pointer and the keyboard's focus (never a stop of Tab) and carries
 * its answer and its spoken name (wire-answers.ts); and under Direction Marks, its chevrons, written into its own path
 * after the band has its route, so that they take its colour at their point, its opacity and its fading.
 */
function attendWire(layer: WireLayer, seen: Set<string>, wireKey: string, ends: { providerId: string; consumerId?: string; from: Point; to: Point },
  answer: WireAnswer | null, marks: DirectionMarks, svgNamespace: string, bandClass?: string, moving = false): void {
  const wire = layer.elements.get(wireKey) as SVGPathElement | undefined;
  if (!wire) return;
  if (answer) {
    const bandKey = JSON.stringify([wireKey, "band"]);
    if (moving) {
      if (layer.elements.has(bandKey)) seen.add(bandKey);
    } else {
      const band = elementFor(layer, seen, bandKey, () => {
        const made = document.createElementNS(svgNamespace, "path") as SVGPathElement;
        made.classList.add("wire-band");
        if (bandClass) made.classList.add(bandClass);
        made.setAttribute("tabindex", "-1");
        made.setAttribute("role", "img");
        return made;
      });
      const d = wire.getAttribute("d") ?? "";
      if (band.getAttribute("d") !== d) band.setAttribute("d", d);
      band.style.setProperty("--wire-width", wire.style.strokeWidth || "2.2px");
      band.dataset.targetId = ends.providerId;
      if (ends.consumerId) band.dataset.sourceId = ends.consumerId;
      band.dataset.fromY = String(Math.round(ends.from.y));
      band.dataset.toY = String(Math.round(ends.to.y));
      setAnswer(band, answer);
    }
  }
  if (marks !== "none") markWire(wire, marks);
}

/** Writes a wire's chevrons into its path, where `markStations` stands them, pointing along it or against it. */
function markWire(path: SVGPathElement, marks: Exclude<DirectionMarks, "none">): void {
  const d = path.getAttribute("d") ?? "";
  const strokes = markStrokes(d, parseFloat(path.style.strokeWidth) || 2.2, marks === "against");
  if (strokes) path.setAttribute("d", `${d} ${strokes}`);
}

/**
 * A wire's gradient, from the offering side's colour at `source` to the using side's colour at `target`, in the overlay's
 * own coordinates: the first and last tenth pure, the transition between. The colours are the palette's two roles, which
 * the legend's sample reads too. Kept with the wire by its key; each drawing moves it to the wire's ends.
 */
function gradientFor(layer: WireLayer, key: string, source: Point, target: Point, svgNamespace: string): string {
  let gradient = layer.gradients.get(key);
  if (!gradient) {
    gradient = document.createElementNS(svgNamespace, "linearGradient") as SVGLinearGradientElement;
    gradient.id = `wire-gradient-${layer.gradientsMade++}`;
    gradient.setAttribute("gradientUnits", "userSpaceOnUse");
    // The roles' colours by their custom properties, so that a palette chosen later re-colours a kept gradient at once.
    for (const [offset, role] of [["0%", "offers"], ["10%", "offers"], ["90%", "uses"], ["100%", "uses"]] as const) {
      const stop = document.createElementNS(svgNamespace, "stop") as SVGStopElement;
      stop.setAttribute("offset", offset);
      stop.style.stopColor = `var(--role-${role})`;
      gradient.appendChild(stop);
    }
    layer.defs.appendChild(gradient);
    layer.gradients.set(key, gradient);
  }
  gradient.setAttribute("x1", String(source.x));
  gradient.setAttribute("y1", String(source.y));
  gradient.setAttribute("x2", String(target.x));
  gradient.setAttribute("y2", String(target.y));
  return gradient.id;
}

/**
 * A returning connection's laces, what the 3D button's cue counts (2026-11-19): their accessible name and tooltip, and
 * the connections a pointer or the keyboard on either lace keeps, with the map whose hover it applies.
 */
interface ReturnLaces {
  name: string;
  carries: readonly LocalEdge[];
  runtime: LocalViewRuntime;
}

/** What each returning lace keeps when pointed at, written at every drawing, since a lace's element outlives a drawing. */
const laceCarries = new WeakMap<SVGElement, readonly LocalEdge[]>();

/**
 * Draws a self-reference as the two laces of the French Corset, one at each
 * pin, from {@link computeSelfLoopStubs}: each leaves its pin, sweeps past
 * its card's edge, turns toward the other row and comes back to be cut by
 * that edge, as a wire passing behind the card would be. The laces of one
 * pin that turn the same way nest outward, so a row referred to from several
 * rows below shows as many laces; `ranks` counts them across one drawing.
 * Each lace is a filled polygon in its pin's colour, carrying the
 * reference's symbols for hover. A back reference between two cards gets
 * the same pair, each lace cut by its own card; since 2026-11-19 its laces
 * are drawn in the 3D button's cue colour, which counts them, are named by
 * their two ends with a tooltip of the same words, and keep the whole
 * connection, its two laces and its route, when pointed at or focused
 * (`returning`), so that the two curls are seen to be one connection.
 */
function drawLaces(
  layer: WireLayer,
  seen: Set<string>,
  source: Point,
  target: Point,
  cardEdges: LaceEdges,
  edge: LocalEdge,
  svgNamespace: string,
  shape: SelfLoopParams,
  ranks: Map<string, number>,
  presence: number,
  returning?: ReturnLaces
): void {
  const sourceSymbol = normalizeSymbolIdentifier(edge.sourceSymbol) ?? "";
  const targetSymbol = normalizeSymbolIdentifier(edge.targetSymbol) ?? "";
  const down = target.y >= source.y;
  const rank = (key: string): number => {
    const seenRanks = ranks.get(key) ?? 0;
    ranks.set(key, seenRanks + 1);
    return seenRanks;
  };
  const laces = computeSelfLoopStubs(source, target, cardEdges, shape, {
    provider: rank(`${edge.targetId}\0out\0${targetSymbol}\0${down ? "down" : "up"}`),
    consumer: rank(`${edge.sourceId}\0in\0${sourceSymbol}\0${down ? "up" : "down"}`)
  });
  for (const [points, color, role] of [[laces.providerPoints, "var(--role-offers)", "provider"], [laces.consumerPoints, "var(--role-uses)", "consumer"]] as const) {
    const polygon = elementFor(layer, seen, JSON.stringify([edgeKey(edge), role]), () => {
      const made = document.createElementNS(svgNamespace, "polygon") as SVGPolygonElement;
      // Inline, since the stylesheet's base rule gives every connection path no fill. A returning connection's laces
      // wear the cue's colour (a lace's key is its reference's, which returns at every drawing or at none).
      made.style.fill = returning ? "var(--signal-cue)" : color;
      made.style.stroke = "none";
      made.classList.add("connection-path", "self-loop", `self-loop-${role}`);
      made.dataset.kind = edge.kind;
      made.dataset.sourceId = edge.sourceId;
      made.dataset.targetId = edge.targetId;
      made.dataset.sourceSymbol = sourceSymbol;
      made.dataset.targetSymbol = targetSymbol;
      if (returning) attendReturning(made, returning.runtime, svgNamespace);
      return made;
    });
    polygon.setAttribute("points", points);
    polygon.style.fillOpacity = String(presence);
    if (returning) {
      laceCarries.set(polygon, returning.carries);
      polygon.setAttribute("aria-label", returning.name);
      polygon.querySelector("title")!.textContent = returning.name;
    }
  }
}

/**
 * A returning lace's part in the page, made once with its element: it takes the pointer and the keyboard's focus, and
 * either keeps the connections it carries and fades the rest, as a row's hover does; its name is an image's, and its
 * tooltip, the native one, shows the same words only once the pointer has rested on it.
 */
function attendReturning(lace: SVGElement, runtime: LocalViewRuntime, svgNamespace: string): void {
  lace.classList.add("returning");
  lace.setAttribute("role", "img");
  lace.setAttribute("tabindex", "0");
  lace.append(document.createElementNS(svgNamespace, "title"));
  attendConnections(lace, runtime.container, runtime.overlay, () => laceCarries.get(lace) ?? []);
}

/**
 * Writes every retained relationship from pre-measured layout geometry (zero DOM reads).
 * A reference between adjacent columns is the native curve; one that skips columns is
 * threaded through the lanes the order reserved for it, so it never reaches backward and
 * never enters a card; a reference that reads against the columns, a cycle's feedback, is
 * a pair of French Corset stubs at its pins with its full route drawn only on hover.
 */
function drawBranchWires(
  context: ConnectionsContext,
  layer: WireLayer,
  seen: Set<string>,
  pathPairs: ReadonlySet<string> | null,
  branches: BranchGraph,
  bounds: { left: number; top: number; right: number; bottom: number; width: number; height: number },
  columnBounds: readonly ColumnBoundsEntry[],
  passageColumnBounds: readonly ColumnBoundsEntry[],
  lanes: ReadonlyMap<string, { top: number; slots: number[]; presence: number }>,
  measure: (anchor: HTMLElement | null) => AnchorMeasurement | null,
  isOverview: boolean
): { drawn: number; doubling: number } {
  const { runtime, state } = context;
  const columnOf = new Map(branches.columns.flatMap((nodes, column) => nodes.map(node => [node.id, column] as const)));
  // Every box in the overlay's frame, which a returning connection's route passes over.
  const boxes: LaidBox[] = columnBounds.flatMap(column => column.wrappers.map(wrapper => ({
    left: wrapper.leftX - bounds.left, right: wrapper.rightX - bounds.left, top: wrapper.topY - bounds.top, bottom: wrapper.bottomY - bounds.top
  })));
  let drawn = 0, doubling = 0;
  const laceRanks = new Map<string, number>();
  const shape = laceShape(state.tuning.localMap);
  // The node-level hubs a wire of the band shown ends on, the only hubs drawn (2026-11-06): a hub counts only once both
  // of its wire's ends have a box, the wire then being drawn.
  const hubsEnding = new Set<HTMLElement>();
  const wireEnds: WireEnds = (providerId, providerSymbol, consumerId, consumerSymbol) => {
    const providerAnchor = context.getAnchor(providerId, "center", "outbound", providerSymbol);
    const consumerAnchor = context.getAnchor(consumerId, "center", "inbound", consumerSymbol);
    const provider = measure(providerAnchor), consumer = measure(consumerAnchor);
    if (!provider || !consumer) return null;
    for (const anchor of [providerAnchor!, consumerAnchor!]) if (anchor.classList.contains("hub")) hubsEnding.add(anchor);
    return { provider, consumer };
  };
  // While cards tween from an old arrangement (such as 2D Structure's folder grid) into a new Flow pose (`data-moving="true"`),
  // forward wires temporarily cross mid-flight; never paint them amber (`.doubling`) or count them as backward until the move settles (2026-12-05).
  const moving = runtime.contentRoot?.dataset.moving === "true";
  // Where a wire leaves its offering column and enters its using column: their extents widened by the lane margin, as
  // a passage is, so that a pin standing short of its column's edge, in a narrower band's card, runs straight to the
  // gutter before its curve dives (2026-11-07).
  const clearance = (a: number, b: number): Clearance => ({
    leaving: columnBounds[a].right - bounds.left + LANE_MARGIN,
    arriving: columnBounds[b].left - bounds.left - LANE_MARGIN
  });
  // A wire that skips columns threads the lanes the order reserved for one of its member references, by that
  // reference's key; null when a passage is missing (or misaligned during an active move), and the wire falls back cleanly.
  const threadFor = (key: string, a: number, b: number, from: Point, to: Point): { d: string; pieces: RoutePiece[]; slots: string[]; lanePresence: number } | null => {
    if (b <= a + 1) return null;
    const passages: Passage[] = [];
    const slots: string[] = [];
    let lanePresence = 1;
    for (let column = a + 1; column < b; column++) {
      const passage = branches.order.passages.get(`${key}\0${column}`);
      const lane = passage ? lanes.get(passage.lane) : undefined;
      const slot = passage && lane ? lane.slots[passage.index] : undefined;
      const colBox = passageColumnBounds[column];
      if (!passage || !lane || slot === undefined || !Number.isFinite(colBox.left) || !Number.isFinite(colBox.right)) return null;
      passages.push({
        left: colBox.left - bounds.left - LANE_MARGIN,
        right: colBox.right - bounds.left + LANE_MARGIN,
        y: lane.top - bounds.top + slot
      });
      slots.push(`${passage.lane}\0${passage.index}`);
      lanePresence = Math.min(lanePresence, lane.presence);
    }
    const clear = clearance(a, b);
    if (moving) {
      // Wait until entering pass-through lanes have faded visibly into the scene before bending retained wires
      // around entering columns, and test actual pin positions so wires never bend through invisible space or backtrack.
      if (lanePresence < 0.45) return null;
      const clearAligned = canThreadDuringMove(from, to, passages, clear);
      const pinAligned = clearAligned || canThreadDuringMove(from, to, passages);
      if (!pinAligned) return null;
      const routed = threadedRoute(from, to, passages, state.tuning.bezier, clearAligned ? clear : undefined);
      if (routeBacktracks(routed.pieces, state.tuning.bezier)) return null;
      return { ...routed, slots, lanePresence };
    }
    return { ...threadedRoute(from, to, passages, state.tuning.bezier, clear), slots, lanePresence };
  };
  // A forward wire's route: through its lanes, or the one curve across the gutter; leaving and entering its columns straight either way.
  // During a layout move, fall back to a direct pin-to-pin curve whenever column clearances are unaligned so wires never
  // shoot horizontally into destination coordinates or backtrack across gliding card faces.
  const routeFor = (key: string, a: number, b: number, from: Point, to: Point): { d: string; pieces: RoutePiece[]; slots: string[]; lanePresence?: number } => {
    const threaded = threadFor(key, a, b, from, to);
    if (threaded) return threaded;
    const clear = clearance(a, b);
    if (moving) {
      if (canThreadDuringMove(from, to, [], clear)) {
        const direct = threadedRoute(from, to, [], state.tuning.bezier, clear);
        if (!routeBacktracks(direct.pieces, state.tuning.bezier)) return { ...direct, slots: [] };
      }
      return { d: `M ${from.x} ${from.y} ${curveTo(from, to, state.tuning.bezier)}`, pieces: [], slots: [] };
    }
    return { ...threadedRoute(from, to, [], state.tuning.bezier, clear), slots: [] };
  };
  const names = new Map(branches.subgraph.nodes.map(node => [node.id, node.name] as const));
  const nameOf = (nodeId: string): string => names.get(nodeId) ?? nodeId;
  const marks = state.tuning.localMap.directionMarks ?? "none";
  // The pairs' lines stand for the length of the move back in from files only (2026-11-13), as at the overview.
  if (isOverview) {
    const overview = drawOverviewWires(context, layer, seen, measure, bounds, columnOf, wireEnds, threadFor, routeFor, laceRanks, shape, nameOf, boxes, marks, pathPairs, moving);
    markHubs(runtime.container, hubsEnding);
    return overview;
  }
  // One shared run per lane slot: the curve into the lane and the run along it, from the first wire drawn through it.
  const runs = new Map<string, { curve: RoutePiece; lane: RoutePiece; gradient: string; members: number; presence: number; edges: readonly string[] }>();
  // A pair line's dress: its laces or its path marked gathered, as wide as its count, described by its two files;
  // a forward line's hit band carries its name instead of a native title.
  const dressLine = (edge: LocalEdge, role: string): void => {
    dressGathered(layer.elements.get(JSON.stringify([edgeKey(edge), role])), linksOf(edge), wireDescription(edge, nameOf), role !== "gathered");
  };
  branches.subgraph.links.forEach(edge => {
    const measured = wireEnds(edge.targetId, edge.targetSymbol, edge.sourceId, edge.sourceSymbol);
    if (!measured) return;
    const { provider, consumer } = measured;
    const presence = Math.min(provider.presence, consumer.presence);
    drawn++;
    const p = offsetToEdge(provider, "outbound"), q = offsetToEdge(consumer, "inbound");
    const from = { x: p.x - bounds.left, y: p.y - bounds.top };
    const to = { x: q.x - bounds.left, y: q.y - bounds.top };
    if (edge.sourceId === edge.targetId) {
      drawLaces(layer, seen, from, to, cardEdgesOf(provider, consumer, bounds), edge, context.svgNamespace, shape, laceRanks, presence);
      return;
    }
    const key = edgeKey(edge);
    const line = isPairLine(edge);
    const onActivePath = pathPairs !== null && pathPairs.has(`${edge.sourceId}\0${edge.targetId}`);
    if (branches.back.has(key)) {
      const returning = { name: wireDescription(edge, nameOf), carries: [edge], runtime };
      drawLaces(layer, seen, from, to, cardEdgesOf(provider, consumer, bounds), edge, context.svgNamespace, shape, laceRanks, presence, returning);
      drawWire(layer, seen, from, to, "outbound", edge, context.svgNamespace, state.tuning.bezier, returnRoute(from, to, boxes), "back-route", presence, false, onActivePath);
      if (line) {
        for (const role of ["provider", "consumer"]) layer.elements.get(JSON.stringify([key, role]))?.classList.add("gathered");
        dressLine(edge, "back-route");
      }
      return;
    }
    const a = columnOf.get(edge.targetId)!, b = columnOf.get(edge.sourceId)!;
    const routed = routeFor(key, a, b, from, to);
    const doubles = !moving && presence >= 1 && routeBacktracks(routed.pieces, state.tuning.bezier);
    if (doubles) doubling += linksOf(edge);
    const gradientId = drawWire(layer, seen, from, to, "outbound", edge, context.svgNamespace, state.tuning.bezier, routed.d, line ? "gathered" : undefined, presence, doubles, onActivePath);
    if (line) dressLine(edge, "gathered");
    attendWire(layer, seen, JSON.stringify([key, line ? "gathered" : "wire"]), { providerId: edge.targetId, consumerId: edge.sourceId, from, to },
      { words: wireWords([edge], nameOf), carries: [edge] }, marks, context.svgNamespace, undefined, moving);
    if (line) return;
    // The first wire drawn through a slot lends its run and its gradient to the bundle's shared run there.
    // Scale bundle-run opacity by the lane's own presence so entering lanes fade in smoothly rather than flashing early.
    const runPresence = presence * (routed.lanePresence ?? 1);
    routed.slots.forEach((slot, i) => {
      const existing = runs.get(slot);
      if (existing) { existing.presence = Math.max(existing.presence, runPresence); return; }
      const passage = branches.order.passages.get(`${key}\0${a + 1 + i}`)!;
      const edges = branches.order.lanes.get(passage.lane)?.bundles[passage.index]?.edges ?? [key];
      runs.set(slot, { curve: routed.pieces[2 * i], lane: routed.pieces[2 * i + 1], gradient: gradientId, members: edges.length, presence: runPresence, edges });
    });
  });
  // A bundle's shared run answers for all its wires, the offering and who uses it, since along it they lie on one
  // another and no pointer can tell them apart; its band stands above theirs.
  const byKey = runs.size ? new Map(branches.subgraph.links.map(edge => [edgeKey(edge), edge] as const)) : null;
  for (const [key, run] of runs) {
    if (run.members < 2) continue;
    drawBundleRun(layer, seen, run.curve, run.lane, run.gradient, run.members, context.svgNamespace, state.tuning.bezier, key, run.presence);
    const members = byKey ? run.edges.flatMap(member => byKey.get(member) ?? []) : [];
    if (members.length) {
      attendWire(layer, seen, JSON.stringify([key, "bundle"]), { providerId: members[0].targetId, from: run.curve.from, to: run.lane.to },
        { words: runWords(members, nameOf), carries: members }, "none", context.svgNamespace, "run-band", moving);
    }
  }
  markHubs(runtime.container, hubsEnding);
  return { drawn, doubling };
}

/**
 * The overview band's wires (2026-11-06, the far bands' second milestone): one gathered wire for each pair of files, each
 * way, from the offering card's node-level hub at its right edge to the using card's at its left, as wide as its count
 * says, carrying its two files and its count; and above them a pinned symbol's own wires, from its row's dots to the hubs
 * of the files at their far ends, or to a dot there when that symbol is pinned too. A pair whose references read against
 * the columns is drawn as the laces of a return at its hubs, its route shown on hover, as each of its references is at
 * the closer bands. The bundles' shared runs are not drawn: a gathered wire already says how many it carries. A forward
 * gathered wire whose route reads backward counts the references it carries as `doubling`, so that the 3D button's word
 * about backward wires in 2D stays at this band; a pinned symbol's own wire is counted among its gathered wire's. The
 * returning pairs are not counted here: {@link drawConnections} counts their references, the same at every look.
 */
function drawOverviewWires(
  context: ConnectionsContext,
  layer: WireLayer,
  seen: Set<string>,
  measure: (anchor: HTMLElement | null) => AnchorMeasurement | null,
  bounds: { left: number; top: number },
  columnOf: ReadonlyMap<string, number>,
  wireEnds: WireEnds,
  threadFor: (key: string, a: number, b: number, from: Point, to: Point) => { d: string; pieces: RoutePiece[] } | null,
  routeFor: (key: string, a: number, b: number, from: Point, to: Point) => { d: string; pieces: RoutePiece[] },
  laceRanks: Map<string, number>,
  shape: SelfLoopParams,
  nameOf: (nodeId: string) => string,
  boxes: readonly LaidBox[],
  marks: DirectionMarks,
  pathPairs: ReadonlySet<string> | null,
  moving: boolean
): { drawn: number; doubling: number } {
  const { branches, state, svgNamespace, runtime } = context;
  if (!branches) return { drawn: 0, doubling: 0 };
  // The references the closer bands draw, whose ends are laid out (a row the branch picture hides has none): a pair is
  // joined here exactly when a wire of the closer bands joins it, and its count is theirs.
  // With files only (2026-11-13) no row is laid out but one pinned by name: a reference counts where its rows are
  // disclosed, as the closer looks would draw it, and is gathered into its pair's line.
  const filesOnly = context.runtime.container.hasAttribute(OVERVIEW_FILES_ATTRIBUTE) || context.runtime.container.hasAttribute(OVERVIEW_LINES_ATTRIBUTE);
  const disclosed = (anchor: HTMLElement | null): boolean => !!anchor && !anchor.closest(".symbol-row.branch-symbol-hidden, .symbol-row.symbol-collapsed");
  const links = branches.subgraph.links.filter(edge => filesOnly
    ? disclosed(context.getAnchor(edge.targetId, "center", "outbound", edge.targetSymbol)) && disclosed(context.getAnchor(edge.sourceId, "center", "inbound", edge.sourceSymbol))
    : measure(context.getAnchor(edge.targetId, "center", "outbound", edge.targetSymbol))
      && measure(context.getAnchor(edge.sourceId, "center", "inbound", edge.sourceSymbol)));
  const isBack = (edge: LocalEdge): boolean => branches.back.has(edgeKey(edge));
  // A row stays drawn at the overview band only when its symbol is pinned by name (a whole-file pin is the file's):
  // a wire's end is its dot only there.
  const pinnedDot = (nodeId: string, direction: "inbound" | "outbound", symbol: string | undefined): boolean =>
    !!context.getAnchor(nodeId, "center", direction, symbol)?.closest(".symbol-row.symbol-pinned-named");
  const ends = (from: AnchorMeasurement, to: AnchorMeasurement): { from: Point; to: Point } => {
    const p = offsetToEdge(from, "outbound"), q = offsetToEdge(to, "inbound");
    return { from: { x: p.x - bounds.left, y: p.y - bounds.top }, to: { x: q.x - bounds.left, y: q.y - bounds.top } };
  };
  let drawn = 0, doubling = 0;
  // Every card's hubs and link endpoints were pre-measured inside drawConnections's single transform-reset pass.
  for (const wire of gatherWires(links, isBack)) {
    const measured = wireEnds(wire.providerId, NODE_HUB, wire.consumerId, NODE_HUB);
    if (!measured) continue;
    const { provider, consumer } = measured;
    drawn++;
    const presence = Math.min(provider.presence, consumer.presence);
    const { from, to } = ends(provider, consumer);
    // The gathered wire's identity: its pair, with the hubs for symbols, so that no reference's key can be the same.
    const gathered: LocalEdge = { sourceId: wire.consumerId, targetId: wire.providerId, sourceSymbol: NODE_HUB, targetSymbol: NODE_HUB, kind: wire.members[0].kind, direction: "outbound" };
    let path: SVGPathElement | undefined;
    const description = gatheredDescription(wire, nameOf);
    const onActivePath = pathPairs !== null && pathPairs.has(`${wire.consumerId}\0${wire.providerId}`);
    if (wire.back) {
      drawLaces(layer, seen, from, to, cardEdgesOf(provider, consumer, bounds), gathered, svgNamespace, shape, laceRanks, presence, { name: description, carries: wire.members, runtime });
      for (const role of ["provider", "consumer"]) layer.elements.get(JSON.stringify([edgeKey(gathered), role]))?.classList.add("gathered");
      drawWire(layer, seen, from, to, "outbound", gathered, svgNamespace, state.tuning.bezier, returnRoute(from, to, boxes), "back-route", presence, false, onActivePath);
      path = layer.elements.get(JSON.stringify([edgeKey(gathered), "back-route"])) as SVGPathElement | undefined;
    } else {
      const a = columnOf.get(wire.providerId)!, b = columnOf.get(wire.consumerId)!;
      // Through the lanes one of its references was given, where all of that reference's passages stand; else the one curve.
      const routed = wire.members.map(member => threadFor(edgeKey(member), a, b, from, to)).find(Boolean) ?? routeFor(edgeKey(wire.members[0]), a, b, from, to);
      const doubles = !moving && presence >= 1 && routeBacktracks(routed.pieces, state.tuning.bezier);
      if (doubles) doubling += gatheredCount(wire);
      drawWire(layer, seen, from, to, "outbound", gathered, svgNamespace, state.tuning.bezier, routed.d, "gathered", presence, doubles, onActivePath);
      path = layer.elements.get(JSON.stringify([edgeKey(gathered), "gathered"])) as SVGPathElement | undefined;
    }
    dressGathered(path, gatheredCount(wire), description, wire.back);
    if (!wire.back) {
      attendWire(layer, seen, JSON.stringify([edgeKey(gathered), "gathered"]), { providerId: wire.providerId, consumerId: wire.consumerId, from, to },
        { words: wireWords(wire.members, nameOf), carries: wire.members }, marks, svgNamespace, undefined, moving);
    }
  }
  // A pinned symbol's own wires, drawn after the gathered ones and so above them: with files only too (2026-11-15),
  // where a row pinned by name is the one row a card draws, since a pin is the person's own question. None while the
  // picture moves back in from files only, when the pairs' lines are still drawn and the growing cards' rows have none.
  const movingIn = context.runtime.container.hasAttribute(OVERVIEW_LINES_ATTRIBUTE);
  for (const edge of movingIn ? [] : ownWires(links, (nodeId, symbol, direction) => pinnedDot(nodeId, direction, symbol))) {
    const offers = pinnedDot(edge.targetId, "outbound", edge.targetSymbol), uses = pinnedDot(edge.sourceId, "inbound", edge.sourceSymbol);
    const measured = wireEnds(edge.targetId, offers ? edge.targetSymbol : NODE_HUB, edge.sourceId, uses ? edge.sourceSymbol : NODE_HUB);
    if (!measured) continue;
    const { provider, consumer } = measured;
    drawn++;
    const presence = Math.min(provider.presence, consumer.presence);
    const { from, to } = ends(provider, consumer);
    if (edge.sourceId === edge.targetId) {
      drawLaces(layer, seen, from, to, cardEdgesOf(provider, consumer, bounds), edge, svgNamespace, shape, laceRanks, presence);
      continue;
    }
    if (isBack(edge)) {
      drawLaces(layer, seen, from, to, cardEdgesOf(provider, consumer, bounds), edge, svgNamespace, shape, laceRanks, presence, { name: wireDescription(edge, nameOf), carries: [edge], runtime });
      drawWire(layer, seen, from, to, "outbound", edge, svgNamespace, state.tuning.bezier, returnRoute(from, to, boxes), "back-route", presence);
      continue;
    }
    const a = columnOf.get(edge.targetId)!, b = columnOf.get(edge.sourceId)!;
    const onActivePath = pathPairs !== null && pathPairs.has(`${edge.sourceId}\0${edge.targetId}`);
    drawWire(layer, seen, from, to, "outbound", edge, svgNamespace, state.tuning.bezier, routeFor(edgeKey(edge), a, b, from, to).d, "own", presence, false, onActivePath);
    attendWire(layer, seen, JSON.stringify([edgeKey(edge), "own"]), { providerId: edge.targetId, consumerId: edge.sourceId, from, to },
      { words: wireWords([edge], nameOf), carries: [edge] }, marks, svgNamespace, undefined, moving);
  }
  return { drawn, doubling };
}

/** Cached node lookup per graph so closed-directory conduit aggregation checks display filters in O(1). */
const graphNodesById = new WeakMap<ExplorerGraphPayload, Map<string, ExplorerNodePayload>>();

/** Cached folded-pin cycle count per graph so move and zoom frames skip rescanning graph links. */
const foldedCycleCache = new WeakMap<ExplorerGraphPayload, { key: string; count: number }>();

function cachedFoldedCycleConnections(context: ConnectionsContext): number {
  const { branches, graph, activePath } = context;
  if (activePath || !graph || !branches?.foldedAround?.size || branches.structure) return 0;
  const drawnFiles = new Set(branches.subgraph.nodes.filter(node => !isClosedDirectory(node)).map(node => node.id));
  const key = JSON.stringify([[...branches.foldedAround].sort(), [...drawnFiles].sort(), context.includeSignature ?? ""]);
  const cached = foldedCycleCache.get(graph);
  if (cached && cached.key === key) return cached.count;
  const nodesById = nodesByIdOf(graph);
  const include = context.includeNode
    ? (id: string): boolean => {
      const node = nodesById.get(id);
      return node ? context.includeNode!(node) : true;
    }
    : undefined;
  const count = foldedCycleConnections({
    foldedAround: branches.foldedAround,
    drawnFiles,
    links: graph.links,
    include
  });
  foldedCycleCache.set(graph, { key, count });
  return count;
}

function nodesByIdOf(graph: ExplorerGraphPayload): Map<string, ExplorerNodePayload> {
  let map = graphNodesById.get(graph);
  if (!map) {
    map = new Map(graph.nodes.map(node => [node.id, node] as const));
    graphNodesById.set(graph, map);
  }
  return map;
}

/** Removes all rendered closed-directory conduits, pin marks, and their gradients from the layer. */
function clearDirectoryConduits(layer: WireLayer, container?: HTMLElement): void {
  layer.conduitsGroup.classList.remove("conduit-hover-active");
  for (const [key, element] of layer.conduitElements) {
    element.remove();
    layer.conduitElements.delete(key);
    layer.gradients.get(key)?.remove();
    layer.gradients.delete(key);
  }
  if (container) {
    container.querySelectorAll<HTMLElement>(".symbol-anchor.hub.conduit-ends-pin").forEach(el => {
      el.classList.remove("conduit-ends-pin");
    });
  }
}

/** Cached conduit aggregations per graph, keyed by closed dirs, open cards, and filter signature (2026-12-01). */
const conduitCache = new WeakMap<ExplorerGraphPayload, Map<string, DirectoryConduit[]>>();
const MAX_CONDUIT_CACHE_ENTRIES = 32;

function cachedDirectoryConduits(
  graph: ExplorerGraphPayload,
  closedDirs: readonly string[],
  openCards: ReadonlySet<string>,
  includeNode: ((id: string) => boolean) | undefined,
  includeSignature: string | undefined
): DirectoryConduit[] {
  const canCache = !includeNode || includeSignature !== undefined;
  if (!canCache) {
    return computeDirectoryConduits(graph.links, closedDirs, openCards, { includeNode });
  }
  const closedKey = [...closedDirs].sort().join("\0");
  const openKey = [...openCards].sort().join("\0");
  const cacheKey = `${closedKey}\x01${openKey}\x01${includeSignature ?? ""}`;
  let byScope = conduitCache.get(graph);
  if (!byScope) {
    byScope = new Map();
    conduitCache.set(graph, byScope);
  }
  const hit = byScope.get(cacheKey);
  if (hit) return hit;
  const computed = computeDirectoryConduits(graph.links, closedDirs, openCards, { includeNode });
  if (byScope.size >= MAX_CONDUIT_CACHE_ENTRIES) {
    const oldest = byScope.keys().next().value;
    if (oldest !== undefined) byScope.delete(oldest);
  }
  byScope.set(cacheKey, computed);
  return computed;
}

interface MeasuredEntityPins {
  inbound?: AnchorMeasurement;
  outbound?: AnchorMeasurement;
  inboundEl?: HTMLElement;
  outboundEl?: HTMLElement;
}

interface PreparedDirectoryConduits {
  closedBoxes: Map<string, HTMLElement>;
  openCards: Map<string, HTMLElement>;
  nodesById: Map<string, ExplorerNodePayload>;
  shown: DirectoryConduit[];
  litKeys: Set<string>;
}

/** Measures inbound/outbound hub and hip pin anchors for every closed folder and open card inside one transform reset. */
function measureConduitPins(
  context: ConnectionsContext,
  plan: PreparedDirectoryConduits,
  measure: (anchor: HTMLElement | null) => AnchorMeasurement | null
): Map<string, MeasuredEntityPins> {
  const result = new Map<string, MeasuredEntityPins>();
  const record = (entityKey: string, id: string): void => {
    const inboundEl = context.getAnchor(id, "center", "inbound", NODE_HUB);
    const outboundEl = context.getAnchor(id, "center", "outbound", NODE_HUB);
    const inbound = measure(inboundEl) ?? undefined;
    const outbound = measure(outboundEl) ?? undefined;
    if (inbound || outbound) {
      result.set(entityKey, {
        inbound,
        outbound,
        inboundEl: inboundEl ?? undefined,
        outboundEl: outboundEl ?? undefined
      });
    }
  };
  plan.closedBoxes.forEach((_el, dir) => record(`dir:${dir}`, dir));
  plan.openCards.forEach((_el, id) => record(`file:${id}`, id));
  return result;
}

/**
 * Resolves which closed-directory conduits should be drawn (using the per-graph aggregation cache
 * so move frames never rescan all graph links). Returns null when zero conduits need drawing.
 */
function prepareDirectoryConduits(context: ConnectionsContext): PreparedDirectoryConduits | null {
  const { runtime, state, graph, activePath } = context;
  const hoveredDir = context.hoveredClosedDirectory ?? null;
  if (!graph || activePath) return null;

  const mode = (context.effectiveLayout ?? state.tuning.localMap.directoryLayout) === "structure" ? "grid" : "flow";
  // Under the hub trial a pinned file's conduits to the closed folders stand at rest (directory-conduits.ts), and so do
  // those of every file the picture folded around, the subject landed on among them (2026-12-04: a search's landing,
  // folded as a pin is, stood among its counted folders with no line to any).
  const resting = new Set(state.tuning.localMap.hubPins === "folders"
    ? [...(state.pins?.entries ?? []).map(pin => pin.nodeId), ...(context.branches?.foldedAround ?? [])] : []);
  // Folder Grid stays 100% calm at rest (0 conduits drawn) until a closed directory box is hovered/focused.
  if (mode === "grid" && !hoveredDir && !resting.size) return null;

  const closedBoxes = new Map<string, HTMLElement>();
  runtime.container.querySelectorAll<HTMLElement>(".local-directory-closed[data-directory]").forEach(el => {
    const dir = el.dataset.directory;
    if (dir) closedBoxes.set(dir, el);
  });
  if (!closedBoxes.size) return null;

  const openCards = new Map<string, HTMLElement>();
  runtime.container.querySelectorAll<HTMLElement>(".node-card[data-id]").forEach(el => {
    const id = el.dataset.id;
    if (id) openCards.set(id, el);
  });

  const nodesById = nodesByIdOf(graph);
  const includeNode = context.includeNode
    ? (id: string): boolean => {
      const node = nodesById.get(id);
      return node ? context.includeNode!(node) : true;
    }
    : undefined;

  const allConduits = cachedDirectoryConduits(
    graph,
    [...closedBoxes.keys()],
    new Set(openCards.keys()),
    includeNode,
    context.includeSignature
  );
  const includeOpenFileConduits = mode === "flow" && (state.openDirectories?.size ?? 0) > 0;
  const { shown, litKeys } = visibleDirectoryConduits(allConduits, mode, hoveredDir, resting, { includeOpenFileConduits });
  // When hovering a card in pinned 2D Structure, also illuminate any shown conduit touching that card so the reader sees
  // both its card-to-card wires and its connections into folded folders at once (2026-12-05).
  if (context.structureHoverId) {
    for (const conduit of shown) {
      if ((conduit.fromKind === "file" && conduit.fromId === context.structureHoverId)
        || (conduit.toKind === "file" && conduit.toId === context.structureHoverId)) {
        litKeys.add(conduitKey(conduit));
      }
    }
  }
  if (!shown.length) return null;

  return { closedBoxes, openCards, nodesById, shown, litKeys };
}

interface StructureHoverWireLayer {
  group: SVGGElement;
  elements: Map<string, SVGPathElement>;
}

const structureHoverLayers = new WeakMap<WireLayer, StructureHoverWireLayer>();

function structureHoverLayerOf(layer: WireLayer, svgNamespace: string): StructureHoverWireLayer {
  let own = structureHoverLayers.get(layer);
  if (!own) {
    const group = document.createElementNS(svgNamespace, "g") as SVGGElement;
    group.classList.add("structure-hover-wires-layer");
    group.setAttribute("aria-hidden", "true");
    layer.svg.insertBefore(group, layer.pulsesGroup);
    own = { group, elements: new Map() };
    structureHoverLayers.set(layer, own);
  }
  return own;
}

function clearStructureHoverWires(layer: WireLayer): void {
  const own = structureHoverLayers.get(layer);
  if (!own || !own.elements.size) return;
  for (const [key, element] of own.elements) {
    element.remove();
    own.elements.delete(key);
    layer.gradients.get(key)?.remove();
    layer.gradients.delete(key);
  }
}

interface PreparedStructureHoverWires {
  pairs: readonly LocalEdge[];
  cards: Map<string, HTMLElement>;
}

/**
 * Resolves on-demand card-to-card hover wires in 2D Structure when pins or a subject exist (2026-12-05):
 * zero wires at rest; hovering any card draws clean Offers → Uses wires only between that card and its
 * connected partners on screen, answering why pulled-in cards appear across directories without resting clutter.
 */
function prepareStructureHoverWires(context: ConnectionsContext): PreparedStructureHoverWires | null {
  const { branches, activePath, structureHoverId, runtime } = context;
  if (activePath || !branches?.structure || !structureHoverId || !branches.unshownPairs.length) return null;
  const pairs = branches.unshownPairs.filter(edge => edge.sourceId === structureHoverId || edge.targetId === structureHoverId);
  if (!pairs.length) return null;
  const cards = new Map<string, HTMLElement>();
  runtime.container.querySelectorAll<HTMLElement>(".node-card[data-id]").forEach(el => {
    const id = el.dataset.id;
    if (id) cards.set(id, el);
  });
  return cards.size ? { pairs, cards } : null;
}

/**
 * Routes an on-demand 2D Structure hover wire (`Offers` provider → `Uses` consumer) strictly through empty
 * column and row gutters so hovering a pinned hub card never slices horizontal lines across other cards' text
 * or directory labels (2026-12-05).
 */
function routeStructureHoverWire(
  fromRect: { left: number; top: number; right: number; bottom: number },
  toRect: { left: number; top: number; right: number; bottom: number },
  tuning: BezierTuning,
  options: { bidirectional: boolean; laneIndex: number; obstacles: ReadonlyArray<{ left: number; top: number; right: number; bottom: number }> }
): { d: string; from: Point; to: Point } {
  const { bidirectional, laneIndex, obstacles } = options;
  const fromMidY = (fromRect.top + fromRect.bottom) / 2;
  const toMidY = (toRect.top + toRect.bottom) / 2;
  const pad = 4;

  // Same column (horizontally overlapping): smooth gutter bow beside the column.
  const leftToRight = fromRect.right + 8 <= toRect.left;
  const rightToLeft = toRect.right + 8 <= fromRect.left;
  if (!leftToRight && !rightToLeft) {
    return conduitRoute(fromRect, toRect, tuning, { bidirectional, stackOffset: laneIndex, obstacles });
  }

  // Exit the edge facing the partner card so grid connections stay short and never loop over the card itself.
  const exitDir = leftToRight ? 1 : -1;
  const fromX = leftToRight ? fromRect.right + pad : fromRect.left - pad;
  const toX = leftToRight ? toRect.left - pad : toRect.right + pad;
  const spanLeft = Math.min(fromX, toX);
  const spanRight = Math.max(fromX, toX);
  const from: Point = { x: fromX, y: fromMidY };
  const to: Point = { x: toX, y: toMidY };

  // Adjacent / unobstructed span: smooth direct cubic Bézier curve.
  const minY = Math.min(fromMidY, toMidY) - 10;
  const maxY = Math.max(fromMidY, toMidY) + 10;
  const directBlocking = obstacles.filter(
    obs => obs.right > spanLeft - 2 && obs.left < spanRight + 2 && obs.bottom > minY && obs.top < maxY
  );
  if (!directBlocking.length && !bidirectional) {
    const dx = Math.abs(toX - fromX) * 0.45;
    return {
      d: `M ${fromX} ${fromMidY} C ${fromX + exitDir * dx} ${fromMidY} ${toX - exitDir * dx} ${toMidY} ${toX} ${toMidY}`,
      from,
      to
    };
  }

  // Find every empty horizontal corridor across [spanLeft, spanRight] clear of all non-endpoint cards & labels.
  const margin = 4;
  const occupied = obstacles
    .filter(obs => obs.right > spanLeft - 2 && obs.left < spanRight + 2)
    .map(obs => ({ top: obs.top - margin, bottom: obs.bottom + margin }))
    .sort((a, b) => a.top - b.top);
  const merged: Array<{ top: number; bottom: number }> = [];
  for (const seg of occupied) {
    const prev = merged.at(-1);
    if (prev && seg.top <= prev.bottom) prev.bottom = Math.max(prev.bottom, seg.bottom);
    else merged.push({ ...seg });
  }

  const corridors: Array<{ y: number; low: number; high: number }> = [];
  if (merged.length) {
    const above = merged[0].top - 10;
    corridors.push({ y: above, low: above - 14, high: merged[0].top - 2 });
    for (let i = 0; i < merged.length - 1; i++) {
      const low = merged[i].bottom + 2;
      const high = merged[i + 1].top - 2;
      if (high - low >= 4) corridors.push({ y: (low + high) / 2, low, high });
    }
    const below = merged[merged.length - 1].bottom + 10;
    corridors.push({ y: below, low: merged[merged.length - 1].bottom + 2, high: below + 14 });
  } else {
    const mid = (fromMidY + toMidY) / 2 + (bidirectional ? (exitDir > 0 ? -12 : 12) : 0);
    corridors.push({ y: mid, low: mid - 12, high: mid + 12 });
  }

  // Pick the corridor closest to the two cards' vertical centers (preferring slightly distinct lanes for parallel wires).
  const preferred = corridors.reduce((best, candidate) => {
    const cost = Math.abs(candidate.y - fromMidY) + Math.abs(candidate.y - toMidY);
    const bestCost = Math.abs(best.y - fromMidY) + Math.abs(best.y - toMidY);
    return cost < bestCost ? candidate : best;
  });
  const jitter = ((laneIndex % 5) - 2) * 3;
  const corridorY = Math.max(preferred.low, Math.min(preferred.high, preferred.y + jitter));

  // Route out into the adjacent empty column gutter, glide cleanly along corridorY, then turn into the target card.
  const gutterStep = 14 + (laneIndex % 4) * 5;
  const halfSpan = Math.max(12, Math.abs(toX - fromX) / 2 - 4);
  const offset = Math.min(gutterStep, halfSpan);
  const gx1 = fromX + exitDir * offset;
  const gx2 = toX - exitDir * offset;
  const r1 = Math.min(10, Math.abs(corridorY - fromMidY) / 2, offset / 2);
  const r2 = Math.min(10, Math.abs(toMidY - corridorY) / 2, offset / 2);
  const dirY1 = corridorY >= fromMidY ? 1 : -1;
  const dirY2 = toMidY >= corridorY ? 1 : -1;

  const d = [
    `M ${fromX} ${fromMidY}`,
    `L ${gx1 - exitDir * r1} ${fromMidY}`,
    `Q ${gx1} ${fromMidY} ${gx1} ${fromMidY + dirY1 * r1}`,
    `L ${gx1} ${corridorY - dirY1 * r1}`,
    `Q ${gx1} ${corridorY} ${gx1 + exitDir * r1} ${corridorY}`,
    `L ${gx2 - exitDir * r2} ${corridorY}`,
    `Q ${gx2} ${corridorY} ${gx2} ${corridorY + dirY2 * r2}`,
    `L ${gx2} ${toMidY - dirY2 * r2}`,
    `Q ${gx2} ${toMidY} ${gx2 + exitDir * r2} ${toMidY}`,
    `L ${toX} ${toMidY}`
  ].join(" ");

  return { d, from, to };
}

function writeStructureHoverWires(
  context: ConnectionsContext,
  layer: WireLayer,
  plan: PreparedStructureHoverWires,
  bounds: { left: number; top: number; width: number; height: number },
  measuredCards: ReadonlyArray<[string, AnchorMeasurement]>,
  labels: readonly AnchorMeasurement[]
): number {
  const { state, svgNamespace } = context;
  const own = structureHoverLayerOf(layer, svgNamespace);
  const rectByCard = new Map<string, { rect: { left: number; top: number; right: number; bottom: number }; presence: number }>();
  for (const [id, m] of measuredCards) {
    rectByCard.set(id, {
      rect: { left: m.leftX - bounds.left, right: m.rightX - bounds.left, top: m.topY - bounds.top, bottom: m.bottomY - bounds.top },
      presence: m.presence
    });
  }
  const labelObstacles = labels.map(m => ({ left: m.leftX - bounds.left, right: m.rightX - bounds.left, top: m.topY - bounds.top, bottom: m.bottomY - bounds.top }));
  const pairKeys = new Set(plan.pairs.map(edge => `${edge.targetId}->${edge.sourceId}`));
  const seen = new Set<string>();
  let drawn = 0;

  for (let index = 0; index < plan.pairs.length; index++) {
    const edge = plan.pairs[index];
    const providerInfo = rectByCard.get(edge.targetId);
    const consumerInfo = rectByCard.get(edge.sourceId);
    if (!providerInfo || !consumerInfo) continue;

    const obstacles: Array<{ left: number; top: number; right: number; bottom: number }> = [...labelObstacles];
    for (const [id, info] of rectByCard) {
      if (id !== edge.targetId && id !== edge.sourceId) obstacles.push(info.rect);
    }

    const routed = routeStructureHoverWire(providerInfo.rect, consumerInfo.rect, state.tuning.bezier, {
      bidirectional: pairKeys.has(`${edge.sourceId}->${edge.targetId}`),
      laneIndex: index,
      obstacles
    });

    const key = JSON.stringify(["structure-hover", edge.targetId, edge.sourceId]);
    seen.add(key);
    const gradientId = gradientFor(layer, key, routed.from, routed.to, svgNamespace);
    let path = own.elements.get(key);
    if (!path) {
      path = document.createElementNS(svgNamespace, "path") as SVGPathElement;
      path.classList.add("connection-path", "structure-hover-wire", "flow-lit");
      path.setAttribute("stroke", `url(#${gradientId})`);
      path.dataset.kind = edge.kind;
      path.dataset.sourceId = edge.sourceId;
      path.dataset.targetId = edge.targetId;
      own.group.appendChild(path);
      own.elements.set(key, path);
    }
    path.setAttribute("d", routed.d);
    registerWireRoute(path, routed.d);
    const count = edge.gathered ?? edge.referenceCount ?? 1;
    path.style.strokeWidth = `${gatheredWidth(count).toFixed(2)}px`;
    path.style.strokeOpacity = String(Math.min(providerInfo.presence, consumerInfo.presence));
    path.dataset.references = String(count);
    drawn++;
  }

  for (const [key, element] of own.elements) {
    if (seen.has(key)) continue;
    element.remove();
    own.elements.delete(key);
    layer.gradients.get(key)?.remove();
    layer.gradients.delete(key);
  }
  return drawn;
}

/**
 * Fast refresh for on-demand 2D Structure hover wires (and any shown conduits touching the hovered card)
 * without re-measuring or redrawing the full branch scene.
 */
export function refreshStructureHoverWires(context: ConnectionsContext): void {
  const existing = context.runtime.wires;
  if (!existing || existing.svg.parentNode !== context.runtime.overlay) {
    drawConnections(context);
    return;
  }
  const hoverPlan = prepareStructureHoverWires(context);
  const { runtime, state } = context;

  // Sync conduit highlighting for any resting closed-directory conduits touching the hovered card.
  if (existing.conduitElements.size > 0) {
    const hoverId = context.structureHoverId ?? null;
    let litCount = 0;
    for (const [key, el] of existing.conduitElements) {
      const hoveredDir = context.hoveredClosedDirectory ?? null;
      const matchesDir = hoveredDir !== null && key.includes(`"dir",${JSON.stringify(hoveredDir)}`);
      const matchesFile = hoverId !== null && key.includes(`"file",${JSON.stringify(hoverId)}`);
      const lit = matchesDir || matchesFile;
      el.classList.toggle("conduit-lit", lit);
      if (lit) litCount++;
    }
    existing.conduitsGroup.classList.toggle("conduit-hover-active", litCount > 0);
  }

  if (!hoverPlan) {
    clearStructureHoverWires(existing);
    runtime.overlay.dataset.active = String(existing.fileWiresDrawn > 0 || existing.conduitElements.size > 0);
    return;
  }

  const measured = withTransformReset(runtime.container, containerRect => {
    const extents = measureExtentsInReset(runtime.contentRoot, containerRect);
    if (!extents) return { extents: null as LayoutExtents | null, reading: null as PictureReading | null, cards: [] as Array<[string, AnchorMeasurement]>, labels: [] as AnchorMeasurement[] };
    const reading = pictureReading(runtime, effectiveReads(state), containerRect);
    const { measure } = createAnchorMeasurer(runtime.container, reading, containerRect);
    const cards: Array<[string, AnchorMeasurement]> = [];
    hoverPlan.cards.forEach((el, id) => {
      const m = measure(el);
      if (m) cards.push([id, m]);
    });
    const labels = [...runtime.container.querySelectorAll<HTMLElement>(".local-directory-label, .local-directory-closed[data-directory]")]
      .flatMap(el => { const m = measure(el); return m ? [m] : []; });
    return { extents, reading, cards, labels };
  });

  if (!measured.extents || !measured.reading) {
    clearStructureHoverWires(existing);
    runtime.overlay.dataset.active = String(existing.fileWiresDrawn > 0 || existing.conduitElements.size > 0);
    return;
  }
  const shownExtents = shownSpan({ start: measured.extents.content.left, end: measured.extents.content.right }, measured.reading.axisInLayer, measured.reading.mirrored);
  const bounds = { ...measured.extents.content, left: shownExtents.left, right: shownExtents.right };
  runtime.overlay.style.transformOrigin = measured.reading.mirrored ? `${measured.reading.axisInLayer}px 0` : "";
  placeOverlay(existing, bounds);
  const hoverWiresDrawn = writeStructureHoverWires(context, existing, hoverPlan, bounds, measured.cards, measured.labels);
  runtime.overlay.dataset.active = String(existing.fileWiresDrawn > 0 || existing.conduitElements.size > 0 || hoverWiresDrawn > 0);
}

/** Marks which hip/hub pins have at least one rendered conduit docking onto them. */
function markConduitPins(container: HTMLElement, ending: ReadonlySet<HTMLElement>): void {
  container.querySelectorAll<HTMLElement>(".symbol-anchor.hub").forEach(hub => {
    hub.classList.toggle("conduit-ends-pin", ending.has(hub));
  });
}

/**
 * Renders aggregated closed-directory conduits into `<g class="directory-conduits-layer">` beneath
 * file wires using class `.directory-conduit` (never `.connection-path`), from pre-measured boxes.
 * Enforces strict Offers → Uses pin-to-pin routing onto closed-folder hip pins and card hubs,
 * threads reserved pass-through lanes across skipped columns, and marks active hip/hub pins.
 */
function writeDirectoryConduits(
  context: ConnectionsContext,
  layer: WireLayer,
  plan: PreparedDirectoryConduits,
  bounds: { left: number; top: number; width: number; height: number },
  measured: ReadonlyArray<[string, AnchorMeasurement]>,
  labels: readonly AnchorMeasurement[],
  measuredPins: ReadonlyMap<string, MeasuredEntityPins> | null = null,
  columnBounds: readonly ColumnBoundsEntry[] | null = null,
  lanes: ReadonlyMap<string, { top: number; slots: number[]; presence: number }> | null = null
): number {
  const { state, svgNamespace, branches, runtime } = context;
  const { nodesById, shown, litKeys } = plan;
  const moving = runtime.contentRoot?.dataset.moving === "true";

  const shownPairKeys = new Set(shown.map(c => `${c.fromKind}:${c.fromId}->${c.toKind}:${c.toId}`));
  const labelOf = (kind: ConduitEndpointKind, id: string): string => {
    if (kind === "file") return nodesById.get(id)?.name ?? id.split("/").pop() ?? id;
    return id.split("/").pop() ?? id;
  };

  const rectByEntity = new Map<string, { rect: ConduitRect; presence: number }>();
  for (const [key, m] of measured) {
    rectByEntity.set(key, {
      rect: { left: m.leftX - bounds.left, right: m.rightX - bounds.left, top: m.topY - bounds.top, bottom: m.bottomY - bounds.top },
      presence: m.presence
    });
  }

  const labelObstacles: ConduitRect[] = labels.map(m => ({
    left: m.leftX - bounds.left,
    right: m.rightX - bounds.left,
    top: m.topY - bounds.top,
    bottom: m.bottomY - bounds.top
  }));

  const columnOf = branches
    ? new Map(branches.columns.flatMap((nodes, column) => nodes.map(node => [node.id, column] as const)))
    : null;

  const passagesFor = (key: string, fromId: string, toId: string, fromPt: Point, toPt: Point): { passages: Passage[]; clearance: Clearance } | null => {
    if (!branches || !columnOf || !columnBounds || !lanes) return null;
    const a = columnOf.get(fromId);
    const b = columnOf.get(toId);
    if (a === undefined || b === undefined || b <= a + 1) return null;
    const passages: Passage[] = [];
    let lanePresence = 1;
    for (let col = a + 1; col < b; col++) {
      const passage = branches.order.passages.get(`${key}\0${col}`);
      const lane = passage ? lanes.get(passage.lane) : undefined;
      const slot = passage && lane ? lane.slots[passage.index] : undefined;
      if (!passage || !lane || slot === undefined || !Number.isFinite(columnBounds[col].left) || !Number.isFinite(columnBounds[col].right)) return null;
      passages.push({
        left: columnBounds[col].left - bounds.left - LANE_MARGIN,
        right: columnBounds[col].right - bounds.left + LANE_MARGIN,
        y: lane.top - bounds.top + slot
      });
      lanePresence = Math.min(lanePresence, lane.presence);
    }
    const clear: Clearance = {
      leaving: columnBounds[a].right - bounds.left + LANE_MARGIN,
      arriving: columnBounds[b].left - bounds.left - LANE_MARGIN
    };
    if (moving && (lanePresence < 0.45 || !canThreadDuringMove(fromPt, toPt, passages, clear))) return null;
    return { passages, clearance: clear };
  };

  const pinCenterOf = (entityKey: string, side: "inbound" | "outbound"): { point: Point; el?: HTMLElement } | null => {
    const entry = measuredPins?.get(entityKey);
    const m = side === "inbound" ? entry?.inbound : entry?.outbound;
    if (!m) return null;
    return {
      point: { x: m.centerX - bounds.left, y: m.centerY - bounds.top },
      el: side === "inbound" ? entry?.inboundEl : entry?.outboundEl
    };
  };

  const seen = new Set<string>();
  const endingPins = new Set<HTMLElement>();
  let drawn = 0;
  let archSlot = 0;

  for (const conduit of shown) {
    const fromEntityKey = `${conduit.fromKind}:${conduit.fromId}`;
    const toEntityKey = `${conduit.toKind}:${conduit.toId}`;
    const fromInfo = rectByEntity.get(fromEntityKey);
    const toInfo = rectByEntity.get(toEntityKey);
    if (!fromInfo || !toInfo) continue;

    const obstacles: ConduitRect[] = [...labelObstacles];
    for (const [entityKey, info] of rectByEntity) {
      if (entityKey !== fromEntityKey && entityKey !== toEntityKey) obstacles.push(info.rect);
    }

    const fromPinInfo = pinCenterOf(fromEntityKey, "outbound");
    const toPinInfo = pinCenterOf(toEntityKey, "inbound");
    const key = conduitKey(conduit);
    const fromAnchorPt = fromPinInfo?.point ?? { x: fromInfo.rect.right, y: (fromInfo.rect.top + fromInfo.rect.bottom) / 2 };
    const toAnchorPt = toPinInfo?.point ?? { x: toInfo.rect.left, y: (toInfo.rect.top + toInfo.rect.bottom) / 2 };
    const laneData = passagesFor(key, conduit.fromId, conduit.toId, fromAnchorPt, toAnchorPt);
    const reverseKey = `${conduit.toKind}:${conduit.toId}->${conduit.fromKind}:${conduit.fromId}`;
    const routed = conduitRoute(fromInfo.rect, toInfo.rect, state.tuning.bezier, {
      bidirectional: shownPairKeys.has(reverseKey),
      stackOffset: archSlot,
      obstacles,
      ...(fromPinInfo ? { fromPin: fromPinInfo.point } : null),
      ...(toPinInfo ? { toPin: toPinInfo.point } : null),
      pinRadius: PIN_RADIUS,
      ...(laneData ? { passages: laneData.passages, clearance: laneData.clearance } : null)
    });
    if (routed.arched) archSlot++;
    if (fromPinInfo?.el) endingPins.add(fromPinInfo.el);
    if (toPinInfo?.el) endingPins.add(toPinInfo.el);

    seen.add(key);
    const gradientId = gradientFor(layer, key, routed.from, routed.to, svgNamespace);
    let path = layer.conduitElements.get(key);
    if (!path) {
      path = document.createElementNS(svgNamespace, "path") as SVGPathElement;
      path.classList.add("directory-conduit");
      path.dataset.conduitKey = key;
      path.appendChild(document.createElementNS(svgNamespace, "title"));
      layer.conduitsGroup.appendChild(path);
      layer.conduitElements.set(key, path);
    }

    path.setAttribute("stroke", `url(#${gradientId})`);
    path.setAttribute("d", routed.d);
    registerWireRoute(path, routed.d);
    path.style.strokeWidth = `${conduitStrokeWidth(conduit.count).toFixed(2)}px`;
    const presence = Math.min(fromInfo.presence, toInfo.presence);
    path.style.strokeOpacity = String(presence);
    path.dataset.references = String(conduit.count);
    path.dataset.filePairs = String(conduit.filePairs);
    path.dataset.fromEntity = fromEntityKey;
    path.dataset.toEntity = toEntityKey;
    path.dataset.fromSide = routed.departureSide;
    path.dataset.toSide = routed.arrivalSide;
    path.classList.toggle("conduit-lit", litKeys.has(key));
    path.classList.toggle("directory-conduit--return", Boolean(routed.reversed || routed.sameColumn));
    const description = conduitDescription(conduit, labelOf);
    if (path.getAttribute("aria-label") !== description) {
      path.setAttribute("aria-label", description);
      const title = path.querySelector("title");
      if (title) title.textContent = description;
    }
    drawn++;
  }

  for (const [key, element] of layer.conduitElements) {
    if (seen.has(key)) continue;
    element.remove();
    layer.conduitElements.delete(key);
    layer.gradients.get(key)?.remove();
    layer.gradients.delete(key);
  }
  layer.conduitsGroup.classList.toggle("conduit-hover-active", litKeys.size > 0);
  markConduitPins(runtime.container, endingPins);
  return drawn;
}

/**
 * A gathered wire's dress, the overview band's and a pair line's alike: marked gathered, as wide as the references it
 * carries, which it also says in its data and, with its two files, in its accessible name; unnamed where its band, under
 * Wire Answers, carries the name, so that it is not said twice.
 */
function dressGathered(path: SVGElement | undefined, count: number, description: string, named = true): void {
  if (!path) return;
  path.classList.add("gathered");
  path.style.strokeWidth = `${gatheredWidth(count).toFixed(2)}px`;
  path.dataset.references = String(count);
  if (named) {
    path.setAttribute("role", "img");
    path.setAttribute("aria-label", description);
  } else {
    path.removeAttribute("role");
    path.removeAttribute("aria-label");
  }
}

/**
 * A wire's two ends measured, the provider's outbound anchor and the consumer's inbound one, by node and symbol; null when
 * either has no box, and the wire is not drawn. A hub among the ends is marked as ending a drawn wire.
 */
type WireEnds = (providerId: string, providerSymbol: string | undefined, consumerId: string, consumerSymbol: string | undefined)
  => { provider: AnchorMeasurement; consumer: AnchorMeasurement } | null;

/**
 * Draws a node-level hub only where a wire of the band shown ends on it (2026-11-06): a hub with no wire said nothing,
 * and at the overview band the hubs are where the gathered wires end. The class changes only when its state does.
 */
function markHubs(container: HTMLElement, ending: ReadonlySet<HTMLElement>): void {
  for (const hub of container.querySelectorAll<HTMLElement>(".symbol-anchor.hub")) hub.classList.toggle("hub-ends-wire", ending.has(hub));
}

/**
 * The shared run of a bundle through one column, beneath its wires: the curve
 * into the lane and the run along it, drawn as wide as the bundle's member
 * count on a logarithmic scale. Carries no reference of its own.
 */
function drawBundleRun(
  layer: WireLayer,
  seen: Set<string>,
  curve: RoutePiece,
  lane: RoutePiece,
  gradientId: string,
  members: number,
  svgNamespace: string,
  tuning: BezierTuning,
  slotKey: string,
  presence: number
): void {
  const path = elementFor(layer, seen, JSON.stringify([slotKey, "bundle"]), () => {
    const made = document.createElementNS(svgNamespace, "path") as SVGPathElement;
    made.classList.add("connection-path", "bundle-run");
    return made;
  }, true);
  path.setAttribute("d", `M ${curve.from.x} ${curve.from.y} ${curveTo(curve.from, curve.to, tuning)} L ${lane.to.x} ${lane.to.y}`);
  path.setAttribute("stroke", `url(#${gradientId})`);
  path.style.strokeWidth = `${(2.2 + 1.3 * Math.log(members)).toFixed(2)}px`;
  path.style.strokeOpacity = String(presence);
  path.dataset.members = String(members);
}
