/**
 * A project's own list of its files as the tie between code and the scripts it runs, measured. Each project file of
 * any kind (`.csproj`, `.vbproj`, `.sqlproj`) holds the scripts it lists as an item of any kind (`Content`, `None`,
 * `EmbeddedResource`, `Build`, `Compile`, `PostDeploy`, …, globs read, `Remove` taken out), and an SDK-style one also
 * every file under its folder but `bin` and `obj`; a solution (`.sln`, `.slnx`) holds the projects it lists. For each
 * name that code outside SQL is joined to two or more scripts (from a scan made with every creator joined), the code
 * sees the creators that a project of its own solutions lists (its own project's when it is in no solution), and:
 *
 *   all         joins every creator it sees
 *   one engine  joins every creator it sees when their texts mark no two engines (an unmarked one counted as any)
 *   module      the trial's rule: joins every creator that shares a solution with the code by `dotnetSolutions.ts`'s
 *               `shareSolution`, when each is known to be written for one and the same engine (by its marks, or as
 *               SQL Server's when a `.sqlproj` lists it)
 *
 * For the names a reading leaves, it counts the scripts "one of these" would list, and how many of them the bound keeps
 * when it is applied first.
 *
 * It also counts the scripts by membership: listed by a project, held by an SDK-style project only, held by none.
 *
 *   npx tsx members.mts <corpus folder> <scan.fpk> [--oracle procedures.json] [--list]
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
const { solutionIndex } = await import(pathToFileURL(path.join(REPO, "packages/engine/src/live-docs/adapters/dotnetSolutions.ts")).href);
const { registerNodeDiskFallback } = await import(pathToFileURL(path.join(REPO, "packages/engine/src/tooling/nodeHost.ts")).href);
registerNodeDiskFallback();

const [root, fpk, ...rest] = process.argv.slice(2);
const arg = (name: string): string | undefined => { const at = rest.indexOf(`--${name}`); return at === -1 ? undefined : rest[at + 1]; };

// ------------------------------------------------------------ the files of the corpus
const all: string[] = [];
const walk = (folder: string): void => {
  let names: fs.Dirent[]; try { names = fs.readdirSync(path.join(root, folder), { withFileTypes: true }); } catch { return; }
  for (const entry of names) {
    const child = folder === "" ? entry.name : `${folder}/${entry.name}`;
    if (entry.isDirectory()) { if (entry.name !== ".git") walk(child); } else all.push(child);
  }
};
walk("");
const lower = new Map(all.map((file) => [file.toLowerCase(), file]));
const folderOf = (file: string): string => (file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : "");
const scripts = all.filter((file) => /\.sql$/iu.test(file));
const joinPath = (folder: string, item: string): string | undefined => {
  const parts: string[] = [];
  for (const part of `${folder}/${item.replace(/\\/gu, "/")}`.split("/")) {
    if (part === "..") { if (parts.length === 0) return undefined; parts.pop(); } else if (part !== "." && part !== "") parts.push(part);
  }
  return parts.join("/");
};
const globPattern = (glob: string): RegExp => {
  const pieces = glob.match(/\*\*\/|\*\*|\*|\?|[^*?]+/gu) ?? [];
  return new RegExp(`^${pieces.map((piece) => piece === "**/" ? "(?:.*/)?" : piece === "**" ? ".*" : piece === "*" ? "[^/]*" : piece === "?" ? "[^/]" : piece.replace(/[.+^${}()|[\]\\]/gu, "\\$&")).join("")}$`, "iu");
};

