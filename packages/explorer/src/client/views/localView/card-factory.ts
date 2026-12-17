/**
 * Build Local Map cards and symbol sections from their presentation values and named actions.
 *
 * The controller owns navigation and live state; this module owns the card DOM,
 * accessible controls, and their event wiring. The branch stage keeps wrappers
 * across renders while replacing each card from current presentation values.
 *
 * @module card-factory
 */

import { symbolName } from "@live-documentation/engine/live-docs/document";

import { isSymbolOpeningDoorway, runtimeEntriesOf } from "../../../shared/graph";
import type { ExplorerEntryPoint, ExplorerNodePayload, ExplorerPublicSymbol, ExplorerSymbolBinding, ExplorerTypeReference } from "../../../shared/types";
import { setSeamedText } from "../../dom";
import { filePathOf, isRelatedDocId } from "../../graph-helpers";
import { MASK_FADE, MASK_KEEP } from "../../palette";
import { createItemMenu } from "../../panels/item-menu";
import { NOT_SUPPORTED_YET, parseErrorCardLabel, parseErrorDetailText, UNSUPPORTED_COUNT, unsupportedReason } from "../../panels/sources-facts";
import type { DocBackingEntry, SymbolOrder } from "../../types";
import { spatialKindOf } from "../forceGraphAppearance";
import { compareSymbolNames, EXPLICIT_UNFOLD_DIRECT_LIMIT, UNSUPPORTED_KIND, type ClosedDirectory, type HiddenContents, type JoinedCounts } from "./branches";
import { cellField, clusterBounds, fieldBands, lineMarks, TAB_CORNER, tabOutline, type Cell, type CellField, type ClosedContents, type Rect, type Skin } from "./closed-looks";
import { parentDirectory } from "./directory-bands";
import { chevronMarkup, HANDLE_LINE } from "./directory-handle";
import type { ColumnRole, LocalViewOptions } from "./types";
import { NODE_HUB } from "./wire-gathering";
import { countOf } from "./word-seams";

/** The values a fresh card reads while it is built. The wrapper may survive a render, but its card is rebuilt. */
export interface CardPresentation {
  subject: boolean;
  retained: boolean;
  filePinned: boolean;
  expanded: boolean;
  showTests: boolean;
  symbolOrder: SymbolOrder;
  testBacking: readonly ExplorerNodePayload[];
  docBacking: readonly DocBackingEntry[];
  /** Whether another file in the graph shares the same bare filename (case-insensitive), for test badge disambiguation. */
  hasBareNameCollision?: (name: string) => boolean;
  /** Pressed state is read at construction; a press itself goes through the live action below. */
  isPinned(symbol: string): boolean;
  isDirectlyPinned(symbol: string): boolean;
}

/** Bare filenames that are generic config/entry names and should always carry their parent folder on test badges. */
const GENERIC_TEST_BADGE_NAMES = new Set([
  "tsconfig.json",
  "package.json",
  "jsconfig.json",
  "vitest.config.ts",
  "vitest.config.js",
  "jest.config.ts",
  "jest.config.js",
  "playwright.config.ts",
  "eslint.config.js",
  "index.ts",
  "index.js"
]);

/**
 * Human-readable label for a test-backing badge on a 2D card.
 *
 * Includes the test file's immediate parent directory segment (e.g. `tests/tsconfig.json`) whenever the test
 * shares its bare filename with another file in the graph or has a generic config/index filename so readers
 * never mistake `tests/tsconfig.json` for root `tsconfig.json`, while keeping unique test filenames compact.
 */
export function formatTestBadgeLabel(
  testNode: Pick<ExplorerNodePayload, "name" | "codeRelativePath">,
  hasBareNameCollision = false
): string {
  const testDir = parentDirectory(testNode.codeRelativePath);
  if (!testDir) return testNode.name;
  if (hasBareNameCollision || GENERIC_TEST_BADGE_NAMES.has(testNode.name.toLowerCase())) {
    const parentSegment = testDir.split("/").pop();
    if (parentSegment) return `${parentSegment}/${testNode.name}`;
  }
  return testNode.name;
}

/**
 * Visible label for a symbol row on a 2D card.
 *
 * Strips a trailing grammar-escape suffix added by `compose.ts` (such as ` (heading)` or ` (key)` on
 * a unique name that already ends in parentheses like `2. Layered Layout Pipeline (Flow)`) whenever
 * the bare name is unique in the file (case-insensitively), while preserving disambiguating suffixes
 * when multiple symbols share the same bare name (e.g. `Walk (interface)` vs `walk (function)` or
 * `Overview (heading overload 1)` vs `Overview (heading overload 2)`).
 */
export function displaySymbolLabel(symbol: string, bareCounts: ReadonlyMap<string, number>): string {
  const bare = symbolName({ name: symbol });
  if (bare !== symbol && (bareCounts.get(bare.toLowerCase()) ?? 0) === 1) {
    return bare;
  }
  return symbol;
}

/** A card can close its own retention, subject or locally expanded symbol list. */
export function hasCloseAction(presentation: Pick<CardPresentation, "retained" | "subject" | "expanded">): boolean {
  return presentation.retained || presentation.subject || presentation.expanded;
}

/** Only the facts and actions a card needs; navigation targets are looked up when their event occurs. */
export interface CardContext {
  onOpenDeclaration?: LocalViewOptions["onOpenDeclaration"];
  /** Bring a shrunken route to reading size before committing a pointer press. */
  focusDoorway?(badge: HTMLButtonElement): void;
  rootName?: string;
  presentation(node: ExplorerNodePayload): CardPresentation;
  registerAnchor(nodeId: string, role: ColumnRole, key: string, element: HTMLElement | null): void;
  closeNode(nodeId: string): void;
  /** The pressed file Pin pressed again: its pins go, the subject and the card stay. */
  unpinNode(nodeId: string): void;
  openDirectory(directory: string): void;
  /** A closed directory's joined counts pressed: show its files joined to the pins, or stop (the hub trial). */
  toggleOpenConnected?(directory: string): void;
  recenterNode(node: ExplorerNodePayload): void | Promise<void>;
  togglePinnedSymbol(nodeId: string, symbol: string): void;
  inspectNode(node: ExplorerNodePayload, symbol?: string): void | Promise<void>;
  /** A name's own action: open or fold the description it names; a card with nothing to open inspects instead. */
  readNode(node: ExplorerNodePayload, symbol?: string): void | Promise<void>;
  showNodeActions(node: ExplorerNodePayload, symbol: string | undefined, anchor: { x: number; y: number }): void | Promise<void>;
  showDirectoryActions(directory: string, anchor: { x: number; y: number }): void | Promise<void>;
  highlightSymbolConnections(nodeId: string, symbol: string): void;
  clearSymbolHighlight(): void;
  /** Inspect the file a type badge leads to, at the row that declares the type when the scan names one by its anchor. */
  focusTypeTarget(targetId: string, anchor?: string): void | Promise<void>;
  /** The reading surface receives canonical documentation separately from the graph's render projection. */
  attachReading?(card: HTMLElement, node: ExplorerNodePayload): void;
}

/**
 * Whether a public symbol row is an external doorway where light from the World Map shines into the Local Map:
 * either its own symbol kind is in `OPENING_KINDS` (e.g. SQL `procedure`/`table`, standalone `route`/`address`)
 * or it carries one or more attached `openings` (e.g. HTTP routes on a controller method, hosted SOAP contracts
 * on a service class). Shared-library `contracts` without `openings` are NOT doorways.
 */
export function isSymbolDoorway(symbol: Pick<ExplorerPublicSymbol, "kind" | "openings"> | undefined): boolean {
  return isSymbolOpeningDoorway(symbol, true);
}

/** The map scales the whole card, including the button's authored minimum size.
 * Keyboard and assistive activation already identify a unique route. */
export function doorwayNeedsFocus(box: Pick<DOMRect, "width" | "height">, coarse: boolean, detail: number): boolean {
  return detail > 0 && Math.min(box.width, box.height) + 0.01 < (coarse ? 44 : 24);
}

/** Structured doorway badge summary shared by symbol openings, symbol-level runtime entries, and file-level runtime entries. */
export interface DoorwayBadgeInfo {
  primary: string;
  extra: number;
  extraLabel: string;
  tooltip: string;
  kind: string;
}

/** Formats one external binding concisely for the compact doorway badge while preserving full details in tooltips. */
function formatOpeningDisplay(binding: ExplorerSymbolBinding): string {
  if (binding.kind === "service-contract") {
    const local = binding.name.replace(/^\{[^}]*\}/u, "");
    return local || binding.name;
  }
  return binding.name;
}

/** Summary badge content for a doorway symbol row, or null when the symbol is not a doorway. */
export function formatOpeningBadge(
  symbol: Pick<ExplorerPublicSymbol, "kind" | "openings"> | undefined
): DoorwayBadgeInfo | null {
  if (!symbol || !isSymbolDoorway(symbol)) return null;
  if (symbol.openings && symbol.openings.length > 0) {
    const primary = formatOpeningDisplay(symbol.openings[0]);
    const extra = symbol.openings.length - 1;
    const allRoutes = symbol.openings.every(opening => opening.kind === "route");
    const extraLabel = extra > 0 ? `+${extra} ${allRoutes ? (extra === 1 ? "route" : "routes") : "more"}` : "";
    const heading = symbol.openings.length === 1 ? "Serves external opening:" : `Serves ${symbol.openings.length} external openings:`;
    const tooltip = `${heading}\n${symbol.openings.map(opening => `${opening.name} (${opening.kind})`).join("\n")}`;
    return { primary, extra, extraLabel, tooltip, kind: symbol.openings[0].kind };
  }
  const kind = symbol.kind!;
  return {
    primary: kind,
    extra: 0,
    extraLabel: "",
    tooltip: `External ${kind} opening`,
    kind
  };
}

/** Format one canonical runtime entry point (`command`, `program`, `declared`) for a compact badge label and tooltip line. */
function formatSingleRuntimeEntry(entry: ExplorerEntryPoint, symbolScoped: boolean): { label: string; detail: string } {
  if (entry.reason === "command") {
    return {
      label: entry.command ? `CLI · ${entry.command}` : "CLI",
      detail: entry.command ? `CLI command: ${entry.command}` : "CLI command entry"
    };
  }
  if (entry.reason === "program") {
    return {
      label: symbolScoped ? "program" : "Entry · program",
      detail: entry.symbol ? `Program entry (${entry.symbol})` : "Program entry"
    };
  }
  return {
    label: symbolScoped ? "entry" : "Entry",
    detail: entry.symbol ? `Declared runtime entry (${entry.symbol})` : "Declared runtime entry"
  };
}

/**
 * Summary badge content for runtime execution entries (`command`, `program`, `declared`), or `null` when none exist.
 * Excludes build-time `"module"` exports so 2D matches 3D's runtime-doorway classification 1-to-1.
 */
export function formatRuntimeEntryBadge(
  entries: readonly ExplorerEntryPoint[] | undefined,
  symbolScoped = false
): DoorwayBadgeInfo | null {
  const runtime = runtimeEntriesOf(entries);
  if (runtime.length === 0) return null;
  const formatted = runtime.map(entry => formatSingleRuntimeEntry(entry, symbolScoped));
  const primary = formatted[0].label;
  const extra = runtime.length - 1;
  const extraLabel = extra > 0 ? `+${extra} more` : "";
  const heading = runtime.length === 1 ? "Runtime entry:" : `Runtime entries (${runtime.length}):`;
  const tooltip = `${heading}\n${formatted.map(item => item.detail).join("\n")}`;
  return { primary, extra, extraLabel, tooltip, kind: runtime[0].reason };
}

/**
 * Partition a file's runtime entries (`command`, `program`, `declared`) into symbol-matched entries
 * (which light up their matching public symbol row) and unmatched file-level entries (which light up the card).
 */
