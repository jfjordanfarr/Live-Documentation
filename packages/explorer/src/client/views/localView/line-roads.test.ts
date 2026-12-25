import { describe, expect, it } from "vitest";

import type { PosedItem } from "./branch-motion";
import { layRoads, roadShape, setApart, trackOf, type RoadLine, type Track } from "./line-roads";
import type { Port } from "./line-ways";

const LOOK = { price: 1, width: 3, apart: 10 };
const card = (id: string, left: number, top: number, height = 72): PosedItem => ({ id, host: "", left, top, width: 288, height });
const mapOf = (...cards: PosedItem[]): Map<string, PosedItem> => new Map(cards.map(each => [each.id, each]));
const out = (item: PosedItem, y: number): Port => ({ x: item.left + item.width, y: item.top + y, edge: "right" });
const into = (item: PosedItem, y: number): Port => ({ x: item.left, y: item.top + y, edge: "left" });
const tracksOf = (lines: readonly RoadLine[], items: ReadonlyMap<string, PosedItem>, look = LOOK, folders: Parameters<typeof layRoads>[3] = []): Map<string, Track> => {
  const laid = layRoads(lines, items, look, folders);
  return new Map(lines.map(line => [line.id, trackOf(line.from, line.to, laid.get(line.id)!.way, items)]));
};
/** How wide a drawn road is where a level or an upright cut goes through it: the union of its parts there. */
function widthAt(path: string, axis: "x" | "y", place: number, from = -Infinity, to = Infinity): number {
  const spans: Array<[number, number]> = path.split("Z").filter(Boolean).flatMap(part => {
    const points = part.slice(1).split("L").map(pair => pair.split(" ").map(Number)).map(([x, y]) => axis === "y" ? { cut: y, along: x } : { cut: x, along: y }), hits: number[] = [];
    points.forEach((a, index) => { const b = points[(index + 1) % points.length]; if ((a.cut <= place) !== (b.cut <= place)) hits.push(a.along + (b.along - a.along) * (place - a.cut) / (b.cut - a.cut)); });
    hits.sort((a, b) => a - b);
    return hits.length > 1 ? [[hits[0], hits.at(-1)!] as [number, number]] : [];
  });
  let sum = 0, end = from;
  for (const [a, b] of spans.sort((p, q) => p[0] - q[0])) { const start = Math.max(a, end), stop = Math.min(b, to); if (stop > start) { sum += stop - start; end = stop; } }
  return sum;
}

describe("lines of one road that begin at different names", () => {
  // Two cards three columns apart, with clear ground between them: each line alone would run straight on from its own name.
  const far = card("far", 1296, 0, 300), near = card("near", 0, 0, 300), items = mapOf(near, card("a", 432, 600), card("b", 864, 600), far);
  const lines = [40, 100, 160, 220].map((y, n): RoadLine => ({ id: String(n), road: "near far", from: out(near, y), to: into(far, 220), ownItems: ["near", "far"] })), tracks = [...tracksOf(lines, items).values()];

  it("are together from the first room between two columns to the last", () => {
    for (const x of [500, 800, 1100]) {
      const heights = tracks.map(track => { const at = track.findIndex((point, n) => n > 0 && track[n - 1].x <= x && point.x > x); return Math.round(track[at].y); });
      expect(new Set(heights).size, `${x} across`).toBe(1);
    }
  });

  it("keep to the room between two columns, however many roads go through it", () => {
    const many = Array.from({ length: 12 }, (_, road) => Array.from({ length: 12 }, (_, n): RoadLine => ({ id: `${road} ${n}`, road: `road ${road}`, from: out(near, 20 + n), to: into(card("low", 432, 600), 10 + road), ownItems: ["near", "low"] }))).flat();
    for (const track of tracksOf(many, mapOf(near, card("low", 432, 600))).values()) for (const { x } of track) { expect(x).toBeGreaterThanOrEqual(288); expect(x).toBeLessThanOrEqual(432); }
  });
});

describe("lines that run together", () => {
  const users = Array.from({ length: 5 }, (_, n) => card(`u${n}`, 0, n * 120)), held = card("held", 432, 900, 200), items = mapOf(...users, held);
  const lines = users.map((user, n): RoadLine => ({ id: String(n), road: "held in", from: out(user, 40), to: into(held, 60), ownItems: [user.id, "held"] })), tracks = [...tracksOf(lines, items).values()];

  it("lie on one another between two columns, in the middle of the room there", () => {
    for (const track of tracks) expect(track[1].x).toBe((288 + 432) / 2);
  });

  it("are one wire, as many times as wide as there are lines in it at each place", () => {
    const path = roadShape(tracks, LOOK.width);
    // Between the second and the third pin two lines have joined, and so on down to all five.
    [1, 2, 3, 4, 5].forEach(count => expect(widthAt(path, "y", count * 120 + 20, 340, 380), `${count} lines`).toBeCloseTo(count * LOOK.width, 1));
  });

  it("are drawn as wide as the ones that are lit, when only some are", () => {
    expect(widthAt(roadShape(tracks.slice(0, 2), LOOK.width), "y", 700, 340, 380)).toBeCloseTo(2 * LOOK.width, 1);
  });

  it("leave no gap anywhere between a pin and the far end", () => {
    const path = roadShape(tracks, LOOK.width);
    for (let y = 60; y < 940; y += 7) expect(widthAt(path, "y", y, 340, 380), `at height ${y}`).toBeGreaterThan(1);
    for (let x = 290; x < 432; x += 7) expect(widthAt(path, "x", x), `at ${x} across`).toBeGreaterThan(1);
  });

  it("are as wide as they are many also where they run straight on from a pin, past the rows beside it", () => {
    const track: Track = [{ x: 0, y: 0 }, { x: 700, y: 0 }], path = roadShape(Array.from({ length: 12 }, () => track), 3);
    expect(widthAt(path, "x", 350)).toBeCloseTo(36, 1);
    expect(widthAt(path, "x", 40), "beside the pin it keeps to its row").toBeLessThanOrEqual(20);
  });

  it("have no pinch where two bends meet in a short climb", () => {
    const track: Track = [{ x: 0, y: 0 }, { x: 72, y: 0 }, { x: 72, y: 30 }, { x: 144, y: 30 }], path = roadShape([track, track, track, track], 3);
    expect(widthAt(path, "y", 15)).toBeGreaterThan(9);
  });
});

