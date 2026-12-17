import { afterEach, describe, expect, it, vi } from "vitest";

import type { ExplorerNodePayload } from "../../shared/types";
import { packLink } from "../persistence/link-format";
import { encodeViewCode } from "../persistence/view-code";
import { destinationScope, searchIndexOf, type SearchHit } from "./graph-search";
import { isSearchShortcut, recognizeSharedViewInput } from "./search-bar";
import { createSearchField, isDroppedSearchFocus, restoreSearchFocus, searchStatusAnnouncement, symbolOptionLabel } from "./search-field";

const sampleCompressed = packLink({
  ask: { held: ["system:explorer"] },
  start: { picture: "world" },
  look: { connections: { world: false } }
});

describe("recognizeSharedViewInput", () => {
  it("recognizes valid ld: view codes and Live Docs ?s= / #s= links", () => {
    expect(recognizeSharedViewInput(encodeViewCode(sampleCompressed))).toBe(sampleCompressed);
    expect(recognizeSharedViewInput(`  LD:${sampleCompressed}  `)).toBe(sampleCompressed);
    expect(recognizeSharedViewInput(`https://docs.example.com/explorer/?s=${sampleCompressed}`)).toBe(sampleCompressed);
    expect(recognizeSharedViewInput(`https://contoso.sharepoint.com/map.html?csf=1&web=1#s=${sampleCompressed}`)).toBe(sampleCompressed);
    expect(recognizeSharedViewInput(`map.html?web=1&s=${sampleCompressed}`)).toBe(sampleCompressed);
    expect(recognizeSharedViewInput(`#?s=${sampleCompressed}`)).toBe(sampleCompressed);
    expect(recognizeSharedViewInput(sampleCompressed)).toBe(sampleCompressed);
  });

  it("never triggers on ordinary file, directory, or symbol searches or invalid codes", () => {
    const ordinaryQueries = [
      "",
      "   ",
      "index",
      "index.ts",
      "search-bar",
      "packages/explorer/src/client/index.ts",
      "createSearchBar",
      "ld:",
      "ld:not-a-snapshot",
      "https://example.com/?s=not-a-snapshot",
      "https://example.com/docs#section-2"
    ];
    for (const query of ordinaryQueries) {
      expect(recognizeSharedViewInput(query), query).toBeNull();
    }
  });

  it("respects a custom validateSharedCode predicate", () => {
    const onlyKnown = (code: string): boolean => code === sampleCompressed;
    expect(recognizeSharedViewInput(`ld:${sampleCompressed}`, onlyKnown)).toBe(sampleCompressed);
    const other = packLink({ ask: { subject: "other.ts" }, start: { picture: "cards" } });
    expect(recognizeSharedViewInput(`ld:${other}`, onlyKnown)).toBeNull();
  });
});

describe("isSearchShortcut", () => {
  const key = (overrides: Partial<{ key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; target: EventTarget | null }>) => ({
    key: "",
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    target: null,
    ...overrides
  });

  it("matches Ctrl+K, Meta+K (regardless of Caps Lock), and / outside editable fields", () => {
    expect(isSearchShortcut(key({ key: "k", ctrlKey: true }))).toBe(true);
    expect(isSearchShortcut(key({ key: "K", ctrlKey: true }))).toBe(true);
    expect(isSearchShortcut(key({ key: "k", metaKey: true }))).toBe(true);
    expect(isSearchShortcut(key({ key: "K", metaKey: true }))).toBe(true);
    expect(isSearchShortcut(key({ key: "/", target: { tagName: "BODY" } as unknown as EventTarget }))).toBe(true);
    expect(isSearchShortcut(key({ key: "/", target: { tagName: "BUTTON" } as unknown as EventTarget }))).toBe(true);
  });

  it("leaves Ctrl+P and Meta+P completely free for native browser Print", () => {
    expect(isSearchShortcut(key({ key: "p", ctrlKey: true }))).toBe(false);
    expect(isSearchShortcut(key({ key: "P", ctrlKey: true }))).toBe(false);
    expect(isSearchShortcut(key({ key: "p", metaKey: true }))).toBe(false);
    expect(isSearchShortcut(key({ key: "P", metaKey: true }))).toBe(false);
  });

  it("never steals / from inputs, textareas, selects, contenteditable elements, or modified chords", () => {
    expect(isSearchShortcut(key({ key: "/", target: { tagName: "INPUT" } as unknown as EventTarget }))).toBe(false);
    expect(isSearchShortcut(key({ key: "/", target: { tagName: "TEXTAREA" } as unknown as EventTarget }))).toBe(false);
    expect(isSearchShortcut(key({ key: "/", target: { tagName: "SELECT" } as unknown as EventTarget }))).toBe(false);
    expect(isSearchShortcut(key({ key: "/", target: { tagName: "DIV", isContentEditable: true } as unknown as EventTarget }))).toBe(false);
    expect(isSearchShortcut(key({ key: "/", ctrlKey: true }))).toBe(false);
    expect(isSearchShortcut(key({ key: "k", ctrlKey: true, altKey: true }))).toBe(false);
  });
});

