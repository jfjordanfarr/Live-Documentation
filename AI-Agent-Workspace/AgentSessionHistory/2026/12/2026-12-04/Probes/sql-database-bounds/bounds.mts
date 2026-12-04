/**
 * What in a SQL script's text bounds the database it runs on, measured: for every name a script uses that two or more
 * other scripts create (the names today's rule leaves unlinked), which of those scripts each candidate bound picks, and
 * how many file pairs each would draw back.
 *
 *   npx tsx bounds.mts <folder> [--pairs out.json]
 *
 * The candidates, each applied to the creators of a name only when the script itself creates none and two or more
 * other scripts do (an own name and a name one other script creates are as today):
 *   dialect   a script's dialect is the engine whose own marks its text holds (SQL Server's `GO` lines and bracketed
 *             two-part names, MySQL's backticks and `ENGINE=`, PostgreSQL's `$$` and `plpgsql`, SQLite's
 *             `AUTOINCREMENT` and `PRAGMA`, Oracle's `VARCHAR2` and lone `/`), and none when it holds no marks or
 *             the marks of two engines; scripts of two different dialects are never one database
 *   project   a database project (`.sqlproj`) lists its scripts: an old-style project its `<Build Include>` items, an
 *             SDK-style one (`Microsoft.Build.Sql`) every `.sql` file under its folder but its `<Build Remove>` and
 *             `<None Include>` items, and either its `<PreDeploy>` and `<PostDeploy>` scripts; a name is drawn to the
 *             one creator in the using script's own project, when exactly one is there
 *   project+  as project, and a script in no project draws a name to the one creator a project lists, when exactly
 *             one is in any project (a migration beside the database project it changes)
 *   listed    of the creators, the one script a database project lists, when exactly one is listed by any project
 *   use       a script's database is the one its first `USE` names; scripts naming two different databases are never
 *             one
 * and combinations, each filtering the creators in turn and drawing the one left, when exactly one is.
 *
 * 2026-12-04, builder sql. Run from the repository root. Prints paths, names and counts only.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = path.resolve(import.meta.dirname, "../../../../../../..");
const openings = await import(pathToFileURL(path.join(REPO, "packages/engine/src/live-docs/openings.ts")).href);
const { readSourceText } = await import(pathToFileURL(path.join(REPO, "packages/engine/src/tooling/sourceText.ts")).href);
const { registerNodeDiskFallback } = await import(pathToFileURL(path.join(REPO, "packages/engine/src/tooling/nodeHost.ts")).href);
registerNodeDiskFallback();

const [root, ...rest] = process.argv.slice(2);
const arg = (name: string): string | undefined => { const at = rest.indexOf(`--${name}`); return at === -1 ? undefined : rest[at + 1]; };

function walk(folder: string, into: string[], pattern: RegExp): string[] {
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) walk(full, into, pattern);
    else if (pattern.test(entry.name)) into.push(path.relative(root, full).split(path.sep).join("/"));
  }
  return into;
}
const files = walk(root, [], /\.sql$/iu).sort();

// ---------------------------------------------------------------- dialect
const blank = (text: string): string => text.replace(/\/\*[\s\S]*?\*\//gu, " ").replace(/--[^\r\n]*/gu, " ").replace(/'(?:[^'\\]|''|\\.)*'/gu, "''");
/** Each mark of an engine's own syntax, and the engines that accept it: a script can be for the engines every mark it holds allows. */
const MARKS: Array<[RegExp, string[]]> = [
  [/^[ \t]*GO[ \t]*;?[ \t]*$/imu, ["sqlserver"]],
  [/\bSET\s+NOCOUNT\b/iu, ["sqlserver"]],
  [/\bIDENTITY\s*\(\s*\d/iu, ["sqlserver"]],
  [/\[\w+\]\s*\.\s*\[\w+\]/u, ["sqlserver", "sqlite"]],
  [/`\w+`/u, ["mysql", "sqlite"]],
  [/\bENGINE\s*=/iu, ["mysql"]],
  [/\bAUTO_INCREMENT\b/iu, ["mysql"]],
  [/^[ \t]*DELIMITER\b/imu, ["mysql"]],
  [/\$\$/u, ["postgres"]],
  [/\bLANGUAGE\s+'?plpgsql/iu, ["postgres"]],
  [/\b(?:BIG)?SERIAL\b/iu, ["postgres"]],
  [/::(?:int|integer|text|varchar|bigint|regclass|timestamp|date|numeric|boolean)\b/iu, ["postgres"]],
  [/\bAUTOINCREMENT\b/iu, ["sqlite"]],
  [/^[ \t]*PRAGMA\b/imu, ["sqlite"]],
  [/\bWITHOUT\s+ROWID\b/iu, ["sqlite"]],
  [/\bVARCHAR2\b/iu, ["oracle"]],
  [/^[ \t]*\/[ \t]*$/mu, ["oracle"]],
  [/\bPACKAGE\s+BODY\b/iu, ["oracle"]],
  [/\bNVL\s*\(/iu, ["oracle"]]
];
const ENGINES = ["sqlserver", "mysql", "postgres", "sqlite", "oracle"];
/** The engines a script's text allows: every engine when it holds no mark, and those every mark it holds allows (none when they disagree). */
function enginesOf(text: string): string[] {
  const plain = blank(text);
  return MARKS.filter(([mark]) => mark.test(plain)).reduce((left, [, engines]) => left.filter((engine) => engines.includes(engine)), ENGINES);
}
function dialectOf(text: string): string | undefined {
  const engines = enginesOf(text);
  return engines.length === ENGINES.length || engines.length === 0 ? undefined : engines.join("|");
}

// ---------------------------------------------------------------- projects
type Project = { file: string; scripts: Set<string> };
const projects: Project[] = [];
const globToRegExp = (glob: string): RegExp => {
  const escaped = glob.replace(/\\/gu, "/").replace(/[.+^${}()|[\]]/gu, "\\$&");
  const source = escaped.replace(/\*\*\//gu, "\u0000").replace(/\*\*/gu, "\u0001").replace(/\*/gu, "[^/]*").replace(/\?/gu, "[^/]")
    .replace(/\u0000/gu, "(?:.*/)?").replace(/\u0001/gu, ".*");
  return new RegExp(`^${source}$`, "iu");
};
for (const file of walk(root, [], /\.sqlproj$/iu)) {
  const text = fs.readFileSync(path.join(root, file), "utf8");
  const folder = file.includes("/") ? file.slice(0, file.lastIndexOf("/") + 1) : "";
  const items = (element: string, attribute: string): string[] => [...text.matchAll(new RegExp(`<${element}\\s+${attribute}="([^"]+)"`, "giu"))].flatMap((match) => match[1].split(";")).map((item) => item.trim()).filter(Boolean);
  const under = files.filter((script) => script.toLowerCase().startsWith(folder.toLowerCase())).map((script) => script.slice(folder.length));
  const matching = (globs: string[]): Set<string> => new Set(under.filter((script) => globs.some((glob) => globToRegExp(glob).test(script))));
  const sdk = /Microsoft\.Build\.Sql/iu.test(text);
  const included = sdk ? new Set(under.filter((script) => !/^(?:bin|obj)\//iu.test(script))) : matching(items("Build", "Include"));
  for (const removed of matching([...items("Build", "Remove"), ...(sdk ? items("None", "Include") : [])])) included.delete(removed);
  if (sdk) for (const added of matching(items("Build", "Include"))) included.add(added);
  for (const deploy of matching([...items("PreDeploy", "Include"), ...items("PostDeploy", "Include")])) included.add(deploy);
  projects.push({ file, scripts: new Set([...included].map((script) => folder + script)) });
}
const projectOf = (file: string): Project | undefined => projects.find((project) => project.scripts.has(file));

// ---------------------------------------------------------------- USE
const useOf = (text: string): string | undefined => {
  const match = /^[ \t]*USE[ \t]+(?:\[([^\]]+)\]|"([^"]+)"|`([^`]+)`|(\w+))/imu.exec(blank(text));
  return match ? (match[1] ?? match[2] ?? match[3] ?? match[4]).toLowerCase() : undefined;
};

// ---------------------------------------------------------------- reading, as the reader binds
type Declared = { file: string; parts: string[]; inBody: boolean; type: boolean };
const declared: Declared[] = [];
const uses: Array<{ file: string; raw: string; bound: Declared[] }> = [];
const dialects = new Map<string, string | undefined>();
const databases = new Map<string, string | undefined>();
const readings = new Map<string, { references: Array<{ name: { parts: string[]; linked: boolean }; raw: string; verb: string; moduleSchema?: string }> }>();
for (const file of files) {
  const text: string = await readSourceText(path.join(root, file));
  dialects.set(file, dialectOf(text));
  databases.set(file, useOf(text));
  const read = openings.readSql(text);
  for (const declaration of read.declarations) declared.push({ file, parts: openings.sqlObjectName(declaration.name).parts, inBody: declaration.inBody, type: declaration.kind === "sql-type" });
  readings.set(file, { references: [...read.references, ...(read.types ?? [])] });
}
const byLast = new Map<string, Declared[]>();
for (const object of declared) byLast.set(object.parts.at(-1)!, [...(byLast.get(object.parts.at(-1)!) ?? []), object]);
for (const file of files) {
  for (const reference of readings.get(file)!.references) {
    const type = reference.verb === "TYPE";
    const candidates = (byLast.get(reference.name.parts.at(-1)!) ?? []).filter((object) => object.type === type && (object.file === file || !object.inBody) && openings.sqlNameMatches(reference.name, { parts: object.parts, linked: false }));
    const bound: Declared[] = openings.bindSqlName(reference, candidates);
    if (bound.length > 0) uses.push({ file, raw: reference.raw, bound });
  }
}

// ---------------------------------------------------------------- the candidates
type Filter = (user: string, creators: string[]) => string[];
const compatible = (left: string | undefined, right: string | undefined): boolean => left === undefined || right === undefined || left.split("|").some((engine) => right.split("|").includes(engine));
const FILTERS: Record<string, Filter> = {
  dialect: (user, creators) => creators.filter((creator) => compatible(dialects.get(user), dialects.get(creator))),
  use:     (user, creators) => creators.filter((creator) => compatible(databases.get(user), databases.get(creator))),
  project: (user, creators) => { const own = projectOf(user); return own ? creators.filter((creator) => projectOf(creator) === own) : creators; },
  "project+": (user, creators) => {
    const own = projectOf(user);
    if (own) return creators.filter((creator) => projectOf(creator) === own);
    const listed = creators.filter((creator) => projectOf(creator) !== undefined);
    return listed.length > 0 ? listed : creators;
  },
  listed: (_user, creators) => { const listed = creators.filter((creator) => projectOf(creator) !== undefined); return listed.length > 0 ? listed : creators; },
  // As `listed`, but a script no project lists is drawn to a project's script only when its own text marks it as
  // SQL Server's, the one engine a `.sqlproj` builds for.
  "listed, marked": (user, creators) => {
    const listed = creators.filter((creator) => projectOf(creator) !== undefined);
    if (listed.length === 0) return creators;
    return projectOf(user) !== undefined || dialects.get(user) === "sqlserver" ? listed : creators;
  }
};
const RULES: Record<string, string[]> = {
  "today (own+unique)": [],
  dialect: ["dialect"], use: ["use"], project: ["project"], "project+": ["project+"], listed: ["listed"],
  "dialect+use": ["dialect", "use"], "dialect+project+": ["dialect", "project+"], "dialect+listed": ["dialect", "listed"],
  "dialect+listed, marked": ["dialect", "listed, marked"]
};
const pairs = new Map<string, Set<string>>([...Object.keys(RULES), "built"].map((rule) => [rule, new Set<string>()]));
const why = new Map<string, string>();
// "built": the reader's own rule, `sqlCreators` with the bounds `sqlDatabases.ts` reads, given the same texts.
const { projectScripts } = await import(pathToFileURL(path.join(REPO, "packages/engine/src/live-docs/sqlDatabases.ts")).href);
const listedByProducts = new Map<string, string>();
for (const project of walk(root, [], /\.sqlproj$/iu).sort()) for (const script of projectScripts(project, fs.readFileSync(path.join(root, project), "utf8"), files)) if (!listedByProducts.has(script)) listedByProducts.set(script, project);
const builtBounds = { projectsOf: (file: string) => { const project = listedByProducts.get(file); return project === undefined ? [] : [project]; } };
for (const use of uses) {
  const built = openings.sqlCreators(use.bound.map((object) => ({ sourcePath: object.file })), use.file, builtBounds);
  for (const object of built.linked) { const pair = `${use.file} > ${object.sourcePath}`; pairs.get("built")!.add(pair); if (!why.has(pair)) why.set(pair, use.raw); }
  const creators = [...new Set(use.bound.map((object) => object.file))];
  if (creators.includes(use.file)) continue;
  for (const [rule, filters] of Object.entries(RULES)) {
    let left = creators;
    if (creators.length > 1) for (const filter of filters) left = FILTERS[filter](use.file, left);
    if (left.length === 1) {
      const pair = `${use.file} > ${left[0]}`;
      pairs.get(rule)!.add(pair);
      if (!why.has(pair)) why.set(pair, use.raw);
    }
  }
}

const count = (values: Iterable<string | undefined>): Record<string, number> => {
  const counts: Record<string, number> = {};
  for (const value of values) counts[value ?? "(none)"] = (counts[value ?? "(none)"] ?? 0) + 1;
  return counts;
};
const report = {
  folder: root,
  scripts: files.length,
  dialects: count(dialects.values()),
  databasesNamedByUse: count(databases.values()),
  projects: projects.map((project) => ({ file: project.file, scripts: project.scripts.size })),
  scriptsInAProject: files.filter((file) => projectOf(file)).length,
  pairs: Object.fromEntries([...pairs].map(([rule, set]) => [rule, set.size]))
};
console.log(JSON.stringify(report, null, 1));
const out = arg("pairs");
if (out) {
  const base = pairs.get("today (own+unique)")!;
  fs.writeFileSync(out, JSON.stringify({
    ...report,
    dialectOf: Object.fromEntries(dialects),
    added: Object.fromEntries([...pairs].map(([rule, set]) => [rule, [...set].filter((pair) => !base.has(pair)).sort().map((pair) => ({ pair, name: why.get(pair) }))]))
  }, null, 1) + "\n");
}
