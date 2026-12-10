/**
 * Renders inline file Purpose and symbol documentation on 2D Local Map cards,
 * manages connected-file menus and per-item inline description state, and
 * measures card typography rooms for the zoom-banded ladder.
 *
 * Keeps card outer boxes invariant across zoom changes in fixed-slot mode,
 * batches all DOM reads before style writes, and opens full prose in the shared
 * reader when a file or symbol name is clicked.
 */

import type { GraphFile } from "@live-documentation/engine/live-docs/graph";
import { pathTo, walk } from "@live-documentation/engine/live-docs/pathfind";
import { readMarkdownLinks, type LinkDefinitions } from "@live-documentation/engine/tooling/markdownLinks";
import type { StoredType } from "@live-documentation/stored-form";

import type { ExplorerNodePayload } from "../../../shared/types";
import { escapeHtml } from "../../graph-helpers";
import { renderMarkdown } from "../../markdown";
import { createItemMenu } from "../../panels/item-menu";
import { canonicalRefHtml, createReaderLinkHandler, type ReaderLinkContext } from "../../reader-links";
import { authoredSections, isPlaceholderPurpose } from "../../reader-sections";
import { descriptionIsOpen, type ReadingChoice } from "../../reading-state";
import type { InspectionTarget } from "../../types";
import { drawClosedSkins, drawHeldLooks } from "./card-factory";
import { CELLS } from "./closed-looks";
import { CLOSED_COUNT_PAD, CLOSED_COUNTS_BETWEEN, CLOSED_FOOT, closedFamily, countPressHeight, HANDLE_FLOOR, HANDLE_INDENT, handleParts, type ClosedSibling } from "./directory-handle";
import { chooseNameHeader, CONTROLS_GAP, HELD_BANDS, heldLineCount, heldSegments, heldTitle, rowSegments, seamLineCount, type HeldBand, type TitleRooms } from "./held-lines";
import { DOORWAY_BADGE_EXTRA, DOORWAY_BADGE_GAP, DOORWAY_BADGE_INLINE_GAP, DOORWAY_BADGE_INLINE_MIN_W, dotRoom, evenRows, FILE_KEPT_AIR, fileLineRoom, fitKept, fitLines, footHold, HEAD_SPACE, headHeight, HIGHLIGHT_BELOW, layoutTopOf, linesOf, NAME_LINE, nameFill, nameLinesHeld, nameWraps, pinDepth, type FootCount, type HeadBand } from "./ladder-rooms";
import { LAST_STEP, LOOK_BANDS, LOOK_SCALES, overviewEdge, STEP_RATIO, type ZoomLook } from "./ladder-steps";
import { onLayoutGrid } from "./layout-grid";
import { COMPACT_AIR, filesNameScale, OVERVIEW_FILES_ATTRIBUTE, pinnedRowScales, wholeNameScale } from "./overview-files";
import { READS_ATTRIBUTE } from "./reading-direction";
import type { LocalEdge, ReadingControl } from "./types";
import { seamsOf } from "./word-seams";

/**
 * What the card ladder's stylesheet reads, measured for one element and written after every reading: a custom property
 * (an empty value removes it), a `data-` attribute, or a class switched on or off.
 */
type RoomWrite = readonly [element: HTMLElement, name: string, value: string | boolean];

/**
 * The rows' even places as both their writers write them (2026-11-30): the reading's measure, from the rows' tops as
 * measured, and `markFirstPin`, from the rows' heights as last measured when the renderer stands the rows in another
 * order without a reading. Both give the bands' tops from the card's top, the first drawn row's measured top included
 * (`data-rows-top` on its grid), so that one arithmetic gives one value, and both write it with one rounding, to a
 * hundredth, never as "-0.00". Before, `markFirstPin` laid its bands from zero and wrote `toFixed` as it came: after the
 * continuing search adopted a picture without measuring the page, a row read 14.64 where the reading had written 14.63,
 * and 24 rows "-0.00" for "0.00" (AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Probes/search-steps/README.md).
 */
export function evenPlaces(rows: readonly HeadBand[], gap: number): string[] {
  return evenRows(rows, gap).map(({ shift }) => {
    const text = shift.toFixed(2);
    return text === "-0.00" ? "0.00" : text;
  });
}

/** A grid's drawn rows as bands from the card's top: its first drawn row's top as measured, and each row's height and gap after it. */
export function bandsFrom(rowsTop: number, rows: readonly { height: number; head: number }[], gap: number): HeadBand[] {
  let top = rowsTop;
  return rows.map(row => {
    const band = { top, height: row.height, head: row.head };
    top += row.height + gap;
    return band;
  });
}

/** A file's Purpose or one exact symbol's description, named by the card it is read on. */
export interface ReadingTarget { nodeId: string; symbol?: string; }

/** Canonical text, application-owned choices and the actions a card's text can lead to. */
export interface CardReadingOptions {
  links: ReaderLinkContext;
  choices(): readonly ReadingChoice[];
  /** Scene-wide default for inline card descriptions (`state.showDescriptions !== false`). */
  defaultOpen(): boolean;
  change(nodeId: string, symbol: string | undefined, open: boolean, control: ReadingControl): void;
  inspect(target: InspectionTarget, fragment?: string): void;
  navigate(node: ExplorerNodePayload): void;
}

interface ReadingBlock {
  element: HTMLElement;
  prose: HTMLElement;
  hasMore: boolean;
  hasProse: boolean;
}

interface ReadingCard {
  card: HTMLElement;
  node: ExplorerNodePayload;
  purpose: ReadingBlock | null;
  symbols: Map<string, ReadingBlock>;
  /** The file's name and each symbol's name: tapping opens full prose in the reader. */
  names: Map<string | undefined, HTMLElement>;
}

/**
 * Builds on-card explanations from the same bundled docs as the full reader. Inline summaries follow the
 * scene-wide Descriptions toggle (`defaultOpen`), with per-card and per-symbol overrides offered inside each
 * item's More menu; hover draws no text and moves nothing (the owner's verdict of 2026-11-05). The application
 * saves every choice, so what a person opened or folded is what a shared link shows. Geometry changes belong
 * to the controller and the renderer, which hold the acted-on card still while rows grow or fold short. Zoom
 * never changes a card's box: below reading scale the prose fades, while names open full descriptions in the
 * shared reader.
 */
export class CardReading {
  private readonly cards = new Map<string, ReadingCard>();
  private readonly connectionsMenu = createItemMenu();
  private readonly backReferences = new Map<string, readonly LocalEdge[]>();
  private visible = true;

  constructor(private readonly container: HTMLElement, private readonly options: CardReadingOptions) {}

  /** Release the transient menu with the Local Map. */
  dispose(): void {
    this.reset();
    this.connectionsMenu.dispose();
  }

  /** A structural render replaces cards; nothing of the old cards may act on their successors. */
  reset(): void {
    this.connectionsMenu.close();
    this.backReferences.clear();
    this.cards.clear();
  }

  /** Open the full file or symbol documentation in the shared reading dialog. */
  private openReader(node: ExplorerNodePayload, symbol?: string): void {
    if (node.archetype === "related-doc") {
      this.options.inspect({ kind: "bundled-doc", path: node.codePath });
      return;
    }
    this.options.inspect({ kind: "file", nodeId: node.id, ...(symbol ? { symbol } : {}), presentation: "reading" });
  }

  /**
   * Open the full description in the reader when a name is tapped, or toggle inline description state when
   * invoked from an item's More menu. False when the card or symbol has no prose to open or toggle.
   */
  toggle(nodeId: string, symbol: string | undefined, control: ReadingControl): boolean {
    const model = this.cards.get(nodeId);
    if (!model) return false;
    if (control === "name") {
      if (model.node.archetype === "related-doc") {
        this.openReader(model.node);
        return true;
      }
      if (symbol === undefined ? !model.purpose && !model.symbols.size : !model.symbols.has(symbol)) return false;
      // A fixed slot never opens in the layout: the name opens the full text in the reader (the 2026-11-05 comparison).
      this.openReader(model.node, symbol);
      return true;
    }
    const current = this.descriptionState(nodeId, symbol);
    if (!current) return false;
    this.options.change(nodeId, symbol, !current.shown, control);
    return true;
  }

  /**
   * Whether a 2D card or symbol carries inline description prose that can be toggled, and whether that prose is
   * currently open (held visible at reading scale). Null when no inline prose exists for the target.
   */
  descriptionState(nodeId: string, symbol?: string): { shown: boolean } | null {
    const model = this.cards.get(nodeId);
    if (!model) return null;
    if (symbol !== undefined) {
      const block = model.symbols.get(symbol);
      if (!block?.hasProse) return null;
      return { shown: this.held(nodeId, symbol) };
    }
    const describedSymbols = [...model.symbols.entries()].filter(([, block]) => block.hasProse).map(([name]) => name);
    if (!model.purpose && describedSymbols.length === 0) return null;
    const shown = this.held(nodeId) && describedSymbols.every(name => this.held(nodeId, name));
    return { shown };
  }

