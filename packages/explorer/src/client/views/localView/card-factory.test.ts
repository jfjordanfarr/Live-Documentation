import { describe, expect, it } from "vitest";

import type { ExplorerNodePayload } from "../../../shared/types";
import {
  createJoinedCounts,
  createNodeCard,
  describeJoinedCounts,
  formatOpeningBadge,
  formatRuntimeEntryBadge,
  formatTestBadgeLabel,
  isSymbolDoorway,
  partitionRuntimeEntries,
  type CardContext
} from "./card-factory";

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

  it("formats runtime entries (command, program, declared) while excluding build-time module exports and partitioning symbol-matched entries", () => {
    expect(formatRuntimeEntryBadge([{ reason: "module" }])).toBeNull();
    expect(formatRuntimeEntryBadge(undefined)).toBeNull();

    expect(formatRuntimeEntryBadge([{ reason: "command", command: "live-docs:generate" }])).toEqual({
      primary: "CLI · live-docs:generate",
      extra: 0,
      extraLabel: "",
      tooltip: "Runtime entry:\nCLI command: live-docs:generate",
      kind: "command"
    });

    expect(formatRuntimeEntryBadge([
      { reason: "command", command: "e2e:bundles" },
      { reason: "command", command: "test:e2e" },
      { reason: "module" }
    ])).toEqual({
      primary: "CLI · e2e:bundles",
      extra: 1,
      extraLabel: "+1 more",
      tooltip: "Runtime entries (2):\nCLI command: e2e:bundles\nCLI command: test:e2e",
      kind: "command"
    });

    expect(formatRuntimeEntryBadge([{ reason: "declared" }])).toEqual({
      primary: "Entry",
      extra: 0,
      extraLabel: "",
      tooltip: "Runtime entry:\nDeclared runtime entry",
      kind: "declared"
    });

    expect(formatRuntimeEntryBadge([{ reason: "program", symbol: "main" }], true)).toEqual({
      primary: "program",
      extra: 0,
      extraLabel: "",
      tooltip: "Runtime entry:\nProgram entry (main)",
      kind: "program"
    });

    const partitioned = partitionRuntimeEntries({
      publicSymbols: ["PlSqlEmitter", "main"],
      entries: [
        { reason: "program", symbol: "main" },
        { reason: "command", command: "oracle:plsql" },
        { reason: "module" }
      ]
    });
    expect([...partitioned.bySymbol.keys()]).toEqual(["main"]);
    expect(partitioned.fileLevel).toEqual([{ reason: "command", command: "oracle:plsql" }]);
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

describe("unsupported and partly-read 2D card rendering", () => {
  class FakeDomElement {
    className = "";
    type = "";
    title = "";
    innerHTML = "";
    tabIndex = 0;
    dataset: Record<string, string> = {};
    children: Array<FakeDomElement | string> = [];
    attrs = new Map<string, string>();
    constructor(public tagName: string) {}
    get classList() {
      const classes = (): string[] => this.className.split(/\s+/u).filter(Boolean);
      const write = (list: string[]): void => { this.className = list.join(" "); };
      return {
        add: (...names: string[]) => {
          const set = new Set(classes());
          for (const n of names) set.add(n);
          write([...set]);
        },
        toggle: (name: string, force?: boolean) => {
          const set = new Set(classes());
          const on = force ?? !set.has(name);
          if (on) set.add(name);
          else set.delete(name);
          write([...set]);
          return on;
        },
        contains: (name: string) => classes().includes(name)
      };
    }
    setAttribute(name: string, value: string): void { this.attrs.set(name, value); }
    getAttribute(name: string): string | null { return this.attrs.get(name) ?? null; }
    append(...nodes: Array<FakeDomElement | string>): void { this.children.push(...nodes); }
    replaceChildren(...nodes: Array<FakeDomElement | string>): void { this.children = [...nodes]; }
    appendChild<T extends FakeDomElement | string>(node: T): T { this.children.push(node); return node; }
    addEventListener(): void {}
    get textContent(): string {
      return this.children.map(child => (typeof child === "string" ? child : child.textContent)).join("");
    }
    set textContent(value: string) { this.children = [value]; }
    findAll(predicate: (el: FakeDomElement) => boolean): FakeDomElement[] {
      const out: FakeDomElement[] = [];
      if (predicate(this)) out.push(this);
      for (const child of this.children) {
        if (child instanceof FakeDomElement) out.push(...child.findAll(predicate));
      }
      return out;
    }
  }

  function buildCard(node: ExplorerNodePayload): FakeDomElement {
    const prev = globalThis.document;
    (globalThis as unknown as {
      document: { createElement(tag: string): FakeDomElement; createTextNode(text: string): string };
    }).document = {
      createElement: (tag: string) => new FakeDomElement(tag),
      createTextNode: (text: string) => text
    };
    const context: CardContext = {
      presentation: () => ({
        subject: false,
        retained: false,
        filePinned: false,
        expanded: false,
        showTests: false,
        symbolOrder: "appearance",
        testBacking: [],
        docBacking: [],
        isPinned: () => false,
        isDirectlyPinned: () => false
      }),
      registerAnchor: () => {},
      closeNode: () => {},
      unpinNode: () => {},
      openDirectory: () => {},
      recenterNode: () => {},
      togglePinnedSymbol: () => {},
      inspectNode: () => {},
      readNode: () => {},
      showNodeActions: () => {},
      showDirectoryActions: () => {},
      highlightSymbolConnections: () => {},
      clearSymbolHighlight: () => {},
      focusTypeTarget: () => {}
    };
    try {
      return createNodeCard(context, node, "center") as unknown as FakeDomElement;
    } finally {
      (globalThis as unknown as { document: Document }).document = prev;
    }
  }

  const baseNode = (overrides: Partial<ExplorerNodePayload>): ExplorerNodePayload => ({
    id: "App/LineSeparatorDirective.cs",
    name: "LineSeparatorDirective.cs",
    codePath: "App/LineSeparatorDirective.cs",
    codeRelativePath: "App/LineSeparatorDirective.cs",
    docPath: ".mdmd/layer-4/App/LineSeparatorDirective.cs.mdmd.md",
    docRelativePath: ".mdmd/layer-4/App/LineSeparatorDirective.cs.mdmd.md",
    archetype: "unsupported",
    dependencies: [],
    dependents: [],
    missingDependencies: [],
    publicSymbols: [],
    ...overrides
  });

  it("renders a crisp parse-error note while preserving validly parsed symbols and Internals on partly-read cards", () => {
    const card = buildCard(baseNode({
      unreadLines: "12",
      publicSymbols: ["LineSeparatorDirective", "Run"]
    }));
    expect(card.classList.contains("local-file-unsupported")).toBe(true);
    const notes = card.findAll(el => el.classList.contains("local-unsupported"));
    expect(notes).toHaveLength(1);
    expect(notes[0].classList.contains("local-parse-error")).toBe(true);
    expect(notes[0].getAttribute("role")).toBe("note");
    expect(notes[0].textContent).toBe("Parse error · line 12");
    expect(notes[0].title).toBe("Parse error on line 12: symbols and connections from unread lines may be missing.");
    expect(notes[0].getAttribute("aria-label")).toBe(notes[0].title);
    expect(card.textContent).not.toContain("Not supported yet");
    expect(card.textContent).not.toContain("No public symbols");
    const rows = card.findAll(el => el.classList.contains("symbol-row")).map(el => el.dataset.symbol);
    expect(rows).toEqual(["LineSeparatorDirective", "Run", "__internals__"]);
  });

  it("renders a whole-file parse-error note without Not supported yet or No public symbols", () => {
    const card = buildCard(baseNode({
      id: "settings/broken.json",
      name: "broken.json",
      codePath: "settings/broken.json",
      codeRelativePath: "settings/broken.json",
      unreadLines: "1-3 (the whole file)"
    }));
    expect(card.classList.contains("local-file-unsupported")).toBe(true);
    const notes = card.findAll(el => el.classList.contains("local-parse-error"));
    expect(notes).toHaveLength(1);
    expect(notes[0].textContent).toBe("Parse error · lines 1-3 (the whole file)");
    expect(notes[0].title).toBe("Parse error: Live Documentation could not read lines 1-3 (the whole file).");
    expect(card.textContent).not.toContain("Not supported yet");
    expect(card.textContent).not.toContain("No public symbols");
  });

  it("strips grammar-escape suffixes on unique parenthesized symbol labels while keeping disambiguation on collisions", () => {
    const card = buildCard(baseNode({
      id: ".mdmd/layer-3/explorer-2d-local-map.mdmd.md",
      name: "explorer-2d-local-map.mdmd.md",
      archetype: "document",
      publicSymbols: [
        "1. Modes: Structure and Flow (Including on Pinned Files) (heading)",
        "2. Layered Layout Pipeline (Flow) (heading)",
        "Overview (heading overload 1)",
        "Overview (heading overload 2)",
        "Walk (interface)",
        "walk (function)"
      ]
    }));
    const rows = card.findAll(el => el.classList.contains("symbol-row") && el.dataset.symbol !== "__internals__");
    expect(rows.map(el => el.dataset.symbol)).toEqual([
      "1. Modes: Structure and Flow (Including on Pinned Files) (heading)",
      "2. Layered Layout Pipeline (Flow) (heading)",
      "Overview (heading overload 1)",
      "Overview (heading overload 2)",
      "Walk (interface)",
      "walk (function)"
    ]);
    const labels = rows.map(row => row.findAll(el => el.classList.contains("symbol-label-text"))[0]?.textContent);
    expect(labels).toEqual([
      "1. Modes: Structure and Flow (Including on Pinned Files)",
      "2. Layered Layout Pipeline (Flow)",
      "Overview (heading overload 1)",
      "Overview (heading overload 2)",
      "Walk (interface)",
      "walk (function)"
    ]);
  });

  it("keeps plain Not supported yet wording for files with no reader and renders them compactly without Internals", () => {
    const card = buildCard(baseNode({
      id: ".github/workflows/ci.yml",
      name: "ci.yml",
      codePath: ".github/workflows/ci.yml",
      codeRelativePath: ".github/workflows/ci.yml"
    }));
    expect(card.classList.contains("local-file-unsupported")).toBe(true);
    expect(card.classList.contains("local-file-unsupported--compact")).toBe(true);
    expect(card.findAll(el => el.classList.contains("symbol-row"))).toHaveLength(0);
    expect(card.findAll(el => el.classList.contains("hub"))).toHaveLength(2);
    const notes = card.findAll(el => el.classList.contains("local-unsupported"));
    expect(notes).toHaveLength(1);
    expect(notes[0].classList.contains("local-parse-error")).toBe(false);
    expect(notes[0].textContent).toBe("Not supported yet");
    expect(notes[0].title).toBe("Live Documentation cannot read .yml files yet.");
    expect(notes[0].getAttribute("aria-label")).toBe("Not supported yet. Live Documentation cannot read .yml files yet.");
  });

  it("disambiguates test-backing badges with the parent folder when colliding or generic while keeping unique filenames compact", () => {
    // tests/tsconfig.json backing root tsconfig.base.json must never render bare "tsconfig.json".
    expect(formatTestBadgeLabel(
      { name: "tsconfig.json", codeRelativePath: "tests/tsconfig.json" },
      false
    )).toBe("tests/tsconfig.json");
    // Unique test in same or another directory keeps its compact bare name.
    expect(formatTestBadgeLabel(
      { name: "card-factory.test.ts", codeRelativePath: "packages/explorer/src/client/views/localView/card-factory.test.ts" },
      false
    )).toBe("card-factory.test.ts");
    expect(formatTestBadgeLabel(
      { name: "local-map.spec.ts", codeRelativePath: "tests/e2e/local-map.spec.ts" },
      false
    )).toBe("local-map.spec.ts");
    // Test whose bare name collides elsewhere in the graph includes its immediate parent folder.
    expect(formatTestBadgeLabel(
      { name: "utils.test.ts", codeRelativePath: "packages/a/src/utils.test.ts" },
      true
    )).toBe("src/utils.test.ts");
    // Generic config file always includes its parent folder even without a detected collision.
    expect(formatTestBadgeLabel(
      { name: "tsconfig.json", codeRelativePath: "tests/tsconfig.json" },
      false
    )).toBe("tests/tsconfig.json");
  });

  it("omits card-face book buttons on both code and related-doc cards (2026-12-10 Option A)", () => {
    const codeCard = buildCard(baseNode({
      id: "src/app.ts",
      name: "app.ts",
      codePath: "src/app.ts",
      codeRelativePath: "src/app.ts",
      archetype: "implementation",
      publicSymbols: ["run"]
    }));
    const docCard = buildCard(baseNode({
      id: "related:README.md",
      name: "README.md",
      codePath: "README.md",
      codeRelativePath: "README.md",
      docPath: "README.md",
      docRelativePath: "README.md",
      archetype: "related-doc",
      publicSymbols: []
    }));
    for (const card of [codeCard, docCard]) {
      expect(card.findAll(el => el.classList.contains("local-file-read"))).toHaveLength(0);
      expect(card.findAll(el => el.classList.contains("local-symbol-read"))).toHaveLength(0);
      expect(card.findAll(el => el.classList.contains("local-file-more"))).toHaveLength(1);
    }
  });
});
