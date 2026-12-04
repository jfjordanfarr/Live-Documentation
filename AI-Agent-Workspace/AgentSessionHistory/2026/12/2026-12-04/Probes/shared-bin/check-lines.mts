/**
 * Holds a scan's stored form to a corpus's lines read by hand (`scripts/real-repositories/expectations/<name>.lines.json`)
 * with the standing run's own `checkLines`, and prints each line with whether it is drawn: for a scan the standing run
 * does not make, such as WebsitePanel's export with some copies left out (copies.leave-out.txt).
 *
 *   npx tsx check-lines.mts <scan.fpk> <lines.json>
 *
 * 2026-12-04, builder bin. Run from the repository root.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = path.resolve(import.meta.dirname, "../../../../../../..");
const { readScan } = await import(pathToFileURL(path.join(REPO, "packages/stored-form/src/storedForm.ts")).href);
const { checkLines, resolveDocLink } = await import(pathToFileURL(path.join(REPO, "scripts/real-repositories/expectations.ts")).href);

const [fpk, linesFile] = process.argv.slice(2);
const read = await readScan(new Uint8Array(fs.readFileSync(fpk)));
if (!read.ok) throw new Error(read.reason);
const oracle = JSON.parse(fs.readFileSync(linesFile, "utf8"));
const files: Array<{ codePath: string; dependencies: Array<{ link?: string }> }> = read.value.files;
const folderOf = (p: string): string => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");
const drawn = new Set(files.flatMap((file) => file.dependencies.filter((d) => d.link !== undefined).map((d) => `${file.codePath}\u0000${resolveDocLink(folderOf(file.codePath), d.link!)}`)));
for (const place of oracle.lines) console.log(`${place.truth}\t${drawn.has(`${place.from}\u0000${place.to}`) ? "drawn" : "not drawn"}\t${place.from} -> ${place.to}`);
console.log(JSON.stringify(checkLines(oracle, read.value.files), null, 1));
