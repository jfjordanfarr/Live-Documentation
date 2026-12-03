// Every link a C# signature's type carries in the standing run's stored forms, before and after a change, corpus by
// corpus: the links removed, added and moved, and a seeded sample of the removed ones printed with the type's name, the
// target it had, and the file's `using` lines, for a hand reading of whether each removed link was false.
// Usage: npx tsx type-link-diff.mts <runs before> <runs after> <cache with the checkouts> <seed> <sample size> <out.json>
import fs from "node:fs";
import path from "node:path";
import { readScan, type StoredType } from "@live-documentation/stored-form";

const [before, after, cache, seedText, sizeText, out] = process.argv.slice(2);

function resolveLink(from: string, link: string): string {
  const folder = from.includes("/") ? from.slice(0, from.lastIndexOf("/")).split("/") : [];
  if (link.startsWith("#")) return from;
  for (const segment of decodeURI(link.replace(/#.*$/u, "")).replace(/\.md$/u, "").split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") folder.pop();
    else folder.push(segment);
  }
  return folder.join("/");
}

/** Each C# file's type references as `symbol\trole\tposition\ttype` → the file the link lands on, or "" for none. */
async function links(folder: string): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const file = path.join(folder, "scan.fpk");
  if (!fs.existsSync(file)) return map;
  const read = await readScan(new Uint8Array(fs.readFileSync(file)));
  if (!read.ok) throw new Error(`${file}: ${read.reason}`);
  for (const stored of read.value.files) {
    if (!stored.codePath.toLowerCase().endsWith(".cs")) continue;
    stored.symbols.forEach((symbol, s) => {
      for (const reference of symbol.references) {
        const lists: Array<[string, StoredType[]]> = "types" in reference ? [[reference.role, reference.types]] : reference.parameters.map((parameter) => [`Parameters ${parameter.name}`, parameter.types]);
        for (const [role, types] of lists) {
          types.forEach((type, t) => map.set(`${stored.codePath}\t${s}:${symbol.name}\t${role}\t${t}\t${type.name}`, type.link ? resolveLink(stored.codePath, type.link) : ""));
        }
      }
    });
  }
  return map;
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

const report: Record<string, { references: number; removed: number; added: number; moved: number }> = {};
const pool: Array<{ corpus: string; key: string; was: string; is: string }> = [];
const added: Array<{ corpus: string; key: string; was: string; is: string }> = [];
for (const corpus of fs.readdirSync(after).sort()) {
  const was = await links(path.join(before, corpus));
  const is = await links(path.join(after, corpus));
  const row = { references: is.size, removed: 0, added: 0, moved: 0 };
  for (const [key, target] of was) {
    const now = is.get(key) ?? "";
    if (target && !now) { row.removed++; pool.push({ corpus, key, was: target, is: now }); }
    else if (!target && now) { row.added++; added.push({ corpus, key, was: target, is: now }); }
    else if (target && now && target !== now) { row.moved++; pool.push({ corpus, key, was: target, is: now }); }
  }
  report[corpus] = row;
}
pool.sort((x, y) => (x.corpus + x.key < y.corpus + y.key ? -1 : 1));
const next = random(Number(seedText));
for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
const sample = pool.slice(0, Number(sizeText));
fs.writeFileSync(out, JSON.stringify({ report, changed: pool.length, sample, added }, null, 1));
console.log(JSON.stringify(report));
console.log(`links removed or moved: ${pool.length}; sampled ${sample.length}`);
for (const entry of sample) {
  const [from, symbol, role, , type] = entry.key.split("\t");
  const source = fs.readFileSync(path.join(cache, entry.corpus, from), "utf8").split(/\r?\n/u);
  const usings = source.filter((line) => /^\s*using\s+[\w.]+\s*;/u.test(line)).map((line) => line.trim().replace(/^using\s+|;$/gu, "")).join(", ");
  const namespace = source.find((line) => /^\s*namespace\s/u.test(line))?.trim() ?? "";
  console.log(`${entry.corpus} ${from} [${symbol} ${role}] ${type}: was ${entry.was}${entry.is ? `, now ${entry.is}` : ", now text"}`);
  console.log(`    ${namespace} | using ${usings.slice(0, 220)}`);
}
