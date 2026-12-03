// Every line from a C# file to a stored procedure in the standing run's stored forms, classified by the form of its
// call site, a seeded stratified sample printed with the source lines, and the worrying lines listed.
// Usage: npx tsx sample.mts <cache> <seed> <size> <out.json>
import fs from "node:fs";
import path from "node:path";
import { readScan } from "@live-documentation/stored-form";

const [cache, seedText, sizeText, out] = process.argv.slice(2);

function resolveLink(from: string, link: string): string {
  const folder = from.includes("/") ? from.slice(0, from.lastIndexOf("/")).split("/") : [];
  for (const segment of decodeURI(link.replace(/#.*$/u, "")).replace(/\.md$/u, "").split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") folder.pop();
    else folder.push(segment);
  }
  return folder.join("/");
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

type Line = { corpus: string; from: string; to: string; symbol: string; form: string; exec: boolean; hits: string[] };
const lines: Line[] = [];
const worries: Record<string, string[]> = { noCommandInFile: [], testOrDesigner: [], manySchemas: [] };
for (const corpus of fs.readdirSync(path.join(cache, "runs")).sort()) {
  const file = path.join(cache, "runs", corpus, "scan.fpk");
  if (!fs.existsSync(file)) continue;
  const read = await readScan(new Uint8Array(fs.readFileSync(file)));
  if (!read.ok) throw new Error(read.reason);
  const kinds = new Map<string, Map<string, { name: string; kind: string }>>();
  for (const stored of read.value.files) kinds.set(stored.codePath, new Map(stored.symbols.map((s) => [s.slug ?? "", { name: s.name, kind: s.kind }])));
  for (const stored of read.value.files) {
    if (!stored.codePath.endsWith(".cs")) continue;
    const source = fs.readFileSync(path.join(cache, corpus, stored.codePath), "utf8");
    const sourceLines = source.split(/\r?\n/u);
    const perName = new Map<string, Set<string>>();
    for (const dependency of stored.dependencies) {
      if (!dependency.link) continue;
      const to = resolveLink(stored.codePath, dependency.link);
      if (!to.toLowerCase().endsWith(".sql")) continue;
      const anchor = dependency.link.includes("#") ? dependency.link.slice(dependency.link.indexOf("#") + 1) : "";
      const target = kinds.get(to)?.get(anchor);
      for (const symbol of target ? [target.name] : []) {
        if (target!.kind !== "procedure") continue;
        const bare = symbol.split(".").pop()!.replace(/^\[|\]$/gu, "").replace(/ \(.*\)$/u, "");
        const schemas = perName.get(bare.toLowerCase()) ?? new Set<string>();
        schemas.add(symbol.includes(".") ? symbol.split(".")[0].toLowerCase().replace(/^\[|\]$/gu, "") : "dbo");
        perName.set(bare.toLowerCase(), schemas);
        const pattern = new RegExp(`\\b${bare.replace(/[$]/gu, "\\$")}\\b`, "iu");
        const direct = sourceLines.map((text, index) => ({ text: text.trim(), n: index + 1 })).filter((entry) => pattern.test(entry.text));
        // A name held in a const: the lines that use the const, too.
        // Or held in a const of a partial peer in the same folder.
        const folder = path.join(cache, corpus, path.dirname(stored.codePath));
        const peers = direct.length > 0 ? [] : fs.readdirSync(folder).filter((name) => name.endsWith(".cs")).flatMap((name) => fs.readFileSync(path.join(folder, name), "utf8").split(/\r?\n/u).map((text, index) => ({ text: `${name}:${index + 1} ${text.trim()}`, n: index + 1 })).filter((entry) => pattern.test(entry.text) && /const\s+string/u.test(entry.text)));
        direct.push(...peers);
        const constants = direct.map((hit) => /const\s+string\s+(\w+)\s*=/u.exec(hit.text)?.[1]).filter((name): name is string => name !== undefined);
        const uses = constants.flatMap((constant) => sourceLines.map((text, index) => ({ text: text.trim(), n: index + 1 })).filter((entry) => new RegExp(`\\b${constant}\\b`, "u").test(entry.text) && !/const\s+string/u.test(entry.text)));
        const hits = [...direct, ...uses];
        const exec = hits.some((hit) => /\bexec(?:ute)?\b/iu.test(hit.text) && /"/u.test(hit.text));
        const joined = hits.map((hit) => hit.text).join(" ");
        const form = /SetCommandType/u.test(joined) ? "R1 workspace helper"
          : /SqlHelper\./u.test(joined) ? "R1 SqlHelper"
          : /DataAdapter/u.test(joined) ? "R2 adapter"
          : /new\s+\w*Command\s*\(/u.test(joined) ? "R2 constructor"
          : /CommandText\s*=/u.test(joined) ? "R2 CommandText"
          : /\?/u.test(joined) ? "R2 conditional?"
          : /const\s+string/u.test(joined) ? "const (use elsewhere)"
          : "other (wrapper or unknown)";
        lines.push({ corpus, from: stored.codePath, to, symbol, form, exec, hits: hits.slice(0, 3).map((hit) => `${hit.n}: ${hit.text.slice(0, 200)}`) });
        if (!/CommandType\s*\.\s*StoredProcedure/u.test(source)) worries.noCommandInFile.push(`${corpus} ${stored.codePath} -> ${to} [${symbol}]`);
        if (/test|designer/iu.test(stored.codePath)) worries.testOrDesigner.push(`${corpus} ${stored.codePath} -> ${to} [${symbol}]`);
      }
    }
    for (const [name, schemas] of perName) if (schemas.size > 1) worries.manySchemas.push(`${corpus} ${stored.codePath} ${name}: ${[...schemas].join(", ")}`);
  }
}
const groups = new Map<string, Line[]>();
for (const line of lines) {
  const key = `${line.corpus} | ${line.form}${line.exec ? " | EXEC string" : ""}`;
  groups.set(key, [...(groups.get(key) ?? []), line]);
}
const next = random(Number(seedText));
const size = Number(sizeText);
const sample: Line[] = [];
// Every group at least eight (or all), the rest in inverse proportion: the small groups first.
for (const [, group] of [...groups].sort(([a], [b]) => (a < b ? -1 : 1))) {
  group.sort((x, y) => (x.from + x.to + x.symbol < y.from + y.to + y.symbol ? -1 : 1));
  for (let i = group.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [group[i], group[j]] = [group[j], group[i]]; }
  // Weighted away from the forms the builder's sample read most (BugNET's helper, Appleseed's constructor).
  const quota: Record<string, number> = { "appleseed | R2 adapter": 26, "appleseed | R2 CommandText": 20, "appleseed | R2 constructor": 24, "bugnet | R1 workspace helper": 14, "tsqlt | R2 CommandText": 4 };
  sample.push(...group.splice(0, quota[`${group[0].corpus} | ${group[0].form}`] ?? 8));
}
const rest = [...groups.values()].flat();
for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
sample.push(...rest.slice(0, Math.max(0, size - sample.length)));
const counts = Object.fromEntries([...new Set(lines.map((l) => `${l.corpus} | ${l.form}${l.exec ? " | EXEC string" : ""}`))].sort().map((key) => [key, lines.filter((l) => `${l.corpus} | ${l.form}${l.exec ? " | EXEC string" : ""}` === key).length]));
fs.writeFileSync(out, JSON.stringify({ total: lines.length, counts, worries, sample }, null, 1));
console.log(JSON.stringify({ total: lines.length, counts }, null, 1));
console.log(`worries: no command in file ${worries.noCommandInFile.length}, test or designer ${worries.testOrDesigner.length}, many schemas ${worries.manySchemas.length}`);
console.log(`sampled ${sample.length}`);
