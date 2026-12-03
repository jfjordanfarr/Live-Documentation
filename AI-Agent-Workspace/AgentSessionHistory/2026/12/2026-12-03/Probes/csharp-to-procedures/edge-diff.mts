// Every line a change adds or removes in the standing run's stored forms, corpus by corpus, and a seeded sample of
// the added lines printed with the source lines that name the procedure, for a hand reading of each for a false wire.
// Usage: npx tsx edge-diff.mts <runs before> <runs after> <cache with the checkouts> <seed> <sample size> <out.json>
// Each runs folder is the standing run's `<cache>/runs`, copied after a run: `<corpus>/scan.fpk`.
import fs from "node:fs";
import path from "node:path";
import { readScan } from "@live-documentation/stored-form";

const [before, after, cache, seedText, sizeText, out] = process.argv.slice(2);

function resolveLink(from: string, link: string): string {
  const folder = from.includes("/") ? from.slice(0, from.lastIndexOf("/")).split("/") : [];
  for (const segment of decodeURI(link.replace(/#.*$/u, "")).replace(/\.md$/u, "").split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") folder.pop();
    else folder.push(segment);
  }
  return folder.join("/");
}

async function lines(folder: string): Promise<Set<string>> {
  const file = path.join(folder, "scan.fpk");
  const set = new Set<string>();
  if (!fs.existsSync(file)) return set;
  const read = await readScan(new Uint8Array(fs.readFileSync(file)));
  if (!read.ok) throw new Error(`${file}: ${read.reason}`);
  for (const stored of read.value.files) {
    for (const dependency of stored.dependencies) {
      const to = dependency.link ? resolveLink(stored.codePath, dependency.link) : `(name) ${dependency.label}`;
      for (const symbol of dependency.symbols?.length ? dependency.symbols : [dependency.label]) set.add(`${stored.codePath}\t${to}\t${symbol}`);
    }
  }
  return set;
}

function random(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const report: Record<string, { added: number; removed: number; addedNames: number; removedNames: number; removedLines: string[]; addedNameLines?: string[] }> = {};
const pool: Array<{ corpus: string; line: string }> = [];
for (const corpus of fs.readdirSync(after).sort()) {
  const was = await lines(path.join(before, corpus));
  const is = await lines(path.join(after, corpus));
  const added = [...is].filter((line) => !was.has(line));
  const removed = [...was].filter((line) => !is.has(line));
  report[corpus] = {
    added: added.filter((line) => !line.includes("\t(name) ")).length,
    removed: removed.filter((line) => !line.includes("\t(name) ")).length,
    addedNames: added.filter((line) => line.includes("\t(name) ")).length,
    removedNames: removed.filter((line) => line.includes("\t(name) ")).length,
    removedLines: removed.slice(0, 20),
    addedNameLines: added.filter((line) => line.includes("\t(name) ")).slice(0, 200)
  };
  for (const line of added.filter((candidate) => !candidate.includes("\t(name) "))) pool.push({ corpus, line });
}
pool.sort((x, y) => (x.corpus + x.line < y.corpus + y.line ? -1 : 1));
const next = random(Number(seedText));
for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
const sample = pool.slice(0, Number(sizeText));
fs.writeFileSync(out, JSON.stringify({ report, addedTotal: pool.length, sample }, null, 1));
console.log(JSON.stringify(Object.fromEntries(Object.entries(report).map(([corpus, r]) => [corpus, { added: r.added, removed: r.removed, addedNames: r.addedNames, removedNames: r.removedNames }]))));
console.log(`added lines to a file: ${pool.length}; sampled ${sample.length}`);
for (const { corpus, line } of sample) {
  const [from, to, symbol] = line.split("\t");
  const name = symbol.split(".").pop()!.replace(/^\[|\]$/gu, "").replace(/ \(.*\)$/u, "");
  const source = fs.readFileSync(path.join(cache, corpus, from), "utf8").split(/\r?\n/u);
  const hits = source.map((text, index) => ({ text: text.trim(), n: index + 1 })).filter((entry) => new RegExp(`\\b${name}\\b`, "iu").test(entry.text)).slice(0, 2);
  console.log(`${corpus} ${from} -> ${to} [${symbol}]`);
  for (const hit of hits) console.log(`    ${hit.n}: ${hit.text.slice(0, 170)}`);
}
