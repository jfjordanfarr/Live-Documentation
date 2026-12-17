/**
 * Pure unit tests for 3D Terrarium wall-door tooltip formatting (`formatDoorTooltipParts`) and room opening parity (`computeRoomDoorwayOpenings`).
 */
import { describe, expect, it, vi } from "vitest";

import type { ExplorerNodePayload } from "../../shared/types";
import { executePeekedFilePress, isPeekInspectionKeptInPlace, type PeekedFileSelection } from "./forceGraphLabels";
import { shellPicture } from "./forceGraphShells";
import { computeRoomDoorwayOpenings, formatDoorTooltipParts, planRetainedFileActivation } from "./forceGraphView";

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
});
