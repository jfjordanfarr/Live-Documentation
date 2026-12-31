/**
 * Verifies the single-frame shell controller (`frame.ts`): breadcrumbs with real folder basenames (never `"Scan root"`),
 * outward navigation, segmented Key visibility on Local Map vs. Appearance-only off Local Map, Tuning sheet isolation,
 * and Knowledge Center button wiring.
 */
import { afterEach, describe, expect, it } from "vitest";

import { focusQuietly } from "../dom";
import type { ViewName } from "../types";
import { createFrame } from "./frame";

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

function findClosestNode(start: FakeNode | null, selector: string): FakeNode | null {
  let cur: FakeNode | null = start;
  while (cur) {
    if (cur.matches(selector)) return cur;
    cur = cur.parentNode;
  }
  return null;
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
  style: Record<string, string> = {};
  attrs = new Map<string, string>();
  children: FakeNode[] = [];
  parentNode: FakeNode | null = null;
  classList = new FakeClassList();
  listeners = new Map<string, Array<(event: unknown) => void>>();
  focused = false;

  constructor(tagName: string) {
    this.tagName = tagName.toUpperCase();
  }

  append(...nodes: FakeNode[]): void {
    for (const node of nodes) {
      node.parentNode = this;
      this.children.push(node);
    }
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

  removeAttribute(name: string): void {
    this.attrs.delete(name);
  }

  addEventListener(type: string, handler: (event: unknown) => void, options?: { once?: boolean }): void {
    const list = this.listeners.get(type) ?? [];
    if (options?.once) {
      const wrapped = (event: unknown): void => {
        const cur = this.listeners.get(type);
        if (cur) this.listeners.set(type, cur.filter(fn => fn !== wrapped));
        handler(event);
      };
      list.push(wrapped);
    } else {
      list.push(handler);
    }
    this.listeners.set(type, list);
  }

  dispatch(type: string, event: unknown = {}): void {
    for (const handler of [...(this.listeners.get(type) ?? [])]) handler(event);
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

  matches(selector: string): boolean {
    if (selector.includes(",")) return selector.split(",").some(part => this.matches(part.trim()));
    const attr = /^\[([^=\]]+)="([^"]*)"\]$/u.exec(selector);
    if (attr) return this.attrs.get(attr[1]) === attr[2];
    if (selector.startsWith("#")) return this.id === selector.slice(1);
    if (selector.startsWith(".")) return this.className.split(/\s+/u).includes(selector.slice(1));
    return this.tagName.toLowerCase() === selector.toLowerCase();
  }

  closest(selector: string): FakeNode | null {
    return findClosestNode(this, selector);
  }

  querySelectorAll(selector: string): FakeNode[] {
    const hits: FakeNode[] = [];
    const visit = (node: FakeNode): void => {
      for (const child of node.children) {
        if (child.matches(selector)) hits.push(child);
        visit(child);
      }
    };
    visit(this);
    return hits;
  }

  querySelector(selector: string): FakeNode | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  getBoundingClientRect(): { top: number; bottom: number; left: number; right: number; width: number; height: number } {
    return { top: 0, bottom: 56, left: 0, right: 1280, width: 1280, height: 56 };
  }
}

const originalDocument = globalThis.document;
const originalWindow = globalThis.window;

