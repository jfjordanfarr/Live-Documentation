/**
 * The scene's measurer made from a capture: answers the layout's questions
 * about every card's width and height, every pin and every label, by the
 * card model, so a layout runs with no page at all. Each card shows what the
 * page would show it under the exploration being laid out: its rows in the
 * order the layout chose, the rows no pin needs hidden as the page hides
 * them, and the notes under it regenerated from the exploration.
 *
 * @module layout-lab/measurer
 */
import type { SymbolOrder } from "../../packages/explorer/src/client/types";
import type { SceneMeasurer } from "../../packages/explorer/src/client/views/localView/branch-scene";
import { compareSymbolNames, edgeKey, isClosedDirectory, type BranchGraph } from "../../packages/explorer/src/client/views/localView/branches";
import { HANDLE_STRIP } from "../../packages/explorer/src/client/views/localView/directory-handle";
import { connectionCount, returningConnections } from "../../packages/explorer/src/client/views/localView/returning-connections";
import type { LocalEdge } from "../../packages/explorer/src/client/views/localView/types";
import { symbolDisclosurePlan, unconnectedRow, type UnconnectedSymbols } from "../../packages/explorer/src/client/views/localView/unconnected-symbols";
import { countOf } from "../../packages/explorer/src/client/views/localView/word-seams";
import type { PinSet } from "../../packages/explorer/src/client/views/pin-state";
import { normalizeSymbolIdentifier } from "../../packages/explorer/src/client/views/symbolAnchors";
import type { Capture, CaptureUnconnected, CardCapture, RowCapture } from "./capture";
import { cardMetrics, pinOffset, synthesizedHeight, textHeight, type CardFootNote, type CardMetrics, type CardView } from "./card-model";

/** What the measurer needs to know of the page's state beyond the exploration: the pins, the subject and the collapse tuning. */
export interface MeasurerOptions {
  pins: PinSet;
  selected: string;
  /** The page's `collapseOnPin` tuning: whether a card not retained whole hides the rows no pin needs. */
  collapseOnPin: boolean;
  symbolOrder: SymbolOrder;
  /** The page's Unconnected setting and the whole graph's unconnected symbols; absent for older captures (Shown). */
  unconnected?: { choice: CaptureUnconnected; alone: UnconnectedSymbols };
}

