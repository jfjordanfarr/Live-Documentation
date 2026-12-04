/**
 * What the scan's text says of the database a SQL script runs on, for a name several scripts create (`sqlCreators`
 * in `openings.ts`): the SQL Server database project (`.sqlproj`, read as text) that lists it. Read once per run.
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
import { withoutXmlComments } from "./adapters/dotnetXml";
import type { WorkspaceFileIndex } from "./adapters/index";
import type { SqlScriptBounds } from "./openings";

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

/**
 * The workspace paths a script runs with SQLCMD's `:r path` (`:r .\Data.Roles.sql`, `:r "..\Seed Data\Users.sql"`), each
 * read relative to the script's own folder, as SQL Server's database projects resolve it; a path a variable builds
 * (`$(Folder)`) is none.
 */
export function sqlcmdIncludes(script: string, text: string): string[] {
  const folder = script.includes("/") ? script.slice(0, script.lastIndexOf("/") + 1) : "";
  const runs: string[] = [];
  // A `:r` inside a block comment runs nothing: the comment is blanked first, nested as T-SQL nests it, lines kept.
  for (const match of withoutBlockComments(text).matchAll(/^[ \t]*:r[ \t]+(?:"([^"\r\n]+)"|(\S+))[ \t]*$/gimu)) {
    const written = match[1] ?? match[2];
    if (written.includes("$(")) continue;
    const resolved = joined(folder, written);
    if (!resolved.startsWith("../")) runs.push(resolved);
  }
  return runs;
}

/** A script's text with its block comments, nested as T-SQL nests them, made spaces, its line breaks kept. */
function withoutBlockComments(text: string): string {
  let depth = 0;
  let out = "";
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === "/" && text[index + 1] === "*") { depth += 1; out += "  "; index += 1; continue; }
    if (depth > 0 && text[index] === "*" && text[index + 1] === "/") { depth -= 1; out += "  "; index += 1; continue; }
    out += depth > 0 && text[index] !== "\n" && text[index] !== "\r" ? " " : text[index];
  }
  return out;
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