describe("restoreSearchFocus", () => {
  const originalDocument = globalThis.document;
  const originalHTMLElement = globalThis.HTMLElement;

  afterEach(() => {
    if (originalDocument === undefined) delete (globalThis as { document?: Document }).document;
    else globalThis.document = originalDocument;
    if (originalHTMLElement === undefined) delete (globalThis as { HTMLElement?: typeof HTMLElement }).HTMLElement;
    else globalThis.HTMLElement = originalHTMLElement;
  });

  it("returns focus to the prior connected control, skips hidden/body targets, and falls back instead of dropping to body", () => {
    class FakeElement {
      isConnected = true;
      hiddenAncestor = false;
      focused = 0;
      blurred = 0;
      attrs = new Map<string, string>();
      setAttribute(name: string, value: string): void { this.attrs.set(name, value); }
      getAttribute(name: string): string | null { return this.attrs.get(name) ?? null; }
      removeAttribute(name: string): void { this.attrs.delete(name); }
      addEventListener(): void {}
      focus(): void {
        this.focused += 1;
        doc.activeElement = this;
      }
      blur(): void {
        this.blurred += 1;
        doc.activeElement = body;
      }
      closest(selector: string): Element | null {
        if (this.hiddenAncestor && selector.includes("[hidden]")) return this as unknown as Element;
        return null;
      }
    }
    const body = new FakeElement();
    const docEl = new FakeElement();
    const input = new FakeElement();
    const prior = new FakeElement();
    const hiddenPrior = new FakeElement();
    hiddenPrior.hiddenAncestor = true;
    const fallback = new FakeElement();
    const doc = {
      body,
      documentElement: docEl,
      activeElement: input,
      querySelector: ((_selector: string) => fallback) as (selector: string) => FakeElement
    };
    globalThis.HTMLElement = FakeElement as unknown as typeof HTMLElement;
    globalThis.document = doc as unknown as Document;

    restoreSearchFocus(input as unknown as HTMLInputElement, prior as unknown as HTMLElement);
    expect(doc.activeElement).toBe(prior);

    doc.activeElement = input;
    restoreSearchFocus(input as unknown as HTMLInputElement, hiddenPrior as unknown as HTMLElement);
    expect(doc.activeElement).toBe(fallback);
    expect(fallback.getAttribute("data-focus-programmatic")).toBe("true");

    doc.activeElement = input;
    restoreSearchFocus(input as unknown as HTMLInputElement, body as unknown as HTMLElement);
    expect(doc.activeElement).toBe(fallback);

    // When the active breadcrumb is hidden, default fallback skips it and lands on `#knowledge-center-btn`.
    const hiddenCrumb = new FakeElement();
    hiddenCrumb.hiddenAncestor = true;
    const kcBtn = new FakeElement();
    doc.querySelector = (selector: string) => (selector === "#knowledge-center-btn" ? kcBtn : hiddenCrumb);
    doc.activeElement = input;
    restoreSearchFocus(input as unknown as HTMLInputElement, null);
    expect(doc.activeElement).toBe(kcBtn);
    expect(isDroppedSearchFocus(input as unknown as HTMLInputElement)).toBe(false);
    doc.activeElement = body;
    expect(isDroppedSearchFocus(input as unknown as HTMLInputElement)).toBe(true);
    doc.activeElement = input;
    expect(isDroppedSearchFocus(input as unknown as HTMLInputElement)).toBe(true);
  });
});

