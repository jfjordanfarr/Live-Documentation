import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";

import { orderBranches, type ForwardReference, type OrderInput } from "./branch-order";
import { forgetSolvedSystems, NetworkSimplexSolve, networkSimplexStats, rankByNetworkSimplex, type Constraint } from "./network-simplex";

/**
 * Three pins on a file that many others use, recorded from the page on 2026-12-03 (the pin-on-a-hub record of that
 * day): dbatools at `067b215bf843`, `Get-DbatoolsConfigValue.ps1` (91 cards), `Get-DbaDatabase.ps1` (223) and
 * `Connect-DbaInstance.ps1` (706). Each fixture holds what the placement's solver and the orderer were given for the
 * first arrangement, with a few of the continuing search's trials, and what they gave. Every change made to either for
 * speed must give the same price and the same positions on every recorded input; the time is what may change, and each
 * call's is printed as the oracle's measurement, the first arrangement apart from the search's trials.
 */

interface RecordedSystem { phase: "first" | "search"; count: number; flat: number[]; cost: number; optimal: boolean; position: number[] }
interface RecordedOrder {
  phase: "first" | "search";
  input: {
    columns: string[][]; directoryOf: [string, string][]; rows: [string, string[]][]; movable: string[] | null; edges: ForwardReference[];
    internal: [string, [string, string][]][] | null; leading: string[] | null; sweeps: number | null; seed: number | null; start: string[][] | null;
  };
  output: { columns: string[][]; rows: [string, string[]][]; crossings: number };
}
interface Fixture { pin: string; cards: number; simplex: RecordedSystem[]; order: RecordedOrder[] }

/**
 * The pin of 706 cards takes about a minute in Node on a loaded machine, too long for every run of the unit suite: it
 * runs when asked, as the benchmark (`LIVE_DOCUMENTATION_HUB_BENCH=1 npx vitest run hub-pins`); the two smaller run always.
 */
const PINS = process.env.LIVE_DOCUMENTATION_HUB_BENCH === "1" ? ["hub-91", "hub-223", "hub-706"] : ["hub-91", "hub-223"];

function load(name: string): Fixture {
  return JSON.parse(gunzipSync(readFileSync(path.join(__dirname, "__fixtures__", `${name}.json.gz`))).toString("utf8")) as Fixture;
}

function constraintsOf(flat: readonly number[]): Constraint[] {
  const constraints: Constraint[] = [];
  for (let index = 0; index < flat.length; index += 4) constraints.push({ tail: flat[index], head: flat[index + 1], delta: flat[index + 2], weight: flat[index + 3] });
  return constraints;
}

function orderInputOf(recorded: RecordedOrder["input"]): OrderInput {
  const directories = new Map(recorded.directoryOf);
  const movable = recorded.movable ? new Set(recorded.movable) : null;
  return {
    columns: recorded.columns,
    directoryOf: id => directories.get(id) ?? "",
    rows: new Map(recorded.rows),
    ...(movable ? { movable: (row: string) => movable.has(row) } : {}),
    edges: recorded.edges,
    ...(recorded.internal ? { internal: new Map(recorded.internal) } : {}),
    ...(recorded.leading ? { leading: new Set(recorded.leading) } : {}),
    ...(recorded.sweeps !== null ? { sweeps: recorded.sweeps } : {}),
    ...(recorded.seed !== null ? { seed: recorded.seed } : {}),
    ...(recorded.start ? { start: recorded.start } : {})
  };
}

const timed = <T>(run: () => T): { value: T; ms: number } => { const started = performance.now(); const value = run(); return { value, ms: performance.now() - started }; };

describe("pins on a hub, recorded from the page", () => {
  for (const name of PINS) {
    it(`${name}: the solver and the orderer give what they gave on the page`, () => {
      const fixture = load(name);
      const times = { first: { simplex: 0, order: 0, calls: 0 }, search: { simplex: 0, order: 0, calls: 0 } };
      for (const system of fixture.simplex) {
        const { value, ms } = timed(() => rankByNetworkSimplex(system.count, constraintsOf(system.flat)));
        expect(value.cost, `${name}: a system of ${system.count} nodes`).toBe(system.cost);
        expect(value.optimal).toBe(system.optimal);
        expect(value.position).toEqual(system.position);
        times[system.phase].simplex += ms;
        times[system.phase].calls++;
      }
      for (const recorded of fixture.order) {
        const { value, ms } = timed(() => orderBranches(orderInputOf(recorded.input)));
        expect(value.crossings, `${name}: an order of ${recorded.input.columns.flat().length} cards`).toBe(recorded.output.crossings);
        expect(value.columns).toEqual(recorded.output.columns);
        expect([...value.rows]).toEqual(recorded.output.rows);
        times[recorded.phase].order += ms;
      }
      console.log(`${name} (${fixture.cards} cards): first arrangement ${fixture.simplex.filter(s => s.phase === "first").length} solves ${times.first.simplex.toFixed(0)} ms, `
        + `${fixture.order.filter(o => o.phase === "first").length} orders ${times.first.order.toFixed(0)} ms; search trials recorded `
        + `${fixture.simplex.filter(s => s.phase === "search").length} solves ${times.search.simplex.toFixed(0)} ms, ${fixture.order.filter(o => o.phase === "search").length} orders ${times.search.order.toFixed(0)} ms`);
    }, 300_000);

    it(`${name}: a system already solved is solved once, the answers unchanged`, () => {
      // The first arrangement lays out ten starts, and where two starts' orders come out the same their placements ask
      // for the same system: the pin of 223 cards asks for one four times (2026-12-03, the record's third section).
      const fixture = load(name);
      const first = fixture.simplex.filter(s => s.phase === "first");
      const distinct = new Set(first.map(s => JSON.stringify([s.count, s.flat]))).size;
      forgetSolvedSystems();
      const before = { ...networkSimplexStats };
      for (const system of first) {
        const value = rankByNetworkSimplex(system.count, constraintsOf(system.flat));
        expect(value.cost).toBe(system.cost);
        expect(value.position).toEqual(system.position);
      }
      expect(networkSimplexStats.calls - before.calls).toBe(first.length);
      expect(networkSimplexStats.solves - before.solves, `${name}: ${first.length} systems asked for, ${distinct} of them distinct`).toBe(distinct);
    }, 300_000);

    it(`${name}: a solve taken in slices keeps every constraint at every stop and ends on the recorded answer`, () => {
      const fixture = load(name);
      // The first arrangement's distinct systems, each read at its feasible tree and after every 7th pivot.
      const seen = new Set<string>();
      for (const system of fixture.simplex.filter(s => s.phase === "first")) {
        const key = JSON.stringify(system.flat);
        if (seen.has(key)) continue;
        seen.add(key);
        const constraints = constraintsOf(system.flat);
        const solve = new NetworkSimplexSolve(system.count, constraints);
        let stops = 0;
        for (;;) {
          const stood = solve.ranking();
          expect(constraints.every(c => c.tail === c.head || stood.position[c.head] - stood.position[c.tail] >= c.delta), `${name}: valid at stop ${stops}`).toBe(true);
          if (solve.pivot(Number.POSITIVE_INFINITY, 7)) break;
          stops++;
        }
        const end = solve.ranking();
        expect(end.cost).toBe(system.cost);
        expect(end.optimal).toBe(system.optimal);
        expect(end.position).toEqual(system.position);
        expect(stops).toBeGreaterThan(0);
      }
    }, 300_000);
  }
});
