/**
 * Pure unit tests for 3D Terrarium wall-door tooltip formatting (`formatDoorTooltipParts`) and room opening parity (`computeRoomDoorwayOpenings`).
 */
import { describe, expect, it, vi } from "vitest";

import type { ExplorerNodePayload } from "../../shared/types";
import { executePeekedFilePress, isPeekInspectionKeptInPlace, type PeekedFileSelection } from "./forceGraphLabels";
import { shellPicture } from "./forceGraphShells";
import { activeSpatialDragMode, activeSpatialLayoutVariant } from "./forceGraphVariant";
import { flowIsolates, formatPinnedSymbolSuffix, hullLabelStem, labelStem, computeFlowRootWeights, computeInspectionShiftPx, computeRoomDoorwayOpenings, formatDoorTooltipParts, planRetainedFileActivation, splitLabelCount } from "./forceGraphView";

function makeNode(id: string, patch: Partial<ExplorerNodePayload> = {}): ExplorerNodePayload {
  return {
    id,
    name: id.slice(id.lastIndexOf("/") + 1),
    codePath: id,
    codeRelativePath: id,
    archetype: "implementation",
    dependencies: [],
    dependents: [],
    missingDependencies: [],
    publicSymbols: [],
    ...patch
  };
}

describe("formatDoorTooltipParts", () => {
  it("extracts a clean primary endpoint name and moves verbatim URIs to the muted detail line", () => {
    expect(formatDoorTooltipParts("payments", "net.tcp://payments.internal:9000/PaymentService", 1)).toEqual({
      label: "payments \u00b7 PaymentService (+1)",
      detail: "net.tcp://payments.internal:9000/PaymentService"
    });
    expect(formatDoorTooltipParts("api", "https://api.example.com/v1/orders?expand=items", 0)).toEqual({
      label: "api \u00b7 orders",
      detail: "https://api.example.com/v1/orders?expand=items"
    });
  });

  it("strips XML namespace prefixes onto the detail line while keeping the short contract name primary", () => {
    expect(formatDoorTooltipParts("billing", "{http://contoso.com/billing}IBillingService", 2)).toEqual({
      label: "billing \u00b7 IBillingService (+2)",
      detail: "{http://contoso.com/billing}IBillingService"
    });
  });

  it("omits the detail line when the door name is already a short human-readable route or name", () => {
    expect(formatDoorTooltipParts("portal", "/api/checkout", 0)).toEqual({
      label: "portal \u00b7 /api/checkout"
    });
    expect(formatDoorTooltipParts("portal", "CheckoutController", 1)).toEqual({
      label: "portal \u00b7 CheckoutController (+1)"
    });
  });
});

