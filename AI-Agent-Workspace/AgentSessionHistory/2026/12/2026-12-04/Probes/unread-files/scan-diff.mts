// What a change of the readers did to the scans of the standing run: two stored forms of each corpus, before and after,
// compared file by file for what a person sees, the symbols (name and kind) and the dependency lines (label and link),
// with the files whose docs say lines were not read. For the census of files the readers could not read (README.md).
//
// Usage (from the repository root):
//   npx tsx --tsconfig ./tsconfig.base.json <this folder>/scan-diff.mts <runs-before> <runs-after> [corpus …] > diff.txt
// where each runs folder holds `<corpus>/scan.fpk`, as the standing run keeps them under its cache's `runs`.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = process.cwd();
const { readScan } = await import(pathToFileURL(path.join(REPO, "packages/stored-form/src/storedForm.ts")).href);

const [before, after, ...only] = process.argv.slice(2);
type Facts = { symbols: string[]; dependencies: string[]; unread?: string };
async function facts(folder: string): Promise<Map<string, Facts> | undefined> {
  const file = path.join(folder, "scan.fpk");
  if (!fs.existsSync(file)) return undefined;
  const read = await readScan(new Uint8Array(fs.readFileSync(file)));
  if (!read.ok) throw new Error(`${file}: ${read.reason}`);
  const map = new Map<string, Facts>();
  for (const f of read.value.files) {
    map.set(f.codePath, {
      symbols: f.symbols.map((s: any) => `${s.kind} ${s.name}`),
      dependencies: f.dependencies.map((d: any) => `${d.label} -> ${d.link ?? "(kept)"}`),
      ...(f.unreadLines ? { unread: f.unreadLines.map((r: any) => (r.from === r.to ? `${r.from}` : `${r.from}-${r.to}`)).join(", ") } : {})
    });
  }
  return map;
}
const lost = (a: string[], b: string[]): string[] => { const left = [...b]; return a.filter((x) => { const i = left.indexOf(x); if (i < 0) return true; left.splice(i, 1); return false; }); };

const corpora = only.length > 0 ? only : fs.readdirSync(after).filter((name) => fs.existsSync(path.join(after, name, "scan.fpk"))).sort();
for (const corpus of corpora) {
  const was = await facts(path.join(before, corpus));
  const now = await facts(path.join(after, corpus));
  if (!was || !now) { console.log(`## ${corpus}: ${!was ? "no scan before" : "no scan after"}`); continue; }
  let changed = 0, symbolsGained = 0, symbolsLost = 0, depsGained = 0, depsLost = 0;
  const lines: string[] = [];
  for (const [file, n] of now) {
    const w = was.get(file);
    if (!w) continue;
    const sLost = lost(w.symbols, n.symbols), sGained = lost(n.symbols, w.symbols);
    const dLost = lost(w.dependencies, n.dependencies), dGained = lost(n.dependencies, w.dependencies);
    if (sLost.length + sGained.length + dLost.length + dGained.length === 0) continue;
    changed += 1; symbolsGained += sGained.length; symbolsLost += sLost.length; depsGained += dGained.length; depsLost += dLost.length;
    lines.push(`  ${file}${n.unread ? ` (unread now ${n.unread})` : ""}: symbols +${sGained.length} -${sLost.length}, dependencies +${dGained.length} -${dLost.length}`);
    for (const x of sLost.slice(0, 5)) lines.push(`    - symbol ${x}`);
    for (const x of dLost.slice(0, 5)) lines.push(`    - dependency ${x}`);
    for (const x of sGained.slice(0, 3)) lines.push(`    + symbol ${x}`);
    for (const x of dGained.slice(0, 3)) lines.push(`    + dependency ${x}`);
  }
  const unread = [...now.values()].filter((f) => f.unread).length;
  console.log(`## ${corpus}: ${now.size} files; ${changed} changed: symbols +${symbolsGained} -${symbolsLost}, dependencies +${depsGained} -${depsLost}; ${unread} with lines not read`);
  for (const line of lines) console.log(line);
}