describe("symbolOptionLabel and searchStatusAnnouncement", () => {
  it("disambiguates duplicate symbol names with visible opening context, file, directory, and apart badge", () => {
    const gateway = { id: "Gateway/Controllers/PaymentsController.cs", name: "PaymentsController.cs", codeRelativePath: "Gateway/Controllers/PaymentsController.cs" };
    const portal = { id: "Portal/Controllers/PaymentsController.cs", name: "PaymentsController.cs", codeRelativePath: "Portal/Controllers/PaymentsController.cs" };
    const root = { id: "README.md", name: "README.md", codeRelativePath: "README.md" };

    expect(symbolOptionLabel("Post", gateway)).toBe("Post · PaymentsController.cs (Gateway/Controllers)");
    expect(symbolOptionLabel("Post", portal)).toBe("Post · PaymentsController.cs (Portal/Controllers)");
    expect(symbolOptionLabel("Post", gateway, "POST api/payments")).toBe("Post · POST api/payments · PaymentsController.cs (Gateway/Controllers)");
    expect(symbolOptionLabel("Post", gateway, "POST api/payments", true)).toBe("Post · POST api/payments · Gateway/Controllers/PaymentsController.cs");
    expect(symbolOptionLabel("Post", gateway, undefined, false, "no path")).toBe("Post · PaymentsController.cs (Gateway/Controllers) · no path");
    expect(symbolOptionLabel("Intro", root)).toBe("Intro · README.md");
  });

  it("announces empty and apart-only results once and clears when offered rows exist", () => {
    expect(searchStatusAnnouncement(0, null)).toBe("Nothing found");
    expect(searchStatusAnnouncement(0, "2 files match, but no path connects them")).toBe("2 files match, but no path connects them");
    expect(searchStatusAnnouncement(3, "2 more files match, but no path connects them")).toBeNull();
    expect(searchStatusAnnouncement(1, null)).toBeNull();
  });
});