  /** Add canonical Purpose, symbol summaries and recorded signature facts to a newly constructed native card. */
  attach(card: HTMLElement, node: ExplorerNodePayload): void {
    const file = this.options.links.files[node.id];
    if (!file) {
      if (node.archetype !== "related-doc") return;
      const rawMarkdown = this.options.links.bundledMarkdown?.[node.codePath];
      const summary = documentSummaryOf(rawMarkdown);
      const hasMore = Boolean(rawMarkdown && summary && rawMarkdown.trim().length > summary.length);
      const purpose = summary ? this.block(node, summary, hasMore) : null;
      purpose?.element.classList.add("local-reading-purpose");
      if (purpose) card.querySelector(".node-path")?.after(purpose.element);
      if (purpose && summary) {
        const kept = document.createElement("span");
        kept.className = "local-file-kept";
        kept.setAttribute("aria-hidden", "true");
        kept.textContent = (purpose.prose.textContent ?? "").replace(/\s+/gu, " ").trim();
        card.querySelector(".node-title")?.after(kept);
      }
      const names = new Map<string | undefined, HTMLElement>();
      const title = card.querySelector<HTMLElement>(".local-file-name");
      if (title) names.set(undefined, title);
      const model: ReadingCard = { card, node, purpose, symbols: new Map(), names };
      this.cards.set(node.id, model);
      this.updateCard(model);
      return;
    }
    const summary = purposeSourceOf(file);
    // Only create the Purpose slot when the file actually has authored Purpose prose; unannotated files skip the empty
    // block and divider border, reserving only minimal --head-gap if a two-line file name needs room at connections look.
    const purpose = summary
      ? this.block(node, summary.text, false, summary.definitions)
      : null;
    purpose?.element.classList.add("local-reading-purpose");
    if (purpose) {
      // An unsupported file with an authored Purpose block keeps normal reading padding instead of compact unsupported height.
      card.classList.remove("local-file-unsupported--compact");
      card.querySelector(".node-path")?.after(purpose.element);
    }
    // The Purpose's first line as plain text, which the connections look draws under the file's held name when it fits.
    if (purpose && summary) {
      const kept = document.createElement("span");
      kept.className = "local-file-kept";
      kept.setAttribute("aria-hidden", "true");
      kept.textContent = (purpose.prose.textContent ?? "").replace(/\s+/gu, " ").trim();
      // Beside the header, not inside it: the header's text is the file's name wherever it is read.
      card.querySelector(".node-title")?.after(kept);
    }
    const symbols = new Map<string, ReadingBlock>();
    const names = new Map<string | undefined, HTMLElement>();
    const model = { card, node, purpose, symbols, names };
    this.cards.set(node.id, model);

    const title = card.querySelector<HTMLElement>(".local-file-name");
    if (title) names.set(undefined, title);
    for (const row of card.querySelectorAll<HTMLElement>(".symbol-row:not(.internals-row)")) {
      const name = row.dataset.symbol!;
      const symbol = file.symbols.find(entry => entry.name === name);
      if (!symbol) continue;
      const text = symbol.sections.find(section => section.title === "Summary")?.body.join("\n").trim() ?? "";
      const types = (values: readonly StoredType[]): string => values.map(type => {
        const name = (type.to !== undefined ? canonicalRefHtml(type.to, type.toSymbol, escapeHtml(type.name), this.options.links) : escapeHtml(type.name)) + (type.array ? "[]" : "");
        return type.promise ? `Promise&lt;${name}&gt;` : name;
      }).join(", ");
      const references = symbol.references.map(reference => {
        const values = "parameters" in reference
          ? reference.parameters.map(parameter => `${escapeHtml(parameter.name)}: ${types(parameter.types)}`)
          : [types(reference.types)];
        return { role: reference.role, html: values.join(" · ") };
      }).filter(reference => reference.html);
      const hasMore = symbol.sections.some(section => section.title !== "Summary" && section.body.some(line => line.trim()));
      const displayLabel = (row.querySelector(".symbol-label-text")?.textContent ?? name).trim() || name;
      const block = this.block(node, text, hasMore, undefined, name, displayLabel);
      if (references.length) {
        const facts = document.createElement("div");
        facts.className = "local-reading-types";
        for (const reference of references) {
          const line = document.createElement("div"), label = document.createElement("span");
          label.className = "local-reading-role";
          label.textContent = reference.role;
          const values = document.createElement("span");
          values.innerHTML = reference.html;
          line.append(label, values);
          facts.append(line);
        }
        block.element.prepend(facts);
      }
      block.element.dataset.symbol = name;
      row.append(block.element);
      // The description's first line as plain text, which the connections look draws under a one-line symbol name when room allows.
      if (text) {
        const kept = document.createElement("span");
        kept.className = "local-row-kept";
        kept.setAttribute("aria-hidden", "true");
        kept.textContent = (block.prose.textContent ?? "").replace(/\s+/gu, " ").trim();
        row.querySelector(".symbol-label-wrapper")?.append(kept);
      }
      row.classList.add("local-row-readable");
      symbols.set(name, block);
      const label = row.querySelector<HTMLElement>(".symbol-label");
      if (label) names.set(name, label);
    }

    const counts = document.createElement("div");
    counts.className = "local-reading-counts";
    for (const [count, label, direction] of [[file.outbound.length, "Uses", "uses"], [file.inbound.length, "Used by", "used-by"]] as const) {
      const item = document.createElement("button");
      item.type = "button";
      item.className = `local-connections-${direction}`;
      item.disabled = count === 0;
      item.setAttribute("aria-haspopup", "menu");
      item.textContent = `${label} ${count} ${count === 1 ? "file" : "files"}`;
      item.title = `${label} ${count} ${count === 1 ? "file" : "files"}; choose one to explore`;
      item.addEventListener("click", event => {
        event.stopPropagation();
        const ids = direction === "uses" ? file.outbound : file.inbound;
        const commands = ids.flatMap(id => {
          const target = this.options.links.nodesById.get(id);
          if (!target) return [];
          const returns = this.backReferences.get(node.id)?.find(edge => direction === "uses"
            ? edge.sourceId === node.id && edge.targetId === id : edge.sourceId === id && edge.targetId === node.id);
          return [{ label: target.name, detail: `${returns ? `${this.cycleSummary(returns)}\n` : ""}${target.codeRelativePath}`,
            run: () => this.options.navigate(target) }];
        });
        const rect = item.getBoundingClientRect();
        this.connectionsMenu.show({ x: rect.left, y: rect.bottom + 4 }, commands, undefined, `${node.name} · ${label.toLowerCase()} ${count} files`);
      });
      counts.append(item);
    }
    card.querySelector(".node-path")?.after(counts);
    this.updateCard(model);
  }

  /** Return references come from the actual displayed ranking, while file counts remain canonical. */
  setBackReferences(nodeId: string, edges: readonly LocalEdge[]): void {
    this.backReferences.set(nodeId, edges);
  }

  /** Name both ends of each return connection and offer ordinary navigation to its other file. */
  showBackReferences(nodeId: string, anchor: { x: number; y: number }): void {
    const commands = (this.backReferences.get(nodeId) ?? []).flatMap(edge => {
      const consumer = this.options.links.nodesById.get(edge.sourceId), provider = this.options.links.nodesById.get(edge.targetId);
      if (!consumer || !provider) return [];
      const other = nodeId === consumer.id ? provider : consumer;
      return [{ label: `${consumer.name} uses ${edge.targetSymbol ?? provider.name}`,
        detail: `${this.cycleSummary(edge)}\nExplore ${other.codeRelativePath}`, run: () => this.options.navigate(other) }];
    });
    this.connectionsMenu.show(anchor, commands, undefined, "Connections returning in a cycle");
  }

  /** Explain the closing reference with a dependency path from the same canonical graph the CLI walks. */
  private cycleSummary(edge: LocalEdge): string {
    const found = walk([edge.targetId], id => this.options.links.files[id]?.outbound ?? [], Infinity, new Set([edge.sourceId]));
    if (!found.reached) return "Returns in a cycle";
    const ids = [...pathTo(found, edge.sourceId), edge.targetId];
    const identities = new Map<string, Set<string>>();
    for (const id of ids) {
      const name = this.options.links.nodesById.get(id)?.name ?? id;
      if (!identities.has(name)) identities.set(name, new Set());
      identities.get(name)!.add(id);
    }
    const names = ids.map(id => {
      const node = this.options.links.nodesById.get(id), name = node?.name ?? id;
      return identities.get(name)!.size > 1 ? node?.codeRelativePath ?? id : name;
    });
    return `File dependency cycle: ${names.join(" → ")}`;
  }

  /** Below reading scale the prose fades; no box changes, so DOM identities, row order and the layout stand. */
  updatePresentation(visible = this.visible): void {
    this.visible = visible;
    for (const card of this.cards.values()) this.updateCard(card);
  }

  /** Explicit whole-card reading also discloses its symbol rows, without claiming additional connections. */
  showsAllRows(nodeId: string): boolean {
    return descriptionIsOpen(this.options.choices(), nodeId, undefined, false);
  }

  /** An explicitly opened symbol stays available even when no pin otherwise needs its row. */
  showsRow(nodeId: string, symbol: string): boolean {
    return descriptionIsOpen(this.options.choices(), nodeId, symbol, false);
  }

  private resetCard(card: HTMLElement): void {
    card.style.removeProperty("--head-gap");
    card.style.removeProperty("--foot-gap");
    card.style.removeProperty("--refold-gap");
    card.classList.remove("local-file-kept-on");
    for (const count of card.querySelectorAll(":scope > button.local-disclosure")) count.classList.remove("local-foot-held");
    for (const slot of card.querySelectorAll(".local-reading-slot")) slot.classList.remove("local-reading-truncated");
    for (const row of card.querySelectorAll(".symbol-row")) row.classList.remove(...HELD_LOOKS.map(look => `local-name-lines-${look}`), ...HELD_LOOKS.map(look => `local-name-clamped-${look}`), "local-row-kept-on");
  }

  /** Re-measure a single slot card's rooms (used when probing a cycle trial's returning-connections foot). */
  measureCard(card: HTMLElement): void {
    if (!card.classList.contains("local-slot-card")) return;
    this.resetCard(card);
    for (const write of measureRooms(card)) applyRoomWrite(write);
  }

  /** Measure rooms after the native layout assigns final widths and before it reads card heights. */
  measure(): void {
    // The rooms of every slot card are read before any is written, so that the page lays out once for them all rather
    // than once a row (direction.md's November 6 cost finding).
    // What the zoom looks drew from the last reading, a name wrapped below its line and the foot's counts held, is taken
    // back first, all at once, so that every box is read as the layout put it (a reading may come between renders).
    for (const { card } of this.cards.values()) this.resetCard(card);
    const rooms = [...this.cards.values()].flatMap(({ card }) => measureRooms(card));
    rooms.push(...closedBoxWrites([...this.container.querySelectorAll<HTMLElement>(".local-directory-closed")]));
    for (const write of rooms) applyRoomWrite(write);
    const closedSkins = [...this.container.querySelectorAll<HTMLElement>(".local-closed--cells")];
    drawClosedSkins(closedSkins);
    for (const box of closedSkins) drawHeldLooks(box);
  }

