import * as fs from "node:fs";
import * as path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { applyPalette, perspectiveModeCenterPx } from "./dom";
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

describe("perspectiveModeCenterPx", () => {
  it("computes the 2D | 3D midpoint relative to the toolbar's left edge regardless of left-flank width", () => {
    // 2D bar starts at x=337 with 2D..3D spanning 604..676 -> midpoint 303 px from bar left.
    expect(perspectiveModeCenterPx(337, 604, 676)).toBe(303);
    // 3D Flow hides Mirror & Descriptions and shows Connected (-40 px on left flank); 2D..3D stays at 604..676 -> 263 px.
    expect(perspectiveModeCenterPx(377, 604, 676)).toBe(263);

    const localCss = fs.readFileSync(path.join(__dirname, "styles/local.css"), "utf8");
    const shellCss = fs.readFileSync(path.join(__dirname, "styles/shell.css"), "utf8");
    expect(localCss).toContain("transform: translateX(calc(-1 * var(--perspective-mode-center, 50%)))");
    expect(shellCss).not.toContain("calc((100% - var(--detail-panel-width) + 56px) / 2)");
    expect(shellCss).toMatch(/@media \(min-width: 1024px\)\s*\{[\s\S]*?\.knowledge-center-btn\s*\{[\s\S]*?max-width:\s*min\(680px,\s*100%\);/u);
    expect(shellCss).toMatch(/\.reader-jumps\s*\{[\s\S]*?position:\s*sticky;/u);
  });
});
