/**
 * What the scan's text says of the database a SQL script runs on, for a name several scripts create (`sqlCreators`
 * in `openings.ts`): the SQL Server database project (`.sqlproj`, read as text) that lists it. Read once per run.
 *
 * A database project lists its scripts as SQL Server's tools build them: an SDK-style project (`Microsoft.Build.Sql`)
 * every `.sql` file under its folder but those its `<Build Remove>` and `<None Include>` take out, with its
 * `<Build Include>` items put back; an older project its `<Build Include>` items; either its `<PreDeploy>` and
 * `<PostDeploy>` scripts, which run on the same database. A script two projects list is taken as the first's, by path.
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
  if (!fileIndex) return Promise.resolve({ projectOf: () => undefined });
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
  const projects = new Map<string, string>();
  for (const project of all.filter((file) => /\.sqlproj$/iu.test(file)).sort()) {
    let text: string;
    try {
      text = withoutXmlComments(await readSourceText(path.join(workspaceRoot, project), fileIndex));
    } catch (error) {
      // A failure of the machine's is thrown on; a project file that cannot be read for a cause of its own lists nothing.
      throwIfMachineFailure(error);
      continue;
    }
    for (const script of projectScripts(project, text, scripts)) if (!projects.has(script)) projects.set(script, project);
  }
  return { projectOf: (file) => projects.get(file) };
}

/** The scripts of `scripts` a database project at `project`, of the given text, lists. */
export function projectScripts(project: string, text: string, scripts: readonly string[]): Set<string> {
  const folder = project.includes("/") ? project.slice(0, project.lastIndexOf("/") + 1) : "";
  const under = scripts.filter((script) => script.toLowerCase().startsWith(folder.toLowerCase())).map((script) => script.slice(folder.length));
  const items = (element: string, attribute: string): string[] =>
    [...text.matchAll(new RegExp(`<${element}\\s[^>]*?\\b${attribute}\\s*=\\s*"([^"]+)"`, "giu"))].flatMap((match) => match[1].split(";")).map((item) => item.trim()).filter(Boolean);
  const matching = (globs: string[]): string[] => under.filter((script) => globs.some((glob) => globPattern(glob).test(script)));
  const sdk = /Microsoft\.Build\.Sql/iu.test(text);
  const included = new Set(sdk ? under.filter((script) => !/^(?:bin|obj)\//iu.test(script)) : matching(items("Build", "Include")));
  for (const removed of matching([...items("Build", "Remove"), ...(sdk ? items("None", "Include") : [])])) included.delete(removed);
  for (const added of matching([...(sdk ? items("Build", "Include") : []), ...items("PreDeploy", "Include"), ...items("PostDeploy", "Include")])) included.add(added);
  return new Set([...included].map((script) => folder + script));
}

/** An MSBuild item's path or glob as a pattern over a path below the project's folder: `\` or `/`, `**` any folders, `*` and `?` within one, case aside, as on Windows. */
function globPattern(glob: string): RegExp {
  const pieces = glob.replace(/\\/gu, "/").replace(/^\.\//u, "").match(/\*\*\/|\*\*|\*|\?|[^*?]+/gu) ?? [];
  const source = pieces.map((piece) => piece === "**/" ? "(?:.*/)?" : piece === "**" ? ".*" : piece === "*" ? "[^/]*" : piece === "?" ? "[^/]" : piece.replace(/[.+^${}()|[\]\\]/gu, "\\$&")).join("");
  return new RegExp(`^${source}$`, "iu");
}
