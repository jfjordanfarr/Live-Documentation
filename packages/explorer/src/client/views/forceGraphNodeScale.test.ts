import { describe, expect, it } from "vitest";

import {
  DEFAULT_NODE_SCALE_CURVE,
  NON_FILE_NODE_VALUE,
  nodeRadiusMultiplier,
  nodeScaleReferenceOf,
  nodeScaleValue,
  safeFileBytes,
  type NodeScaleCurve,
  type NodeScaleReference,
  type ScaleMeasurableNode
} from "./forceGraphNodeScale";

const DEFAULT_TUNING = { symbolScale: 1 };
const ALL_CURVES: readonly NodeScaleCurve[] = ["surface", "bytes", "weighted", "envelope"];

function fileNode(
  symbols: number,
  fileBytes?: number,
  extra: Partial<ScaleMeasurableNode> = {}
): ScaleMeasurableNode {
  return {
    publicSymbols: Array.from({ length: symbols }, (_, i) => `sym${i}`),
    ...(fileBytes !== undefined ? { fileBytes } : {}),
    ...extra
  };
}

describe("forceGraphNodeScale", () => {
  describe("safeFileBytes", () => {
    it("accepts zero and positive finite byte counts, including values above 4 GiB", () => {
      expect(safeFileBytes({ fileBytes: 0 })).toBe(0);
      expect(safeFileBytes({ fileBytes: 4096 })).toBe(4096);
      expect(safeFileBytes({ fileBytes: 5_368_709_120 })).toBe(5_368_709_120);
      expect(safeFileBytes({ fileBytes: Number.MAX_SAFE_INTEGER })).toBe(Number.MAX_SAFE_INTEGER);
    });

    it("rejects missing, negative, non-finite, and non-numeric values", () => {
      expect(safeFileBytes({})).toBeUndefined();
      expect(safeFileBytes({ fileBytes: undefined })).toBeUndefined();
      expect(safeFileBytes({ fileBytes: -1 })).toBeUndefined();
      expect(safeFileBytes({ fileBytes: Number.NaN })).toBeUndefined();
      expect(safeFileBytes({ fileBytes: Number.POSITIVE_INFINITY })).toBeUndefined();
      expect(safeFileBytes({ fileBytes: Number.NEGATIVE_INFINITY })).toBeUndefined();
      expect(safeFileBytes({ fileBytes: "1024" as unknown as number })).toBeUndefined();
    });
  });

  describe("nodeScaleReferenceOf", () => {
    it("computes positive-only medians and ignores directories, shells, and related docs", () => {
      const nodes: ScaleMeasurableNode[] = [
        // Non-file markers and shells must be excluded even if carrying strange counts/bytes.
        { publicSymbols: [], directoryPath: "src", fileBytes: 999_999 },
        { publicSymbols: [], archetype: "related-doc", fileBytes: 888_888 },
        { publicSymbols: [], shellFiles: 40, fileBytes: 777_777 },
        // Majority of files have 0 symbols (binary/asset-heavy repo): positive median must not collapse to 0.
        fileNode(0, 100),
        fileNode(0, 500),
        fileNode(0, 2_000),
        fileNode(0, 10_000),
        fileNode(0, 0),
        fileNode(2, 4_000),
        fileNode(6, 8_000),
        fileNode(14, 16_000)
      ];

      const ref = nodeScaleReferenceOf(nodes);
      // Positive symbols: [2, 6, 14] -> median 6
      expect(ref.medianSymbols).toBe(6);
      // Positive bytes: [100, 500, 2000, 4000, 8000, 10000, 16000] -> median 4000
      expect(ref.medianBytes).toBe(4_000);
    });

    it("averages the two middle values on even counts and is order-independent", () => {
      const a = [fileNode(2, 1_000), fileNode(8, 3_000), fileNode(4, 9_000), fileNode(10, 5_000)];
      const b = [...a].reverse();

      const refA = nodeScaleReferenceOf(a);
      const refB = nodeScaleReferenceOf(b);

      expect(refA).toEqual({ medianSymbols: 6, medianBytes: 4_000 });
      expect(refB).toEqual(refA);
    });

    it("omits medianBytes when no file carries positive byte size and defaults medianSymbols to 1", () => {
      const legacy = [fileNode(0), fileNode(0), fileNode(0, 0)];
      const ref = nodeScaleReferenceOf(legacy);
      expect(ref).toEqual({ medianSymbols: 1 });
      expect("medianBytes" in ref).toBe(false);
    });

    it("ignores hostile NaN, negative, and Infinity counts when computing medians", () => {
      const hostile: ScaleMeasurableNode[] = [
        { publicSymbols: [], symbolCount: Number.NaN, fileBytes: Number.NaN },
        { publicSymbols: [], symbolCount: -10, fileBytes: -500 },
        { publicSymbols: [], symbolCount: Number.POSITIVE_INFINITY, fileBytes: Number.POSITIVE_INFINITY },
        fileNode(4, 2_000)
      ];
      expect(nodeScaleReferenceOf(hostile)).toEqual({ medianSymbols: 4, medianBytes: 2_000 });
    });
  });

  describe("fixed non-file markers and legacy degradation", () => {
    const ref: NodeScaleReference = { medianSymbols: 4, medianBytes: 3_000 };

    it("keeps directories and related-doc nodes at constant 4-unit volume across all curves and scales", () => {
      const dirNode: ScaleMeasurableNode = { publicSymbols: [], directoryPath: "packages/engine", fileBytes: 50_000_000 };
      const docNode: ScaleMeasurableNode = { publicSymbols: [], archetype: "related-doc", fileBytes: 50_000_000 };

      for (const curve of ALL_CURVES) {
        for (const symbolScale of [0, 0.5, 1, 2]) {
          expect(nodeScaleValue(dirNode, { symbolScale }, ref, curve)).toBe(NON_FILE_NODE_VALUE);
          expect(nodeScaleValue(docNode, { symbolScale }, ref, curve)).toBe(NON_FILE_NODE_VALUE);
        }
      }
    });

    it("returns uniform 1-unit file volume when symbolScale is 0 or hostile", () => {
      const bigFile = fileNode(50, 8_000_000);
      for (const curve of ALL_CURVES) {
        expect(nodeScaleValue(bigFile, { symbolScale: 0 }, ref, curve)).toBe(1);
        expect(nodeScaleValue(bigFile, { symbolScale: -2 }, ref, curve)).toBe(1);
        expect(nodeScaleValue(bigFile, { symbolScale: Number.NaN }, ref, curve)).toBe(1);
        expect(nodeScaleValue(bigFile, { symbolScale: Number.POSITIVE_INFINITY }, ref, curve)).toBe(1);
      }
    });

    it("degrades identically to baseline (1 + symbols)^symbolScale when reference lacks medianBytes", () => {
      const node = fileNode(15, 2_000_000);
      for (const curve of ALL_CURVES) {
        for (const symbolScale of [0.5, 1, 1.5]) {
          const expected = Math.pow(1 + 15, symbolScale);
          expect(nodeScaleValue(node, { symbolScale }, undefined, curve)).toBeCloseTo(expected, 12);
          expect(nodeScaleValue(node, { symbolScale }, { medianSymbols: 4 }, curve)).toBeCloseTo(expected, 12);
        }
      }
    });

    it("matches exact baseline formula on the surface curve regardless of fileBytes", () => {
      const node = fileNode(9, 10_000_000);
      expect(nodeScaleValue(node, { symbolScale: 1 }, ref, "surface")).toBeCloseTo(10, 12);
      expect(nodeScaleValue(node, { symbolScale: 1.5 }, ref, "surface")).toBeCloseTo(Math.pow(10, 1.5), 12);
    });
  });

  describe("curve semantics, monotonicity, and extreme-value safety", () => {
    const ref: NodeScaleReference = { medianSymbols: 4, medianBytes: 3_000 };

    it("defaults to the envelope curve", () => {
      expect(DEFAULT_NODE_SCALE_CURVE).toBe("envelope");
      const sample = fileNode(6, 200_000);
      expect(nodeScaleValue(sample, DEFAULT_TUNING, ref)).toBe(
        nodeScaleValue(sample, DEFAULT_TUNING, ref, "envelope")
      );
    });

    it("is strictly monotonic in fileBytes across bytes, weighted, and envelope curves", () => {
      const byteLadder = [0, 256, 3_000, 30_000, 300_000, 3_000_000, 30_000_000, 500_000_000, 5_368_709_120];
      for (const curve of ["bytes", "weighted", "envelope"] as const) {
        const mults = byteLadder.map(b => nodeRadiusMultiplier(fileNode(0, b), ref, curve));
        for (let i = 1; i < mults.length; i += 1) {
          expect(mults[i]).toBeGreaterThan(mults[i - 1]);
          expect(Number.isFinite(mults[i])).toBe(true);
        }
      }
    });

    it("is strictly monotonic in symbolCount across surface, weighted, and envelope curves", () => {
      const symbolLadder = [0, 1, 4, 16, 64, 256, 1_024, 6_690];
      for (const curve of ["surface", "weighted", "envelope"] as const) {
        const mults = symbolLadder.map(s => nodeRadiusMultiplier(fileNode(s, 3_000), ref, curve));
        for (let i = 1; i < mults.length; i += 1) {
          expect(mults[i]).toBeGreaterThan(mults[i - 1]);
          expect(Number.isFinite(mults[i])).toBe(true);
        }
      }
    });

    it("keeps a median code file near the directory-hub baseline while surfacing both giant binaries and compact APIs", () => {
      const tinyEmpty = fileNode(0, 0);
      const medianCode = fileNode(4, 3_000);
      const compactHighApi = fileNode(200, 20_000);
      const heavyImpl = fileNode(6, 230_000);
      const hollowBlackHole = fileNode(0, 7_000_000);

      const r = (n: ScaleMeasurableNode, c: NodeScaleCurve = "envelope") => 4 * nodeRadiusMultiplier(n, ref, c);

      // Floor is 1x nodeSize (4 units).
      expect(r(tinyEmpty)).toBe(4);
      // Median code file sits near the 4 * cbrt(4) ≈ 6.35 directory hub marker.
      expect(r(medianCode)).toBeGreaterThan(5.5);
      expect(r(medianCode)).toBeLessThan(7.2);
      // Both compact high-surface interfaces and dense low-surface implementations read clearly above median.
      expect(r(compactHighApi)).toBeGreaterThan(18);
      expect(r(heavyImpl)).toBeGreaterThan(18);
      // Envelope preserves compact high-API prominence that pure bytes drops.
      expect(r(compactHighApi, "envelope")).toBeGreaterThan(r(compactHighApi, "bytes") + 4);
      // Envelope preserves giant 0-symbol binary prominence that 50/50 weighted halves.
      expect(r(hollowBlackHole, "envelope")).toBeGreaterThan(r(hollowBlackHole, "weighted") + 12);
    });

    it("caps pathological multi-gigabyte files and symbol spikes smoothly below 15x nodeSize", () => {
      const fiveGiB = fileNode(0, 5_368_709_120);
      const maxSafeBytes = fileNode(0, Number.MAX_SAFE_INTEGER);
      const massiveSymbols = fileNode(100_000, 50_000_000);

      for (const extreme of [fiveGiB, maxSafeBytes, massiveSymbols]) {
        const mult = nodeRadiusMultiplier(extreme, ref, "envelope");
        expect(Number.isFinite(mult)).toBe(true);
        expect(mult).toBeGreaterThan(10);
        expect(mult).toBeLessThanOrEqual(15);

        const vol = nodeScaleValue(extreme, DEFAULT_TUNING, ref, "envelope");
        expect(Number.isFinite(vol)).toBe(true);
        expect(vol).toBeLessThanOrEqual(15 ** 3);
      }
    });

    it("never produces NaN or values below 1 for hostile node or reference inputs", () => {
      const badNodes: ScaleMeasurableNode[] = [
        { publicSymbols: [], symbolCount: Number.NaN, fileBytes: Number.NaN },
        { publicSymbols: [], symbolCount: -5, fileBytes: -999 },
        { publicSymbols: [], symbolCount: Number.POSITIVE_INFINITY, fileBytes: Number.POSITIVE_INFINITY }
      ];
      const badRefs: Array<NodeScaleReference | undefined> = [
        undefined,
        { medianSymbols: 0, medianBytes: 0 },
        { medianSymbols: -1, medianBytes: -10 },
        { medianSymbols: Number.NaN, medianBytes: Number.NaN },
        { medianSymbols: Number.POSITIVE_INFINITY, medianBytes: Number.POSITIVE_INFINITY }
      ];

      for (const node of badNodes) {
        for (const reference of badRefs) {
          for (const curve of ALL_CURVES) {
            const mult = nodeRadiusMultiplier(node, reference, curve);
            const vol = nodeScaleValue(node, DEFAULT_TUNING, reference, curve);
            expect(Number.isFinite(mult)).toBe(true);
            expect(mult).toBeGreaterThanOrEqual(1);
            expect(Number.isFinite(vol)).toBe(true);
            expect(vol).toBeGreaterThanOrEqual(1);
          }
        }
      }
    });
  });
});