export function partitionRuntimeEntries(
  node: Pick<ExplorerNodePayload, "publicSymbols" | "entries">
): { bySymbol: Map<string, ExplorerEntryPoint[]>; fileLevel: ExplorerEntryPoint[] } {
  const bySymbol = new Map<string, ExplorerEntryPoint[]>();
  const fileLevel: ExplorerEntryPoint[] = [];
  const runtime = runtimeEntriesOf(node.entries);
  if (runtime.length === 0) return { bySymbol, fileLevel };
  const publicSet = new Set(node.publicSymbols ?? []);
  for (const entry of runtime) {
    if (entry.symbol && publicSet.has(entry.symbol)) {
      const list = bySymbol.get(entry.symbol);
      if (list) list.push(entry);
      else bySymbol.set(entry.symbol, [entry]);
    } else {
      fileLevel.push(entry);
    }
  }
  return { bySymbol, fileLevel };
}

/** The Pin glyph, a pushpin, in a 24-unit box: the card's Pin, a row's Pin and the card's reveal of its connections outside the view. */
export const PIN_GLYPH = "M8 3h8l-1 6 3 3v2H6v-2l3-3-1-6ZM12 14v7";

/** Double chevron pointing down: unfold / show connected files. */
const UNFOLD_GLYPH = "M6 7l6 5 6-5M6 13l6 5 6-5";
/** Double chevron pointing up: fold connected files back into the folder. */
const FOLD_GLYPH = "M6 17l6-5 6 5M6 11l6-5 6 5";
/** Arched doorway with light rays from above: marks an external World Map opening on a 2D symbol row. */
const DOORWAY_GLYPH = "M4 20h16M7.5 20V11a4.5 4.5 0 0 1 9 0v9M12 2.5v2M5.5 5.5l1.4 1.4M18.5 5.5l-1.4 1.4";

const actionAnchor = (element: HTMLElement): { x: number; y: number } => {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.bottom };
};

/**
 * Creates a node card element for the Local Map view.
 *
 * @param context - The card's presentation inputs and live actions
 * @param node - The node data to render
 * @param columnRole - The role of the column this card belongs to
 * @returns The created card element
 */
export function createNodeCard(
  context: CardContext,
  node: ExplorerNodePayload,
  columnRole: ColumnRole,
  shouldRenderSymbol?: (symbol: string) => boolean
): HTMLElement {
  const card = document.createElement("div");
  card.className = "node-card";
  card.dataset.id = node.id;
  card.dataset.columnRole = columnRole;
  card.dataset.publicSymbols = String(node.publicSymbols?.length ?? 0);
  card.title = node.codeRelativePath;
  card.tabIndex = -1;
  card.setAttribute("role", "group");
  card.setAttribute("aria-label", node.codeRelativePath);

  const presentation = context.presentation(node);

  if (presentation.subject) {
    card.classList.add("selected", "local-focus");
  }
  // A whole-file pin, which the card itself says at the overview band, where its rows are silent (2026-11-06).
  card.classList.toggle("file-pinned", presentation.filePinned);
  const archetype = (node.archetype || "").toLowerCase();
  const hasPublicSymbols = Boolean(node.publicSymbols && node.publicSymbols.length > 0);
  const isAsset = archetype === "asset";
  const isDocument = archetype === "related-doc" || archetype === "document";
  const isUnsupported = unsupportedReason(node) !== null;
  const isNoSymbolKind = isAsset || ((isDocument || isUnsupported) && !hasPublicSymbols);

  // A file no reader read, which the card says (`notSupported`) and draws standing back (local.css).
  // Symbol-less unsupported cards use node-wide hubs and compact vertical padding instead of an empty Internals box.
  card.classList.toggle("local-file-unsupported", isUnsupported);
  card.classList.toggle("local-file-unsupported--compact", isUnsupported && !hasPublicSymbols);
  // A hand-authored documentation card, styled via `palette.ts` `kind.document` tokens (local.css).
  card.classList.toggle("local-file-document", isDocument);

  const registerAnchor = (key: string, element: HTMLElement | null) => context.registerAnchor(node.id, columnRole, key, element);

  registerAnchor("card", card);

  // For assets and documents: add node-wide inbound AND outbound hubs since they have no symbol rows or Internals row.
  if (isNoSymbolKind) {
    const inboundHub = document.createElement("div");
    inboundHub.className = "symbol-anchor hub inbound";
    card.appendChild(inboundHub);
    registerAnchor("inbound:*", inboundHub);
    registerAnchor(`inbound:${NODE_HUB}`, inboundHub);

    const outboundHub = document.createElement("div");
    outboundHub.className = "symbol-anchor hub outbound";
    card.appendChild(outboundHub);
    registerAnchor("outbound:*", outboundHub);
    registerAnchor(`outbound:${NODE_HUB}`, outboundHub);
  }

  // For center and upstream columns: add outbound hub for file-level connections
  // - Center: for connections to dependents when symbol resolution isn't available
  // - Upstream (dependencies): for file-level dependency edges (e.g., require_relative)
  // This ensures connections anchor at the card edge, not the card center.
  if ((columnRole === "center" || columnRole === "upstream") && !isNoSymbolKind) {
    const outboundHub = document.createElement("div");
    outboundHub.className = "symbol-anchor hub outbound" + (columnRole === "center" ? " center-hub" : "");
    card.appendChild(outboundHub);
    registerAnchor("outbound:*", outboundHub);
    registerAnchor(`outbound:${NODE_HUB}`, outboundHub);
  }
  // The other side's node-level hub, where the overview band's gathered wires arrive (2026-11-06): the same part at the
  // card's left edge, at the existing hub's height. A file-level wire at the closer bands still arrives at Internals'
  // dot (`inbound:*`, below), so this hub has a key of its own, and a class that says so to a reader of the page, such
  // as the layout lab's capture, which reads every other hub as its side's `*` pin.
  if (!isNoSymbolKind) {
    const inboundHub = document.createElement("div");
    inboundHub.className = "symbol-anchor hub inbound overview-hub";
    card.appendChild(inboundHub);
    registerAnchor(`inbound:${NODE_HUB}`, inboundHub);
  }

  const header = document.createElement("div");
  header.className = "node-title";
  // The file's name opens its descriptions and folds them again; the evidence reader is behind More (2026-11-05).
  const name = document.createElement("button");
  name.type = "button";
  name.className = "local-file-name";
  // The text in a span of its own: the ladder scales the text, never the button's full-width box (2026-11-06).
  const nameText = document.createElement("span");
  nameText.className = "local-file-name-text";
  setSeamedText(nameText, node.name);
  // The room the node's controls take on the header's last line, the button's last inline box: on the name's last line
  // where it fits there, on a line of its own where it does not.
  const controlsRoom = document.createElement("span");
  controlsRoom.className = "local-file-name-room";
  controlsRoom.setAttribute("aria-hidden", "true");
  name.append(nameText, controlsRoom);
  name.setAttribute("aria-label", node.codeRelativePath);
  name.title = `Open ${node.name} in Reader`;
  name.addEventListener("click", event => { event.stopPropagation(); void context.readNode(node); });
  header.append(name);
  card.appendChild(header);
  // The node's controls follow the name in its header, and in its focus order.
  const actions = document.createElement("div");
  actions.className = "local-card-actions";
  const filePin = document.createElement("button");
  filePin.type = "button";
  filePin.className = "local-file-pin";
  filePin.setAttribute("aria-label", `Pin ${node.name}`);
  filePin.setAttribute("aria-pressed", String(presentation.filePinned));
  filePin.title = presentation.filePinned ? "Unpin this file" : "Pin this file and its connections";
  filePin.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${PIN_GLYPH}"/></svg>`;
  filePin.addEventListener("click", event => {
    event.stopPropagation();
    if (presentation.filePinned) context.unpinNode(node.id);
    else context.togglePinnedSymbol(node.id, "*");
  });
  actions.append(filePin);

  const more = document.createElement("button");
  more.type = "button";
  more.className = "local-file-more";
  more.setAttribute("aria-label", `More actions for ${node.name}`);
  more.setAttribute("aria-haspopup", "menu");
  more.title = `More actions for ${node.name}`;
  more.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>';
  more.addEventListener("click", event => { event.stopPropagation(); void context.showNodeActions(node, undefined, actionAnchor(more)); });
  actions.append(more);

  const close = document.createElement("button");
  close.type = "button";
  close.className = "local-file-close";
  close.title = "Close this expansion; keep symbols needed by other pins";
  close.setAttribute("aria-label", `Close ${node.name}`);
  close.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
  close.addEventListener("click", event => { event.stopPropagation(); context.closeNode(node.id); });
  const { subject } = presentation;
  // Every card but the subject's can be made the subject: the one visible way to go there, since a double-click
  // reached the card's click twice first (the owner's challenge, 2026-10-14; one grammar for every input, 2026-10-15).
  if (!subject) {
    const recentre = document.createElement("button");
    recentre.className = "local-file-recentre";
    recentre.title = "Make this file the subject: the map draws its neighbourhood around it";
    recentre.setAttribute("aria-label", `Centre on ${node.name}`);
    recentre.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="3.5"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/></svg>';
    recentre.addEventListener("click", event => { event.stopPropagation(); void context.recenterNode(node); });
    actions.append(recentre);
  }
  if (hasCloseAction(presentation)) actions.append(close);
  header.append(actions);

  const pathElement = document.createElement("div");
  pathElement.className = "node-path";
  setSeamedText(pathElement, node.codeRelativePath);
  card.appendChild(pathElement);

  const partitionedEntries = partitionRuntimeEntries(node);
  const cardDoorwayInfo = formatRuntimeEntryBadge(partitionedEntries.fileLevel, false);
  if (cardDoorwayInfo) {
    card.classList.add("card-doorway");
    card.dataset.doorway = "true";
    card.dataset.doorwayKind = cardDoorwayInfo.kind;
    card.title = `${card.title}\n${cardDoorwayInfo.tooltip}`;
    const badge = document.createElement("div");
    badge.className = "card-doorway-badge";
    badge.title = cardDoorwayInfo.tooltip;
    badge.setAttribute("aria-label", cardDoorwayInfo.tooltip.replace(/\n/gu, "; "));
    badge.innerHTML = `<svg class="card-doorway-badge__icon" viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${DOORWAY_GLYPH}"/></svg>`;
    const primaryText = document.createElement("span");
    primaryText.className = "card-doorway-badge__label";
    setSeamedText(primaryText, cardDoorwayInfo.primary);
    badge.append(primaryText);
    if (cardDoorwayInfo.extraLabel) {
      const extra = document.createElement("span");
      extra.className = "card-doorway-badge__more";
      extra.textContent = cardDoorwayInfo.extraLabel;
      badge.append(extra);
    }
    card.appendChild(badge);
  }

  card.appendChild(createSymbolSection(context, presentation, node, columnRole, partitionedEntries.bySymbol, shouldRenderSymbol));

  // A card whose file tests use wears the tests' ring whatever the sidebar's switches say (the owner, 2026-11-27: "those
  // rings are exactly what should make the user _want_ to enable 'Show Tests' ... The test-backed and doc-backed nodes
  // are things which are somehow 'truer' than others"); the row naming the tests is what Show Tests shows. A test file
  // or document never wears the ring.
  const backing = archetype !== "test" && !isDocument ? presentation.testBacking : undefined;
  if (backing && backing.length > 0) {
    card.classList.add("test-backed");
    card.dataset.testCount = String(backing.length);
    if (presentation.showTests) {
      const coverage = document.createElement("div");
      coverage.className = "node-tests";
      const label = document.createElement("span");
      label.className = "node-tests__label";
      label.textContent = backing.length === 1 ? "Test" : "Tests";
      coverage.appendChild(label);
      backing.slice(0, 3).forEach(testNode => {
        const tag = document.createElement("span");
        tag.className = "node-tests__item";
        tag.textContent = formatTestBadgeLabel(testNode, presentation.hasBareNameCollision?.(testNode.name) ?? false);
        tag.title = testNode.codeRelativePath;
        coverage.appendChild(tag);
      });
      if (backing.length > 3) {
        const remainder = document.createElement("span");
        remainder.className = "node-tests__more";
        remainder.textContent = `+${backing.length - 3}`;
        coverage.appendChild(remainder);
      }
      const coverageTitle = backing.map(test => test.codeRelativePath).join("\n");
      card.title = `${card.title}\nTest coverage:\n${coverageTitle}`;
      card.appendChild(coverage);
    }
  }

  if (archetype !== "related-doc" && archetype !== "document") {
    const docs = presentation.docBacking;
    if (docs && docs.length > 0) {
      card.classList.add("doc-backed");
      card.dataset.docCount = String(docs.length);
      const docTitle = [...new Set(docs.map(doc => doc.path))].join("\n");
      card.title = `${card.title}\nDocumentation:\n${docTitle}`;
    }
  }

  const directory = document.createElement("div");
  directory.className = "node-directory";
  directory.textContent = parentDirectory(node.codeRelativePath) || "(root)";
  card.appendChild(directory);

  // A press on the card's body is handled by `localView/controller.ts` (toggling hop focus via pointer or keyboard
  // `Enter`/`Space` on `.node-card`, while `.local-file-name` opens the Reader); stop bubbling clicks to empty canvas.
  card.addEventListener("click", event => event.stopPropagation());

  context.attachReading?.(card, node);
  return card;
}

