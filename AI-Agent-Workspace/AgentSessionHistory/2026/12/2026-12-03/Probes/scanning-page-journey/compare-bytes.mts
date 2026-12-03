/**
 * Compares stored forms as the module's own text form: `npx tsx compare-bytes.mts <a.fpk> <b.fpk> ...`.
 * Says whether the bytes are identical, and where the text of each differs from the first's, line by line.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = path.resolve(import.meta.dirname, "../../../../../../..");
const { textOf } = await import(pathToFileURL(path.join(REPO, "packages/stored-form/src/storedForm.ts")).href);

const files = process.argv.slice(2);
const read = async (file: string): Promise<{ bytes: Buffer; lines: string[] }> => {
  const bytes = fs.readFileSync(file);
  const text = await textOf(new Uint8Array(bytes));
  if (!text.ok) throw new Error(`${file}: ${text.reason}`);
  return { bytes, lines: (text.value as string).split("\n") };
};
const first = await read(files[0]);
console.log(`${path.basename(files[0])}: ${first.bytes.length} bytes, ${first.lines.length} lines of text`);
for (const file of files.slice(1)) {
  const other = await read(file);
  const same = Buffer.compare(first.bytes, other.bytes) === 0;
  console.log(`${path.basename(file)}: ${other.bytes.length} bytes, ${other.lines.length} lines; bytes ${same ? "identical" : "differ"}`);
  if (same) continue;
  // Each file's `generatedAt` (the fifth element of its "file" line) is the time it was read: set aside, what is left?
  const timeless = (line: string): string => line.replace(/^(\[.*,"file",\d+,(?:"[^"]*"|null)),"[^"]*"\]$/u, "$1,null]");
  const withoutTimes = first.lines.map(timeless).join("\n") === other.lines.map(timeless).join("\n");
  const timed = first.lines.filter((line, i) => line !== other.lines[i] && timeless(line) === timeless(other.lines[i] ?? "")).length;
  console.log(`  text with each file's generatedAt set aside: ${withoutTimes ? "identical" : "differs"}; lines differing only in generatedAt: ${timed}`);
  const a = new Set(first.lines.map(timeless)), b = new Set(other.lines.map(timeless));
  first.lines = first.lines.map(timeless);
  other.lines = other.lines.map(timeless);
  const onlyFirst = first.lines.filter((line) => !b.has(line));
  const onlyOther = other.lines.filter((line) => !a.has(line));
  console.log(`  lines only in the first: ${onlyFirst.length}; only in this: ${onlyOther.length}`);
  for (const line of onlyFirst.slice(0, 15)) console.log(`  - ${line.slice(0, 300)}`);
  for (const line of onlyOther.slice(0, 15)) console.log(`  + ${line.slice(0, 300)}`);
}
