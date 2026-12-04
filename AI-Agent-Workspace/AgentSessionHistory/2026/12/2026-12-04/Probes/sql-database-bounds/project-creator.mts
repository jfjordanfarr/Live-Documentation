/**
 * The rule of the eighth milestone, measured before it is built: a caller outside SQL whose name several scripts create
 * is joined to the one creator a SQL Server database project lists, when exactly one does. Read from a scan made with
 * every creator joined (a measurement switch, never committed), with the product's own readings of database projects
 * (`sqlScriptBounds`, `sqlDatabases.ts`) and of solutions (`solutionIndex`, `adapters/dotnetSolutions.ts`). Two readings
 * of "which project, where there are several":
 *
 *   listed-first   of the creators a database project lists, those that share a solution with the caller; where that
 *                  leaves none, every creator a database project lists (the coordinator's sentence)
 *   caller-first   of every creator, those that share a solution with the caller; of those, the ones a database
 *                  project lists; where no creator at all shares a solution with the caller, every creator a database
 *                  project lists
 *
 * Each joins when exactly one file is left, and says "several" otherwise.
 *
 *   npx tsx project-creator.mts <corpus folder> <scan.fpk> [--list]
 *
 * 2026-12-04, builder sql. Paths, names and counts only.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = path.resolve(import.meta.dirname, "../../../../../../..");
const load = async (file: string) => import(pathToFileURL(path.join(REPO, file)).href);
const { readScan } = await load("packages/stored-form/src/storedForm.ts");
const { resolveDocLink } = await load("scripts/real-repositories/expectations.ts");
const { solutionIndex } = await load("packages/engine/src/live-docs/adapters/dotnetSolutions.ts");
const { sqlScriptBounds } = await load("packages/engine/src/live-docs/sqlDatabases.ts");
const { registerNodeDiskFallback } = await load("packages/engine/src/tooling/nodeHost.ts");
registerNodeDiskFallback();

const [root, fpk, ...rest] = process.argv.slice(2);
const all: string[] = [];
const walk = (folder: string): void => {
  let names: fs.Dirent[];
  try { names = fs.readdirSync(path.join(root, folder), { withFileTypes: true }); } catch { return; }
  for (const entry of names) {
    const child = folder === "" ? entry.name : `${folder}/${entry.name}`;
    if (entry.isDirectory()) { if (entry.name !== ".git") walk(child); } else all.push(child);
  }
};
walk("");
const fileIndex = new Set(all);
const bounds = await sqlScriptBounds(root, fileIndex);
const solutions = await solutionIndex(root, fileIndex);
const folderOf = (file: string): string => (file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : "");

const read = await readScan(new Uint8Array(fs.readFileSync(fpk)));
if (!read.ok) throw new Error(read.reason);
const last = (name: string): string => name.split(".").pop()!.replace(/^\[|\]$/gu, "").toLowerCase();
// The kind of each object a script creates, by its file and last name part: the built rule joins only a procedure or a function.
const kinds = new Map<string, string>();
for (const file of read.value.files as Array<{ codePath: string; symbols: Array<{ name: string; kind: string }> }>) {
  for (const symbol of file.symbols ?? []) kinds.set(`${file.codePath} :: ${last(symbol.name)}`, symbol.kind);
}
const groups = new Map<string, { caller: string; targets: Set<string> }>();
for (const file of read.value.files as Array<{ codePath: string; dependencies: Array<{ label: string; link?: string; symbols?: string[] }> }>) {
  if (/\.sql$/iu.test(file.codePath)) continue;
  for (const dependency of file.dependencies) {
    if (!dependency.link) continue;
    const to = resolveDocLink(folderOf(file.codePath), dependency.link);
    if (!/\.sql$/iu.test(to)) continue;
    for (const symbol of dependency.symbols?.length ? dependency.symbols : [dependency.label]) {
      const key = `${file.codePath} :: ${last(symbol)}`;
      const group = groups.get(key) ?? { caller: file.codePath, targets: new Set<string>() };
      group.targets.add(to);
      groups.set(key, group);
    }
  }
}

const listedFirst = (caller: string, creators: string[]): string[] => {
  const listed = creators.filter((file) => bounds.projectsOf(file).length > 0);
  const near = listed.filter((file) => solutions.shareSolution(caller, file));
  return near.length > 0 ? near : listed;
};
const callerFirst = (caller: string, creators: string[]): string[] => {
  const near = creators.filter((file) => solutions.shareSolution(caller, file));
  const pool = near.length > 0 ? near : creators;
  return pool.filter((file) => bounds.projectsOf(file).length > 0);
};

// The reading built after the review (2026-12-04): only the creators that share a solution with the caller, none where
// none does; and none where a creator no database project lists stands in the caller's own project.
const solutionOnly = (caller: string, creators: string[]): string[] => {
  const near = creators.filter((file) => solutions.shareSolution(caller, file));
  const own = solutions.projectOf(caller);
  if (near.some((file) => bounds.projectsOf(file).length === 0 && own !== undefined && solutions.projectOf(file) === own)) return [];
  return near.filter((file) => bounds.projectsOf(file).length > 0);
};

// A reading measured after the second review (2026-12-04): every creator, and the caller, must stand in a project one
// solution lists by name (no nearest-solution-above for a file in no listed project), and exactly one creator be listed
// by a database project.
const listedProject = (file: string): string | undefined => {
  const project = solutions.projectOf(file);
  return project !== undefined && solutions.solutions.some((solution: { projects: string[] }) => solution.projects.includes(project)) ? project : undefined;
};
const explicitOnly = (caller: string, creators: string[]): string[] => {
  const own = listedProject(caller);
  if (own === undefined) return [];
  const shared = (file: string): boolean => {
    const project = listedProject(file);
    return project !== undefined && solutions.solutions.some((solution: { projects: string[] }) => solution.projects.includes(own) && solution.projects.includes(project));
  };
  // A creator in no project a solution lists may be anyone's: none is chosen. A creator in a listed project of another
  // solution only is another system's copy, and set aside.
  if (creators.some((file) => listedProject(file) === undefined)) return [];
  creators = creators.filter(shared);
  if (creators.some((file) => bounds.projectsOf(file).length === 0 && solutions.projectOf(file) === own)) return [];
  return creators.filter((file) => bounds.projectsOf(file).length > 0);
};

const result = { corpus: root, names: 0, candidates: 0, listedFirst: { joined: 0, several: 0 }, callerFirst: { joined: 0, several: 0 }, solutionOnly: { joined: 0, several: 0 }, built: { joined: 0, several: 0 }, explicitBuilt: { joined: 0, several: 0 }, differ: 0 };
const lines: string[] = [];
for (const [key, group] of [...groups].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
  if (group.targets.size < 2) continue;
  const creators = [...group.targets].sort();
  result.names += 1;
  result.candidates += creators.length;
  const a = listedFirst(group.caller, creators);
  const b = callerFirst(group.caller, creators);
  result.listedFirst[a.length === 1 ? "joined" : "several"] += 1;
  result.callerFirst[b.length === 1 ? "joined" : "several"] += 1;
  const c = solutionOnly(group.caller, creators);
  result.solutionOnly[c.length === 1 ? "joined" : "several"] += 1;
  // As built: the solution-only reading, for a name every creator of which makes a procedure or a function.
  const name = key.split(" :: ")[1];
  const runs = creators.every((file) => ["procedure", "sql-function"].includes(kinds.get(`${file} :: ${name}`) ?? ""));
  result.built[runs && c.length === 1 ? "joined" : "several"] += 1;
  const e = explicitOnly(group.caller, creators);
  result.explicitBuilt[runs && e.length === 1 ? "joined" : "several"] += 1;
  if ((a.length === 1 ? a[0] : "") !== (b.length === 1 ? b[0] : "")) result.differ += 1;
  lines.push(`${key}\n    listed-first: ${a.length === 1 ? a[0] : `several (${a.length})`}\n    caller-first: ${b.length === 1 ? b[0] : `several (${b.length})`}\n    of: ${creators.join(", ")}`);
}
console.log(JSON.stringify(result, null, 1));
if (rest.includes("--list")) for (const line of lines) console.log(line);