/**
 * A closed directory's box: a pseudo-node with no symbols in the membrane's
 * style, named and counted. The whole box opens the directory (the owner,
 * 2026-11-15: the far zoom is "the primary place in which a user would
 * _want_ to open a directory node", and a text button drawn at the map's
 * scale was 7 px tall there or not drawn): a click or tap anywhere on it, or
 * Enter or Space. Its name is the handle, a button led by a disclosure
 * chevron pointing right, as a file tree draws a folded directory, which
 * says the act and the directory and takes the keyboard; the evidence reader
 * is behind More, as a file's is. It carries no pin: a directory with a party
 * file under it is at least encasing, so no wire ever reaches a closed box.
 */
export function createClosedDirectory(context: CardContext, closed: ClosedDirectory): HTMLElement {
  const box = document.createElement("div");
  box.className = "local-directory-closed";
  box.dataset.directory = closed.path;
  box.title = `Open ${closed.path}`;
  const name = document.createElement("button");
  name.type = "button";
  name.className = "local-directory-closed__name local-directory-handle local-directory-open";
  name.innerHTML = chevronMarkup(false);
  const text = document.createElement("span");
  text.className = "local-directory-closed__text";
  setSeamedText(text, closed.name);
  name.append(text);
  name.setAttribute("aria-label", `Open ${closed.path}`);
  name.setAttribute("aria-expanded", "false");
  name.title = `Open ${closed.path}: show the files and subdirectories inside`;
  // What it holds is drawn, not written, in the skin with cells: the button's description says it.
  name.setAttribute("aria-description", countsOf(closed.files, closed.directories));
  const count = document.createElement("div");
  count.className = "local-directory-closed__count";
  count.textContent = countsOf(closed.files, closed.directories);
  const more = document.createElement("button");
  more.type = "button";
  more.className = "local-directory-actions";
  more.setAttribute("aria-label", `More actions for ${closed.path}`);
  more.setAttribute("aria-haspopup", "menu");
  more.title = `More actions for ${closed.path}`;
  more.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>';
  more.addEventListener("click", event => { event.stopPropagation(); void context.showDirectoryActions(closed.path, actionAnchor(more)); });
  const room = document.createElement("span");
  room.className = "local-directory-closed__room";
  room.setAttribute("aria-hidden", "true");
  box.append(name, count, room, more);
  // Real Uses (left) and Offers (right) hip pins on visible closed folders, docking macro conduits cleanly.
  const inboundHip = document.createElement("div");
  inboundHip.className = "symbol-anchor hub inbound folder-hip-pin";
  inboundHip.setAttribute("aria-hidden", "true");
  const outboundHip = document.createElement("div");
  outboundHip.className = "symbol-anchor hub outbound folder-hip-pin";
  outboundHip.setAttribute("aria-hidden", "true");
  box.append(inboundHip, outboundHip);
  context.registerAnchor(closed.path, "center", `inbound:${NODE_HUB}`, inboundHip);
  context.registerAnchor(closed.path, "center", `outbound:${NODE_HUB}`, outboundHip);
  if (closed.joined) {
    box.append(joinedCounts(context, closed));
    box.classList.add("local-directory-closed--counted");
  }
  // One listener for the box and its handle: the handle's own click, a pointer's or the keyboard's, arrives here too.
  box.addEventListener("click", event => { event.stopPropagation(); context.openDirectory(closed.path); });
  box.addEventListener("keydown", event => {
    if (event.target !== box || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    context.openDirectory(closed.path);
  });
  drawClosedLook(box, closed);
  return box;
}

/**
 * Under hub folding, a closed directory's control showing how many files inside connect to the pinned files, by role
 * colour, with a clear Show/unfold button. Clicking unfolds the folder's connected files directly onto the map (or
 * opens the connected-files picker with a "Show all N connected cards" action for flat folders past
 * {@link EXPLICIT_UNFOLD_DIRECT_LIMIT}); never renders a dead non-clickable span.
 */
function joinedCounts(context: CardContext, closed: ClosedDirectory): HTMLElement {
  const row = createJoinedCounts({
    path: closed.path,
    rootName: context.rootName,
    joined: closed.joined!,
    directJoined: closed.directJoined,
    joinedFiles: closed.joinedFiles,
    tag: "div",
    onToggle: path => context.toggleOpenConnected?.(path),
    onPinFile: file => context.togglePinnedSymbol(file, "*")
  });
  row.classList.add("local-directory-joined--box");
  return row;
}

/** Inputs for a folder's Show/Fold connected-files control. */
export interface JoinedControlOptions {
  rootName?: string;
  path: string;
  joined: JoinedCounts;
  fold?: boolean;
  /** True on an already-expanded encasing folder holding additional hidden connected files (`Show ● 49 more`). */
  alreadyOpen?: boolean;
  directJoined?: number;
  joinedFiles?: readonly string[];
  tag?: "div" | "span";
  onToggle: (path: string) => void;
  onPinFile?: (file: string) => void;
}

/** Human-readable total and side-by-side breakdown for tooltips, ARIA labels, and the directory More menu. */
export function describeJoinedCounts(path: string, joined: JoinedCounts, fold: boolean, rootName = "."): { total: number; shortLabel: string; fullLabel: string } {
  const total = joined.users + joined.used;
  const where = path || rootName;
  const parts: string[] = [];
  if (joined.used) parts.push(`${joined.used.toLocaleString()} ${joined.used === 1 ? "file that the pinned files use" : "files that the pinned files use"}`);
  if (joined.users) parts.push(`${joined.users.toLocaleString()} ${joined.users === 1 ? "file that uses the pinned files" : "files that use the pinned files"}`);
  const breakdown = parts.join(" and ");
  const shortLabel = fold ? `Fold connected (${total.toLocaleString()})` : `Show ${total.toLocaleString()} connected`;
  const fullLabel = fold
    ? `Fold connected (${total.toLocaleString()}): collapse ${breakdown} in ${where}`
    : `Show ${total.toLocaleString()} connected: ${breakdown} in ${where}`;
  return { total, shortLabel, fullLabel };
}

/**
 * A folder's self-evident Show/Fold connected-files control: one real working button carrying a directional
 * unfold/fold icon, a clear English verb (`Show` / `Fold`), role-coloured dot + count for each connected side
 * (Offers left, Uses right), and the `connected` noun at reading zoom. Never renders a dead `opensNothing` span.
 */
export function createJoinedCounts(options: JoinedControlOptions): HTMLElement {
  const { path, joined, fold = false, alreadyOpen = false, directJoined = 0, joinedFiles, tag = "span", onToggle, onPinFile } = options;
  const row = document.createElement(tag);
  row.className = "local-directory-joined";
  const { fullLabel } = describeJoinedCounts(path, joined, fold, options.rootName);

  const button = document.createElement("button");
  button.type = "button";
  button.className = `local-disclosure local-reveal-connections local-directory-joined__toggle${fold ? " is-folded-open" : ""}`;
  if (fold) button.setAttribute("aria-pressed", "true");
  button.setAttribute("aria-label", fullLabel);
  button.title = fullLabel;

  const icon = `<svg class="local-directory-joined__icon" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${fold ? FOLD_GLYPH : UNFOLD_GLYPH}"/></svg>`;
  button.innerHTML = icon;

  const verb = document.createElement("span");
  verb.className = "local-directory-joined__verb";
  verb.textContent = fold ? "Fold" : "Show";
  button.append(verb);

  // Preserve Offers-left / Uses-right colour coherence with role dots beside crisp high-contrast digits.
  // ASCII space text nodes between flex spans collapse visually in flexbox while keeping textContent / copy clean.
  for (const [side, count] of [["used", joined.used], ["users", joined.users]] as const) {
    if (!count) continue;
    const item = document.createElement("span");
    item.className = `local-directory-joined__count local-directory-joined__${side}`;
    const dot = document.createElement("span");
    dot.className = "local-directory-joined__dot";
    dot.setAttribute("aria-hidden", "true");
    item.append(dot, count.toLocaleString());
    button.append(" ", item);
  }

  if (!fold && alreadyOpen) {
    const more = document.createElement("span");
    more.className = "local-directory-joined__more";
    more.textContent = "more";
    button.append(" ", more);
  }

  const noun = document.createElement("span");
  noun.className = "local-directory-joined__noun";
  noun.textContent = "connected";
  button.append(" ", noun);

  const needsPicker = !fold && directJoined > EXPLICIT_UNFOLD_DIRECT_LIMIT && !!joinedFiles?.length && !!onPinFile;
  if (needsPicker) {
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-expanded", "false");
  }

  button.addEventListener("click", event => {
    event.stopPropagation();
    if (needsPicker && joinedFiles && onPinFile) {
      openConnectedPicker(button, path, joinedFiles, onToggle, onPinFile, options.rootName);
    } else {
      onToggle(path);
    }
  });
  button.addEventListener("keydown", event => event.stopPropagation());
  row.append(button);
  return row;
}

/**
 * Anchored chooser for a flat folder with more than {@link EXPLICIT_UNFOLD_DIRECT_LIMIT} direct connected files:
 * lets the user either pin individual connected files immediately or click "Show all N connected cards" to unfold
 * every connected file onto the map.
 */
export function openConnectedPicker(
  trigger: HTMLButtonElement,
  directory: string,
  files: readonly string[],
  onShowAll: (directory: string) => void,
  onPinFile: (file: string) => void,
  rootName = "."
): void {
  if (activeCellsPicker?.trigger === trigger) {
    activeCellsPicker.close(true);
    return;
  }
  activeCellsPicker?.close(false);

  const leaf = directory.split("/").pop() || rootName;
  const picker = document.createElement("div");
  picker.className = "local-cells-picker local-connected-picker";
  picker.dataset.directory = directory;
  picker.setAttribute("role", "dialog");
  picker.setAttribute("aria-label", `${files.length.toLocaleString()} connected files in ${directory || rootName}`);

  const head = document.createElement("div");
  head.className = "local-cells-picker__head";
  const title = document.createElement("span");
  title.className = "local-cells-picker__title";
  title.textContent = leaf;
  const count = document.createElement("span");
  count.className = "local-cells-picker__count";
  count.textContent = `${files.length.toLocaleString()} connected`;
  head.append(title, count);
  picker.append(head);

  const cleanup = (restoreFocus = false): void => {
    if (activeCellsPicker?.trigger === trigger) activeCellsPicker = null;
    trigger.setAttribute("aria-expanded", "false");
    picker.remove();
    document.removeEventListener("pointerdown", onOutsidePointer, true);
    window.removeEventListener("resize", onViewportChange);
    window.removeEventListener("wheel", onViewportChange, true);
    if (restoreFocus && trigger.isConnected) trigger.focus({ preventScroll: true });
  };

  const onOutsidePointer = (event: Event): void => {
    const target = event.target as Node | null;
    if (target && (picker.contains(target) || trigger.contains(target))) return;
    cleanup(false);
  };
  const onViewportChange = (event: Event): void => {
    if (event.type === "wheel" && event.target instanceof Node && picker.contains(event.target)) return;
    cleanup(false);
  };

  const showAll = document.createElement("button");
  showAll.type = "button";
  showAll.className = "local-connected-picker__show-all";
  showAll.textContent = `Show all ${files.length.toLocaleString()} connected cards`;
  showAll.addEventListener("click", event => {
    event.stopPropagation();
    cleanup(false);
    onShowAll(directory);
  });
  picker.append(showAll);

  const list = document.createElement("div");
  list.className = "local-cells-picker__list";

  const renderRows = (query: string): HTMLButtonElement[] => {
    const needle = query.trim().toLowerCase();
    const matched = needle ? files.filter(file => file.toLowerCase().includes(needle)) : files;
    const buttons: HTMLButtonElement[] = [];
    list.replaceChildren();
    for (const file of matched) {
      const displayPath = filePathOf(file);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "local-cells-picker__item local-cells-picker__item--file";
      button.dataset.path = file;
      button.setAttribute("aria-label", `Pin ${displayPath}`);
      const swatch = document.createElement("span");
      swatch.className = "local-cells-picker__swatch";
      swatch.dataset.kind = isRelatedDocId(file) || /\.(?:md|markdown)$/iu.test(file) ? "document" : "implementation";
      swatch.setAttribute("aria-hidden", "true");
      const name = document.createElement("span");
      name.className = "local-cells-picker__name";
      name.textContent = displayPath.slice(displayPath.lastIndexOf("/") + 1);
      button.append(swatch, name);
      button.addEventListener("click", event => {
        event.stopPropagation();
        cleanup(false);
        onPinFile(file);
      });
      buttons.push(button);
      list.append(button);
    }
    return buttons;
  };

  if (files.length > 12) {
    const filter = document.createElement("input");
    filter.type = "search";
    filter.className = "local-connected-picker__filter";
    filter.placeholder = "Filter connected files…";
    filter.setAttribute("aria-label", `Filter connected files in ${leaf}`);
    filter.addEventListener("input", () => { renderRows(filter.value); });
    picker.append(filter);
  }

  renderRows("");
  picker.append(list);

  picker.addEventListener("click", event => event.stopPropagation());
  picker.addEventListener("pointerdown", event => event.stopPropagation());
  picker.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      cleanup(true);
    }
  });

  document.body.append(picker);
  const anchor = trigger.getBoundingClientRect();
  const rect = picker.getBoundingClientRect();
  const margin = 12;
  const below = anchor.bottom + 6;
  const above = anchor.top - rect.height - 6;
  const preferredTop = below + rect.height <= window.innerHeight - margin
    ? below
    : above >= margin
      ? above
      : window.innerHeight - rect.height - margin;
  const top = Math.max(margin, Math.min(preferredTop, window.innerHeight - rect.height - margin));
  const left = Math.max(margin, Math.min(anchor.left, window.innerWidth - rect.width - margin));
  picker.style.left = `${left.toFixed(1)}px`;
  picker.style.top = `${top.toFixed(1)}px`;

  trigger.setAttribute("aria-expanded", "true");
  activeCellsPicker = { trigger, close: cleanup };
  document.addEventListener("pointerdown", onOutsidePointer, true);
  window.addEventListener("resize", onViewportChange);
  window.addEventListener("wheel", onViewportChange, true);
  showAll.focus({ preventScroll: true });
}

