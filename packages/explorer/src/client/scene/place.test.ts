/** The places the one scene gives: whole spots of ground, files inside their buildings, where somebody said, and every day of a history. */
import { describe, expect, it } from "vitest";

import type { GraphFile, LiveDocGraph } from "@live-documentation/engine/live-docs/graph";

import { boardOf } from "./one-folder";
import type { SceneData, SlimFolder } from "./payload";
import { apart, placeScene, roomFor, shortly, SPOT, spotsFor, stopOf } from "./place";

const file = (codePath: string, uses: string[] = [], used: string[] = []): GraphFile => ({ codePath, archetype: "implementation", outbound: uses, inbound: used, symbols: [], edges: uses.map(to => ({ to, label: to })) }) as unknown as GraphFile;
/** So many files in three folders, each using the one before it. */
function graphOf(count: number, root = ""): LiveDocGraph {
  const path = (i: number): string => `${root}${["a", "b", "b/c"][i % 3]}/f${i}.ts`; return { root: "", files: Object.fromEntries(Array.from({ length: count }, (_, i) => [path(i), file(path(i), i ? [path(i - 1)] : [], i < count - 1 ? [path(i + 1)] : [])])) };
}
/** Every file's ball in a building, measured from the building's middle. */
const ballsOf = (folder: SlimFolder, at: [number, number, number] = [0, 0, 0]): { at: [number, number, number]; r: number; file: number }[] => folder.u.flatMap(([x, y, z, r, what]) => { const here: [number, number, number] = [at[0] + x, at[1] + y, at[2] + z]; return typeof what === "number" ? [{ at: here, r, file: what }] : ballsOf(what, here); });
const boxOf = (scene: SceneData, name: string): number[] => scene.systems.find(system => system.name === name)!.box;

describe("a step of a story", () => {
  it("stands on the day it names, on the last of the month it names, or on none", () => {
    expect(new Date(stopOf({ words: "", when: "May 30, 2026" }).day!).toISOString()).toBe("2026-05-30T23:59:59.999Z"); expect(new Date(stopOf({ words: "", when: "2026-05-30" }).day!).toISOString()).toBe("2026-05-30T23:59:59.999Z");
    expect(new Date(stopOf({ words: "", when: "February 2024" }).day!).toISOString()).toBe("2024-02-29T23:59:59.999Z"); expect(new Date(stopOf({ words: "", when: "December 2018" }).day!).toISOString()).toBe("2018-12-31T23:59:59.999Z");
    expect(stopOf({ words: "", when: "That night" }).day).toBeUndefined();
  });

  it("stands at a file, a folder, a building or along a way", () => {
    expect(stopOf({ words: "", held: "a/b.ts#Run" }).file).toBe("a/b.ts"); expect(stopOf({ words: "", held: "a/" }).folder).toBe("a"); expect(stopOf({ words: "", held: "system:shop" }).system).toBe("shop"); expect(stopOf({ words: "", held: "system:shop -> system:bank" }).wire).toEqual(["shop", "bank"]);
  });
});

