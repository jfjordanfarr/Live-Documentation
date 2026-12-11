/**
 * Symbol highlighting functions for Local Map.
 *
 * These are pure functions that operate on DOM elements and subgraph data,
 * allowing the LocalViewController to delegate symbol highlighting behavior
 * while keeping the logic testable and independently improvable.
 *
 * @module symbol-highlight
 */

import { normalizeSymbolIdentifier } from "../symbolAnchors";
import { isPairLine } from "./directory-flow";
import type { LocalViewOptions, LocalSubgraph, LocalSubgraphLink } from "./types";

/**
 * Describes the result of computing related symbols from a hover.
 */
export interface SymbolHighlightResult {
  /** Set of related node+symbol pairs in format "nodeId:normalizedSymbol" */
  relatedSymbols: Set<string>;
  /** Set of related node IDs for card-level highlighting */
  relatedNodeIds: Set<string>;
  /** Edges that should be highlighted */
  relatedEdges: LocalSubgraphLink[];
  /** Whether to enable collapsing of unrelated symbols */
  shouldCollapse: boolean;
  /** Set of node IDs that are "node-wide exporters" (barrel files, assets) */
  nodeWideExporterIds: Set<string>;
}

/**
 * Helper to normalize edge symbol consistently.
 */
function normalizeEdgeSymbol(sym: string | undefined): string {
  if (!sym) return "";
  return normalizeSymbolIdentifier(sym) ?? sym.toLowerCase();
}

/**
 * Helper to check if an edge symbol represents "Internals" (empty or undefined).
 */
function isInternalsEdge(edgeTargetSymbol: string | undefined): boolean {
  return !edgeTargetSymbol || edgeTargetSymbol === "";
}

/** The symbols at a link's two ends. */
type LinkEnds = Pick<LocalSubgraphLink, "sourceSymbol" | "targetSymbol">;

/**
 * The links an edge carries: a reference is its own one; a pair line of an opened directory, which names no symbol at
 * its hubs, carries the links it stands for (2026-11-19: until then a row's hover kept no line, and in Flow, the
 * default, faded every wire of the picture).
 */
const linksOfEdge = (edge: LocalSubgraphLink): readonly LinkEnds[] => (isPairLine(edge) ? edge.standsFor ?? [] : [edge]);

/** Marks the rows at both ends of one of an edge's links, an end with no symbol being its file's Internals. */
function addRows(rows: Set<string>, edge: LocalSubgraphLink, link: LinkEnds): void {
  rows.add(`${edge.sourceId}:${link.sourceSymbol ? normalizeEdgeSymbol(link.sourceSymbol) : "__internals__"}`);
  rows.add(`${edge.targetId}:${link.targetSymbol ? normalizeEdgeSymbol(link.targetSymbol) : "__internals__"}`);
}

/**
 * Computes which symbols, edges, and nodes should be highlighted
 * when a symbol is hovered or pinned.
 *
 * This is a pure function that performs all the computation without
 * touching the DOM, making it testable.
 */
