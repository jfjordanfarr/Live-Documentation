/**
 * What the reader now offers on a corpus's script cards: for every `.js` file, whether the product reads it as a
 * classic script and how many globals it offers, by the product's own functions (`classicScripts.ts`).
 *
 *   npx tsx --tsconfig ./tsconfig.base.json cards.mts <folder> [--top n] [--file <path>]
 *
 * 2026-12-04, builder `scripts`. Run from the repository root.
 */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

import { isClassicScript, scriptGlobals } from "../../../../../../../packages/engine/src/live-docs/classicScripts";

const [root, ...rest] = process.argv.slice(2);
const arg = (name: string): string | undefined => { const at = rest.indexOf(`--${name}`); return at === -1 ? undefined : rest[at + 1]; };
const files: string[] = [];
const walk = (dir: string): void => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) { if (![".git", "node_modules", "bin", "obj", "packages"].includes(entry.name)) walk(path.join(dir, entry.name)); continue; }
    if (entry.name.toLowerCase().endsWith(".js")) files.push(path.relative(root, path.join(dir, entry.name)).split(path.sep).join("/"));
  }
};
walk(root);
const rows = files.map((file) => {
  const text = fs.readFileSync(path.join(root, file), "utf8");
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const classic = isClassicScript(source, ".js");
  return { file, classic, globals: classic ? scriptGlobals(source) : [] };
});
const classic = rows.filter((row) => row.classic);
const buckets = { "0": 0, "1": 0, "2-5": 0, "6-20": 0, "21-100": 0, ">100": 0 };
for (const row of classic) {
  const n = row.globals.length;
  buckets[n === 0 ? "0" : n === 1 ? "1" : n <= 5 ? "2-5" : n <= 20 ? "6-20" : n <= 100 ? "21-100" : ">100"] += 1;
}
console.log(`${rows.length} .js files, ${classic.length} classic; with globals ${classic.filter((row) => row.globals.length > 0).length}; globals ${classic.reduce((sum, row) => sum + row.globals.length, 0)}`);
console.log("classic scripts by globals offered:", JSON.stringify(buckets));
for (const row of classic.slice().sort((a, b) => b.globals.length - a.globals.length).slice(0, Number(arg("top") ?? 10))) console.log(`  ${row.globals.length} ${row.file}`);
const one = arg("file");
if (one) console.log(rows.find((row) => row.file === one)?.globals.map((global) => `${global.name} (${global.kind}, line ${global.location.line})`).join("\n"));