describe("the way a road takes", () => {
  it("is the one an earlier line of it has taken, where that is not much longer", () => {
    // Two files and a wall between them and the held one: over the wall is a little nearer for the second, under it runs the road.
    const a = card("a", 0, 500), b = card("b", 0, 200), wall = card("wall", 432, 200, 360), held = card("held", 864, 300), items = mapOf(a, b, wall, held);
    const line = (from: PosedItem): RoadLine => ({ id: from.id, road: "held in", from: out(from, 40), to: into(held, 40), ownItems: [from.id, "held"] });
    const heights = (price: number): number[] => tracksOf([line(a), line(b)], items, { ...LOOK, price }).get("b")!.map(({ y }) => y);
    expect(Math.min(...heights(0)), "each its own way").toBeLessThan(200);
    expect(Math.max(...heights(2)), "the way the road runs").toBeGreaterThan(560);
  });

  it("is one for all that joins the same two cards", () => {
    const a = card("a", 0, 0, 300), wall = card("wall", 432, 0, 300), held = card("held", 864, 0, 300), items = mapOf(a, wall, held);
    const lines = [40, 100, 160, 260].map((y): RoadLine => ({ id: String(y), road: "held in", from: out(a, y), to: into(held, 300 - y), ownItems: ["a", "held"] })), tracks = [...tracksOf(lines, items).values()];
    expect(new Set(tracks.map(track => track.length > 3 ? Math.round(track[2].y) : 0)).size).toBe(1);
  });

  it("keeps clear of the cards it passes by its own width", () => {
    // Twelve lines through a gap of 80 between two cards: straight on from their pin they would lie on the upper one.
    const a = card("a", 0, 0, 300), upper = card("upper", 432, 0, 130), lower = card("lower", 432, 210), held = card("held", 864, 0, 300), items = mapOf(a, upper, lower, held);
    const lines = Array.from({ length: 12 }, (_, n): RoadLine => ({ id: String(n), road: "held in", from: out(a, 140), to: into(held, 20 + n * 24), ownItems: ["a", "held"] })), path = roadShape([...tracksOf(lines, items).values()], LOOK.width);
    const half = widthAt(path, "x", 576) / 2, [{ y }] = [...tracksOf(lines, items).values()][0].slice(2);
    expect(half * 2).toBeCloseTo(36, 1);
    expect(y - half).toBeGreaterThan(130);
    expect(y + half).toBeLessThan(210);
  });
});

describe("two roads in one room", () => {
  it("stand beside one another between two columns", () => {
    const [a, b, c, d] = [card("a", 0, 0), card("b", 0, 600), card("c", 432, 0), card("d", 432, 600)], items = mapOf(a, b, c, d);
    const tracks = tracksOf([{ id: "down", road: "d in", from: out(a, 40), to: into(d, 40), ownItems: ["a", "d"] }, { id: "up", road: "c in", from: out(b, 40), to: into(c, 40), ownItems: ["b", "c"] }], items);
    expect(Math.abs(tracks.get("down")![1].x - tracks.get("up")![1].x)).toBe(LOOK.apart + LOOK.width);
  });

  it("stand over one another where both run level, whatever height each would have chosen", () => {
    const free = { low: 0, high: 200 }, wide = { half: 8, from: 0, to: 500 };
    const [first, second] = setApart([{ at: 90, ...wide, ...free }, { at: 93, ...wide, ...free }], 10);
    expect(second - first).toBeCloseTo(26);
    expect((first + second) / 2, "neither is asked to give way more than the other").toBeCloseTo(91.5);
  });

  it("come nearer to one another where the room is too low for both, and stay in it", () => {
    const [first, second] = setApart([{ at: 20, half: 8, from: 0, to: 500, low: 0, high: 40 }, { at: 20, half: 8, from: 0, to: 500, low: 0, high: 40 }], 10);
    expect(second - first).toBeGreaterThanOrEqual(17);
    expect(first - 8).toBeGreaterThanOrEqual(1);
    expect(second + 8).toBeLessThanOrEqual(39);
  });

  it("leave each other alone where they do not pass one another", () => {
    const free = { low: 0, high: 100, half: 8 };
    expect(setApart([{ at: 30, from: 0, to: 100, ...free }, { at: 33, from: 100, to: 200, ...free }], 10)).toEqual([30, 33]);
  });
});
