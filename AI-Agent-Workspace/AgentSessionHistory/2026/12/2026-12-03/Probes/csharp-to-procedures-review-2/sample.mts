// The second review's samples of real code: a seeded draw of the lines the C# reader draws from a C# file to a `.sql`
// file, and of the signature type links it draws from one C# file to another, each printed with the source around it
// for a hand reading. Written on 2026-12-03.
// Usage: npx tsx sample.mts <cache with the checkouts and runs/> <seed> <size> <out.json> <corpus>...
// The cache is the standing run's (`npm run proof:real-repositories -- --cache <cache>`): `<cache>/<corpus>` is the
// checkout, `<cache>/runs/<corpus>/scan.fpk` its stored form.
import fs from "node:fs";
import path from "node:path";
import { readScan } from "@live-documentation/stored-form";

const [cache, seedText, sizeText, out, ...corpora] = process.argv.slice(2);

function resolveLink(from: string, link: string): string {
  const folder = from.includes("/") ? from.slice(0, from.lastIndexOf("/")).split("/") : [];
  for (const segment of decodeURI(link.replace(/#.*$/u, "")).replace(/\.md$/u, "").split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") folder.pop();
    else folder.push(segment);
  }
  return folder.join("/");
}

/** mulberry32, as the first measurement's draw. */
function random(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function draw<T>(pool: T[], size: number, next: () => number): T[] {
  const copy = [...pool];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const other = Math.floor(next() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy.slice(0, size);
}

interface ProcedureLine { corpus: string; from: string; to: string; procedure: string }
interface TypeLink { corpus: string; from: string; symbol: string; role: string; name: string; to: string }

const procedures: ProcedureLine[] = [];
const types: TypeLink[] = [];
for (const corpus of corpora) {
  const read = await readScan(new Uint8Array(fs.readFileSync(path.join(cache, "runs", corpus, "scan.fpk"))));
  if (!read.ok) throw new Error(`${corpus}: ${read.reason}`);
  // A line's target symbol is read from the target's own doc: only a `procedure` counts.
  const kinds = new Map<string, string>();
  for (const stored of read.value.files) {
    for (const symbol of stored.symbols) kinds.set(`${stored.codePath}#${symbol.slug}`, `${symbol.kind}\u0000${symbol.name}`);
  }
  for (const stored of read.value.files) {
    if (!stored.codePath.toLowerCase().endsWith(".cs")) continue;
    for (const dependency of stored.dependencies) {
      if (!dependency.link) continue;
      const to = resolveLink(stored.codePath, dependency.link);
      if (!to.toLowerCase().endsWith(".sql")) continue;
      const anchor = dependency.link.includes("#") ? dependency.link.slice(dependency.link.indexOf("#") + 1) : "";
      const [kind, name] = (kinds.get(`${to}#${anchor}`) ?? "").split("\u0000");
      if (kind === "procedure") procedures.push({ corpus, from: stored.codePath, to, procedure: name });
    }
    for (const symbol of stored.symbols) {
      for (const reference of symbol.references) {
        const entries = reference.role === "Parameters" ? reference.parameters.flatMap((parameter) => parameter.types.map((type) => ({ type, role: `parameter ${parameter.name}` }))) : reference.types.map((type) => ({ type, role: reference.role }));
        for (const { type, role } of entries) {
          if (!type.link) continue;
          const to = resolveLink(stored.codePath, type.link);
          if (to === stored.codePath || !to.toLowerCase().endsWith(".cs")) continue;
          types.push({ corpus, from: stored.codePath, symbol: symbol.name, role, name: type.name, to });
        }
      }
    }
  }
}

const seed = Number(seedText);
const size = Number(sizeText);
const sourceAround = (corpus: string, file: string, pattern: RegExp, before: number, after: number): string[] => {
  const text = fs.readFileSync(path.join(cache, corpus, file), "utf8").split(/\r\n|\n|\r/u);
  const found: string[] = [];
  text.forEach((line, index) => {
    if (!pattern.test(line)) return;
    found.push(text.slice(Math.max(0, index - before), index + after + 1).map((context, offset) => `${Math.max(0, index - before) + offset + 1}: ${context}`).join("\n"));
  });
  return found;
};
const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");

const procedureSample = draw(procedures, size, random(seed)).map((line) => {
  const last = line.procedure.slice(line.procedure.lastIndexOf(".") + 1);
  return { ...line, source: sourceAround(line.corpus, line.from, new RegExp(`\\b${escape(last)}\\b`, "iu"), 3, 8).slice(0, 4) };
});
const typeSample = draw(types, size, random(seed + 1)).map((link) => {
  const head = fs.readFileSync(path.join(cache, link.corpus, link.from), "utf8").split(/\r\n|\n|\r/u).filter((line) => /^\s*(?:using|namespace)\b/u.test(line));
  return { ...link, usings: head, declaration: sourceAround(link.corpus, link.from, new RegExp(`\\b${escape(link.symbol)}\\b`, "u"), 0, 0).slice(0, 3), declaredIn: sourceAround(link.corpus, link.to, new RegExp(`\\b(?:class|interface|enum|struct|delegate|record)\\s+${escape(link.name)}\\b`, "u"), 2, 0).slice(0, 2) };
});
fs.writeFileSync(out, `${JSON.stringify({ seed, size, procedureLines: procedures.length, typeLinks: types.length, procedureSample, typeSample }, null, 2)}\n`);
console.log(`procedure lines ${procedures.length}, type links ${types.length}`);