const SVG = "http://www.w3.org/2000/svg";

/** What each skin with cells holds, kept beside its box so that the far looks' drawing can be made from the card reading's rooms. */
const SKINS = new WeakMap<HTMLElement, { contents: ClosedContents; reading: SVGSVGElement; width: number; height: number }>();

/** Measured geometry of a closed directory's skin, read in one layout pass before any SVG/style writes. */
interface MeasuredClosedSkin {
  box: HTMLElement;
  skin: { contents: ClosedContents; reading: SVGSVGElement; width: number; height: number };
  width: number;
  height: number;
  tab: { moreShift: string; tabReading: string; tabRise: string } | null;
  cells: { left: number; top: number; width: number; height: number } | null;
}

/** Read layout geometry for one closed directory skin without mutating the DOM; returns null if unchanged or disconnected. */
function measureClosedSkin(box: HTMLElement): MeasuredClosedSkin | null {
  const skin = SKINS.get(box);
  if (!skin || !box.isConnected) return null;
  const width = box.offsetWidth, height = box.offsetHeight;
  if (!width || (width === skin.width && height === skin.height)) return null;
  const style = getComputedStyle(box);
  const name = box.querySelector<HTMLElement>(".local-directory-closed__name");
  const text = box.querySelector<HTMLElement>(".local-directory-closed__text");
  const more = box.querySelector<HTMLElement>(".local-directory-actions");
  let tab: MeasuredClosedSkin["tab"] = null;
  if (name && text && more) {
    const border = parseFloat(style.borderLeftWidth) || 0;
    const right = box.clientWidth - parseFloat(style.paddingRight) + 3;
    const textTop = text.offsetParent === name ? name.offsetTop + text.offsetTop : text.offsetTop;
    const textRight = (text.offsetParent === name ? name.offsetLeft : 0) + text.offsetLeft + text.offsetWidth;
    const moreLeft = Math.min(right - more.offsetWidth, textRight + 4);
    tab = {
      moreShift: `${(moreLeft - more.offsetLeft).toFixed(2)}px`,
      tabReading: (border + moreLeft + more.offsetWidth + 6).toFixed(2),
      tabRise: (border + textTop - TAB_LIFT + text.offsetHeight + 4).toFixed(2)
    };
  }
  const count = box.querySelector<HTMLElement>(".local-directory-closed__count");
  let cells: MeasuredClosedSkin["cells"] = null;
  if (count) {
    const left = count.offsetLeft, top = count.offsetTop, cellW = count.offsetWidth;
    const cellH = box.clientHeight - parseFloat(style.paddingBottom) - top;
    cells = { left, top, width: cellW, height: cellH };
  }
  return { box, skin, width, height, tab, cells };
}

/** Apply pre-measured tab outline, More shift, and reading-size cells for one closed directory skin (write-only). */
function applyClosedSkin(measured: MeasuredClosedSkin): void {
  const { box, skin, width, height, tab, cells } = measured;
  skin.width = width;
  skin.height = height;
  if (tab) {
    box.style.setProperty("--tab-more-shift", tab.moreShift);
    box.dataset.tabReading = tab.tabReading;
    box.dataset.tabRise = tab.tabRise;
  }
  drawTabsWithSize(box, width, height);
  if (cells) {
    const svg = skin.reading;
    svg.setAttribute("width", cells.width.toFixed(2));
    svg.setAttribute("height", cells.height.toFixed(2));
    svg.setAttribute("viewBox", `0 0 ${cells.width.toFixed(2)} ${cells.height.toFixed(2)}`);
    svg.style.left = `${cells.left}px`;
    svg.style.top = `${cells.top}px`;
    svg.innerHTML = fieldMarkup(cellField(skin.contents, fieldBands({ width: cells.width, height: cells.height })), cells.width, cells.height);
  }
}

/**
 * Draw a batch of closed directory skins in two phases (all reads, then all writes) so large directory renders
 * incur a single layout pass instead of N interleaved reflows.
 */
export function drawClosedSkins(boxes: Iterable<HTMLElement>): void {
  const measured: MeasuredClosedSkin[] = [];
  for (const box of boxes) {
    const item = measureClosedSkin(box);
    if (item) measured.push(item);
  }
  for (const item of measured) applyClosedSkin(item);
}

/**
 * Draw a closed directory's tab outline, More shift, and reading-size cells once laid out, skipping work when the box's
 * size has not changed. Called both synchronously after layout measurement (so transition captures never race the
 * initial ResizeObserver delivery, 2026-11-24) and on subsequent resizes.
 */
export function drawClosedSkin(box: HTMLElement): void {
  const item = measureClosedSkin(box);
  if (item) applyClosedSkin(item);
}

/** How far the folder's tab lifts its handle above the box's own padding, so that the name stands in the tab's middle and the body's top edge clear of the cells. */
export const TAB_LIFT = 4;

/**
 * Draw a closed directory as a folder-tab skin holding a kind-coloured cell for each file directly in it and a small
 * folder skin for each directory inside. The cells and the folder's outline are drawn from the box's measured layout
 * whenever the box's size changes, without changing its size, controls, or actions.
 */
function drawClosedLook(box: HTMLElement, closed: ClosedDirectory): void {
  box.classList.add("local-closed--cells", "local-closed-shape--tab", "local-closed-cells--kind");
  box.title = `Open ${closed.path}: ${countsOf(closed.files, closed.directories)}`;
  const reading = document.createElementNS(SVG, "svg");
  reading.classList.add("local-closed-cells");
  reading.setAttribute("aria-hidden", "true");
  box.append(reading);
  const outline = document.createElementNS(SVG, "svg");
  outline.classList.add("local-closed-outline");
  outline.setAttribute("aria-hidden", "true");
  outline.innerHTML = '<path class="local-closed-outline__look" data-look="reading"/>';
  box.prepend(outline);
  const contents: ClosedContents = closed.contents ?? { files: [], subdirectories: [] };
  SKINS.set(box, { contents, reading, width: 0, height: 0 });
  observeLayout(box, () => drawClosedSkin(box));
}

/** Call draw once the box is laid out and again whenever its size changes. */
function observeLayout(box: HTMLElement, draw: () => void): void {
  if (typeof ResizeObserver === "undefined") return;
  new ResizeObserver(() => { if (box.isConnected && box.offsetWidth) draw(); }).observe(box);
}

/** Draw a closed directory's folder-tab outline from its measured layout. */
export function drawTabs(box: HTMLElement): void {
  if (!box.offsetWidth) return;
  drawTabsWithSize(box, box.offsetWidth, box.offsetHeight);
}

function drawTabsWithSize(box: HTMLElement, width: number, height: number): void {
  const outline = box.querySelector<SVGSVGElement>(":scope > .local-closed-outline");
  if (!outline || !width) return;
  const rise = Number(box.dataset.tabRise), tab = Number(box.dataset.tabReading);
  if (!Number.isFinite(rise) || !Number.isFinite(tab)) return;
  outline.setAttribute("width", String(width));
  outline.setAttribute("height", String(height));
  outline.setAttribute("viewBox", `0 0 ${width} ${height}`);
  const path = tabOutline(width, height, { width: tab, rise }, TAB_CORNER, 0.5);
  outline.querySelector('[data-look="reading"]')?.setAttribute("d", path);
  box.style.setProperty("--tab-clip-reading", `path("${path}")`);
}

let veils = 0;

const escapeText = (text: string): string => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

/** A small folder's tab among the cells: how far it rises above the body's top edge, and how far its contents stand lower for it. */
const NEST_TAB = { rise: 2.5, drop: 1 } as const;

