/**
 * What the scan's text says of the database a SQL script runs on, for a name several scripts create (`sqlCreators`
 * in `openings.ts`): the SQL Server database project (`.sqlproj`, read as text) that lists it. Read once per run. The
 * readers outside SQL take the same projects, with the scan's solutions, for a procedure several scripts create that
 * their code runs (`sqlCallerPlace`, `soleCreator` in `openings.ts`).
 *
 * A database project lists its scripts as SQL Server's tools build them: an SDK-style project (`Microsoft.Build.Sql`)
 * every `.sql` file under its folder but those its `<Build Remove>` and `<None Include>` take out, with its
 * `<Build Include>` items put back; an older project its `<Build Include>` items; either its `<PreDeploy>` and
 * `<PostDeploy>` scripts, which run on the same database. A script two projects list is each one's.
 *
 * @module
 */
import path from "../tooling/enginePath";
import { readSourceText, throwIfMachineFailure } from "../tooling/sourceText";
import { solutionIndex } from "./adapters/dotnetSolutions";
import { withoutXmlComments } from "./adapters/dotnetXml";
import type { WorkspaceFileIndex } from "./adapters/index";
import { sqlTokens, type SqlCallerPlace, type SqlScriptBounds } from "./openings";

const runs = new WeakMap<WorkspaceFileIndex, Promise<SqlScriptBounds>>();

/** The database projects of the run's workspace and the scripts each lists; a run with no file index lists none. */
export function sqlScriptBounds(workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined): Promise<SqlScriptBounds> {
  if (!fileIndex) return Promise.resolve({ projectsOf: () => [] });
  let pending = runs.get(fileIndex);
  if (!pending) {
    pending = readProjects(workspaceRoot, fileIndex);
    runs.set(fileIndex, pending);
  }
  return pending;
}

/**
 * Where a file of a reader outside SQL stands, for a name several scripts create (`soleCreator` in `openings.ts`): the
 * scan's database projects and its solutions, each read once per run. Undefined without a file index.
 */
export async function sqlCallerPlace(workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined, file: string): Promise<SqlCallerPlace | undefined> {
  if (!fileIndex) return undefined;
  const [bounds, solutions] = await Promise.all([sqlScriptBounds(workspaceRoot, fileIndex), solutionIndex(workspaceRoot, fileIndex)]);
  return { file, bounds, shareSolution: (left, right) => solutions.shareSolution(left, right), projectOf: (path) => solutions.projectOf(path) };
}

async function readProjects(workspaceRoot: string, fileIndex: WorkspaceFileIndex): Promise<SqlScriptBounds> {
  const all = Array.from(fileIndex);
  const scripts = all.filter((file) => /\.sql$/iu.test(file));
  const projects = new Map<string, string[]>();
  for (const project of all.filter((file) => /\.sqlproj$/iu.test(file)).sort()) {
    let text: string;
    try {
      text = withoutXmlComments(await readSourceText(path.join(workspaceRoot, project), fileIndex));
    } catch (error) {
      // A failure of the machine's is thrown on; a project file that cannot be read for a cause of its own lists nothing.
      throwIfMachineFailure(error);
      continue;
    }
    for (const script of projectScripts(project, text, scripts)) projects.set(script, [...(projects.get(script) ?? []), project]);
  }
  // A script another runs with SQLCMD's `:r path` runs on the database the running script does, so it is its projects'
  // too, however deep the `:r` chain: BugNET's seed scripts, run from its post-deployment script.
  const lower = new Map(scripts.map((script) => [script.toLowerCase(), script]));
  const pending = [...projects.keys()];
  while (pending.length > 0) {
    const running = pending.pop()!;
    let text: string;
    try {
      text = await readSourceText(path.join(workspaceRoot, running), fileIndex);
    } catch (error) {
      throwIfMachineFailure(error);
      continue;
    }
    for (const run of sqlcmdIncludes(running, text)) {
      const script = lower.get(run.toLowerCase());
      if (script === undefined) continue;
      const before = projects.get(script) ?? [];
      const after = [...new Set([...before, ...(projects.get(running) ?? [])])];
      if (after.length === before.length) continue;
      projects.set(script, after);
      pending.push(script);
    }
  }
  return { projectsOf: (file) => projects.get(file) ?? [] };
}

/** A line of SQLCMD's `:r path`, the path in double quotes or bare. */
const SQLCMD_INCLUDE = /^[ \t]*:r[ \t]+(?:"([^"\r\n]+)"|(\S+))[ \t]*$/iu;

