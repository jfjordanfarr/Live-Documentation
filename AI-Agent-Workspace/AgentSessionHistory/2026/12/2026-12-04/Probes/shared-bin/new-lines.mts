/**
 * The file pairs one scan draws that another does not, counted by the project each crosses into, and a sample of them
 * chosen by a fixed seed with the labels the line carries, to read by hand in the source.
 *
 *   npx tsx --tsconfig ./tsconfig.base.json new-lines.mts <before.fpk> <after.fpk> [--sample n] [--seed s]
 *
 * 2026-12-04, builder bin. Run from the repository root.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = path.resolve(import.meta.dirname, "../../../../../../..");
const { readScan } = await import(pathToFileURL(path.join(REPO, "packages/stored-form/src/storedForm.ts")).href);
const { resolveDocLink } = await import(pathToFileURL(path.join(REPO, "scripts/real-repositories/expectations.ts")).href);

const [before, after] = process.argv.slice(2);
const option = (name: string, fallback: number): number => (process.argv.includes(`--${name}`) ? Number(process.argv[process.argv.indexOf(`--${name}`) + 1]) : fallback);
let seed = option("seed", 20261204) >>> 0;
const random = (): number => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const folderOf = (p: string): string => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");

type Dep = { label: string; link?: string };
async function pairs(fpk: string): Promise<Map<string, string[]>> {
  const read = await readScan(new Uint8Array(fs.readFileSync(fpk)));
  if (!read.ok) throw new Error(read.reason);
  const found = new Map<string, string[]>();
  for (const file of read.value.files as Array<{ codePath: string; dependencies: Dep[] }>) {
    for (const dep of file.dependencies) {
      if (dep.link === undefined) continue;
      const to = resolveDocLink(folderOf(file.codePath), dep.link);
      if (to === file.codePath) continue;
      const key = `${file.codePath}\u0000${to}`;
      found.set(key, [...(found.get(key) ?? []), dep.label]);
    }
  }
  return found;
}

const old = await pairs(before);
const now = await pairs(after);
const added = [...now.keys()].filter((key) => !old.has(key));
const lost = [...old.keys()].filter((key) => !now.has(key));
const into = new Map<string, number>();
for (const key of added) {
  const to = key.split("\u0000")[1];
  const project = to.split("/").slice(0, 2).join("/");
  into.set(project, (into.get(project) ?? 0) + 1);
}
console.log(`file pairs before ${old.size}, after ${now.size}, added ${added.length}, lost ${lost.length}`);
for (const [project, count] of [...into].sort((a, b) => b[1] - a[1])) console.log(`  into ${project}: ${count}`);
for (const key of lost) console.log(`  lost ${key.replace("\u0000", " -> ")}`);
const count = Math.min(option("sample", 20), added.length);
const chosen = new Set<number>();
while (chosen.size < count) chosen.add(Math.floor(random() * added.length));
console.log(`sample of ${count} added, seed ${option("seed", 20261204)}:`);
for (const index of [...chosen].sort((a, b) => a - b)) {
  const [from, to] = added[index].split("\u0000");
  console.log(`${from} -> ${to}  [${now.get(added[index])!.slice(0, 4).join(", ")}]`);
}
