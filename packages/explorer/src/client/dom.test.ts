import { afterEach, describe, expect, it } from "vitest";

import { applyPalette } from "./dom";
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
