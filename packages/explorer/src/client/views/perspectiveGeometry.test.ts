import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { capturedSphereScreenRadius, directoryOpacity, gatherWire, matchedRims, MAX_TRANSITION_SPHERE_RADIUS, outlineLength, parseCssContent, pathOutline, perspectiveCorrespondences, perspectivePhases, polygonOutline, resolveTravellingLabelOffsets, sampleOutline, tiltedMap, tokenLabelPresence, travellingLabelClearance } from "./perspectiveGeometry";

describe("one plane for cards and wires", () => {
  const pivot = { x: 764, y: 285 }, height = 500;

  it("starts flat, holds the title and projects both ends through the 3D lens", () => {
    const camera = new PerspectiveCamera(50, 1, .1, 5000);
    const distance = height * camera.projectionMatrix.elements[5] / 2;
    const flat = tiltedMap(0, pivot, height), raised = tiltedMap(.52, pivot, height);
    for (const point of [pivot, { x: 500, y: 150 }, { x: 1030, y: 430 }]) {
      expect(flat.project(point)).toEqual(point);
      const expected = new Vector3(point.x - pivot.x, pivot.y - point.y, 0);
      expected.applyAxisAngle(new Vector3(1, 0, 0), -52 * Math.PI / 180);
      expected.z -= 1.65 * distance;
      expected.project(camera);
      const actual = raised.project(point);
      expect(actual.x).toBeCloseTo(pivot.x + expected.x * height / 2);
      expect(actual.y).toBeCloseTo(pivot.y - expected.y * height / 2);
    }
    expect(raised.project({ x: 950, y: 8000 }).x).toBeGreaterThan(pivot.x);
  });

  it("turns toward overhead light and gets no direct light from behind", () => {
    const flat = tiltedMap(0, pivot, height), raised = tiltedMap(.52, pivot, height);
    expect(flat.incidence({ y: 1, z: 0 })).toBe(0);
    expect(raised.incidence({ y: 1, z: 0 })).toBeCloseTo(.788);
    expect(raised.incidence({ y: -1, z: 0 })).toBe(0);
  });
});

describe("native perspective correspondence", () => {
  it("matches real cell hubs and single-file directory representatives without inventing absent destinations", () => {
    const representatives = new Map([["directory:src/one", "src/one/a.ts"], ["directory:missing", "missing.ts"]]);
    expect(perspectiveCorrespondences(["directory:src/many", "directory:src/one", "directory:missing"],
      new Set(["directory:src/many", "src/one/a.ts"]), representatives))
      .toEqual(new Map([["directory:src/many", "directory:src/many"], ["directory:src/one", "src/one/a.ts"]]));
  });

  it.each([false, true])("draws and names a canonical file once when its directory alias also appears, exact card first: %s", reverse => {
    const ids = ["directory:src", "src/a.ts"];
    if (reverse) ids.reverse();
    expect(perspectiveCorrespondences(ids, new Set(["src/a.ts"]), new Map([["directory:src", "src/a.ts"]])))
      .toEqual(new Map([["src/a.ts", "src/a.ts"]]));
  });

  it("uses only one of several aliases for the same real destination and does not infer Connections counterparts", () => {
    const aliases = new Map([["directory:src", "src/deep/a.ts"], ["directory:src/deep", "src/deep/a.ts"]]);
    expect(perspectiveCorrespondences([...aliases.keys()], new Set(["src/deep/a.ts"]), aliases))
      .toEqual(new Map([["directory:src", "src/deep/a.ts"]]));
    expect(perspectiveCorrespondences(["directory:src"], new Set(["src/deep/a.ts"]))).toEqual(new Map());
  });

  it("preserves the original curve and gathers distinct symbol routes onto the same file segment", () => {
    const a = { x: 20, y: 30 }, b = { x: 300, y: 150 };
    const upper = [{ x: 50, y: 70 }, { x: 160, y: -40 }, { x: 260, y: 80 }];
    const lower = [{ x: 50, y: 170 }, { x: 90, y: 280 }, { x: 260, y: 250 }];
    expect(gatherWire(upper, a, b, 0)).toEqual(upper);
    expect(gatherWire(lower, a, b, 0)).toEqual(lower);
    expect(gatherWire(upper, a, b, 1)).toEqual([a, { x: 160, y: 90 }, b]);
    expect(gatherWire(lower, a, b, 1)).toEqual(gatherWire(upper, a, b, 1));
    expect(gatherWire(upper, a, b, .5)[1]).toEqual({ x: 160, y: 25 });
  });

  it("peels ancestors before their children and rebuilds them in the reverse order", () => {
    expect([0, 1, 2].map(depth => directoryOpacity(0, depth, 3))).toEqual([1, 1, 1]);
    expect(directoryOpacity(.08, 0, 3)).toBe(0);
    expect(directoryOpacity(.08, 1, 3)).toBeGreaterThan(0);
    expect(directoryOpacity(.08, 2, 3)).toBe(1);
    expect(directoryOpacity(.18, 0, 3)).toBe(0);
    expect(directoryOpacity(.18, 1, 3)).toBe(0);
    expect(directoryOpacity(.18, 2, 3)).toBeGreaterThan(0);
    expect([0, 1, 2].map(depth => directoryOpacity(1, depth, 3))).toEqual([0, 0, 0]);
  });

  it("removes containment before folding and keeps all phase endpoints exact", () => {
    expect(perspectivePhases(0)).toEqual({ fold: 0, move: 0, background: 0 });
    expect(perspectivePhases(.22).fold).toBe(0);
    expect(perspectivePhases(.4).move).toBe(0);
    expect(perspectivePhases(1)).toEqual({ fold: 1, move: 1, background: 1 });
  });

  it("hides the travelling file-name pill while the unfolding 2D card is legible and reveals it smoothly for travel", () => {
    expect(tokenLabelPresence(0)).toBe(0);
    expect(tokenLabelPresence(0.5)).toBe(0);
    expect(tokenLabelPresence(0.55)).toBe(0);
    expect(tokenLabelPresence(0.75)).toBeGreaterThan(0);
    expect(tokenLabelPresence(0.75)).toBeLessThan(1);
    expect(tokenLabelPresence(1)).toBe(1);
  });

  it("decodes CSSOM pseudo-element content strings including multi-line escapes and rejects none/normal", () => {
    expect(parseCssContent("none")).toBeNull();
    expect(parseCssContent("normal")).toBeNull();
    expect(parseCssContent("")).toBeNull();
    expect(parseCssContent('""')).toBe("");
    expect(parseCssContent('"PaymentService.cs"')).toBe("PaymentService.cs");
    expect(parseCssContent('"Payment\\a Service.cs"')).toBe("Payment\nService.cs");
    expect(parseCssContent('"Payment\\00000aService.cs"')).toBe("Payment\nService.cs");
    expect(parseCssContent('"a\\"b\\\\c"')).toBe('a"b\\c');
  });
});

