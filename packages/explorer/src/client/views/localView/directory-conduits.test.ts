/**
 * Unit tests for aggregated closed-directory conduits (`directory-conduits.ts`).
 *
 * Verifies Offers -> Uses aggregation across closed directory boxes and open file cards,
 * exclusion of internal intra-folder links and file-to-file links, node-filter adherence,
 * deterministic sorting, Flow vs Folder Grid visibility rules, logarithmic stroke width
 * scaling, tooltip wording, and non-overlapping conduit path geometry.
 */

import { describe, expect, it } from "vitest";

import type { ExplorerLinkPayload } from "../../../shared/types";
import type { BezierTuning } from "../../types";
import {
  computeDirectoryConduits,
  conduitDescription,
  conduitKey,
  conduitRoute,
  conduitStrokeWidth,
  visibleDirectoryConduits
} from "./directory-conduits";

const DEFAULT_BEZIER: BezierTuning = {
  stubFactor: 0.35,
  stubMin: 24,
  stubMaxOffset: 16,
  verticalOffset: 0.1
};

function link(
  consumer: string,
  provider: string,
  referenceCount = 1
): ExplorerLinkPayload {
  // Explorer graph convention: `source` is consumer (Uses), `target` is provider (Offers).
  return { source: consumer, target: provider, kind: "dependency", referenceCount };
}

