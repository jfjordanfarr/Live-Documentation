/**
 * Renders inline file Purpose and symbol documentation on 2D Local Map cards,
 * manages connected-file menus and per-item inline description state, and
 * marks truncated prose slots without mutating card geometry on zoom.
 *
 * Batches all DOM reads before writes, keeps prose free of trailing `.…`
 * four-dot clamp artifacts by cleanly ending on a fitting sentence when a
 * multi-sentence paragraph overflows right after a period, and opens full prose
 * in the shared reader when a file or symbol name is clicked.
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
import { drawClosedSkins } from "./card-factory";
import type { LocalEdge, ReadingControl } from "./types";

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
  /** Whether the underlying file has any symbols in canonical docs (even when compact cards omit hidden rows). */
  hasSymbolDocs: boolean;
  /** Whether any symbol in canonical docs carries Summary prose (so card More → Show descriptions still works on compact cards). */
  hasSymbolProse: boolean;
  /** The file's name and each symbol's name: tapping opens full prose in the reader. */
  names: Map<string | undefined, HTMLElement>;
}

/**
 * Split multi-paragraph markdown into its first block (for compact card slots) and whether further blocks remain
 * for the full Evidence Reader. Keeps fenced code blocks intact.
 */
export function firstParagraphOf(markdown: string): { first: string; hasRest: boolean } {
  const normalized = markdown.replace(/\r\n?/gu, "\n").trim();
  if (!normalized) return { first: "", hasRest: false };
  const lines = normalized.split("\n");
  const out: string[] = [];
  let inFence = false;
  let fenceChar = "";
  let fenceLen = 0;
  let splitIndex = -1;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const fence = line.match(/^ {0,3}(`{3,}|~{3,})/u);
    if (fence) {
      if (!inFence) {
        inFence = true;
        fenceChar = fence[1][0];
        fenceLen = fence[1].length;
      } else if (fence[1][0] === fenceChar && fence[1].length >= fenceLen) {
        inFence = false;
      }
    }
    if (!inFence && line.trim() === "" && out.length > 0) {
      splitIndex = i + 1;
      break;
    }
    out.push(line);
  }
  const hasRest = splitIndex >= 0 && lines.slice(splitIndex).some(l => l.trim().length > 0);
  return { first: out.join("\n").trim(), hasRest };
}

/**
 * Builds on-card explanations from the same bundled docs as the full reader. Inline summaries follow the
 * scene-wide Descriptions toggle (`defaultOpen`), with per-card and per-symbol overrides offered inside each
 * item's More menu. Geometry changes occur only on deliberate description toggles or renders, never on zoom.
 */
export class CardReading {
  private readonly cards = new Map<string, ReadingCard>();
  private readonly connectionsMenu = createItemMenu();
  private readonly backReferences = new Map<string, readonly LocalEdge[]>();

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

  /** Retain reading models for reused cards across incremental structural renders, pruning only removed or rebuilt cards. */
  retain(reusedIds: ReadonlySet<string>): void {
    this.connectionsMenu.close();
    this.backReferences.clear();
    for (const id of [...this.cards.keys()]) {
      if (!reusedIds.has(id)) this.cards.delete(id);
    }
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
      if (symbol === undefined ? !model.purpose && !model.symbols.size && !model.hasSymbolDocs : !model.symbols.has(symbol)) return false;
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
   * currently open. Null when no inline prose exists for the target.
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
    if (!model.purpose && describedSymbols.length === 0 && !model.hasSymbolProse) return null;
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
      const names = new Map<string | undefined, HTMLElement>();
      const title = card.querySelector<HTMLElement>(".local-file-name");
      if (title) names.set(undefined, title);
      const model: ReadingCard = { card, node, purpose, symbols: new Map(), hasSymbolDocs: false, hasSymbolProse: false, names };
      this.cards.set(node.id, model);
      this.updateCard(model);
      return;
    }
    const summary = purposeSourceOf(file);
    const purpose = summary
      ? this.block(node, summary.text, false, summary.definitions)
      : null;
    purpose?.element.classList.add("local-reading-purpose");
    if (purpose) {
      card.classList.remove("local-file-unsupported--compact");
      card.querySelector(".node-path")?.after(purpose.element);
    }
    const symbols = new Map<string, ReadingBlock>();
    const names = new Map<string | undefined, HTMLElement>();
    const hasSymbolDocs = file.symbols.length > 0;
    const hasSymbolProse = file.symbols.some(entry =>
      (entry.sections.find(section => section.title === "Summary")?.body.join("\n").trim() ?? "").length > 0
    );
    const model: ReadingCard = { card, node, purpose, symbols, hasSymbolDocs, hasSymbolProse, names };
    this.cards.set(node.id, model);

    const title = card.querySelector<HTMLElement>(".local-file-name");
    if (title) names.set(undefined, title);
    for (const row of card.querySelectorAll<HTMLElement>(".symbol-row:not(.internals-row)")) {
      const name = row.dataset.symbol!;
      const symbol = file.symbols.find(entry => entry.name === name);
      if (!symbol) continue;
      const text = symbol.sections.find(section => section.title === "Summary")?.body.join("\n").trim() ?? "";
      const types = (values: readonly StoredType[]): string => values.map(type => {
        const ref = (type.to !== undefined ? canonicalRefHtml(type.to, type.toSymbol, escapeHtml(type.name), this.options.links) : escapeHtml(type.name)) + (type.array ? "[]" : "");
        return type.promise ? `Promise&lt;${ref}&gt;` : ref;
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

  /** Re-sync inline description open/folded states across every rendered card. */
  updatePresentation(): void {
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

  /** Re-measure truncation marks on a single card. */
  measureCard(card: HTMLElement): void {
    markTruncatedSlots([card]);
  }

  /**
   * Mark truncated inline prose slots and draw closed-directory folder skins once layout assigns final card widths.
   * Performs batched reads before writes.
   */
  measure(): void {
    markTruncatedSlots([...this.cards.values()].map(entry => entry.card));
    drawClosedSkins(this.container.querySelectorAll<HTMLElement>(".local-closed--cells"));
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
      block.element.closest(".symbol-row")?.classList.toggle("local-row-short", this.short(model, name, block));
    }
    model.card.classList.add("local-slot-card");
    for (const [, name] of model.names) {
      name.removeAttribute("aria-expanded");
    }
  }

  /** Whether a symbol's row is short: its description is not shown (none written or folded). */
  private short(model: ReadingCard, symbol: string, block: ReadingBlock): boolean {
    return !(block.hasProse && this.held(model.node.id, symbol));
  }

  /**
   * Whether the reading choices now shorten or restore any slot card's Purpose block or symbol row, requiring
   * the layout to reflow around the acted-on card.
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
    const { first, hasRest } = firstParagraphOf(text);
    const more = hasMore || hasRest;
    const element = document.createElement("div"), prose = document.createElement("div");
    element.className = "local-reading-block local-reading-slot";
    element.dataset.hasMore = String(more);
    prose.className = "local-reading-prose";
    const rendered = renderMarkdown(first, { linkHandler: createReaderLinkHandler(node.codePath, this.options.links), definitions });
    prose.innerHTML = rendered;
    prose.dataset.fullHtml = rendered;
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
    return { element, prose, hasMore: more, hasProse: !!first.trim() };
  }
}

interface SlotCheck {
  slot: HTMLElement;
  prose: HTMLElement;
  truncated: boolean;
  trimPoint: { node: Text; offset: number } | null;
}

/**
 * Find a clean sentence-end trim point when CSS `-webkit-line-clamp` overflows immediately after a period (`.`),
 * which would otherwise cause Blink to paint a four-dot `.…` artifact. Trimming at the sentence period keeps the
 * complete fitting sentence clean while the slot retains `.local-reading-truncated` (`↗` icon).
 *
 * Uses O(log N) binary search over non-whitespace characters with a single reused `Range` (and an O(1) early exit
 * when no period exists) so large directory renders never pay per-character `getBoundingClientRect()` scans.
 */
function findTrailingPeriodTrimPoint(prose: HTMLElement): { node: Text; offset: number } | null {
  const allChars: Array<{ node: Text; offset: number; ch: string }> = [];
  const nonWsIndices: number[] = [];
  let hasPeriod = false;
  const walker = document.createTreeWalker(prose, NodeFilter.SHOW_TEXT);
  for (let current = walker.nextNode(); current; current = walker.nextNode()) {
    const textNode = current as Text;
    const str = textNode.data;
    for (let i = 0; i < str.length; i += 1) {
      const ch = str[i];
      const idx = allChars.length;
      allChars.push({ node: textNode, offset: i + 1, ch });
      if (!/\s/u.test(ch)) {
        nonWsIndices.push(idx);
        if (ch === ".") hasPeriod = true;
      }
    }
  }
  if (!hasPeriod || !nonWsIndices.length) return null;
  const box = prose.getBoundingClientRect();
  if (box.height <= 0) return null;
  const cutoff = box.bottom - 2;
  const range = document.createRange();
  const rectOf = (rawIndex: number): DOMRect => {
    const entry = allChars[rawIndex];
    range.setStart(entry.node, entry.offset - 1);
    range.setEnd(entry.node, entry.offset);
    return range.getBoundingClientRect();
  };
  // Binary search for the last non-whitespace character whose box sits above the clamp cutoff.
  let lo = 0;
  let hi = nonWsIndices.length - 1;
  let lastVis = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const r = rectOf(nonWsIndices[mid]);
    if (r.width > 0 && r.height > 0 && r.top < cutoff) {
      lastVis = mid;
      lo = mid + 1;
    } else if (r.width <= 0 || r.height <= 0) {
      // Zero-size character (e.g. collapsed/hidden): step inward to find a laid-out neighbour.
      let probe = mid - 1;
      while (probe >= lo) {
        const pr = rectOf(nonWsIndices[probe]);
        if (pr.width > 0 && pr.height > 0) {
          if (pr.top < cutoff) { lastVis = probe; lo = mid + 1; } else { hi = probe - 1; }
          break;
        }
        probe -= 1;
      }
      if (probe < lo) lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (lastVis < 0) return null;
  const rawIdx = nonWsIndices[lastVis];
  const last = allChars[rawIdx];
  const tailText = allChars.slice(Math.max(0, rawIdx - 3), rawIdx + 1).map(c => c.ch).join("");
  if (last.ch === "." && !tailText.endsWith("...")) {
    return { node: last.node, offset: last.offset };
  }
  return null;
}

/** Remove all content inside `root` strictly after `(node, offset)` cleanly without mutating earlier formatting. */
function trimDomAfter(root: HTMLElement, node: Text, offset: number): void {
  node.data = node.data.slice(0, offset);
  let cur: Node | null = node;
  while (cur && cur !== root) {
    while (cur.nextSibling) cur.nextSibling.remove();
    cur = cur.parentNode;
  }
}

/**
 * Mark truncated inline prose slots in two phases (restore + read, then write) and prevent `.…` four-dot CSS clamp
 * artifacts by trimming cleanly at a fitting sentence boundary while keeping the `↗` open-in-reader sign visible.
 */
function markTruncatedSlots(cards: readonly HTMLElement[]): void {
  // Phase 0: Restore any previously trimmed prose before measuring so width/slotLines changes re-evaluate accurately.
  for (const card of cards) {
    for (const prose of card.querySelectorAll<HTMLElement>('.local-reading-prose[data-trimmed="true"]')) {
      if (prose.dataset.fullHtml !== undefined) prose.innerHTML = prose.dataset.fullHtml;
      delete prose.dataset.trimmed;
    }
  }
  // Phase 1: Batched read pass.
  const checks: SlotCheck[] = [];
  for (const card of cards) {
    for (const slot of card.querySelectorAll<HTMLElement>(".local-reading-slot")) {
      const prose = slot.querySelector<HTMLElement>(".local-reading-prose");
      const open = slot.dataset.readingOpen !== "false";
      const shortRow = slot.closest(".symbol-row")?.classList.contains("local-row-short") ?? false;
      if (!open || shortRow || !prose || prose.clientHeight <= 0) {
        checks.push({ slot, prose: prose!, truncated: false, trimPoint: null });
        continue;
      }
      const overflows = prose.scrollHeight > prose.clientHeight + 1;
      const truncated = overflows || slot.dataset.hasMore === "true";
      const trimPoint = overflows ? findTrailingPeriodTrimPoint(prose) : null;
      checks.push({ slot, prose, truncated, trimPoint });
    }
  }
  // Phase 2: Batched write pass.
  for (const { slot, prose, truncated, trimPoint } of checks) {
    slot.classList.toggle("local-reading-truncated", truncated);
    if (trimPoint && prose) {
      trimDomAfter(prose, trimPoint.node, trimPoint.offset);
      prose.dataset.trimmed = "true";
    }
  }
}

/**
 * A text's width in its element's font, without laying anything out: a canvas measures it in the font's own pixels.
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
  return chosen.length > 240 ? `${chosen.slice(0, 239).replace(/\.+$/u, "").trimEnd()}…` : chosen;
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
