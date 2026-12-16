import { describe, expect, it } from "vitest";

import { statsLineOf, statsLineParts } from "./stats-line";

describe("statsLineOf", () => {
  it("uses the singular for each count of one", () => {
    expect(statsLineOf({ nodes: 1, links: 0, references: 0, dependenciesOutsideScan: 1 }))
      .toBe("1 file, 0 references, 1 dependency outside the scan");
    expect(statsLineOf({ nodes: 2, links: 1, references: 1 })).toBe("2 files, 1 reference");
  });

  it("prints the files, the documented references rather than the links, and the dependencies outside the scan, with separators", () => {
    expect(statsLineOf({ nodes: 885, links: 4622, references: 4651, dependenciesOutsideScan: 854 }))
      .toBe(`885 files, ${(4651).toLocaleString()} references, 854 dependencies outside the scan`);
    expect(statsLineOf({ nodes: 12000, links: 1, references: 3, dependenciesOutsideScan: 0 }))
      .toBe(`${(12000).toLocaleString()} files, 3 references, 0 dependencies outside the scan`);
  });

  it("leaves the dependencies out where they are not known, as at a moment of the history", () => {
    expect(statsLineOf({ nodes: 3, links: 3, references: 4 })).toBe("3 files, 4 references");
  });
});

describe("statsLineParts", () => {
  it("splits primary file count from detail so concatenation equals the exact full stats line", () => {
    const stats = { nodes: 2045, links: 1200, references: 12742, dependenciesOutsideScan: 4 };
    const suffix = " · 14 of 2,045 files shown";
    const parts = statsLineParts(stats, suffix, 14);
    expect(parts.primary).toBe(`${(2045).toLocaleString()} files`);
    expect(parts.primary + parts.detail).toBe(statsLineOf(stats) + suffix);
    expect(parts.narrowShown).toBe("14 shown");
  });

  it("omits narrowShown when no filtered suffix is active", () => {
    const parts = statsLineParts({ nodes: 38, links: 40, references: 55 });
    expect(parts.primary).toBe("38 files");
    expect(parts.detail).toBe(", 55 references");
    expect(parts.narrowShown).toBeUndefined();
  });
});