  /** Apply open/folded description state to every Purpose block and symbol row on the card. */
  private updateCard(model: ReadingCard): void {
    const open = (symbol?: string): boolean => this.held(model.node.id, symbol);
    const present = (block: ReadingBlock, symbol?: string): void => {
      block.element.hidden = false;
      block.element.dataset.readingOpen = String(open(symbol));
    };
    if (model.purpose) present(model.purpose);
    for (const [name, block] of model.symbols) {
      present(block, name);
      // A symbol whose description is not shown (none written or folded) takes a compact 44 px short row.
      block.element.closest(".symbol-row")?.classList.toggle("local-row-short", this.short(model, name, block));
    }
    // Below reading scale the prose fades; a card's box never depends on zoom.
    model.card.classList.add("local-slot-card");
    model.card.classList.toggle("local-reading-faded", !this.visible);
    for (const [, name] of model.names) {
      name.removeAttribute("aria-expanded");
    }
  }

  /** Whether a symbol's row is short: its description is not shown, none written or folded. */
  private short(model: ReadingCard, symbol: string, block: ReadingBlock): boolean {
    return !(block.hasProse && this.held(model.node.id, symbol));
  }

  /**
   * Whether the reading choices now shorten or restore any slot card's Purpose block or symbol row: a deliberate
   * fold or restore, which changes the card's box, so that the map lays out again around the card held still
   * rather than only redrawing its text.
   */
  rowsChange(): boolean {
    for (const model of this.cards.values()) {
      if (model.purpose && (model.purpose.element.dataset.readingOpen !== "false") !== this.held(model.node.id)) return true;
      for (const [name, block] of model.symbols) {
        const row = block.element.closest(".symbol-row");
        if (row && row.classList.contains("local-row-short") !== this.short(model, name, block)) return true;
      }
    }
    return false;
  }

  private held(nodeId: string, symbol?: string): boolean {
    return descriptionIsOpen(this.options.choices(), nodeId, symbol, this.options.defaultOpen());
  }

  private block(
    node: ExplorerNodePayload,
    text: string,
    hasMore: boolean,
    definitions?: LinkDefinitions,
    symbol?: string,
    symbolDisplayLabel?: string
  ): ReadingBlock {
    const element = document.createElement("div"), prose = document.createElement("div");
    element.className = "local-reading-block local-reading-slot";
    element.dataset.hasMore = String(hasMore);
    prose.className = "local-reading-prose";
    prose.innerHTML = renderMarkdown(text, { linkHandler: createReaderLinkHandler(node.codePath, this.options.links), definitions });
    const openMore = document.createElement("button");
    openMore.type = "button";
    openMore.className = "local-reading-more";
    const uniqueTarget = symbol ? `${symbol} in ${node.codeRelativePath}` : node.codeRelativePath;
    const readableTarget = symbol ? `${symbolDisplayLabel ?? symbol} in ${node.name}` : node.name;
    openMore.setAttribute("aria-label", `Read full description of ${uniqueTarget}`);
    openMore.title = `Read full description of ${readableTarget} in Reader`;
    openMore.innerHTML = '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11 11 5M6.5 5H11v4.5"/></svg>';
    openMore.addEventListener("click", event => {
      event.stopPropagation();
      this.openReader(node, symbol);
    });
    element.append(prose, openMore);
    let down: { x: number; y: number } | null = null;
    element.addEventListener("pointerdown", event => {
      down = event.button === 0 ? { x: event.clientX, y: event.clientY } : null;
    });
    element.addEventListener("click", event => {
      event.stopPropagation();
      const targetElement = event.target as Element;
      if (targetElement.closest("button")) return;
      const link = targetElement.closest<HTMLAnchorElement>("a");
      if (link) {
        let target: InspectionTarget | null = null;
        if (link.dataset.nodeId) target = { kind: "file", nodeId: link.dataset.nodeId, ...(link.dataset.symbol ? { symbol: link.dataset.symbol } : {}) };
        else if (link.dataset.docPath) target = { kind: "bundled-doc", path: link.dataset.docPath, ...(link.dataset.fragment ? { fragment: link.dataset.fragment } : {}) };
        else if (link.dataset.directory !== undefined) target = { kind: "directory", directory: link.dataset.directory };
        else if (link.classList.contains("reader-anchor")) target = { kind: "file", nodeId: node.id };
        if (target) {
          event.preventDefault();
          this.options.inspect(target, link.classList.contains("reader-anchor") ? link.dataset.fragment : undefined);
        }
        return;
      }
      if (!element.classList.contains("local-reading-truncated")) return;
      if (event.detail > 1) return;
      if (down && Math.hypot(event.clientX - down.x, event.clientY - down.y) > 6) return;
      const selection = getSelection();
      if (selection && !selection.isCollapsed) return;
      this.openReader(node, symbol);
    });
    return { element, prose, hasMore, hasProse: !!text.trim() };
  }
}

/**
 * What the card ladder's stylesheet needs to know of a slot card's rooms (2026-11-05, Turn 11: "the symbols didn't expand
 * to fill the spaces left by the disappearance of the text"; 2026-11-06, Turns 17 to 19: clamps, and a More held on every
 * row; the far-zoom review of the same day: a held thing is bounded by the room of the box it belongs to), measured once
 * a render in the map's own units so that zoom changes nothing here; read only, the writes returned. Every box read here
 * stands where the layout put it whatever the step draws, so the readings are the same in every band: a name's button,
 * a wrapper and a row are never transformed, and a dot or a button that is is read at its fixed edge or undone.
 *
 * Each symbol row gets its height and the depth of its name below the row's top, from which the stylesheet scales the
 * row's head (the name, the dots' centre line and the buttons) about the row's top edge so that it keeps its reading
 * alignment and stays inside the row; the room across its name's box, the name's text width and whether it wraps at the
 * reading width; the widths of its badges and of its controls with the gaps before them, Pin and More through the middle
 * band and More alone beyond it; More's place and height, which bound the controls' held size by the row; and its dots'
 * centre, height and room to the card's edges, which bound theirs. The file's name gets the room from its top to the
 * header's right edge and down to the first row, to the card's bottom and the row pitch for the overview band, and the
 * card's buttons' widths and overhang, which intrude on its first lines at their held size.
 */
/** Vertical offset of `element`'s border box from `reference`'s border box in untransformed CSS layout pixels. */
function layoutTopFrom(element: HTMLElement, reference: HTMLElement): number {
  const trace = (node: HTMLElement): number => {
    let top = 0;
    for (let cur: HTMLElement | null = node; cur; cur = cur.offsetParent as HTMLElement | null) {
      top += cur.offsetTop;
      if (cur.offsetParent) top += (cur.offsetParent as HTMLElement).clientTop;
    }
    return top;
  };
  return trace(element) - trace(reference);
}

/** Horizontal offset of `element`'s border box from `reference`'s border box in untransformed CSS layout pixels. */
function layoutLeftFrom(element: HTMLElement, reference: HTMLElement): number {
  const trace = (node: HTMLElement): number => {
    let left = 0;
    for (let cur: HTMLElement | null = node; cur; cur = cur.offsetParent as HTMLElement | null) {
      left += cur.offsetLeft;
      if (cur.offsetParent) left += (cur.offsetParent as HTMLElement).clientLeft;
    }
    return left;
  };
  return trace(element) - trace(reference);
}

