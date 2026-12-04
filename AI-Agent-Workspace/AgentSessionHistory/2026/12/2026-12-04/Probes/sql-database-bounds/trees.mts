/**
 * The tree of the caller's own product as what bounds a database, measured. For every name code outside SQL (C#,
 * PowerShell, designer files) is joined to two or more scripts in a scan made with every creator joined, it applies two
 * readings of "the caller's own product", each as a second fact beside the engine:
 *
 *   solution  a file's product is the folder of the nearest solution (`.sln`) above it, else of the nearest project
 *             (`.csproj`, `.vbproj`, `.sqlproj`); a creator counts when its product is the caller's
 *   nearest   a creator counts when it shares the longest folder path with the caller of all the creators
 *
 * and then joins every creator that counts when all of them are known to be written for one engine (by their own marks,
 * or SQL Server's when a database project lists them) and no two database projects list them; else none. It also counts
 * the names none of whose creators stands in the caller's solution's folder: how often scripts live outside it.
 *
 *   npx tsx trees.mts <corpus folder> <scan.fpk> [--oracle procedures.json] [--list]
 *
 * 2026-12-04, builder sql. Run from the repository root. Paths, names and counts only.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = path.resolve(import.meta.dirname, "../../../../../../..");
const { readScan } = await import(pathToFileURL(path.join(REPO, "packages/stored-form/src/storedForm.ts")).href);
const { resolveDocLink } = await import(pathToFileURL(path.join(REPO, "scripts/real-repositories/expectations.ts")).href);
const { readSourceText } = await import(pathToFileURL(path.join(REPO, "packages/engine/src/tooling/sourceText.ts")).href);
const { projectScripts } = await import(pathToFileURL(path.join(REPO, "packages/engine/src/live-docs/sqlDatabases.ts")).href);
const { registerNodeDiskFallback } = await import(pathToFileURL(path.join(REPO, "packages/engine/src/tooling/nodeHost.ts")).href);
registerNodeDiskFallback();

const [root, fpk, ...rest] = process.argv.slice(2);
const arg = (name: string): string | undefined => { const at = rest.indexOf(`--${name}`); return at === -1 ? undefined : rest[at + 1]; };
const read = await readScan(new Uint8Array(fs.readFileSync(fpk)));
if (!read.ok) throw new Error(read.reason);
type Dep = { label: string; link?: string; symbols?: string[] };
const files: Array<{ codePath: string; dependencies: Dep[] }> = read.value.files;

const folderOf = (file: string): string => (file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : "");
const last = (name: string): string => name.split(".").pop()!.replace(/^\[|\]$/gu, "").toLowerCase();

// ------------------------------------------------------------ products
const listingCache = new Map<string, string[]>();
const listing = (folder: string): string[] => {
  if (!listingCache.has(folder)) { try { listingCache.set(folder, fs.readdirSync(path.join(root, folder))); } catch { listingCache.set(folder, []); } }
  return listingCache.get(folder)!;
};
const nearest = (file: string, pattern: RegExp): string | undefined => {
  for (let folder = folderOf(file); ; folder = folderOf(folder)) {
    if (listing(folder).some((name) => pattern.test(name))) return folder;
    if (folder === "") return undefined;
  }
};
const productOf = (file: string): string | undefined => nearest(file, /\.slnx?$/iu) ?? nearest(file, /\.(?:cs|vb|sql)proj$/iu);
const solutionOf = (file: string): string | undefined => nearest(file, /\.slnx?$/iu);

// ------------------------------------------------------------ engines and database projects
const blank = (text: string): string => text.replace(/\/\*[\s\S]*?\*\//gu, " ").replace(/--[^\r\n]*/gu, " ").replace(/'(?:[^']|'')*'/gu, "''");
const MARKS: Array<[RegExp, string]> = [
  [/^[ \t]*GO[ \t]*;?[ \t]*$/imu, "sqlserver"], [/\bSET\s+NOCOUNT\s+ON\b/iu, "sqlserver"], [/\bIDENTITY\s*\(\s*\d+\s*,\s*\d+\s*\)/iu, "sqlserver"],
  [/\)\s*ENGINE\s*=\s*\w+/iu, "mysql"], [/\bAUTO_INCREMENT\b/iu, "mysql"], [/\bLANGUAGE\s+'?plpgsql\b/iu, "postgres"],
  [/\bPRIMARY\s+KEY\s+AUTOINCREMENT\b/iu, "sqlite"], [/\bVARCHAR2\s*\(/iu, "oracle"]
];
const allSql: string[] = [];
const walk = (folder: string): void => {
  for (const name of listing(folder)) {
    const child = folder === "" ? name : `${folder}/${name}`;
    let stat; try { stat = fs.statSync(path.join(root, child)); } catch { continue; }
    if (stat.isDirectory()) { if (name !== ".git") walk(child); }
    else if (/\.sql$/iu.test(name)) allSql.push(child);
  }
};
walk("");
const projectOfScript = new Map<string, string>();
for (const project of allSql.length ? findProjects("") : []) {
  for (const script of projectScripts(project, fs.readFileSync(path.join(root, project), "utf8"), allSql)) if (!projectOfScript.has(script)) projectOfScript.set(script, project);
}
function findProjects(folder: string): string[] {
  const found: string[] = [];
  for (const name of listing(folder)) {
    const child = folder === "" ? name : `${folder}/${name}`;
    let stat; try { stat = fs.statSync(path.join(root, child)); } catch { continue; }
    if (stat.isDirectory()) { if (name !== ".git") found.push(...findProjects(child)); }
    else if (/\.sqlproj$/iu.test(name)) found.push(child);
  }
  return found;
}
const engineCache = new Map<string, string | undefined>();
async function engineOf(file: string): Promise<string | undefined> {
  if (!engineCache.has(file)) {
    let text = "";
    try { text = await readSourceText(path.join(root, file)); } catch { /* unread */ }
    const found = [...new Set(MARKS.filter(([mark]) => mark.test(blank(text))).map(([, engine]) => engine))];
    const marked = found.length === 1 ? found[0] : undefined;
    const listed = projectOfScript.has(file);
    engineCache.set(file, listed ? (found.length === 0 || marked === "sqlserver" ? "sqlserver" : undefined) : marked);
  }
  return engineCache.get(file);
}

// ------------------------------------------------------------ the names joined to several scripts
const groups = new Map<string, { caller: string; name: string; targets: Set<string> }>();
for (const file of files) {
  if (/\.sql$/iu.test(file.codePath)) continue;
  for (const dependency of file.dependencies) {
    if (!dependency.link) continue;
    const to = resolveDocLink(folderOf(file.codePath), dependency.link);
    if (!/\.sql$/iu.test(to)) continue;
    for (const symbol of dependency.symbols?.length ? dependency.symbols : [dependency.label]) {
      const key = `${file.codePath} :: ${last(symbol)}`;
      const group = groups.get(key) ?? { caller: file.codePath, name: last(symbol), targets: new Set<string>() };
      group.targets.add(to);
      groups.set(key, group);
    }
  }
}
const shared = (left: string, right: string): number => {
  const a = left.split("/"); const b = right.split("/"); let count = 0;
  while (count < a.length - 1 && count < b.length - 1 && a[count] === b[count]) count += 1;
  return count;
};
async function decide(kept: string[]): Promise<string[]> {
  if (kept.length === 0) return [];
  const engines = new Set(await Promise.all(kept.map(engineOf)));
  const projects = new Set(kept.map((file) => projectOfScript.get(file)).filter((project) => project !== undefined));
  return engines.size === 1 && !engines.has(undefined) && projects.size <= 1 ? kept : [];
}
const result = { corpus: root, names: 0, outsideSolution: 0, callersInNoSolution: 0, solution: { names: 0, lines: 0 }, nearest: { names: 0, lines: 0 } };
const joined = { solution: new Map<string, string[]>(), nearest: new Map<string, string[]>() };
const lines: string[] = [];
for (const [key, group] of groups) {
  if (group.targets.size < 2) continue;
  result.names += 1;
  const targets = [...group.targets].sort();
  const callerSolution = solutionOf(group.caller);
  if (callerSolution === undefined) result.callersInNoSolution += 1;
  else if (!targets.some((target) => target.startsWith(callerSolution === "" ? "" : `${callerSolution}/`))) result.outsideSolution += 1;
  const product = productOf(group.caller);
  const bySolution = await decide(targets.filter((target) => product !== undefined && productOf(target) === product));
  const best = Math.max(...targets.map((target) => shared(group.caller, target)));
  const byNearest = await decide(targets.filter((target) => shared(group.caller, target) === best));
  for (const [rule, chosen] of [["solution", bySolution], ["nearest", byNearest]] as const) {
    if (chosen.length === 0) continue;
    result[rule].names += 1; result[rule].lines += chosen.length;
    joined[rule].set(key, chosen);
  }
  lines.push(`${key}\n    solution: ${bySolution.join(", ") || "none"}\n    nearest:  ${byNearest.join(", ") || "none"}\n    of: ${(await Promise.all(targets.map(async (target) => `${target} [${await engineOf(target) ?? "?"}]`))).join(", ")}`);
}
console.log(JSON.stringify(result, null, 1));
const oraclePath = arg("oracle");
if (oraclePath) {
  type Place = { id: string; file: string; truth: { kind: string; procedure: string | null; definedAt: Array<{ file: string }> } };
  const oracle: { sample: Place[] } = JSON.parse(fs.readFileSync(oraclePath, "utf8"));
  for (const rule of ["solution", "nearest"] as const) {
    let back = 0; let wrong = 0; const ids: string[] = [];
    for (const place of oracle.sample) {
      if (place.truth.kind !== "call" || !place.truth.procedure || place.truth.definedAt.length < 2) continue;
      const chosen = joined[rule].get(`${place.file} :: ${last(place.truth.procedure)}`);
      if (!chosen) continue;
      const definers = new Set(place.truth.definedAt.map((definition) => definition.file));
      if (chosen.every((file) => definers.has(file))) { back += 1; ids.push(place.id); } else wrong += 1;
    }
    console.log(`${rule}: oracle places joined again ${back}, joined to a file the oracle does not name ${wrong}; ${ids.join(" ")}`);
  }
}
if (rest.includes("--list")) for (const line of lines.sort()) console.log(line);
