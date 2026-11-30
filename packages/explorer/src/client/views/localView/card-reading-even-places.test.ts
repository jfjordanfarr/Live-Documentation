import { describe, expect, it } from "vitest";

import { bandsFrom, evenPlaces } from "./card-reading";
import { evenRows } from "./ladder-rooms";

describe("a row's even place, as both its writers write it", () => {
  it("is never written as negative zero", () => {
    // Rows of one height move nothing; a shift a hair below zero is still no shift.
    const rows = bandsFrom(0, [{ height: 49, head: 30 }, { height: 49, head: 30 }, { height: 49, head: 30 }], 4);
    expect(evenPlaces(rows, 4)).toEqual(["0.00", "0.00", "0.00"]);
    const hair = [{ top: 0, height: 20, head: 20 }, { top: 24.001, height: 20, head: 20 }];
    expect(evenRows(hair, 4)[1].shift.toFixed(2)).toBe("-0.00");
    expect(evenPlaces(hair, 4)[1]).toBe("0.00");
  });

  it("is the same from the measured tops and from the heights laid from the first row's top", () => {
    // The reading measures each row's top from the card's top; `markFirstPin` lays them from the first one's and the heights.
    const heights = [{ height: 81, head: 47.37 }, { height: 49, head: 23.29 }, { height: 81, head: 47.37 }, { height: 49, head: 31.13 }];
    const measured: { top: number; height: number; head: number }[] = [];
    let top = 57.765625;
    for (const row of heights) { measured.push({ top, ...row }); top += row.height + 3; }
    expect(evenPlaces(bandsFrom(57.765625, heights, 3), 3)).toEqual(evenPlaces(measured, 3));
    // From zero, as `markFirstPin` laid them before, the same shifts may round apart at their last digit; from the first
    // row's top they cannot.
    expect(bandsFrom(57.765625, heights, 3)).toEqual(measured);
  });

  it("rounds to a hundredth as the stylesheet reads it", () => {
    const rows = bandsFrom(10, [{ height: 40, head: 12 }, { height: 20, head: 12 }, { height: 40, head: 12 }], 2);
    for (const place of evenPlaces(rows, 2)) expect(place).toMatch(/^-?\d+\.\d\d$/u);
    expect(evenPlaces(rows, 2)).toEqual(evenRows(rows, 2).map(({ shift }) => (Object.is(Number(shift.toFixed(2)), -0) ? "0.00" : shift.toFixed(2))));
  });
});
