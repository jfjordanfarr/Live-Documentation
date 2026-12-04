/**
 * Reads a scan's stored form (`.fpk`, as the standing run or the scanning page writes it) and prints what a hand reading
 * needs, from the facts the tool itself wrote and nothing else.
 *
 *   npx tsx facts.mts <scan.fpk> --summary              counts by kind: files, with symbols, drawing lines, drawn to
 *   npx tsx facts.mts <scan.fpk> --file <path>          one file's lines out (linked and not) and lines in
 *   npx tsx facts.mts <scan.fpk> --sample <n> [--seed s] n lines the map draws, chosen at random among all drawn lines,
 *                                                       one a file pair, for reading by hand in the source
 *   npx tsx facts.mts <scan.fpk> --alone <kind>         files of that kind that draw no line and that no line reaches
 *
 * 2026-12-04, builder wild. Run from the repository root.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = path.resolve(import.meta.dirname, "../../../../../../..");
const { readScan } = await import(pathToFileURL(path.join(REPO, "packages/stored-form/src/storedForm.ts")).href);
const { resolveDocLink } = await import(pathToFileURL(path.join(REPO, "scripts/real-repositories/expectations.ts")).href);

const [fpk, ...rest] = process.argv.slice(2);
const arg = (name: string): string | undefined => { const at = rest.indexOf(`--${name}`); return at === -1 ? undefined : rest[at + 1]; };
const read = await readScan(new Uint8Array(fs.readFileSync(fpk)));
if (!read.ok) throw new Error(read.reason);
type Dep = { label: string; link?: string; symbols?: string[] };
type File = { codePath: string; symbols: unknown[]; dependencies: Dep[] };
const files: File[] = read.value.files;

const kindOf = (p: string): string => { const name = p.slice(p.lastIndexOf("/") + 1); const dot = name.lastIndexOf("."); return (dot > 0 ? name.slice(dot) : name).toLowerCase(); };
const folderOf = (p: string): string => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");
const out = new Map<string, Array<{ to: string; label: string }>>();
const inbound = new Map<string, Array<{ from: string; label: string }>>();
for (const file of files) {
  const lines = file.dependencies.filter((d) => d.link !== undefined).map((d) => ({ to: resolveDocLink(folderOf(file.codePath), d.link!), label: d.label }));
  out.set(file.codePath, lines);
  for (const line of lines) {
    if (!inbound.has(line.to)) inbound.set(line.to, []);
    inbound.get(line.to)!.push({ from: file.codePath, label: line.label });
  }
}

if (rest.includes("--summary")) {
  const kinds = new Map<string, { files: number; withSymbols: number; drawing: number; drawnTo: number; alone: number; unlinkedLines: number }>();
  for (const file of files) {
    const k = kinds.get(kindOf(file.codePath)) ?? { files: 0, withSymbols: 0, drawing: 0, drawnTo: 0, alone: 0, unlinkedLines: 0 };
    k.files++;
    if (file.symbols.length > 0) k.withSymbols++;
    const drawing = (out.get(file.codePath) ?? []).some((l) => l.to !== file.codePath);
    const drawnTo = (inbound.get(file.codePath) ?? []).some((l) => l.from !== file.codePath);
    if (drawing) k.drawing++;
    if (drawnTo) k.drawnTo++;
    if (!drawing && !drawnTo) k.alone++;
    k.unlinkedLines += file.dependencies.filter((d) => d.link === undefined).length;
    kinds.set(kindOf(file.codePath), k);
  }
  console.log(`files ${files.length}, drawn lines (file pairs) ${[...out.values()].reduce((s, l) => s + new Set(l.map((x) => x.to)).size, 0)}`);
  console.log("kind\tfiles\twithSymbols\tdrawing\tdrawnTo\talone\tunlinkedLines");
  for (const [kind, k] of [...kinds].sort((a, b) => b[1].files - a[1].files)) console.log(`${kind}\t${k.files}\t${k.withSymbols}\t${k.drawing}\t${k.drawnTo}\t${k.alone}\t${k.unlinkedLines}`);
}

const one = arg("file");
if (one !== undefined) {
  const file = files.find((f) => f.codePath === one) ?? files.find((f) => f.codePath.toLowerCase().endsWith(one.toLowerCase()));
  if (!file) { console.log(`no file ${one}`); process.exit(0); }
  console.log(`# ${file.codePath}: ${file.symbols.length} symbols`);
  const byTarget = new Map<string, string[]>();
  for (const line of out.get(file.codePath) ?? []) byTarget.set(line.to, [...(byTarget.get(line.to) ?? []), line.label]);
  console.log(`out, linked: ${byTarget.size} files`);
  const shown = rest.includes("--all") ? Infinity : 6;
  for (const [to, labels] of byTarget) console.log(`  -> ${to}  [${labels.slice(0, shown).join(", ")}${labels.length > shown ? `, +${labels.length - shown}` : ""}]`);
  const unlinked = file.dependencies.filter((d) => d.link === undefined).map((d) => d.label);
  console.log(`out, not linked: ${unlinked.length}${unlinked.length ? `  [${unlinked.slice(0, 12).join(", ")}${unlinked.length > 12 ? ", ..." : ""}]` : ""}`);
  const ins = new Map<string, number>();
  for (const line of inbound.get(file.codePath) ?? []) ins.set(line.from, (ins.get(line.from) ?? 0) + 1);
  console.log(`in: ${ins.size} files`);
  for (const [from] of [...ins].slice(0, 25)) console.log(`  <- ${from}`);
}

const sample = arg("sample");
if (sample !== undefined) {
  let seed = Number(arg("seed") ?? "20261204");
  const random = (): number => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const pairs: Array<{ from: string; to: string; labels: string[] }> = [];
  for (const [from, lines] of out) {
    const byTarget = new Map<string, string[]>();
    for (const line of lines) if (line.to !== from) byTarget.set(line.to, [...(byTarget.get(line.to) ?? []), line.label]);
    for (const [to, labels] of byTarget) pairs.push({ from, to, labels });
  }
  pairs.sort((a, b) => (a.from + a.to < b.from + b.to ? -1 : 1));
  const chosen = new Set<number>();
  while (chosen.size < Math.min(Number(sample), pairs.length)) chosen.add(Math.floor(random() * pairs.length));
  for (const index of [...chosen].sort((a, b) => a - b)) {
    const pair = pairs[index];
    console.log(`${pair.from} -> ${pair.to}  [${pair.labels.slice(0, 4).join(", ")}${pair.labels.length > 4 ? ", ..." : ""}]`);
  }
}

const alone = arg("alone");
if (alone !== undefined) {
  for (const file of files) {
    if (kindOf(file.codePath) !== alone.toLowerCase()) continue;
    const drawing = (out.get(file.codePath) ?? []).some((l) => l.to !== file.codePath);
    const drawnTo = (inbound.get(file.codePath) ?? []).some((l) => l.from !== file.codePath);
    if (!drawing && !drawnTo) console.log(file.codePath);
  }
}
