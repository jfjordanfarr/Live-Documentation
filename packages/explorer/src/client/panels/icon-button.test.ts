import { describe, expect, it } from "vitest";

import { CENTRE_ICON, CLOSE_ICON, DIRECTORY_ICON, FILE_ICON, FLOW_ICON, MORE_ICON, PIN_ICON, STRUCTURE_ICON } from "./icon-button";

describe("shared icon drawings", () => {
  it("draws Structure as a 2×2 rounded-square grid and Flow as two open pins joined by a single Bézier wire (2026-12-05)", () => {
    expect(FLOW_ICON).not.toBe(STRUCTURE_ICON);
    // Structure: 2×2 rounded-square grid with no tree elbows or connectors.
    expect(STRUCTURE_ICON.match(/<rect\b/g)).toHaveLength(4);
    expect(STRUCTURE_ICON).not.toContain("<path");
    // Flow: two open-ring pins connected by a single horizontal-tangent cubic Bézier wire (no Share triangle or stepped streams).
    expect(FLOW_ICON.match(/<circle\b/g)).toHaveLength(2);
    expect(FLOW_ICON.match(/<path\b/g)).toHaveLength(1);
    expect(FLOW_ICON).not.toContain("<rect");
    expect(FLOW_ICON).not.toContain("L20.5 6");
    expect(FLOW_ICON).not.toContain("2.6 2.4-2.6 2.4");
    expect(FLOW_ICON).toContain('d="M8 6.5c5.5 0 2.5 11 8 11"');
  });

  it("defines every shared icon without hardcoded colour literals", () => {
    for (const drawing of [CLOSE_ICON, DIRECTORY_ICON, FILE_ICON, PIN_ICON, CENTRE_ICON, STRUCTURE_ICON, FLOW_ICON, MORE_ICON]) {
      expect(drawing.length).toBeGreaterThan(0);
      expect(drawing).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/iu);
    }
  });
});