export function computeSymbolHighlight(
  subgraph: LocalSubgraph,
  options: LocalViewOptions,
  nodeId: string,
  symbol: string,
  fromPin: boolean
): SymbolHighlightResult {

  // Normalize the hovered symbol for matching
  const isInternalsHover = symbol === "__internals__";
  const normalizedHoverSymbol = isInternalsHover
    ? "__internals__"
    : normalizeSymbolIdentifier(symbol) ?? symbol.toLowerCase();

  // Whether one end of a link is the hovered row: the row's own symbol, or for Internals an end that names no symbol
  // (Internals denotes unresolved/private implementation on this file, regardless of which retained file currently has
  // reading focus).
  const isHovered = (fileId: string, endSymbol: string | undefined): boolean => fileId === nodeId
    && (isInternalsHover ? isInternalsEdge(endSymbol) : normalizeEdgeSymbol(endSymbol) === normalizedHoverSymbol);
  const carries = (link: LinkEnds, edge: LocalSubgraphLink): boolean =>
    isHovered(edge.sourceId, link.sourceSymbol) || isHovered(edge.targetId, link.targetSymbol);

  // Every edge that carries a link of this symbol on this node
  const relatedEdges = subgraph.links.filter(edge => linksOfEdge(edge).some(link => carries(link, edge)));

  // Build sets of related node+symbol pairs for highlighting
  const relatedSymbols = new Set<string>();
  relatedSymbols.add(`${nodeId}:${normalizedHoverSymbol}`);

  // Build set of related node IDs for card-level highlighting
  const relatedNodeIds = new Set<string>();
  relatedNodeIds.add(nodeId);

  // The rows at both ends of each of the row's links, a pair line's own among them.
  relatedEdges.forEach(edge => {
    for (const link of linksOfEdge(edge).filter(each => carries(each, edge))) addRows(relatedSymbols, edge, link);
    relatedNodeIds.add(edge.sourceId);
    relatedNodeIds.add(edge.targetId);
  });

  // Determine if collapse mode is enabled
  const shouldCollapse = fromPin
    ? options.state.tuning.localMap?.collapseOnPin ?? false
    : options.state.tuning.localMap?.collapseOnHover ?? false;

  // Identify node-wide exporters
  const nodeWideExporterIds = new Set<string>();
  if (shouldCollapse) {
    const edgesByNode = new Map<string, LocalSubgraphLink[]>();
    subgraph.links.forEach(edge => {
      if (!edgesByNode.has(edge.sourceId)) edgesByNode.set(edge.sourceId, []);
      if (!edgesByNode.has(edge.targetId)) edgesByNode.set(edge.targetId, []);
      edgesByNode.get(edge.sourceId)!.push(edge);
      edgesByNode.get(edge.targetId)!.push(edge);
    });

    edgesByNode.forEach((edges, nodeIdToCheck) => {
      const allEdgesLackSymbol = edges.every(edge => {
        const isSource = edge.sourceId === nodeIdToCheck;
        const symbolOnThisSide = isSource ? edge.sourceSymbol : edge.targetSymbol;
        return !symbolOnThisSide || symbolOnThisSide === "";
      });
      if (allEdgesLackSymbol && edges.length > 0) {
        nodeWideExporterIds.add(nodeIdToCheck);
      }
    });

    // Also treat assets and symbolless documents as node-wide exporters (they have hubs, not symbol rows)
    subgraph.nodes.forEach(n => {
      const kind = (n.archetype || "").toLowerCase();
      const hasSymbolRows = Boolean(n.publicSymbols && n.publicSymbols.length > 0);
      if (kind === "asset" || ((kind === "related-doc" || kind === "document") && !hasSymbolRows)) {
        nodeWideExporterIds.add(n.id);
      }
    });
  }

  return {
    relatedSymbols,
    relatedNodeIds,
    relatedEdges,
    shouldCollapse,
    nodeWideExporterIds
  };
}

const SVG_NS = "http://www.w3.org/2000/svg";

/** Clean routed SVG `d` strings (prior to Direction Marks chevron appendages), keyed per wire path. */
const wireBaseRoutes = new WeakMap<SVGPathElement, string>();

/** Optional per-overlay listeners notified whenever highlight state changes (e.g. exit portals). */
const highlightListeners = new WeakMap<HTMLElement, () => void>();

/** Records a wire's clean base route so directional flow pulses never trace chevron appendages. */
export function registerWireRoute(path: SVGPathElement, baseD: string): void {
  wireBaseRoutes.set(path, baseD);
}

/** Subscribes a single listener on `overlay` to be notified whenever symbol/wire highlight changes. */
export function onHighlightChange(overlay: HTMLElement, listener: () => void): void {
  highlightListeners.set(overlay, listener);
}

/**
 * Reconciles lightweight `<path class="wire-flow-pulse">` directional pulse overlays inside
 * `.wire-flow-pulses` strictly for actively focused wires (hovered/focused symbol or wire
 * neighborhood, hovered Flow card neighborhood, active explicit path, or lit folder conduit).
 *
 * At rest (no hover and no active path), `.wire-flow-pulses` holds zero elements (0% idle CPU)
 * and `.connection-path` elements keep their exact resting opacity (`0.7`) and `filter: none`.
 */
