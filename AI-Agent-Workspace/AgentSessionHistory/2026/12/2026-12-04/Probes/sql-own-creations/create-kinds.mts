/**
 * Counts, over the SQL scripts of a folder, each kind of `CREATE` statement and how many of them the SQL reader of the
 * checkout gives a symbol, so that a kind the reader reads and silently gives nothing for is seen.
 *
 *   npx tsx create-kinds.mts <folder>
 *
 * A statement is counted by a pattern over the text with its comments and strings blanked (`--` to the line's end,
 * `/* … *\/`, `'…'`), not by a parser: `CREATE`, then `OR ALTER` or `OR REPLACE`, then any of the words that may stand
 * before a kind, then the kind's word (two for `TYPE BODY`, `PACKAGE BODY`, `UNIQUE INDEX` and the like). The symbols
 * are the reader's own (`readSql`, the declarations not inside a module's body). Prints counts only.
 *
 * 2026-12-04, builder sql. Run from the repository root.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = path.resolve(import.meta.dirname, "../../../../../../..");
const openings = await import(pathToFileURL(path.join(REPO, "packages/engine/src/live-docs/openings.ts")).href);
const { readSourceText } = await import(pathToFileURL(path.join(REPO, "packages/engine/src/tooling/sourceText.ts")).href);
const { registerNodeDiskFallback } = await import(pathToFileURL(path.join(REPO, "packages/engine/src/tooling/nodeHost.ts")).href);
registerNodeDiskFallback();

const root = process.argv[2];
function walk(folder: string, into: string[]): string[] {
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) walk(full, into);
    else if (/\.sql$/iu.test(entry.name)) into.push(full);
  }
  return into;
}
const blank = (text: string): string => text
  .replace(/\/\*[\s\S]*?\*\//gu, " ")
  .replace(/--[^\r\n]*/gu, " ")
  .replace(/'(?:[^']|'')*'/gu, "''");
const MODIFIERS = "(?:GLOBAL|PRIVATE|TEMPORARY|TEMP|SHARDED|DUPLICATED|IMMUTABLE|BLOCKCHAIN|EDITIONABLE|NONEDITIONABLE|NO|FORCE|EDITIONING|LOCAL|UNLOGGED|VIRTUAL|UNIQUE|CLUSTERED|NONCLUSTERED|PRIMARY|XML|SPATIAL|COLUMNSTORE|FULLTEXT|ASYMMETRIC|SYMMETRIC|MATERIALIZED|DEFINER\\s*=\\s*\\S+)";
const pattern = new RegExp(`\\bCREATE\\s+(?:OR\\s+(?:ALTER|REPLACE)\\s+)?((?:${MODIFIERS}\\s+)*)([A-Z_]+)(\\s+BODY)?\\b`, "giu");
const statements: Record<string, number> = {};
const symbols: Record<string, number> = {};
for (const file of walk(root, [])) {
  const text: string = await readSourceText(file);
  for (const match of blank(text).matchAll(pattern)) {
    const kind = `${match[2].toUpperCase()}${match[3] ? " BODY" : ""}`;
    statements[kind] = (statements[kind] ?? 0) + 1;
  }
  for (const declaration of openings.readSql(text).declarations) {
    if (!declaration.inBody) symbols[declaration.kind] = (symbols[declaration.kind] ?? 0) + 1;
  }
}
console.log(JSON.stringify({ folder: root, createStatements: Object.fromEntries(Object.entries(statements).sort(([, a], [, b]) => b - a)), symbolsByKind: symbols }));