// ------------------------------------------------------------ projects and what they hold
const projectFiles = all.filter((file) => /\.(?:cs|vb|sql)proj$/iu.test(file));
const holds = new Map<string, Set<string>>();
for (const project of projectFiles) {
  const text = fs.readFileSync(path.join(root, project), "utf8").replace(/<!--[\s\S]*?-->/gu, "");
  const folder = folderOf(project);
  const held = new Set<string>();
  const sdk = /<Project[^>]*\bSdk\s*=|<Sdk\s+Name\s*=/iu.test(text);
  if (sdk) {
    for (const script of scripts) if ((folder === "" || script.startsWith(`${folder}/`)) && !/(?:^|\/)(?:bin|obj)\//iu.test(script.slice(folder.length))) held.add(script);
  }
  for (const match of text.matchAll(/<(\w+)\s[^>]*?\b(Include|Remove)\s*=\s*(?:"([^"]+)"|'([^']+)')/giu)) {
    for (const item of (match[3] ?? match[4]).split(";").map((part) => part.trim()).filter(Boolean)) {
      if (item.includes("$(")) continue;
      const joined = joinPath(folder, item);
      if (!joined) continue;
      const found = /[*?]/u.test(joined) ? scripts.filter((script) => globPattern(joined).test(script)) : [lower.get(joined.toLowerCase())].filter((file): file is string => file !== undefined && /\.sql$/iu.test(file));
      for (const script of found) (match[2].toLowerCase() === "remove" ? held.delete(script) : held.add(script));
    }
  }
  holds.set(project, held);
}
const projectsOfScript = new Map<string, string[]>();
for (const [project, held] of holds) for (const script of held) projectsOfScript.set(script, [...(projectsOfScript.get(script) ?? []), project]);

// ------------------------------------------------------------ solutions and the projects they list
const solutions = new Map<string, Set<string>>();
for (const solution of all.filter((file) => /\.slnx?$/iu.test(file))) {
  const text = fs.readFileSync(path.join(root, solution), "utf8");
  const listed = new Set<string>();
  const paths = /\.slnx$/iu.test(solution) ? [...text.matchAll(/<Project\s[^>]*\bPath\s*=\s*"([^"]+)"/giu)].map((match) => match[1]) : [...text.matchAll(/^Project\("[^"]*"\)\s*=\s*"[^"]*",\s*"([^"]+)"/gmu)].map((match) => match[1]);
  for (const item of paths) {
    const joined = joinPath(folderOf(solution), item);
    const project = joined && lower.get(joined.toLowerCase());
    if (project && /\.(?:cs|vb|sql)proj$/iu.test(project)) listed.add(project);
  }
  solutions.set(solution, listed);
}
const nearestProject = (file: string): string | undefined => {
  for (let folder = folderOf(file); ; folder = folderOf(folder)) {
    const found = projectFiles.filter((project) => folderOf(project) === folder && /\.(?:cs|vb)proj$/iu.test(project));
    if (found.length > 0) return found[0];
    if (folder === "") return undefined;
  }
};
const visibleProjects = (caller: string): Set<string> => {
  const own = nearestProject(caller);
  if (!own) return new Set();
  const visible = new Set<string>([own]);
  for (const listed of solutions.values()) if (listed.has(own)) for (const project of listed) visible.add(project);
  return visible;
};

