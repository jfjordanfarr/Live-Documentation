// Section 14's count that decides a configuration key's constant position: every C# string constant (`const string`,
// or `static readonly string`, initialized by one whole literal) whose value equals, without regard to case as .NET
// reads `appSettings` and `connectionStrings`, a setting, connection string or WCF endpoint a configuration file of the scan
// declares; printed with each line of its file that names the constant, for reading by hand. Declarations are found by
// a regular expression over the text, comments written over; not by the reader.
// Usage: npx tsx config-constants.mts <cache with the checkouts> <runs folder> <out.json> <corpus>...
import fs from "node:fs";
import path from "node:path";
import { readScan } from "@live-documentation/stored-form";

const [cache, runs, out, ...corpora] = process.argv.slice(2);
const DECLARATION = /\b(?:const|static\s+readonly|readonly\s+static)\s+(?:string|String|System\.String)\s+(\w+)\s*=\s*(@?)"((?:[^"\\\n]|\\.|"")*)"\s*;/gu;
const withoutComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//gu, (m) => m.replace(/[^\n]/gu, " ")).replace(/\/\/[^\n]*/gu, (m) => " ".repeat(m.length));
const walk = (dir: string, found: string[] = []): string[] => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === ".live-documentation") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, found);
    else if (entry.name.toLowerCase().endsWith(".cs")) found.push(full);
  }
  return found;
};

const result: Record<string, unknown> = {};
for (const corpus of corpora) {
  const read = await readScan(new Uint8Array(fs.readFileSync(path.join(runs, corpus, "scan.fpk"))));
  if (!read.ok) throw new Error(read.reason);
  const keys = new Map<string, Array<{ file: string; kind: string }>>();
  for (const file of read.value.files) {
    for (const symbol of file.symbols) {
      if (symbol.kind !== "setting" && symbol.kind !== "connection-string" && symbol.kind !== "endpoint") continue;
      const key = symbol.name.toLowerCase();
      keys.set(key, [...(keys.get(key) ?? []), { file: file.codePath, kind: symbol.kind }]);
    }
  }
  const found: Array<{ file: string; line: number; constant: string; value: string; declaredIn: string[]; uses: string[] }> = [];
  const checkout = path.join(cache, corpus);
  for (const full of walk(checkout)) {
    const relative = path.relative(checkout, full).split(path.sep).join("/");
    const raw = fs.readFileSync(full, "utf8");
    const text = withoutComments(raw);
    const lines = raw.split(/\r?\n/u);
    for (const match of text.matchAll(DECLARATION)) {
      const value = match[2] === "@" ? match[3].replace(/""/gu, "\"") : match[3];
      const hits = keys.get(value.toLowerCase());
      if (!hits) continue;
      const line = text.slice(0, match.index).split("\n").length;
      const uses = lines.map((l, i) => ({ l, i })).filter(({ l, i }) => i + 1 !== line && new RegExp(`\\b${match[1]}\\b`, "u").test(l)).map(({ l, i }) => `${i + 1}: ${l.trim().slice(0, 160)}`);
      found.push({ file: relative, line, constant: match[1], value, declaredIn: [...new Set(hits.map((h) => `${h.file} (${h.kind})`))], uses });
    }
  }
  result[corpus] = { keys: keys.size, constants: found.length, found };
  console.log(corpus, `${keys.size} keys, ${found.length} constants equal to one`);
}
fs.writeFileSync(out, JSON.stringify(result, null, 1));
