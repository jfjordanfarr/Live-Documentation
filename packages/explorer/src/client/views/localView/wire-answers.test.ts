/** The pinned answer must leave the selected reference and its two ports visible. */
import * as fs from "node:fs";
import * as path from "node:path";
import { expect, it } from "vitest";

import { panelBeside } from "../worldMap/layout";
import { disambiguatedWireFollowLabels, wireChoiceCopy, wireChoiceOptionLabel, wireFollowLabel, wirePanelRoom } from "./wire-answers";

const phone = { left: 12, top: 12, right: 378, bottom: 547 };
const size = { width: 366, height: 283.17 };

it("reserves the larger phone edge when selecting a member grows the answer past the wire", () => {
  const lane = { left: 141, right: 249, top: 275, bottom: 311 };
  expect(wirePanelRoom(phone, lane, { ...size, height: 170 })).toBe(phone);
  expect(wirePanelRoom(phone, lane, size)).toEqual({ ...phone, bottom: 275 });
  expect(wirePanelRoom(phone, { ...lane, top: 254, bottom: 290 }, size)).toEqual({ ...phone, top: 290 });
});

it("clears the whole long lane even when that puts the answer over other cards", () => {
  const desktop = { left: 12, right: 1528, top: 12, bottom: 800 };
  const lane = { left: 370, right: 1150, top: 200, bottom: 434 };
  const panel = { width: 496, height: 283.17 };
  const room = wirePanelRoom(desktop, lane, panel);
  expect(room).toBe(desktop);
  const result = panelBeside(lane, panel, room, [{ box: { ...room, top: lane.bottom }, weight: 4, priority: true }]);
  expect(result.top).toBeGreaterThanOrEqual(lane.bottom);
  expect(result.top + panel.height).toBeLessThanOrEqual(room.bottom);
});

it("keeps controls beside a tall lane if neither horizontal strip is usable", () => {
  const room = { ...phone, right: 720 };
  expect(wirePanelRoom(room, { left: 320, right: 456, top: 20, bottom: 537 }, size)).toEqual({ ...room, right: 320 });
});

it("uses plain destination-named actions and self-evident stepping labels with zero invented jargon", () => {
  const go = wireFollowLabel("Globals.cs", "PaymentsController.cs · Post → Globals.cs · PaymentsEnabled (Read)");
  expect(go.label).toBe("Go to Globals.cs");
  expect(go.ariaLabel).toContain("→ Globals.cs · PaymentsEnabled");
  expect(go.label).not.toMatch(/\bFollow\b/u);

  const bundled = wireChoiceCopy(4, -1);
  expect(bundled.allOption).toBe("All 4 references");
  expect(bundled.isolateLabel).toBe("One at a time");
  expect(bundled.showAllLabel).toBe("Show all");
  expect(bundled.prevAriaLabel).toBe("Previous connection");
  expect(bundled.nextAriaLabel).toBe("Next connection");
  expect(bundled.status).toBe("");
  expect(JSON.stringify(bundled)).not.toMatch(/\bGather\b/u);

  const isolated = wireChoiceCopy(4, 1);
  expect(isolated.status).toBe("2 of 4");
  expect(wireChoiceCopy(2, 1).status).toBe("2 of 2");
  expect(wireChoiceCopy(2, 1).status).not.toContain("remaining");
});

it("pins .wire-choices outside the scrollable .wire-detail container so phone controls never sit below the fold", () => {
  const ts = fs.readFileSync(path.join(__dirname, "wire-answers.ts"), "utf8");
  expect(ts).toContain('body.classList.add("wire-answers-body")');
  expect(ts).toContain('detail.className = "wire-detail"');
  expect(ts).toContain("detail.scrollTop = 0");

  const css = fs.readFileSync(path.join(__dirname, "../../styles/local.css"), "utf8");
  expect(css).toMatch(/\.wire-answer-content\.wire-answers-body\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column;[^}]*overflow:\s*hidden;/u);
  expect(css).toMatch(/\.wire-detail\s*\{[^}]*flex:\s*0 1 auto;[^}]*min-height:\s*0;[^}]*overflow-y:\s*auto;/u);
  expect(css).toMatch(/\.wire-choices\s*\{[^}]*flex:\s*0 0 auto;/u);
});

