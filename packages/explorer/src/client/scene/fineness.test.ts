/** At which share of the window's pixels the scene is drawn, by what its pictures cost. */
import { describe, expect, it } from "vitest";

import { Chooser, SHARES } from "./fineness";

const cost = (chooser: Chooser, whole: number, pictures: number): number[] => Array.from({ length: pictures }, () => { chooser.took(whole * chooser.share ** 2); return chooser.share; });

describe("the share a picture is drawn at", () => {
  it("stays whole on a card that keeps up, whatever one late picture costs", () => {
    const chooser = new Chooser(4); expect(new Set(cost(chooser, 6, 200))).toEqual(new Set([1])); chooser.took(80); chooser.took(4); chooser.took(80); expect(chooser.share).toBe(1);
  });
  it("goes at once to where the card keeps up, stays there, and comes back once the pictures are easy", () => {
    const chooser = new Chooser(4), seen = cost(chooser, 25, 300); expect(seen[2]).toBe(0.59); expect(new Set(seen.slice(3)), "to and fro would be seen").toEqual(new Set([0.59]));
    expect(cost(chooser, 5, 100).at(-1)).toBe(1);
  });
  it("goes no lower than it may, and lower for a processor that draws", () => { const card = new Chooser(4), processor = new Chooser(SHARES.length - 1); cost(card, 400, 30); cost(processor, 400, 30); expect([card.share, processor.share]).toEqual([0.5, 0.3]); });
  it("takes no late picture for the card's fault while the page itself was busy", () => { const chooser = new Chooser(4); for (let i = 0; i < 20; i++) chooser.felt(300, 280); expect(chooser.share).toBe(1); for (let i = 0; i < 3; i++) chooser.felt(60, 5); expect(chooser.share).toBeLessThan(1); });
});
