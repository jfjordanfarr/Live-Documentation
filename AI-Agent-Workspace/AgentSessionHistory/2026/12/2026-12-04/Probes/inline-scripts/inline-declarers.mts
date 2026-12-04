/**
 * Of the classic-scripts rule's lines (`../classic-scripts/answers/<corpus>.json`), how many name a global that some
 * page's own `<script>` block also declares at its own level: lines the rule would no longer draw (two declarers) if
 * pages' blocks counted as declarers. Blocks are found by a regular expression over the markup, HTML and server
 * comments blanked, server code (`<% %>`, `@…`) left as written; declarations read by the product's `scriptGlobals`.
 *
 *   npx tsx --tsconfig ./tsconfig.base.json inline-declarers.mts <answers.json> <corpus folder>
 *
 * 2026-12-04, builder `scripts`, second milestone. Run from the repository root.
 */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

import { scriptGlobals } from "../../../../../../../packages/engine/src/live-docs/classicScripts";

const [answers, root] = process.argv.slice(2);
const lines = (JSON.parse(fs.readFileSync(answers, "utf8")) as { lines: Array<{ from: string; to: string; names: string[] }> }).lines;
const declared = new Map<string, Set<string>>();
const walk = (dir: string): void => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) { if (![".git", "node_modules", "bin", "obj", "packages"].includes(entry.name)) walk(path.join(dir, entry.name)); continue; }
    if (!/\.(html?|cshtml|aspx|ascx|master)$/iu.test(entry.name)) continue;
    let text = fs.readFileSync(path.join(dir, entry.name), "utf8");
    text = text.replace(/<%--[\s\S]*?--%>|@\*[\s\S]*?\*@|<!--[\s\S]*?-->/gu, " ");
    for (const match of text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/giu)) {
      if (/\bsrc\s*=|\brunat\s*=/iu.test(match[1])) continue;
      const source = ts.createSourceFile("block.js", match[2], ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
      for (const global of scriptGlobals(source)) {
        declared.set(global.name, (declared.get(global.name) ?? new Set()).add(path.relative(root, path.join(dir, entry.name))));
      }
    }
  }
};
walk(root);
let affected = 0, names = 0;
for (const line of lines) {
  const hit = line.names.filter((name) => declared.has(name));
  names += hit.length;
  if (hit.length === line.names.length) affected += 1;
  if (hit.length > 0) console.log(`${line.from} -> ${line.to}: ${hit.map((name) => `${name} (also ${[...declared.get(name)!].slice(0, 2).join(", ")})`).join("; ")}`);
}
console.log(`lines ${lines.length}; lines every name of which a page's block also declares ${affected}; names ${names}`);
