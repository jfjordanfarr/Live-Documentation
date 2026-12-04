/**
 * Reads a scan's stored form and prints, from the facts the tool itself wrote: every route symbol by file, how many
 * files serve routes, and every dependency line whose label is a route (an HTTP method and a path), linked or not.
 *
 *   npx tsx routes-in-scan.mts <scan.fpk> [--symbols]
 *
 * 2026-12-04, builder routes. Run from the repository root.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = path.resolve(import.meta.dirname, "../../../../../../..");
const { readScan } = await import(pathToFileURL(path.join(REPO, "packages/stored-form/src/storedForm.ts")).href);
const { resolveDocLink } = await import(pathToFileURL(path.join(REPO, "scripts/real-repositories/expectations.ts")).href);

const [fpk, ...rest] = process.argv.slice(2);
const read = await readScan(new Uint8Array(fs.readFileSync(fpk)));
if (!read.ok) throw new Error(read.reason);
type Symbol = { name: string; kind?: string };
type Dep = { label: string; link?: string; symbols?: string[] };
type File = { codePath: string; symbols: Symbol[]; dependencies: Dep[] };
const files: File[] = read.value.files;
const folderOf = (p: string): string => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");
const ROUTE = /^(?:GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS) /u;

let servers = 0;
let routes = 0;
const empty: string[] = [];
for (const file of files) {
  const served = file.symbols.filter((symbol) => symbol.kind === "route");
  if (served.length === 0) continue;
  servers += 1;
  routes += served.length;
  for (const symbol of served) if (symbol.name === "" || symbol.name.endsWith(" ")) empty.push(`${file.codePath}: "${symbol.name}"`);
  if (rest.includes("--symbols")) console.log(`${file.codePath}: ${served.map((symbol) => symbol.name).join(", ")}`);
}
console.log(`files serving routes: ${servers}; route symbols: ${routes}; routes of an empty path: ${empty.length}${empty.length > 0 ? `\n  ${empty.join("\n  ")}` : ""}`);
for (const file of files) {
  for (const dependency of file.dependencies) {
    const names = [dependency.label, ...(dependency.symbols ?? [])];
    if (!names.some((name) => ROUTE.test(name) || /\.(?:Get|Post|Put|Delete|Patch|Head|Options) /u.test(name))) continue;
    console.log(`${file.codePath} -> ${dependency.link ? resolveDocLink(folderOf(file.codePath), dependency.link) : "(unlinked)"}: ${names.join(" | ")}`);
  }
}