function measureRooms(card: HTMLElement): RoomWrite[] {
  const writes: RoomWrite[] = [];
  const viewport = card.closest<HTMLElement>("#map-viewport");
  const viewportScale = viewport ? new DOMMatrix(getComputedStyle(viewport).transform).a : 0;
  const k = viewportScale > 0 ? viewportScale : (card.offsetHeight ? card.getBoundingClientRect().height / card.offsetHeight : 0);
  if (!(k > 0)) return writes;
  // Every length read through the camera's transform is put back on the layout's grid before it is used or written, so
  // that a room is a function of the layout alone, not of where the camera stood, of earlier measurements or of the
  // moment (2026-11-30: a row's line height of 12.640625 had been written 12.640 or 12.641 by where the camera stood).
  const laid = onLayoutGrid;
  // Across the card, from its border box's left edge: the inner edges of its border, which no dot may cross.
  const cardRect = card.getBoundingClientRect();
  const innerLeft = card.clientLeft, innerRight = card.clientLeft + card.clientWidth;
  // A name's text is narrower than its stretched box, and the name may already be drawn scaled: the text's own width
  // in layout pixels is its range's width, less the map's scale and its own transform.
  const textOf = (element: HTMLElement): { width: number; lines: number } => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const inner = element.querySelector<HTMLElement>(".symbol-label-text") ?? element;
    const own = new DOMMatrix(getComputedStyle(inner).transform).a || 1;
    const lines = Math.max(1, linesOf([...range.getClientRects()]));
    return { width: laid(range.getBoundingClientRect().width / (k * own)), lines };
  };
  // The card's content's bottom edge from its border box top, in untransformed CSS layout pixels (zoom-invariant).
  const cardStyle = getComputedStyle(card);
  const cardContentBottom = card.offsetHeight - parseFloat(cardStyle.borderBottomWidth) - parseFloat(cardStyle.paddingBottom);
  // Mark slots whose prose actually clips inside the fixed slot height (or carries further sections in the Reader)
  // in the same batched read pass, without changing any box geometry.
  for (const slot of card.querySelectorAll<HTMLElement>(".local-reading-slot")) {
    const prose = slot.querySelector<HTMLElement>(".local-reading-prose");
    const open = slot.dataset.readingOpen !== "false";
    const shortRow = slot.closest(".symbol-row")?.classList.contains("local-row-short") ?? false;
    const truncated = open && !shortRow && !!prose && prose.clientHeight > 0
      && (prose.scrollHeight > prose.clientHeight + 1 || slot.dataset.hasMore === "true");
    writes.push([slot, "local-reading-truncated", truncated]);
  }
  const rowsGrid = card.querySelector<HTMLElement>(".symbol-grid");
  const rowsGap = rowsGrid ? parseFloat(getComputedStyle(rowsGrid).rowGap) || 0 : 0;
  const filesOnly = card.closest(`[${OVERVIEW_FILES_ATTRIBUTE}]`) !== null;
  const footCounts = !filesOnly
    ? [...card.querySelectorAll<HTMLElement>(":scope > button.local-disclosure:not(.local-back-references):not(.local-refold-symbols)")].filter(count => count.offsetHeight)
    : [];
  const refoldButton = !filesOnly ? card.querySelector<HTMLElement>(":scope > button.local-refold-symbols") : null;
  const refold = refoldButton?.offsetHeight ? refoldButton : null;
  // Each row's height as laid out, for the file's name's room at the overview; and with the zoom looks, what each row's
  // head needs in the far looks, placed once every row is read.
  const heights = new Map<HTMLElement, number>();
  const heads: LookHead[] = [];
  let internalsBottom = 0;
  let internalsExtraGap = 0;
  for (const row of card.querySelectorAll<HTMLElement>(".symbol-row")) {
    const wrapper = row.querySelector<HTMLElement>(".symbol-label-wrapper"), label = row.querySelector<HTMLElement>(".symbol-label");
    if (!wrapper || !label || !label.offsetHeight) continue;
    const text = textOf(label);
    if (!(text.width > 0)) continue;
    const wrapperStyle = getComputedStyle(wrapper);
    const roomWidth = wrapper.clientWidth - parseFloat(wrapperStyle.paddingLeft) - parseFloat(wrapperStyle.paddingRight);
    const rowRect = row.getBoundingClientRect(), wrapperRect = wrapper.getBoundingClientRect(), labelRect = label.getBoundingClientRect();
    const nameTop = laid((labelRect.top - rowRect.top) / k), nameHeight = label.offsetHeight;
    const moreButton = row.querySelector<HTMLElement>(".local-symbol-more");
    const more = moreButton?.offsetWidth ?? 0;
    // A held button grows from its own top, so its drawn top is its layout top once the shift of its row's head, which
    // the far looks may draw, is taken back.
    const moreTop = moreButton ? laid((moreButton.getBoundingClientRect().top - rowRect.top) / k - new DOMMatrix(getComputedStyle(moreButton).transform).f) : 0;
    const moreHeight = moreButton?.offsetHeight || 17;
    // With the zoom looks, the Internals row (the card's last) is held at the connections look's scale, taller than its
    // one-line layout box. When footer counts or a refold control stand below it, bound its room to what its held head
    // needs and record its drawn bottom so those controls keep clear air beneath it; when nothing stands below it and
    // the card's unpadded content bottom is shorter than its held head, reserve the exact deficit via --foot-gap so
    // Internals stays full connections-look size without overflowing the card.
    let rowHeight = row.clientHeight;
    if (row.classList.contains("internals-row") && !row.nextElementSibling) {
      // Compute Internals' held height and available bottom room from untransformed CSSOM layout offsets so that
      // --foot-gap never drifts by 1 px across zoom levels under float32 DOMRect division.
      const rowTop = layoutTopFrom(row, card);
      const internalsNameTop = layoutTopFrom(label, row);
      const internalsMoreTop = moreButton ? layoutTopFrom(moreButton, row) : 0;
      const needed = Math.ceil(headHeight({ nameTop: internalsNameTop, line: nameHeight / Math.max(1, text.lines), moreTop: internalsMoreTop, moreHeight }, 1, LOOK_SCALES.connections));
      if (footCounts.length || refold) {
        rowHeight = Math.max(row.clientHeight, needed);
        internalsBottom = rowTop + rowHeight;
      } else {
        const avail = Math.floor(cardContentBottom - rowTop);
        rowHeight = Math.max(row.clientHeight, avail, needed);
        if (!filesOnly && needed > avail) internalsExtraGap = Math.max(internalsExtraGap, Math.ceil(needed - avail));
      }
    }
    // The button's own width, without the reach the far looks give it: a reading made in a far look must measure what
    // one made at reading size does, or a card rendered there would be read differently from the same card rendered
    // here. The reach is a fraction of a unit as often as not, and the button's whole width is rounded with it inside,
    // so the width is taken from the box as drawn, the reach taken off, and rounded as the layout rounds it.
    const reach = parseFloat(getComputedStyle(label).paddingRight) || 0;
    const labelWidth = reach ? Math.round(laid(labelRect.width / k) - reach) : label.clientWidth;
    heights.set(row, row.clientHeight);
    const gap = parseFloat(wrapperStyle.columnGap) || 0;
    const pin = row.querySelector<HTMLElement>(".local-symbol-pin")?.offsetWidth ?? 0;
    const badges = row.querySelector<HTMLElement>(".type-refs-indicator")?.offsetWidth ?? 0;
    // A dot is drawn shifted and scaled about its centre, and about its edge beside the name across: its layout box is
    // that edge, its width, and its drawn top with the shift and scale undone.
    let dotMiddle = nameTop + nameHeight / 2, dotHeight = 14, dotScale = Infinity;
    for (const dot of row.querySelectorAll<HTMLElement>(".symbol-anchor.dot")) {
      const rect = dot.getBoundingClientRect(), drawn = new DOMMatrix(getComputedStyle(dot).transform);
      // The room is on the dot's own side of the card: a mirrored picture stands a use-dot where an offer-dot stood.
      const direction = dot.classList.contains("inbound") !== !!card.closest(`[${READS_ATTRIBUTE}]`) ? "inbound" : "outbound";
      const left = direction === "inbound" ? laid((rect.right - cardRect.left) / k) - dot.offsetWidth : laid((rect.left - cardRect.left) / k);
      dotScale = Math.min(dotScale, dotRoom({ left, right: left + dot.offsetWidth, direction }, innerLeft, innerRight));
      dotHeight = dot.offsetHeight;
      dotMiddle = laid(layoutTopOf((rect.top - rowRect.top) / k, dotHeight, drawn.f, drawn.d || 1)) + dotHeight / 2;
    }
    // A name the room across cannot hold at a look's scale takes the room below it that its description left, on as many
    // lines as the row holds there (2026-11-13), broken where the card breaks it.
    {
      const inner = row.querySelector<HTMLElement>(".symbol-label-text") ?? label;
      const measureName = textMeasure(getComputedStyle(inner));
      // The name as the row draws it, which is also what its button's title says where a far look shortens it: the
      // Internals row's is its word, not the key it is stored under (the title said "__internals__", 2026-11-22).
      const name = row.dataset.symbol === "__internals__" ? "Internals" : row.dataset.symbol ?? "";
      const displayName = (inner.textContent ?? "").trim() || name;
      const segments = rowSegments(name);
      // One line of the name as the layout draws it, its box over its lines, with its own scale undone.
      const line = laid(inner.getBoundingClientRect().height / (k * (new DOMMatrix(getComputedStyle(inner).transform).d || 1))) / Math.max(1, text.lines);
      // The button's width as laid out. In the far looks the stylesheet lets the button reach from there over the room
      // of the Read, the Pin and the type marks those looks do not draw, as far as the name's room goes (2026-11-22).
      const labelX = laid((labelRect.left - wrapperRect.left) / k);
      writes.push([row, "--row-line", line.toFixed(3)], [row, "--row-label-x", labelX.toFixed(2)], [row, "--row-label-w", String(labelWidth)]);
      // A description shown at reading size, written and not folded, whose first line the connections look may keep.
      const described = !row.classList.contains("local-row-short") && !!row.querySelector(".local-row-kept")?.textContent;
      heads.push({ row, label, text: inner, name, displayName, top: laid((rowRect.top - cardRect.top) / k), height: row.clientHeight, room: rowHeight, internals: row.classList.contains("internals-row"), doorway: row.classList.contains("symbol-doorway"), described,
        labelX, nameTop, nameHeight, line, moreTop, moreHeight: moreButton?.offsetHeight || 17, segments, measure: measureName,
        across: (control: number) => roomWidth - (more ? gap + more : 0) * control });
    }
    writes.push(
      [row, "--row-h", String(rowHeight)],
      [row, "--row-room-w", roomWidth.toFixed(1)],
      [row, "--row-name-w", text.width.toFixed(1)],
      [row, "--row-name-h", String(nameHeight)],
      [row, "--row-name-y", nameTop.toFixed(2)],
      [row, "--row-wrapper-y", laid((wrapperRect.top - rowRect.top) / k).toFixed(2)],
      [row, "--row-fill-h", nameFill(rowHeight, nameTop, nameHeight).toFixed(3)],
      [row, "--row-badges-w", String(badges ? gap + badges : 0)],
      [row, "--row-controls-w", String([pin, more].filter(Boolean).reduce((sum, width) => sum + gap + width, 0))],
      [row, "--row-more-w", String(more ? gap + more : 0)],
      [row, "--row-more-y", moreTop.toFixed(2)],
      [row, "--row-more-h", String(moreButton?.offsetHeight || 17)],
      [row, "--row-dot-mid", dotMiddle.toFixed(2)],
      [row, "--row-dot-h", String(dotHeight)],
      [row, "--row-dot-room", (Number.isFinite(dotScale) ? dotScale : 1).toFixed(3)],
      [row, "local-name-wraps", nameWraps(text.lines, text.width, labelWidth)]
    );
  }
  {
    const slotLines = parseFloat(cardStyle.getPropertyValue("--slot-lines")) || 2;
    const byGrid = new Map<HTMLElement | null, LookHead[]>();
    for (const head of heads) {
      const parent = head.row.parentElement;
      (byGrid.get(parent) ?? byGrid.set(parent, []).get(parent)!).push(head);
    }
    for (const group of byGrid.values()) writes.push(...lookHeadWrites(group, slotLines, rowsGap));
  }
  writes.push(...pinDepthWrites(card, heights, rowsGap));
  const title = card.querySelector<HTMLElement>(".local-file-name"), header = card.querySelector<HTMLElement>(".node-title");
  const grid = card.querySelector<HTMLElement>(".symbol-grid"), actions = card.querySelector<HTMLElement>(".local-card-actions");
  if (!title || !header || !grid || !actions || !title.offsetHeight) return writes;
  const headerRect = header.getBoundingClientRect(), titleRect = title.getBoundingClientRect();
  const titleTopInCard = layoutTopFrom(title, card);
  const more = card.querySelector<HTMLElement>(".local-file-more");
  // Each room as the stylesheet reads it, rounded as written, so that the lines chosen below are the lines it draws.
  const fixed = (value: number): number => Number(value.toFixed(1));
  // All controls in the card header stay through the middle band (More alone remains further out).
  const kept = actions.children.length;
  const rooms: TitleRooms = {
    roomW: fixed(layoutLeftFrom(header, card) + header.offsetWidth - layoutLeftFrom(title, card)),
    headH: fixed(layoutTopFrom(grid, card) - titleTopInCard),
    cardH: fixed(cardContentBottom - titleTopInCard),
    // The controls that stay at each band follow the name at the header's right edge: those above at the middle band,
    // More alone further out. Their width is counted from their number, since the farther bands hide all but More.
    actionsW: kept * (more?.offsetWidth ?? 0) + Math.max(0, kept - 1) * (parseFloat(getComputedStyle(actions).columnGap) || 0),
    moreW: more?.offsetWidth ?? 0,
    moreH: more?.offsetHeight ?? 0,
    controlCeiling: (32 + (parseFloat(cardStyle.getPropertyValue("--slot-lines")) || 2) * 17) / 20,
    line: parseFloat(cardStyle.getPropertyValue("--title-line")) || 15
  };
  const held = title.querySelector<HTMLElement>(".local-file-name-held");
  const cardDoorway = card.querySelector<HTMLElement>(":scope > .card-doorway-badge");
  const hasPurpose = card.querySelector(':scope > .local-reading-purpose:not([data-reading-open="false"])') !== null;
  const hasSymbolRows = heads.length > 0;
  let headGap = 0;
  if (!filesOnly && held && (!hasPurpose || cardDoorway !== null)) {
    const measureName = textMeasure(getComputedStyle(held));
    const twoLineRooms: TitleRooms = { ...rooms, headH: Math.max(rooms.headH, 2 * rooms.line * LOOK_SCALES.connections) };
    const connTitle = heldTitle(twoLineRooms, "far", { text: LOOK_SCALES.connections, control: LOOK_SCALES.connections }, null);
    const connHeader = chooseNameHeader(held.dataset.name ?? "", connTitle.room, measureName);
    const titleH = Math.max(connHeader.lines.length * connTitle.room.line, connHeader.controls.top + connTitle.room.controlsHeight) * connTitle.scale;
    // Keep 6 px of air below a 2-line held name (or file doorway badge) when symbol rows stand below it so it clears
    // the first row's -2 px wrapper both at rest and mid-morph; symbol-less cards need only 2 px to stay compact.
    const neededHeadH = titleH + (cardDoorway ? DOORWAY_BADGE_EXTRA : 0) + (hasSymbolRows ? 6 : 2);
    if (neededHeadH > rooms.headH + 0.5) {
      headGap = Math.ceil(neededHeadH - rooms.headH);
      rooms.headH = fixed(rooms.headH + headGap);
      rooms.cardH = fixed(rooms.cardH + headGap);
    }
  }
  writes.push([card, "--head-gap", headGap > 0 ? String(headGap) : ""]);
  // At the overview look a file's name is not broken inside a word while a smaller size would keep its pieces whole
  // (2026-11-13 for files only; 2026-11-15 for a card that keeps its size too): it is held at the look's size, or smaller
  // where the widest of its segments would not fit across, never below the connections look's (filesNameScale).
  let overviewScale: number | undefined;
  if (held) {
    const measure = textMeasure(getComputedStyle(held));
    overviewScale = filesNameScale(rooms.roomW, Math.max(0, ...heldSegments(held.dataset.name ?? "").map(segment => measure(segment.trim()))));
  }
  writes.push([card, "--overview-name-scale", overviewScale === undefined ? "" : overviewScale.toFixed(3)]);
  // With files only at the overview (2026-11-13) a compact card's name is held whole and broken only at its seams, as
  // Flow's are; and the card is as tall as the name needs, its More beside or below it, with air below its last line.
  // The member's form had held two lines and cut names that the tall card held whole.
  if (overviewScale !== undefined && held && card.closest(`[${OVERVIEW_FILES_ATTRIBUTE}]`)) {
    const measure = textMeasure(getComputedStyle(held)), text = held.dataset.name ?? "";
    const tall = heldTitle({ ...rooms, cardH: Number.MAX_SAFE_INTEGER }, "overview", { text: overviewScale, control: overviewScale }, null);
    const named = chooseNameHeader(text, tall.room, measure);
    const needed = fixed((Math.max(named.lines.length * rooms.line, named.controls.top + tall.room.controlsHeight) + COMPACT_AIR * rooms.line) * tall.scale);
    // Files only draws a symbol pinned by name beneath its file's name (2026-11-15): the rows stand below what the name
    // needs, pushed down by what that is more than the header's room, and the name's room ends where they begin.
    const pinnedRows = card.querySelector(".symbol-row.symbol-pinned-named") !== null;
    rooms.cardH = pinnedRows ? Math.max(rooms.headH, needed) : Math.max(rooms.cardH, needed);
    writes.push([card, "--files-rows-push", pinnedRows && needed > rooms.headH ? (needed - rooms.headH).toFixed(1) : ""]);
    // The card's min-height in its own box model: a border box counts its padding and border below the content too.
    const below = cardStyle.boxSizing === "border-box" ? parseFloat(cardStyle.paddingBottom) + parseFloat(cardStyle.borderBottomWidth) : 0;
    const top = cardStyle.boxSizing === "border-box" ? cardRect.top : cardRect.top + (parseFloat(cardStyle.borderTopWidth) + parseFloat(cardStyle.paddingTop)) * k;
    writes.push([card, "--files-card-h", (laid((titleRect.top - top) / k) + needed + below).toFixed(1)]);
  }
  if (held) {
    const name: HeldName = { held, actions, nameY: fixed(laid((titleRect.top - headerRect.top) / k)), text: held.dataset.name ?? "",
      measure: textMeasure(getComputedStyle(held)), rooms, overviewScale };
    const header = connectionsHeaderHeight(name);
    const titleOrigin = { x: laid((titleRect.left - cardRect.left) / k) - card.clientLeft, y: laid((titleRect.top - cardRect.top) / k) - card.clientTop };
    const doorwayExtra = cardDoorway ? DOORWAY_BADGE_EXTRA : 0;
    if (cardDoorway) {
      const cardDoorwayTop = layoutTopFrom(cardDoorway, card) + headGap;
      const cardDoorwayDy = titleOrigin.y + header + DOORWAY_BADGE_GAP - cardDoorwayTop;
      writes.push([card, "--card-doorway-dy", cardDoorwayDy.toFixed(2)]);
    }
    const kept = fileKeptWrites(card, name, titleOrigin, doorwayExtra);
    const keptOn = kept.some(([, prop, val]) => prop === "local-file-kept-on" && val === true);
    const below = { titleTop: titleTopInCard, header: header + doorwayExtra, keptOn };
    const refoldOut = refoldWrites(card, refold, { free: freeBelow(card, grid, internalsBottom, headGap, below), shift: headGap });
    const lastGrid = [...card.querySelectorAll<HTMLElement>(".symbol-grid")].at(-1) ?? grid;
    const shift = headGap + refoldOut.extraGap;
    const foot = footWrites(card, footCounts, {
      shift,
      free: freeBelow(card, lastGrid, lastGrid === grid ? internalsBottom : 0, shift, below),
      internalsExtraGap: lastGrid === grid ? internalsExtraGap : 0
    });
    const added = refoldOut.extraGap + foot.extraGap;
    if (added > 0 && !filesOnly) rooms.cardH = fixed(rooms.cardH + added);
    writes.push(...kept, ...refoldOut.writes, ...foot.writes);
    heldNames.set(card, name);
    writes.push(...heldLineWrites(name, HELD_BANDS, pinDepths(card, heights, rowsGap)));
  }
  writes.push(
    [card, "--title-room-w", String(rooms.roomW)],
    [card, "--title-head-h", String(rooms.headH)],
    [card, "--title-card-h", String(rooms.cardH)],
    [card, "--title-more-h", String(rooms.moreH)]
  );
  return writes;
}

