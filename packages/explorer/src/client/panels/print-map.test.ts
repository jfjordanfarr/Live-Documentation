/**
 * Verifies the non-blocking inline print decision plan and confirms `print-map.ts` never invokes
 * blocking browser modal dialogs (`window.alert` / `window.confirm`).
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";

import { PALETTES, PAPER } from "../palette";
import { printInkTokens } from "../views/localView/print-sheets";
import { worldPrintAttributes } from "../views/worldMap/print-svg";
import {
  clampPrintNoticePosition,
  comparisonPrintOptions,
  DEFAULT_PRINT_PREFERENCES,
  formatPrintSummary,
  planPrintAction,
  readPrintPreferences,
  writePrintPreferences
} from "./print-map";

describe("planPrintAction", () => {
  it("prints immediately when the visible map fits on one sheet", () => {
    expect(planPrintAction({ pages: [{}] })).toEqual({ kind: "print" });
  });

  it("returns a non-blocking notice with the sheet message when nothing can print", () => {
    expect(planPrintAction({ pages: [], message: "Wait for the map to settle before printing." })).toEqual({
      kind: "notice",
      message: "Wait for the map to settle before printing."
    });
    expect(planPrintAction({ pages: [] })).toEqual({
      kind: "notice",
      message: "Nothing on the map to export."
    });
  });

  it("returns a non-blocking multi-sheet confirmation plan when the map spans multiple sheets", () => {
    expect(planPrintAction({ pages: [{}, {}, {}] })).toEqual({
      kind: "confirm",
      count: 3,
      message: "The visible map fills 3 sheets.",
      confirmLabel: "Print 3 sheets"
    });
  });

  it("never calls blocking window.alert or window.confirm in print-map.ts", () => {
    const source = fs.readFileSync(path.join(__dirname, "print-map.ts"), "utf8");
    expect(source).not.toMatch(/\b(?:window\.)?(?:alert|confirm)\s*\(/u);
  });

  it("formats Astra's exact facing vs visible-answer comparison print radio labels", () => {
    expect(comparisonPrintOptions({ rows: ["Post", "Get"], activeRow: "Get" })).toEqual([
      { mode: "facing", label: "Facing sheets \u00b7 Post + Get" },
      { mode: "visible", label: "Visible answer \u00b7 Get" }
    ]);
  });

  it("keeps #print-map-notice inside a 320px viewport using border-box sizing with zero overhang", () => {
    const placed320 = clampPrintNoticePosition(
      { right: 312, bottom: 96 },
      { width: 300, height: 150 },
      { width: 320, height: 800 }
    );
    expect(placed320.width).toBe(300);
    expect(placed320.left).toBe(10);
    expect(placed320.left + placed320.width).toBeLessThanOrEqual(310);

    const source = fs.readFileSync(path.join(__dirname, "print-map.ts"), "utf8");
    expect(source).toContain('boxSizing = "border-box"');
    expect(source).toContain('document.addEventListener("focusin"');
    expect(source).toContain('PRINT_PAGE_STYLE_ID = "map-print-page-style"');
    expect(source).toContain('"Export to PDF"');
    expect(source).toContain("Save as PDF");
    expect(source).not.toContain("pdf-writer");
  });

  it("remembers paper, orientation, and ink locally and rejects invalid stored values safely", () => {
    const bag = new Map<string, string>();
    const storage = {
      getItem: (key: string) => bag.get(key) ?? null,
      setItem: (key: string, value: string) => { bag.set(key, value); }
    };
    expect(readPrintPreferences(storage)).toEqual(DEFAULT_PRINT_PREFERENCES);
    writePrintPreferences({ paper: "arch-d", orientation: "portrait", ink: "color" }, storage);
    expect(readPrintPreferences(storage)).toEqual({ paper: "arch-d", orientation: "portrait", ink: "color" });

    bag.set("live-docs:print-options", '{"paper":"../../bad","orientation":"sideways","ink":"neon"}');
    expect(readPrintPreferences(storage)).toEqual(DEFAULT_PRINT_PREFERENCES);
    bag.set("live-docs:print-options", "{not-json");
    expect(readPrintPreferences(storage)).toEqual(DEFAULT_PRINT_PREFERENCES);
  });

  it("formats live sheet count, oriented dimensions, effective point size, and ink clearly", () => {
    expect(formatPrintSummary({
      count: 1,
      paper: "arch-d",
      orientation: "landscape",
      ink: "color",
      bodyPt: 18
    })).toBe('1 sheet \u00b7 Arch D (36×24") \u00b7 ~18 pt \u00b7 Color');

    expect(formatPrintSummary({
      count: 2,
      paper: "letter",
      orientation: "landscape",
      ink: "monochrome",
      bodyPt: 10,
      comparing: { rows: ["Post", "Get"], activeRow: "Get" },
      compareMode: "facing"
    })).toBe('2 facing sheets \u00b7 Letter (11×8.5") \u00b7 ~10 pt \u00b7 Monochrome');
  });

  it("preserves print.css zero-margin @page rule, light-only print color-scheme, and World Map export visibility", () => {
    const css = fs.readFileSync(path.join(__dirname, "../styles/print.css"), "utf8");
    expect(css).toMatch(/@page local-map\s*\{[\s\S]*size:\s*landscape;[\s\S]*margin:\s*0;[\s\S]*\}/u);
    expect(css).toContain("color-scheme: only light !important;");
    expect(css).toContain("padding: var(--print-sheet-pad, 9mm);");
    expect(css).toContain("#main:has(#view-world.active .world svg) #print-map-btn");
    expect(css).toMatch(/#map-print text\s*\{[^}]*paint-order:\s*normal;[^}]*stroke:\s*none;/u);
  });

  it("keeps names and data unchanged even when they look like printed definitions", () => {
    const print = worldPrintAttributes(["door", "world-print-door", "world-print-1-door"]);
    expect(print("id", "door")).toBe("world-print-2-door");
    expect(print("id", "world-print-door")).toBe("world-print-2-world-print-door");
    expect(print("marker-end", "url(#world-print-door)")).toBe("url(#world-print-2-world-print-door)");
    expect(print("data-id", "door")).toBe("door");
    expect(print("data-pin-id", "url(#door)")).toBe("url(#door)");
    expect(print("data-href", "#door")).toBe("#door");
    expect(print("aria-label", 'id="door" url(#door)')).toBe('id="door" url(#door)');
  });

  it("disables text stroke halos and retains the original screen geometry across duplicate print events", () => {
    const ts = fs.readFileSync(path.join(__dirname, "print-map.ts"), "utf8");
    expect(ts).toContain('cloneEl.style.setProperty("paint-order", "normal");');
    expect(ts).toContain('cloneEl.style.setProperty("stroke", "none");');
    expect(ts).toContain("source.filterLabel?.trim()");
    // Preserve already-captured screen-geometry sheets on a duplicate beforeprint without a fresh request,
    // and otherwise detach any prior print host before reading live SVG bboxes.
    expect(ts).toMatch(/window\.addEventListener\("beforeprint",\s*\(\)\s*=>\s*\{\s*dismissNotice\(false\);[\s\S]*?if \(host\.isConnected && !requested\) return;[\s\S]*?host\.remove\(\);[\s\S]*?getWorldPrintSource/u);
  });

  it("derives colour print ink strictly from active palette light-paper tokens while keeping monochrome equal-channel", () => {
    const mono = printInkTokens("monochrome", PALETTES.graphiteVivid);
    expect(mono.paper).toBe(PAPER.line.flow);
    expect(mono.offersMarkStroke).toBe(mono.usesMarkStroke);
    expect(mono.doorwayFill).toBe("none");

    for (const palette of Object.values(PALETTES)) {
      const colour = printInkTokens("color", palette);
      expect(colour.paper).toBe(PAPER.line.flow);
      expect(colour.offersMarkStroke).toBe(palette.world.light.offers);
      expect(colour.usesMarkStroke).toBe(palette.world.light.uses);
      expect(colour.offersMarkStroke).not.toBe(colour.usesMarkStroke);
      expect(colour.doorwayText).toBe(PAPER.doorway.sun.text);
      expect(colour.doorwayFill).not.toBe("none");
    }
  });
});