describe("a native wire's outline, read from its data", () => {
  /** A cubic's point at t, and its length by fine integration: the reference the flattened outline is held to. */
  const cubic = (p: number[][], t: number) => {
    const u = 1 - t;
    return [0, 1].map(k => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k]);
  };
  const cubicLength = (p: number[][]) => {
    let length = 0, last = cubic(p, 0);
    for (let i = 1; i <= 100000; i++) { const next = cubic(p, i / 100000); length += Math.hypot(next[0] - last[0], next[1] - last[1]); last = next; }
    return length;
  };

  it("reads the Local Map's forms, M, L, C and Q, and refuses any other", () => {
    expect(pathOutline("M 0 0 L 30 40")).toEqual([{ x: 0, y: 0 }, { x: 30, y: 40 }]);
    expect(outlineLength(pathOutline("M 0 0 L 30 40 L 30 0")!)).toBe(90);
    // A wire as connections.ts writes a bundle's run: a curve and then a straight lane.
    const run = pathOutline("M 10 20 C 60 20 60 120 110 120 L 400 120")!;
    expect(run[0]).toEqual({ x: 10, y: 20 });
    expect(run.at(-1)).toEqual({ x: 400, y: 120 });
    expect(pathOutline("M 0 0 Q 0 50 100 50")!.at(-1)).toEqual({ x: 100, y: 50 });
    for (const other of ["M 0 0 c 10 10 20 20 30 30", "M 0 0 A 5 5 0 0 1 10 10", "L 10 10", "M 0 0 L 10", ""]) expect(pathOutline(other), other).toBeNull();
    expect(polygonOutline("0,0 10,0 10,10")).toEqual([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 0 }]);
    expect(polygonOutline("0,0 10")).toBeNull();
  });

  it("measures a curve's length to a small fraction of a pixel, as the browser's sampling does", () => {
    for (const p of [[[0, 0], [120, 0], [80, 300], [200, 300]], [[500, 40], [380, 40], [420, -260], [300, -260]], [[0, 0], [5, 0], [5, 3], [10, 3]]]) {
      const outline = pathOutline(`M ${p[0].join(" ")} C ${p.slice(1).flat().join(" ")}`)!;
      expect(Math.abs(outlineLength(outline) - cubicLength(p)), JSON.stringify(p)).toBeLessThan(0.05);
    }
  });

  it("samples at equal distances along the outline, both ends exact", () => {
    const samples = sampleOutline(pathOutline("M 0 0 L 100 0 L 100 50")!, 6);
    expect(samples).toHaveLength(7);
    expect(samples[0]).toEqual({ x: 0, y: 0 });
    expect(samples[6]).toEqual({ x: 100, y: 50 });
    expect(samples[2]).toEqual({ x: 50, y: 0 });
    expect(samples[4]).toEqual({ x: 100, y: 0 });
    expect(samples[5]).toEqual({ x: 100, y: 25 });
    // Along a curve, consecutive samples stand as far apart as the curve's length allows them, within a pixel's fraction.
    const curve = sampleOutline(pathOutline("M 0 0 C 120 0 80 300 200 300")!, 40);
    const gaps = curve.slice(1).map((point, i) => Math.hypot(point.x - curve[i].x, point.y - curve[i].y));
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(0.2);
    // A point alone is sampled as itself.
    expect(sampleOutline([{ x: 3, y: 4 }], 2)).toEqual([{ x: 3, y: 4 }, { x: 3, y: 4 }, { x: 3, y: 4 }]);
  });
});

