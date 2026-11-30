import { describe, expect, it } from "vitest";

import { LAYOUT_UNIT, onLayoutGrid } from "./layout-grid";

describe("the layout's grid", () => {
  it("puts a reading back on the nearest sixty-fourth of a pixel", () => {
    expect(LAYOUT_UNIT).toBe(64);
    expect(onLayoutGrid(4292.4984)).toBe(4292.5);
    expect(onLayoutGrid(12.6404)).toBe(12.640625);
    expect(onLayoutGrid(12.6408)).toBe(12.640625);
    expect(onLayoutGrid(-3.0001)).toBe(-3);
  });

  it("leaves a value already on the grid as it is, so that a snapped reading is written the same wherever the camera stood", () => {
    for (let unit = -640; unit <= 640; unit++) expect(onLayoutGrid(unit / LAYOUT_UNIT)).toBe(unit / LAYOUT_UNIT);
    // The same layout length read with single-precision noise either side of it gives one value, and so one written text.
    const truth = 809 / LAYOUT_UNIT;
    expect(new Set([truth - 0.0004, truth, truth + 0.0004].map(value => onLayoutGrid(value).toFixed(3)))).toEqual(new Set(["12.641"]));
  });
});
