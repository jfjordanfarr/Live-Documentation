import { describe, expect, it } from "vitest";

import type { PosedItem } from "./branch-motion";
import { drawWay, findWay, isClear, type Edge, type Port, type Room } from "./line-ways";

/** How far a line runs from the edge it runs beside, and room for one between two cards. */
const LANE = 12, ROOM = 2 * LANE;
const card = (id: string, left: number, top: number, width = 100, height = 80): PosedItem => ({ id, host: "", left, top, width, height });
const on = ({ left, top, width, height }: PosedItem, edge: Edge): Port => ({
  edge, x: edge === "left" ? left : edge === "right" ? left + width : left + width / 2, y: edge === "top" ? top : edge === "bottom" ? top + height : top + height / 2
});
const board = (...cards: PosedItem[]): Map<string, PosedItem> => new Map(cards.map(each => [each.id, each]));

type Point = [number, number];
/** Points along a drawn path of straight legs and rounded corners. */
function walk(path: string): Point[] {
  const words = path.split(" "), points: Point[] = [];
  let at: Point = [0, 0];
  for (let index = 0; index < words.length;) {
    const letter = words[index++], numbers: number[] = [];
    while (index < words.length && !/[A-Z]/u.test(words[index])) numbers.push(Number(words[index++]));
    const end: Point = [numbers.at(-2)!, numbers.at(-1)!], [bx, by] = letter === "Q" ? numbers : [(at[0] + end[0]) / 2, (at[1] + end[1]) / 2];
    if (letter === "M") points.push(end);
    else for (let step = 1; step <= 40; step++) {
      const t = step / 40, u = 1 - t;
      points.push([u * u * at[0] + 2 * u * t * bx + t * t * end[0], u * u * at[1] + 2 * u * t * by + t * t * end[1]]);
    }
    at = end;
  }
  return points;
}
const crossed = (path: string, items: Iterable<PosedItem>): string[] => {
  const points = walk(path);
  return [...items].filter(each => points.some(([x, y]) => x > each.left + 1 && x < each.left + each.width - 1 && y > each.top + 1 && y < each.top + each.height - 1)).map(each => each.id);
};

describe("a line's way between two cards", () => {
  it("does not cut the corner where the folder that holds both has a step in its edge", () => {
    const a = card("a", 0, 100), b = card("b", 200, 0, 100, 200), items = board(a, b), high = { ...on(b, "left"), y: 30 };
    const inside = [{ left: -20, right: 110, top: 80, bottom: 220 }, { left: 110, right: 185, top: 80, bottom: 220 }, { left: 185, right: 320, top: -10, bottom: 220 }];
    expect(isClear(on(a, "right"), high, ["a", "b"], items)).toBe(true);
    expect(isClear(on(a, "right"), high, ["a", "b"], items, { round: [], inside })).toBe(false);
    expect(isClear(on(a, "right"), { ...high, y: 130 }, ["a", "b"], items, { round: [], inside })).toBe(true);
  });

  it("is one curve where nothing stands between them", () => {
    const a = card("a", 0, 0), b = card("b", 300, 40), items = board(a, b);
    expect(isClear(on(a, "right"), on(b, "left"), ["a", "b"], items)).toBe(true);
    expect(drawWay(on(a, "right"), on(b, "left"), null, items)).toMatch(/^M 100 40 C /u);
  });

  it("goes round a card that stands between them", () => {
    const a = card("a", 0, 0), b = card("b", 600, 0), wall = card("wall", 250, -200, 100, 500), items = board(a, b, wall);
    expect(isClear(on(a, "right"), on(b, "left"), ["a", "b"], items)).toBe(false);
    const { way } = findWay(on(a, "right"), on(b, "left"), items)!;
    expect(way.length).toBeGreaterThan(0);
    expect(crossed(drawWay(on(a, "right"), on(b, "left"), way, items), items.values())).toEqual([]);
  });

  it("passes over what stands on a card's top edge, and not behind it", () => {
    const a = card("a", 0, 0), b = card("b", 300, 0), plain = card("wall", 160, -10, 60, 400), pinned = { ...plain, above: 13 };
    const highest = (wall: PosedItem): number => {
      const items = board(a, b, wall), from = on(a, "right"), to = on(b, "left");
      return Math.min(...walk(drawWay(from, to, findWay(from, to, items)!.way, items)).map(([, y]) => y));
    };
    expect(highest(plain)).toBeCloseTo(plain.top - LANE);
    expect(highest(pinned)).toBeCloseTo(plain.top - 13 - LANE);
  });

  it("follows the cards it runs beside when they move", () => {
    const a = card("a", 0, 0), b = card("b", 600, 0), wall = card("wall", 250, -200, 100, 500), items = board(a, b, wall);
    const { way } = findWay(on(a, "right"), on(b, "left"), items)!;
    const moved = board(a, b, { ...wall, top: -260 });
    expect(crossed(drawWay(on(a, "right"), on(b, "left"), way, moved), moved.values())).toEqual([]);
  });

  it("finds a way with no card crossed on 300 crowded boards", () => {
    let state = 7;
    const roll = (below: number): number => { state = (state * 1_103_515_245 + 12_345) % 2_147_483_648; return Math.floor(state / 2_147_483_648 * below); };
    for (let round = 0; round < 300; round++) {
      const cards: PosedItem[] = [];
      for (let attempt = 0; attempt < 40; attempt++) {
        const next = card(`c${cards.length}`, roll(1600), roll(1200), 60 + roll(240), 30 + roll(260));
        if (cards.every(each => next.left >= each.left + each.width + ROOM || each.left >= next.left + next.width + ROOM || next.top >= each.top + each.height + ROOM || each.top >= next.top + next.height + ROOM)) cards.push(next);
      }
      const [a, b] = cards, edges: Edge[] = ["left", "right", "top", "bottom"], items = board(...cards);
      const from = on(a, edges[roll(4)]), to = on(b, edges[roll(4)]), found = findWay(from, to, items);
      expect(found, `board ${round}`).not.toBeNull();
      expect(crossed(drawWay(from, to, found!.way, items), cards), `board ${round}`).toEqual([]);
    }
  });

  it("passes between two cards that stand close where their folder leaves no other way, and touches neither", () => {
    const upper = card("upper", 0, 0), lower = { ...card("lower", 0, 92), above: 13 }, items = board(upper, lower);
    // The folder's name stands right over the upper card, and its foot right under the lower one.
    const room: Room = { inside: [{ left: -20, right: 120, top: 0, bottom: 176 }], beside: 12, round: [], between: [], names: [] };
    const from = on(lower, "right"), to = on(upper, "left");
    expect(findWay(from, to, items, room)).toBeNull();
    const points = walk(drawWay(from, to, findWay(from, to, items, { ...room, narrow: true })!.way, items));
    expect(points.every(([x, y]) => x > -20 && x < 120 && y > 0 && y < 176)).toBe(true);
    expect(points.some(([x, y]) => x > 40 && x < 60 && y > 80 && y < 92)).toBe(true);
    expect(points.filter(([x, y]) => x > 0 && x < 100 && (y < 80 || y > 92))).toEqual([]);
  });

  it("prefers the way with fewer turns", () => {
    const a = card("a", 0, 0), b = card("b", 400, 0);
    expect(findWay(on(a, "right"), on(b, "left"), board(a, b))!.way.length).toBe(0);
  });
});
