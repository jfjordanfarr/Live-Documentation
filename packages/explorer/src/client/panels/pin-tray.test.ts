import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";

import type { HeldList } from "../views/held-list";
import { INTERNAL_SYMBOL } from "../views/pin-state";
import { describeCompareControl, heldCountWords, type PinTrayCompareCandidate, pinTrayRows, shouldShowPinTray, slashBreakSegments } from "./pin-tray";

describe("pinTrayRows", () => {
  const mixedList: HeldList = {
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

  it("projects both Local Map and World Map holds newest-first, grouping Local Map items ahead of World Map items on Local Map", () => {
    const rows = pinTrayRows(mixedList, names, "Live-Documentation", "map");

    expect(rows.map(r => r.key)).toEqual([
      "src/api/",
      "src/Orders.cs#Get(string)",
      "internals:src/app.ts",
      "src/app.ts",
      ".",
      "system:portal -> door:gateway.POST api/pay -> contract",
      "system:gateway"
    ]);
    expect(rows[0]).toMatchObject({ name: "api", context: "src/api", description: "directory src/api", scale: "map", isBoard: false, isDirectory: true, copyDirectory: "src/api" });
    expect(rows[1]).toMatchObject({ name: "Get(string)", context: "src/Orders.cs", description: "Get(string) in src/Orders.cs", scale: "map", isBoard: false, symbol: "Get(string)", copyFile: "src/Orders.cs", copySymbol: "Get(string)" });
    expect(rows[2]).toMatchObject({ name: "Internals", context: "src/app.ts", description: "Internals in src/app.ts", scale: "map", isBoard: false, symbol: "Internals", copyFile: "src/app.ts", copySymbol: INTERNAL_SYMBOL });
    expect(rows[3]).toMatchObject({ name: "app.ts", context: "src/app.ts", description: "src/app.ts", scale: "map", isBoard: false, symbol: null, copyFile: "src/app.ts" });
    expect(rows[3].copySymbol).toBeUndefined();
    expect(rows[4]).toMatchObject({ name: "Live-Documentation", context: "Directory", description: "directory Live-Documentation", scale: "map", isBoard: false, isDirectory: true, copyDirectory: "" });
    expect(rows[5]).toMatchObject({ scale: "world", isBoard: true, isDirectory: false });
    expect(rows[5].copyFile).toBeUndefined();
    expect(rows[6]).toMatchObject({ name: "gateway", context: "System", scale: "world", isBoard: true, isDirectory: false });
    expect(rows[6].copyFile).toBeUndefined();
  });

  it("counts pins, and folders only where nothing is pinned", () => {
    const folder = { isDirectory: true }, pin = { isDirectory: false };
    expect([[], [folder], [folder, folder], [folder, pin], [pin, folder, pin]].map(heldCountWords)).toEqual(["0 pins", "1 folder", "2 folders", "1 pin", "2 pins"]);
  });

  it("puts World Map holds ahead of Local Map holds when the active scale is World Map", () => {
    const rows = pinTrayRows(mixedList, names, "Live-Documentation", "world");
    expect(rows.map(r => r.key)).toEqual([
      "system:portal -> door:gateway.POST api/pay -> contract",
      "system:gateway",
      "src/api/",
      "src/Orders.cs#Get(string)",
      "internals:src/app.ts",
      "src/app.ts",
      "."
    ]);
    expect(rows.slice(0, 2).every(r => r.scale === "world" && r.isBoard)).toBe(true);
    expect(rows.slice(2).every(r => r.scale === "map" && !r.isBoard)).toBe(true);
  });

  it("reports pin tray visibility for both Local Map and World Map views", () => {
    expect(shouldShowPinTray("map")).toBe(true);
    expect(shouldShowPinTray("world")).toBe(true);
    expect(shouldShowPinTray("sources")).toBe(false);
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

  it("uses plain outside-reader English with zero internal 'retained' wording", () => {
    const source = fs.readFileSync(path.join(__dirname, "pin-tray.ts"), "utf8");
    expect(source).toContain('"Pinned items"');
    expect(source).toContain('"No pins yet."');
    expect(source).toContain('"Clear all pins"');
    expect(source).not.toContain("Retained selections");
    expect(source).not.toContain("No retained selections");
    expect(source).not.toContain("Release all held selections");
  });

  it("projects grouped unmatched World Map pins cleanly and keeps opaque hover surfaces over the pale board", () => {
    const rows = pinTrayRows(
      { things: [{ kind: "door", name: "gateway?group.unmatched references" }] },
      () => undefined,
      "estate",
      "world"
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].scale).toBe("world");
    expect(rows[0].name).toBe("unmatched references");
    expect(rows[0].context).toBe("gateway");

    const css = fs.readFileSync(path.join(__dirname, "../styles/local.css"), "utf8");
    expect(css).toMatch(/\.pin-tray \.pin-tray-toggle:hover[\s\S]*?background:\s*var\(--ground-raised\);[\s\S]*?color:\s*var\(--text-strong\);/u);
    expect(css).toMatch(/\.empty-board-add-lot:hover[\s\S]*?background:\s*var\(--ground-raised\);[\s\S]*?color:\s*var\(--text-strong\);/u);
    expect(css).toContain(".view-container.portal-settled");
  });

  it("applies dynamic boardLabelOf counts for grouped unmatched stubs and hides Clear all when empty", () => {
    const heldList: HeldList = {
      things: [
        { kind: "door", name: "gateway?group.unmatched references" },
        { kind: "door", name: "gateway?group.unmatched references (E)" }
      ]
    };
    const rows = pinTrayRows(
      heldList,
      () => undefined,
      "estate",
      "world",
      held => {
        if ("name" in held && held.kind === "door") {
          return held.name.endsWith("(E)") ? "6 unmatched references (E)" : "18 unmatched references";
        }
        return undefined;
      }
    );
    expect(rows.map(r => r.name)).toEqual(["6 unmatched references (E)", "18 unmatched references"]);
    expect(rows.map(r => r.description)).toEqual([
      "6 unmatched references (E) on gateway",
      "18 unmatched references on gateway"
    ]);
    expect(rows.map(r => r.context)).toEqual(["gateway", "gateway"]);

    const source = fs.readFileSync(path.join(__dirname, "pin-tray.ts"), "utf8");
    expect(source).toContain("clear.hidden = true;");
    expect(source).toContain("clear.hidden = !hasClearable;");
    expect(source).toContain("if (!hasClearable && clear === document.activeElement)");
  });

  it("splits pin tray paths strictly after folder slashes and widens the panel to 390px", () => {
    expect(slashBreakSegments("")).toEqual([]);
    expect(slashBreakSegments("Directory")).toEqual(["Directory"]);
    expect(slashBreakSegments("Gateway/Controllers/PaymentsController.cs")).toEqual([
      "Gateway/",
      "Controllers/",
      "PaymentsController.cs"
    ]);
    expect(slashBreakSegments("src/app/")).toEqual(["src/", "app/"]);

    const css = fs.readFileSync(path.join(__dirname, "../styles/local.css"), "utf8");
    expect(css).toContain("min(390px, calc(100cqw - 36px))");
  });
});
