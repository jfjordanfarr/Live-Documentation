import { describe, expect, it } from "vitest";

import {
  bezierControlPoint,
  buildDirectorySkeleton,
  BUNDLE_STRENGTH,
  bundleMidpointFor,
  computeDirectoryCentroids,
  CURVE_SEGMENTS,
  directoryAncestors,
  directorySkeletonPath,
  evalSpatialCurve,
  intermediateDirectories,
  MAX_BUNDLE_OFFSET_RATIO,
  nodeDirectoryOf,
  updateDirectoryCentroids,
  wireTaperMultiplier,
  writeBundleControlPoint,
  type BundleableNode,
  type Point3
} from "./forceGraphBundles";

const dist = (a: Point3, b: Point3): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

describe("directory hierarchy resolution and skeleton paths", () => {
  it("resolves directories for files, root files, directory hubs and directory shells", () => {
    expect(nodeDirectoryOf({ id: "packages/explorer/src/view.ts", codeRelativePath: "packages/explorer/src/view.ts" })).toBe("packages/explorer/src");
    expect(nodeDirectoryOf({ id: "package.json", codeRelativePath: "package.json" })).toBe("");
    expect(nodeDirectoryOf({ id: "directory:packages/explorer", directoryPath: "packages/explorer", codeRelativePath: "packages/explorer" })).toBe("packages/explorer");
    expect(nodeDirectoryOf({ id: "directory:", directoryPath: "", codeRelativePath: "" })).toBe("");
    expect(nodeDirectoryOf({ id: "shell:packages/engine", codeRelativePath: "packages/engine", shellFiles: 14 })).toBe("packages/engine");
    expect(nodeDirectoryOf({ id: "a/b/c.ts" })).toBe("a/b");
  });

  it("lists ancestors up to scan root and computes shortest skeleton paths through LCA", () => {
    expect(directoryAncestors("packages/explorer/src")).toEqual(["packages/explorer/src", "packages/explorer", "packages", ""]);
    expect(directoryAncestors("")).toEqual([""]);
    expect(directorySkeletonPath("a/b", "a/b")).toEqual(["a/b"]);
    expect(directorySkeletonPath("a/x", "a/y")).toEqual(["a/x", "a", "a/y"]);
    expect(directorySkeletonPath("packages/explorer/src/views", "packages/engine/src/docs")).toEqual([
      "packages/explorer/src/views",
      "packages/explorer/src",
      "packages/explorer",
      "packages",
      "packages/engine",
      "packages/engine/src",
      "packages/engine/src/docs"
    ]);
    expect(directorySkeletonPath("src", "src/views")).toEqual(["src", "src/views"]);
    expect(directorySkeletonPath("a", "b")).toEqual(["a", "", "b"]);
  });

  it("picks strictly intermediate directories for multi-hop paths and both endpoints for direct parent-child", () => {
    expect(intermediateDirectories("src/views", "src/views")).toEqual([]);
    expect(intermediateDirectories("src/views", "src/panels")).toEqual(["src"]);
    expect(intermediateDirectories("a/b/c", "a/d/e")).toEqual(["a/b", "a", "a/d"]);
    expect(intermediateDirectories("src", "src/views")).toEqual(["src", "src/views"]);
    expect(intermediateDirectories("", "src")).toEqual(["", "src"]);
  });
});

