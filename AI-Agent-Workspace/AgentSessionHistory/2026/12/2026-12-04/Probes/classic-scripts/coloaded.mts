/**
 * For each of the oracle's lines of one corpus, whether one markup file of the corpus (`.html`, `.htm`, `.aspx`,
 * `.ascx`, `.master`, `.cshtml`) names both scripts in a `src="…"`, each compared by its file name alone, without case.
 * A rough upper bound of what a rule "drawn only where a page the text shows loads both" could keep: it follows no
 * master page or layout, no bundle, no ScriptManager, and takes any two scripts of the same name for each other.
 *
 *   npx tsx coloaded.mts <oracle.json> <corpus folder>
 *
 * 2026-12-04, builder `scripts`.
 */
import fs from "node:fs";
import path from "node:path";

const [input, root] = process.argv.slice(2);
const data = JSON.parse(fs.readFileSync(input, "utf8")) as { lines: Array<{ from: string; to: string }> };
const pages: Array<Set<string>> = [];
const walk = (dir: string): void => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) { if (![".git", "node_modules", "bin", "obj", "packages"].includes(entry.name)) walk(path.join(dir, entry.name)); continue; }
    if (!/\.(html?|aspx|ascx|master|cshtml)$/iu.test(entry.name)) continue;
    const text = fs.readFileSync(path.join(dir, entry.name), "latin1");
    const names = new Set(Array.from(text.matchAll(/src\s*=\s*["']([^"']+\.js)(?:\?[^"']*)?["']/giu), (match) => path.posix.basename(match[1].replace(/\\/gu, "/")).toLowerCase()));
    if (names.size > 1) pages.push(names);
  }
};
walk(root);
const base = (file: string): string => path.posix.basename(file).toLowerCase();
const together = data.lines.filter((line) => pages.some((page) => page.has(base(line.from)) && page.has(base(line.to))));
console.log(`${data.lines.length} lines; both named by one page's src: ${together.length}; pages naming two or more scripts: ${pages.length}`);