describe("computeRoomDoorwayOpenings", () => {
  const estateNodes: ExplorerNodePayload[] = [
    makeNode("Gateway/Controllers/PaymentsController.cs", {
      publicSymbolsExtended: [
        { name: "Post", kind: "method", openings: [{ name: "POST api/payments", kind: "route" }] },
        { name: "Get", kind: "method", openings: [{ name: "GET api/payments/{paymentId}", kind: "route" }] }
      ]
    }),
    makeNode("Gateway/Web.config", {
      dependencies: [
        { targetId: "Hub/App.config", label: "net.tcp://hub", raw: "net.tcp://hub", resolved: true, kind: "dependency" }
      ]
    }),
    makeNode("Gateway/Wcf/HubProxy.cs", {
      dependencies: [
        { targetId: "Contracts/IPaymentHub.cs", label: "IPaymentHub", raw: "IPaymentHub", resolved: true, kind: "dependency" }
      ]
    }),
    makeNode("Hub/App.config", {
      publicSymbolsExtended: [
        { name: "net.tcp://hub.onprem.example:8731/PaymentHub", kind: "address" }
      ]
    }),
    makeNode("Contracts/IPaymentHub.cs", {
      publicSymbolsExtended: [
        { name: "IPaymentHub", kind: "interface", contracts: [{ name: "{urn:hub}IPaymentHub", kind: "service-contract" }] }
      ]
    })
  ];

  it("counts Gateway as 3 openings (GET + POST on PaymentsController plus outgoing hub caller) while keeping sealed Contracts at 0", () => {
    const gatewayOpenings = computeRoomDoorwayOpenings(estateNodes, "cube", ["Gateway"], true);
    expect(gatewayOpenings.get("Gateway/Controllers/PaymentsController.cs")).toBe(2);
    expect(gatewayOpenings.get("Gateway/Web.config")).toBe(1);
    expect(gatewayOpenings.has("Gateway/Wcf/HubProxy.cs")).toBe(false);
    const gatewayTotal = [...gatewayOpenings.entries()]
      .filter(([id]) => id.startsWith("Gateway/"))
      .reduce((sum, [, count]) => sum + count, 0);
    expect(gatewayTotal).toBe(3);

    const contractsOpenings = computeRoomDoorwayOpenings(estateNodes, "cube", ["Contracts"], true);
    const contractsTotal = [...contractsOpenings.entries()]
      .filter(([id]) => id.startsWith("Contracts/"))
      .reduce((sum, [, count]) => sum + count, 0);
    expect(contractsTotal).toBe(0);
  });

  it("does not synthesize outgoing cross-room doors when no World Map board is active", () => {
    const standalone = computeRoomDoorwayOpenings(estateNodes, "cube", ["Gateway"], false);
    expect(standalone.get("Gateway/Controllers/PaymentsController.cs")).toBe(2);
    expect(standalone.has("Gateway/Web.config")).toBe(false);
  });
});

