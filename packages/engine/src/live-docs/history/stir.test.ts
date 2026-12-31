import { describe, expect, it } from "vitest";

import { edgeKey, emptyChange, type FileShape, type Shape } from "./shape";
import { landmarksOf, sizeOf, sizeReferenceOf, Stirring, stirOf, tallOf } from "./stir";

const file = (symbols: number, fileBytes: number, archetype = "implementation"): FileShape => ({ archetype, symbols, entry: false, fileBytes });
const shape = (files: Record<string, FileShape>, edges: [string, string][] = []): Shape => ({ files: new Map(Object.entries(files)), edges: new Map(edges.map(([from, to]) => [edgeKey(from, to), 1])), docLinks: new Set() });
const middling = { medianSymbols: 4, medianBytes: 2000 };

describe("how large a file is", () => {
  it("counts what it offers and what it holds against the middle of all files, each by its logarithm", () => {
    expect(sizeOf(file(0, 0), middling)).toBe(0);
    expect(sizeOf(file(4, 2000), middling)).toBeCloseTo(Math.cbrt(2));
    expect(sizeOf(file(0, 2_000_000), middling)).toBeLessThan(10);
  });

  it("finds the middle among the files that have any", () => {
    expect(sizeReferenceOf([file(0, 0), file(2, 100), file(6, 300), file(0, 500)])).toEqual({ medianSymbols: 4, medianBytes: 300 });
    expect(sizeReferenceOf([])).toEqual({ medianSymbols: 1, medianBytes: undefined });
  });
});

describe("how much a step moved", () => {
  it("counts a file that came or went whole, one that grew by how much, one that only moved by a half, and each line at both its ends", () => {
    const walk = new Stirring(shape({ "a.ts": file(4, 2000), "b.ts": file(4, 2000), "old/c.ts": file(4, 2000), "logo.png": file(0, 90_000, "asset") }, [["a.ts", "b.ts"]]), middling), whole = sizeOf(file(4, 2000), middling);
    expect(Object.fromEntries(walk.begin(shape({}, [["a.ts", "b.ts"]]).edges))).toEqual({ "a.ts": whole + 0.125, "b.ts": whole + 0.125, "old/c.ts": whole, "logo.png": 0 });
    const much = walk.by({ ...emptyChange(), dead: ["b.ts"], born: [["d.ts", file(8, 4000)]], renamed: [["old/c.ts", "new/c.ts"]], bytesChanged: [["a.ts", 8000]], edgesRemoved: [["a.ts", "b.ts"]], modified: ["a.ts", "logo.png"] });
    expect(much.get("b.ts")).toBeCloseTo(whole + 0.125);
    expect(much.get("d.ts")).toBeCloseTo(sizeOf(file(8, 4000), middling));
    expect(much.get("new/c.ts")).toBe(0.5);
    expect(much.get("a.ts")).toBeCloseTo(sizeOf(file(4, 8000), middling) - whole + 0.125);
    expect(much.get("logo.png")).toBe(0.05);
    expect(walk.there).toBe(4);
  });

  it("counts nothing for what others wrote and was carried along", () => {
    const walk = new Stirring(shape({ "main.go": file(4, 2000), "vendor/lib/a.go": file(4, 2000) }), middling);
    expect(walk.begin(shape({}).edges).get("vendor/lib/a.go")).toBe(0);
    expect(Object.fromEntries(walk.by({ ...emptyChange(), born: [["vendor/lib/b.go", file(40, 90_000)], ["web/third_party/c.js", file(4, 2000)]], edgesAdded: [["main.go", "vendor/lib/b.go", 1]] }))).toEqual({ "main.go": 0.125 });
  });

  it("counts the same change for more where there is little", () => { expect(stirOf([1, 2], 10)).toBeGreaterThan(stirOf([1, 2], 10_000)); });
});

describe("landmarks", () => {
  it("are the first step and then the largest, no two side by side, and never a step in which nothing moved", () => {
    expect(landmarksOf([1, 9, 8, 0.2, 7, 0, 0])).toEqual([0, 1, 4]);
    expect(landmarksOf([1, 9, 0.1, 8, 0.2, 7], 3)).toEqual([0, 1, 3]);
    expect(landmarksOf([])).toEqual([]);
    expect(landmarksOf([5])).toEqual([0]);
  });

  it("have marks that stand by the logarithm of how much moved", () => {
    expect(tallOf(0, 10)).toBe(0);
    expect(tallOf(10, 10)).toBe(1);
    expect(tallOf(1, 10)).toBeCloseTo(0.5, 1);
    expect(tallOf(3, 0)).toBe(0);
  });
});
