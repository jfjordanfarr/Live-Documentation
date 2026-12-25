import { describe, expect, it } from "vitest";

import { linesBack, type HeldCard, type HeldLine } from "./held-layout";
import { cheapestSplit, isTwin, originOf, splitCircles, twinKey, type Thread, type ThreadEnd } from "./twins";

const end = (file: string, name: string, thing = file): ThreadEnd => ({ thing, file, name });
/** What `from` offers and `to` uses. */
const thread = (from: ThreadEnd, to: ThreadEnd): Thread => ({ from, to });
const folder = (file: string): string => file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : "";
/** The cards and lines of these threads, a row for each name, what is held first. */
function drawn(threads: readonly Thread[], held: ReadonlySet<string>): { cards: HeldCard[]; lines: HeldLine[] } {
  const rows = new Map<string, string[]>();
  const row = ({ thing, file, name }: ThreadEnd): number => { const own = rows.get(thing) ?? rows.set(thing, []).get(thing)!, key = originOf(thing) === file ? name! : file; if (!own.includes(key)) own.push(key); return 1 + own.indexOf(key); };
  const lines = threads.map(({ from, to }) => ({ from: from.thing, at: row(from), to: to.thing, on: row(to) }));
  return { lines, cards: [...rows].map(([id, names]) => ({ id, folder: folder(originOf(id)), rows: names.length + 2, held: held.has(id) })).sort((a, b) => Number(b.held) - Number(a.held)) };
}
/** The threads whose things stand so that they lead back. */
function backOf(threads: readonly Thread[], held: ReadonlySet<string>): Set<Thread> {
  const { cards, lines } = drawn(threads, held);
  return new Set([...linesBack(cards, lines)].map(index => threads[index]));
}
const split = (threads: readonly Thread[], held: ReadonlySet<string>, stood = new Set<string>(), first: string | null = null): ReturnType<typeof splitCircles<Thread>> => {
  const back = backOf(threads, held);
  return splitCircles(threads, each => back.has(each), id => held.has(id), stood, first);
};

describe("a file that stands twice", () => {
  const held = new Set(["a/held.ts"]);
  const circle = [thread(end("a/near.ts", "offered"), end("a/held.ts", "one")), thread(end("a/near.ts", "offered"), end("a/held.ts", "two")), thread(end("a/held.ts", "own"), end("a/near.ts", "using"))];

  it("is the neighbour and not what is held, and says at its twin what the line back touched there", () => {
    const { threads, twins } = split(circle, held);
    expect([...twins]).toEqual([[twinKey("a/near.ts", "uses"), { of: "a/near.ts", role: "uses", list: false }]]);
    expect(threads.map(({ from, to }) => [from.thing, to.thing])).toEqual([["a/near.ts", "a/held.ts"], ["a/near.ts", "a/held.ts"], ["a/held.ts", twinKey("a/near.ts", "uses")]]);
    expect(backOf(threads, held).size, "nothing leads back").toBe(0);
  });

  it("is none where nothing leads back", () => {
    expect(split(circle.slice(0, 2), held)).toEqual({ threads: circle.slice(0, 2), twins: new Map() });
  });

  it("is a held one only where two of them use each other, and then the one asked for first", () => {
    const both = new Set(["a/held.ts", "a/near.ts"]);
    const kept = (first: string): string[] => [...split(circle, both, new Set(), first).twins.values()].map(({ of }) => of);
    expect(kept("a/held.ts")).toEqual(["a/held.ts"]);
    expect(kept("a/near.ts")).toEqual(["a/near.ts"]);
  });

  it("stays the twin it was when it is held next, so that it stands under the hand that pressed it", () => {
    const both = new Set(["a/held.ts", "a/near.ts"]), key = twinKey("a/near.ts", "uses"), back = backOf(circle, both);
    const dear = cheapestSplit(circle, each => back.has(each), id => both.has(id), new Set([key]), ({ twins }) => twins.has(key) ? 2 : 1);
    expect([...dear.twins.keys()]).toEqual([key]);
    const free = cheapestSplit(circle, each => back.has(each), id => both.has(id), new Set(), ({ twins }) => twins.has(key) ? 2 : 1);
    expect([...free.twins.keys()], "and else the cheapest is taken").not.toEqual([key]);
  });

  it("is no twin where nothing is left at its first place", () => {
    // A folder's list has a file that is used, and one that only uses: the second leaves the list and stands by itself.
    const list = [thread(end("lib/one.ts", "x", "lib"), end("a/held.ts", "one")), thread(end("lib/one.ts", "x", "lib"), end("a/held.ts", "two")), thread(end("a/held.ts", "own"), end("lib/two.ts", "y", "lib"))], { threads, twins } = split(list, held);
    expect(twins.size).toBe(0);
    expect(threads[2].to.thing).toBe("lib/two.ts");
  });

  it("stays a list where many leave one", () => {
    const names = ["one", "two", "three"], list = names.flatMap(name => [thread(end(`lib/${name}.ts`, "x", "lib"), end("a/held.ts", "one")), thread(end(`lib/${name}.ts`, "x", "lib"), end("a/held.ts", "two")), thread(end("a/held.ts", "own"), end(`lib/${name}.ts`, "y", "lib"))]), { threads, twins } = split(list, held);
    expect([...twins]).toEqual([[twinKey("lib", "uses"), { of: "lib", role: "uses", list: true }]]);
    expect(threads.filter(({ to }) => isTwin(to.thing))).toHaveLength(3);
  });
});

