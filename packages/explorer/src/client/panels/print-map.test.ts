/**
 * Verifies the non-blocking inline print decision plan and confirms `print-map.ts` never invokes
 * blocking browser modal dialogs (`window.alert` / `window.confirm`).
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";

import { planPrintAction } from "./print-map";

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
      message: "Nothing on the map to print."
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
});