/** What a row's head needs in the far looks, read at render: its box, its name's top, line and text, and its More. */
interface LookHead {
  row: HTMLElement;
  /** The name's button, which carries the whole name as its tooltip where the drawing is cut, and the text it draws. */
  label: HTMLElement;
  text: HTMLElement;
  name: string;
  /** The exact visible label text drawn inside the row's name button. */
  displayName: string;
  /** Its top below the card's and its height as laid out, and the room its head has on its own (Internals: to the foot). */
  top: number;
  height: number;
  room: number;
  internals: boolean;
  /** External doorway row carrying a route/opening badge that stays visible in the connections look. */
  doorway: boolean;
  /** Its description is shown at reading size, so that the connections look may keep its first line (2026-11-13). */
  described: boolean;
  /** Horizontal offset of the label button inside column 2's wrapper, in card px. */
  labelX: number;
  nameTop: number;
  /** The name's button's height, one line or the lines it wraps on at the reading width. */
  nameHeight: number;
  line: number;
  moreTop: number;
  moreHeight: number;
  segments: string[];
  measure: (text: string) => number;
  /** The room across for the name beside More held at a scale. */
  across: (control: number) => number;
}

/**
 * Each row's lines and head in the far looks (2026-11-13). A name takes as many lines as it needs at the connections
 * look, up to what a slot row holds there, fewer where the card's rows cannot hold them all ({@link fitLines}); the drawn
 * rows' heads, as tall as that, are spaced evenly over the rows' room ({@link evenRows}), each shifted from its row's top
 * and held in its own height and the space after it. The overview look draws its names in the same places, on the
 * lines that share holds at its scale. The Internals row keeps its own place and room, as before. With the Descriptions
 * Zoomed Out trial (`keep`, 2026-11-13) the connections look has places of its own: a described row whose name takes one
 * line keeps its description's first line under the name as part of its head ({@link fitKept}), and the heads are spaced
 * evenly with it (--row-even-y-connections and its kin); the overview's places are the ones without it.
 */
