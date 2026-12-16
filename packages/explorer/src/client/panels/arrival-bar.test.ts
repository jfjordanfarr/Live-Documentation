/**
 * Verifies `#arrival-bar` summary formatting, static mismatch-only vs. expandable disclosure modes,
 * inert `<bdi>` rendering with hard DOM element capping, recipient-side match choices, Escape focus
 * restoration, and explicit link-refusal presentation.
 */
import { afterEach, describe, expect, it } from "vitest";

import { createArrivalBar, formatArrivalSummary, MAX_ARRIVAL_DISPLAY_ITEMS } from "./arrival-bar";

class FakeClassList {
  private readonly tokens = new Set<string>();
  toggle(token: string, force?: boolean): boolean {
    const next = force ?? !this.tokens.has(token);
    if (next) this.tokens.add(token);
    else this.tokens.delete(token);
    return next;
  }
  contains(token: string): boolean {
    return this.tokens.has(token);
  }
}

class FakeNode {
  id = "";
  className = "";
  hidden = false;
  title = "";
  textContent = "";
  innerHTML = "";
  type = "";
  tagName: string;
  dataset: Record<string, string> = {};
  attrs = new Map<string, string>();
  children: FakeNode[] = [];
  parentNode: FakeNode | null = null;
  classList = new FakeClassList();
  listeners = new Map<string, Array<(event: unknown) => void>>();
  focused = false;

  constructor(tagName: string) {
    this.tagName = tagName.toUpperCase();
  }

  get isConnected(): boolean {
    return this.parentNode !== null;
  }

  append(...nodes: FakeNode[]): void {
    for (const node of nodes) {
      node.parentNode = this;
      this.children.push(node);
    }
  }

  after(...nodes: FakeNode[]): void {
    if (!this.parentNode) return;
    const index = this.parentNode.children.indexOf(this);
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i];
      node.parentNode = this.parentNode;
      this.parentNode.children.splice(index + 1 + i, 0, node);
    }
  }

  remove(): void {
    if (!this.parentNode) return;
    const index = this.parentNode.children.indexOf(this);
    if (index >= 0) this.parentNode.children.splice(index, 1);
    this.parentNode = null;
  }

  replaceChildren(...nodes: FakeNode[]): void {
    for (const child of this.children) child.parentNode = null;
    this.children = [];
    this.append(...nodes);
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
    if (name === "id") this.id = value;
    if (name === "class") this.className = value;
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }

  addEventListener(type: string, handler: (event: unknown) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(handler);
    this.listeners.set(type, list);
  }

  dispatch(type: string, event: unknown = {}): void {
    for (const handler of this.listeners.get(type) ?? []) handler(event);
  }

  focus(): void {
    this.focused = true;
    const doc = globalThis.document as unknown as { activeElement?: FakeNode | null } | undefined;
    if (doc) doc.activeElement = this;
  }

  contains(target: unknown): boolean {
    if (target === this) return true;
    return this.children.some(child => child.contains(target));
  }

  querySelectorAll(predicate: (node: FakeNode) => boolean): FakeNode[] {
    const hits: FakeNode[] = [];
    const visit = (node: FakeNode): void => {
      for (const child of node.children) {
        if (predicate(child)) hits.push(child);
        visit(child);
      }
    };
    visit(this);
    return hits;
  }
}

const originalDocument = globalThis.document;
const originalNode = globalThis.Node;