export function syncWireFlowPulses(overlay: HTMLElement): void {
  const group = overlay.querySelector<SVGGElement>(".wire-flow-pulses");
  if (!group) return;

  const focused: SVGPathElement[] = [];
  if (overlay.classList.contains("symbol-hover-active")) {
    overlay.querySelectorAll<SVGPathElement>(
      "path.connection-path.connection-highlighted:not(.bundle-run):not(.self-loop)"
    ).forEach(path => focused.push(path));
  } else if (overlay.classList.contains("flow-hover")) {
    overlay.querySelectorAll<SVGPathElement>(
      "path.connection-path.flow-lit:not(.bundle-run):not(.self-loop):not(.back-route)"
    ).forEach(path => focused.push(path));
  } else if (overlay.classList.contains("path-active")) {
    overlay.querySelectorAll<SVGPathElement>(
      "path.connection-path[data-path-wire='true']:not(.bundle-run):not(.self-loop):not(.back-route)"
    ).forEach(path => focused.push(path));
  }

  overlay.querySelectorAll<SVGPathElement>(
    ".directory-conduits-layer .directory-conduit.conduit-lit"
  ).forEach(path => focused.push(path));

  if (!focused.length) {
    if (group.childNodes.length) group.replaceChildren();
    return;
  }

  const existing = new Map<string, SVGPathElement>();
  for (const child of group.querySelectorAll<SVGPathElement>(":scope > .wire-flow-pulse")) {
    const key = child.dataset.pulseKey;
    if (key) existing.set(key, child);
  }

  const kept = new Set<string>();
  for (let index = 0; index < focused.length; index++) {
    const source = focused[index];
    const d = wireBaseRoutes.get(source) ?? source.getAttribute("d") ?? "";
    if (!d) continue;
    const key = source.dataset.connectionKey ?? source.dataset.conduitKey ?? `pulse-${index}`;
    kept.add(key);

    let pulse = existing.get(key);
    if (!pulse) {
      pulse = document.createElementNS(SVG_NS, "path");
      pulse.classList.add("wire-flow-pulse");
      pulse.dataset.pulseKey = key;
      pulse.setAttribute("aria-hidden", "true");
      group.appendChild(pulse);
    }

    if (pulse.getAttribute("d") !== d) pulse.setAttribute("d", d);
    const isBack = source.classList.contains("back-route") || source.classList.contains("doubling");
    const isGathered = source.classList.contains("gathered");
    const isPath = source.dataset.pathWire === "true";
    const isConduit = source.classList.contains("directory-conduit");
    pulse.classList.toggle("wire-flow-pulse--back", isBack);
    pulse.classList.toggle("wire-flow-pulse--gathered", isGathered);
    pulse.classList.toggle("wire-flow-pulse--path", isPath);
    pulse.classList.toggle("wire-flow-pulse--conduit", isConduit);
    if (source.style.strokeOpacity) pulse.style.strokeOpacity = source.style.strokeOpacity;
    else pulse.style.removeProperty("stroke-opacity");
  }

  for (const [key, pulse] of existing) {
    if (!kept.has(key)) pulse.remove();
  }
}

/**
 * Applies the computed highlight result to the DOM.
 * This is the side-effectful part of symbol highlighting.
 */
export function applySymbolHighlight(
  container: HTMLElement,
  overlay: HTMLElement,
  highlight: SymbolHighlightResult,
  centerId: string,
  dimSymbols: number,
  dimConnections: number,
  drawConnections: () => void,
  reapplyCentering?: () => void
): void {
  // Apply CSS custom properties for dimming only when changed so hover never invalidates the entire subtree redundantly.
  const dimSymStr = String(dimSymbols);
  const dimConnStr = String(dimConnections);
  if (container.style.getPropertyValue("--hover-dim-symbols") !== dimSymStr) {
    container.style.setProperty("--hover-dim-symbols", dimSymStr);
  }
  if (container.style.getPropertyValue("--hover-dim-connections") !== dimConnStr) {
    container.style.setProperty("--hover-dim-connections", dimConnStr);
  }

  // If we collapsed any symbols, reapply centering first, then redraw connections
  // (centering changes element positions, so connectors must be drawn after)
  if (markHighlight(container, overlay, highlight, centerId)) {
    reapplyCentering?.();
    drawConnections();
  }
  markConnections(overlay, highlight.relatedEdges);
  syncWireFlowPulses(overlay);
  highlightListeners.get(overlay)?.();
}