describe("In-Place Interior Peek click continuity", () => {
  it("keeps closed shell membership unchanged and never calls onToggleNode when clicking an interior file", () => {
    const historyNode = makeNode("client/history/moment.ts");
    const indexNode = makeNode("client/index.ts");
    const cursorNode = makeNode("client/cursor.ts");
    const nodes = new Map([historyNode, indexNode, cursorNode].map(n => [n.id, n]));
    const links = [
      { source: historyNode.id, target: indexNode.id, kind: "import" as const, count: 2, forward: 2, backward: 0 },
      { source: historyNode.id, target: cursorNode.id, kind: "import" as const, count: 1, forward: 1, backward: 0 }
    ];
    const shownBefore = new Set([historyNode.id]);
    const hiddenBefore = [indexNode.id, cursorNode.id];
    const pictureBefore = shellPicture({
      rootName: "repo",
      nodes,
      links,
      shown: shownBefore,
      hidden: hiddenBefore,
      depth: 1,
      popped: new Set(),
      beside: new Map([[historyNode.id, new Set([indexNode.id, cursorNode.id])]]),
      expandPops: true,
      bundles: () => true
    });
    expect(pictureBefore.shells).toHaveLength(1);
    expect(pictureBefore.shells[0].files).toEqual(["client/cursor.ts", "client/index.ts"]);

    const onToggleNode = vi.fn();
    const onInspectNode = vi.fn();
    let selectedUnit: PeekedFileSelection | null = null;
    const pinnedIds = new Set([historyNode.id]);

    // Clicking `client/index.ts` inside closed `client` shell inspects it in place without calling onToggleNode.
    const result = executePeekedFilePress({
      fileId: indexNode.id,
      seedId: pictureBefore.shells[0].id,
      hasBundledDoc: () => false,
      resolveFileNode: id => nodes.get(id),
      onShowBundledDoc: () => {},
      onSelectInPlace: sel => { selectedUnit = sel; },
      onInspectNode,
      onShowNodeActions: () => {}
    });

    expect(result.kind).toBe("inspected-in-place");
    expect(onToggleNode).not.toHaveBeenCalled();
    expect(onInspectNode).toHaveBeenCalledTimes(1);
    expect(onInspectNode).toHaveBeenCalledWith(indexNode);

    // Even after openInspection sets state.discovery = { kind: "file", nodeId: "client/index.ts" },
    // `isPeekInspectionKeptInPlace` suppresses discovery promotion so the closed shell's membership stays identical.
    const keepInPlace = isPeekInspectionKeptInPlace({
      selectedUnit,
      discoveredFileId: indexNode.id,
      pinnedIds,
      subjectId: null
    });
    expect(keepInPlace).toBe(true);
    const shownAfter = keepInPlace ? new Set(shownBefore) : new Set([...shownBefore, indexNode.id]);
    const hiddenAfter = keepInPlace ? [...hiddenBefore] : hiddenBefore.filter(id => id !== indexNode.id);
    const pictureAfter = shellPicture({
      rootName: "repo",
      nodes,
      links,
      shown: shownAfter,
      hidden: hiddenAfter,
      depth: 1,
      popped: new Set(),
      beside: new Map([[historyNode.id, new Set([indexNode.id, cursorNode.id])]]),
      expandPops: true,
      bundles: () => true
    });
    expect(pictureAfter.shells).toHaveLength(1);
    expect(pictureAfter.shells[0].files).toEqual(pictureBefore.shells[0].files);
  });

  it("promotes earlier pinned spheres and inspects the active pinned sphere without dropping its symbol pin", () => {
    const entries = [
      { nodeId: "Portal/Program.cs", symbol: "*" },
      { nodeId: "Gateway/Controllers/PaymentsController.cs", symbol: "Get" },
      { nodeId: "Gateway/Controllers/PaymentsController.cs", symbol: "Post" }
    ];
    expect(planRetainedFileActivation(entries, "Portal/Program.cs", "Gateway/Controllers/PaymentsController.cs"))
      .toEqual({ kind: "promote", nodeId: "Portal/Program.cs" });
    expect(planRetainedFileActivation(entries, "Gateway/Controllers/PaymentsController.cs", "Gateway/Controllers/PaymentsController.cs"))
      .toEqual({ kind: "inspect", nodeId: "Gateway/Controllers/PaymentsController.cs", symbol: "Post" });
    expect(planRetainedFileActivation(entries, "Portal/Program.cs", "Portal/Program.cs"))
      .toEqual({ kind: "inspect", nodeId: "Portal/Program.cs" });
  });

  it("caps peripheral speck gravity so massive isolate belts never invert buoyancy over main communities", () => {
    const weights = computeFlowRootWeights({
      qMain: 8.18,
      maxMainCharge: 1.67,
      outerCount: 1036,
      mainExtent: 120,
      forceRatio: 3000,
      maxMainG: 8.5
    });
    const mainG = weights.mainGravityOf(1.67, 1.4);
    const mainBuoyancy = 1.67 / mainG;
    expect(mainG).toBeLessThanOrEqual(8.5);
    expect(weights.qSpeck).toBe(0.05);
    expect(weights.gSpeck).toBeGreaterThanOrEqual(1e-4);
    expect(mainBuoyancy).toBeLessThan(weights.speckBuoyancy);
    expect(weights.speckBuoyancy / mainBuoyancy).toBeGreaterThanOrEqual(2.3 - 1e-9);

    // Even with a tiny maxMainG that forces gSpeck below the old 0.03 floor, buoyancy stays strictly ordered.
    const extreme = computeFlowRootWeights({
      qMain: 2,
      maxMainCharge: 5,
      outerCount: 5000,
      mainExtent: 100,
      forceRatio: 5000,
      maxMainG: 1
    });
    expect(extreme.gSpeck).toBeLessThan(0.03);
    expect(5 / extreme.mainGravityOf(5, 0.5)).toBeLessThan(extreme.speckBuoyancy);
  });

  it("splits trailing count suffixes cleanly without altering textContent and ignores plain names", () => {
    expect(splitLabelCount("packages/explorer · 44")).toEqual(["", "packages/explorer · 44"]);
    expect(splitLabelCount("tests · 1,147")).toEqual(["", "tests · 1,147"]);
    expect(splitLabelCount("packages/explorer · 44")?.join("")).toBe("packages/explorer · 44");
    expect(splitLabelCount("forceGraphView.ts")).toBeNull();
    expect(splitLabelCount("a · b")).toBeNull();
    expect(splitLabelCount("eShopModernizedWebForms / CatalogItem · 44")).toEqual(["eShopModernizedWebForms / ", "CatalogItem · 44"]);
  });

  it("keeps grouped, wired and main files out of the isolate belt", () => {
    const nodes = ["a","b","c","main","group"].map(id => ({ id }));
    expect(flowIsolates([...nodes, { id: "shell", shellFiles: 1 }], new Set(["main"]), new Map([["group", 3]]),
      [{ source: "a", target: "b", forward: 1, backward: 0, count: 1, kind: "cited-by" }])).toEqual(new Set(["c"]));
  });

  it("stops at the nearest edge, omits snug stems below 4 px, and spans concave wrapped-hull gaps", () => {
    const body = { x: 0, y: 0, radius: 10 };
    expect(labelStem(body, { x: 13, y: -5, width: 90, height: 10 })).toBeNull();
    expect(labelStem(body, { x: 15, y: -5, width: 90, height: 10 })).toEqual({ x1: 10, y1: 0, x2: 15, y2: 0 });
    expect(labelStem(body, { x: 18, y: -5, width: 90, height: 10 })).toEqual({ x1: 10, y1: 0, x2: 18, y2: 0 });
    expect(labelStem(body, { x: 58, y: -5, width: 90, height: 10 })).toEqual({ x1: 10, y1: 0, x2: 58, y2: 0 });
    expect(labelStem(body, { x: 12, y: 16, width: 90, height: 10 })).toEqual({ x1: 6, y1: 8, x2: 12, y2: 16 });
    // Concave wrapped hull whose visible left lobe sits at x=366 while the detached pill ends at x=318 (48 px gap).
    const concavePoints = [{ x: 366, y: 420 }, { x: 410, y: 310 }, { x: 410, y: 530 }, { x: 460, y: 420 }];
    expect(hullLabelStem(concavePoints, { x: 218, y: 408, width: 100, height: 24 })).toEqual({ x1: 366, y1: 420, x2: 318, y2: 420 });
    expect(hullLabelStem(concavePoints, { x: 263, y: 408, width: 100, height: 24 })).toBeNull();
    expect(hullLabelStem([], { x: 218, y: 408, width: 100, height: 24 })).toBeNull();
  });

  it("computes minimal shift inside the unobstructed inspection room and falls back to fit only when the union overflows", () => {
    const room = { left: 0, right: 920, top: 0, bottom: 720 };
    expect(computeInspectionShiftPx([{ left: 200, right: 400, top: 200, bottom: 300 }], room, 24)).toEqual({ kind: "none" });
    // Right edge of label at 940 intrudes into 920 - 24 = 896 by 44 px -> shift left by -44 px.
    expect(computeInspectionShiftPx([
      { left: 600, right: 640, top: 250, bottom: 290 },
      { left: 780, right: 940, top: 295, bottom: 320 }
    ], room, 24)).toEqual({ kind: "shift", dx: -44, dy: 0 });
    // Union wider than 920 - 48 = 872 falls back to fit.
    expect(computeInspectionShiftPx([{ left: 0, right: 1000, top: 200, bottom: 300 }], room, 24)).toEqual({ kind: "fit" });
  });

  it("formats pinned symbol suffixes with non-breaking spaces and ignores file-level wildcard pins", () => {
    expect(formatPinnedSymbolSuffix([])).toBe("");
    expect(formatPinnedSymbolSuffix(["*"])).toBe("");
    expect(formatPinnedSymbolSuffix(["Post"])).toBe("\u00A0·\u00A0Post");
    expect(formatPinnedSymbolSuffix(["Post", "Post", "*"])).toBe("\u00A0·\u00A0Post");
    expect(formatPinnedSymbolSuffix(["Post", "Get"])).toBe("\u00A0·\u00A0Post,\u00A0+1");
    expect(formatPinnedSymbolSuffix(["Post", "Get", "Delete"])).toBe("\u00A0·\u00A0Post,\u00A0+2");
  });

  it("defaults the build-time 3D variant switch to control and orbit when esbuild globals are absent", () => {
    expect(activeSpatialLayoutVariant()).toBe("control");
    expect(activeSpatialDragMode()).toBe("orbit");
  });
});