describe("transition near-plane guards and travelling label separation (2026-12-15)", () => {
  it("culls spheres behind or intersecting the near plane and caps projected radii cleanly", () => {
    expect(capturedSphereScreenRadius(-10, 6, 30, 0.5)).toBeNull();
    expect(capturedSphereScreenRadius(0.8, 6, 160, 0.5)).toBeNull();
    expect(capturedSphereScreenRadius(6.5, 6, 120, 0.5)).toBeNull();
    expect(capturedSphereScreenRadius(40, 6, 95, 0.5)).toBe(MAX_TRANSITION_SPHERE_RADIUS);
    expect(capturedSphereScreenRadius(120, 6, 14.5, 0.5)).toBe(14.5);
    expect(capturedSphereScreenRadius(500, 4, 0.1, 0.5)).toBe(0.5);
  });

  it("turns a folder's outline into its skin, with every corner of the one and every point of the other, and nothing crossed over", () => {
    const outline = [[0, 0], [300, 0], [300, 80], [180, 80], [180, 200], [0, 200]].map(([x, y]) => ({ x, y })), skin = Array.from({ length: 24 }, (_, i) => ({ x: 40 * Math.cos(i * Math.PI / 12), y: 40 * Math.sin(i * Math.PI / 12) }));
    for (const from of [outline, [...outline].reverse(), [...outline, outline[0]]]) {
      const rim = matchedRims(from, skin);
      for (const corner of outline) expect(rim.some(([start]) => Math.hypot(start.x - corner.x, start.y - corner.y) < 1e-6), `corner ${corner.x} ${corner.y}`).toBe(true);
      for (const point of skin) expect(rim.some(([, end]) => Math.hypot(end.x - point.x, end.y - point.y) < 1e-6)).toBe(true);
      // Both are walked the same way round, from the upper left: halfway between them is a shape too, and no figure of eight.
      const half = rim.map(([start, end]) => ({ x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }));
      const area = Math.abs(half.reduce((sum, a, i) => { const b = half[(i + 1) % half.length]; return sum + a.x * b.y - b.x * a.y; }, 0)) / 2;
      expect(area).toBeGreaterThan(9_000);
    }
  });

  it("nudges overlapping sibling travelling labels symmetrically within bounds while keeping fixed anchors in place", () => {
    const offsets = resolveTravellingLabelOffsets([
      { x: 200, y: 120, width: 100, height: 18, fixed: true },
      { x: 210, y: 124, width: 90, height: 18 },
      { x: 215, y: 126, width: 85, height: 18 },
      { x: 520, y: 124, width: 90, height: 18 }
    ], 2, 28);
    expect(offsets[0]).toBe(0);
    expect(offsets[1]).toBe(16);
    expect(offsets[2]).toBe(-26);
    expect(offsets[3]).toBe(0);
  });

  it("keeps a second name at its own sphere, above a neighbour blocking the lower slot", () => {
    const focus = { x: 240, y: 180, width: 106, height: 23, fixed: true };
    const name = { x: 320, y: 180, above: 115, width: 124, height: 23 };
    const sphere = { x: 320, y: 143, width: 26, height: 26, fixed: true };
    expect(resolveTravellingLabelOffsets([name, focus, sphere], 4)).toEqual([-65, 0, 0]);
    expect(travellingLabelClearance([name, focus, sphere])).toEqual([0, 1, 1]);
    expect(travellingLabelClearance([{ ...name, y: name.above }, focus, sphere])[0]).toBeGreaterThan(.9);
    expect(travellingLabelClearance([{ ...name, y: name.above + 2 }, focus, sphere])[0]).toBeCloseTo(.5);
  });
});