function installFakeDom() {
  const main = new FakeNode("main");
  const searchBar = new FakeNode("div");
  searchBar.id = "search-bar";
  const pathReport = new FakeNode("div");
  pathReport.id = "path-report";
  main.append(searchBar, pathReport);

  const docListeners = new Map<string, Array<(event: unknown) => void>>();
  const fakeDoc = {
    activeElement: null as FakeNode | null,
    createElement: (tag: string): FakeNode => new FakeNode(tag),
    addEventListener: (type: string, handler: (event: unknown) => void, opts?: { signal?: AbortSignal }): void => {
      const list = docListeners.get(type) ?? [];
      list.push(handler);
      docListeners.set(type, list);
      opts?.signal?.addEventListener("abort", () => {
        const remaining = (docListeners.get(type) ?? []).filter(fn => fn !== handler);
        docListeners.set(type, remaining);
      });
    },
    dispatch: (type: string, event: unknown): void => {
      for (const handler of docListeners.get(type) ?? []) handler(event);
    }
  };
  Object.defineProperty(globalThis, "document", { value: fakeDoc, configurable: true, writable: true });
  Object.defineProperty(globalThis, "Node", { value: FakeNode, configurable: true, writable: true });
  return { main, searchBar, pathReport, fakeDoc };
}

afterEach(() => {
  Object.defineProperty(globalThis, "document", { value: originalDocument, configurable: true, writable: true });
  Object.defineProperty(globalThis, "Node", { value: originalNode, configurable: true, writable: true });
});

describe("formatArrivalSummary", () => {
  it("hides when clear and omits zero-count categories", () => {
    expect(formatArrivalSummary(null).visible).toBe(false);
    expect(formatArrivalSummary({}).visible).toBe(false);
    expect(formatArrivalSummary({ scanMismatch: true })).toMatchObject({
      visible: true,
      hasDetails: false,
      totalIssues: 0,
      compactLabel: "Different scan",
      accessibleLabel: "Different scan"
    });
  });

  it("formats Astra's exact multi-part summary line and compact phone Details count", () => {
    const model = formatArrivalSummary({
      scanMismatch: true,
      notFound: ["a.ts", "b.ts"],
      ambiguous: [{ id: "1", asked: "Run", candidates: [] }],
      droppedSettings: 1
    });
    expect(model.visible).toBe(true);
    expect(model.hasDetails).toBe(true);
    expect(model.totalIssues).toBe(4);
    expect(model.parts.map(p => p.text)).toEqual([
      "Different scan",
      "2 not in this scan",
      "1 needs a choice",
      "1 setting skipped"
    ]);
    expect(model.compactLabel).toBe("Different scan \u00b7 Details (4)");
    expect(model.accessibleLabel).toBe("Different scan, 2 not in this scan, 1 needs a choice, 1 setting skipped");
  });

  it("short-circuits to a one-line refusal with zero detail counts", () => {
    const model = formatArrivalSummary({
      refusal: "This link uses an older format (v3) that this version does not open.",
      notFound: ["ignored.ts"]
    });
    expect(model.visible).toBe(true);
    expect(model.hasDetails).toBe(false);
    expect(model.refusal).toBe("This link uses an older format (v3) that this version does not open.");
  });
});