/**
 * A small folder skin inside a cell field, with its tab. The mask, where the field's end fades it, is a group's around
 * it: a mask is read in the user space of the element that names it, which the path's own move would shift.
 */
function skinPath(skin: Rect, mask: string): string {
  const tab = { width: Math.max(5, Math.min(skin.w * 0.45, 14)), rise: NEST_TAB.rise };
  const path = `<path class="local-cell-skin" transform="translate(${skin.x.toFixed(2)} ${skin.y.toFixed(2)})" d="${tabOutline(skin.w, skin.h, tab, 3)}"/>`;
  return mask ? `<g${mask}>${path}</g>` : path;
}

/**
 * A field's drawing: each directory inside as a folder skin around its own cells and the skins inside it, which says its
 * name and what it holds on hover; each file's cell, coloured by the kind the 3D map gives it, which says its file's
 * name on hover; and the veils. A cell that fades under a veil, or stands for what the room left out, names no file.
 * A handle's marks (`marked`) carry no words in the drawing: their buttons over it say the names.
 */
function fieldMarkup(field: CellField, width: number, height: number, marked = false): string {
  const id = `local-cells-veil-${veils += 1}`;
  const ends = field.veils.filter(veil => veil.of === "field");
  // Two masks: the cells fade under every veil, the skins' outlines only under the field's own end.
  const cellsMask = field.veils.length ? ` mask="url(#${id}-cells)"` : "", skinsMask = ends.length ? ` mask="url(#${id}-skins)"` : "";
  // A handle's line marks each of its own marks by its place among them, the skins first, so that its press can light it.
  const mark = (order: number | undefined): string => (order === undefined ? "" : ` data-mark="${order}"`);
  const circle = (c: Cell, order?: number): string => {
    // The kind's colour is the stylesheet's (local.css), from the palette, so that a palette chosen later re-colours the
    // cell; so is the marble's far tint, mixed there from the two shares the cell carries (2026-11-17).
    const shares = c.marble ? ` style="--offers-share: ${c.marble.offers.toFixed(4)}; --uses-share: ${c.marble.uses.toFixed(4)}"` : "";
    const at = `cx="${c.x.toFixed(2)}" cy="${c.y.toFixed(2)}" r="${c.r}" data-kind="${cellKind(c.kind)}"${c.joined ? " data-joined" : ""}${shares}${mark(order)}`;
    if (!c.name) return `<circle class="local-cell" ${at}/>`;
    return marked ? `<circle class="local-cell local-cell--named" ${at}/>` : `<circle class="local-cell local-cell--named" ${at}><title>${escapeText(c.name)}</title></circle>`;
  };
  const cells = (list: readonly Cell[], from?: number): string =>
    (list.length ? `<g${cellsMask}>${list.map((c, index) => circle(c, from === undefined ? undefined : from + index)).join("")}</g>` : "");
  const drop = ` transform="translate(0 ${NEST_TAB.drop})"`;
  const nest = (skin: Skin, order?: number): string => `<g class="local-cell-nest"${mark(order)}>${marked ? "" : `<title>${escapeText(skin.name)}: ${countsOf(skin.total, skin.directories)}</title>`}`
    + `${skinPath(skin, skinsMask)}<g${drop}>${skin.skins.map(inner => nest(inner)).join("")}${cells(skin.cells)}</g></g>`;
  const parts = `${field.skins.map((skin, index) => nest(skin, marked ? index : undefined)).join("")}${cells(field.cells, marked ? field.skins.length : undefined)}`;
  if (!field.veils.length) return `<g>${parts}</g>`;
  const frame = `maskUnits="userSpaceOnUse" x="-4" y="-4" width="${(width + 8).toFixed(2)}" height="${(height + 8).toFixed(2)}"><rect x="-4" y="-4" width="${(width + 8).toFixed(2)}" height="${(height + 8).toFixed(2)}" fill="${MASK_KEEP}"/>`;
  const gradient = (veil: Rect, index: number): string => `<linearGradient id="${id}-${index}" x1="${veil.x.toFixed(2)}" x2="${(veil.x + veil.w).toFixed(2)}" y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${MASK_KEEP}"/><stop offset="1" stop-color="${MASK_FADE}"/></linearGradient>`;
  const fade = (veil: Rect, index: number): string => `<rect x="${veil.x.toFixed(2)}" y="${(veil.y - 3).toFixed(2)}" width="${(veil.w + 1).toFixed(2)}" height="${(veil.h + 6).toFixed(2)}" fill="url(#${id}-${index})"/>`;
  const indexed = field.veils.map((veil, index) => ({ veil, index }));
  return `<defs>${indexed.map(each => gradient(each.veil, each.index)).join("")}`
    + `<mask id="${id}-cells" ${frame}${indexed.map(each => fade(each.veil, each.index)).join("")}</mask>`
    + (ends.length ? `<mask id="${id}-skins" ${frame}${indexed.filter(each => each.veil.of === "field").map(each => fade(each.veil, each.index)).join("")}</mask>` : "")
    + `</defs><g>${parts}</g>`;
}

/** What a handle's marks do when pressed: a file's cell pins the file, a directory's skin opens the directory. */
export interface HiddenCellActions {
  rootName?: string;
  pin(file: string): void;
  open(directory: string): void;
}

/** Maximum width of inline hidden-file cells in a directory header line so wide headers fade cleanly into a veil instead of forming long dot strings. */
const MAX_INLINE_CELLS_WIDTH = 88;

/** A cell's kind as the stylesheet colours it, its archetype's: a file no reader read, `unsupported`, is sunk in no kind's colour (local.css). */
const cellKind = (kind: string | undefined): string => spatialKindOf(kind);

/**
 * The scan root's line for its own files the picture does not draw (2026-12-03): its unsupported files that Display's
 * Show Unsupported Files unticked leaves undrawn, and under Pin That Many Use its files connected to a pin that the budget leaves
 * among its cells. The root has no handle of its own for the cells a drawn directory shows for what it holds and does
 * not draw, so they stand on this line, at the picture's head, named as the top bar names the root, so that
 * whose its files are is said as a folder's handle says whose its cells are; with their count, and the same one trigger
 * opens the same fan-out picker, from which a pin draws a file in its own place, standing back. Never a box: no tab, no
 * outline, since a folder the product made up is a lie about the disk (the owner, 2026-12-03). It stood at the
 * picture's foot until 2026-12-04, where a stranger took it for the card above it; the head was tried beside it the day
 * before and is the one form since the owner's "Agreed that at the head of the local map is preferable". A count alone in
 * the manner of a card's "+4 unconnected" was drawn beside it for the owner's eye and taken out: it read as the card's
 * control above it, and the cells' line already fades past its width and keeps its count, however many files it holds.
 */
export function createRootUnsupported(context: CardContext, hidden: HiddenContents): HTMLElement {
  // Unsupported files alone are counted in their word; with a hub's undrawn joined files among them, the count alone.
  const count = hidden.files.length;
  const said = hidden.contents.files.every(file => file.kind === UNSUPPORTED_KIND) ? UNSUPPORTED_COUNT(count) : count.toLocaleString();
  const why = `${said} at the top level`;
  const place = document.createElement("div");
  place.className = "local-unsupported-place";
  place.setAttribute("role", "group");
  place.setAttribute("aria-label", `${context.rootName || "."}: ${said}`);
  const actions: HiddenCellActions = { rootName: context.rootName, pin: file => context.togglePinnedSymbol(file, "*"), open: () => undefined };
  const line = document.createElement("div");
  line.className = "local-unsupported-place__cells";
  line.title = why;
  const cells = createHiddenCells("", hidden, actions);
  const words = document.createElement("span");
  words.className = "local-unsupported-place__count";
  words.textContent = said;
  const name = document.createElement("span");
  name.className = "local-unsupported-place__name";
  name.textContent = context.rootName || ".";
  line.append(name);
  if (count > 0) line.append(cells, words);
  // Under hub folding, the scan root's own connected files (folded or explicitly unfolded) get a working Show/Fold button.
  if (hidden.asked) {
    line.append(createJoinedCounts({
      path: "",
      rootName: context.rootName,
      joined: hidden.asked,
      fold: true,
      onToggle: path => context.toggleOpenConnected?.(path),
      onPinFile: file => context.togglePinnedSymbol(file, "*")
    }));
  } else if (hidden.joined) {
    line.append(createJoinedCounts({
      path: "",
      rootName: context.rootName,
      joined: hidden.joined,
      directJoined: hidden.directJoined,
      joinedFiles: hidden.joinedFiles,
      onToggle: path => context.toggleOpenConnected?.(path),
      onPinFile: file => context.togglePinnedSymbol(file, "*")
    }));
  }
  place.append(line);
  return place;
}

/**
 * What a directory drawn only around the pinned picture does not draw, as marks in its handle's line in place of the
 * count's words (the Hidden Files trial, 2026-11-17; the owner: "Could those be represented as cute little cells that
 * could be clicked on to expand them into fuller-sized nodes?"): a closed directory's own cell for each file and its
 * small skin for each directory, drawn by the closed look's own arithmetic and markup, as many whole marks as the line
 * leaves room for after the directory's name, the last fading under a veil where more are held (`lineMarks`). The line
 * is drawn again whenever the room the line leaves it changes, at every look, since from the connections look out the
 * whole line is held at the file names' size. What the marks are and do is {@link markToolbar}'s.
 */
export function createHiddenCells(directory: string, hidden: HiddenContents, actions: HiddenCellActions): HTMLElement {
  const { contents } = hidden;
  const line = markToolbar("span", "local-directory-cells", directory, hidden, actions, CELLS_LEAD, (width, height) => {
    const innerWidth = Math.max(0, width - CELLS_LEAD);
    const innerHeight = height || HANDLE_LINE;
    const drawn = lineMarks(contents, { width: innerWidth, height: innerHeight });
    if (!drawn.marks.length) {
      return { field: drawn.field, trigger: null, markByPath: new Map(), width: innerWidth, height: innerHeight };
    }
    const markByPath = new Map<string, number>();
    for (const [order, mark] of drawn.marks.entries()) {
      const path = mark.of === "directory" ? hidden.directories[mark.index] : hidden.files[mark.index];
      if (path !== undefined) markByPath.set(path, order);
    }
    const span = drawn.marks[drawn.marks.length - 1].right;
    const triggerW = Math.min(Math.max(24, width), Math.max(24, span + 6));
    const triggerX = Math.max(0, Math.min(width - triggerW, CELLS_LEAD - 3));
    return {
      field: drawn.field,
      trigger: { x: triggerX, y: 0, w: triggerW, h: innerHeight },
      markByPath,
      width: innerWidth,
      height: innerHeight
    };
  });
  const natural = lineMarks(contents, { width: Infinity, height: HANDLE_LINE }).natural;
  line.style.maxWidth = `${Math.max(28, CELLS_LEAD + Math.min(MAX_INLINE_CELLS_WIDTH, natural)).toFixed(2)}px`;
  return line;
}

/**
 * The same marks under the handle's line (Hidden Files' "Cells under name", 2026-11-17), at the reading look, in the
 * height the handle's strip already keeps free under the line, as a closed directory's own field: `fieldBands` and
 * `cellField` on that room, skins first, the field's own veils. Instead of exposing tiny per-dot buttons, the drawn
 * cluster acts as one generous (>= 28×24) hit target (`clusterBounds`) that opens a spacious fan-out picker popover
 * while keeping open air outside the cluster free for the directory handle beneath it.
 */
