import { describe, expect, it } from "vitest";

import { CENTRE_ICON, CLOSE_ICON, DIRECTORY_ICON, FILE_ICON, FLOW_ICON, MORE_ICON, PIN_ICON, STRUCTURE_ICON } from "./icon-button";

describe("shared icon drawings", () => {
  it("keeps Structure and Flow distinct and gives Flow directional arrowheads rather than a 1-to-2 fan (2026-12-05)", () => {
    expect(FLOW_ICON).not.toBe(STRUCTURE_ICON);
    // Two staggered stage rectangles joined by forward flow streams and arrowheads (no 3-box Share triangle).
    expect(FLOW_ICON.match(/<rect\b/g)).toHaveLength(2);
    expect(STRUCTURE_ICON.match(/<rect\b/g)).toHaveLength(3);
    expect(FLOW_ICON).toContain("L20.5 6");
    expect(FLOW_ICON).toContain("2.6 2.4-2.6 2.4");
  });

  it("defines every shared icon without hardcoded colour literals", () => {
    for (const drawing of [CLOSE_ICON, DIRECTORY_ICON, FILE_ICON, PIN_ICON, CENTRE_ICON, STRUCTURE_ICON, FLOW_ICON, MORE_ICON]) {
      expect(drawing.length).toBeGreaterThan(0);
      expect(drawing).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/iu);
    }
  });
});
