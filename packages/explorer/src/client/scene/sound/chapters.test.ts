import { describe, expect, it } from "vitest";

import type { Moment } from "./cadence";
import { chaptersOf } from "./chapters";
import type { Piece } from "./estate";

const paths = ["shop/cart/a.ts", "shop/cart/b.ts", "bank/pay/a.ts", "bank/pay/b.ts"], houseOf = (file: number): number => file < 2 ? 0 : 1;
/** A song of so many phrases of ten seconds, with what each of them was spent on: one change a second. */
function song(on: readonly (readonly number[])[]): [Piece, Moment[]] { const moments = on.flatMap((files, p) => Array.from({ length: files.length ? 10 : 0 }, (_, i): Moment => ({ at: 1000 * (10 * p + i), came: [], changed: [...files], left: [] }))); let k = 0; const told = on.flatMap((files, p) => Array.from({ length: files.length ? 10 : 0 }, (_, i) => ({ at: 10 * p + i, moment: k++ }))); return [{ score: { notes: [], rings: [], starts: on.map((_, p) => 10 * p), ends: [], length: 10 * on.length, pulse: [] }, slices: [], told, strokes: 0, changes: 0 }, moments]; }
const cut = (on: readonly (readonly number[])[]): [number, number[]][] => { const [piece, moments] = song(on); return chaptersOf(piece, moments, paths, houseOf).map(({ at, houses }) => [at, houses]); };

describe("the chapters of a song", () => {
  it("begin where the work went elsewhere", () => { expect(cut([[0, 1], [0], [0, 1], [2], [2, 3], [3, 2], [2], [2, 3]])).toEqual([[0, [0]], [30, [1]]]); });
  it("begin where a busy time became a quiet one, though it is the same place", () => { const many = [0, 1, 0, 1, 0, 1], [piece, moments] = song([many, many, many, many, many, [0, 1], [0, 1], [0, 1]]); const fewer = moments.filter((_, k) => k < 50 || k % 10 === 0), told = piece.told.filter((_, k) => k < 50 || k % 10 === 0).map(({ at }, k) => ({ at, moment: k })); expect(chaptersOf({ ...piece, told }, fewer, paths, houseOf).map(({ at }) => at)).toEqual([0, 50]); });
  it("are as many as there is time for, none of them a moment long, and none where a song is short", () => {
    expect(cut([[0], [2], [0], [2]])).toEqual([]); const many = cut(Array.from({ length: 90 }, (_, p) => p % 7 < 4 ? [0, 1] : [2])); expect(many.length).toBe(12); many.forEach(([at], i) => { if (i) expect(at - many[i - 1][0]).toBeGreaterThanOrEqual(16); });
    // One odd phrase of ten seconds is no chapter.
    const odd = cut([[0], [0], [0], [0], [2], [0], [0], [0], [0], [0], [0], [0]]).map(([at]) => at); expect([...odd, 120].slice(1).every((at, i) => at - odd[i] >= 16)).toBe(true);
  });
  it("say from which change to which they go, and leave no change out", () => { const [piece, moments] = song([[0], [0, 1], [0], [2], [2], [3], [2, 3], [3]]), all = chaptersOf(piece, moments, paths, houseOf); expect(all[0].first).toBe(0); expect(all.at(-1)!.last).toBe(moments.length - 1); all.forEach((one, i) => { if (i) expect(one.first).toBe(all[i - 1].last + 1); }); });
});
