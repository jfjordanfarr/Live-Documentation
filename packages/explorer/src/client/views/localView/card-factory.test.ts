import { describe, expect, it } from "vitest";

import { createJoinedCounts, describeJoinedCounts, formatOpeningBadge, isSymbolDoorway } from "./card-factory";

describe("doorway symbol predicate and badge formatting", () => {
  it("marks symbols with attached openings or OPENING_KINDS as doorways, never shared contracts without openings", () => {
    expect(isSymbolDoorway({ kind: "method", openings: [{ name: "POST api/payments", kind: "route" }] })).toBe(true);
    expect(isSymbolDoorway({ kind: "class", openings: [{ name: "{http://estate.example/payments/hub}IPaymentHub", kind: "service-contract" }] })).toBe(true);
    expect(isSymbolDoorway({ kind: "procedure" })).toBe(true);
    expect(isSymbolDoorway({ kind: "table" })).toBe(true);
    expect(isSymbolDoorway({ kind: "view" })).toBe(true);
    expect(isSymbolDoorway({ kind: "route" })).toBe(true);

    // Shared-library [ServiceContract] interface declares a contract without serving it: NOT a doorway!
    expect(isSymbolDoorway({ kind: "interface" })).toBe(false);
    expect(isSymbolDoorway({ kind: "interface", openings: [] })).toBe(false);
    expect(isSymbolDoorway({ kind: "method" })).toBe(false);
    expect(isSymbolDoorway(undefined)).toBe(false);
  });

  it("formats single routes, multi-route symbols, SOAP service contracts, and SQL objects cleanly", () => {
    const singleRoute = formatOpeningBadge({
      kind: "method",
      openings: [{ name: "POST api/payments", kind: "route" }]
    });
    expect(singleRoute).toEqual({
      primary: "POST api/payments",
      extra: 0,
      extraLabel: "",
      tooltip: "Serves external opening:\nPOST api/payments (route)",
      kind: "route"
    });

    const multiRoute = formatOpeningBadge({
      kind: "method",
      openings: [
        { name: "GET alive", kind: "route" },
        { name: "HEAD alive", kind: "route" },
        { name: "GET healthz", kind: "route" }
      ]
    });
    expect(multiRoute).toEqual({
      primary: "GET alive",
      extra: 2,
      extraLabel: "+2 routes",
      tooltip: "Serves 3 external openings:\nGET alive (route)\nHEAD alive (route)\nGET healthz (route)",
      kind: "route"
    });

    const soap = formatOpeningBadge({
      kind: "class",
      openings: [{ name: "{http://estate.example/payments/hub}IPaymentHub", kind: "service-contract" }]
    });
    expect(soap).toEqual({
      primary: "IPaymentHub",
      extra: 0,
      extraLabel: "",
      tooltip: "Serves external opening:\n{http://estate.example/payments/hub}IPaymentHub (service-contract)",
      kind: "service-contract"
    });

    const proc = formatOpeningBadge({ kind: "procedure" });
    expect(proc).toEqual({
      primary: "procedure",
      extra: 0,
      extraLabel: "",
      tooltip: "External procedure opening",
      kind: "procedure"
    });

    expect(formatOpeningBadge({ kind: "interface" })).toBeNull();
  });
});

describe("folder connected-files wording", () => {
  it("produces self-evident Show and Fold labels for single-sided and bidirectional folders", () => {
    expect(describeJoinedCounts("src/app", { users: 100, used: 0 }, false)).toEqual({
      total: 100,
      shortLabel: "Show 100 connected",
      fullLabel: "Show 100 connected: 100 files that use the pinned files in src/app"
    });
    expect(describeJoinedCounts("src/internationalization", { users: 1, used: 0 }, true)).toEqual({
      total: 1,
      shortLabel: "Fold connected (1)",
      fullLabel: "Fold connected (1): collapse 1 file that uses the pinned files in src/internationalization"
    });
    expect(describeJoinedCounts("src/other", { users: 69, used: 15 }, false)).toEqual({
      total: 84,
      shortLabel: "Show 84 connected",
      fullLabel: "Show 84 connected: 15 files that the pinned files use and 69 files that use the pinned files in src/other"
    });
  });

  it("renders space-separated textContent in Show/Fold pills without concatenating digits or words", () => {
    // Minimal DOM stub so createJoinedCounts can run in Node without jsdom.
    class FakeElement {
      className = "";
      type = "";
      title = "";
      innerHTML = "";
      children: Array<FakeElement | string> = [];
      attrs = new Map<string, string>();
      constructor(public tagName: string) {}
      setAttribute(name: string, value: string): void { this.attrs.set(name, value); }
      append(...nodes: Array<FakeElement | string>): void { this.children.push(...nodes); }
      addEventListener(): void {}
      get textContent(): string {
        return this.children.map(child => (typeof child === "string" ? child : child.textContent)).join("");
      }
      set textContent(value: string) { this.children = [value]; }
    }
    const prev = globalThis.document;
    (globalThis as unknown as { document: { createElement(tag: string): FakeElement } }).document = {
      createElement: (tag: string) => new FakeElement(tag)
    };
    try {
      const single = createJoinedCounts({ path: "src/cli", joined: { users: 2, used: 0 }, onToggle: () => {} });
      expect(single.textContent).toBe("Show 2 connected");
      const openMore = createJoinedCounts({ path: "src/commands", joined: { users: 49, used: 0 }, alreadyOpen: true, onToggle: () => {} });
      expect(openMore.textContent).toBe("Show 49 more connected");
      const both = createJoinedCounts({ path: "src/other", joined: { users: 69, used: 15 }, onToggle: () => {} });
      expect(both.textContent).toBe("Show 15 69 connected");
      const folded = createJoinedCounts({ path: "src/cli", joined: { users: 2, used: 0 }, fold: true, onToggle: () => {} });
      expect(folded.textContent).toBe("Fold 2 connected");
    } finally {
      (globalThis as unknown as { document: Document }).document = prev;
    }
  });
});
