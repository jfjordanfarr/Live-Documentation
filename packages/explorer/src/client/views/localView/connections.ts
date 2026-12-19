/**
 * Measures DOM anchor pins and renders all 2D Local Map SVG wires: threaded
 * symbol splines, bundle shared runs, self-loop and cycle laces, overview
 * gathered wires, closed-directory conduits, and Structure hover lines.
 *
 * Executes all geometry reads inside a single transform reset before writing
 * SVG updates, reuses existing path elements by key across animation frames,
 * and reports the count of backward-running connections for the 3D cue.
 */

import type { ExplorerGraphPayload, ExplorerLinkPayload, ExplorerNodePayload } from "../../../shared/types";
import { resolveLinkEndpoint } from "../../graph-helpers";
import { syncLocalGatheredLegend } from "../../panels/spatial-legend";
import { isShowConnectionsEnabled, type BezierTuning, type DirectionMarks, type DirectoryLayout, type ExplorerState, type LocalMapTuning, type MapReads } from "../../types";
import { computeSelfLoopStubs, DEFAULT_SELF_LOOP_PARAMS, type LaceEdges, type SelfLoopParams } from "../connection-geometry";
import { INTERNAL_SYMBOL, type PinSet } from "../pin-state";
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
import { effectiveReads, isMirrored, shownSpan, spanInLayout, type LayoutSpan } from "./reading-direction";
import { foldedCycleConnections, returningConnections, returnRoute, type LaidBox, type ReturningConnections } from "./returning-connections";
import type { LocalViewRuntime, WireLayer } from "./runtime";
import type { PathResult } from "./state";
import { attendConnections, registerWireRoute, releaseConnections, syncWireFlowPulses } from "./symbol-highlight";
import type { ColumnRole, LayoutExtents, LocalEdge } from "./types";
import { setAnswer, type WireAnswer } from "./wire-answers";
import { gatheredWidth, NODE_HUB, referencesOf, wireDescription } from "./wire-gathering";
import { markStrokes } from "./wire-marks";
import { runWords, wireNames, wireWords } from "./wire-words";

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
  /** Whether Show Connections is enabled for the active 2D surface (`2d-structure` or `2d-flow`). */
  showConnections?: boolean;
  /** Currently hovered or focused card ID (or card-body hop focus) for 2D Structure gutter wires. */
  structureHoverId?: string | null;
  /** Direct, attributed relationships retained in Structure when Show connections is off. */
  structurePins?: StructurePins;
  /** Card id currently focused for hop-by-hop highlight via card-body click or keyboard Enter/Space. */
  activeHopId?: string | null;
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
      // Also widen each column's horizontal extent to include shallower lanes crossing that column (a column whose
      // cards sit deep inside nested membranes can still carry a shallower parent directory's pass-through lane
      // wider than any card; keeping passage bounds clear of every lane stops gutter curves clipping lane edges).
      lanes = new Map<string, { top: number; slots: number[]; presence: number }>();
      runtime.container.querySelectorAll<HTMLElement>(".local-pass-through[data-lane]").forEach(element => {
        if (element.dataset.leaving) return;
        const m = measure(element);
        if (!m) return;
        const laneKey = element.dataset.lane!;
        lanes!.set(laneKey, { top: m.topY, slots: (element.dataset.slots ?? "").split(",").filter(Boolean).map(Number), presence: m.presence });
        const laneColumn = branches.order.lanes.get(laneKey)?.column;
        const entry = laneColumn !== undefined ? allColumnBounds![laneColumn] : undefined;
        if (entry) {
          if (m.leftX < entry.left) entry.left = m.leftX;
          if (m.rightX > entry.right) entry.right = m.rightX;
        }
      });
      // Pre-measure every link endpoint inside the single reset pass.
      for (const edge of branches.subgraph.links) {
        measure(context.getAnchor(edge.targetId, "center", "outbound", edge.targetSymbol));
        measure(context.getAnchor(edge.sourceId, "center", "inbound", edge.sourceSymbol));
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
      const result = drawBranchWires(context, layer, seen, pathPairs, branches, bounds, columnBounds, allColumnBounds ?? columnBounds, lanes, lookup);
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

  const effectiveLayout = context.effectiveLayout ?? state.tuning.localMap.directoryLayout;
  const showConns = context.showConnections ?? isShowConnectionsEnabled(state.showConnections, effectiveLayout === "structure" ? "2d-structure" : "2d-flow");
  const quietIsolate = !context.activePath && effectiveLayout !== "structure" && !showConns && Boolean(branches && !branches.structure);

  const backward = (branches && !quietIsolate) ? settledReturning(context, branches).total + doubling : 0;
  const foldedCycles = quietIsolate ? 0 : cachedFoldedCycleConnections(context);
  const unshownCount = context.activePath
    ? 0
    : branches?.structure
      ? (showConns ? 0 : branches.unshownConnections - (context.structurePins?.pairs.length ?? 0))
      : quietIsolate
        ? drawn
        : 0;
  runtime.overlay.classList.toggle("path-active", pathPairs !== null);
  runtime.overlay.classList.toggle("quiet-isolate", quietIsolate);
  // Keep `#map-connections` active (`opacity: 1`) during Quiet Isolate so individual `.quiet-revealed`, `.hop-trail`,
  // hovered-symbol, and path wires remain visible even in leaf folders with zero closed-directory conduits (2026-12-15).
  runtime.overlay.dataset.active = String(drawn > 0 || conduitsDrawn > 0 || hoverWiresDrawn > 0);
  syncLocalGatheredLegend();
  runtime.overlay.dataset.backwardConnections = String(backward);
  runtime.overlay.dataset.foldedCycleConnections = String(foldedCycles);
  runtime.overlay.dataset.unshownConnections = String(unshownCount);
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
  const hasFileWires = existing.fileWiresDrawn > 0 || !!structureHoverLayers.get(existing)?.elements.size;
  const conduitPlan = prepareDirectoryConduits(context);
  if (!conduitPlan) {
    clearDirectoryConduits(existing, context.runtime.container);
    context.runtime.overlay.dataset.active = String(hasFileWires);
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
        if (!m) return;
        const laneKey = element.dataset.lane!;
        lanes!.set(laneKey, { top: m.topY, slots: (element.dataset.slots ?? "").split(",").filter(Boolean).map(Number), presence: m.presence });
        const laneColumn = branches.order.lanes.get(laneKey)?.column;
        const entry = laneColumn !== undefined ? columnBounds![laneColumn] : undefined;
        if (entry) {
          if (m.leftX < entry.left) entry.left = m.leftX;
          if (m.rightX > entry.right) entry.right = m.rightX;
        }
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
    runtime.overlay.dataset.active = String(hasFileWires);
    syncWireFlowPulses(runtime.overlay);
    return;
  }
  const shownExtents = shownSpan({ start: measured.extents.content.left, end: measured.extents.content.right }, measured.reading.axisInLayer, measured.reading.mirrored);
  const bounds = { ...measured.extents.content, left: shownExtents.left, right: shownExtents.right };
  runtime.overlay.style.transformOrigin = measured.reading.mirrored ? `${measured.reading.axisInLayer}px 0` : "";
  placeOverlay(existing, bounds);
  const conduitsDrawn = writeDirectoryConduits(context, existing, conduitPlan, bounds, measured.boxes, measured.labels, measured.pins, measured.columnBounds, measured.lanes);
  runtime.overlay.dataset.active = String(hasFileWires || conduitsDrawn > 0);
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
  if (!extraClass) {
    const count = referencesOf(edge);
    if (count > 1) path.style.setProperty("--wire-width", `${gatheredWidth(count)}px`);
    else path.style.removeProperty("--wire-width");
    path.style.strokeWidth = "";
  }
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
      band.style.setProperty("--wire-width", wire.style.getPropertyValue("--wire-width").trim() || wire.style.strokeWidth || "2px");
      band.dataset.targetId = ends.providerId;
      if (ends.consumerId) band.dataset.sourceId = ends.consumerId;
      band.dataset.fromY = String(Math.round(ends.from.y));
      band.dataset.toY = String(Math.round(ends.to.y));
      setAnswer(band, answer, wire);
    }
  }
  if (marks !== "none") markWire(wire, marks);
}

