import * as fs from "node:fs";
import * as path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { applyPalette, giveFocus, giveQuietFocus, hasProgrammaticFocus, whenHeld } from "./dom";
import { activePalette, choosePalette, DEFAULT_PALETTE, GRAPHITE_VIVID, PAPER } from "./palette";

describe("applyPalette", () => {
  const originalDocument = globalThis.document;

  afterEach(() => {
    choosePalette(DEFAULT_PALETTE);
    if (originalDocument === undefined) {
      delete (globalThis as { document?: Document }).document;
    } else {
      globalThis.document = originalDocument;
    }
  });

  it("sets custom properties, data-ground, and native color-scheme for both dark and Paper light palettes", () => {
    const props = new Map<string, string>();
    const root = {
      dataset: {} as Record<string, string>,
      style: {
        colorScheme: "",
        setProperty: (name: string, value: string): void => { props.set(name, value); }
      }
    };
    globalThis.document = { documentElement: root } as unknown as Document;

    applyPalette("paper");
    expect(activePalette()).toBe(PAPER);
    expect(root.dataset.ground).toBe("light");
    expect(root.style.colorScheme).toBe("light");
    expect(props.get("--scene-ground")).toBe(PAPER.scene.ground);

    applyPalette("graphiteVivid");
    expect(activePalette()).toBe(GRAPHITE_VIVID);
    expect(root.dataset.ground).toBe("dark");
    expect(root.style.colorScheme).toBe("dark");
    expect(props.get("--scene-ground")).toBe(GRAPHITE_VIVID.scene.ground);
  });
});

describe("shell and dock layout contracts", () => {
  it("centres .perspective-controls strictly on the viewport and keeps the 48 px desktop header contract", () => {
    const localCss = fs.readFileSync(path.join(__dirname, "styles/local.css"), "utf8");
    const shellCss = fs.readFileSync(path.join(__dirname, "styles/shell.css"), "utf8");
    expect(localCss).toContain("transform: translateX(-50%);");
    expect(localCss).not.toContain("--perspective-mode-center");
    expect(shellCss).not.toContain("calc((100% - var(--detail-panel-width) + 56px) / 2)");
    expect(shellCss).toMatch(/\.frame-header\s*\{[\s\S]*?height:\s*48px;/u);
    expect(shellCss).toMatch(/#stats-line\s+\.stats-detail\s*\{\s*display:\s*none;\s*\}/u);
    expect(shellCss).toMatch(/\.reader-jumps\s*\{[\s\S]*?position:\s*sticky;/u);
    expect(shellCss).toContain('.frame-crumbs button[data-focus-programmatic="true"]:focus-visible { outline: none; }');
  });
});

describe("giveQuietFocus", () => {
  const originalDocument = globalThis.document;
  const originalHTMLElement = globalThis.HTMLElement;

  afterEach(() => {
    if (originalDocument === undefined) delete (globalThis as { document?: Document }).document;
    else globalThis.document = originalDocument;
    if (originalHTMLElement === undefined) delete (globalThis as { HTMLElement?: typeof HTMLElement }).HTMLElement;
    else globalThis.HTMLElement = originalHTMLElement;
  });

  it("tags programmatic focus, skips targets that refuse focus, and clears on blur, Tab/Arrow keydown, or explicit giveFocus", () => {
    const docListeners: Array<(event: { key: string }) => void> = [];
    class FakeEl {
      isConnected = true;
      refuseFocus = false;
      attrs = new Map<string, string>();
      blurListeners: Array<() => void> = [];
      setAttribute(name: string, value: string): void { this.attrs.set(name, value); }
      getAttribute(name: string): string | null { return this.attrs.get(name) ?? null; }
      removeAttribute(name: string): void { this.attrs.delete(name); }
      addEventListener(type: string, fn: () => void): void { if (type === "blur") this.blurListeners.push(fn); }
      dispatchBlur(): void { const fns = this.blurListeners.splice(0); for (const fn of fns) fn(); }
      closest(): Element | null { return null; }
      focus(): void { if (!this.refuseFocus) doc.activeElement = this; }
    }
    const refused = new FakeEl();
    refused.refuseFocus = true;
    const crumb = new FakeEl();
    const doc = {
      activeElement: null as FakeEl | null,
      addEventListener: (type: string, fn: (event: { key: string }) => void): void => { if (type === "keydown") docListeners.push(fn); }
    };
    globalThis.HTMLElement = FakeEl as unknown as typeof HTMLElement;
    globalThis.document = doc as unknown as Document;

    giveQuietFocus(refused as unknown as Element, crumb as unknown as Element);
    expect(refused.getAttribute("data-focus-programmatic")).toBeNull();
    expect(doc.activeElement).toBe(crumb);
    expect(hasProgrammaticFocus(crumb as unknown as Element)).toBe(true);

    // Non-navigation keys keep the marker; ArrowRight clears it so keyboard focus rings reappear.
    for (const fn of docListeners) fn({ key: "Enter" });
    expect(hasProgrammaticFocus(crumb as unknown as Element)).toBe(true);
    for (const fn of docListeners) fn({ key: "ArrowRight" });
    expect(hasProgrammaticFocus(crumb as unknown as Element)).toBe(false);

    // Re-applying clears on blur, and explicit giveFocus removes any lingering marker.
    giveQuietFocus(crumb as unknown as Element);
    expect(crumb.getAttribute("data-focus-programmatic")).toBe("true");
    crumb.dispatchBlur();
    expect(crumb.getAttribute("data-focus-programmatic")).toBeNull();

    giveQuietFocus(crumb as unknown as Element);
    giveFocus(crumb as unknown as Element);
    expect(crumb.getAttribute("data-focus-programmatic")).toBeNull();
  });
});

describe("a press that is held", () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("waits for the next frame, by which the page has heard where the hand went while it was busy", () => {
    vi.useFakeTimers();
    let frame: (() => void) | undefined;
    vi.stubGlobal("window", globalThis);
    vi.stubGlobal("requestAnimationFrame", (call: () => void) => { frame = call; return 1; });
    vi.stubGlobal("cancelAnimationFrame", () => { frame = undefined; });
    const held = vi.fn();
    whenHeld(held);
    vi.advanceTimersByTime(549);
    expect(frame).toBeUndefined();
    vi.advanceTimersByTime(1);
    expect(held).not.toHaveBeenCalled();
    frame!();
    expect(held).toHaveBeenCalledOnce();
    // A move heard between the two calls it off.
    const letGo = whenHeld(held);
    vi.advanceTimersByTime(550);
    expect(frame).toBeDefined();
    letGo();
    expect(frame).toBeUndefined();
  });
});
