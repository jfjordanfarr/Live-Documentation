import { describe, expect, it } from "vitest";

import { landmarkStory, stirsOf } from "./landmarks";
import type { SceneData, SlimWhen } from "./payload";
import { stopOf } from "./place";

const paths = ["shop/cart/add.ts", "shop/cart/drop.ts", "shop/page.ts", "bank/pay.ts", "bank/count.ts"], june = (day: number): number => Date.parse(`2026-06-${String(day).padStart(2, "0")}T23:59:59.999Z`);
const day = (at: number, came: number[], left: number[], changed: number[], stirs: number[]): SlimWhen => ({ name: `June ${at}`, at: june(at), came, left, changed, uses: [], stirs });
/** A shop that begins, a bank beside it, a quiet day, a cart that is written anew, and the bank gone again. */
const data = {
  paths, days: [day(1, [0, 1, 2], [], [], [0, 12, 1, 12, 2, 12]), day(5, [3, 4], [], [], [3, 30, 4, 30]), day(6, [], [], [2], [2, 1]), day(9, [], [], [0, 1, 2], [0, 40, 1, 30, 2, 2]), day(12, [], [], [2], [2, 1]), day(20, [], [3, 4], [], [3, 20, 4, 20])],
  systems: [{ name: "shop", nest: { p: "shop" } }, { name: "bank", nest: { p: "bank" } }],
  moments: [{ at: june(4) + 5, words: "Add a line", came: [], changed: [3], left: [], lines: [2] }, { at: june(5) - 9, words: "Pay at a bank", came: [3, 4], changed: [], left: [], lines: [200, 100] }, { at: june(9) - 9, words: "Write the cart anew", came: [], changed: [0, 1], left: [], lines: [300, 200] }]
} as unknown as SceneData;

describe("the story of a history that nobody wrote", () => {
  const story = landmarkStory(data)!, steps = story.steps.map(({ when, held, words }) => [when, held, words]);
  it("goes from where it began through its largest days, each where most of it happened", () => {
    expect(story.title).toBe("Its largest changes");
    expect(steps.map(([when]) => when)).toEqual(["June 1, 2026", "June 5, 2026", "June 9, 2026", "June 20, 2026"]);
    // It begins on the whole board. Then the cart, not all of the shop; and of a bank that is gone nothing can be shown but the board.
    expect(steps.map(([, held]) => held)).toEqual([undefined, "system:bank", "shop/cart/", undefined]);
  });

  it("says in the words of its largest change what came, went and changed", () => {
    expect(steps[0][2]).toBe("Here it begins. 3 files came."); expect(steps[1][2]).toBe("\u201cPay at a bank\u201d 2 files came, most of it in bank."); expect(steps[2][2]).toBe("\u201cWrite the cart anew\u201d 3 files changed, most of it in shop/cart."); expect(steps[3][2]).toBe("2 files went.");
  });

  it("can be stood at, on its day and at its place", () => { expect(story.steps.map(stopOf).map(({ day: on, folder, system }) => [on, folder ?? system])).toEqual([[june(1), undefined], [june(5), "bank"], [june(9), "shop/cart"], [june(20), undefined]]); });

  it("is told of no history of which that much is not known", () => { expect(landmarkStory({ ...data, days: data.days!.map(({ stirs: _none, ...rest }) => rest) })).toBeNull(); expect(landmarkStory({ ...data, days: undefined })).toBeNull(); expect(stirsOf({ days: undefined })).toEqual([]); });
});
