/**
 * Pure unit tests for 3D Terrarium wall-door tooltip formatting (`formatDoorTooltipParts`).
 */
import { describe, expect, it } from "vitest";

import { formatDoorTooltipParts } from "./forceGraphView";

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
