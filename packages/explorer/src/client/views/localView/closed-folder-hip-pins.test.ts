/**
 * Unit tests for production 2D closed-folder hip pins (2026-12-06):
 * Flow column ranking of visible closed folders, strict Offers → Uses left-right conduit routing,
 * reserved pass-through lane threading, exact mirror symmetry (`usesFirst`), cycle breaking without
 * polluting file-wire `ranking.back`, and geometric crossing measurement.
 */

import { describe, expect, it } from "vitest";

import type { ExplorerGraphPayload, ExplorerNodePayload } from "../../../shared/types";
import type { BezierTuning } from "../../types";
import { EMPTY_PIN_SET, retainFile } from "../pin-state";
import { exploreBranches, orderExploration } from "./branches";
import {
  conduitKey,
  conduitRoute,
  countConduitCrossings,
  isSameSideViolation,
  type ConduitRect
} from "./directory-conduits";
import { shownSpan, spanInLayout } from "./reading-direction";

const DEFAULT_BEZIER: BezierTuning = {
  stubFactor: 0.35,
  stubMin: 24,
  stubMaxOffset: 16,
  verticalOffset: 0.1
};

function makeNode(id: string): ExplorerNodePayload {
  const name = id.split("/").pop() ?? id;
  return {
    id,
    name,
    codePath: id,
    codeRelativePath: id,
    docPath: `${id}.md`,
    docRelativePath: `${id}.md`,
    archetype: "implementation",
    dependencies: [],
    dependents: [],
    missingDependencies: [],
    publicSymbols: ["Run"]
  };
}

function makeGraph(fileIds: string[], edges: Array<[consumer: string, provider: string, count?: number]>): ExplorerGraphPayload {
  return {
    nodes: fileIds.map(makeNode),
    links: edges.map(([source, target, referenceCount = 1]) => ({
      source,
      target,
      kind: "dependency",
      referenceCount
    })),
    stats: {
      nodes: fileIds.length,
      links: edges.length,
      references: edges.reduce((sum, [, , count = 1]) => sum + count, 0)
    }
  };
}