function lookHeadWrites(heads: readonly LookHead[], slotLines: number, gap: number): RoomWrite[] {
  const writes: RoomWrite[] = [];
  const connections = LOOK_SCALES.connections;
  const slotRow = 32 + slotLines * 17;
  const drawn = heads.filter(head => !head.internals);
  const want = drawn.map(head => seamLineCount(head.segments, head.across(connections) / connections,
    nameLinesHeld(Math.max(head.room, slotRow), head.nameTop, head.line, connections), head.measure));
  const nameHeadOf = (index: number, lineCount: number): number => headHeight(drawn[index], lineCount, connections);
  const room = drawn.length ? drawn[drawn.length - 1].top + drawn[drawn.length - 1].height - drawn[0].top : 0;
  // Every head keeps the least space after it; symbol names always lead over doorway route badges.
  const headsRoom = room + gap - drawn.length * HEAD_SPACE;
  const lines = fitLines(want, nameHeadOf, headsRoom);
  // Keep a doorway row's route/opening badge visible in the connections look whenever the row's own name leaves room
  // for it: stacked below the name on tall described rows, or inline between a short 1-line name (like Post/Get) and
  // More on 44 px short rows so cards never grow taller across zoom looks.
  let usedRoom = drawn.reduce((sum, _, index) => sum + nameHeadOf(index, lines[index]), 0);
  const badgeOn = drawn.map((head, index) => {
    if (!head.doorway) return false;
    const base = nameHeadOf(index, lines[index]);
    if (base + DOORWAY_BADGE_EXTRA > head.room + 0.5) return false;
    if (usedRoom + DOORWAY_BADGE_EXTRA > headsRoom + 0.5) return false;
    usedRoom += DOORWAY_BADGE_EXTRA;
    return true;
  });
  const badgeInline = drawn.map((head, index): { x: number; w: number } | null => {
    if (!head.doorway || badgeOn[index] || lines[index] !== 1) return null;
    const nameW = head.measure(head.name) * connections;
    const x = head.labelX + Math.ceil(nameW) + DOORWAY_BADGE_INLINE_GAP;
    const w = head.labelX + head.across(connections) - x;
    return w >= DOORWAY_BADGE_INLINE_MIN_W ? { x, w } : null;
  });
  const headOf = (index: number, lineCount: number): number =>
    nameHeadOf(index, lineCount) + (badgeOn[index] ? DOORWAY_BADGE_EXTRA : 0);
  const placed = evenRows(drawn.map((head, index) => ({ top: head.top, height: head.height, head: headOf(index, lines[index]) })), gap);
  const at = new Map(drawn.map((head, index) => [head, { shift: placed[index].shift, height: placed[index].height, lines: lines[index], badge: badgeOn[index] }]));
  const evenOf = (head: LookHead): { shift: number; height: number; lines: number; badge: boolean } => at.get(head) ?? { shift: 0, height: head.room, lines: 0, badge: false };
  // A row's room at a look. The overview look draws a row only when its symbol is pinned by name, in its even share
  // where the card keeps its size and in its own row where files only lays it out alone: its head has the lesser of the
  // two. Across, the room is what More leaves, held at a scale no larger than the row holds it.
  const roomsOf = (head: LookHead, look: ZoomLook) => {
    const even = evenOf(head);
    const room = look === "overview" ? Math.min(even.height, head.room) : even.height;
    const nameRoom = look === "connections" && even.badge ? Math.max(0, room - DOORWAY_BADGE_EXTRA) : room;
    const across = (held: number): number => head.across(Math.min(Math.max(1, held), Math.max(1, (nameRoom - head.moreTop - HIGHLIGHT_BELOW) / head.moreHeight)));
    return { room, nameRoom, across, linesAt: (scale: number): number => nameLinesHeld(nameRoom, head.nameTop, head.line, scale) };
  };
  // At the overview look a name comes down in size before it is cut (2026-11-15), as a file's name does, and its row's
  // More and dots with it, as a file's More follows its name: the largest scale at which every segment fits a line and
  // the lines its seams make fit the row. The rows a card draws there, those pinned by name, take one size, the
  // tightest's (pinnedRowScales): a difference of size that means nothing reads as a difference of kind.
  const overviewScales = pinnedRowScales(heads.map(head => {
    const { across, linesAt } = roomsOf(head, "overview");
    const widest = Math.max(0, ...head.segments.map(segment => head.measure(segment.trimEnd())));
    const whole = (scale: number): boolean => widest <= across(scale) / scale + 1e-6
      && heldLineCount(head.segments, across(scale) / scale, Number.MAX_SAFE_INTEGER, head.measure) <= linesAt(scale);
    return { scale: wholeNameScale(whole), pinned: head.row.classList.contains("symbol-pinned-named") };
  }));
  // In the connections look, a described row whose name takes one line keeps its description's first line under the name
  // as part of its head, giving way before any name loses a line (`fitKept`). Doorway rows displaying a route badge keep the badge there instead.
  const headWith = (index: number, count: number, kept: boolean): number => headOf(index, count + (kept ? 1 : 0));
  const kept = fitKept(want, drawn.map((head, index) => head.described && !badgeOn[index]), headWith, headsRoom).kept;
  const keptHead = (index: number): number => headOf(index, lines[index] + (kept[index] ? 1 : 0));
  // The connections look's own places where rows keep a line, the heads spaced evenly with it; none where none is kept.
  const keptPlaced = kept.some(Boolean) ? evenRows(drawn.map((head, index) => ({ top: head.top, height: head.height, head: keptHead(index) })), gap) : null;
  const connectionsAt = new Map(drawn.map((head, index) => [head, { lines: lines[index], height: keptPlaced?.[index].height ?? placed[index].height, kept: kept[index], badge: badgeOn[index] }]));
  // The even places as written, from what `markFirstPin` reads back when the rows are ordered without a reading: the first
  // drawn row's top (`data-rows-top`), the rows' heights and the heads, whole (`data-head-even`, `data-head-even-connections`).
  const written = (head: (index: number) => number): string[] => evenPlaces(bandsFrom(drawn[0]?.top ?? 0,
    drawn.map((row, index) => ({ height: row.height, head: head(index) })), gap), gap);
  const evenWritten = written(index => headOf(index, lines[index]));
  const keptWritten = keptPlaced ? written(keptHead) : null;
  if (drawn[0]?.row.parentElement) writes.push([drawn[0].row.parentElement, "data-rows-top", String(drawn[0].top)]);
  drawn.forEach((head, index) => writes.push([head.row, "data-head-even", String(headOf(index, lines[index]))],
    [head.row, "data-head-even-connections", keptPlaced ? String(keptHead(index)) : ""]));
  drawn.forEach((head, index) => {
    const place = keptPlaced?.[index];
    const inline = badgeInline[index];
    writes.push([head.row, "local-row-kept-on", kept[index]],
      [head.row, "local-doorway-badge-on", badgeOn[index]],
      [head.row, "local-doorway-badge-inline", !!inline],
      [head.row, "--doorway-inline-x", inline ? inline.x.toFixed(2) : ""],
      [head.row, "--doorway-inline-w", inline ? inline.w.toFixed(2) : ""],
      [head.row, "--row-even-y-connections", keptWritten ? keptWritten[index] : ""],
      [head.row, "--row-even-h-connections", place ? place.height.toFixed(2) : ""],
      [head.row, "--row-fill-even-connections", place ? nameFill(place.height, head.nameTop, head.nameHeight).toFixed(3) : ""],
      [head.row, "data-head-connections", place ? keptHead(index).toFixed(2) : ""]);
  });
  heads.forEach((head, index) => {
    const even = evenOf(head);
    const drawnAt = drawn.indexOf(head);
    writes.push([head.row, "--row-even-y", drawnAt >= 0 ? evenWritten[drawnAt] : even.shift.toFixed(2)], [head.row, "--row-even-h", even.height.toFixed(2)],
      [head.row, "--row-fill-even", nameFill(even.height, head.nameTop, head.nameHeight).toFixed(3)],
      [head.row, "data-head-h", even.lines ? headOf(drawn.indexOf(head), even.lines).toFixed(2) : ""]);
    let shortenedFar = false;
    for (const look of HELD_LOOKS) {
      const kept = look === "connections" ? connectionsAt.get(head) : undefined;
      const { across, linesAt } = roomsOf(head, look);
      // The connections look's room is the row's share as that look places it, with the kept lines where there are any.
      const room = kept?.height ?? roomsOf(head, look).room;
      const nameRoom = look === "connections" && even.badge ? Math.max(0, room - DOORWAY_BADGE_EXTRA) : room;
      const wantedScale = look === "overview" ? overviewScales[index] : LOOK_SCALES[look];
      // The stylesheet's held scales at the look for a name its room cannot hold on one line, and its room across.
      const scale = Math.max(1, Math.min(nameFill(nameRoom, head.nameTop, head.nameHeight), wantedScale));
      const lineWidth = across(wantedScale) / scale;
      const count = kept?.lines || (look === "connections" && even.lines ? even.lines : seamLineCount(head.segments, lineWidth, linesAt(scale), head.measure));
      // A name its lines cannot hold whole is cut by the stylesheet, with an ellipsis at the end of its last line; its
      // button says it whole then too. Rows that fit completely within `count` lines keep overflow-y visible so descenders
      // on the last line (such as "g" in "Config") are never clipped flat.
      const short = heldLineCount(head.segments, lineWidth, Number.MAX_SAFE_INTEGER, head.measure) > count;
      if (short) shortenedFar = true;
      writes.push([head.row, `--row-lines-${look}`, String(count)], [head.row, `local-name-lines-${look}`, count > 1], [head.row, `local-name-clamped-${look}`, count > 1 && short]);
      if (look === "overview") writes.push([head.row, "--row-scale-overview", wantedScale.toFixed(3)]);
    }
    writes.push([
      head.label,
      "title",
      shortenedFar ? head.displayName : (head.internals ? "" : `Open ${head.displayName} in Reader`)
    ]);
  });
  return writes;
}

/**
 * The closed directories' boxes in the far looks (2026-11-13), by the rule of a file's card: a box's name held at the
 * look's size after its chevron, on the lines its box holds at the name's seams, brought down in size before it is
 * broken inside a word and never below the connections look's size (2026-11-15, when "bootst…" stood cut beside free
 * room). More and the count of what a box holds are not drawn: the box is the control at these looks, and no look can
 * hold the count beside the name.
 *
 * The boxes of one parent, a membrane's directly held boxes or the scan root's top level, are read together
 * (2026-11-16, `directory-handle.ts`'s `closedFamily`): each name is fitted on its own, and, in the skin with cells,
 * a row of cells stands under the name in every one of them or in none. Before, More took a line to itself wherever
 * the name left it none, and one box in six showed cells: differences of form that meant nothing.
 *
 * Read from each box as laid out, in the map's own units: its content's place and size and the name's line and font.
 * A skin with cells holds its row down to the air above the box's foot (2026-11-15: a row as tall as a skin around
 * cells where that fits, so that a directory inside is still a skin around cells of the one size). The folder's shape
 * is drawn plain in the far looks, so nothing here differs by shape.
 */
