import { describe, expect, it } from "vitest";

import type { HeldList } from "../views/held-list";
import { INTERNAL_SYMBOL } from "../views/pin-state";
import { describeCompareControl, pinTrayRows, type PinTrayCompareCandidate } from "./pin-tray";

describe("pinTrayRows", () => {
  it("projects Local Map held entries newest-first with canonical data-held keys and omits board items", () => {
    const list: HeldList = {
      things: [
        { kind: "folder", path: "" },
        { kind: "file", path: "src/app.ts" },
        { kind: "system", name: "gateway" },
        { kind: "internals", path: "src/app.ts" },
        { kind: "row", path: "src/Orders.cs", row: "Get(string)" },
        { from: { kind: "system", name: "portal" }, to: { kind: "door", name: "gateway.POST api/pay" }, kind: "contract" },
        { kind: "folder", path: "src/api" }
      ]
    };
    const names = (path: string): string | undefined => (path === "src/app.ts" ? "app.ts" : undefined);
    const rows = pinTrayRows(list, names, "Live-Documentation");

    expect(rows.map(r => r.key)).toEqual([
      "src/api/",
      "src/Orders.cs#Get(string)",
      "internals:src/app.ts",
      "src/app.ts",
      "."
    ]);
    expect(rows[0]).toMatchObject({ name: "api", context: "src/api", description: "directory src/api", isDirectory: true, copyDirectory: "src/api" });
    expect(rows[1]).toMatchObject({ name: "Get(string)", context: "src/Orders.cs", description: "Get(string) in src/Orders.cs", symbol: "Get(string)", copyFile: "src/Orders.cs", copySymbol: "Get(string)" });
    expect(rows[2]).toMatchObject({ name: "Internals", context: "src/app.ts", description: "Internals in src/app.ts", symbol: "Internals", copyFile: "src/app.ts", copySymbol: INTERNAL_SYMBOL });
    expect(rows[3]).toMatchObject({ name: "app.ts", context: "src/app.ts", description: "src/app.ts", symbol: null, copyFile: "src/app.ts" });
    expect(rows[3].copySymbol).toBeUndefined();
    expect(rows[4]).toMatchObject({ name: "Live-Documentation", context: "Directory", description: "directory Live-Documentation", isDirectory: true, copyDirectory: "" });
  });

  it("describes #pin-tray-compare-btn cleanly for zero, one, and multiple eligible pairs", () => {
    expect(describeCompareControl([])).toEqual({ visible: false, hasMenu: false, description: "" });
    const first: PinTrayCompareCandidate = {
      sourceId: "Portal/Controllers/PaymentsController.cs",
      targetId: "Portal/App_Code/Globals.cs",
      targetAddress: "Portal/App_Code/Globals.cs#PaymentsEnabled",
      symbols: ["Post", "Get"],
      rowAddresses: [
        "Portal/Controllers/PaymentsController.cs#Post",
        "Portal/Controllers/PaymentsController.cs#Get"
      ],
      label: "Compare Post and Get with Globals.cs · PaymentsEnabled",
      targetLabel: "Globals.cs · PaymentsEnabled"
    };
    expect(describeCompareControl([first])).toEqual({
      visible: true,
      hasMenu: false,
      description: first.label
    });
    const second: PinTrayCompareCandidate = {
      ...first,
      targetId: "Portal/Services/GatewayClient.cs",
      targetAddress: "Portal/Services/GatewayClient.cs",
      label: "Compare Post and Get with GatewayClient.cs",
      targetLabel: "GatewayClient.cs"
    };
    expect(describeCompareControl([first, second])).toEqual({
      visible: true,
      hasMenu: true,
      description: "Choose among 2 row comparisons (Globals.cs · PaymentsEnabled, GatewayClient.cs)"
    });
  });
});