/** Every card's view under an exploration, as `dressCards` would dress it. */
export function cardViews(capture: Capture, branches: BranchGraph, options: MeasurerOptions): Map<string, CardView> {
  const connected = new Set<string>();
  const key = (id: string, symbol?: string): string => `${id}\0${normalizeSymbolIdentifier(symbol) ?? "__internals__"}`;
  for (const [id, rows] of branches.relevantSymbols) for (const row of rows) connected.add(key(id, row));
  for (const pin of options.pins.entries) connected.add(key(pin.nodeId, pin.symbol));
  const pinnedWhole = new Set(options.pins.entries.filter(pin => pin.symbol === "*").map(pin => pin.nodeId));
  // Every card's rows are disclosed or hidden before any card counts its returns, as `dressCards` does since 2026-11-15:
  // a card's foot counts the returning references the picture draws at it, both rows shown, by the page's own function.
  const dressed: Array<{ card: CardCapture; registration: RowCapture[]; shown: RowCapture[]; hiddenConnected: number; hiddenUnconnected: number }> = [];
  /** Each card's rows by name, with whether the page would show them: a reference's end is drawn at a row shown. */
  const rowShown = new Map<string, Map<string, boolean>>();
  const views = new Map<string, CardView>();
  const nodes = new Map(branches.subgraph.nodes.map(node => [node.id, node]));
  for (const card of Object.values(capture.cards)) {
    const raw = new Map<string, RowCapture[]>();
    for (const row of card.rows) (raw.get(row.symbol) ?? raw.set(row.symbol, []).get(row.symbol)!).push(row);
    const symbols = [...(nodes.get(card.id)?.publicSymbols ?? [])];
    if (options.symbolOrder === "alphabetical") symbols.sort(compareSymbolNames);
    const registration: RowCapture[] = [];
    for (const symbol of symbols) {
      const row = raw.get(symbol)?.shift();
      if (row) registration.push(row);
    }
    for (const rows of raw.values()) registration.push(...rows);
    const byName = new Map<string, RowCapture[]>();
    for (const row of registration) {
      const name = normalizeSymbolIdentifier(row.symbol) ?? "__internals__";
      (byName.get(name) ?? byName.set(name, []).get(name)!).push(row);
    }
    const ordered: RowCapture[] = [];
    for (const name of branches.rows.get(card.id) ?? []) {
      const row = byName.get(name)?.shift();
      if (row) ordered.push(row);
    }
    for (const rows of byName.values()) ordered.push(...rows);
    const internals = ordered.filter(row => row.symbol === "__internals__");
    const rows = [...ordered.filter(row => row.symbol !== "__internals__"), ...internals];
    const all = pinnedWhole.has(card.id) || card.id === options.selected;
    const choice = options.unconnected?.choice ?? "shown";
    const alone = options.unconnected?.alone ?? null;
    const isUnconnected = (row: RowCapture): boolean => {
      const name = normalizeSymbolIdentifier(row.symbol);
      return row.symbol !== "__internals__" && !!name && !!alone?.get(card.id)?.has(name);
    };
    const visible = (row: RowCapture): boolean => {
      const folded = choice === "folded" && unconnectedRow({ unconnected: isUnconnected(row), wholeCard: all, asked: false, revealed: false }) === "folded";
      return !folded && (all || !options.collapseOnPin || connected.has(key(card.id, row.symbol)));
    };
    const shown = rows.filter(visible);
    const collapsed = rows.filter(row => !visible(row));
    // The page's reveal counts the public symbols it folded, partitioned into connected-elsewhere vs globally unconnected (2026-11-25).
    const hiddenPublic = collapsed.filter(row => row.symbol !== "__internals__");
    const hiddenUnconnected = hiddenPublic.filter(isUnconnected).length;
    const hiddenConnected = hiddenPublic.length - hiddenUnconnected;
    dressed.push({ card, registration, shown, hiddenConnected, hiddenUnconnected });
    rowShown.set(card.id, new Map(rows.map(row => [normalizeSymbolIdentifier(row.symbol) ?? "__internals__", visible(row)] as const)));
  }
  // A reference's end stands on its own row. One with no row of its own, no symbol or one the card does not list, stands
  // where the page's anchors fall back (`getAnchor` of runtime.ts): the offering end on the card's outbound hub, which no
  // disclosure hides, the using end on the Internals row's dot, which the disclosure hides with the row (2026-11-16).
  const endShown = (id: string, symbol: string | undefined, side: "offers" | "uses"): boolean => {
    const own = symbol === undefined ? undefined : rowShown.get(id)?.get(normalizeSymbolIdentifier(symbol) ?? "__internals__");
    return own ?? (side === "offers" || (rowShown.get(id)?.get("__internals__") ?? true));
  };
  const returning = returningConnections(branches.subgraph.links, edge => branches.back.has(edgeKey(edge)),
    (edge: LocalEdge) => endShown(edge.targetId, edge.targetSymbol, "offers") && endShown(edge.sourceId, edge.sourceSymbol, "uses"));
  for (const { card, registration, shown, hiddenConnected, hiddenUnconnected } of dressed) {
    const c = card.constants ?? capture.constants;
    const noteFont = c?.disclosureFont ?? card.notes[0]?.font ?? card.directory.font;
    const notes: Array<(width: number) => number> = [];
    const footNotes: CardFootNote[] = [];
    // Symbol disclosure pills match `symbolDisclosurePlan` (2026-11-25): single nowrap pill or flex-wrapped two-pill group.
    const plan = symbolDisclosurePlan({ hiddenConnected, hiddenUnconnected, expandedConnected: 0, expandedUnconnected: 0, level: "collapsed" });
    if (plan.pills.length === 1) {
      const font = capture.fonts[noteFont];
      const pad = c?.disclosurePillPad ?? 10;
      const w = Math.round([...plan.pills[0].label].reduce((sum, glyph) => sum + (font.glyphs[glyph] ?? font.glyphs[glyph === "\u00a0" ? " " : "a"] ?? 0), 0) + pad);
      notes.push(() => font.lineHeight);
      footNotes.push({ kind: "single-pill", width: w });
    } else if (plan.pills.length > 1) {
      const font = capture.fonts[noteFont];
      const pad = c?.disclosurePillPad ?? 10;
      const gapX = c?.disclosureGapX ?? 6;
      const gapY = c?.disclosureGapY ?? 4;
      const widths = plan.pills.map(pill =>
        [...pill.label].reduce((sum, glyph) => sum + (font.glyphs[glyph] ?? font.glyphs[glyph === "\u00a0" ? " " : "a"] ?? 0), 0) + pad
      );
      notes.push(width => {
        let lines = 1, x = 0;
        for (const w of widths) {
          if (x > 0 && x + gapX + w > width + 1 / 64) { lines++; x = w; }
          else x += (x > 0 ? gapX : 0) + w;
        }
        return lines * font.lineHeight + Math.max(0, lines - 1) * gapY;
      });
      footNotes.push({ kind: "pill-group", widths: widths.map(w => Math.round(w)), lineHeight: font.lineHeight, gapX, gapY });
    }
    const back = connectionCount(returning.byFile.get(card.id) ?? []);
    if (back) {
      notes.push(synthesizedHeight(capture, noteFont, `${countOf(back, "connection returns", "connections return")} in a cycle`));
      footNotes.push({ kind: "static" });
    }
    // The connections outside the view are the graph's, the same under every configuration: the captured line serves.
    for (const note of card.notes) {
      if (/^\+\d+\u00a0(?:symbols?|connected|unconnected)$/u.test(note.text)
        || /^(?:Connected|All)\u00a0\+\d+$/u.test(note.text)
        || /reads? back$|returns? in a cycle$/u.test(note.text)) continue;
      notes.push(width => textHeight(capture, note, width));
      footNotes.push(card.slotRooms?.revealWidth !== undefined ? { kind: "reveal", width: card.slotRooms.revealWidth } : { kind: "static" });
    }
    views.set(card.id, { rows: shown, registration, notes, footNotes });
  }
  return views;
}

