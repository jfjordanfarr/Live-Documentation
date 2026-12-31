/** What a link says of the one scene, there and back. */
import { describe, expect, it } from "vitest";

import { readSceneAddress, withSceneAddress, type SceneAddress } from "./address";

const PAGE = "https://example.com/map/?s=abc%2B1";
const searchOf = (href: string): string => new URL(href).search;

describe("an address of the one scene", () => {
  it("says every place, whether it stays above the 2D maps, and the day, and is read as it was meant", () => {
    for (const scene of [{}, { at: null }, { at: "packages/engine/src/a file & more.ts" }, { at: "portal", above: true }, { at: "a", day: "2026-11-20" }, { above: true }] satisfies SceneAddress[]) {
      const href = withSceneAddress(PAGE, scene); expect(readSceneAddress(searchOf(href)), href).toEqual(scene); expect(new URL(href).searchParams.get("s")).toBe("abc+1");
    }
  });
  it("can be read and typed by a person", () => {
    expect(withSceneAddress("https://example.com/", { at: "packages/engine", above: true, day: "2026-11-20" })).toBe("https://example.com/?scene=packages/engine&above&day=2026-11-20");
    expect(withSceneAddress("https://example.com/", {})).toBe("https://example.com/?scene"); expect(withSceneAddress("https://example.com/", { at: null })).toBe("https://example.com/?scene=/");
  });
  it("is gone once the scene is left, and is not asked for by anything else", () => {
    expect(withSceneAddress(withSceneAddress(PAGE, { at: "a", above: true, day: "2026-01-01" }), null)).toBe(PAGE); expect(readSceneAddress("?above&day=2026-01-01&view=world")).toBeNull(); expect(readSceneAddress("?scene=a&day=soon")).toEqual({ at: "a" });
  });
});
