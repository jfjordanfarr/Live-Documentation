/**
 * For callers that are no SQL script (C#, PowerShell, designer files), the names joined to two or more scripts that
 * create them, read from a scan made with every creator joined, and sorted by what tells a database's history from
 * alternatives: whether the creators' texts all mark one engine, and whether they stand in one folder.
 *
 *   npx tsx callers.mts <corpus folder> <scan.fpk> [--list]
 *
 * An engine is read from a script's own marks, comments and strings blanked (SQL Server's GO line, SET NOCOUNT,
 * IDENTITY(1, 1); MySQL's ENGINE=, AUTO_INCREMENT; PostgreSQL's $$ and plpgsql; SQLite's AUTOINCREMENT; Oracle's
 * VARCHAR2 and a lone /); for measurement only, not the product's.
 *
 * 2026-12-04, builder sql. Run from the repository root. Prints paths, names and counts only.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = path.resolve(import.meta.dirname, "../../../../../../..");
const { readScan } = await import(pathToFileURL(path.join(REPO, "packages/stored-form/src/storedForm.ts")).href);
const { resolveDocLink } = await import(pathToFileURL(path.join(REPO, "scripts/real-repositories/expectations.ts")).href);
const { readSourceText } = await import(pathToFileURL(path.join(REPO, "packages/engine/src/tooling/sourceText.ts")).href);
const { registerNodeDiskFallback } = await import(pathToFileURL(path.join(REPO, "packages/engine/src/tooling/nodeHost.ts")).href);
registerNodeDiskFallback();

const [root, fpk, ...rest] = process.argv.slice(2);
const read = await readScan(new Uint8Array(fs.readFileSync(fpk)));
if (!read.ok) throw new Error(read.reason);
type Dep = { label: string; link?: string; symbols?: string[] };
type StoredFile = { codePath: string; dependencies: Dep[] };
const files: StoredFile[] = read.value.files;

const blank = (text: string): string => text.replace(/\/\*[\s\S]*?\*\//gu, " ").replace(/--[^\r\n]*/gu, " ").replace(/'(?:[^']|'')*'/gu, "''");
const MARKS: Array<[RegExp, string]> = [
  [/^[ \t]*GO[ \t]*;?[ \t]*$/imu, "sqlserver"], [/\bSET\s+NOCOUNT\b/iu, "sqlserver"], [/\bIDENTITY\s*\(\s*\d/iu, "sqlserver"],
  [/\bENGINE\s*=\s*\w+/iu, "mysql"], [/\bAUTO_INCREMENT\b/iu, "mysql"],
  [/\$\$/u, "postgres"], [/\bLANGUAGE\s+'?plpgsql\b/iu, "postgres"],
  [/\bPRIMARY\s+KEY\s+AUTOINCREMENT\b/iu, "sqlite"],
  [/\bVARCHAR2\b/iu, "oracle"], [/^[ \t]*\/[ \t]*$/mu, "oracle"]
];
const engineCache = new Map<string, string>();
async function engineOf(file: string): Promise<string> {
  if (!engineCache.has(file)) {
    let text = "";
    try { text = await readSourceText(path.join(root, file)); } catch { /* unread */ }
    const found = [...new Set(MARKS.filter(([mark]) => mark.test(blank(text))).map(([, engine]) => engine))];
    engineCache.set(file, found.length === 1 ? found[0] : found.length === 0 ? "?" : "mixed");
  }
  return engineCache.get(file)!;
}
const folderOf = (file: string): string => (file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : "");
const last = (name: string): string => name.split(".").pop()!.replace(/^\[|\]$/gu, "").toLowerCase();

/** Each caller's name joined to two or more scripts: the scripts. */
const groups = new Map<string, Set<string>>();
for (const file of files) {
  if (/\.sql$/iu.test(file.codePath)) continue;
  for (const dependency of file.dependencies) {
    if (!dependency.link) continue;
    const to = resolveDocLink(folderOf(file.codePath), dependency.link);
    if (!/\.sql$/iu.test(to)) continue;
    for (const symbol of dependency.symbols?.length ? dependency.symbols : [dependency.label]) {
      const key = `${file.codePath} :: ${last(symbol)}`;
      groups.set(key, new Set([...(groups.get(key) ?? []), to]));
    }
  }
}
const kinds: Record<string, { names: number; lines: number }> = {};
const listing: string[] = [];
for (const [key, targets] of groups) {
  if (targets.size < 2) continue;
  const engines = new Set(await Promise.all([...targets].map(engineOf)));
  const known = [...engines].filter((engine) => engine !== "?" && engine !== "mixed");
  const engineKind = known.length > 1 ? "engines differ" : engines.has("?") || engines.has("mixed") ? (known.length === 1 ? "one engine marked, some unmarked" : "no engine marked") : "one engine";
  const folderKind = new Set([...targets].map(folderOf)).size === 1 ? "one folder" : "several folders";
  const kind = `${engineKind}; ${folderKind}`;
  kinds[kind] = { names: (kinds[kind]?.names ?? 0) + 1, lines: (kinds[kind]?.lines ?? 0) + targets.size };
  listing.push(`${kind} | ${key} -> ${[...targets].sort().map((target) => `${target} [${engineCache.get(target)}]`).join(", ")}`);
}
console.log(JSON.stringify({ corpus: root, namesJoinedToSeveral: listing.length, byKind: kinds }, null, 1));
if (rest.includes("--list")) for (const line of listing.sort()) console.log(line);