describe("live directory centroids and hierarchical bundle control points", () => {
  const sampleNodes: Array<BundleableNode & { x: number; y: number; z: number }> = [
    { id: "a/left/one.ts", codeRelativePath: "a/left/one.ts", x: -100, y: -40, z: 0 },
    { id: "a/left/two.ts", codeRelativePath: "a/left/two.ts", x: -100, y: 40, z: 0 },
    { id: "a/right/one.ts", codeRelativePath: "a/right/one.ts", x: 100, y: -40, z: 0 },
    { id: "a/right/two.ts", codeRelativePath: "a/right/two.ts", x: 100, y: 40, z: 0 },
    { id: "a/top/hub.ts", codeRelativePath: "a/top/hub.ts", x: 0, y: 200, z: 0 }
  ];

  it("aggregates every node into its own directory and all ancestor directories", () => {
    const centroids = computeDirectoryCentroids(sampleNodes);
    expect(centroids.get("a/left")).toEqual({ x: -100, y: 0, z: 0 });
    expect(centroids.get("a/right")).toEqual({ x: 100, y: 0, z: 0 });
    expect(centroids.get("a/top")).toEqual({ x: 0, y: 200, z: 0 });
    // LCA `a` averages all 5 files under `a`: x = 0, y = 200 / 5 = 40.
    expect(centroids.get("a")).toEqual({ x: 0, y: 40, z: 0 });
    expect(centroids.get("")).toEqual({ x: 0, y: 40, z: 0 });
  });

  it("ignores non-finite positions when computing centroids", () => {
    const centroids = computeDirectoryCentroids([
      { id: "d/a.ts", codeRelativePath: "d/a.ts", x: 10, y: 20, z: 30 },
      { id: "d/b.ts", codeRelativePath: "d/b.ts", x: Number.NaN, y: 0, z: 0 }
    ]);
    expect(centroids.get("d")).toEqual({ x: 10, y: 20, z: 30 });
  });

  it("pulls sibling cross-directory wires toward their LCA centroid and leaves same-directory wires unbundled", () => {
    const centroids = computeDirectoryCentroids(sampleNodes);
    expect(bundleMidpointFor("a/left", "a/left", centroids)).toBeNull();
    expect(bundleMidpointFor("a/left", "a/right", centroids)).toEqual({ x: 0, y: 40, z: 0 });

    const dirs = sampleNodes.map(nodeDirectoryOf);
    // Links: 0 = same dir (0->1), 1 = cross dir (0->2), 2 = cross dir (1->3)
    const linkEnds = new Uint32Array([0, 1, 0, 2, 1, 3]);
    const skeleton = buildDirectorySkeleton(dirs, linkEnds, 3);
    const positions = Float64Array.from(sampleNodes.flatMap(node => [node.x, node.y, node.z]));
    updateDirectoryCentroids(skeleton, positions, sampleNodes.length);

    const out = new Float64Array(9);
    expect(writeBundleControlPoint(skeleton, 0, -100, -40, 0, -100, 40, 0, out, 0)).toBe(false);
    expect(writeBundleControlPoint(skeleton, 1, -100, -40, 0, 100, -40, 0, out, 3)).toBe(true);
    expect(writeBundleControlPoint(skeleton, 2, -100, 40, 0, 100, 40, 0, out, 6)).toBe(true);
    expect([out[3], out[4], out[5]]).toEqual([0, 40, 0]);
    expect([out[6], out[7], out[8]]).toEqual([0, 40, 0]);

    // At t = 0.5 and β = 0.60, the spread between the two parallel cross-folder wires shrinks from 80 to 32 (1 - β = 40%).
    const w1Mid = evalSpatialCurve({ x: -100, y: -40, z: 0 }, { x: 100, y: -40, z: 0 }, { x: out[3], y: out[4], z: out[5] }, BUNDLE_STRENGTH, 0.5);
    const w2Mid = evalSpatialCurve({ x: -100, y: 40, z: 0 }, { x: 100, y: 40, z: 0 }, { x: out[6], y: out[7], z: out[8] }, BUNDLE_STRENGTH, 0.5);
    expect(Math.abs(w2Mid.y - w1Mid.y)).toBeCloseTo(80 * (1 - BUNDLE_STRENGTH), 9);
  });

  it("clamps pull-target offset for short wires whose ancestor centroid lies far away", () => {
    const nodes: Array<BundleableNode & { x: number; y: number; z: number }> = [
      { id: "p/a/near.ts", codeRelativePath: "p/a/near.ts", x: 0, y: 0, z: 0 },
      { id: "p/b/near.ts", codeRelativePath: "p/b/near.ts", x: 20, y: 0, z: 0 },
      { id: "p/c/far.ts", codeRelativePath: "p/c/far.ts", x: 10, y: 900, z: 0 }
    ];
    const skeleton = buildDirectorySkeleton(nodes.map(nodeDirectoryOf), new Uint32Array([0, 1]), 1);
    updateDirectoryCentroids(skeleton, Float64Array.from(nodes.flatMap(n => [n.x, n.y, n.z])), nodes.length);
    const out = new Float64Array(3);
    expect(writeBundleControlPoint(skeleton, 0, 0, 0, 0, 20, 0, 0, out, 0)).toBe(true);
    // Chord length is 20, midpoint is (10, 0, 0), unclamped LCA centroid is (10, 300, 0) -> clamped to 0.65 * 20 = 13.
    expect(dist({ x: out[0], y: out[1], z: out[2] }, { x: 10, y: 0, z: 0 })).toBeCloseTo(MAX_BUNDLE_OFFSET_RATIO * 20, 9);
    expect(out[1]).toBeCloseTo(MAX_BUNDLE_OFFSET_RATIO * 20, 9);
  });

  it("handles parent-child cross-directory links by pulling toward the midpoint of parent and child centroids", () => {
    const nodes: Array<BundleableNode & { x: number; y: number; z: number }> = [
      { id: "src/root.ts", codeRelativePath: "src/root.ts", x: 0, y: 0, z: 0 },
      { id: "src/sub/a.ts", codeRelativePath: "src/sub/a.ts", x: 100, y: 80, z: 0 },
      { id: "src/sub/b.ts", codeRelativePath: "src/sub/b.ts", x: 100, y: -40, z: 0 }
    ];
    const skeleton = buildDirectorySkeleton(nodes.map(nodeDirectoryOf), new Uint32Array([0, 1]), 1);
    updateDirectoryCentroids(skeleton, Float64Array.from(nodes.flatMap(n => [n.x, n.y, n.z])), nodes.length);
    const out = new Float64Array(3);
    expect(writeBundleControlPoint(skeleton, 0, 0, 0, 0, 100, 80, 0, out, 0)).toBe(true);
    // centroid("src") = (200/3, 40/3, 0), centroid("src/sub") = (100, 20, 0) -> average = (250/3, 50/3, 0).
    expect(out[0]).toBeCloseTo(250 / 3, 6);
    expect(out[1]).toBeCloseTo(50 / 3, 6);
    expect(out[2]).toBeCloseTo(0, 6);
  });
});

