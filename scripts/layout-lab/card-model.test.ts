import { describe, expect, it } from "vitest";

import { edgeKey, type BranchGraph } from "../../packages/explorer/src/client/views/localView/branches";
import { EMPTY_PIN_SET } from "../../packages/explorer/src/client/views/pin-state";
import type { Capture, CardCapture, PreparedText } from "./capture";
import { cardMetrics, chipsHeight, registerPins, resolvePin, synthesizedHeight, titleHeight, titleRoomBox, type CardMetrics } from "./card-model";
import { cardViews } from "./measurer";
import { insidePolygon } from "./signals";

describe("the lab's card model, the parts that need no page", () => {
  it("places relationship buttons before the prose and pins, wraps them at the available width, and includes them in the overflow decision", () => {
    // A serialized one-glyph text: no browser or font measurement is needed to lay it out again.
    const label: PreparedText = { text: "X", font: "text", prepared: {
      widths: [10], lineEndFitAdvances: [10], lineEndPaintAdvances: [10], kinds: ["text"],
      simpleLineWalkFastPath: true, segLevels: null, breakableFitAdvances: [null], breakablePreferredBreaks: [null],
      letterSpacing: 0, spacingGraphemeCounts: [1], discretionaryHyphenWidth: 0, tabStopAdvance: 0,
      chunks: [{ startSegmentIndex: 0, endSegmentIndex: 1, consumedEndSegmentIndex: 1 }], segments: ["X"]
    } as PreparedText["prepared"] };
    const constants = Object.fromEntries([
      "titleMarginBottom", "titlePaddingRight", "symbolsMarginTop", "gridRowGap", "gridColumnGap", "gridSideColumn",
      "badgeHeight", "badgeGap", "testsMarginTop", "testsMarginBottom", "testsGap", "directoryMarginTop",
      "disclosureMarginTop", "internalsDotMarginTop", "placeholderHeight"
    ].map(key => [key, 0])) as unknown as Capture["constants"];
    constants.dotHeight = 10;
    const capture = { fonts: { text: { lineHeight: 10 } }, constants } as unknown as Capture;
    const row = { symbol: "X", label, badgesWidth: 0 };
    const view = { rows: [row], registration: [row], notes: [] };
    const base = { borderWidth: 0, padding: 0, title: label, path: label, directory: label,
      directoryHidden: true, rows: [row], tests: null } as CardCapture;
    const footer = { items: [{ width: 100, height: 32 }, { width: 100, height: 32 }], gap: 8, top: 12, marginTop: 12 };
    const plain = cardMetrics(capture, base, 208, view);
    // Older captures retain their bottom placement and leave symbol pins where they were.
    const old = cardMetrics(capture, { ...base, footer }, 208, view);
    expect(old.height - plain.height).toBe(44);
    expect(old.pins.get("inbound:X")).toBe(plain.pins.get("inbound:X"));
    const top = { ...base, footer: { ...footer, position: "after-path" as const } };
    const wide = cardMetrics(capture, top, 208, view);
    expect(wide.height).toBe(old.height);
    expect(wide.pins.get("inbound:X")! - plain.pins.get("inbound:X")!).toBe(44);
    const narrow = cardMetrics(capture, top, 207, view);
    expect(narrow.height - wide.height).toBe(40);
    expect(narrow.pins.get("inbound:X")! - wide.pins.get("inbound:X")!).toBe(40);
    // Coarse pointers have 44px buttons; an over-wide unbreakable button stays one line.
    const touch = { ...top, footer: { ...top.footer, items: footer.items.map(item => ({ ...item, height: 44 })) } };
    expect(cardMetrics(capture, touch, 50, view).height - plain.height).toBe(12 + 44 + 8 + 44);
    const overflow = { children: [], lineHeight: 10, inset: { horizontal: 0, vertical: 20 }, margin: { top: 0, bottom: 0 }, maxHeight: null };
    const bounded = { ...top, overflow, readingFrameHeight: wide.height };
    expect(cardMetrics(capture, bounded, 208, view).height).toBe(wide.height);
    const clipped = cardMetrics(capture, bounded, 207, view);
    expect(clipped.height).toBe(narrow.height + 20);
    expect(clipped.pins.get("inbound:X")).toBe(narrow.pins.get("inbound:X")! + 20);
  });

  it("gives a slot card's public rows and Purpose their fixed allotments, the dot at the first track's middle, whatever the text (2026-11-06)", () => {
    const label: PreparedText = { text: "X", font: "text", prepared: {
      widths: [10], lineEndFitAdvances: [10], lineEndPaintAdvances: [10], kinds: ["text"],
      simpleLineWalkFastPath: true, segLevels: null, breakableFitAdvances: [null], breakablePreferredBreaks: [null],
      letterSpacing: 0, spacingGraphemeCounts: [1], discretionaryHyphenWidth: 0, tabStopAdvance: 0,
      chunks: [{ startSegmentIndex: 0, endSegmentIndex: 1, consumedEndSegmentIndex: 1 }], segments: ["X"]
    } as PreparedText["prepared"] };
    const constants = Object.fromEntries([
      "titleMarginBottom", "titlePaddingRight", "symbolsMarginTop", "gridRowGap", "gridColumnGap", "gridSideColumn",
      "badgeHeight", "badgeGap", "testsMarginTop", "testsMarginBottom", "testsGap", "directoryMarginTop",
      "disclosureMarginTop", "internalsDotMarginTop", "placeholderHeight"
    ].map(key => [key, 0])) as unknown as Capture["constants"];
    constants.dotHeight = 10;
    const capture = { fonts: { text: { lineHeight: 10 } }, constants } as unknown as Capture;
    const reading = { children: [], lineHeight: 10, inset: { horizontal: 0, vertical: 0 }, margin: { top: 0, bottom: 0 }, maxHeight: null };
    const rows = [{ symbol: "X", label, badgesWidth: 0, reading }, { symbol: "__internals__", label, badgesWidth: 0 }];
    const view = { rows, registration: rows, notes: [] };
    const card = { borderWidth: 0, padding: 0, title: label, path: label, directory: label, directoryHidden: true, rows, tests: null,
      purpose: reading, slot: { rowHeight: 66, purposeHeight: 55 } } as unknown as CardCapture;
    const metrics = cardMetrics(capture, card, 208, view);
    // Title and path, 10 each; the Purpose's 55; the public row's 66, its text ignored; the Internals row's own 10.
    expect(metrics.height).toBe(10 + 10 + 55 + 66 + 10);
    // The public row's dot stands at the middle of its first track, the 10 px line, not of the 66 px allotment.
    expect(metrics.pins.get("inbound:X")).toBe(10 + 10 + 55 + 5);
    expect(metrics.pins.get("inbound:__internals__")).toBe(10 + 10 + 55 + 66 + 5);
    // "No public symbols" (.node-meta) adds its text height plus metaMarginBottom before Internals.
    const withMeta = cardMetrics(
      { ...capture, constants: { ...constants, metaMarginBottom: 8 } } as unknown as Capture,
      { ...card, meta: label } as unknown as CardCapture,
      208,
      view
    );
    expect(withMeta.height - metrics.height).toBe(18);
    expect(withMeta.pins.get("inbound:__internals__")! - metrics.pins.get("inbound:__internals__")!).toBe(18);
    // File-level doorway badge (.card-doorway-badge) shifts height and all symbol pins down by its full vertical height.
    const withDoorway = cardMetrics(capture, { ...card, doorwayBadgeHeight: 23 } as unknown as CardCapture, 208, view);
    expect(withDoorway.height - metrics.height).toBe(23);
    expect(withDoorway.pins.get("inbound:X")! - metrics.pins.get("inbound:X")!).toBe(23);
    expect(withDoorway.pins.get("inbound:__internals__")! - metrics.pins.get("inbound:__internals__")!).toBe(23);
  });

  it("sizes natural-slot card Purpose and public rows from clamped prose above the 28 px floor and doorway tracks (2026-12-11)", () => {
    const label: PreparedText = { text: "X", font: "text", prepared: {
      widths: [10], lineEndFitAdvances: [10], lineEndPaintAdvances: [10], kinds: ["text"],
      simpleLineWalkFastPath: true, segLevels: null, breakableFitAdvances: [null], breakablePreferredBreaks: [null],
      letterSpacing: 0, spacingGraphemeCounts: [1], discretionaryHyphenWidth: 0, tabStopAdvance: 0,
      chunks: [{ startSegmentIndex: 0, endSegmentIndex: 1, consumedEndSegmentIndex: 1 }], segments: ["X"]
    } as PreparedText["prepared"] };
    const constants = Object.fromEntries([
      "titleMarginBottom", "titlePaddingRight", "symbolsMarginTop", "gridRowGap", "gridColumnGap", "gridSideColumn",
      "badgeHeight", "badgeGap", "testsMarginTop", "testsMarginBottom", "testsGap", "directoryMarginTop",
      "disclosureMarginTop", "internalsDotMarginTop", "placeholderHeight"
    ].map(key => [key, 0])) as unknown as Capture["constants"];
    constants.dotHeight = 14;
    const capture = { fonts: { text: { lineHeight: 17 } }, constants } as unknown as Capture;
    const proseBox = (lines: number) => ({
      children: [{
        children: [{
          children: [],
          lineHeight: 17,
          inset: { horizontal: 0, vertical: lines * 17 },
          margin: { top: 0, bottom: 0 },
          maxHeight: null
        }],
        lineHeight: 17,
        inset: { horizontal: 0, vertical: 0 },
        margin: { top: 0, bottom: 0 },
        maxHeight: 34
      }],
      lineHeight: 17,
      inset: { horizontal: 0, vertical: 5 },
      margin: { top: 0, bottom: 0 },
      maxHeight: null
    });
    const purposeBox = {
      children: [{
        children: [{
          children: [],
          lineHeight: 17,
          inset: { horizontal: 0, vertical: 17 },
          margin: { top: 0, bottom: 0 },
          maxHeight: null
        }],
        lineHeight: 17,
        inset: { horizontal: 0, vertical: 0 },
        margin: { top: 0, bottom: 0 },
        maxHeight: 34
      }],
      lineHeight: 17,
      inset: { horizontal: 0, vertical: 15 },
      margin: { top: 0, bottom: 0 },
      maxHeight: null
    };
    const rows = [
      { symbol: "oneLine", label, badgesWidth: 0, reading: proseBox(1) },
      { symbol: "clamped", label, badgesWidth: 0, reading: proseBox(3) },
      { symbol: "shortPlain", label, badgesWidth: 0, short: true },
      { symbol: "shortDoorway", label, badgesWidth: 0, short: true, doorway: true },
      { symbol: "describedDoorway", label, badgesWidth: 0, doorway: true, doorwayBadgeHeight: 24, reading: proseBox(1) }
    ];
    const view = { rows, registration: rows, notes: [] };
    const card = {
      borderWidth: 0, padding: 0, title: label, path: label, directory: label, directoryHidden: true,
      rows, tests: null, purpose: purposeBox,
      slot: { natural: true, minRowHeight: 28, rowGap: 3, rowHeight: 59, purposeHeight: 49 }
    } as unknown as CardCapture;
    const metrics = cardMetrics(capture, card, 240, view);
    // Title 17 + path 17 + 1-line Purpose (15+17=32)
    // + oneLine (17 + 3 + 22 = 42)
    // + clamped (17 + 3 + 39 = 59)  [3 lines clamped to 34 + 5 = 39]
    // + shortPlain (max(28, 17 + 3) = 28)
    // + shortDoorway (17 + 3 + 1 + 24 + 3 = 48)
    // + describedDoorway (17 + 3 + 24 + 3 + 22 = 69)
    expect(metrics.height).toBe(17 + 17 + 32 + 42 + 59 + 28 + 48 + 69);
    const touch = rows.map(row => row.short && row.doorway ? { ...row, doorwayBadgeHeight: 45 } : row);
    expect(cardMetrics(capture, card, 240, { rows: touch, registration: touch, notes: [] }).height).toBe(metrics.height + 20);
    expect(metrics.pins.get("inbound:oneLine")).toBe(17 + 17 + 32 + 8.5);
    expect(metrics.pins.get("inbound:shortDoorway")).toBe(17 + 17 + 32 + 42 + 59 + 28 + 8.5);
  });

  it("sizes a title as the header lays it out: the room for the controls after the name, on its last line or a line of its own (2026-11-08)", () => {
    // The room by local.css's rule: three controls of 20 px with 2 px gaps, held 1.2 on a slot card, and 4 px of air.
    expect(titleRoomBox({ count: 3, size: 20, hold: 1.2 })).toEqual({ width: (3 * 22 - 2) * 1.2 + 4, height: 24 });
    expect(titleRoomBox({ count: 8, size: 20, hold: 1 }).width).toBe(5 * 22 - 2 + 4);
    const room = { count: 3, size: 20, hold: 1.2 };
    // The gate's cases: "PaymentsController.cs" on one line beside the room, 24 px where the text alone was 15; a reading
    // card's "document.ts" on one line with no room after it, its 28.59 and the room's own line of 32.
    expect(titleHeight([120], 15, 222, room)).toBe(24);
    // The same name with no room beside it (150 + 80.8 > 222): the room takes a line of its own.
    expect(titleHeight([150], 15, 222, room)).toBe(15 + 24);
    expect(titleHeight([270], 28.59, 280, { count: 4, size: 32, hold: 1 })).toBeCloseTo(28.59 + 32);
    // Two lines, the room beside the second: the first line's height and the room's.
    expect(titleHeight([200, 40], 15, 222, room)).toBe(15 + 24);
    // A room shorter than a line leaves the line as it is; a page from before the round has no room.
    expect(titleHeight([100], 28.59, 400, { count: 3, size: 20, hold: 1 })).toBeCloseTo(28.59);
    expect(titleHeight([200, 40], 15, 222, null)).toBe(30);
  });

  it("wraps a row of chips as a flex row does: a line as tall as its tallest chip, the lines a gap apart", () => {
    const chips = [{ width: 40, height: 14 }, { width: 100, height: 18 }, { width: 100, height: 18 }, { width: 30, height: 18 }];
    // All on one line at 300 wide: 40 + 6 + 100 + 6 + 100 + 6 + 30 = 288.
    expect(chipsHeight(chips, 300, 6)).toBe(18);
    // At 200 wide the third chip starts a new line, and the fourth fits beside it.
    expect(chipsHeight(chips, 200, 6)).toBe(18 + 6 + 18);
    // A chip wider than the row still takes a line of its own.
    expect(chipsHeight(chips, 50, 6)).toBe(14 + 6 + 18 + 6 + 18 + 6 + 18);
  });

  it("sets a text the page never showed from its glyphs' widths, one line until its words overflow", () => {
    const capture = { fonts: { note: { font: "11px sans-serif", letterSpacing: 0, lineHeight: 13, glyphs: { " ": 3, "+": 6, "1": 6, "2": 6, s: 5, y: 5, m: 8, b: 6, o: 6, l: 3 } } } } as unknown as Capture;
    const height = synthesizedHeight(capture, "note", "+12 symbols");
    // "+12" is 18 wide, "symbols" 38; with the space, 59.
    expect(height(100)).toBe(13);
    expect(height(50)).toBe(26);
  });

  it("regenerates a cycle disclosure once rather than also retaining the captured copy", () => {
    const link = { sourceId: "a", targetId: "b", direction: "outbound" as const, kind: "dependency" as const };
    const capture = { fonts: { note: { lineHeight: 14, glyphs: { a: 6, " ": 3 } } }, cards: {
      a: { id: "a", rows: [], notes: [{ text: "1\u00a0connection returns in a cycle", font: "note" }], directory: { font: "note" } }
    } } as unknown as Capture;
    const branches = { subgraph: { nodes: [{ id: "a", publicSymbols: [] }], links: [link] }, rows: new Map(),
      relevantSymbols: new Map(), back: new Set([edgeKey(link)]) } as unknown as BranchGraph;
    const view = cardViews(capture, branches, { pins: EMPTY_PIN_SET, selected: "a", collapseOnPin: true, symbolOrder: "layout" }).get("a")!;
    expect(view.notes).toHaveLength(1);
    expect(view.notes[0](500)).toBe(14);
  });

  it("resolves a wire's pin as the page's registry does: the row by name or normalized name, else the direction's default, else the middle", () => {
    const metrics: CardMetrics = { height: 100, pins: new Map([["inbound:Foo", 20], ["outbound:Foo", 20], ["normalized:inbound:Foo", 20], ["normalized:outbound:Foo", 20], ["inbound:__internals__", 80], ["inbound:*", 80], ["outbound:*", 50]]), rowKeys: new Set(["inbound:Foo", "outbound:Foo", "normalized:inbound:Foo", "normalized:outbound:Foo", "inbound:__internals__", "inbound:*"]), hiddenKeys: new Set(["inbound:Bar", "outbound:Bar", "normalized:inbound:Bar", "normalized:outbound:Bar"]) };
    expect(resolvePin(metrics, "inbound", "Foo")).toEqual({ offset: 20, key: "inbound:Foo" });
    // Surrounding whitespace may be trimmed; declaration distinctions are preserved by the projected heading.
    expect(resolvePin(metrics, "outbound", " Foo ")).toEqual({ offset: 20, key: "normalized:outbound:Foo" });
    expect(resolvePin(metrics, "inbound", undefined)).toEqual({ offset: 80, key: "inbound:*" });
    expect(resolvePin(metrics, "outbound", "Missing")).toEqual({ offset: 50, key: "outbound:*" });
    // A collapsed row's pin is known but unreachable: the page places no wire to it.
    expect(resolvePin(metrics, "inbound", "Bar")).toEqual({ offset: null, key: "inbound:Bar" });
    expect(resolvePin({ height: 100, pins: new Map(), rowKeys: new Set(), hiddenKeys: new Set() }, "inbound", "x")).toEqual({ offset: 50, key: null });
  });

  it("keeps original registration identity when rows move, without merging case-distinct names", () => {
    const row = (symbol: string): { symbol: string } => ({ symbol });
    const lower = row("item"), upper = row("Item"), duplicate = row("Item"), internals = row("__internals__");
    // The last original Item remains the endpoint, although it is now above the first Item in the proposed layout.
    const metrics = registerPins([lower, upper, duplicate, internals], new Map([[lower, 90], [upper, 70], [duplicate, 20], [internals, 130]]), 180);
    expect(resolvePin(metrics, "outbound", "Item").offset).toBe(20);
    expect(resolvePin(metrics, "outbound", "item").offset).toBe(90);
    expect(resolvePin(metrics, "outbound", " Item ").offset).toBe(20);
    expect(resolvePin(metrics, "inbound", undefined).offset).toBe(130);
    expect(resolvePin(metrics, "outbound", undefined).offset).toBe(90);
    // A winning registration whose row is hidden prevents a wire; an earlier shown duplicate cannot replace it.
    const hidden = registerPins([lower, upper, duplicate, internals], new Map([[lower, 90], [upper, 70], [internals, 130]]), 180);
    expect(resolvePin(hidden, "outbound", "Item").offset).toBeNull();
    expect(resolvePin(hidden, "outbound", " Item ").offset).toBeNull();
    expect(resolvePin(hidden, "outbound", "item").offset).toBe(90);
    const asset = registerPins([], new Map(), 100);
    expect(resolvePin(asset, "inbound", undefined).offset).toBe(50);
    expect(resolvePin(asset, "outbound", "unknown").offset).toBe(50);
  });

  it("reconstructs registration from the graph's original symbols rather than the capture's displayed row order", () => {
    const row = (symbol: string) => ({ symbol });
    const lower = row("item"), upper = row("Item"), duplicate = row("Item"), internals = row("__internals__");
    const capture = { cards: { a: { id: "a", rows: [upper, duplicate, lower, internals], notes: [], directory: { font: "row" } } } } as unknown as Capture;
    const branches = { subgraph: { nodes: [{ id: "a", publicSymbols: ["item", "Item", "Item"] }], links: [] }, rows: new Map([["a", ["item", "Item", "Item", "__internals__"]]]), relevantSymbols: new Map(), back: new Set() } as unknown as BranchGraph;
    const view = cardViews(capture, branches, { pins: EMPTY_PIN_SET, selected: "a", collapseOnPin: true, symbolOrder: "layout" }).get("a")!;
    expect(view.rows).toEqual([lower, upper, duplicate, internals]);
    expect(view.registration).toEqual([lower, upper, duplicate, internals]);
  });

  it("constructs both display and endpoint queues in the requested symbol order before the layout reorders names", () => {
    const row = (symbol: string, badgesWidth = 0) => ({ symbol, badgesWidth });
    const upper = row("Item"), duplicate = row("Item", 20), lower = row("item"), z = row("z"), internals = row("__internals__");
    const capture = { cards: { a: { id: "a", rows: [upper, duplicate, lower, z, internals], notes: [], directory: { font: "row" } } } } as unknown as Capture;
    const branches = { subgraph: { nodes: [{ id: "a", publicSymbols: ["Item", "Item", "item", "z"] }], links: [] }, rows: new Map([["a", ["item", "Item", "Item", "z", "__internals__"]]]), relevantSymbols: new Map(), back: new Set() } as unknown as BranchGraph;
    const options = { pins: EMPTY_PIN_SET, selected: "a", collapseOnPin: true };
    const alphabetical = cardViews(capture, branches, { ...options, symbolOrder: "alphabetical" }).get("a")!;
    expect(alphabetical.rows).toEqual([lower, upper, duplicate, z, internals]);
    expect(alphabetical.registration).toEqual([lower, upper, duplicate, z, internals]);
    // The layout can move z ahead, but cannot reverse distinct rows with the same normalized name.
    branches.rows.set("a", ["z", "Item", "Item", "item", "__internals__"]);
    const layout = cardViews(capture, branches, { ...options, symbolOrder: "layout" }).get("a")!;
    expect(layout.rows).toEqual([z, upper, duplicate, lower, internals]);
    expect(layout.registration).toEqual([upper, duplicate, lower, z, internals]);
    const centres = new Map(layout.rows.map((entry, index) => [entry, 20 * (index + 1)]));
    const metrics = registerPins(layout.registration, centres, 140);
    expect(resolvePin(metrics, "outbound", "Item").offset).toBe(60);
    expect(resolvePin(metrics, "outbound", "item").offset).toBe(80);
    expect(resolvePin(metrics, "outbound", " Item ").offset).toBe(60);
  });

  it("grows card height cleanly when TESTS chips wrap onto a second line", () => {
    const label: PreparedText = { text: "X", font: "text", prepared: {
      widths: [10], lineEndFitAdvances: [10], lineEndPaintAdvances: [10], kinds: ["text"],
      simpleLineWalkFastPath: true, segLevels: null, breakableFitAdvances: [null], breakablePreferredBreaks: [null],
      letterSpacing: 0, spacingGraphemeCounts: [1], discretionaryHyphenWidth: 0, tabStopAdvance: 0,
      chunks: [{ startSegmentIndex: 0, endSegmentIndex: 1, consumedEndSegmentIndex: 1 }], segments: ["X"]
    } as PreparedText["prepared"] };
    const constants = Object.fromEntries([
      "titleMarginBottom", "titlePaddingRight", "symbolsMarginTop", "gridRowGap", "gridColumnGap", "gridSideColumn",
      "badgeHeight", "badgeGap", "testsMarginTop", "testsMarginBottom", "testsGap", "directoryMarginTop",
      "disclosureMarginTop", "internalsDotMarginTop", "placeholderHeight"
    ].map(key => [key, 0])) as unknown as Capture["constants"];
    constants.dotHeight = 14;
    constants.testsMarginTop = 8;
    constants.testsGap = 6;
    const capture = { fonts: { text: { lineHeight: 15, glyphs: { X: 8 } } }, constants } as unknown as Capture;
    const internals = { symbol: "__internals__", label, badgesWidth: 0 };
    const view = { rows: [internals], registration: [internals], notes: [], footNotes: [] };
    const card = {
      id: "a", borderWidth: 0, padding: 0, title: label, path: label, directory: label, directoryHidden: true,
      rows: [internals], footGap: 0,
      tests: { label: { width: 40, height: 14 }, chips: [{ width: 90, height: 14 }, { width: 90, height: 14 }] },
      slot: { rowHeight: 66, purposeHeight: 0 }
    } as unknown as CardCapture;
    const wide = cardMetrics(capture, card, 300, view);
    const narrow = cardMetrics(capture, card, 160, view);
    // Wide: title 15 + path 15 + internals 15 + tests (8 + 14) = 67.
    expect(wide.height).toBe(67);
    // Narrow: TESTS wraps (+6 + 14 = +20) => 87.
    expect(narrow.height).toBe(87);
  });

  it("tells a point inside a stepped membrane from one outside, by the even-odd rule", () => {
    const polygon = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }, { x: 200, y: 50 }, { x: 200, y: 100 }, { x: 0, y: 100 }];
    expect(insidePolygon(polygon, 50, 25)).toBe(true);
    expect(insidePolygon(polygon, 150, 25)).toBe(false);
    expect(insidePolygon(polygon, 150, 75)).toBe(true);
    expect(insidePolygon(polygon, 250, 75)).toBe(false);
  });

  it("counts hidden public symbols and hidden Internals from canonical node data even when omitted from captured DOM rows", () => {
    const shown = { symbol: "used" };
    const capture = {
      fonts: { row: { font: "12px sans-serif", letterSpacing: 0, lineHeight: 16, glyphs: { a: 7, " ": 4, "\u00a0": 4, "+": 7 } } },
      cards: {
        // Card "b" is an unpinned code card whose hidden public symbols ("elsewhere", "dead") and "__internals__" were omitted from DOM.
        b: { id: "b", rows: [shown], notes: [], directory: { font: "row" } }
      }
    } as unknown as Capture;
    const branches = {
      subgraph: {
        nodes: [{ id: "b", codePath: "b.ts", archetype: "implementation", publicSymbols: ["used", "elsewhere", "dead"] }],
        // A returning file-level link to "b" whose Internals row is hidden must NOT count as drawn.
        links: [{ sourceId: "b", targetId: "a", direction: "outbound", kind: "dependency", targetSymbol: "used" }]
      },
      rows: new Map([["b", ["used"]]]),
      relevantSymbols: new Map([["b", new Set(["used"])]]),
      back: new Set(["b\0a\0\0used"])
    } as unknown as BranchGraph;
    const alone = { get: (id: string) => id === "b" ? new Set(["dead"]) : undefined, has: (id: string) => id === "b" };
    const view = cardViews(capture, branches, {
      pins: EMPTY_PIN_SET,
      selected: "a",
      collapseOnPin: true,
      symbolOrder: "layout",
      unconnected: { choice: "folded", alone }
    }).get("b")!;
    // Visible rows stay strictly the captured shown row, while disclosure pill group accounts for 1 connected + 1 unconnected hidden symbol.
    expect(view.rows).toEqual([shown]);
    expect(view.footNotes).toHaveLength(1);
    expect(view.footNotes![0].kind).toBe("pill-group");
    // Registration includes omitted hidden symbols and omitted __internals__ so registerPins marks them hidden rather than falling back to hub.
    expect(view.registration.map(entry => entry.symbol)).toEqual(["used", "elsewhere", "dead", "__internals__"]);
    const metrics = registerPins(view.registration, new Map([[shown, 50]]), 120);
    expect(resolvePin(metrics, "outbound", "used").offset).toBe(50);
    expect(resolvePin(metrics, "outbound", "elsewhere").offset).toBeNull();
    expect(resolvePin(metrics, "inbound", undefined).offset).toBeNull();
  });
});
