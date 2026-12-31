/**
 * How well one knows a change again by where its run begins. Beside this file it wants `lib.mts` and `extract.mjs` from `../trial/`,
 * and one copy of `packages/explorer/src/client/scene/sound` for each way to be compared, whose `form.ts` pushes what it strikes
 * (building, files, twelfths of an octave) into `globalThis.LOG`. Then: npx tsx go.mts now start used usedfix
 */
import { load, NAMES, writeNow } from "./lib.mts";
for (const how of process.argv.slice(2)) {
  const shapes = new Map<string, number>(); let same = 0, pairs = 0, mono = 0, runs = 0, step = 0, steps = 0, jump = 0, jumps = 0; const each: number[] = [];
  for (const n of NAMES) { (globalThis as any).LOG = []; const l = load(n), { heardIn } = await import("./now/heard.ts"); (globalThis as any).USED = []; for (const [f, one] of heardIn(l.data)) (globalThis as any).USED[f] = one.used; await writeNow(load(n), 180, how); const log = (globalThis as any).LOG as [number, string, number[]][]; const by = new Map<string, string[]>(), ends = new Map<number, number>(); let s0 = 0, p0 = 0;
    for (const [house, files, p] of log) { const before = ends.get(house); if (before !== undefined) { jump += Math.abs(p[0] - before); jumps++; } ends.set(house, p.at(-1)!); if (new Set(p).size < 2) continue; for (let i = 1; i < p.length; i++) { step += Math.abs(p[i] - p[i - 1]); steps++; } if (p.length >= 3) { runs++; const g = p.slice(1).map((v, i) => Math.sign(v - p[i])).filter(Boolean); if (new Set(g).size <= 1) mono++; const h = g.slice(0, 3).join(); shapes.set(h, (shapes.get(h) ?? 0) + 1); } const key = house + "|" + files, list = by.get(key); if (list) { for (const other of list.slice(-150)) { p0++; if (other === p.join()) s0++; } list.push(p.join()); } else by.set(key, [p.join()]); }
    same += s0; pairs += p0; if (p0) each.push(s0 / p0); }
  const all = [...shapes.values()], sum = all.reduce((a, b) => a + b, 0), many = 2 ** -all.reduce((a, b) => a + b / sum * Math.log2(b / sum), 0); console.log(`shapes in use ${many.toFixed(1)}`, [...shapes].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => k + ":" + v).join(" "));
  console.log(how.padEnd(6), `same figure ${(100 * same / pairs).toFixed(0)}% of ${pairs}; middle project ${(100 * each.sort((a, b) => a - b)[each.length >> 1]).toFixed(0)}%; runs one way ${(100 * mono / runs).toFixed(0)}% of ${runs}; step ${(step / steps).toFixed(1)}; from one stroke to the next ${(jump / jumps).toFixed(1)}`);
}
