import { describe, expect, it } from "vitest";

import { comparePrices, constrainedFewestReturnsOrder, fewestReturnsOrder, EXACT_LIMIT, exactOrder, greedyOrder, improvedOrder, priceOf, type CycleWeights } from "./cycle-order";

/** A seeded generator, so that every run draws the same cycles. */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A cycle of n files: a ring, so that every file is in it, with each other pair joined with the given chance, by one
 * to four references each way.
 */
function generated(n: number, chance: number, next: () => number): number[][] {
  const weight = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let v = 0; v < n; v++) weight[v][(v + 1) % n] = 1 + Math.floor(next() * 4);
  for (let p = 0; p < n; p++) for (let c = 0; c < n; c++) if (p !== c && next() < chance) weight[p][c] += 1 + Math.floor(next() * 4);
  return weight;
}

function permutations(n: number): number[][] {
  if (n === 0) return [[]];
  return permutations(n - 1).flatMap(order => Array.from({ length: n }, (_, at) => [...order.slice(0, at), n - 1, ...order.slice(at)]));
}

/** Whether some single file moved to another place lowers the order's price. */
function lowerByOneMove(order: readonly number[], weight: CycleWeights, greedy: readonly number[]): boolean {
  const price = priceOf(order, weight, greedy);
  for (let from = 0; from < order.length; from++) for (let to = 0; to < order.length; to++) {
    if (from === to) continue;
    const moved = [...order];
    const [file] = moved.splice(from, 1);
    moved.splice(to, 0, file);
    if (comparePrices(priceOf(moved, weight, greedy), price) < 0) return true;
  }
  return false;
}

/** The references that read backward in an order, as provider and consumer: all the picture shows of the order. */
function returning(order: readonly number[], weight: CycleWeights): string[] {
  const place = new Map(order.map((v, i) => [v, i]));
  return weight.flatMap((row, p) => row.flatMap((w, c) => (w > 0 && place.get(c)! < place.get(p)! ? [`${p} to ${c}`] : [])));
}