describe("strict Offers -> Uses conduit routing & mirror symmetry", () => {
  const leftBox: ConduitRect = { left: 0, top: 100, right: 200, bottom: 180 };
  const rightBox: ConduitRect = { left: 320, top: 120, right: 520, bottom: 200 };
  const lowerSameCol: ConduitRect = { left: 0, top: 240, right: 200, bottom: 320 };

  it("enforces zero same-side routing violations across forward, reverse, and same-column pairs", () => {
    const cases: Array<[string, ConduitRect, ConduitRect]> = [
      ["forward adjacent", leftBox, rightBox],
      ["reverse cycle", rightBox, leftBox],
      ["same-column downward", leftBox, lowerSameCol],
      ["same-column upward", lowerSameCol, leftBox]
    ];
    for (const [label, fromRect, toRect] of cases) {
      const fromPin = { x: fromRect.right, y: (fromRect.top + fromRect.bottom) / 2 };
      const toPin = { x: toRect.left, y: (toRect.top + toRect.bottom) / 2 };
      const routed = conduitRoute(fromRect, toRect, DEFAULT_BEZIER, {
        fromPin,
        toPin,
        pinRadius: 6
      });
      expect(routed.departureSide, label).toBe("offers");
      expect(routed.arrivalSide, label).toBe("uses");
      expect(isSameSideViolation(routed, fromRect, toRect), label).toBe(false);
      expect(routed.from.x, `${label} departs Offers rim`).toBe(fromRect.right + 6);
      expect(routed.to.x, `${label} arrives Uses rim`).toBe(toRect.left - 6);
    }
  });

  it("threads multi-column conduits cleanly through reserved pass-through lanes", () => {
    const col0: ConduitRect = { left: 0, top: 100, right: 180, bottom: 180 };
    const col2: ConduitRect = { left: 600, top: 100, right: 780, bottom: 180 };
    const routed = conduitRoute(col0, col2, DEFAULT_BEZIER, {
      fromPin: { x: col0.right, y: 140 },
      toPin: { x: col2.left, y: 140 },
      pinRadius: 6,
      passages: [{ left: 290, right: 490, y: 210 }],
      clearance: { leaving: 190, arriving: 590 }
    });
    expect(isSameSideViolation(routed, col0, col2)).toBe(false);
    expect(routed.d).toContain("L 490 210");
  });

  it("preserves exact mirror symmetry across Offers/Uses sides without losing role identity", () => {
    const axis = 400;
    const origin = 0;
    const providerLayout = { start: leftBox.left, end: leftBox.right };
    const consumerLayout = { start: rightBox.left, end: rightBox.right };
    const providerMirrored = shownSpan(providerLayout, axis, true);
    const consumerMirrored = shownSpan(consumerLayout, axis, true);

    // Under mirror (`usesFirst`), provider stands strictly to the RIGHT of consumer on screen
    expect(providerMirrored.left).toBeGreaterThan(consumerMirrored.right);

    // Provider's Offers hip reflects to provider's screen LEFT edge; Consumer's Uses hip reflects to consumer's screen RIGHT edge
    const offersPinScreen = shownSpan({ start: leftBox.right - 6, end: leftBox.right + 6 }, axis, true);
    const usesPinScreen = shownSpan({ start: rightBox.left - 6, end: rightBox.left + 6 }, axis, true);
    expect((offersPinScreen.left + offersPinScreen.right) / 2).toBeCloseTo(providerMirrored.left, 5);
    expect((usesPinScreen.left + usesPinScreen.right) / 2).toBeCloseTo(consumerMirrored.right, 5);

    // Reflecting mirrored screen measurements back into layout space recovers the exact unmirrored route
    const roundTripProvider = spanInLayout(providerMirrored, origin, axis, 1, true);
    const roundTripConsumer = spanInLayout(consumerMirrored, origin, axis, 1, true);
    const roundTripOffers = spanInLayout(offersPinScreen, origin, axis, 1, true);
    const roundTripUses = spanInLayout(usesPinScreen, origin, axis, 1, true);

    const unmirroredRoute = conduitRoute(leftBox, rightBox, DEFAULT_BEZIER, {
      fromPin: { x: leftBox.right, y: 140 },
      toPin: { x: rightBox.left, y: 160 }
    });
    const mirroredRoundTripRoute = conduitRoute(
      { ...leftBox, left: roundTripProvider.start, right: roundTripProvider.end },
      { ...rightBox, left: roundTripConsumer.start, right: roundTripConsumer.end },
      DEFAULT_BEZIER,
      {
        fromPin: { x: (roundTripOffers.start + roundTripOffers.end) / 2, y: 140 },
        toPin: { x: (roundTripUses.start + roundTripUses.end) / 2, y: 160 }
      }
    );
    expect(mirroredRoundTripRoute.d).toBe(unmirroredRoute.d);
    expect(isSameSideViolation(mirroredRoundTripRoute, leftBox, rightBox)).toBe(false);
  });

  it("counts genuine geometric crossings while ignoring shared-pin fan-out", () => {
    const crossed = countConduitCrossings([
      { fromEntity: "a", toEntity: "d", d: "M 0 0 L 100 100" },
      { fromEntity: "b", toEntity: "c", d: "M 0 100 L 100 0" }
    ]);
    expect(crossed).toBe(1);

    const parallel = countConduitCrossings([
      { fromEntity: "a", toEntity: "c", d: "M 0 0 L 100 0" },
      { fromEntity: "b", toEntity: "d", d: "M 0 40 L 100 40" }
    ]);
    expect(parallel).toBe(0);

    const fanOut = countConduitCrossings([
      { fromEntity: "a", toEntity: "c", d: "M 0 50 L 100 10" },
      { fromEntity: "a", toEntity: "d", d: "M 0 50 L 100 90" }
    ]);
    expect(fanOut).toBe(0);
  });
});