export function createHiddenField(directory: string, hidden: HiddenContents, actions: HiddenCellActions): HTMLElement {
  const { contents } = hidden;
  return markToolbar("div", "local-directory-field", directory, hidden, actions, 0, (width, height) => {
    const field = cellField(contents, fieldBands({ width, height }));
    const trigger = clusterBounds(field, { width, height }, 28, 24);
    const markByPath = new Map<string, number>();
    for (const [drawn, skin] of field.skins.entries()) {
      const index = contents.subdirectories.findIndex(sub => sub.name === skin.name);
      if (index >= 0 && hidden.directories[index] !== undefined) markByPath.set(hidden.directories[index], drawn);
    }
    for (const [at, c] of field.cells.entries()) {
      const index = c.name === undefined ? -1 : contents.files.findIndex(file => file.name === c.name);
      if (index >= 0 && hidden.files[index] !== undefined) markByPath.set(hidden.files[index], field.skins.length + at);
    }
    return { field, trigger, markByPath, width, height };
  });
}

/** A drawing of a directory's marks in a room: what to draw, the cluster trigger box (or null if empty), and a map from item path to drawn mark index. */
type MarkDrawing = (width: number, height: number) => {
  field: CellField;
  trigger: Rect | null;
  markByPath: Map<string, number>;
  width: number;
  height: number;
};

/** Singleton active fan-out picker for hidden-file cell clusters so opening one closes any other cleanly. */
let activeCellsPicker: { trigger: HTMLButtonElement; close: (restoreFocus?: boolean) => void } | null = null;

function openCellsPicker(
  trigger: HTMLButtonElement,
  directory: string,
  hidden: HiddenContents,
  actions: HiddenCellActions,
  highlightPath: (path: string | null) => void
): void {
  if (activeCellsPicker?.trigger === trigger) {
    activeCellsPicker.close(true);
    return;
  }
  activeCellsPicker?.close(false);

  const rootSaid = hidden.contents.files.every(file => file.kind === UNSUPPORTED_KIND) ? UNSUPPORTED_COUNT(hidden.files.length) : countsOf(hidden.files.length, 0);
  const summary = directory === "" ? rootSaid : countsOf(hidden.files.length, hidden.directories.length);
  const leaf = directory.split("/").pop() || actions.rootName || ".";
  const picker = document.createElement("div");
  picker.className = "local-cells-picker local-closed-cells--kind";
  picker.dataset.directory = directory;
  picker.setAttribute("role", "dialog");
  picker.setAttribute("aria-label", `${summary} in ${directory || actions.rootName || "."}`);

  const head = document.createElement("div");
  head.className = "local-cells-picker__head";
  const title = document.createElement("span");
  title.className = "local-cells-picker__title";
  title.textContent = leaf;
  const count = document.createElement("span");
  count.className = "local-cells-picker__count";
  count.textContent = summary;
  head.append(title, count);
  picker.append(head);

  const list = document.createElement("div");
  list.className = "local-cells-picker__list";
  const items: HTMLButtonElement[] = [];

  const cleanup = (restoreFocus = false): void => {
    if (activeCellsPicker?.trigger === trigger) activeCellsPicker = null;
    trigger.setAttribute("aria-expanded", "false");
    highlightPath(null);
    picker.remove();
    document.removeEventListener("pointerdown", onOutsidePointer, true);
    window.removeEventListener("resize", onViewportChange);
    window.removeEventListener("wheel", onViewportChange, true);
    if (restoreFocus && trigger.isConnected) trigger.focus({ preventScroll: true });
  };

  const onOutsidePointer = (event: Event): void => {
    const target = event.target as Node | null;
    if (target && (picker.contains(target) || trigger.contains(target))) return;
    cleanup(false);
  };

  const onViewportChange = (event: Event): void => {
    if (event.type === "wheel" && event.target instanceof Node && picker.contains(event.target)) return;
    cleanup(false);
  };

  hidden.directories.forEach((path, index) => {
    const sub = hidden.contents.subdirectories[index];
    const button = document.createElement("button");
    button.type = "button";
    button.className = "local-cells-picker__item local-cells-picker__item--directory";
    button.dataset.kind = "directory";
    button.dataset.path = path;
    button.setAttribute("aria-label", `Open ${path}`);
    const swatch = document.createElement("span");
    swatch.className = "local-cells-picker__swatch";
    swatch.dataset.kind = "directory";
    swatch.setAttribute("aria-hidden", "true");
    const name = document.createElement("span");
    name.className = "local-cells-picker__name";
    name.textContent = sub?.name ?? path.split("/").pop() ?? path;
    const meta = document.createElement("span");
    meta.className = "local-cells-picker__meta";
    meta.textContent = sub ? countsOf(sub.total, sub.subdirectories.length) : "";
    button.append(swatch, name, meta);
    button.addEventListener("pointerenter", () => highlightPath(path));
    button.addEventListener("pointerleave", () => highlightPath(null));
    button.addEventListener("focus", () => highlightPath(path));
    button.addEventListener("click", event => {
      event.stopPropagation();
      cleanup(false);
      actions.open(path);
    });
    items.push(button);
    list.append(button);
  });

  hidden.files.forEach((path, index) => {
    const file = hidden.contents.files[index];
    const kind = cellKind(file?.kind);
    const displayPath = filePathOf(path);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "local-cells-picker__item local-cells-picker__item--file";
    button.dataset.kind = "file";
    button.dataset.path = path;
    button.setAttribute("aria-label", `Pin ${displayPath}`);
    // A file no reader read whole says why on hover, as its card and its search row do: its cell's kind is its archetype.
    const unsupported = unsupportedReason({ codePath: displayPath, archetype: file?.kind, unreadLines: file?.unreadLines });
    if (unsupported) button.title = unsupported;
    const swatch = document.createElement("span");
    swatch.className = "local-cells-picker__swatch";
    swatch.dataset.kind = kind;
    swatch.setAttribute("aria-hidden", "true");
    const name = document.createElement("span");
    name.className = "local-cells-picker__name";
    name.textContent = file?.name ?? displayPath.split("/").pop() ?? displayPath;
    button.append(swatch, name);
    button.addEventListener("pointerenter", () => highlightPath(path));
    button.addEventListener("pointerleave", () => highlightPath(null));
    button.addEventListener("focus", () => highlightPath(path));
    button.addEventListener("click", event => {
      event.stopPropagation();
      cleanup(false);
      actions.pin(path);
    });
    items.push(button);
    list.append(button);
  });

  picker.append(list);
  picker.addEventListener("click", event => event.stopPropagation());
  picker.addEventListener("pointerdown", event => event.stopPropagation());
  picker.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      cleanup(true);
      return;
    }
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    if (!items.length) return;
    let next = -1;
    if (event.key === "ArrowDown") next = at < 0 ? 0 : (at + 1) % items.length;
    else if (event.key === "ArrowUp") next = at < 0 ? items.length - 1 : (at - 1 + items.length) % items.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    if (next >= 0) {
      event.preventDefault();
      event.stopPropagation();
      items[next].focus({ preventScroll: true });
    }
  });

  document.body.append(picker);
  const anchor = trigger.getBoundingClientRect();
  const rect = picker.getBoundingClientRect();
  const margin = 12;
  const below = anchor.bottom + 6;
  const above = anchor.top - rect.height - 6;
  const preferredTop = below + rect.height <= window.innerHeight - margin
    ? below
    : above >= margin
      ? above
      : window.innerHeight - rect.height - margin;
  const top = Math.max(margin, Math.min(preferredTop, window.innerHeight - rect.height - margin));
  const left = Math.max(margin, Math.min(anchor.left, window.innerWidth - rect.width - margin));
  picker.style.left = `${left.toFixed(1)}px`;
  picker.style.top = `${top.toFixed(1)}px`;

  trigger.setAttribute("aria-expanded", "true");
  activeCellsPicker = { trigger, close: cleanup };
  document.addEventListener("pointerdown", onOutsidePointer, true);
  window.addEventListener("resize", onViewportChange);
  window.addEventListener("wheel", onViewportChange, true);
  items[0]?.focus({ preventScroll: true });
}

/**
 * A directory's hidden-file marks as the reader meets them, in the line or under it: the cell SVG keeps its exact visual
 * form, while a single generous cluster trigger (>= 24 px) spans the drawn marks and opens an anchored fan-out picker
 * with spacious >= 34 px items so no one ever has to aim at a 7 px dot.
 */
function markToolbar(tag: "span" | "div", className: string, directory: string, hidden: HiddenContents, actions: HiddenCellActions, svgLeft: number, draw: MarkDrawing): HTMLElement {
  const element: HTMLElement = document.createElement(tag);
  element.className = `${className} local-closed-cells--kind`;
  element.dataset.directory = directory;
  const svg = document.createElementNS(SVG, "svg");
  svg.classList.add("local-handle-cells");
  // Under the hub trial, a line holding cells joined to the pins says so once, so that the stylesheet fades the rest of
  // its cells by a plain attribute rather than a `:has()` the page re-matches on every change (local.css).
  if (hidden.contents.files.some(file => file.joined)) svg.dataset.joined = "";
  svg.setAttribute("aria-hidden", "true");
  svg.style.left = `${svgLeft}px`;
  element.append(svg);

  const summary = countsOf(hidden.files.length, hidden.directories.length);
  const leaf = directory.split("/").pop() || actions.rootName || ".";
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "local-directory-cells-trigger";
  trigger.dataset.directory = directory;
  trigger.dataset.hiddenCount = String(hidden.directories.length + hidden.files.length);
  trigger.hidden = true;
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-label", `${summary} hidden in ${directory || actions.rootName || "."}`);
  trigger.title = `${summary} in ${leaf}`;
  element.append(trigger);

  let markByPath = new Map<string, number>();
  const lightAll = (on: boolean): void => {
    for (const mark of svg.querySelectorAll<SVGElement>("[data-mark]")) mark.classList.toggle("is-lit", on);
  };
  const lightOne = (path: string | null): void => {
    const target = path !== null ? markByPath.get(path) : undefined;
    for (const mark of svg.querySelectorAll<SVGElement>("[data-mark]")) {
      mark.classList.toggle("is-lit", target !== undefined && mark.dataset.mark === String(target));
    }
  };
  trigger.addEventListener("pointerenter", () => lightAll(true));
  trigger.addEventListener("pointerleave", () => {
    if (activeCellsPicker?.trigger !== trigger && trigger !== document.activeElement) lightAll(false);
  });
  trigger.addEventListener("focus", () => lightAll(true));
  trigger.addEventListener("blur", () => {
    if (activeCellsPicker?.trigger !== trigger && !trigger.matches(":hover")) lightAll(false);
  });
  trigger.addEventListener("click", event => {
    event.stopPropagation();
    openCellsPicker(trigger, directory, hidden, actions, lightOne);
  });

  const redraw = (room: Room): void => {
    const { field, trigger: bounds, markByPath: nextMarks, width, height } = draw(room.width, room.height);
    markByPath = nextMarks;
    svg.setAttribute("width", width.toFixed(2));
    svg.setAttribute("height", height.toFixed(2));
    svg.setAttribute("viewBox", `0 0 ${width.toFixed(2)} ${height.toFixed(2)}`);
    svg.innerHTML = field.cells.length || field.skins.length ? fieldMarkup(field, width, height, true) : "";
    trigger.hidden = !bounds;
    if (!bounds) {
      if (activeCellsPicker?.trigger === trigger) activeCellsPicker.close(false);
      return;
    }
    if (className === "local-directory-field") {
      Object.assign(trigger.style, {
        left: `${bounds.x.toFixed(2)}px`,
        top: `${bounds.y.toFixed(2)}px`,
        width: `${bounds.w.toFixed(2)}px`,
        height: `${bounds.h.toFixed(2)}px`
      });
    } else {
      Object.assign(trigger.style, {
        left: `${bounds.x.toFixed(2)}px`,
        width: `${bounds.w.toFixed(2)}px`
      });
    }
    if (trigger === document.activeElement || trigger.matches(":hover")) lightAll(true);
  };
  observeRoom(element, redraw);
  return element;
}

