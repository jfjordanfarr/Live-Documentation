/**
 * Counts the lines a scan draws from a SQL file for a name the file itself creates: a script that creates a table
 * and then fills it, drawn to every other script that creates a table of that name (another engine's setup, an older
 * version's). Read by hand, such a line is not a use of the other file.
 *
 *   npx tsx sql-self-lines.mts <scan.fpk>
 *
 * 2026-12-04, builder wild. Run from the repository root.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = path.resolve(import.meta.dirname, "../../../../../../..");
const { readScan } = await import(pathToFileURL(path.join(REPO, "packages/stored-form/src/storedForm.ts")).href);
const read = await readScan(new Uint8Array(fs.readFileSync(process.argv[2])));
if (!read.ok) throw new Error(read.reason);
const last = (name: string): string => name.split(".").pop()!.replace(/^\[|\]$/gu, "").toLowerCase();
let lines = 0;
let selfMade = 0;
const pairs = new Set<string>();
const otherPairs = new Set<string>();
for (const file of read.value.files as Array<{ codePath: string; symbols: Array<{ name: string }>; dependencies: Array<{ label: string; link?: string }> }>) {
  if (!/\.sql$/iu.test(file.codePath)) continue;
  const own = new Set(file.symbols.map((symbol) => last(symbol.name)));
  for (const dependency of file.dependencies) {
    if (dependency.link === undefined) continue;
    lines++;
    const pair = `${file.codePath} > ${dependency.link}`;
    pairs.add(pair);
    if (own.has(last(dependency.label))) selfMade++;
    else otherPairs.add(pair);
  }
}
console.log(`SQL lines linked ${lines}; naming what the file itself creates ${selfMade}; file pairs ${pairs.size}; pairs drawn only by such names ${pairs.size - otherPairs.size}`);