// ------------------------------------------------------------ engines, for the second reading
const blank = (text: string): string => text.replace(/\/\*[\s\S]*?\*\//gu, " ").replace(/--[^\r\n]*/gu, " ").replace(/'(?:[^']|'')*'/gu, "''");
const MARKS: Array<[RegExp, string]> = [
  [/^[ \t]*GO[ \t]*;?[ \t]*$/imu, "sqlserver"], [/\bSET\s+NOCOUNT\s+ON\b/iu, "sqlserver"],
  [/\)\s*ENGINE\s*=\s*\w+/iu, "mysql"], [/\bAUTO_INCREMENT\b/iu, "mysql"], [/\bLANGUAGE\s+'?plpgsql\b/iu, "postgres"],
  [/\bPRIMARY\s+KEY\s+AUTOINCREMENT\b/iu, "sqlite"], [/\bVARCHAR2\s*\(/iu, "oracle"]
];
const engines = new Map<string, string | undefined>();
async function engineOf(file: string): Promise<string | undefined> {
  if (!engines.has(file)) {
    let text = ""; try { text = await readSourceText(path.join(root, file)); } catch { /* unread */ }
    const found = [...new Set(MARKS.filter(([mark]) => mark.test(blank(text))).map(([, engine]) => engine))];
    engines.set(file, found.length === 1 ? found[0] : undefined);
  }
  return engines.get(file);
}

// ------------------------------------------------------------ the names joined to several scripts
const read = await readScan(new Uint8Array(fs.readFileSync(fpk)));
if (!read.ok) throw new Error(read.reason);
const last = (name: string): string => name.split(".").pop()!.replace(/^\[|\]$/gu, "").toLowerCase();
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
const result = {
  corpus: root,
  scripts: scripts.length,
  listedByAProject: 0,
  heldOnlyUnderAnSdkProject: 0,
  heldByNoProject: scripts.filter((script) => !projectsOfScript.has(script)).length,
  names: 0, candidatesBefore: 0,
  all: { names: 0, lines: 0 }, oneEngine: { names: 0, lines: 0 }, module: { names: 0, lines: 0 },
  leftForOneOfThese: { oneEngine: { names: 0, listed: 0, boundFirst: 0 }, module: { names: 0, listed: 0, boundFirst: 0 } }
};
const explicit = new Set<string>();
for (const project of projectFiles) {
  const text = fs.readFileSync(path.join(root, project), "utf8");
  for (const script of holds.get(project) ?? []) if (text.toLowerCase().includes(script.split("/").pop()!.toLowerCase())) explicit.add(script);
}
result.listedByAProject = scripts.filter((script) => explicit.has(script)).length;
result.heldOnlyUnderAnSdkProject = scripts.filter((script) => projectsOfScript.has(script) && !explicit.has(script)).length;
const joined = { all: new Map<string, string[]>(), oneEngine: new Map<string, string[]>(), module: new Map<string, string[]>() };
// The trial's reading: the solution module's shareSolution (projects by folder, solutions by their lists), every creator
// known to be written for one engine, by its marks or as SQL Server's when a .sqlproj holds it.
const solutionsRead = await solutionIndex(root, new Set(all));
const sqlprojHeld = new Set([...projectsOfScript].filter(([, projects]) => projects.some((project) => /\.sqlproj$/iu.test(project))).map(([script]) => script));
const lines: string[] = [];
for (const [key, group] of groups) {
  if (group.targets.size < 2) continue;
  result.names += 1; result.candidatesBefore += group.targets.size;
  const visible = visibleProjects(group.caller);
  const seen = [...group.targets].filter((target) => (projectsOfScript.get(target) ?? []).some((project) => visible.has(project))).sort();
  const known = new Set((await Promise.all(seen.map(engineOf))).filter((engine) => engine !== undefined));
  const oneEngine = known.size <= 1 ? seen : [];
  if (seen.length > 0) { result.all.names += 1; result.all.lines += seen.length; joined.all.set(key, seen); }
  if (oneEngine.length > 0) { result.oneEngine.names += 1; result.oneEngine.lines += oneEngine.length; joined.oneEngine.set(key, oneEngine); }
  const shared = [...group.targets].filter((target) => solutionsRead.shareSolution(group.caller, target)).sort();
  const moduleEngines = new Set(await Promise.all(shared.map(async (target) => (sqlprojHeld.has(target) ? ((await engineOf(target)) ?? "sqlserver") : await engineOf(target)))));
  if (shared.length > 0 && moduleEngines.size === 1 && !moduleEngines.has(undefined)) { result.module.names += 1; result.module.lines += shared.length; joined.module.set(key, shared); }
  // What is left for "one of these" under each reading, and the list it would show with the bound applied first.
  if (oneEngine.length === 0) { result.leftForOneOfThese.oneEngine.names += 1; result.leftForOneOfThese.oneEngine.listed += group.targets.size; result.leftForOneOfThese.oneEngine.boundFirst += seen.length; }
  if (!joined.module.has(key)) { result.leftForOneOfThese.module.names += 1; result.leftForOneOfThese.module.listed += group.targets.size; result.leftForOneOfThese.module.boundFirst += shared.length; }
  lines.push(`${key}\n    module: ${joined.module.get(key)?.join(", ") ?? "none"}\n    sees: ${seen.join(", ") || "none"}${known.size > 1 ? "  (engines differ)" : ""}\n    of: ${[...group.targets].sort().join(", ")}`);
}
console.log(JSON.stringify(result, null, 1));
const oraclePath = arg("oracle");
if (oraclePath) {
  type Place = { id: string; file: string; truth: { kind: string; procedure: string | null; definedAt: Array<{ file: string }> } };
  const oracle: { sample: Place[] } = JSON.parse(fs.readFileSync(oraclePath, "utf8"));
  for (const rule of ["all", "oneEngine", "module"] as const) {
    let back = 0; let outside = 0; let missing = 0; const ids: string[] = [];
    for (const place of oracle.sample) {
      if (place.truth.kind !== "call" || !place.truth.procedure || place.truth.definedAt.length < 2) continue;
      const chosen = joined[rule].get(`${place.file} :: ${last(place.truth.procedure)}`);
      if (!chosen) { missing += 1; continue; }
      const definers = new Set(place.truth.definedAt.map((definition) => definition.file));
      if (chosen.every((file) => definers.has(file))) { back += 1; ids.push(place.id); } else outside += 1;
    }
    console.log(`${rule}: oracle places of several creators joined ${back}, joined to a file the oracle does not name ${outside}, not joined ${missing}; ${ids.join(" ")}`);
  }
}
if (rest.includes("--list")) for (const line of lines.sort()) console.log(line);