describe("the order of a cycle's files", () => {
  it("prices an order by its returning references, then the pairs they return between, then the joined pairs it turns from the greedy order's", () => {
    // 0 uses 1 three times, 1 uses 0 once, and 2 uses 0.
    const weight = [[0, 1, 1], [3, 0, 0], [0, 0, 0]];
    const greedy = [0, 1, 2];
    expect(priceOf(greedy, weight, greedy)).toEqual({ backward: 3, pairs: 1, turned: 0 });
    expect(priceOf([1, 0, 2], weight, greedy)).toEqual({ backward: 1, pairs: 1, turned: 1 });
    expect(comparePrices({ backward: 1, pairs: 5, turned: 5 }, { backward: 2, pairs: 0, turned: 0 })).toBeLessThan(0);
    expect(comparePrices({ backward: 2, pairs: 1, turned: 5 }, { backward: 2, pairs: 2, turned: 0 })).toBeLessThan(0);
    expect(comparePrices({ backward: 2, pairs: 1, turned: 0 }, { backward: 2, pairs: 1, turned: 1 })).toBeLessThan(0);
    // Two files no reference joins turn nothing when they swap: the price reads only what the picture shows.
    expect(priceOf([1, 0, 2], [[0, 0, 1], [0, 0, 1], [0, 0, 0]], [0, 1, 2]).turned).toBe(0);
  });

  it("finds the cheapest order exactly, as trying every order does, on generated cycles", () => {
    const next = random(20261116);
    for (let trial = 0; trial < 120; trial++) {
      const n = 2 + (trial % 6);
      const weight = generated(n, [0.15, 0.4, 0.8][trial % 3], next);
      const greedy = greedyOrder(weight, false);
      const cheapest = permutations(n).map(order => priceOf(order, weight, greedy)).sort(comparePrices)[0];
      const found = exactOrder(weight, greedy);
      expect([...found].sort((a, b) => a - b), "every file once").toEqual(Array.from({ length: n }, (_, i) => i));
      expect(priceOf(found, weight, greedy), `trial ${trial}, ${JSON.stringify(weight)}`).toEqual(cheapest);
    }
  });

  it("keeps the greedy order's returns where that order is already the cheapest", () => {
    const next = random(7);
    let kept = 0;
    for (let trial = 0; trial < 200; trial++) {
      const weight = generated(2 + (trial % 5), 0.3, next);
      const greedy = greedyOrder(weight, false);
      const found = fewestReturnsOrder(weight);
      const greedyPrice = priceOf(greedy, weight, greedy), price = priceOf(found, weight, greedy);
      if (greedyPrice.backward === price.backward && greedyPrice.pairs === price.pairs) { expect(returning(found, weight)).toEqual(returning(greedy, weight)); kept++; }
    }
    expect(kept, "the generated cycles include many whose order is already a minimum").toBeGreaterThan(50);
  });

  it(`improves a cycle too large for the exact search, of more than ${EXACT_LIMIT} files, to an order no single move can lower`, () => {
    const next = random(3);
    for (const n of [EXACT_LIMIT + 1, 16, 25]) {
      const weight = generated(n, 0.12, next);
      const greedy = greedyOrder(weight, false);
      const found = fewestReturnsOrder(weight);
      expect([...found].sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i));
      expect(lowerByOneMove(found, weight, greedy), `${n} files`).toBe(false);
      expect(comparePrices(priceOf(found, weight, greedy), priceOf(greedyOrder(weight, true), weight, greedy))).toBeLessThanOrEqual(0);
    }
    // A ring of twenty files, one reference each but for the lightest, which alone returns.
    const ring = Array.from({ length: 20 }, (_, p) => Array.from({ length: 20 }, (_, c) => (c === (p + 1) % 20 ? (p === 13 ? 1 : 2) : 0)));
    const order = fewestReturnsOrder(ring);
    expect(priceOf(order, ring, greedyOrder(ring, false)).backward).toBe(1);
    expect(order[0], "file 14, whose only provider is file 13, stands first").toBe(14);
  });

  it("ends the large cycle's path, run on small cycles, where no single move lowers the price and never below the exact order", () => {
    // The large cycle's path, run on small cycles that the exact search can check.
    const next = random(11);
    for (let trial = 0; trial < 60; trial++) {
      const weight = generated(3 + (trial % 6), 0.3, next);
      const greedy = greedyOrder(weight, false);
      const improved = improvedOrder(greedyOrder(weight, true), weight, greedy);
      expect(lowerByOneMove(improved, weight, greedy)).toBe(false);
      expect(comparePrices(priceOf(improved, weight, greedy), priceOf(exactOrder(weight, greedy), weight, greedy))).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("constrained cycle ordering around a fixed spine", () => {
  interface ConstrainedPrice { backward: number; pairs: number; beforeSpine: number }

  function constrainedPriceOf(order: readonly number[], spineCount: number, weight: CycleWeights): ConstrainedPrice {
    const price: ConstrainedPrice = { backward: 0, pairs: 0, beforeSpine: 0 };
    for (let i = 0; i < order.length; i++) for (let j = i + 1; j < order.length; j++) {
      const u = order[i], v = order[j];
      price.backward += weight[v][u];
      if (weight[v][u] > 0) price.pairs++;
      if (u >= spineCount && v < spineCount) price.beforeSpine++;
    }
    return price;
  }

  const compareConstrained = (a: ConstrainedPrice, b: ConstrainedPrice): number =>
    a.backward - b.backward || a.pairs - b.pairs || a.beforeSpine - b.beforeSpine;

  const respectsSpine = (order: readonly number[], spineCount: number): boolean => {
    let lastSpine = -1;
    for (const v of order) {
      if (v < spineCount) {
        if (v !== lastSpine + 1) return false;
        lastSpine = v;
      }
    }
    return lastSpine === spineCount - 1;
  };

  it("matches exhaustive spine-preserving permutation search exactly on randomized mixed cycles", () => {
    const next = random(20261211);
    for (let trial = 0; trial < 90; trial++) {
      const spineCount = 1 + (trial % 3);
      const freeCount = 1 + ((trial >> 1) % 4);
      const n = spineCount + freeCount;
      const weight = Array.from({ length: n }, () => new Array<number>(n).fill(0));
      for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) {
        if (u === v || (u < spineCount && v < spineCount)) continue;
        if (next() < 0.45) weight[u][v] = 1 + Math.floor(next() * 4);
      }
      const validOrders = permutations(n).filter(order => respectsSpine(order, spineCount));
      const optimal = validOrders.map(order => constrainedPriceOf(order, spineCount, weight)).sort(compareConstrained)[0];
      const found = constrainedFewestReturnsOrder(spineCount, weight);
      expect(respectsSpine(found, spineCount), `trial ${trial}`).toBe(true);
      expect([...found].sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i));
      expect(constrainedPriceOf(found, spineCount, weight), `trial ${trial}`).toEqual(optimal);
    }
  });

  it("breaks mutual code<->doc ties cleanly to the right of the code spine without splitting adjacent code columns", () => {
    // Spine 0 -> 1 -> 2, free vertex 3 (ADR) mutually cites 0 and 2 with equal weight 1 each way.
    const weight = [
      [0, 0, 0, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 1],
      [1, 0, 1, 0]
    ];
    expect(constrainedFewestReturnsOrder(3, weight)).toEqual([0, 1, 2, 3]);
    // When the ADR only provides to spine 0 (weight 2) vs one return from spine 2 (weight 1), fewer returns wins.
    const providerHeavy = [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 1],
      [2, 0, 0, 0]
    ];
    expect(constrainedFewestReturnsOrder(3, providerHeavy)).toEqual([3, 0, 1, 2]);
  });

  it("handles large mixed cycles beyond the exact DP budget while preserving spine order and sliding past free clusters", () => {
    // 2 spine vertices (0, 1) and 14 tightly coupled free vertices (2..15) that all belong BEFORE spine 0:
    // strong intra-cluster edges + free 15 -> spine 0 (wt 10), only a weak spine 1 -> free 2 (wt 1) closes the cycle.
    const spineCount = 2;
    const freeCount = EXACT_LIMIT + 2;
    const n = spineCount + freeCount;
    const weight = Array.from({ length: n }, () => new Array<number>(n).fill(0));
    for (let i = 0; i + 1 < freeCount; i++) {
      weight[spineCount + i][spineCount + i + 1] = 5;
      weight[spineCount + i + 1][spineCount + i] = 1;
    }
    weight[n - 1][0] = 10;
    weight[1][spineCount] = 1;
    const order = constrainedFewestReturnsOrder(spineCount, weight);
    expect(respectsSpine(order, spineCount)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i));
    // Sliding spine vertices rightward moves the entire free cluster left of spine 0, avoiding the weight-10 back-edge.
    expect(order.indexOf(n - 1)).toBeLessThan(order.indexOf(0));
    expect(constrainedPriceOf(order, spineCount, weight).backward).toBe(freeCount - 1 + 1);
  });
});