/** A measurer over the capture for one exploration. */
export function capturedMeasurer(capture: Capture, branches: BranchGraph, options: MeasurerOptions): SceneMeasurer & { metrics: Map<string, CardMetrics> } {
  const views = cardViews(capture, branches, options);
  const metrics = new Map<string, CardMetrics>();
  const readingWidths = new Map<string, number>();
  let widthCap = Infinity;
  const cardOf = (id: string): CardCapture => {
    const card = capture.cards[id];
    if (!card) throw new Error(`The capture has no card ${JSON.stringify(id)}; the scope's exploration has changed since it was taken.`);
    return card;
  };
  // The closed folders of a folded picture (Pin That Many Use, 2026-12-04), each a box the capture holds as the page drew
  // it: as wide as its content asks, under the cap, and as tall as the page drew it. Its height is the page's at the
  // width it was drawn at, which the layout's own width choices for it do not change at the page's tuning.
  const boxes = new Map(branches.subgraph.nodes.filter(isClosedDirectory).map(node => {
    const box = capture.closed?.[node.id];
    if (!box) throw new Error(`The capture has no closed folder ${JSON.stringify(node.id)}; the scope's exploration has changed since it was taken.`);
    return [node.id, box] as const;
  }));
  return {
    metrics,
    widths(cardMaxWidth) {
      widthCap = cardMaxWidth ?? Infinity;
      const widths = new Map<string, number>();
      for (const [id, box] of boxes) widths.set(id, Math.min(box.naturalWidth, cardMaxWidth ?? Infinity));
      for (const id of views.keys()) {
        const card = cardOf(id);
        if (card.readingWidth) {
          const width = Math.max(200, Math.min(card.readingWidth, cardMaxWidth ?? Infinity));
          readingWidths.set(id, width);
          widths.set(id, width);
        } else {
          // Fixed-slot cards obey `min-width: min(232px, var(--reading-card-width))` (reading.css), where
          // `--reading-card-width` is bounded below by 200 px and above by `cardMaxWidth` (controller.ts).
          const minWidth = card.slot ? Math.min(card.minWidth, Math.max(200, cardMaxWidth ?? Infinity)) : card.minWidth;
          widths.set(id, Math.max(Math.min(card.naturalWidth, cardMaxWidth ?? Infinity), minWidth));
        }
      }
      return widths;
    },
    measure(cardWidths, labelWidths) {
      const heights = new Map<string, number>();
      metrics.clear();
      for (const [id, box] of boxes) heights.set(id, box.height);
      for (const [id, width] of cardWidths) {
        if (boxes.has(id)) continue;
        const card = cardOf(id), readingWidth = readingWidths.get(id);
        const found = cardMetrics(capture, readingWidth ? { ...card, maxWidth: readingWidth } : card,
          Math.min(width, widthCap), views.get(id)!);
        metrics.set(id, found);
        heights.set(id, Math.round(found.height));
      }
      const labelHeights = new Map<string, number>();
      // A drawn directory's label is the strip the layout keeps for its handle, the page's own constant (2026-11-15).
      for (const key of labelWidths.keys()) labelHeights.set(key, HANDLE_STRIP);
            return {
        heights,
        pin: (id, direction, symbol) => {
          const box = boxes.get(id);
          if (box) {
            const offset = direction === "inbound" ? box.pinInboundY : box.pinOutboundY;
            return offset ?? Math.round(box.height / 2);
          }
          const found = metrics.get(id);
          const offset = found ? pinOffset(found, direction, symbol) : null;
          return offset === null ? null : Math.round(offset + 1e-3);
        },
        labelHeights
      };
    }
  };
}