describe("createArrivalBar", () => {
  it("mounts between #search-bar and #path-report, caps 10,000 missing names as inert <bdi>, and restores focus on Escape", () => {
    const dom = installFakeDom();
    const announced: string[] = [];
    const chosen: Array<[string, string]> = [];
    let dismissed = 0;

    const bar = createArrivalBar({
      after: dom.searchBar as unknown as HTMLElement,
      announce: words => announced.push(words),
      onChooseMatch: (id, value) => chosen.push([id, value]),
      onDismiss: () => { dismissed += 1; }
    });

    // Mounted strictly between #search-bar and #path-report
    expect(dom.main.children.map(c => c.id)).toEqual(["search-bar", "arrival-bar", "path-report"]);
    expect(bar.element.hidden).toBe(true);

    // Mismatch alone renders static notice without disclosure button
    bar.sync({ scanMismatch: true });
    expect(bar.element.hidden).toBe(false);
    expect((bar.element as unknown as FakeNode).querySelectorAll(n => n.id === "arrival-bar-details-btn")).toHaveLength(0);
    expect(announced).toEqual(["Different scan"]);

    // 10,000 hostile missing names + ambiguous candidate + dropped settings
    const hostileNames = Array.from({ length: 10_000 }, (_, i) => i === 0 ? '<img src=x onerror="alert(1)">' : `missing-${i}.ts`);
    bar.sync({
      scanMismatch: true,
      notFound: hostileNames,
      ambiguous: [{
        id: "slot-0",
        asked: "src/Dup.cs#Run",
        candidates: [
          { label: "src/Dup.cs#Run(int)", value: "src/Dup.cs#Run(int)" },
          { label: "src/Dup.cs#Run(string)", value: "src/Dup.cs#Run(string)" }
        ]
      }],
      droppedSettings: 2
    });

    const root = bar.element as unknown as FakeNode;
    const detailsBtn = root.querySelectorAll(n => n.id === "arrival-bar-details-btn")[0];
    const popover = root.querySelectorAll(n => n.id === "arrival-bar-popover")[0];
    expect(detailsBtn).toBeDefined();
    expect(popover.hidden).toBe(true);

    // Clicking disclosure opens popover
    detailsBtn.dispatch("click");
    expect(popover.hidden).toBe(false);
    expect(detailsBtn.getAttribute("aria-expanded")).toBe("true");

    // Not-found list is capped at MAX_ARRIVAL_DISPLAY_ITEMS inert <bdi> nodes, zero HTML injection
    const notFoundSection = popover.querySelectorAll(n => n.dataset.arrivalSection === "not-found")[0];
    const bdiNodes = notFoundSection.querySelectorAll(n => n.tagName === "BDI");
    expect(bdiNodes).toHaveLength(MAX_ARRIVAL_DISPLAY_ITEMS);
    expect(bdiNodes[0].textContent).toBe('<img src=x onerror="alert(1)">');
    expect(bdiNodes[0].innerHTML).toBe("");
    const moreLine = notFoundSection.querySelectorAll(n => n.dataset.arrivalMore === "not-found")[0];
    expect(moreLine.textContent).toBe(`and ${(10_000 - MAX_ARRIVAL_DISPLAY_ITEMS).toLocaleString("en-US")} more`);

    // Ambiguous choice dispatches recipient-side candidate explicitly
    const choiceBtns = popover.querySelectorAll(n => n.className === "arrival-bar-choice-btn");
    expect(choiceBtns.map(b => b.textContent)).toEqual(["src/Dup.cs#Run(int)", "src/Dup.cs#Run(string)"]);
    choiceBtns[1].dispatch("click");
    expect(chosen).toEqual([["slot-0", "src/Dup.cs#Run(string)"]]);

    // Dropped settings section carries count only (never setting names)
    const droppedSection = popover.querySelectorAll(n => n.dataset.arrivalSection === "dropped-settings")[0];
    expect(droppedSection).toBeDefined();
    expect(droppedSection.querySelectorAll(n => n.className === "arrival-bar-note")[0].textContent).toContain("2 layout settings");

    // Escape folds popover and restores focus to #arrival-bar-details-btn
    choiceBtns[0].focus();
    let prevented = false;
    dom.fakeDoc.dispatch("keydown", {
      key: "Escape",
      preventDefault: () => { prevented = true; },
      stopPropagation: () => undefined
    });
    expect(prevented).toBe(true);
    expect(popover.hidden).toBe(true);
    expect(detailsBtn.getAttribute("aria-expanded")).toBe("false");
    expect(dom.fakeDoc.activeElement).toBe(detailsBtn);

    // Dismiss hides this visit's notice cleanly
    const dismissBtn = root.querySelectorAll(n => n.id === "arrival-bar-dismiss-btn")[0];
    dismissBtn.dispatch("click");
    expect(bar.element.hidden).toBe(true);
    expect(dismissed).toBe(1);

    bar.dispose();
    expect(dom.main.children.map(c => c.id)).toEqual(["search-bar", "path-report"]);
  });

  it("separates withheld valid destinations from missing names and avoids duplicate dead ambiguous buttons", () => {
    const dom = installFakeDom();
    const chosen: Array<[string, string]> = [];
    const bar = createArrivalBar({
      after: dom.searchBar as unknown as HTMLElement,
      announce: () => undefined,
      onChooseMatch: (id, value) => chosen.push([id, value])
    });

    const summary = formatArrivalSummary({
      scanMismatch: true,
      notFound: ["Missing/ColdLedger.ts#withdraw", "tools/Old.cs"],
      pathWithheld: ["Portal/App_Code/Globals.cs#PaymentsEnabled"],
      droppedSettings: 1
    });
    expect(summary.parts.map(p => p.text)).toEqual([
      "Different scan",
      "2 not in this scan",
      "1 path not opened",
      "1 setting skipped"
    ]);
    expect(summary.totalIssues).toBe(4);
    expect(summary.compactLabel).toBe("Different scan \u00b7 Details (4)");

    bar.sync({
      scanMismatch: true,
      notFound: ["Missing/ColdLedger.ts#withdraw", "tools/Old.cs"],
      pathWithheld: ["Portal/App_Code/Globals.cs#PaymentsEnabled"],
      ambiguous: [
        {
          id: "slot-distinct",
          asked: "src/Api.cs#Get",
          candidates: [
            { label: "src/Api.cs#Get(int)", value: "src/Api.cs#Get(int)" },
            { label: "src/Api.cs#Get(string)", value: "src/Api.cs#Get(string)" }
          ]
        },
        {
          id: "slot-dup",
          asked: "a.cs -> b.cs -> returns",
          candidates: [
            { label: "a.cs -> b.cs -> returns", value: "a.cs -> b.cs -> returns" },
            { label: "a.cs -> b.cs -> returns", value: "a.cs -> b.cs -> returns" }
          ]
        }
      ],
      droppedSettings: 1
    });

    const root = bar.element as unknown as FakeNode;
    const detailsBtn = root.querySelectorAll(n => n.id === "arrival-bar-details-btn")[0];
    const popover = root.querySelectorAll(n => n.id === "arrival-bar-popover")[0];
    detailsBtn.dispatch("click");

    // Missing section lists ONLY the 2 missing names, never the valid destination.
    const notFoundSection = popover.querySelectorAll(n => n.dataset.arrivalSection === "not-found")[0];
    expect(notFoundSection.querySelectorAll(n => n.tagName === "BDI").map(n => n.textContent)).toEqual([
      "Missing/ColdLedger.ts#withdraw",
      "tools/Old.cs"
    ]);

    // Path-withheld section lists the valid destination with its honest reason.
    const withheldSection = popover.querySelectorAll(n => n.dataset.arrivalSection === "path-withheld")[0];
    expect(withheldSection).toBeDefined();
    expect(withheldSection.querySelectorAll(n => n.className === "arrival-bar-note")[0].textContent).toBe(
      "Destination exists here, but its starting item is not in this scan."
    );
    expect(withheldSection.querySelectorAll(n => n.tagName === "BDI").map(n => n.textContent)).toEqual([
      "Portal/App_Code/Globals.cs#PaymentsEnabled"
    ]);

    // Distinct overloads get clickable buttons; duplicate identical matches render read-only text with zero buttons.
    const choiceBtns = popover.querySelectorAll(n => n.className === "arrival-bar-choice-btn");
    expect(choiceBtns.map(b => b.textContent)).toEqual(["src/Api.cs#Get(int)", "src/Api.cs#Get(string)"]);
    const indistNotes = popover.querySelectorAll(n => n.dataset.arrivalIndistinguishable === "true");
    expect(indistNotes).toHaveLength(1);
    expect(indistNotes[0].textContent).toBe("2 indistinguishable matches in this scan.");

    // Focus leaving the popover closes it cleanly without stealing focus back.
    dom.fakeDoc.dispatch("focusin", { target: dom.searchBar });
    expect(popover.hidden).toBe(true);
    expect(detailsBtn.focused).toBe(false);

    bar.dispose();
  });
});
