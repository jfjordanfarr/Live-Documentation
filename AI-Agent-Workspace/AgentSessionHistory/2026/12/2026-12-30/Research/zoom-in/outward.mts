/**
 * @file outward.mts
 * @description Whether a room says from its windows inward how far each file is from the outside world: how many uses away
 * from a file that a window leads to, against how far from that window it stands. And what is seen first from without.
 * npx tsx outward.mts <scene.json>...
 */
import { FILLS } from "./light";
import fs from "node:fs";

type Slim = { u: [number, number, number, number, Slim | number][] };
const rank = (list: number[]): number[] => { const order = list.map((_, i) => i).sort((i, j) => list[i] - list[j]), ranks = new Array<number>(list.length); for (let i = 0; i < order.length;) { let j = i; while (j < order.length && list[order[j]] === list[order[i]]) j++; for (let k = i; k < j; k++) ranks[order[k]] = (i + j - 1) / 2; i = j; } return ranks; };
const together = (a: number[], b: number[]): number => { const x = rank(a), y = rank(b), mean = (a.length - 1) / 2; let xy = 0, xx = 0, yy = 0; x.forEach((v, i) => { xy += (v - mean) * (y[i] - mean); xx += (v - mean) ** 2; yy += (y[i] - mean) ** 2; }); return xy / Math.sqrt(xx * yy || 1); };
for (const file of process.argv.slice(2)) {
  const scene = JSON.parse(fs.readFileSync(file, "utf8")) as { files: [string, string, number, string[], number[]][]; systems: { name: string; box: number[]; nest: (Slim & { r: number }) | null; windows: { at: number[]; files: string[]; to: string[]; count: number }[] }[] }, index = new Map(scene.files.map(([path], i) => [path, i]));
  for (const { name, box, nest, windows } of scene.systems) {
    if (!nest || !windows.length) continue; const scale = FILLS * Math.min(box[2], box[3], box[4]) / nest.r, at = new Map<number, number[]>(), lay = (folder: Slim, x: number, y: number, z: number): void => { for (const [a, b, c, , what] of folder.u) if (typeof what === "number") at.set(what, [(x + a) * scale, (y + b) * scale, (z + c) * scale]); else lay(what, x + a, y + b, z + c); }; lay(nest, 0, 0, 0);
    const steps = new Map<number, number>(), queue = windows.flatMap(window => window.files.map(path => index.get(path)!)).filter(i => at.has(i)); for (const i of queue) steps.set(i, 0); for (const i of queue) for (const j of scene.files[i][4]) if (at.has(j) && !steps.has(j)) { steps.set(j, steps.get(i)! + 1); queue.push(j); }
    const reached = [...steps.keys()], far = (i: number): number => Math.min(...windows.map(window => Math.hypot(...at.get(i)!.map((v, k) => v - window.at[k])))), mean = (list: number[]): string => (list.reduce((sum, v) => sum + v, 0) / Math.max(1, list.length) / box[2] * 100).toFixed(0).padStart(3), by = [0, 1, 2, 3].map(n => reached.filter(i => n === 3 ? steps.get(i)! >= 3 : steps.get(i) === n));
    const nearest = [...at.keys()].sort((a, b) => far(a) - far(b)).slice(0, Math.max(3, Math.min(12, Math.ceil(at.size / 20))));
    console.log(name.padEnd(20), "files", String(at.size).padStart(4), "| reached from a window", `${Math.round(100 * reached.length / at.size)}%`.padStart(4), "| the farther in by use, the farther from the window", together(reached.map(i => steps.get(i)!), reached.map(far)).toFixed(2), "| way to the window, of the room's width: at it", mean(by[0].map(far)), "one step", mean(by[1].map(far)), "two", mean(by[2].map(far)), "more", mean(by[3].map(far)), "never reached", mean([...at.keys()].filter(i => !steps.has(i)).map(far)), "| of the nearest", nearest.length, "a window leads to", nearest.filter(i => steps.get(i) === 0).length);
  }
}