describe("any picture", () => {
  const dice = (seed: number): (below: number) => number => { let state = seed * 7919 + 1; return below => { state = (state * 1_103_515_245 + 12_345) % 2_147_483_648; return Math.floor(state / 2_147_483_648 * below); }; };
  it("has no line that leads back once its circles are split, and every line that it had, once, between the same names", () => {
    let circles = 0, heldTwice = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const roll = dice(seed), many = 1 + roll(4), held = new Set(Array.from({ length: many }, (_, at) => `app/held${at}.ts`)), folders = ["app", "app/ui", "lib"], threads: Thread[] = [];
      const near = Array.from({ length: 3 + roll(8) }, (_, at) => `${folders[roll(3)]}/near${at}.ts`), ends = (file: string): ThreadEnd => end(file, `n${roll(4)}`, !held.has(file) && folder(file) === "lib" && seed % 3 === 0 ? "lib" : file);
      for (let more = 6 + roll(24); more > 0; more--) { const one = [...held][roll(many)], other = roll(4) ? near[roll(near.length)] : [...held][roll(many)]; if (one !== other) threads.push(roll(2) ? thread(ends(one), ends(other)) : thread(ends(other), ends(one))); }
      const back = backOf(threads, held);
      if (!back.size) continue;
      circles++;
      const made = split(threads, held);
      expect(backOf(made.threads, held).size, `seed ${seed}: lines back`).toBe(0);
      expect(made.threads.map(({ from, to }) => [from.file, from.name, to.file, to.name]), `seed ${seed}`).toEqual(threads.map(({ from, to }) => [from.file, from.name, to.file, to.name]));
      // What is held is split only for a line between two that are.
      for (const { of } of made.twins.values()) if (held.has(of)) { heldTwice++; expect([...back].some(({ from, to }) => held.has(from.file) && held.has(to.file) && [from.file, to.file].includes(of)), `seed ${seed}: ${of}`).toBe(true); }
      for (const key of made.twins.keys()) expect(made.threads.some(({ from, to }) => from.thing === key || to.thing === key), `seed ${seed}: a twin with no line`).toBe(true);
    }
    expect(circles).toBeGreaterThan(60);
    expect(heldTwice).toBeGreaterThan(10);
  });
});