function installFakeDom() {
  const root = new FakeNode("root");
  const main = new FakeNode("main");
  main.id = "main";

  const header = new FakeNode("div");
  header.id = "frame-header";
  header.className = "frame-header";

  const nav = new FakeNode("nav");
  nav.id = "frame-crumbs";
  const outBtn = new FakeNode("button");
  outBtn.id = "frame-out";
  const crumbList = new FakeNode("ol");
  crumbList.id = "frame-crumb-list";
  const boardSlot = new FakeNode("span");
  boardSlot.id = "frame-board-slot";
  boardSlot.hidden = true;
  nav.append(outBtn, crumbList, boardSlot);

  const searchBar = new FakeNode("div");
  searchBar.id = "search-bar";

  const actions = new FakeNode("div");
  actions.id = "frame-actions";
  const kcBtn = new FakeNode("button");
  kcBtn.id = "knowledge-center-btn";
  const appearanceBtn = new FakeNode("button");
  appearanceBtn.id = "frame-appearance-btn";
  const moreBtn = new FakeNode("button");
  moreBtn.id = "frame-more-btn";
  moreBtn.hidden = true;
  const moreMenu = new FakeNode("div");
  moreMenu.id = "frame-more-menu";
  moreMenu.hidden = true;
  actions.append(kcBtn, appearanceBtn, moreBtn, moreMenu);

  header.append(nav, searchBar, actions);

  const strip = new FakeNode("div");
  strip.className = "perspective-controls";
  const keyButton = new FakeNode("button");
  const tuningButton = new FakeNode("button");
  strip.append(keyButton, tuningButton);

  const worldTools = new FakeNode("div");
  worldTools.className = "world-tools";
  const worldAppearanceBtn = new FakeNode("button");
  worldTools.append(worldAppearanceBtn);

  const key = new FakeNode("div");
  key.id = "frame-key";
  key.hidden = true;
  const keyAppearance = new FakeNode("section");
  keyAppearance.id = "frame-key-appearance";
  const paletteSelect = new FakeNode("select");
  paletteSelect.id = "tuning-palette";
  const worldThemeRow = new FakeNode("div");
  worldThemeRow.id = "frame-world-theme-row";
  worldThemeRow.hidden = true;
  const worldThemeToggle = new FakeNode("button");
  worldThemeToggle.id = "frame-world-theme-toggle";
  worldThemeToggle.setAttribute("role", "switch");
  worldThemeToggle.setAttribute("aria-checked", "false");
  worldThemeRow.append(worldThemeToggle);
  keyAppearance.append(paletteSelect, worldThemeRow);
  const keyDisplay = new FakeNode("fieldset");
  keyDisplay.id = "frame-key-display";
  const keyLegend = new FakeNode("section");
  keyLegend.id = "frame-key-legend";
  key.append(keyAppearance, keyDisplay, keyLegend);

  const sheet = new FakeNode("div");
  sheet.id = "frame-sheet";
  sheet.hidden = true;
  const resetBtn = new FakeNode("button");
  resetBtn.id = "tuning-reset";
  sheet.append(resetBtn);

  main.append(header, strip, worldTools, key, sheet);
  root.append(main);

  const docListeners = new Map<string, Array<(event: unknown) => void>>();
  const fakeDoc: {
    activeElement: FakeNode | null;
    getElementById: (id: string) => FakeNode | null;
    createElement: (tag: string) => FakeNode;
    querySelector: (selector: string) => FakeNode | null;
    addEventListener: (type: string, handler: (event: unknown) => void) => void;
    dispatch: (type: string, event: unknown) => void;
  } = {
    activeElement: null,
    getElementById: (id: string): FakeNode | null => root.querySelector(`#${id}`),
    createElement: (tag: string): FakeNode => new FakeNode(tag),
    querySelector: (selector: string): FakeNode | null => root.querySelector(selector),
    addEventListener: (type: string, handler: (event: unknown) => void): void => {
      const list = docListeners.get(type) ?? [];
      list.push(handler);
      docListeners.set(type, list);
    },
    dispatch: (type: string, event: unknown): void => {
      for (const handler of docListeners.get(type) ?? []) handler(event);
    }
  };
  const fakeWin = { innerWidth: 1440, innerHeight: 900, addEventListener: (): void => undefined };
  Object.defineProperty(globalThis, "document", { value: fakeDoc, configurable: true, writable: true });
  Object.defineProperty(globalThis, "window", { value: fakeWin, configurable: true, writable: true });

  return { root, header, crumbList, boardSlot, outBtn, kcBtn, appearanceBtn, moreBtn, moreMenu, keyButton, tuningButton, worldAppearanceBtn, worldThemeRow, worldThemeToggle, key, keyAppearance, keyDisplay, keyLegend, sheet, fakeDoc };
}

afterEach(() => {
  Object.defineProperty(globalThis, "document", { value: originalDocument, configurable: true, writable: true });
  Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true, writable: true });
});

