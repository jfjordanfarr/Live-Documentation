/**
 * Pure unit tests for inline card-reading prose helpers (`firstParagraphOf`).
 */
import { describe, expect, it } from "vitest";

import { firstParagraphOf } from "./card-reading";

describe("firstParagraphOf", () => {
  it("returns the sole paragraph cleanly with hasRest = false", () => {
    expect(firstParagraphOf("  Reads the stored scan.\n")).toEqual({
      first: "Reads the stored scan.",
      hasRest: false
    });
  });

  it("splits multi-paragraph prose at the first blank line and signals hasRest = true", () => {
    expect(firstParagraphOf("First paragraph line 1\nline 2.\n\nSecond paragraph details.")).toEqual({
      first: "First paragraph line 1\nline 2.",
      hasRest: true
    });
  });

  it("handles CRLF blank lines and empty input cleanly", () => {
    expect(firstParagraphOf("Summary.\r\n\r\nMore details.")).toEqual({
      first: "Summary.",
      hasRest: true
    });
    expect(firstParagraphOf("   ")).toEqual({ first: "", hasRest: false });
  });
});
