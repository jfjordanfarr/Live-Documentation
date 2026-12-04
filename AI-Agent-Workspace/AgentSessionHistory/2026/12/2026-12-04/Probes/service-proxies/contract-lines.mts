// Counts a scan's service-contract doors and the contract lines whose label is a contract's name, from its stored form.
// Usage (from the repository root): npx tsx contract-lines.mts <scan.fpk>
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = process.cwd();
const { readScan } = await import(pathToFileURL(path.join(REPO, "packages/stored-form/src/storedForm.ts")).href);
const { resolveDocLink } = await import(pathToFileURL(path.join(REPO, "scripts/real-repositories/expectations.ts")).href);
const read = await readScan(new Uint8Array(fs.readFileSync(process.argv[2])));
if (!read.ok) throw new Error(read.reason);
type File = { codePath: string; symbols: Array<{ name?: string; kind?: string }>; dependencies: Array<{ label: string; link?: string; qualifiers?: string[] }> };
const files: File[] = read.value.files;
const contract = /\{[^{}]+\}[^\s/:{}]+$/u;
let doors = 0;
const linked: string[] = [];
const kept: string[] = [];
for (const file of files) {
  doors += file.symbols.filter((symbol) => symbol.kind === "service-contract").length;
  const folder = file.codePath.includes("/") ? file.codePath.slice(0, file.codePath.lastIndexOf("/")) : "";
  for (const dependency of file.dependencies) {
    if (!contract.test(dependency.label) || !dependency.label.includes("{")) continue;
    if (dependency.link) linked.push(`${file.codePath} -> ${resolveDocLink(folder, dependency.link)}  ${dependency.label}`);
    else kept.push(`${file.codePath}  ${dependency.label}`);
  }
}
console.log(`doors ${doors}; contract lines linked ${linked.length}; kept by name ${kept.length}`);
for (const line of [...linked, ...kept.map((k) => `KEPT ${k}`)]) console.log(line);
