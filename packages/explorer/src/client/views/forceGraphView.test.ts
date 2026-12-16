/**
 * Pure unit tests for 3D Terrarium wall-door tooltip formatting (`formatDoorTooltipParts`) and room opening parity (`computeRoomDoorwayOpenings`).
 */
import { describe, expect, it } from "vitest";

import type { ExplorerNodePayload } from "../../shared/types";
import { computeRoomDoorwayOpenings, formatDoorTooltipParts } from "./forceGraphView";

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