describe("closed-folder Flow column ranking", () => {
  it("ranks a multi-folder layered architecture strictly left-to-right with reserved pass-through lanes", () => {
    const graph = makeGraph(
      [
        "Contracts/IOrder.cs",
        "Database/Orders.sql",
        "PaymentService/Service.cs",
        "Hub/Hub.cs",
        "Gateway/Controller.cs",
        "Portal/Page.cs"
      ],
      [
        ["PaymentService/Service.cs", "Contracts/IOrder.cs", 6],
        ["PaymentService/Service.cs", "Database/Orders.sql", 2],
        ["Hub/Hub.cs", "Contracts/IOrder.cs", 8],
        ["Hub/Hub.cs", "PaymentService/Service.cs", 1],
        ["Gateway/Controller.cs", "Contracts/IOrder.cs", 8],
        ["Gateway/Controller.cs", "Hub/Hub.cs", 1],
        ["Portal/Page.cs", "Gateway/Controller.cs", 2]
      ]
    );

    const explored = exploreBranches(null, graph, EMPTY_PIN_SET, () => true, {
      openDirectories: new Set([""]),
      directoryFlow: true
    });
    const ordered = orderExploration(explored);
    const colOf = new Map(ordered.columns.flatMap((col, idx) => col.map(n => [n.id, idx] as const)));

    expect(colOf.get("Contracts")!).toBeLessThan(colOf.get("PaymentService")!);
    expect(colOf.get("Database")!).toBeLessThan(colOf.get("PaymentService")!);
    expect(colOf.get("PaymentService")!).toBeLessThan(colOf.get("Hub")!);
    expect(colOf.get("Hub")!).toBeLessThan(colOf.get("Gateway")!);
    expect(colOf.get("Gateway")!).toBeLessThan(colOf.get("Portal")!);
    expect(explored.conduitBack?.size ?? 0).toBe(0);
    // Multi-column conduits (Contracts -> Gateway) reserve pass-through lanes automatically
    const contractsToGateway = conduitKey({ fromKind: "dir", fromId: "Contracts", toKind: "dir", toId: "Gateway" });
    expect(ordered.order.passages.has(`${contractsToGateway}\0${colOf.get("PaymentService")!}`)).toBe(true);
  });

  it("places provider closed folders left of a pinned file and consumer closed folders right of it, breaking cycles cleanly", () => {
    const graph = makeGraph(
      [
        "pkg/engine/core.ts",
        "pkg/client/types.ts",
        "pkg/client/panels/panel.ts",
        "pkg/client/views/view.ts",
        "scripts/cli.ts"
      ],
      [
        ["pkg/client/types.ts", "pkg/engine/core.ts", 2],
        ["pkg/client/panels/panel.ts", "pkg/client/types.ts", 10],
        ["pkg/client/views/view.ts", "pkg/client/types.ts", 15],
        ["scripts/cli.ts", "pkg/client/types.ts", 8],
        // Cycle between panels and views: panels -> views (20) heavier than views -> panels (5)
        ["pkg/client/views/view.ts", "pkg/client/panels/panel.ts", 20],
        ["pkg/client/panels/panel.ts", "pkg/client/views/view.ts", 5],
        ["scripts/cli.ts", "pkg/client/views/view.ts", 12]
      ]
    );
    const center = graph.nodes.find(n => n.id === "pkg/client/types.ts")!;
    const explored = exploreBranches(center, graph, retainFile(EMPTY_PIN_SET, center.id), () => true, {
      directoryFlow: true,
      hub: { limit: 0 }
    });
    const colOf = new Map(explored.ranking.columns.flatMap((col, idx) => col.map(n => [n.id, idx] as const)));
    expect(colOf.get("pkg/engine")!).toBeLessThan(colOf.get("pkg/client/types.ts")!);
    expect(colOf.get("pkg/client/types.ts")!).toBeLessThan(colOf.get("pkg/client/panels")!);
    expect(colOf.get("pkg/client/panels")!).toBeLessThan(colOf.get("pkg/client/views")!);
    expect(colOf.get("pkg/client/views")!).toBeLessThan(colOf.get("scripts")!);
    // Cycle return edge recorded in conduitBack, NEVER polluting file-wire ranking.back
    expect(explored.ranking.back.size).toBe(0);
    expect(explored.conduitBack?.has(conduitKey({ fromKind: "dir", fromId: "pkg/client/views", toKind: "dir", toId: "pkg/client/panels" }))).toBe(true);
  });

  it("keeps Structure mode calm by not Flow-ranking closed folders when structure: true", () => {
    const graph = makeGraph(
      ["Contracts/IOrder.cs", "Gateway/Controller.cs", "Portal/Page.cs"],
      [
        ["Gateway/Controller.cs", "Contracts/IOrder.cs", 4],
        ["Portal/Page.cs", "Gateway/Controller.cs", 3]
      ]
    );
    const inStructure = exploreBranches(null, graph, EMPTY_PIN_SET, () => true, {
      openDirectories: new Set([""]),
      structure: true
    });
    expect(inStructure.conduits).toBeUndefined();
    expect(inStructure.conduitBack).toBeUndefined();
  });
});