describe("quadratic Bézier curve and directional width taper math", () => {
  const p0: Point3 = { x: -100, y: 0, z: 20 };
  const p1: Point3 = { x: 100, y: 0, z: -20 };
  const mid: Point3 = { x: 0, y: 80, z: 0 };

  it("reduces to an exact straight segment at strength 0 and hits mix(chordMid, curveMid, β) at t = 0.5", () => {
    expect(CURVE_SEGMENTS).toBe(16);
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const straight = evalSpatialCurve(p0, p1, mid, 0, t);
      expect(straight.x).toBeCloseTo(p0.x + (p1.x - p0.x) * t, 9);
      expect(straight.y).toBeCloseTo(p0.y + (p1.y - p0.y) * t, 9);
      expect(straight.z).toBeCloseTo(p0.z + (p1.z - p0.z) * t, 9);
    }
    expect(evalSpatialCurve(p0, p1, mid, 0.6, 0)).toEqual(p0);
    expect(evalSpatialCurve(p0, p1, mid, 0.6, 1)).toEqual(p1);
    expect(evalSpatialCurve(p0, p1, mid, 0.6, 0.5)).toEqual({ x: 0, y: 48, z: 0 });
    expect(evalSpatialCurve(p0, p1, mid, 1, 0.5)).toEqual(mid);
  });

  it("is symmetric under endpoint reversal and stays inside the convex hull {P0, Q, P1}", () => {
    const q = bezierControlPoint(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, mid.x, mid.y, mid.z, 0.6);
    for (let k = 0; k <= 16; k++) {
      const t = k / 16;
      const forward = evalSpatialCurve(p0, p1, mid, 0.6, t);
      const reverse = evalSpatialCurve(p1, p0, mid, 0.6, 1 - t);
      expect(dist(forward, reverse)).toBeLessThan(1e-9);
      expect(forward.x).toBeGreaterThanOrEqual(Math.min(p0.x, q.x, p1.x) - 1e-9);
      expect(forward.x).toBeLessThanOrEqual(Math.max(p0.x, q.x, p1.x) + 1e-9);
      expect(forward.y).toBeGreaterThanOrEqual(Math.min(p0.y, q.y, p1.y) - 1e-9);
      expect(forward.y).toBeLessThanOrEqual(Math.max(p0.y, q.y, p1.y) + 1e-9);
    }
  });

  it("widens the offering end to 1.60× and narrows the using end to 0.40×", () => {
    expect(wireTaperMultiplier(0, 0)).toBeCloseTo(1, 9);
    expect(wireTaperMultiplier(0, 0.5)).toBeCloseTo(1, 9);
    expect(wireTaperMultiplier(0, 1)).toBeCloseTo(1, 9);

    expect(wireTaperMultiplier(1, 0)).toBeCloseTo(1.6, 9);
    expect(wireTaperMultiplier(1, 0.5)).toBeCloseTo(1, 9);
    expect(wireTaperMultiplier(1, 1)).toBeCloseTo(0.4, 9);

    expect(wireTaperMultiplier(-1, 0)).toBeCloseTo(0.4, 9);
    expect(wireTaperMultiplier(-1, 0.5)).toBeCloseTo(1, 9);
    expect(wireTaperMultiplier(-1, 1)).toBeCloseTo(1.6, 9);
  });
});