/**
 * The highlight of whole connections, which pointing at a returning connection's lace or at a card's foot on its returns
 * keeps (2026-11-19): every drawn thing of each, a return's two laces and its whole route, both its cards and the rows
 * at both ends of each link it carries. So the two laces are seen to be one connection, and where it goes.
 */
export function connectionsHighlight(edges: readonly LocalSubgraphLink[]): SymbolHighlightResult {
  const relatedSymbols = new Set<string>(), relatedNodeIds = new Set<string>();
  for (const edge of edges) {
    for (const link of linksOfEdge(edge)) addRows(relatedSymbols, edge, link);
    relatedNodeIds.add(edge.sourceId);
    relatedNodeIds.add(edge.targetId);
  }
  return { relatedSymbols, relatedNodeIds, relatedEdges: [...edges], shouldCollapse: false, nodeWideExporterIds: new Set() };
}

/**
 * Keeps the given connections and fades the rest, as a row's hover does, by the fades the picture's render set; the
 * pointer or the keyboard on a lace or a foot (2026-11-19). Nothing is moved or added.
 */
export function lightConnections(container: HTMLElement, overlay: HTMLElement, edges: readonly LocalSubgraphLink[]): void {
  clearHighlightInternal(container, overlay, () => {}, undefined, false);
  const highlight = connectionsHighlight(edges);
  markHighlight(container, overlay, highlight, "");
  markConnections(overlay, highlight.relatedEdges);
  // The cards the connections join stay as they are and every other card fades, as a card's hover in Flow fades them:
  // a lace says nothing of its far card, which the eye finds by the cards left standing (local.css).
  container.classList.add("connections-lit");
  syncWireFlowPulses(overlay);
  highlightListeners.get(overlay)?.();
}

/**
 * Lets the pointer or the keyboard on an element keep whole connections, a returning lace's or a card's foot on its
 * returns (2026-11-19): lit while either rests on it, put out when both have left, and never putting out a highlight it
 * did not make, such as a row's hover begun as the element lost the keyboard's focus.
 */
export function attendConnections(element: Element, container: HTMLElement, overlay: HTMLElement, carries: () => readonly LocalSubgraphLink[]): void {
  let pointed = false, focused = false;
  const light = (): void => lightConnections(container, overlay, carries());
  element.addEventListener("pointerenter", () => { pointed = true; light(); });
  element.addEventListener("focus", () => { focused = true; light(); });
  element.addEventListener("pointerleave", () => { pointed = false; if (!focused) releaseConnections(container, overlay); });
  element.addEventListener("blur", () => { focused = false; if (!pointed) releaseConnections(container, overlay); });
}

/**
 * Puts out a highlight of whole connections, if one stands: when its element leaves the page under the pointer or the
 * keyboard, which then tells it nothing (a cycle's trial redraws the cards' feet, a drawing drops a lace that no longer
 * returns), as when the pointer or the focus leaves it.
 */
export function releaseConnections(container: HTMLElement, overlay: HTMLElement, leaving?: Element): void {
  if (!container.classList.contains("connections-lit")) return;
  if (leaving && !leaving.matches(":hover") && leaving !== document.activeElement) return;
  clearSymbolHighlightDOM(container, overlay, () => {});
}