/** A toolbar's room as laid out, in whole pixels as the element reports it. */
interface Room { width: number; height: number }

const ROOM_DRAWINGS = new WeakMap<Element, (room: Room) => void>();
let roomObserver: ResizeObserver | null = null;

/**
 * Draw a handle's marks once their toolbar is laid out and again whenever its room changes. One observer serves every
 * toolbar and reads every room before it draws any: a drawing writes the toolbar's marks, so a room read after another
 * toolbar's drawing made the browser lay out the page again first, once for each toolbar, which cost a map of twenty
 * directories some 300 ms in its first frame (2026-11-18). A toolbar out of the page is not drawn, and the observer does
 * not keep it alive (Chromium holds its targets weakly, checked the same day).
 */
function observeRoom(element: HTMLElement, drawing: (room: Room) => void): void {
  if (typeof ResizeObserver === "undefined") return;
  ROOM_DRAWINGS.set(element, drawing);
  roomObserver ??= new ResizeObserver(entries => {
    const rooms: Array<[(room: Room) => void, Room]> = [];
    for (const { target } of entries) {
      const draw = ROOM_DRAWINGS.get(target);
      if (target.isConnected && draw) rooms.push([draw, { width: target.clientWidth, height: target.clientHeight }]);
    }
    for (const [draw, room] of rooms) draw(room);
  });
  roomObserver.observe(element);
}

/**
 * The air between the handle and its first mark, in the line's own units: the row's gap, which the line's box takes back
 * with a margin of its own (local.css), so that a line the room leaves no mark takes no room from the name either.
 */
const CELLS_LEAD = 4;

/** "3 files, 2 directories", either part left out at zero; "empty" when both are. */
export function countsOf(files: number, directories: number): string {
  const parts: string[] = [];
  if (files) parts.push(countOf(files, "file"));
  if (directories) parts.push(countOf(directories, "directory", "directories"));
  return parts.length ? parts.join(", ") : "empty";
}

/**
 * Creates the symbol section for a node card, including all public symbols
 * and the "Internals" pseudo-symbol.
 *
 * @param context - The card's presentation inputs and live actions
 * @param presentation - The card's values captured for this render
 * @param node - The node data
 * @param columnRole - The role of the column
 * @returns The symbol section element
 */
function createSymbolSection(
  context: CardContext,
  presentation: CardPresentation,
  node: ExplorerNodePayload,
  columnRole: ColumnRole,
  symbolEntries?: ReadonlyMap<string, readonly ExplorerEntryPoint[]>,
  shouldRenderSymbol?: (symbol: string) => boolean
): HTMLElement {
  const wrapper = document.createElement("div");
  wrapper.className = "node-symbols";

  const registerAnchor = (key: string, element: HTMLElement | null) => context.registerAnchor(node.id, columnRole, key, element);

  const hasPublicSymbols = node.publicSymbols && node.publicSymbols.length > 0;
  // A file at a past moment of the history: its count is known, its rows as they were are not kept (2026-11-19).
  const unkept = hasPublicSymbols ? 0 : node.symbolCount ?? 0;

  const archetype = (node.archetype || "").toLowerCase();
  const isAsset = archetype === "asset";
  const isDocument = archetype === "related-doc" || archetype === "document";
  const unsupported = unsupportedReason(node);
  const isNoSymbolKind = isAsset || ((isDocument || unsupported !== null) && !hasPublicSymbols);

  const parseErrorLabel = parseErrorCardLabel(node.unreadLines);
  if (unkept > 0) {
    wrapper.appendChild(unkeptSymbols(unkept));
  } else if (parseErrorLabel) {
    wrapper.appendChild(parseErrorNote(parseErrorLabel, unsupported ?? parseErrorDetailText(node.unreadLines) ?? parseErrorLabel));
  } else if (unsupported) {
    wrapper.appendChild(notSupported(unsupported));
  } else if (isDocument) {
    // Hand-authored documents carry their own opening prose in CardReading's purpose slot; avoid boilerplate text.
  } else if (!hasPublicSymbols) {
    const empty = document.createElement("div");
    empty.className = "node-meta";
    empty.textContent = "No public symbols";
    wrapper.appendChild(empty);
    // Fall through to add the Internals row as the fallback anchor
  }

  const grid = document.createElement("div");
  grid.className = "symbol-grid";

  // Build a map from symbol name to extended info (if available)
  const extendedByName = new Map<string, ExplorerPublicSymbol>();
  if (node.publicSymbolsExtended) {
    for (const ext of node.publicSymbolsExtended) {
      extendedByName.set(ext.name, ext);
    }
  }

  // Alphabetical order holds wherever a card is drawn; the layout order is applied by the branch renderer where there is a layout.
  const symbols = presentation.symbolOrder === "alphabetical" ? [...node.publicSymbols].sort(compareSymbolNames) : node.publicSymbols;
  const bareCounts = new Map<string, number>();
  for (const sym of symbols) {
    const key = symbolName({ name: sym }).toLowerCase();
    bareCounts.set(key, (bareCounts.get(key) ?? 0) + 1);
  }
  symbols.forEach(symbol => {
    if (shouldRenderSymbol && !shouldRenderSymbol(symbol)) {
      // Register explicit null anchors so hidden symbols never fall back to card/wildcard anchors (`runtime.ts`).
      registerAnchor(`inbound:${symbol}`, null);
      registerAnchor(`outbound:${symbol}`, null);
      return;
    }
    const displayLabel = displaySymbolLabel(symbol, bareCounts);
    const extended = extendedByName.get(symbol);
    const typeRefs = extended?.typeReferences;
    const hasTypeRefs = typeRefs && typeRefs.length > 0;
    const openingDoorway = formatOpeningBadge(extended);
    const entryDoorway = formatRuntimeEntryBadge(symbolEntries?.get(symbol), true);
    const doorwayInfo = openingDoorway
      ? (entryDoorway
        ? { ...openingDoorway, tooltip: `${openingDoorway.tooltip}\n${entryDoorway.tooltip}` }
        : openingDoorway)
      : entryDoorway;

    // Wrapper element for hover targeting (uses display: contents to preserve grid layout)
    const symbolRow = document.createElement("div");
    symbolRow.className = "symbol-row";
    symbolRow.dataset.nodeId = node.id;
    symbolRow.dataset.symbol = symbol;
    symbolRow.classList.toggle("symbol-pinned", presentation.isPinned(symbol));
    // A symbol pinned by name, not through its file's whole pin: only such a row stays drawn at the overview band
    // (2026-11-06; a whole-file pin is a pin of the file, which its card says there).
    symbolRow.classList.toggle("symbol-pinned-named", presentation.isDirectlyPinned(symbol));
    if (doorwayInfo) {
      symbolRow.classList.add("symbol-doorway");
      symbolRow.dataset.doorway = "true";
      symbolRow.dataset.doorwayKind = doorwayInfo.kind;
    }

    // Add hover handlers for connection highlighting
    symbolRow.addEventListener("mouseenter", () => {
      context.highlightSymbolConnections(node.id, symbol);
    });
    symbolRow.addEventListener("mouseleave", () => {
      context.clearSymbolHighlight();
    });
    // A row names its symbol; a tap on it opens or folds that symbol's description. Pinning is the adjacent explicit action.
    symbolRow.addEventListener("click", (event) => {
      event.stopPropagation();
      void context.readNode(node, symbol);
    });
    const inboundAnchor = document.createElement("div");
    inboundAnchor.className = "symbol-anchor dot inbound";
    inboundAnchor.dataset.symbol = symbol;
    symbolRow.appendChild(inboundAnchor);
    registerAnchor(`inbound:${symbol}`, inboundAnchor);

    const labelWrapper = document.createElement("div");
    labelWrapper.className = "symbol-label-wrapper";

    const label = document.createElement("button");
    label.type = "button";
    label.className = "symbol-label";
    const labelText = document.createElement("span");
    labelText.className = "symbol-label-text";
    setSeamedText(labelText, displayLabel);
    label.append(labelText);
    label.setAttribute("aria-label", `${displayLabel} in ${node.name}`);
    label.title = `Open ${displayLabel} in Reader`;
    if (doorwayInfo) label.setAttribute("aria-description", doorwayInfo.tooltip.replace(/\n/gu, "; "));
    label.addEventListener("click", event => { event.stopPropagation(); void context.readNode(node, symbol); });
    labelWrapper.appendChild(label);

    // Add type reference indicator if present
    if (hasTypeRefs) {
      const typeIndicator = createTypeReferenceIndicator(context, typeRefs);
      labelWrapper.appendChild(typeIndicator);
    }

    appendSymbolActions(context, presentation, node, symbol, labelWrapper);

    symbolRow.appendChild(labelWrapper);

    const outboundAnchor = document.createElement("div");
    outboundAnchor.className = "symbol-anchor dot outbound";
    outboundAnchor.dataset.symbol = symbol;
    symbolRow.appendChild(outboundAnchor);
    registerAnchor(`outbound:${symbol}`, outboundAnchor);

    if (doorwayInfo) {
      const badge = document.createElement("button");
      badge.type = "button";
      badge.className = "symbol-doorway-badge";
      const openings = extended?.openings ?? [];
      if (openings.length > 1) badge.setAttribute("aria-haspopup", "menu");
      badge.setAttribute("aria-label", [doorwayInfo.primary, doorwayInfo.extraLabel, symbol, node.codeRelativePath].filter(Boolean).join(" · "));
      badge.addEventListener("pointerdown", event => event.stopPropagation());
      badge.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") event.stopPropagation();
      });
      badge.addEventListener("click", event => {
        event.stopPropagation();
        if (context.focusDoorway && doorwayNeedsFocus(badge.getBoundingClientRect(),
          window.matchMedia("(any-pointer: coarse)").matches, event.detail)) {
          context.focusDoorway(badge);
          return;
        }
        const open = (binding?: ExplorerSymbolBinding): void => {
          if (binding && context.onOpenDeclaration?.(node, symbol, binding)) return;
          void context.inspectNode(node, symbol);
        };
        if (openings.length <= 1) return open(openings[0]);
        badgeMenu ??= createItemMenu();
        badgeMenu.show(actionAnchor(badge), openings.map(binding => ({
          label: binding.name, detail: node.codeRelativePath, run: () => open(binding)
        })), undefined, symbol);
      });
      badge.title = doorwayInfo.tooltip;
      badge.innerHTML = `<svg class="symbol-doorway-badge__icon" viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${DOORWAY_GLYPH}"/></svg>`;
      const primaryText = document.createElement("span");
      primaryText.className = "symbol-doorway-badge__label";
      setSeamedText(primaryText, doorwayInfo.primary);
      badge.append(primaryText);
      if (doorwayInfo.extraLabel) {
        const extra = document.createElement("span");
        extra.className = "symbol-doorway-badge__more";
        extra.textContent = doorwayInfo.extraLabel;
        badge.append(extra);
      }
      symbolRow.appendChild(badge);
    }

    grid.appendChild(symbolRow);
  });

  // Add the "Internals" pseudo-symbol at the end — represents private implementation
  // This row only has an inbound anchor (data flows IN but doesn't flow OUT to other files)
  // Skip for assets and documents — they use the node-wide hubs instead (no internal logic to represent)
  if (!isNoSymbolKind) {
    if (shouldRenderSymbol && !shouldRenderSymbol("__internals__")) {
      registerAnchor("inbound:__internals__", null);
      registerAnchor("inbound:*", null);
    } else {
      // Wrapper element for hover targeting (uses display: contents to preserve grid layout)
      const internalsRow = document.createElement("div");
      internalsRow.className = "symbol-row internals-row";
      internalsRow.dataset.nodeId = node.id;
      internalsRow.dataset.symbol = "__internals__";
      internalsRow.classList.toggle("symbol-pinned", presentation.isPinned("__internals__"));
      internalsRow.classList.toggle("symbol-pinned-named", presentation.isDirectlyPinned("__internals__"));

      // Add hover handlers for connection highlighting
      internalsRow.addEventListener("mouseenter", () => {
        context.highlightSymbolConnections(node.id, "__internals__");
      });
      internalsRow.addEventListener("mouseleave", () => {
        context.clearSymbolHighlight();
      });
      // Internals is inspectable like a public row, with a separate pin action.
      internalsRow.addEventListener("click", (event) => {
        event.stopPropagation();
        void context.inspectNode(node, "__internals__");
      });
      const internalsInbound = document.createElement("div");
      internalsInbound.className = "symbol-anchor dot inbound internals-anchor";
      internalsInbound.dataset.symbol = "__internals__";
      internalsRow.appendChild(internalsInbound);
      registerAnchor("inbound:__internals__", internalsInbound);
      registerAnchor("inbound:*", internalsInbound);

      const internalsLabel = document.createElement("div");
      internalsLabel.className = "symbol-label-wrapper internals-label";
      const internalsName = document.createElement("button");
      internalsName.type = "button";
      internalsName.className = "symbol-label internals-text";
      const internalsText = document.createElement("span");
      internalsText.className = "symbol-label-text";
      internalsText.textContent = "Internals";
      internalsName.append(internalsText);
      internalsName.setAttribute("aria-label", `Inspect Internals in ${node.name}`);
      internalsName.addEventListener("click", event => { event.stopPropagation(); void context.inspectNode(node, "__internals__"); });
      internalsLabel.append(internalsName);
      internalsLabel.title = "Internal/private implementation — data flows in but isn't exposed as public symbols";
      appendSymbolActions(context, presentation, node, "__internals__", internalsLabel);
      internalsRow.appendChild(internalsLabel);

      // Empty placeholder for the outbound column (internals don't have outbound connections)
      const internalsOutboundPlaceholder = document.createElement("div");
      internalsOutboundPlaceholder.className = "symbol-anchor-placeholder";
      internalsRow.appendChild(internalsOutboundPlaceholder);

      grid.appendChild(internalsRow);
    }
  }

  wrapper.appendChild(grid);
  return wrapper;
}

