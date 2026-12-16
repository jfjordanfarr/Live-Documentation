// Wave 2A measurement (2026-12-16, read-only): which rows of a layout-5 scan have no address of their own, by the
// engine's own rule (rowsWithoutAddress), grouped by the kind of file; and how many Markdown headings would still have
// none if each heading also carried the headings above it as its holder. The second number is a scratch reading of
// the source lines (ATX and setext levels), not a reader's: it is reported as such.
//
// Usage: npx tsx --tsconfig ./tsconfig.base.json unaddressed.mts <label>=<scan.fpk>[=<source folder>] ...
import * as fs from "node:fs";
import path from "node:path";

import { rowAddresses, rowsWithoutAddress } from "@live-documentation/engine/live-docs/address";
import { symbolName } from "@live-documentation/engine/live-docs/document";
import { graphOf, readScan, type GraphSymbol } from "@live-documentation/stored-form";

const GROUP: Record<string, string> = { ".md": "Markdown", ".markdown": "Markdown", ".sql": "SQL", ".cs": "C#", ".java": "Java", ".ts": "TS/JS", ".tsx": "TS/JS", ".js": "TS/JS", ".jsx": "TS/JS", ".mjs": "TS/JS", ".cjs": "TS/JS", ".mts": "TS/JS", ".cts": "TS/JS",
  ".ps1": "PowerShell", ".psm1": "PowerShell", ".psd1": "PowerShell", ".py": "Python", ".rb": "Ruby", ".go": "Go", ".rs": "Rust", ".c": "C/C++", ".h": "C/C++", ".cpp": "C/C++", ".cc": "C/C++", ".hpp": "C/C++", ".cxx": "C/C++", ".hh": "C/C++", ".hxx": "C/C++" };
const groupOf = (file: string): string => GROUP[path.extname(file).toLowerCase()] ?? "other";

/** The level of the heading that begins at a one-based line, or undefined where the line is no heading this reads. */
function levelAt(lines: readonly string[], line: number): number | undefined {
  const text = lines[line - 1] ?? "";
  const atx = /^ {0,3}(#{1,6})(?:\s|$)/u.exec(text);
  if (atx) return atx[1].length;
  for (let at = line; at < Math.min(lines.length, line + 6); at++) {
    if (/^ {0,3}=+\s*$/u.test(lines[at])) return 1;
    if (/^ {0,3}-+\s*$/u.test(lines[at])) return 2;
    if (lines[at].trim() === "") break;
  }
  return undefined;
}

const totals: Record<string, number> = {};
const add = (key: string, by = 1): void => { totals[key] = (totals[key] ?? 0) + by; };
const table: string[] = [];
for (const argument of process.argv.slice(2)) {
  const [label, scanPath, source] = argument.split("=");
  const read = await readScan(new Uint8Array(fs.readFileSync(scanPath)));
  if (!read.ok) throw new Error(`${label}: ${JSON.stringify(read)}`);
  const graph = graphOf(read.value);
  const tally: Record<string, number> = {};
  const count = (key: string, by = 1): void => { tally[key] = (tally[key] ?? 0) + by; add(key, by); };
  let rows = 0, sharing = 0, without = 0, markdownAfter = 0, markdownUnlevelled = 0, kept = 0;
  for (const file of Object.values(graph.files)) {
    rows += file.symbols.length;
    const names = new Map<string, number>();
    for (const row of file.symbols) names.set(symbolName(row), (names.get(symbolName(row)) ?? 0) + 1);
    sharing += file.symbols.filter((row) => names.get(symbolName(row))! > 1).length;
    kept += file.symbols.filter((row) => row.owner !== undefined || row.reducedParameters !== undefined).length;
    const none = rowsWithoutAddress(file);
    without += none.length;
    if (none.length === 0) continue;
    const group = groupOf(file.codePath);
    count(`without:${group}`, none.length);
    if (group !== "Markdown" || !source) continue;
    // Each heading held by the headings above it, read from the source lines.
    let lines: string[];
    try { lines = fs.readFileSync(path.join(source, file.codePath), "utf8").split(/\r?\n/u); } catch { markdownAfter += none.length; markdownUnlevelled += none.length; continue; }
    const chain: Array<{ level: number; name: string }> = [];
    const held: GraphSymbol[] = [];
    for (const row of [...file.symbols].sort((a, b) => (a.sourceLine ?? 0) - (b.sourceLine ?? 0))) {
      const level = row.kind === "heading" && row.sourceLine ? levelAt(lines, row.sourceLine) : undefined;
      if (level === undefined) { held.push(row); if (none.includes(row)) markdownUnlevelled++; continue; }
      while (chain.length > 0 && chain[chain.length - 1].level >= level) chain.pop();
      held.push({ ...row, owner: chain.map((above) => above.name).join(" / ") || undefined });
      chain.push({ level, name: symbolName(row) });
    }
    const after = [...rowAddresses(held).own.values()].filter((spelling) => spelling === undefined).length;
    markdownAfter += after;
  }
  add("rows", rows); add("sharing", sharing); add("without", without); add("kept", kept); add("markdownAfter", markdownAfter); add("markdownUnlevelled", markdownUnlevelled); add("files", Object.keys(graph.files).length);
  const groups = Object.entries(tally).filter(([key]) => key.startsWith("without:")).map(([key, value]) => `${key.slice(8)} ${value}`).join(", ");
  table.push(`| ${label} | ${Object.keys(graph.files).length} | ${rows} | ${sharing} | ${kept} | ${without} | ${groups || "—"} | ${source ? markdownAfter : "n/a"} |`);
}
console.log("| scan | files | rows | rows sharing a name | rows carrying owner or parameter types | rows with no address (lint) | of which, by kind of file | Markdown rows still without one if headings were held by the headings above |");
console.log("| --- | ---: | ---: | ---: | ---: | ---: | --- | ---: |");
for (const line of table) console.log(line);
console.log(`| **all** | ${totals.files} | ${totals.rows} | ${totals.sharing} | ${totals.kept} | ${totals.without} | ${Object.entries(totals).filter(([key]) => key.startsWith("without:")).map(([key, value]) => `${key.slice(8)} ${value}`).join(", ")} | ${totals.markdownAfter} |`);
console.log(`\nMarkdown rows without an address whose heading level the scratch reading could not find: ${totals.markdownUnlevelled}`);
