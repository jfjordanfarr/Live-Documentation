/**
 * Verifies that Bare mode preserves `#scanner-explorer-bar` and `#hosted-blank-copy-bar` inside `#frame-views`
 * (including bars mounted or replaced after `apply("bare")` has already run) and restores them cleanly to `#sidebar`.
 */
import { afterEach, describe, expect, it } from "vitest";

import { BARE_PRESERVED_SIDEBAR_IDS, createFrame, findPreservedSidebarBars } from "./frame";

function isConnectedNode(node: FakeNode | null): boolean {
  let cur = node;
  while (cur) {
    if (cur.tagName === "ROOT") return true;
    cur = cur.parentNode;
  }
  return false;
}

function findClosestNode(node: FakeNode | null, selector: string): FakeNode | null {
  let cur = node;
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
  type = "";
  tagName: string;
  dataset: Record<string, string> = {};
  style: Record<string, string> = {};
  attrs = new Map<string, string>();
  children: FakeNode[] = [];
  parentNode: FakeNode | null = null;
  listeners = new Map<string, Array<(event: unknown) => void>>();

  constructor(tagName: string) {
    this.tagName = tagName.toUpperCase();
  }

  get isConnected(): boolean {
    return isConnectedNode(this);
  }

  get nextSibling(): FakeNode | null {
    if (!this.parentNode) return null;
    const idx = this.parentNode.children.indexOf(this);
    return idx >= 0 ? this.parentNode.children[idx + 1] ?? null : null;
  }

  append(...nodes: FakeNode[]): void {
    for (const node of nodes) this.insertBefore(node, null);
  }

  prepend(...nodes: FakeNode[]): void {
    const first = this.children[0] ?? null;
    for (const node of nodes) this.insertBefore(node, first);
  }

  after(...nodes: FakeNode[]): void {
    if (!this.parentNode) return;
    const next = this.nextSibling;
    for (const node of nodes) this.parentNode.insertBefore(node, next);
  }

  insertBefore(node: FakeNode, before: FakeNode | null): FakeNode {
    if (node.parentNode) {
      const prevIdx = node.parentNode.children.indexOf(node);
      if (prevIdx >= 0) node.parentNode.children.splice(prevIdx, 1);
    }
    node.parentNode = this;
    const idx = before ? this.children.indexOf(before) : -1;
    if (idx >= 0) this.children.splice(idx, 0, node);
    else this.children.push(node);
    return node;
  }

  remove(): void {
    if (!this.parentNode) return;
    const idx = this.parentNode.children.indexOf(this);
    if (idx >= 0) this.parentNode.children.splice(idx, 1);
    this.parentNode = null;
  }

  replaceChildren(...nodes: FakeNode[]): void {
    for (const child of [...this.children]) child.parentNode = null;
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

  matches(selector: string): boolean {
    if (selector.startsWith("#")) return this.id === selector.slice(1);
    if (selector.startsWith(".")) return this.className.split(/\s+/u).includes(selector.slice(1));
    return false;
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
    return { top: 0, bottom: 40, left: 0, right: 400, width: 400, height: 40 };
  }
}

const originalDocument = globalThis.document;
const originalWindow = globalThis.window;

function installFakeDom(): {
  root: FakeNode;
  sidebar: FakeNode;
  main: FakeNode;
  keyButton: FakeNode;
  tuningButton: FakeNode;
} {
  const root = new FakeNode("root");
  const documentElement = new FakeNode("html");
  const main = new FakeNode("main");
  main.id = "main";
  const sidebar = new FakeNode("aside");
  sidebar.id = "sidebar";

  const sidebarHeader = new FakeNode("div");
  sidebarHeader.className = "sidebar-header";
  const navWorld = new FakeNode("button");
  navWorld.className = "nav-item";
  const contextBar = new FakeNode("div");
  contextBar.id = "context-bar";
  sidebar.append(sidebarHeader, navWorld, contextBar);

  const keyButton = new FakeNode("button");
  const tuningButton = new FakeNode("button");
  main.append(keyButton, tuningButton);
  root.append(documentElement, sidebar, main);

  const fakeDoc = {
    documentElement,
    getElementById: (id: string): FakeNode | null => root.querySelector(`#${id}`),
    createElement: (tag: string): FakeNode => new FakeNode(tag),
    querySelector: (selector: string): FakeNode | null => root.querySelector(selector),
    addEventListener: (): void => undefined
  };
  const fakeWin = {
    addEventListener: (): void => undefined
  };
  Object.defineProperty(globalThis, "document", { value: fakeDoc, configurable: true, writable: true });
  Object.defineProperty(globalThis, "window", { value: fakeWin, configurable: true, writable: true });

  return { root, sidebar, main, keyButton, tuningButton };
}

afterEach(() => {
  Object.defineProperty(globalThis, "document", { value: originalDocument, configurable: true, writable: true });
  Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true, writable: true });
});