/**
 * A past moment's count of a file's public symbols, whose rows the history does not keep (2026-11-19, the first rung of
 * history in 2D). The history carries each file's kind and symbol count at every step and not the names, so the card
 * says what is known and no more: the count, in the quiet form a card uses for rows it does not draw ("+4 symbols"),
 * a fact and not a control, since nothing can show those rows. "No public symbols" would have been false. Its title and
 * spoken name say why the rows are absent.
 */
function unkeptSymbols(count: number): HTMLElement {
  const note = document.createElement("span");
  note.className = "local-disclosure local-symbols-unkept";
  note.textContent = `+${countOf(count, "symbol")}`;
  note.title = "The rows as they were are not kept at this moment of the history";
  note.setAttribute("role", "note");
  note.setAttribute("aria-label", `${countOf(count, "public symbol")}; the rows as they were are not kept at this moment`);
  return note;
}

/**
 * What a card of a file no reader read says where a card of a read file that offers nothing says "No public symbols",
 * which of an unsupported file would be false (2026-12-03: a stranger on the scanning page and two blind testers took
 * such files for read): "Not supported yet", a fact and not a control, with the kind no reader reads on hover and to
 * assistive technology. The rest of the card stands back and these words do not (local.css).
 */
function notSupported(reason: string): HTMLElement {
  const note = document.createElement("div");
  note.className = "node-meta local-unsupported";
  note.setAttribute("role", "note");
  note.title = reason;
  note.setAttribute("aria-label", `${NOT_SUPPORTED_YET}. ${reason}`);
  note.textContent = NOT_SUPPORTED_YET;
  return note;
}

/**
 * What a card of a partly-read or whole-file parse-failed file says where an unread kind says "Not supported yet":
 * a crisp parse-error line naming the exact unread lines, staying un-faded inside the receding card (local.css)
 * while any validly parsed public symbols and Internals render underneath (2026-12-08).
 */
function parseErrorNote(label: string, reason: string): HTMLElement {
  const note = document.createElement("div");
  note.className = "node-meta local-unsupported local-parse-error";
  note.setAttribute("role", "note");
  note.title = reason;
  note.setAttribute("aria-label", reason);
  note.textContent = label;
  return note;
}

/** Visible Pin and More controls beside one symbol, independent of its inspection target. */
function appendSymbolActions(context: CardContext, presentation: CardPresentation, node: ExplorerNodePayload, symbol: string, wrapper: HTMLElement): void {
  const pinned = presentation.isDirectlyPinned(symbol);
  const pin = document.createElement("button");
  pin.type = "button";
  pin.className = "local-symbol-pin";
  pin.setAttribute("aria-pressed", String(pinned));
  const action = !pinned && presentation.filePinned ? "Pin only" : "Pin";
  pin.setAttribute("aria-label", `${action} ${symbol === "__internals__" ? "Internals" : symbol} in ${node.name}`);
  pin.title = pinned ? "Release this symbol pin" : presentation.filePinned ? "Narrow the whole-file pin to this symbol" : "Pin this symbol's connections";
  pin.innerHTML = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${PIN_GLYPH}"/></svg>`;
  pin.addEventListener("click", event => { event.stopPropagation(); context.togglePinnedSymbol(node.id, symbol); });
  wrapper.append(pin);

  const more = document.createElement("button");
  more.type = "button";
  more.className = "local-symbol-more";
  more.setAttribute("aria-label", `More actions for ${symbol === "__internals__" ? "Internals" : symbol} in ${node.name}`);
  more.setAttribute("aria-haspopup", "menu");
  more.title = more.getAttribute("aria-label") ?? "More actions";
  more.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>';
  more.addEventListener("click", event => { event.stopPropagation(); void context.showNodeActions(node, symbol, actionAnchor(more)); });
  wrapper.append(more);
}

/**
 * Creates a type reference indicator element showing what types a symbol references.
 *
 * @param context - The card's live actions
 * @param typeRefs - The type references to display
 * @returns The indicator element
 */
function createTypeReferenceIndicator(
  context: CardContext,
  typeRefs: ExplorerTypeReference[]
): HTMLElement {
  const indicator = document.createElement("div");
  indicator.className = "type-refs-indicator";

  // Group by role
  const returnRefs = typeRefs.filter(r => r.role === "return");
  const paramRefs = typeRefs.filter(r => r.role === "parameter");
  const extendsRefs = typeRefs.filter(r => r.role === "extends");
  const implementsRefs = typeRefs.filter(r => r.role === "implements");

  const badges: HTMLElement[] = [];

  // Order parameter (left, uses/inbound polarity) before return (right, offers/outbound polarity) so paired
  // badges read [←][→] pointing toward their matching anchor sides rather than converging tip-to-tip;
  // under Mirror (usesFirst), local.css reverses flex order and mirrors both glyphs to match.
  if (paramRefs.length > 0) {
    const badge = createTypeBadge(context, paramRefs, "←", "param");
    badges.push(badge);
  }

  if (returnRefs.length > 0) {
    const badge = createTypeBadge(context, returnRefs, "→", "return");
    badges.push(badge);
  }

  if (extendsRefs.length > 0) {
    const badge = createTypeBadge(context, extendsRefs, "⊲", "extends");
    badges.push(badge);
  }

  if (implementsRefs.length > 0) {
    const badge = createTypeBadge(context, implementsRefs, "◇", "implements");
    badges.push(badge);
  }

  for (const badge of badges) {
    indicator.appendChild(badge);
  }

  return indicator;
}

/**
 * One place a type badge can lead to: the file that declares a type, the type as the signature writes it, and the
 * anchor of the row that declares it there, when the scan resolved the reference to a row.
 */
export interface TypeBadgeTarget {
  targetId: string;
  typeName: string;
  anchor?: string;
}

/**
 * The distinct rows a group of type references leads to, in the order written. A type the scan resolved to no file
 * leads nowhere and stays in the tooltip alone. Two types of one file are two destinations, since a badge lands on
 * the row that declares the type it names (2026-12-16; before, it opened the file from its top, so naming
 * `WorkspaceTestIndex` arrived above 29 other rows). A type written twice is one destination.
 */
export function typeBadgeTargets(refs: readonly ExplorerTypeReference[]): TypeBadgeTarget[] {
  const targets = new Map<string, TypeBadgeTarget>();
  for (const ref of refs) {
    if (!ref.isResolved || !ref.targetId) continue;
    // Two spellings of one row (`Record` and `Models.Record`) are one place; a reference with no row is told apart by its name.
    const key = `${ref.targetId}\0${ref.targetAnchor !== undefined ? `#${ref.targetAnchor}` : ref.typeName}`;
    if (!targets.has(key)) targets.set(key, { targetId: ref.targetId, typeName: ref.typeName, ...(ref.targetAnchor !== undefined ? { anchor: ref.targetAnchor } : {}) });
  }
  return [...targets.values()];
}

/** The stored form's own word for each group of type references, which names the menu of a badge's several rows. */
const TYPE_GROUP_WORDS = { return: "Returns", param: "Parameters", extends: "Extends", implements: "Implements" } as const;
const TYPE_BADGE_TITLES = { return: "Returns type", param: "Parameter type", extends: "Extends type", implements: "Implements type" } as const;

let badgeMenu: ReturnType<typeof createItemMenu> | undefined;

/**
 * Creates a single type badge element for a group of type references.
 *
 * A badge that leads to one row inspects it. A badge that leads to several offers each by its own name and its
 * file's path, since nothing on the card says which was meant. Until 2026-12-16 it opened the first, so
 * `resolveArchetype`, whose parameters name `LiveDocumentationConfig` and `WorkspaceTestIndex` in two files, could
 * only ever reach the first, even while a path through the second was selected.
 *
 * @param context - The card's live actions
 * @param refs - The type references for this badge
 * @param icon - The icon to display
 * @param kind - The kind of reference (return, param, extends, implements)
 * @returns The badge element
 */
function createTypeBadge(
  context: CardContext,
  refs: ExplorerTypeReference[],
  icon: string,
  kind: keyof typeof TYPE_GROUP_WORDS
): HTMLElement {
  const targets = typeBadgeTargets(refs);
  const badge = document.createElement(targets.length > 0 ? "button" : "span");
  badge.className = `type-badge type-badge-${kind}`;

  const typeNames = refs.map(r => r.typeName).join(", ");
  badge.title = `${TYPE_BADGE_TITLES[kind]}: ${typeNames}`;
  badge.textContent = icon;
  if (targets.length === 0) return badge;

  // Only the badge inspects the referenced file. It never pins its source row.
  badge.classList.add("type-badge-resolved", "clickable");
  (badge as HTMLButtonElement).type = "button";
  if (targets.length === 1) {
    const [only] = targets;
    badge.dataset.targetId = only.targetId;
    badge.setAttribute("aria-label", `Inspect ${only.typeName}`);
    badge.addEventListener("click", event => { event.stopPropagation(); void context.focusTypeTarget(only.targetId, only.anchor); });
    return badge;
  }

  badge.setAttribute("aria-haspopup", "menu");
  badge.setAttribute("aria-label", `Inspect ${targets.map(target => target.typeName).join(" or ")}`);
  badge.addEventListener("click", event => {
    event.stopPropagation();
    badgeMenu ??= createItemMenu();
    badgeMenu.show(actionAnchor(badge), targets.map(target => ({
      label: target.typeName,
      detail: target.targetId,
      run: () => { void context.focusTypeTarget(target.targetId, target.anchor); }
    })), undefined, TYPE_GROUP_WORDS[kind]);
  });

  return badge;
}
