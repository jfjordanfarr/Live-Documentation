import { describe, expect, it } from "vitest";

import type { BezierTuning } from "../../types";
import { canThreadDuringMove, curveTo, routeBacktracks, threadedRoute, type RoutePoint } from "./branch-routing";

const tuning: BezierTuning = { stubFactor: 0.4, stubMin: 24, stubMaxOffset: 20, verticalOffset: 0.1 };

/** The cubic's points at `steps` parameters, from the command text `curveTo` returns. */
function sampleCurve(from: RoutePoint, command: string, steps = 24): RoutePoint[] {
  const numbers = command.match(/-?\d+(?:\.\d+)?/gu)!.map(Number);
  if (command.startsWith("Q")) {
    const [cx, cy, x, y] = numbers;
    return Array.from({ length: steps + 1 }, (_, i) => { const t = i / steps, u = 1 - t; return { x: u * u * from.x + 2 * u * t * cx + t * t * x, y: u * u * from.y + 2 * u * t * cy + t * t * y }; });
  }
  const [c1x, c1y, c2x, c2y, x, y] = numbers;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps, u = 1 - t;
    return { x: u ** 3 * from.x + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t ** 3 * x, y: u ** 3 * from.y + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t ** 3 * y };
  });
}

describe("threaded routes", () => {
  it("detects backward travel in the actual route, including internal reversals and overshooting cubics", () => {
    const from = { x: 0, y: 0 }, to = { x: 200, y: 100 };
    expect(routeBacktracks([{ kind: "curve", from, to }], tuning)).toBe(false);
    expect(routeBacktracks([{ kind: "curve", from: to, to: from }], tuning)).toBe(true);
    const reversedLane = threadedRoute(from, to, [{ left: 150, right: 100, y: 50 }], tuning);
    expect(routeBacktracks(reversedLane.pieces, tuning)).toBe(true);
    const tight = { ...tuning, stubMin: 44 }, end = { x: 30, y: 100 };
    const points = sampleCurve(from, curveTo(from, end, tight));
    expect(points.some((point, i) => i > 0 && point.x < points[i - 1].x)).toBe(true);
    expect(routeBacktracks([{ kind: "curve", from, to: end }], tight)).toBe(true);
    expect(routeBacktracks([{ kind: "curve", from, to: { x: 10, y: 100 } }], tight)).toBe(false);
  });

  const cards = [
    { left: 0, right: 240, top: 100, bottom: 300 },
    { left: 340, right: 580, top: 60, bottom: 380 },
    { left: 340, right: 580, top: 440, bottom: 700 },
    { left: 680, right: 920, top: 200, bottom: 500 }
  ];
  const from = { x: 246, y: 150 }, to = { x: 674, y: 300 };
  const lane = { left: 332, right: 588, y: 410 };

  it("runs forward through the lane and never enters a card", () => {
    const route = threadedRoute(from, to, [lane], tuning);
    expect(route.d).not.toMatch(/NaN|Infinity/);
    expect(route.d.startsWith(`M ${from.x} ${from.y}`)).toBe(true);
    expect(route.d.endsWith(`${to.x} ${to.y}`)).toBe(true);
    expect(route.pieces.map(piece => piece.kind)).toEqual(["curve", "lane", "curve"]);
    let x = from.x;
    for (const piece of route.pieces) {
      const points = piece.kind === "lane" ? [piece.from, piece.to] : sampleCurve(piece.from, curveTo(piece.from, piece.to, tuning));
      for (const point of points) {
        expect(point.x).toBeGreaterThanOrEqual(x - 0.01);
        x = Math.max(x, point.x);
        expect(cards.some(card => point.x > card.left && point.x < card.right && point.y > card.top && point.y < card.bottom), `(${point.x}, ${point.y}) is inside a card`).toBe(false);
      }
      if (piece.kind === "lane") expect([piece.from.y, piece.to.y]).toEqual([lane.y, lane.y]);
    }
  });

  it("threads two columns with one lane each, in order", () => {
    const route = threadedRoute(from, { x: 1020, y: 90 }, [lane, { left: 672, right: 928, y: 520 }], tuning);
    expect(route.pieces.map(piece => piece.kind)).toEqual(["curve", "lane", "curve", "lane", "curve"]);
    expect(route.pieces.filter(piece => piece.kind === "lane").map(piece => piece.from.y)).toEqual([410, 520]);
    expect(route.d.split(" L ")).toHaveLength(3);
  });

  it("runs straight from a pin short of its column's edge to the gutter before curving, and straight in from the gutter, the pieces unchanged", () => {
    // The offering card ends 60 px before its column's widest; the using card's column begins 20 px before its pin.
    const short = { x: 180, y: 150 }, clearance = { leaving: 250, arriving: 660 };
    const route = threadedRoute(short, to, [lane], tuning, clearance);
    expect(route.d.startsWith(`M 180 150 L 250 150 C`)).toBe(true);
    expect(route.d.endsWith(`L 674 300`)).toBe(true);
    expect(route.pieces.map(piece => piece.kind)).toEqual(["curve", "lane", "curve"]);
    expect(route.pieces[0].from).toEqual({ x: 250, y: 150 });
    expect(route.pieces[2].to).toEqual({ x: 660, y: 300 });
    // The straight runs never cross a card, and every curve begins and ends in a gutter.
    for (const piece of route.pieces.filter(piece => piece.kind === "curve")) {
      for (const point of sampleCurve(piece.from, curveTo(piece.from, piece.to, tuning))) {
        expect(cards.some(card => point.x > card.left && point.x < card.right && point.y > card.top && point.y < card.bottom), `(${point.x}, ${point.y}) is inside a card`).toBe(false);
      }
    }
    // One curve across one gutter, with the same runs.
    const single = threadedRoute(short, { x: 334, y: 200 }, [], tuning, { leaving: 250, arriving: 330 });
    expect(single.d).toBe(`M 180 150 L 250 150 ${curveTo({ x: 250, y: 150 }, { x: 330, y: 200 }, tuning)} L 334 200`);
    expect(single.pieces).toEqual([{ kind: "curve", from: { x: 250, y: 150 }, to: { x: 330, y: 200 } }]);
    // A pin at or past its column's edge, or a clearance beyond the wire's reach, adds no run.
    expect(threadedRoute(from, to, [lane], tuning, { leaving: 246, arriving: 674 }).d).toBe(threadedRoute(from, to, [lane], tuning).d);
    expect(threadedRoute(from, to, [lane], tuning, { leaving: 400, arriving: 300 }).d).toBe(threadedRoute(from, to, [lane], tuning).d);
    expect(routeBacktracks(route.pieces, tuning)).toBe(false);
  });

  it("curves leave to the right and arrive from the left, and a near-vertical hop is a quadratic", () => {
    const cubic = curveTo({ x: 0, y: 0 }, { x: 200, y: 80 }, tuning);
    const [c1x, , c2x] = cubic.match(/-?\d+(?:\.\d+)?/gu)!.map(Number);
    expect(c1x).toBeGreaterThan(0);
    expect(c2x).toBeLessThan(200);
    expect(curveTo({ x: 0, y: 0 }, { x: 10, y: 80 }, tuning).startsWith("Q")).toBe(true);
  });

  it("allows lane threading during a layout move only when pins, clearances, and lanes stay strictly monotone left-to-right", () => {
    expect(canThreadDuringMove(from, to, [lane], { leaving: 250, arriving: 660 })).toBe(true);
    expect(canThreadDuringMove(from, to, [], { leaving: 250, arriving: 660 })).toBe(true);
    // Destination lane sitting left of the gliding source pin or right of the target pin must fall back to a direct curve.
    expect(canThreadDuringMove({ x: 400, y: 150 }, to, [lane], { leaving: 410, arriving: 660 })).toBe(false);
    expect(canThreadDuringMove(from, { x: 500, y: 300 }, [lane], { leaving: 250, arriving: 490 })).toBe(false);
    // Destination clearance overshooting past the arriving pin (e.g. entering cards at destination x) must reject threading.
    expect(canThreadDuringMove(from, to, [lane], { leaving: 900, arriving: 660 })).toBe(false);
    expect(canThreadDuringMove(from, to, [], { leaving: 700, arriving: 660 })).toBe(false);
    // Non-finite column bounds (empty column while entering cards are excluded) must reject threading.
    expect(canThreadDuringMove(from, to, [lane], { leaving: -Infinity, arriving: Infinity })).toBe(false);
    // Reversed gliding endpoints must reject threading.
    expect(canThreadDuringMove(to, from, [])).toBe(false);
  });
});