/** Writes a wire's chevrons into its path, where `markStations` stands them, pointing along it or against it. */
function markWire(path: SVGPathElement, marks: Exclude<DirectionMarks, "none">): void {
  const d = path.getAttribute("d") ?? "";
  const strokes = markStrokes(d, parseFloat(path.style.getPropertyValue("--wire-width") || path.style.strokeWidth) || 2, marks === "against");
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
  measure: (anchor: HTMLElement | null) => AnchorMeasurement | null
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
  const names = wireNames(branches.subgraph.nodes);
  const nameOf = (nodeId: string): string => names.get(nodeId) ?? nodeId;
  const marks = state.tuning.localMap.directionMarks ?? "none";
  // One shared run per lane slot: the curve into the lane and the run along it, from the first wire drawn through it.
  const runs = new Map<string, { curve: RoutePiece; lane: RoutePiece; gradient: string; members: number; presence: number; edges: readonly string[] }>();
  // A pair line's dress: its laces or its path marked gathered, as wide as its count, described by its two files;
  // a forward line's hit band carries its name instead of a native title.
  const dressLine = (edge: LocalEdge, role: string): void => {
    dressGathered(layer.elements.get(JSON.stringify([edgeKey(edge), role])), referencesOf(edge), wireDescription(edge, nameOf), role !== "gathered");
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
      { words: wireWords([edge], nameOf), carries: [edge], names }, marks, context.svgNamespace, undefined, moving);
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
    const members = byKey ? run.edges.flatMap(member => byKey.get(member) ?? []) : [];
    if (members.length) {
      const words = runWords(members, nameOf);
      drawBundleRun(layer, seen, run.curve, run.lane, run.gradient, run.members, words.references, context.svgNamespace, state.tuning.bezier, key, run.presence);
      attendWire(layer, seen, JSON.stringify([key, "bundle"]), { providerId: members[0].targetId, from: run.curve.from, to: run.lane.to },
        { words, carries: members, names }, "none", context.svgNamespace, "run-band", moving);
    }
  }
  markHubs(runtime.container, hubsEnding);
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
  includeSignature: string | undefined,
  pinRows?: StructurePins
): DirectoryConduit[] {
  const compute = (): DirectoryConduit[] => computeDirectoryConduits(
    pinRows ? graph.links.filter(pinRows.matches) : graph.links, closedDirs, openCards, { includeNode }
  );
  const canCache = !includeNode || includeSignature !== undefined;
  if (!canCache) {
    return compute();
  }
  const closedKey = [...closedDirs].sort().join("\0");
  const openKey = [...openCards].sort().join("\0");
  const cacheKey = `${closedKey}\x01${openKey}\x01${includeSignature ?? ""}\x01${pinRows?.signature ?? ""}`;
  let byScope = conduitCache.get(graph);
  if (!byScope) {
    byScope = new Map();
    conduitCache.set(graph, byScope);
  }
  const hit = byScope.get(cacheKey);
  if (hit) return hit;
  const computed = compute();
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
  const showConns = context.showConnections ?? isShowConnectionsEnabled(state.showConnections, mode === "grid" ? "2d-structure" : "2d-flow");
  // In quiet Structure the pointed file takes the place of the pinned set for one hop.
  // A folder preview shows that folder's own conduits. Never substitute a file aggregate
  // for a named row's references. Flow and unpinned large-file landings keep their hubs.
  const quiet = mode === "grid" && !showConns;
  const resting = quiet && !context.structureHoverId && !hoveredDir ? context.structurePins : undefined;
  const connected = quiet && context.structureHoverId ? new Set([context.structureHoverId])
    : quiet && context.structurePins ? resting?.files ?? new Set<string>()
    : state.tuning.localMap.hubPins === "folders"
      ? new Set([...(state.pins?.entries ?? []).map(pin => pin.nodeId), ...(context.branches?.foldedAround ?? [])])
      : new Set<string>();
  if (mode === "grid" && !showConns && !hoveredDir && !connected.size) return null;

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
    context.includeSignature,
    resting?.signature ? resting : undefined
  );
  const conduitMode = mode === "grid" && showConns ? "flow" : mode;
  const includeOpenFileConduits = conduitMode === "flow" && (state.openDirectories?.size ?? 0) > 0;
  const { shown, litKeys } = visibleDirectoryConduits(allConduits, conduitMode, hoveredDir, connected, { includeOpenFileConduits });
  // When hovering or hop-focusing a card in 2D Structure or Quiet Isolate, illuminate any shown conduit touching that card.
  const activeCardId = context.structureHoverId ?? context.activeHopId ?? null;
  if (activeCardId) {
    for (const conduit of shown) {
      if ((conduit.fromKind === "file" && conduit.fromId === activeCardId)
        || (conduit.toKind === "file" && conduit.toId === activeCardId)) {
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

interface StructurePins {
  files: ReadonlySet<string>;
  lit: ReadonlySet<string>;
  pairs: readonly LocalEdge[];
  matches: (link: ExplorerLinkPayload) => boolean;
  signature?: string;
}

// The visible card pairs and pin set are immutable for a layout. Reuse the same projection
// through motion, previews and their return. Only named pins require filtering folded links.
const pinWires = new WeakMap<readonly LocalEdge[], { pins: PinSet; projection: StructurePins }>();

/**
 * A file pin keeps every incident pair. A row keeps only references with that endpoint,
 * including anonymous ones on Internals. Other retained cards can still be explored.
 */
export function structurePinWires(pairs: readonly LocalEdge[], pins: PinSet): StructurePins | undefined {
  if (!pins.entries.length) return undefined;
  const cached = pinWires.get(pairs);
  if (cached?.pins === pins) return cached.projection;
  const files = new Set(pins.entries.map(pin => pin.nodeId));
  const whole = new Set(pins.entries.filter(pin => pin.symbol === "*").map(pin => pin.nodeId));
  const rows = new Set(pins.entries.filter(pin => pin.symbol !== "*").map(pin => `${pin.nodeId}\0${normalizeSymbolIdentifier(pin.symbol)}`));
  const keeps = (id: string, symbol?: string): boolean => whole.has(id)
    || files.has(id) && rows.has(`${id}\0${normalizeSymbolIdentifier(symbol) ?? INTERNAL_SYMBOL}`);
  const lit = new Set(files);
  const kept: LocalEdge[] = [];
  for (const pair of pairs) {
    const { sourceId, targetId } = pair;
    if (whole.has(sourceId) || whole.has(targetId)) kept.push(pair);
    else {
      if (!files.has(sourceId) && !files.has(targetId)) continue;
      const matching = pair.standsFor?.filter(link => keeps(sourceId, link.sourceSymbol) || keeps(targetId, link.targetSymbol));
      if (!matching?.length) continue;
      kept.push({ ...pair, gathered: matching.length, standsFor: matching });
    }
    lit.add(sourceId);
    lit.add(targetId);
  }
  const projection: StructurePins = {
    files, lit, pairs: kept,
    matches: link => keeps(resolveLinkEndpoint(link.source), link.sourceSymbol) || keeps(resolveLinkEndpoint(link.target), link.targetSymbol),
    signature: rows.size ? JSON.stringify(pins.entries) : undefined
  };
  pinWires.set(pairs, { pins, projection });
  return projection;
}

/** Show all, preview one file or retain just the pin set's direct pairs. Geometry stays fixed. */
function prepareStructureHoverWires(context: ConnectionsContext): PreparedStructureHoverWires | null {
  const { branches, activePath, structureHoverId, runtime, state } = context;
  if (activePath || !branches?.structure || !branches.unshownPairs.length) return null;
  const showConns = context.showConnections ?? isShowConnectionsEnabled(state.showConnections, "2d-structure");
  const pairs = showConns ? branches.unshownPairs
    : structureHoverId ? branches.unshownPairs.filter(edge => edge.sourceId === structureHoverId || edge.targetId === structureHoverId)
    : context.structurePins?.pairs ?? [];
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
      path.classList.add("connection-path", "structure-hover-wire");
      path.setAttribute("stroke", `url(#${gradientId})`);
      path.dataset.kind = edge.kind;
      path.dataset.sourceId = edge.sourceId;
      path.dataset.targetId = edge.targetId;
      own.group.appendChild(path);
      own.elements.set(key, path);
    }
    const hoverId = context.structureHoverId ?? null;
    const isLit = hoverId !== null && (edge.sourceId === hoverId || edge.targetId === hoverId);
    path.classList.toggle("flow-lit", isLit);
    path.classList.toggle("structure-resting-wire", hoverId === null);
    path.setAttribute("d", routed.d);
    registerWireRoute(path, routed.d);
    const count = referencesOf(edge);
    path.style.setProperty("--wire-width", `${gatheredWidth(count).toFixed(2)}px`);
    path.style.strokeWidth = "";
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
  // With resting lines off, a new focus also changes *which* conduits are present. Redraw both
  // kinds together in one transform reset, only where there are folded destinations to consider.
  const changesConduits = !context.showConnections && (existing?.conduitElements.size ||
    ((context.structureHoverId || context.structurePins || context.hoveredClosedDirectory) && context.runtime.container.querySelector(".local-directory-closed")));
  if (!existing || existing.svg.parentNode !== context.runtime.overlay || changesConduits) {
    drawConnections(context);
    return;
  }
  const hoverPlan = prepareStructureHoverWires(context);
  const { runtime, state } = context;

  // Sync conduit highlighting for any resting closed-directory conduits touching the hovered or hop-focused card.
  if (existing.conduitElements.size > 0) {
    const hoverId = context.structureHoverId ?? context.activeHopId ?? null;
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
  path.dataset.gathered = "true";
  path.style.setProperty("--wire-width", `${gatheredWidth(count).toFixed(2)}px`);
  path.style.strokeWidth = "";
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
  references: number,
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
  path.style.strokeWidth = `${gatheredWidth(references).toFixed(2)}px`;
  path.style.strokeOpacity = String(presence);
  path.dataset.members = String(members);
}