it("disambiguates multiple wire-panel buttons targeting the same file by symbol or relation kind", () => {
  const names = new Map([
    ["Portal/Models/PaymentRequestModel.cs", "PaymentRequestModel.cs"],
    ["Portal/App_Code/Globals.cs", "Globals.cs"]
  ]);
  const sameFileKinds = disambiguatedWireFollowLabels(
    [
      { from: "Portal/Controllers/PaymentsController.cs", to: "Portal/Models/PaymentRequestModel.cs", kind: "parameter", label: "PaymentRequestModel" },
      { from: "Portal/Controllers/PaymentsController.cs", to: "Portal/Models/PaymentRequestModel.cs", kind: "import", label: "PaymentRequestModel" }
    ],
    names,
    () => undefined
  );
  expect(sameFileKinds).toEqual([
    "Go to PaymentRequestModel.cs (parameter)",
    "Go to PaymentRequestModel.cs (import)"
  ]);

  const sameFileSymbols = disambiguatedWireFollowLabels(
    [
      { from: "a.cs", to: "Portal/App_Code/Globals.cs", toSymbol: "PaymentsEnabled", kind: "import", label: "PaymentsEnabled" },
      { from: "a.cs", to: "Portal/App_Code/Globals.cs", toSymbol: "AuditMode", kind: "import", label: "AuditMode" }
    ],
    names,
    (_file, slug) => slug
  );
  expect(sameFileSymbols).toEqual([
    "Go to Globals.cs · PaymentsEnabled",
    "Go to Globals.cs · AuditMode"
  ]);

  const distinctFiles = disambiguatedWireFollowLabels(
    [
      { from: "a.cs", to: "Portal/Models/PaymentRequestModel.cs", kind: "parameter", label: "PaymentRequestModel" },
      { from: "a.cs", to: "Portal/App_Code/Globals.cs", kind: "import", label: "Globals" }
    ],
    names,
    () => undefined
  );
  expect(distinctFiles).toEqual([
    "Go to PaymentRequestModel.cs",
    "Go to Globals.cs"
  ]);
});

it("aligns One at a time dropdown arrow direction with the header reading order and avoids dangling middle dots for Internals", () => {
  const names = new Map([
    ["Portal/Controllers/PaymentsController.cs", "PaymentsController.cs"],
    ["Portal/Models/PaymentRequestModel.cs", "PaymentRequestModel.cs"]
  ]);
  const rows: Record<string, string | undefined> = {
    "symbol-post": "Post",
    "symbol-paymentrequestmodel": "PaymentRequestModel",
    "symbol-internals": "Internals",
    "symbol-blank": "   ",
    "__internals__": "__internals__"
  };
  const rowNameOf = (_file: string, slug?: string): string | undefined => (slug ? rows[slug] : undefined);

  const paramLine = {
    from: "Portal/Controllers/PaymentsController.cs",
    fromSymbol: "symbol-post",
    to: "Portal/Models/PaymentRequestModel.cs",
    toSymbol: "symbol-paymentrequestmodel",
    kind: "parameter" as const,
    parameter: "request",
    label: "PaymentRequestModel"
  };
  const importLine = {
    from: "Portal/Controllers/PaymentsController.cs",
    to: "Portal/Models/PaymentRequestModel.cs",
    toSymbol: "symbol-paymentrequestmodel",
    kind: "import" as const,
    label: "PaymentRequestModel"
  };

  // Default offersFirst reading order: offers on left, uses on right, arrow pointing from consumer to provider.
  expect(wireChoiceOptionLabel(0, paramLine, names, rowNameOf, false)).toBe(
    "1. PaymentRequestModel.cs · PaymentRequestModel ← PaymentsController.cs · Post · request"
  );
  expect(wireChoiceOptionLabel(1, importLine, names, rowNameOf, false)).toBe(
    "2. PaymentRequestModel.cs · PaymentRequestModel ← PaymentsController.cs · import"
  );

  // Mirrored usesFirst reading order: uses on left, offers on right.
  expect(wireChoiceOptionLabel(0, paramLine, names, rowNameOf, true)).toBe(
    "1. PaymentsController.cs · Post → PaymentRequestModel.cs · PaymentRequestModel · request"
  );
  expect(wireChoiceOptionLabel(1, importLine, names, rowNameOf, true)).toBe(
    "2. PaymentsController.cs → PaymentRequestModel.cs · PaymentRequestModel · import"
  );

  // Explicit Internals / __internals__ / whitespace / missing slugs never emit dangling separators.
  for (const slug of [undefined, "symbol-internals", "__internals__", "symbol-blank"]) {
    for (const usesFirst of [false, true]) {
      const label = wireChoiceOptionLabel(1, { ...importLine, fromSymbol: slug }, names, rowNameOf, usesFirst);
      expect(label).not.toMatch(/·\s*[→←]|[→←]\s*·|·\s*·|·\s*$/u);
      expect(label).not.toContain("Internals");
      expect(label).not.toContain("__internals__");
    }
  }

  // Distinct line.label values (not duplicating toRow) remain visible for disambiguation.
  const qualified = wireChoiceOptionLabel(
    0,
    { ...importLine, toSymbol: undefined, label: "Portal.Models.PaymentRequestModel" },
    names,
    rowNameOf,
    false
  );
  expect(qualified).toBe("1. PaymentRequestModel.cs ← PaymentsController.cs · import · Portal.Models.PaymentRequestModel");
});