describe("directory-conduits", () => {
  describe("computeDirectoryConduits", () => {
    it("aggregates cross-folder references strictly in Offers -> Uses direction", () => {
      const links: ExplorerLinkPayload[] = [
        // heuristics/a.ts uses adapters/x.ts (3 refs) and adapters/y.ts (2 refs)
        link("src/heuristics/a.ts", "src/adapters/x.ts", 3),
        link("src/heuristics/a.ts", "src/adapters/y.ts", 2),
        // heuristics/b.ts also uses adapters/x.ts (4 refs) -> 3 distinct file pairs, 9 total refs
        link("src/heuristics/b.ts", "src/adapters/x.ts", 4),
        // Same pair repeated across two symbol links -> still 3 file pairs, 11 total refs
        link("src/heuristics/b.ts", "src/adapters/x.ts", 2),
        // Internal link inside adapters -> excluded
        link("src/adapters/x.ts", "src/adapters/y.ts", 5),
        // Reverse direction: adapters/y.ts uses heuristics/a.ts (1 ref)
        link("src/adapters/y.ts", "src/heuristics/a.ts", 1)
      ];

      const conduits = computeDirectoryConduits(
        links,
        ["src/adapters", "src/heuristics"],
        new Set()
      );

      expect(conduits).toEqual([
        {
          fromKind: "dir",
          fromId: "src/adapters",
          toKind: "dir",
          toId: "src/heuristics",
          count: 11,
          filePairs: 3
        },
        {
          fromKind: "dir",
          fromId: "src/heuristics",
          toKind: "dir",
          toId: "src/adapters",
          count: 1,
          filePairs: 1
        }
      ]);
    });

    it("includes conduits between closed directories and open file cards, excluding file-to-file links", () => {
      const links: ExplorerLinkPayload[] = [
        // Open file graph.ts uses adapters/ts.ts -> conduit dir(adapters) -> file(graph.ts)
        link("src/graph.ts", "src/adapters/ts.ts", 6),
        // adapters/py.ts uses open file graph.ts -> conduit file(graph.ts) -> dir(adapters)
        link("src/adapters/py.ts", "src/graph.ts", 2),
        // File-to-file link between two open cards -> excluded (drawn as normal wire)
        link("src/graph.ts", "src/index.ts", 8)
      ];

      const conduits = computeDirectoryConduits(
        links,
        ["src/adapters"],
        new Set(["src/graph.ts", "src/index.ts"])
      );

      expect(conduits).toEqual([
        {
          fromKind: "dir",
          fromId: "src/adapters",
          toKind: "file",
          toId: "src/graph.ts",
          count: 6,
          filePairs: 1
        },
        {
          fromKind: "file",
          fromId: "src/graph.ts",
          toKind: "dir",
          toId: "src/adapters",
          count: 2,
          filePairs: 1
        }
      ]);
    });

    it("honors includeNode filter and handles object link endpoints", () => {
      const links: ExplorerLinkPayload[] = [
        { source: { id: "src/tests/app.test.ts" }, target: { id: "src/core/app.ts" }, kind: "dependency", referenceCount: 5 },
        { source: { id: "src/ui/view.ts" }, target: { id: "src/core/app.ts" }, kind: "dependency", referenceCount: 3 }
      ];

      const conduits = computeDirectoryConduits(
        links,
        ["src/core", "src/tests", "src/ui"],
        new Set(),
        { includeNode: id => !id.endsWith(".test.ts") }
      );

      expect(conduits).toEqual([
        {
          fromKind: "dir",
          fromId: "src/core",
          toKind: "dir",
          toId: "src/ui",
          count: 3,
          filePairs: 1
        }
      ]);
    });

    it("breaks ties deterministically by filePairs desc then IDs asc", () => {
      const links: ExplorerLinkPayload[] = [
        link("src/b/f1.ts", "src/a/p1.ts", 2),
        link("src/c/f1.ts", "src/a/p1.ts", 1),
        link("src/c/f2.ts", "src/a/p2.ts", 1)
      ];
      const conduits = computeDirectoryConduits(links, ["src/a", "src/b", "src/c"], new Set());
      // Both have count 2, but src/a -> src/c has 2 file pairs vs 1 for src/a -> src/b
      expect(conduits.map(c => `${c.fromId}->${c.toId}`)).toEqual(["src/a->src/c", "src/a->src/b"]);
    });
  });

  describe("visibleDirectoryConduits", () => {
    const conduits = [
      { fromKind: "dir" as const, fromId: "adapters", toKind: "dir" as const, toId: "heuristics", count: 10, filePairs: 4 },
      { fromKind: "dir" as const, fromId: "adapters", toKind: "file" as const, toId: "graph.ts", count: 5, filePairs: 2 },
      { fromKind: "dir" as const, fromId: "config", toKind: "dir" as const, toId: "heuristics", count: 3, filePairs: 1 }
    ];

    it("keeps Folder Grid 100% calm at rest and reveals only the hovered box's conduits on hover", () => {
      const atRest = visibleDirectoryConduits(conduits, "grid", null);
      expect(atRest.shown).toEqual([]);
      expect(atRest.litKeys.size).toBe(0);

      const hovered = visibleDirectoryConduits(conduits, "grid", "adapters");
      expect(hovered.shown).toHaveLength(2);
      expect(hovered.litKeys.size).toBe(2);
      expect(hovered.litKeys.has(conduitKey(conduits[0]))).toBe(true);
      expect(hovered.litKeys.has(conduitKey(conduits[1]))).toBe(true);
    });

    it("shows quiet dir-to-dir conduits at rest in Flow and lights touched dir/file conduits on hover", () => {
      const atRest = visibleDirectoryConduits(conduits, "flow", null);
      expect(atRest.shown).toEqual([conduits[0], conduits[2]]);
      expect(atRest.litKeys.size).toBe(0);

      const hovered = visibleDirectoryConduits(conduits, "flow", "adapters");
      // Keeps both resting dir-to-dir conduits plus adds the hovered dir-to-file conduit
      expect(hovered.shown).toHaveLength(3);
      expect(hovered.litKeys.has(conduitKey(conduits[0]))).toBe(true);
      expect(hovered.litKeys.has(conduitKey(conduits[1]))).toBe(true);
      expect(hovered.litKeys.has(conduitKey(conduits[2]))).toBe(false);
    });

    it("stands a pinned file's own conduits at rest under the hub trial, in Grid as in Flow, lit only on hover", () => {
      const pinned = new Set(["graph.ts"]);
      const grid = visibleDirectoryConduits(conduits, "grid", null, pinned);
      expect(grid.shown).toEqual([conduits[1]]);
      expect(grid.litKeys.size).toBe(0);
      const flow = visibleDirectoryConduits(conduits, "flow", null, pinned);
      expect(flow.shown).toEqual(conduits);
      expect(visibleDirectoryConduits(conduits, "grid", "adapters", pinned).litKeys.has(conduitKey(conduits[1]))).toBe(true);
    });
  });

  describe("conduitStrokeWidth, conduitDescription & conduitRoute", () => {
    it("scales stroke width logarithmically within [1.8, 4.5]", () => {
      expect(conduitStrokeWidth(1)).toBe(1.8);
      expect(conduitStrokeWidth(2)).toBeGreaterThan(1.8);
      expect(conduitStrokeWidth(8)).toBeGreaterThan(conduitStrokeWidth(2));
      expect(conduitStrokeWidth(1000)).toBe(4.5);
    });

    it("formats singular and plural descriptions accurately", () => {
      const labelOf = (_kind: "dir" | "file", id: string) => id.split("/").pop() ?? id;
      expect(conduitDescription({
        fromKind: "dir", fromId: "src/adapters", toKind: "dir", toId: "src/heuristics", count: 14, filePairs: 5
      }, labelOf)).toBe("adapters offers heuristics — 14 references across 5 file pairs");

      expect(conduitDescription({
        fromKind: "dir", fromId: "src/adapters", toKind: "file", toId: "src/graph.ts", count: 1, filePairs: 1
      }, labelOf)).toBe("adapters offers graph.ts — 1 reference across 1 file pair");
    });

    it("routes forward, reverse, and same-column conduits strictly Offers -> Uses without slicing across box interiors", () => {
      const leftBox = { left: 0, top: 100, right: 200, bottom: 180 };
      const rightBox = { left: 320, top: 120, right: 520, bottom: 200 };
      const lowerBox = { left: 0, top: 240, right: 200, bottom: 320 };

      const forward = conduitRoute(leftBox, rightBox, DEFAULT_BEZIER);
      expect(forward.from.x).toBeGreaterThan(leftBox.right);
      expect(forward.to.x).toBeLessThan(rightBox.left);
      expect(forward.departureSide).toBe("offers");
      expect(forward.arrivalSide).toBe("uses");
      expect(forward.d.startsWith(`M ${forward.from.x} ${forward.from.y}`)).toBe(true);

      const reverse = conduitRoute(rightBox, leftBox, DEFAULT_BEZIER);
      expect(reverse.from.x).toBeGreaterThan(rightBox.right);
      expect(reverse.to.x).toBeLessThan(leftBox.left);
      expect(reverse.reversed).toBe(true);
      expect(reverse.departureSide).toBe("offers");
      expect(reverse.arrivalSide).toBe("uses");
      // Reverse route clears both boxes cleanly above top (y < 100)
      expect(reverse.d).toContain(" 82");

      // Same-column downward and upward conduits strictly depart Offers (right) and arrive Uses (left) via the alley between boxes
      const sameColumnDown = conduitRoute(leftBox, lowerBox, DEFAULT_BEZIER, { bidirectional: true });
      expect(sameColumnDown.from.x).toBeGreaterThan(leftBox.right);
      expect(sameColumnDown.to.x).toBeLessThan(lowerBox.left);
      expect(sameColumnDown.sameColumn).toBe(true);

      const sameColumnUp = conduitRoute(lowerBox, leftBox, DEFAULT_BEZIER, { bidirectional: true });
      expect(sameColumnUp.from.x).toBeGreaterThan(lowerBox.right);
      expect(sameColumnUp.to.x).toBeLessThan(leftBox.left);
      expect(sameColumnUp.sameColumn).toBe(true);

      // Forward route arches cleanly clear of an intervening obstacle box in the middle column
      const farRightBox = { left: 640, top: 100, right: 840, bottom: 180 };
      const middleObstacle = { left: 320, top: 90, right: 520, bottom: 190 };
      const cleared = conduitRoute(leftBox, farRightBox, DEFAULT_BEZIER, { obstacles: [middleObstacle] });
      expect(cleared.arched).toBe(true);
      expect(cleared.d).toContain(" 60 ");
    });
  });
});
