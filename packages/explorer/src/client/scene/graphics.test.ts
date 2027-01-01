/** At which share of the window's pixels the scene is drawn, by how its pictures come; and what the levels ask for. */
import { describe, expect, it } from "vitest";

import { Chooser, LEVELS, lookOf, SHARES, wishOf } from "./graphics";

/** Pictures on a machine that takes `whole` milliseconds for a whole one, sixty a second at most. `idle`: the card says so many times as much as it would need. */
const pictures = (chooser: Chooser, whole: number, count: number, { own = 2, idle = 1 } = {}): number[] => Array.from({ length: count }, () => { const drew = whole * chooser.share ** 2; chooser.came(Math.max(16.7, drew + own), own, Math.min(drew * idle, Math.max(16.7, drew + own))); return chooser.share; });

describe("the share a picture is drawn at", () => {
  it("stays whole on a card that keeps up, whatever one late picture costs", () => { const chooser = new Chooser(3, 12); expect(new Set(pictures(chooser, 6, 200))).toEqual(new Set([1])); chooser.came(80, 2, 78); chooser.came(17, 2, 4); chooser.came(80, 2, 78); expect(chooser.share).toBe(1); });
  it("stays whole where a card that has little to do takes its time, and every picture is there when it is due", () => { expect(new Set(pictures(new Chooser(3, 12), 3, 300, { idle: 5 }))).toEqual(new Set([1])); });
  it("gives up fineness where pictures come late, stays there, and takes it back once they are easy", () => {
    const chooser = new Chooser(3, 12), seen = pictures(chooser, 40, 400); expect(seen[10]).toBe(1); expect(seen.at(-1)).toBeLessThan(1); expect(new Set(seen.slice(60)).size, "to and fro would be seen").toBe(1); expect(pictures(chooser, 5, 400).at(-1)).toBe(1);
  });
  it("goes no lower than it may, and lower and sooner for a processor that draws", () => { const card = new Chooser(3, 12), processor = new Chooser(SHARES.length - 1, 3); pictures(card, 600, 200); const seen = pictures(processor, 600, 200); expect([card.share, processor.share]).toEqual([0.59, 0.3]); expect(seen[3]).toBe(0.3); });
  it("takes no late picture for the card's fault while the page itself was busy", () => { const chooser = new Chooser(3, 12); for (let i = 0; i < 60; i++) chooser.came(300, 280, 15); expect(chooser.share).toBe(1); });
});

describe("what somebody may choose", () => {
  it("asks more of a machine with each level", () => { const all = Object.values(LEVELS); for (let i = 1; i < all.length; i++) { expect(all[i].resolution).toBeGreaterThanOrEqual(all[i - 1].resolution); expect(all[i].edges).toBeGreaterThanOrEqual(all[i - 1].edges); expect(all[i].rest).toBeGreaterThan(all[i - 1].rest); } });
  it("is left to the machine where nobody chose, and light for a processor", () => { expect(lookOf("auto", false)).toMatchObject({ resolution: "auto", edges: 8 }); expect(lookOf("auto", true)).toMatchObject({ resolution: "auto", edges: 0, glow: 0 }); expect(lookOf("ultra", true)).toEqual(LEVELS.ultra); });
  it("is kept as it was put together, and mended where it makes no sense", () => { const own = { resolution: 1.5, edges: 4, rest: 20, glow: 0.3, mirror: false, water: true } as const; expect(wishOf(JSON.parse(JSON.stringify(own)))).toEqual(own); expect(wishOf("ultra")).toBe("ultra"); expect(wishOf("sharp")).toBe("auto"); expect(wishOf(null)).toBe("auto"); expect(wishOf({ resolution: 90, edges: 3 })).toMatchObject({ resolution: 2, edges: 8 }); });
});