function closedBoxWrites(boxes: readonly HTMLElement[]): RoomWrite[] {
  const writes: RoomWrite[] = [];
  // Each box as laid out, by its parent's path: the family it is drawn with.
  const families = new Map<string, Array<ClosedSibling & { box: HTMLElement; held: HTMLElement; left: number; top: number; cells: boolean }>>();
  for (const box of boxes) {
    const name = box.querySelector<HTMLElement>(".local-directory-closed__name"), held = box.querySelector<HTMLElement>(".local-directory-closed__held");
    if (!name || !held || !box.offsetHeight) continue;
    const style = getComputedStyle(box), nameStyle = getComputedStyle(name);
    const left = parseFloat(style.paddingLeft), top = parseFloat(style.paddingTop);
    const width = box.clientWidth - left - parseFloat(style.paddingRight);
    const line = parseFloat(nameStyle.lineHeight) || name.offsetHeight;
    writes.push([box, "--closed-left", left.toFixed(2)], [box, "--closed-top", top.toFixed(2)], [box, "--closed-width", width.toFixed(2)],
      [box, "--closed-line", line.toFixed(3)], [box, "--closed-indent", String(HANDLE_INDENT)], [box, "--closed-right", parseFloat(style.paddingRight).toFixed(2)]);
    const parent = handleParts(box.dataset.directory ?? "").parent;
    const family = families.get(parent) ?? [];
    families.set(parent, family);
    const measure = textMeasure(nameStyle);
    // The held name's own room down: to the air above the box's foot, where two lines stand at the connections look's size.
    family.push({ box, held, left, top, cells: box.classList.contains("local-closed--cells"), segments: seamsOf(held.dataset.name ?? ""), measure,
      room: { width, height: box.clientHeight - top - CLOSED_FOOT, line }, ...heldCounts(box, measure, line) });
  }
  for (const family of families.values()) {
    for (const look of HELD_LOOKS) {
      const drawn = closedFamily(family, LOOK_SCALES[look], HANDLE_FLOOR, CELLS.cell);
      family.forEach(({ box, held, left, top, cells, room }, index) => {
        const { scale, lines, under, counts, countsGone } = drawn.boxes[index];
        // Counts the box holds nowhere at this look give way, whole (reading.css).
        writes.push([box, `local-counts-gone-${look}`, !!countsGone]);
        writes.push([held, `data-lines-look-${look}`, lines.join("\n")], [box, `--closed-scale-${look}`, scale.toFixed(3)]);
        // The counts' press area: 24 px on the screen at the look's farthest zoom, within the box.
        if (counts) writes.push([box, `--closed-counts-y-${look}`, counts.top.toFixed(2)],
          [box, `--closed-counts-hit-${look}`, countPressHeight(scale, look === "connections" ? overviewEdge() : STEP_RATIO ** -LAST_STEP, box.clientHeight).toFixed(2)]);
        // The skin with cells (2026-11-13) holds its cells at its name's scale in the room below the held name, down to
        // the air above the box's foot; drawHeldLooks draws them from this room, or none where the family draws none.
        if (cells) writes.push([box, `data-cells-${look}`, drawn.cells
          ? `${left.toFixed(2)} ${(top + room.height - under).toFixed(2)} ${(room.width / scale).toFixed(2)} ${(under / scale).toFixed(2)} ${scale.toFixed(3)}` : ""]);
      });
    }
  }
  return writes;
}

/**
 * A closed box's Show-connected button as the far looks hold it beside or below its name: at far/overview zoom
 * `.local-directory-joined__noun` ("connected") hides so the pill stays compact (`icon + Show + dot + count`),
 * measured here in the name's own type and line so `closedFamily` reserves its exact width with zero overflow.
 */
function heldCounts(box: HTMLElement, measure: (text: string) => number, line: number): { counts?: { width: number; height: number } } {
  const buttons = [...box.querySelectorAll<HTMLElement>(":scope > .local-directory-joined--box > .local-disclosure")];
  if (!buttons.length) return {};
  const width = buttons.reduce((sum, button) => {
    const verb = button.querySelector<HTMLElement>(".local-directory-joined__verb")?.textContent ?? "";
    const counts = [...button.querySelectorAll<HTMLElement>(".local-directory-joined__count")];
    if (!verb && !counts.length) return sum + measure(button.textContent ?? "") + 2 * CLOSED_COUNT_PAD;
    // Icon (10) + gap (3) + verb + each side (3 px gap + 5 px dot + 2 px gap + digits) + horizontal padding (2 * 3) + 2 px border.
    const countParts = counts.reduce((acc, el) => acc + 3 + 5 + 2 + measure(el.textContent ?? ""), 0);
    return sum + 10 + 3 + measure(verb) + countParts + 8;
  }, 0) + (buttons.length - 1) * CLOSED_COUNTS_BETWEEN;
  return { counts: { width, height: line } };
}

/** The connections look's held header's height below the name's top, in the map's own units: its lines and its More. */
/**
 * The file's own kept line in the connections look (Descriptions Zoomed Out, 2026-11-15): where the choice keeps lines
 * and the file's Purpose is shown at reading size, its first line stands under the held name and its controls, at the
 * held size, in the room the Purpose left down to the first row, cut with an ellipsis across; its place is written from
 * the card's inner top left, since it stands beside the header and not in it. Where that room does not
 * hold a line at the held size the line is not drawn, and how much it lacks is written for whoever reads the page
 * (`data-file-kept-short`): nothing is drawn smaller to fit.
 */
function fileKeptWrites(card: HTMLElement, name: HeldName, at: { x: number; y: number }, doorwayExtra = 0): RoomWrite[] {
  const line = card.querySelector<HTMLElement>(":scope > .local-file-kept");
  if (!line) return [];
  const purpose = card.querySelector<HTMLElement>(":scope > .local-reading-purpose");
  const asked = !!line.textContent && purpose?.dataset.readingOpen !== "false";
  const below = connectionsHeaderHeight(name) + doorwayExtra;
  const { fits, short } = fileLineRoom(name.rooms.headH, below, LOOK_SCALES.connections);
  return [[card, "local-file-kept-on", asked && fits], [card, "--file-kept-x", at.x.toFixed(2)], [card, "--file-kept-y", (at.y + below + FILE_KEPT_AIR).toFixed(2)],
    [card, "data-file-kept-short", asked && !fits ? short.toFixed(1) : ""]];
}

function connectionsHeaderHeight(name: HeldName): number {
  const { scale, room } = heldTitle(name.rooms, "far", { text: LOOK_SCALES.connections, control: LOOK_SCALES.connections }, null);
  const header = chooseNameHeader(name.text, room, name.measure);
  return Math.max(header.lines.length * room.line, header.controls.top + room.controlsHeight) * scale;
}

/**
 * Where the room for a card's held foot controls begins in the connections look, in the map's own units from the card's
 * top: below a grid's drawn rows (and Internals' held height), moved by `shift`; or, on a card that draws none, below
 * its held name and, where it keeps one, its kept line.
 */
function freeBelow(card: HTMLElement, grid: HTMLElement, internalsBottom: number, shift: number, at: { titleTop: number; header: number; keptOn: boolean }): number {
  return [...grid.querySelectorAll<HTMLElement>(".symbol-row")].some(row => row.offsetHeight > 0)
    ? Math.max(layoutTopFrom(grid, card) + grid.offsetHeight, internalsBottom) + shift
    : at.titleTop + at.header + (at.keptOn ? FILE_KEPT_AIR + NAME_LINE * LOOK_SCALES.connections : 0);
}

/**
 * An expanded card's refold control ("−N symbols", between the connected rows + Internals and `.node-symbols-unconnected`)
 * in the connections look: held at the look's scale about its own foot so it stays clear of the unconnected rows below,
 * with `--refold-gap` adding any extra room needed above it to clear Internals (or the held header when no primary rows stand).
 */
function refoldWrites(card: HTMLElement, refold: HTMLElement | null, at: { free: number; shift: number }): { writes: RoomWrite[]; extraGap: number } {
  if (!refold) return { writes: [[card, "--refold-gap", ""]], extraGap: 0 };
  const scale = LOOK_SCALES.connections;
  const style = getComputedStyle(card);
  const right = card.offsetWidth - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);
  const top = layoutTopFrom(refold, card) + at.shift;
  const box: FootCount = { top, bottom: top + refold.offsetHeight, left: layoutLeftFrom(refold, card), width: refold.offsetWidth, frame: 2 };
  const { held, above, extraGap } = footHold([box], at.free, right, scale, 0, CONTROLS_GAP);
  return {
    writes: [
      [card, "--foot-scale", String(scale)],
      [card, "--refold-gap", extraGap > 0 ? String(extraGap) : ""],
      [refold, "local-foot-held", held[0]],
      [refold, "--foot-y", above[0].toFixed(2)]
    ],
    extraGap
  };
}

/**
 * The counts at a card's foot in the connections look (2026-11-13; revised 2026-11-24): "+N symbols" and the framed
 * "+N connections", what a card says of what it does not draw. Inside a box that never changes with zoom they stand at
 * the look's held size, from the last held count's foot upward: never at the map's own size, where five presses out they
 * were five pixels tall. Their room starts below what the look draws — its drawn rows (accounting for Internals' held
 * height) or, on a card with none, its held file name; across, the card's content. Where the card's unpadded layout
 * leaves less room than the held counts need, `--foot-gap` adds the exact whole pixels to the last `.node-symbols` in the
 * card's zoom-independent layout so every count that fits across stands clear.
 */
function footWrites(card: HTMLElement, counts: readonly HTMLElement[], at: { free: number; internalsExtraGap: number; shift: number }): { writes: RoomWrite[]; extraGap: number } {
  if (!counts.length) {
    return {
      writes: [[card, "--foot-gap", at.internalsExtraGap > 0 ? String(at.internalsExtraGap) : ""]],
      extraGap: at.internalsExtraGap
    };
  }
  const scale = LOOK_SCALES.connections;
  const style = getComputedStyle(card);
  // Every box in untransformed CSS layout pixels from the card's top and left (zoom-invariant).
  const right = card.offsetWidth - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);
  // Framed disclosure controls carry outer pseudo-element frames (3 px on "+N connections", 2 px on "+N symbols").
  const boxes: FootCount[] = counts.map(count => {
    const top = layoutTopFrom(count, card) + at.shift;
    return {
      top,
      bottom: top + count.offsetHeight,
      left: layoutLeftFrom(count, card),
      width: count.offsetWidth,
      frame: count.classList.contains("local-reveal-connections") ? 3 : 2
    };
  });
  const { held, above, extraGap } = footHold(boxes, at.free, right, scale, 3, CONTROLS_GAP);
  const writes: RoomWrite[] = [[card, "--foot-scale", String(scale)], [card, "--foot-gap", extraGap > 0 ? String(extraGap) : ""]];
  for (const [index, count] of counts.entries()) writes.push([count, "local-foot-held", held[index]], [count, "--foot-y", above[index].toFixed(2)]);
  return { writes, extraGap };
}