/** Marks the hover's rows and cards and turns its fading on; whether any row was collapsed. */
function markHighlight(container: HTMLElement, overlay: HTMLElement, highlight: SymbolHighlightResult, centerId: string): boolean {
  // Add class to container AND overlay to enable dimming mode
  container.classList.add("symbol-hover-active");
  overlay.classList.add("symbol-hover-active");

  // Track whether we collapsed anything
  let didCollapse = false;

  // Mark related symbols as highlighted
  container.querySelectorAll<HTMLElement>(".symbol-row").forEach(row => {
    const rowNodeId = row.dataset.nodeId;
    const rowSymbol = row.dataset.symbol;
    if (rowNodeId && rowSymbol) {
      const normalizedRowSymbol =
        rowSymbol === "__internals__"
          ? "__internals__"
          : normalizeSymbolIdentifier(rowSymbol) ?? rowSymbol.toLowerCase();
      const isRelated = highlight.relatedSymbols.has(`${rowNodeId}:${normalizedRowSymbol}`);

      if (isRelated) {
        row.classList.add("symbol-highlighted");
      } else if (highlight.shouldCollapse && rowNodeId !== centerId) {
        row.classList.add("symbol-collapsed");
        didCollapse = true;
      }
    }
  });

  // Mark related cards as highlighted
  container.querySelectorAll<HTMLElement>(".node-card").forEach(card => {
    const cardId = card.dataset.id;
    if (cardId && highlight.relatedNodeIds.has(cardId)) {
      card.classList.add("card-highlighted");
    }
  });

  return didCollapse;
}

/** Marks the drawn things of the given edges as kept. */
function markConnections(overlay: HTMLElement, edges: readonly LocalSubgraphLink[]): void {
  // Mark related connection paths as highlighted
  // Use normalized symbols to match paths (which also use normalized data attributes)
  edges.forEach(edge => {
    const sourceSymbol = normalizeSymbolIdentifier(edge.sourceSymbol) ?? "";
    const targetSymbol = normalizeSymbolIdentifier(edge.targetSymbol) ?? "";
    const pair = `[data-source-id="${CSS.escape(edge.sourceId)}"][data-target-id="${CSS.escape(edge.targetId)}"]`;
    // The wire itself, and at the overview band the gathered wire that holds it (2026-11-06): a gathered wire is
    // emphasized when any of its references would be.
    const selector = `.connection-path${pair}[data-source-symbol="${CSS.escape(sourceSymbol)}"][data-target-symbol="${CSS.escape(targetSymbol)}"], .connection-path.gathered${pair}`;
    overlay.querySelectorAll<SVGPathElement>(selector).forEach(path => {
      path.classList.add("connection-highlighted");
    });
  });
}

/**
 * Clears all symbol highlighting from the DOM.
 */
export function clearSymbolHighlightDOM(
  container: HTMLElement,
  overlay: HTMLElement,
  drawConnections: () => void,
  reapplyCentering?: () => void
): void {
  clearHighlightInternal(container, overlay, drawConnections, reapplyCentering, true);
}

function clearHighlightInternal(
  container: HTMLElement,
  overlay: HTMLElement,
  drawConnections: () => void,
  reapplyCentering: (() => void) | undefined,
  notify: boolean
): void {
  const hadCollapsed = container.querySelector(".symbol-collapsed") !== null;

  // A wire answer's mark goes with the highlight it marked (wire-answers.ts), whoever clears it.
  container.classList.remove("symbol-hover-active", "connections-lit", "wire-lit");
  overlay.classList.remove("symbol-hover-active");

  container.querySelectorAll<HTMLElement>(".symbol-highlighted").forEach(el => {
    el.classList.remove("symbol-highlighted");
  });
  container.querySelectorAll<HTMLElement>(".symbol-collapsed").forEach(el => {
    el.classList.remove("symbol-collapsed");
  });
  container.querySelectorAll<HTMLElement>(".card-highlighted").forEach(el => {
    el.classList.remove("card-highlighted");
  });
  overlay.querySelectorAll<SVGPathElement>(".connection-highlighted").forEach(path => {
    path.classList.remove("connection-highlighted");
  });

  // If we had collapsed symbols, reapply centering first, then redraw connections
  // (centering changes element positions, so connectors must be drawn after)
  if (hadCollapsed) {
    reapplyCentering?.();
    drawConnections();
  }
  if (notify) {
    syncWireFlowPulses(overlay);
    highlightListeners.get(overlay)?.();
  }
}