describe("frame Bare mode preservation", () => {
  it("lists both scanner and hosted blank-copy bars as preserved sidebar controls", () => {
    expect(BARE_PRESERVED_SIDEBAR_IDS).toEqual(["scanner-explorer-bar", "hosted-blank-copy-bar"]);
  });

  it("moves #scanner-explorer-bar and #hosted-blank-copy-bar into #frame-views in Bare mode and restores them cleanly", () => {
    const { sidebar, main, keyButton, tuningButton } = installFakeDom();
    const scannerBar = new FakeNode("section");
    scannerBar.id = "scanner-explorer-bar";
    const blankCopyBar = new FakeNode("section");
    blankCopyBar.id = "hosted-blank-copy-bar";
    const header = sidebar.querySelector(".sidebar-header")!;
    const contextBar = sidebar.querySelector("#context-bar")!;
    header.after(scannerBar);
    sidebar.insertBefore(blankCopyBar, contextBar);

    expect(findPreservedSidebarBars(sidebar)).toEqual([scannerBar, blankCopyBar]);

    const frame = createFrame({
      hasBoard: false,
      view: () => "map",
      subject: () => null,
      counts: () => "1 file",
      onDirectory: () => undefined,
      onFile: () => undefined,
      keyButton: keyButton as unknown as HTMLButtonElement,
      tuningButton: tuningButton as unknown as HTMLButtonElement
    });

    frame.apply("bare");
    const views = main.querySelector("#frame-views")!;
    expect(views.querySelector("#scanner-explorer-bar")).toBe(scannerBar);
    expect(views.querySelector("#hosted-blank-copy-bar")).toBe(blankCopyBar);
    expect(sidebar.querySelector("#scanner-explorer-bar")).toBeNull();
    expect(sidebar.querySelector("#hosted-blank-copy-bar")).toBeNull();

    frame.apply("sidebar");
    expect(sidebar.querySelector("#scanner-explorer-bar")).toBe(scannerBar);
    expect(sidebar.querySelector("#hosted-blank-copy-bar")).toBe(blankCopyBar);
    expect(sidebar.children.indexOf(scannerBar)).toBe(sidebar.children.indexOf(header) + 1);
    expect(sidebar.children.indexOf(blankCopyBar)).toBe(sidebar.children.indexOf(contextBar) - 1);
  });

  it("adopts a late-mounted or replaced #scanner-explorer-bar while already in Bare mode without resurrecting the old one", () => {
    const { sidebar, main, keyButton, tuningButton } = installFakeDom();
    const frame = createFrame({
      hasBoard: false,
      view: () => "map",
      subject: () => null,
      counts: () => "1 file",
      onDirectory: () => undefined,
      onFile: () => undefined,
      keyButton: keyButton as unknown as HTMLButtonElement,
      tuningButton: tuningButton as unknown as HTMLButtonElement
    });

    frame.apply("bare");
    const views = main.querySelector("#frame-views")!;

    // First scan mounts #scanner-explorer-bar into #sidebar after Bare was already applied.
    const firstBar = new FakeNode("section");
    firstBar.id = "scanner-explorer-bar";
    sidebar.querySelector(".sidebar-header")!.after(firstBar);
    frame.sync();
    expect(views.querySelector("#scanner-explorer-bar")).toBe(firstBar);

    // Add Folder removes the first bar and inserts a fresh #scanner-explorer-bar into #sidebar.
    firstBar.remove();
    const secondBar = new FakeNode("section");
    secondBar.id = "scanner-explorer-bar";
    sidebar.querySelector(".sidebar-header")!.after(secondBar);
    frame.sync();
    expect(views.querySelector("#scanner-explorer-bar")).toBe(secondBar);

    // Returning to sidebar restores only the live bar, never the detached first bar.
    frame.apply("sidebar");
    expect(sidebar.querySelectorAll("#scanner-explorer-bar")).toEqual([secondBar]);
  });
});