/** What a card's held header needs to be chosen again: kept from its card's last reading. */
interface HeldName {
  held: HTMLElement;
  /** The node's controls, and the name's top below the header's, which their place is written from. */
  actions: HTMLElement;
  nameY: number;
  /** The file's name, whose lines are chosen at its seams. */
  text: string;
  measure: (text: string) => number;
  rooms: TitleRooms;
  /** The overview look's scale for this card's name (filesNameScale); absent, the look's own. */
  overviewScale?: number;
}
const heldNames = new WeakMap<HTMLElement, HeldName>();

/**
 * The held header at each zoom look that holds the name (`connections` and `overview`), written once a render as
 * `data-lines-look-<look>` and `--controls-y-look-<look>` so that the name's lines stay constant across every zoom
 * inside each look.
 */
function heldLineWrites(name: HeldName, bands: readonly HeldBand[], depths: PinDepths): RoomWrite[] {
  const writes: RoomWrite[] = [];
  for (const look of HELD_LOOKS) {
    const band = LOOK_BANDS[look] as HeldBand;
    if (!bands.includes(band)) continue;
    const scale = look === "overview" ? name.overviewScale ?? LOOK_SCALES[look] : LOOK_SCALES[look];
    const { scale: chosenScale, room } = heldTitle(name.rooms, band, { text: scale, control: scale }, depths.even);
    const header = chooseNameHeader(name.text, room, name.measure);
    writes.push(
      [name.held, `data-lines-look-${look}`, header.lines.join("\n")],
      [name.actions, `--controls-y-look-${look}`, (name.nameY + header.controls.top * chosenScale).toFixed(2)]
    );
  }
  return writes;
}

/** The zoom looks that draw the held name: the reading look draws the name as composed. */
const HELD_LOOKS: readonly ZoomLook[] = ["connections", "overview"];

/**
 * A text's width in its element's font, without laying anything out: a canvas measures it in the font's own pixels,
 * which are the name's own units. Widths are kept per font, since every card's name is measured again for each band
 * and step, mostly in the same pieces.
 */
export function textMeasure(style: CSSStyleDeclaration): (text: string) => number {
  const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const spacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
  const key = `${font}|${spacing}`;
  let widths = measured.get(key);
  if (!widths) measured.set(key, widths = new Map<string, number>());
  const known = widths;
  return text => {
    let width = known.get(text);
    if (width === undefined) {
      // A 2D canvas context is part of every browser the Explorer serves.
      measuring ??= document.createElement("canvas").getContext("2d")!;
      measuring.font = font;
      measuring.letterSpacing = spacing;
      known.set(text, width = measuring.measureText(text).width);
    }
    return width;
  };
}
let measuring: CanvasRenderingContext2D | undefined;
const measured = new Map<string, Map<string, number>>();

/** How far below the rows' top a card's first pinned row stands, less the row gap: as laid out, and as the looks draw it. */
interface PinDepths {
  layout: number | null;
  even: number | null;
}

/**
 * The depths of the card's first row pinned by name below its rows' top ({@link pinDepth}), which bound the file's name at
 * the overview band as the first row drawn there, or nothing when no shown row is pinned by name: from the rows' heights
 * as measured, or as the last reading recorded them (`data-layout-height`) when the branch renderer orders a card's rows
 * without a reading, and the row gap likewise (`data-rows-gap`).
 */
function pinDepths(card: HTMLElement, heights?: ReadonlyMap<HTMLElement, number>, gap?: number): PinDepths {
  const rowGap = gap ?? (parseFloat(card.dataset.rowsGap ?? "") || 0);
  // With files only at the overview (2026-11-13) no row is drawn, and the name's room is the whole compact card.
  const filesOnly = card.closest(`[${OVERVIEW_FILES_ATTRIBUTE}]`) !== null;
  const rows = [...card.querySelectorAll<HTMLElement>(".symbol-row")].map(row => ({
    shown: !filesOnly && !row.classList.contains("branch-symbol-hidden") && !row.classList.contains("symbol-collapsed"),
    pinned: row.classList.contains("symbol-pinned-named"),
    height: heights?.get(row) ?? (parseFloat(row.dataset.layoutHeight ?? "") || 0),
    head: parseFloat(row.dataset.headH ?? "") || undefined,
    internals: row.classList.contains("internals-row")
  }));
  return { layout: pinDepth(rows, rowGap, false), even: pinDepth(rows, rowGap, true) };
}

/** The pin depths for the stylesheet: as laid out for the ladder, as the looks draw the rows for them; none removes them. */
function pinDepthWrites(card: HTMLElement, heights?: ReadonlyMap<HTMLElement, number>, gap?: number): RoomWrite[] {
  const depths = pinDepths(card, heights, gap);
  const writes: RoomWrite[] = [[card, "--title-pin-depth", depths.layout === null ? "" : depths.layout.toFixed(2)],
    [card, "--title-pin-depth-even", depths.even === null ? "" : depths.even.toFixed(2)]];
  if (heights) for (const [row, height] of heights) writes.push([row, "data-layout-height", String(height)]);
  if (gap !== undefined) writes.push([card, "data-rows-gap", String(gap)]);
  return writes;
}

/**
 * Write the pin depths for a card whose rows were just ordered, and its held name's lines at the overview band, whose
 * room they bound, from the card's last reading: no layout is read.
 */
export function markFirstPin(card: HTMLElement): void {
  for (const write of pinDepthWrites(card)) applyRoomWrite(write);
  const name = heldNames.get(card);
  if (!name?.held.isConnected) return;
  for (const write of heldLineWrites(name, ["overview"], pinDepths(card))) applyRoomWrite(write);
  // The rows' order sets where each head's even place is from its own: their shares stay, their shifts are found again, per grid.
  const gap = parseFloat(card.dataset.rowsGap ?? "") || 0;
  for (const gridEl of card.querySelectorAll<HTMLElement>(".symbol-grid")) {
    const drawn = [...gridEl.querySelectorAll<HTMLElement>(":scope > .symbol-row:not(.internals-row)")]
      .filter(row => !row.classList.contains("branch-symbol-hidden") && !row.classList.contains("symbol-collapsed"));
    if (!drawn.length) continue;
    const bands = bandsFrom(parseFloat(gridEl.dataset.rowsTop ?? "") || 0, drawn.map(row => {
      const height = parseFloat(row.dataset.layoutHeight ?? "") || 0;
      return { height, head: parseFloat(row.dataset.headEven ?? "") || parseFloat(row.dataset.headH ?? "") || height };
    }), gap);
    evenPlaces(bands, gap).forEach((place, index) => applyRoomWrite([drawn[index], "--row-even-y", place]));
    // The connections look's own places, where rows keep a description's first line (2026-11-13), likewise.
    if (!drawn.some(row => row.dataset.headConnections)) continue;
    const kept = bands.map((band, index) => ({ ...band,
      head: parseFloat(drawn[index].dataset.headEvenConnections ?? "") || parseFloat(drawn[index].dataset.headConnections ?? "") || band.head }));
    evenPlaces(kept, gap).forEach((place, index) => applyRoomWrite([drawn[index], "--row-even-y-connections", place]));
  }
}

/** A write's name says what it sets: a `data-` attribute, a custom property, or else a class. */
function applyRoomWrite([element, name, value]: RoomWrite): void {
  if (typeof value === "boolean") element.classList.toggle(name, value);
  else if (name === "title") { if (value) element.setAttribute(name, value); else element.removeAttribute(name); }
  else if (name.startsWith("data-")) element.setAttribute(name, value);
  else if (value === "") element.style.removeProperty(name);
  else element.style.setProperty(name, value);
}

/** Extracts the first authored summary paragraph (or heading) from a bundled Markdown document for its 2D card slot. */
function documentSummaryOf(markdown: string | undefined): string {
  if (!markdown) return "";
  let text = markdown.replace(/^\uFEFF/, "").trim();
  if (text.startsWith("---")) {
    const end = text.indexOf("\n---", 3);
    if (end !== -1) text = text.slice(end + 4).trim();
  }
  const lines = text.split(/\r?\n/);
  let headingFallback = "";
  const paragraph: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      if (paragraph.length > 0) break;
      continue;
    }
    if (/^#{1,6}\s+/u.test(line)) {
      if (!headingFallback) headingFallback = line.replace(/^#{1,6}\s+/u, "").trim();
      if (paragraph.length > 0) break;
      continue;
    }
    if (/^([-*_])\1{2,}$/u.test(line) || /^!\[/u.test(line) || /^<[^>]+>$/u.test(line)) {
      if (paragraph.length > 0) break;
      continue;
    }
    paragraph.push(line.replace(/^>\s?/u, ""));
  }
  const chosen = (paragraph.join(" ").trim() || headingFallback)
    .replace(/\[([^\]]+)\]\([^)]+\)/gu, "$1")
    .replace(/`([^`]+)`/gu, "$1")
    .replace(/[*_]{1,3}([^*_]+)[*_]{1,3}/gu, "$1")
    .replace(/\s+/gu, " ")
    .trim();
  return chosen.length > 240 ? `${chosen.slice(0, 239)}…` : chosen;
}

/** Purpose prose together with its CommonMark link reference definitions (both authored Purpose and composed description resolve relative to `codePath`). */
function purposeSourceOf(file: GraphFile): { text: string; definitions: LinkDefinitions } | null {
  const purpose = authoredSections(file.authored).find(section => section.heading?.toLowerCase() === "purpose");
  if (purpose && !isPlaceholderPurpose(purpose)) {
    const text = purpose.markdown.replace(/^###[^\n]*\n?/u, "").trim();
    return text ? { text, definitions: readMarkdownLinks(file.authored).definitions } : null;
  }
  const description = file.description?.trim() ?? "";
  return description ? { text: description, definitions: readMarkdownLinks(description).definitions } : null;
}

/** Empty generated placeholders are not a file description. Falls back to the file's extracted top-level docstring when authored Purpose is absent or placeholder. */
export function purposeOf(file: GraphFile): string {
  return purposeSourceOf(file)?.text ?? "";
}