/**
 * The workspace paths a script runs with SQLCMD's `:r path` (`:r .\Data.Roles.sql`, `:r "..\Seed Data\Users.sql"`), each
 * read relative to the script's own folder, as SQL Server's database projects resolve it; a path a variable builds
 * (`$(Folder)`) or one written from a drive's or the disk's root is none.
 */
export function sqlcmdIncludes(script: string, text: string): string[] {
  const folder = script.includes("/") ? script.slice(0, script.lastIndexOf("/") + 1) : "";
  // A `:r` line counts only where the SQL reader's own tokens find it begun, first on its line: not inside a comment,
  // a string or a quoted name, however a `/*`, `'` or `[` before it opened that. Each such line is read with its path
  // set aside, so that an apostrophe in a path opens no string over what follows.
  const lines = text.split(/\r\n|\n|\r/u);
  const written = new Map<number, string>();
  const masked = lines.map((line, index) => {
    const match = SQLCMD_INCLUDE.exec(line);
    if (!match) return line;
    written.set(index + 1, match[1] ?? match[2]);
    return ":r";
  });
  if (written.size === 0) return [];
  const tokens = sqlTokens(masked.join("\n"));
  const runs: string[] = [];
  tokens.forEach((token, position) => {
    const after = tokens[position + 1];
    if (token.kind !== "symbol" || token.value !== ":" || !written.has(token.line)) return;
    if (position > 0 && tokens[position - 1].end >= token.line) return;
    if (after?.kind !== "word" || after.value.toLowerCase() !== "r" || after.line !== token.line) return;
    const path = written.get(token.line)!;
    if (path.includes("$(") || /^(?:[\\/]|[A-Za-z]:)/u.test(path)) return;
    const resolved = joined(folder, path);
    if (!resolved.startsWith("../")) runs.push(resolved);
  });
  return runs;
}

/**
 * The scripts of `scripts` a database project at `project`, of the given text, lists: an item's path is the project's
 * folder and the item joined, so that an item linked from outside the folder (`..\Shared\Orders.sql`) is found; an
 * attribute is read in double quotes or single, as MSBuild reads both.
 */
export function projectScripts(project: string, text: string, scripts: readonly string[]): Set<string> {
  const folder = project.includes("/") ? project.slice(0, project.lastIndexOf("/") + 1) : "";
  const items = (element: string, attribute: string): string[] =>
    [...text.matchAll(new RegExp(`<${element}\\s[^>]*?\\b${attribute}\\s*=\\s*(?:"([^"]+)"|'([^']+)')`, "giu"))].flatMap((match) => (match[1] ?? match[2]).split(";")).map((item) => item.trim()).filter(Boolean);
  const matching = (globs: string[]): string[] => scripts.filter((script) => globs.some((glob) => globPattern(joined(folder, glob)).test(script)));
  const sdk = /Microsoft\.Build\.Sql/iu.test(text);
  const included = new Set(sdk
    ? scripts.filter((script) => script.toLowerCase().startsWith(folder.toLowerCase()) && !/^(?:bin|obj)\//iu.test(script.slice(folder.length)))
    : matching(items("Build", "Include")));
  for (const removed of matching([...items("Build", "Remove"), ...(sdk ? items("None", "Include") : [])])) included.delete(removed);
  for (const added of matching([...(sdk ? items("Build", "Include") : []), ...items("PreDeploy", "Include"), ...items("PostDeploy", "Include")])) included.add(added);
  return included;
}

/** A project's folder and an item's path or glob joined, `\` read as `/`, each `..` taking a folder off and each `.` none. */
function joined(folder: string, item: string): string {
  const parts: string[] = [];
  for (const part of `${folder}${item.replace(/\\/gu, "/")}`.split("/")) {
    if (part === "..") {
      // Above the workspace's root: a path outside the scan, which no script's path matches.
      if (parts.length === 0) return "../";
      parts.pop();
    } else if (part !== "." && part !== "") parts.push(part);
  }
  return parts.join("/");
}

/** An MSBuild item's path or glob, joined to its project's folder, as a pattern over a workspace path: `**` any folders, `*` and `?` within one, case aside, as on Windows. */
function globPattern(glob: string): RegExp {
  const pieces = glob.replace(/\\/gu, "/").replace(/^\.\//u, "").match(/\*\*\/|\*\*|\*|\?|[^*?]+/gu) ?? [];
  const source = pieces.map((piece) => piece === "**/" ? "(?:.*/)?" : piece === "**" ? ".*" : piece === "*" ? "[^/]*" : piece === "?" ? "[^/]" : piece.replace(/[.+^${}()|[\]\\]/gu, "\\$&")).join("");
  return new RegExp(`^${source}$`, "iu");
}