describe("createSearchField accessibility, announcements, and focus handoff", () => {
  const originalDocument = globalThis.document;
  const originalHTMLElement = globalThis.HTMLElement;
  const originalElement = globalThis.Element;
  const originalNode = globalThis.Node;

  afterEach(() => {
    vi.useRealTimers();
    if (originalDocument === undefined) delete (globalThis as { document?: Document }).document;
    else globalThis.document = originalDocument;
    if (originalHTMLElement === undefined) delete (globalThis as { HTMLElement?: typeof HTMLElement }).HTMLElement;
    else globalThis.HTMLElement = originalHTMLElement;
    if (originalElement === undefined) delete (globalThis as { Element?: typeof Element }).Element;
    else globalThis.Element = originalElement;
    if (originalNode === undefined) delete (globalThis as { Node?: typeof Node }).Node;
    else globalThis.Node = originalNode;
  });

  it("groups options with role=group, disambiguates symbol aria-labels, announces apart-only matches, and avoids dropping focus to body", () => {
    vi.useFakeTimers();
    type Listener = (event: Record<string, unknown>) => void;
    class FakeNode {
      id = "";
      hidden = false;
      value = "";
      textContent = "";
      innerHTML = "";
      isConnected = true;
      scrollTop = 0;
      clientHeight = 100;
      scrollHeight = 100;
      dataset: Record<string, string> = {};
      attrs = new Map<string, string>();
      classes = new Set<string>();
      listeners = new Map<string, Listener[]>();
      rows: FakeNode[] = [];
      classList = {
        toggle: (name: string, on: boolean) => { if (on) this.classes.add(name); else this.classes.delete(name); }
      };
      setAttribute(name: string, value: string): void { this.attrs.set(name, value); }
      getAttribute(name: string): string | null { return this.attrs.get(name) ?? null; }
      removeAttribute(name: string): void { this.attrs.delete(name); }
      addEventListener(type: string, fn: Listener): void {
        this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
      }
      dispatch(type: string, event: Record<string, unknown> = {}): void {
        for (const fn of this.listeners.get(type) ?? []) fn({ preventDefault() {}, ...event });
      }
      focus(): void { doc.activeElement = this; }
      blur(): void { if (doc.activeElement === this) doc.activeElement = body; }
      select(): void {}
      scrollIntoView(): void {}
      contains(target: unknown): boolean { return target === this || this.rows.includes(target as FakeNode); }
      closest(): Element | null { return null; }
      querySelectorAll(selector: string): FakeNode[] {
        if (selector === ".search-row") {
          const count = (this.innerHTML.match(/class="search-row\b/gu) ?? []).length;
          if (this.rows.length !== count) this.rows = Array.from({ length: count }, () => new FakeNode());
          return this.rows;
        }
        return [];
      }
    }
    const body = new FakeNode();
    const docEl = new FakeNode();
    const input = new FakeNode();
    const results = new FakeNode();
    results.id = "search-destination-results";
    const pageStatus = new FakeNode();
    const crumb = new FakeNode();
    const explicitTarget = new FakeNode();
    const doc = {
      body,
      documentElement: docEl,
      activeElement: body as FakeNode,
      getElementById: (id: string) => (id === "page-status" ? pageStatus : null),
      querySelector: (selector: string) => (selector.includes("aria-current") ? crumb : null)
    };
    globalThis.Element = FakeNode as unknown as typeof Element;
    globalThis.Node = FakeNode as unknown as typeof Node;
    globalThis.HTMLElement = FakeNode as unknown as typeof HTMLElement;
    globalThis.document = doc as unknown as Document;

    const nodes: ExplorerNodePayload[] = [
      {
        id: "Gateway/Controllers/PaymentsController.cs",
        name: "PaymentsController.cs",
        codePath: "Gateway/Controllers/PaymentsController.cs",
        codeRelativePath: "Gateway/Controllers/PaymentsController.cs",
        archetype: "implementation",
        dependencies: [],
        dependents: [],
        missingDependencies: [],
        publicSymbols: ["Post"],
        publicSymbolsExtended: [{ name: "Post", kind: "method", openings: [{ name: "POST api/payments", kind: "route" }] }]
      },
      {
        id: "Portal/Web.config",
        name: "Web.config",
        codePath: "Portal/Web.config",
        codeRelativePath: "Portal/Web.config",
        archetype: "configuration",
        dependencies: [],
        dependents: [],
        missingDependencies: [],
        publicSymbols: ["Portal.PaymentsEnabled"]
      }
    ];
    const scope = destinationScope(searchIndexOf(nodes), {
      forward: new Map([["Gateway/Controllers/PaymentsController.cs", 2]]),
      reverse: new Map()
    });
    let moveFocusOnChoose = false;
    const chosen: SearchHit[] = [];
    const field = createSearchField({
      input: input as unknown as HTMLInputElement,
      results: results as unknown as HTMLElement,
      scope: () => scope,
      onChoose: hit => {
        chosen.push(hit);
        if (moveFocusOnChoose) explicitTarget.focus();
      }
    });

    // Offered route match: renders role=group, aria-labelledby, symbol aria-label with route, and leaves #page-status empty.
    field.focus();
    input.value = "POST api/payments";
    input.dispatch("input");
    expect(results.innerHTML).toContain('role="group" aria-labelledby="search-destination-results-group-0"');
    expect(results.innerHTML).toContain('id="search-destination-results-group-0" class="search-group" role="presentation"');
    expect(results.innerHTML).toContain('aria-label="Post · POST api/payments · PaymentsController.cs (Gateway/Controllers)"');
    vi.advanceTimersByTime(60);
    expect(pageStatus.textContent).toBe("");

    // Matched directory stays a direct option followed by a labeled role=group for its files.
    input.value = "Gateway/Controllers";
    input.dispatch("input");
    expect(results.innerHTML).toContain('class="search-row search-row--directory"');
    expect(results.innerHTML).toContain('class="search-group-list" role="group" aria-label="Gateway/Controllers"');

    // Apart-only match: announces once, and Enter unfolds directly onto the first revealed apart row.
    input.value = "PaymentsEnabled";
    input.dispatch("input");
    vi.advanceTimersByTime(60);
    expect(pageStatus.textContent).toBe("1 file matches, but no path connects it");
    expect(input.attrs.get("aria-activedescendant")).toBe("search-destination-results-0");
    input.dispatch("keydown", { key: "Enter" });
    expect(input.attrs.get("aria-activedescendant")).toBe("search-destination-results-1");
    expect(results.innerHTML).toContain('aria-label="Portal.PaymentsEnabled · Web.config (Portal) · no path"');

    // Empty search announces "Nothing found"; returning to offered rows withdraws it.
    input.value = "zzzmissing";
    input.dispatch("input");
    vi.advanceTimersByTime(60);
    expect(pageStatus.textContent).toBe("Nothing found");
    input.value = "POST api/payments";
    input.dispatch("input");
    vi.advanceTimersByTime(60);
    expect(pageStatus.textContent).toBe("");

    // Choosing without caller focus handoff falls back to the active breadcrumb (never body).
    input.dispatch("keydown", { key: "Enter" });
    expect(chosen).toHaveLength(1);
    expect(doc.activeElement).toBe(crumb);

    // Choosing when the caller explicitly moves focus keeps the caller's target.
    moveFocusOnChoose = true;
    field.focus();
    input.value = "POST api/payments";
    input.dispatch("input");
    input.dispatch("keydown", { key: "Enter" });
    expect(doc.activeElement).toBe(explicitTarget);
  });
});