describe("the places of a scene", () => {
  it("stand on whole spots of the ground, more of them for more files, with every file inside and none in another", () => {
    const sides = [12, 60, 400].map(count => {
      const scene = placeScene({ graph: graphOf(count), board: boardOf("shop") }), [, , wide, deep] = boxOf(scene, "shop"), balls = ballsOf(scene.systems[0].nest!); expect(balls.map(ball => ball.file).sort((a, b) => a - b)).toEqual(Array.from({ length: count }, (_, i) => i)); expect(wide).toBe(deep);
      for (const { at, r } of balls) expect(Math.hypot(...at) + r * 0.5, "inside its room").toBeLessThan(scene.systems[0].nest!.r * 1.02);
      // Every pair is looked at, and only what is wrong is handed to the test: asking it for each of eighty thousand pairs took two seconds by itself.
      expect(balls.flatMap((one, i) => balls.slice(i + 1).filter(two => !(Math.hypot(...one.at.map((v, k) => v - two.at[k])) > (one.r + two.r) * 0.45)).map(two => `${one.file} and ${two.file}`))).toEqual([]);
      return wide;
    });
    expect(sides[0]).toBeLessThanOrEqual(2 * SPOT); expect(sides[1] % SPOT).toBe(0); expect(sides[2] % SPOT).toBe(0); expect(sides[0]).toBeLessThan(sides[1]); expect(sides[1]).toBeLessThan(sides[2]);
  });

  it("without folders still lie between the walls", () => {
    const scene = placeScene({ graph: graphOf(90), board: boardOf("shop") }), { r } = scene.systems[0].nest!; for (const [path, , , , , , , halo, loose] of scene.files) expect(Math.hypot(...loose) + halo, path).toBeLessThanOrEqual(r * 1.001);
  });

  it("are the same for the same files, and are those the board's layout names", () => {
    const board = (layout = ""): { text: string; path: string } => ({ path: "board.md", text: `# Two\n\n## Metadata\n- Layer: 3\n\n## Authored\n### Purpose\nTwo folders.\n\n## Declared\n\n### Things\n\n#### \`one\`\n- From: \`one\`\n\n#### \`two\`\n- From: \`two\`\n\n### Connections\n_No connections declared_\n${layout}` });
    const graph: LiveDocGraph = { root: "", files: { ...graphOf(20, "one/").files, ...graphOf(30, "two/").files } }, free = placeScene({ graph, board: board() });
    expect(JSON.stringify(placeScene({ graph, board: board() }))).toBe(JSON.stringify(free));
    const put = placeScene({ graph, board: board("\n## Layout\n- `one` at 1, 1\n- `two` at -9.5, 12\n") }), [x1, z1] = boxOf(put, "one"), [x2, z2] = boxOf(put, "two"); expect([(x2 - x1) / 10.5, (z2 - z1) / 11].map(Math.round)).toEqual([-60, 60]);
    // Where a building stands says nothing of what is in it.
    expect(put.systems.map(({ nest }) => nest?.c)).toEqual(free.systems.map(({ nest }) => nest?.c));
  });

  it("are found for a newcomer beside what stands there, as near as it may be, and nothing else moves for it", () => {
    const shop = { x: 60, z: 60, wide: 84 }, mill = { x: 500, z: 60, wide: 420 }, wide = spotsFor(300) * SPOT, asked = { x: 60, z: 60 + 5 * SPOT }; expect(wide).toBeGreaterThan(84);
    expect(roomFor({ ...asked, x: -4000, wide }, [shop, mill]), "free already").toEqual({ x: -4000, z: asked.z }); const at = roomFor({ ...asked, wide }, [shop, mill]);
    for (const other of [shop, mill]) expect(apart({ ...at, wide }, other)).toBe(true); expect([(at.x - asked.x) / SPOT, (at.z - asked.z) / SPOT].every(Number.isInteger)).toBe(true);
    for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) if (Math.hypot(i, j) * SPOT < Math.hypot(at.x - asked.x, at.z - asked.z) - 1e-6) expect([shop, mill].every(other => apart({ x: asked.x + i * SPOT, z: asked.z + j * SPOT, wide }, other)), `${i}, ${j} was nearer`).toBe(false);
  });

  it("are given for every day, and what stays from one day to the next stays near where it was", () => {
    const graph = graphOf(24), paths = Object.keys(graph.files).sort(), all = paths.map((_, i) => i), uses = (some: number[]): number[][] => some.map(i => [i, ...graph.files[paths[i]].outbound.map(to => paths.indexOf(to))]);
    const early = all.slice(0, 20), late = all.slice(20), scene = placeScene({ graph, board: boardOf("shop"), history: { paths, days: [{ name: "One", at: 1, came: early, left: [], changed: [], uses: uses(early) }, { name: "Two", at: 2, came: late, left: [3], changed: [], uses: uses(late) }] } });
    const { days, fine } = scene.systems[0], spots = days!.map(({ at }) => new Int16Array(Uint8Array.from(Buffer.from(at, "base64")).buffer)); expect(spots.map(({ length }) => length / 3)).toEqual([20, 23]); expect(days![0].room).toBeLessThanOrEqual(days![1].room);
    const second = all.filter(i => i !== 3), moved = early.filter(i => i !== 3).map(i => Math.hypot(...[0, 1, 2].map(k => (spots[0][3 * early.indexOf(i) + k] - spots[1][3 * second.indexOf(i) + k]) * fine!))), middle = moved.sort((a, b) => a - b)[Math.floor(moved.length / 2)];
    expect(middle, "half of them move less than a third of the room").toBeLessThan(scene.systems[0].nest!.r * 0.34);
  });
});

describe("what a file says of itself, in short", () => {
  it("is words, without the marks and addresses of its links", () => {
    expect(shortly("Every colour, as [Visual Foundations](../../docs/visual.md) has it, with `rgba` and **no** literals")).toBe("Every colour, as Visual Foundations has it, with rgba and no literals");
  });
  it("ends with a sentence, or with a whole word and a sign that there is more", () => {
    expect(shortly("It reads a file. It then writes what it has read somewhere else", 30)).toBe("It reads a file.");
    expect(shortly("Everything a test names is a canonical address", 38)).toBe("Everything a test names is a\u2026");
    expect(shortly("Short", 38)).toBe("Short");
  });
});