describe("single-frame shell controller", () => {
  it("renders breadcrumbs with the real folder basename (never 'Scan root') and wires World/directory/KC triggers", () => {
    const dom = installFakeDom();
    let currentView: ViewName = "map";
    const calls: string[] = [];
    const frame = createFrame({
      hasBoard: true,
      rootName: () => "Live-Documentation",
      view: () => currentView,
      subject: () => ({ kind: "file", path: "src/app.ts" }),
      counts: () => "12 files, 18 references",
      onWorld: () => calls.push("world"),
      onDirectory: dir => calls.push(`dir:${dir}`),
      onFile: file => calls.push(`file:${file}`),
      onKnowledgeCenter: () => calls.push("kc"),
      keyButton: dom.keyButton as unknown as HTMLButtonElement,
      tuningButton: dom.tuningButton as unknown as HTMLButtonElement
    });

    const buttons = dom.crumbList.querySelectorAll(".frame-crumb");
    expect(buttons.map(b => b.getAttribute("aria-label") ?? b.querySelector(".frame-crumb-name")?.textContent)).toEqual([
      "World Map",
      "Live-Documentation",
      "src",
      "app.ts"
    ]);
    expect(dom.kcBtn.title).toBe("Knowledge Center — 12 files, 18 references");
    expect(dom.outBtn.getAttribute("aria-label")).toBe("Out to src");

    buttons[0].dispatch("click");
    buttons[1].dispatch("click");
    dom.kcBtn.dispatch("click");
    expect(calls).toEqual(["world", "dir:", "kc"]);

    // Switching to a boarded World Map hides the header Appearance button (owned by the World bottom dock),
    // hides Show + Legend inside #frame-key, and displays the active board/workspace title beside the ◇ World Map icon.
    currentView = "world";
    frame.sync();
    expect(dom.appearanceBtn.hidden).toBe(true);
    expect(dom.keyDisplay.hidden).toBe(true);
    expect(dom.keyLegend.hidden).toBe(true);
    const worldButtons = dom.crumbList.querySelectorAll(".frame-crumb");
    expect(worldButtons).toHaveLength(1);
    expect(worldButtons[0].getAttribute("aria-label")).toBe("World Map");
    expect(worldButtons[0].querySelector(".frame-crumb-name")?.textContent).toBe("Live-Documentation");
  });

  it("displays an explicit World Map board title beside ◇ while keeping accessible name 'World Map'", () => {
    const dom = installFakeDom();
    createFrame({
      hasBoard: true,
      rootName: () => "estate",
      boardTitle: () => "Payments estate",
      view: () => "world",
      subject: () => null,
      counts: () => "24 files",
      onWorld: () => undefined,
      onDirectory: () => undefined,
      onFile: () => undefined,
      onKnowledgeCenter: () => undefined,
      keyButton: dom.keyButton as unknown as HTMLButtonElement,
      tuningButton: dom.tuningButton as unknown as HTMLButtonElement
    });
    const current = dom.crumbList.querySelector('[aria-current="location"]')!;
    expect(current.getAttribute("aria-label")).toBe("World Map");
    expect(current.querySelector(".frame-crumb-name")?.textContent).toBe("Payments estate");
    expect(current.title).toBe("World Map — Payments estate");
  });

  it("opens #frame-key with Appearance only on World Map and all 3 sections on Local Map, closing cleanly on Escape", () => {
    const dom = installFakeDom();
    let currentView: ViewName = "world";
    const frame = createFrame({
      hasBoard: true,
      rootName: () => "Portal",
      view: () => currentView,
      subject: () => null,
      counts: () => "4 files",
      onWorld: () => undefined,
      onDirectory: () => undefined,
      onFile: () => undefined,
      onKnowledgeCenter: () => undefined,
      keyButton: dom.keyButton as unknown as HTMLButtonElement,
      tuningButton: dom.tuningButton as unknown as HTMLButtonElement
    });

    // On a boarded World Map: header Appearance stays hidden; World dock Appearance opens #frame-key upward with Display & Legend hidden.
    expect(dom.appearanceBtn.hidden).toBe(true);
    frame.toggleKey(dom.worldAppearanceBtn as unknown as HTMLButtonElement);
    expect(dom.key.hidden).toBe(false);
    expect(dom.key.classList.contains("frame-popover--down")).toBe(false);
    expect(dom.keyAppearance.hidden).toBe(false);
    expect(dom.keyDisplay.hidden).toBe(true);
    expect(dom.keyLegend.hidden).toBe(true);

    // Escape closes #frame-key and returns focus to the World dock Appearance trigger.
    dom.fakeDoc.dispatch("keydown", { key: "Escape", preventDefault: () => undefined, stopPropagation: () => undefined });
    expect(dom.key.hidden).toBe(true);
    expect(dom.worldAppearanceBtn.focused).toBe(true);

    // Board book slot shows only while on World Map, and More button hides until #frame-more-menu contains a visible item.
    const book = new FakeNode("button");
    frame.setBoardBook(book as unknown as HTMLButtonElement);
    expect(dom.boardSlot.hidden).toBe(false);
    expect(dom.moreBtn.hidden).toBe(true);
    const blankCopy = new FakeNode("a");
    dom.moreMenu.append(blankCopy);
    frame.syncMoreMenu();
    expect(dom.moreBtn.hidden).toBe(false);
    dom.moreBtn.dispatch("click");
    expect(dom.moreMenu.hidden).toBe(false);
    dom.fakeDoc.dispatch("keydown", { key: "Escape", preventDefault: () => undefined, stopPropagation: () => undefined });
    expect(dom.moreMenu.hidden).toBe(true);
    expect(dom.moreBtn.focused).toBe(true);

    // On Local Map: Key button shows Appearance, Show, and Legend; board book hides; Tuning closes Key.
    currentView = "map";
    frame.sync();
    expect(dom.appearanceBtn.hidden).toBe(true);
    expect(dom.boardSlot.hidden).toBe(true);
    frame.toggleKey();
    expect(dom.key.hidden).toBe(false);
    expect(dom.keyDisplay.hidden).toBe(false);
    expect(dom.keyLegend.hidden).toBe(false);

    // Opening Knowledge Center over Local Map keeps Appearance-only Key off-map while preserving map breadcrumbs.
    const overlayFrame = createFrame({
      hasBoard: true,
      rootName: () => "Live-Documentation",
      view: () => "sources",
      crumbView: () => "map",
      subject: () => ({ kind: "file", path: "src/app.ts" }),
      counts: () => "12 files",
      onWorld: () => undefined,
      onDirectory: () => undefined,
      onFile: () => undefined,
      onKnowledgeCenter: () => undefined,
      keyButton: dom.keyButton as unknown as HTMLButtonElement,
      tuningButton: dom.tuningButton as unknown as HTMLButtonElement
    });
    overlayFrame.sync();
    expect(dom.appearanceBtn.hidden).toBe(false);
    expect(dom.keyDisplay.hidden).toBe(true);
    const overlayCrumbs = dom.crumbList.querySelectorAll(".frame-crumb");
    expect(overlayCrumbs.map(b => b.getAttribute("aria-label") ?? b.querySelector(".frame-crumb-name")?.textContent)).toEqual([
      "World Map",
      "Live-Documentation",
      "src",
      "app.ts"
    ]);
    expect(overlayCrumbs[3].getAttribute("aria-current")).toBe("location");
    expect(overlayCrumbs[3].dataset.copyFile).toBe("src/app.ts");
  });

  it("restores focus to the new [aria-current='location'] crumb when sync() rebuilds a focused crumb list", () => {
    const dom = installFakeDom();
    let currentView: ViewName = "map";
    const frame = createFrame({
      hasBoard: true,
      rootName: () => "Live-Documentation",
      view: () => currentView,
      subject: () => ({ kind: "file", path: "src/app.ts" }),
      counts: () => "12 files",
      onWorld: () => undefined,
      onDirectory: () => undefined,
      onFile: () => undefined,
      onKnowledgeCenter: () => undefined,
      keyButton: dom.keyButton as unknown as HTMLButtonElement,
      tuningButton: dom.tuningButton as unknown as HTMLButtonElement
    });

    const initialCurrent = dom.crumbList.querySelector('[aria-current="location"]');
    expect(initialCurrent).not.toBeNull();
    initialCurrent!.focus();
    expect(dom.fakeDoc.activeElement).toBe(initialCurrent);

    // Switching to World Map rebuilds #frame-crumb-list; focus must land on the new World Map location crumb, never drop to body.
    currentView = "world";
    frame.sync();
    const worldCurrent = dom.crumbList.querySelector('[aria-current="location"]');
    expect(worldCurrent).not.toBeNull();
    expect(worldCurrent).not.toBe(initialCurrent);
    expect(worldCurrent!.getAttribute("aria-label")).toBe("World Map");
    expect(dom.fakeDoc.activeElement).toBe(worldCurrent);
    expect(worldCurrent!.focused).toBe(true);

    // When focus stands outside #frame-crumbs, sync() must not steal focus.
    dom.kcBtn.focus();
    currentView = "map";
    frame.sync();
    expect(dom.fakeDoc.activeElement).toBe(dom.kcBtn);
  });

  it("preserves data-focus-programmatic across sync() only when the prior crumb carried it, and clears on Tab or blur", () => {
    const dom = installFakeDom();
    let currentView: ViewName = "map";
    const frame = createFrame({
      hasBoard: true,
      rootName: () => "Live-Documentation",
      view: () => currentView,
      subject: () => ({ kind: "file", path: "src/app.ts" }),
      counts: () => "12 files",
      onWorld: () => undefined,
      onDirectory: () => undefined,
      onFile: () => undefined,
      onKnowledgeCenter: () => undefined,
      keyButton: dom.keyButton as unknown as HTMLButtonElement,
      tuningButton: dom.tuningButton as unknown as HTMLButtonElement
    });

    const initialCurrent = dom.crumbList.querySelector('[aria-current="location"]')!;
    focusQuietly(initialCurrent as unknown as HTMLElement);
    expect(initialCurrent.getAttribute("data-focus-programmatic")).toBe("true");

    // Rebuilding crumbs transfers the quiet-focus marker to the new location crumb.
    currentView = "world";
    frame.sync();
    const worldCurrent = dom.crumbList.querySelector('[aria-current="location"]')!;
    expect(dom.fakeDoc.activeElement).toBe(worldCurrent);
    expect(worldCurrent.getAttribute("data-focus-programmatic")).toBe("true");

    // Tab clears the marker; a subsequent rebuild keeps keyboard focus un-suppressed.
    dom.fakeDoc.dispatch("keydown", { key: "Tab" });
    expect(worldCurrent.getAttribute("data-focus-programmatic")).toBeNull();
    currentView = "map";
    frame.sync();
    const mapCurrent = dom.crumbList.querySelector('[aria-current="location"]')!;
    expect(dom.fakeDoc.activeElement).toBe(mapCurrent);
    expect(mapCurrent.getAttribute("data-focus-programmatic")).toBeNull();

    // Blur also removes the marker.
    focusQuietly(mapCurrent as unknown as HTMLElement);
    expect(mapCurrent.getAttribute("data-focus-programmatic")).toBe("true");
    mapCurrent.dispatch("blur");
    expect(mapCurrent.getAttribute("data-focus-programmatic")).toBeNull();
  });

  it("shows the Dark board switch inside Appearance only on a boarded World Map and keeps aria-checked synced", () => {
    const dom = installFakeDom();
    let currentView: ViewName = "map";
    let dark = false;
    const frame = createFrame({
      hasBoard: true,
      rootName: () => "Estate",
      view: () => currentView,
      subject: () => null,
      counts: () => "5 files",
      worldTheme: { isDark: () => dark, toggle: () => { dark = !dark; } },
      onWorld: () => undefined,
      onDirectory: () => undefined,
      onFile: () => undefined,
      onKnowledgeCenter: () => undefined,
      keyButton: dom.keyButton as unknown as HTMLButtonElement,
      tuningButton: dom.tuningButton as unknown as HTMLButtonElement
    });

    expect(dom.worldThemeRow.hidden).toBe(true);

    currentView = "world";
    frame.sync();
    expect(dom.worldThemeRow.hidden).toBe(false);
    expect(dom.worldThemeToggle.getAttribute("aria-checked")).toBe("false");

    dom.worldThemeToggle.dispatch("click");
    expect(dark).toBe(true);
    expect(dom.worldThemeToggle.getAttribute("aria-checked")).toBe("true");
    expect(dom.worldThemeToggle.title).toBe("Light board (D)");

    // External shortcut toggle refreshes when sync() or toggleKey() runs.
    dark = false;
    frame.toggleKey(dom.worldAppearanceBtn as unknown as HTMLButtonElement);
    expect(dom.worldThemeToggle.getAttribute("aria-checked")).toBe("false");

    currentView = "sources";
    frame.sync();
    expect(dom.worldThemeRow.hidden).toBe(true);
  });
});
