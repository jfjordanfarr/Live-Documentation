/**
 * What a C# file's project lets it see: the projects whose types the compiler
 * binds its names against.
 *
 * A file belongs to the project in the nearest folder above it that holds a
 * project file (a system is a folder). Its project sees its own files and the
 * output of the projects it references with `ProjectReference`, except a
 * reference marked `ReferenceOutputAssembly="false"`, which orders the build
 * and gives the compiler nothing. What else it sees depends on the project's
 * form, as MSBuild has it:
 *
 * - an SDK-style project (`<Project Sdk="…">`) also sees what its references
 *   reference, transitively, unless it sets `DisableTransitiveProjectReferences`;
 * - a classic project gives the compiler only its direct references: the
 *   references of a reference are copied to the output folder but not passed
 *   to the compiler, so a name declared there does not bind.
 *
 * A project also sees a project of the scan that it references as a built
 * file: a `<Reference>` whose `<HintPath>` names the very file that project
 * builds, its `OutputPath` (or `OutDir`) joined with its assembly's file name.
 * Solutions of the 2005 to 2012 era joined their tiers so: every project
 * builds into one shared `Bin` folder and the next tier references the DLL
 * there (WebsitePanel's portal, `..\..\Bin\WebsitePanel.EnterpriseServer.Client.dll`).
 * The path, not the name, says which project: a checkout that keeps a trunk
 * beside its releases has eleven projects of that assembly name, and each
 * copy's path names its own copy's `Bin`. A path that names no one project's
 * build (a vendor's DLL, a checked-in copy, a copy another build left in its
 * own `bin`) joins nothing; where a project of the scan does build an assembly
 * of that name, the reference is said as left unlinked, never guessed by name
 * or nearness. Such a reference is a direct one: the compiler is given that
 * one assembly, so what the built project references is not passed on, as it
 * is not for a classic project's references
 * (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/shared-bin/README.md).
 *
 * The reach is given in tiers, nearest first: the own project, the projects it
 * references directly, then those reached further. A project reference is
 * looked up in the workspace's files as Windows reads it (see `dotnetPaths`); a
 * `HintPath` and an output folder are compared as Windows reads them, without
 * regard to case, and above the scanned folder too, where a shared `Bin` often
 * lies. A project whose output folder the text does not place (a property, a
 * default it does not write, an absolute path) still builds a file of its name:
 * a reference to that name is said, not taken for a vendor's.
 *
 * @module dotnetProjects
 */
import path from "../../tooling/enginePath";
import { readSourceText, throwIfMachineFailure } from "../../tooling/sourceText";
import { folderOf, isProjectFile, joinWorkspacePath, nearestProjectFolder, workspaceFile } from "./dotnetPaths";
import { withoutXmlComments, xmlElements, xmlText, type XmlElement } from "./dotnetXml";
import type { WorkspaceFileIndex } from "./index";

const PROJECT_REFERENCE   = /<ProjectReference\b([^>]*?)(?:\/>|>([\s\S]*?)<\/ProjectReference>)/giu;
const SDK_ATTRIBUTE       = /<Project\b[^>]*?\bSdk\s*=\s*"[^"]+"/iu;
const SDK_ELEMENT         = /<Sdk\b[^>]*?\bName\s*=\s*"[^"]+"/iu;
const NO_TRANSITIVE       = /<DisableTransitiveProjectReferences>\s*true\s*<\/DisableTransitiveProjectReferences>/iu;
const NO_OUTPUT_REFERENCE = /\bReferenceOutputAssembly\s*(?:=\s*"\s*false\s*"|>\s*false\s*<)/iu;

/** Why a project's reference to a built file draws no line though a project of the scan builds an assembly of its name. */
export const ASSEMBLY_REFERENCE_REASON = "assembly references whose HintPath names no one project's build, of an assembly a project of the scan builds, left unlinked";

/** A file a project references by a `<Reference>` with a `<HintPath>`, and what of the scan builds it. */
export interface AssemblyReference {
  /** The reference's `Include` as written, its assembly's name before any comma. */
  name: string;
  /** The `HintPath` as written. */
  hint: string;
  /** The project file that builds the file the path names, when exactly one project of the scan does. */
  project?: string;
  /**
   * When no one project builds the file the path names: the project files of the scan that build an assembly of the
   * file's name (or the several that build that very file). Absent for a file nothing of the scan builds, a vendor's.
   */
  namesakes?: string[];
}

/** One project, by its folder: what it references and whether references flow through it. */
interface ProjectNode {
  references: Set<string>;
  /** The project folders it references as built files, by a `HintPath`: seen by its compiler, passed on to nobody's. */
  assemblies: Set<string>;
  transitive: boolean;
}

/** The projects of a workspace, and what a file's project lets it see. */
export interface ProjectReach {
  /** The folder of the project a file belongs to, or undefined for a file no project holds. */
  projectOf(file: string): string | undefined;
  /** The project folders a file's project sees, nearest first: its own, its direct references, then further ones; undefined for a file no project holds. */
  tiersOf(file: string): string[][] | undefined;
  /**
   * The project folders whose assemblies stand in a file's project's output folder when it runs: its own and every
   * project it references, transitively, whatever its form, since MSBuild copies a reference's references to the
   * output though a classic project's compiler does not see them. What Entity Framework's `res://*` searches (the
   * configuration reader); undefined for a file no project holds.
   */
  outputOf(file: string): string[] | undefined;
  /** What a project file references by a `HintPath`, each joined to the one project that builds it or not; empty for a file that is no project. */
  assemblyReferencesOf(projectFile: string): AssemblyReference[];
}

const reachCache = new WeakMap<WorkspaceFileIndex, Promise<ProjectReach>>();

/** The workspace's project graph, read once per file index. */
export function projectReach(workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined): Promise<ProjectReach> {
  if (!fileIndex) return Promise.resolve({ projectOf: () => undefined, tiersOf: () => undefined, outputOf: () => undefined, assemblyReferencesOf: () => [] });
  let pending = reachCache.get(fileIndex);
  if (!pending) {
    pending = buildReach(workspaceRoot, fileIndex);
    reachCache.set(fileIndex, pending);
  }
  return pending;
}

/** The project folders a project file references for its compiler, and whether it passes on its references' references. */
export function readProjectReferences(projectFile: string, text: string, fileIndex: WorkspaceFileIndex): { references: string[]; transitive: boolean } {
  // An XML comment is no element (`dotnetXml.ts`): a reference it holds gives the compiler nothing.
  const content = withoutXmlComments(text);
  const references: string[] = [];
  for (const match of content.matchAll(PROJECT_REFERENCE)) {
    const include = /\bInclude\s*=\s*"([^"]+)"/iu.exec(match[1])?.[1];
    if (!include || NO_OUTPUT_REFERENCE.test(match[1]) || NO_OUTPUT_REFERENCE.test(match[2] ?? "")) continue;
    const target = workspaceFile(joinWorkspacePath(folderOf(projectFile), include), fileIndex);
    if (target) references.push(folderOf(target));
  }
  const sdk = SDK_ATTRIBUTE.test(content) || SDK_ELEMENT.test(content);
  return { references, transitive: sdk && !NO_TRANSITIVE.test(content) };
}

/**
 * A property a project file sets, as MSBuild reads it: the last element of that name, its text trimmed; undefined when
 * it sets none. The project reader's name and kind of a project and the reading of what it builds ask this one question.
 */
export function projectProperty(text: string, name: string): string | undefined {
  const { elements, text: content } = xmlElements(text);
  return lastProperty(elements, content, name);
}

function lastProperty(elements: XmlElement[], content: string, name: string): string | undefined {
  const lower = name.toLowerCase();
  for (let index = elements.length - 1; index >= 0; index -= 1) {
    if (elements[index].name.toLowerCase() === lower) return xmlText(content, elements[index]).trim();
  }
  return undefined;
}

/**
 * A path written in a project file, from a folder of the workspace, as text: backslashes read as separators, MSBuild's
 * `%XX` escapes decoded, `.` and `..` applied, and a path that climbs above the scanned folder kept as `../…`, since
 * a shared `Bin` folder often lies above the folder of solutions a person scans and is compared, never looked up.
 * Undefined for an absolute path or one that uses a property, which is not followed.
 */
function builtPath(folder: string, written: string): string | undefined {
  const slashed = written.replace(/%([0-9a-f]{2})/giu, (_, hex: string) => String.fromCharCode(Number.parseInt(hex, 16))).trim().replace(/\\/gu, "/");
  if (slashed === "" || slashed.includes("$(") || slashed.startsWith("/") || /^[A-Za-z]:/u.test(slashed)) return undefined;
  const joined = path.posix.normalize(path.posix.join(folder || ".", slashed)).replace(/\/$/u, "");
  return joined === "." ? "" : joined;
}

/**
 * What a project file builds and which files it references by a `HintPath`, each a path as {@link builtPath} reads it:
 *
 * - the file it builds is its `AssemblyName` (else the project file's name) with `.exe` for an `Exe` or `WinExe`
 *   output type and `.dll` otherwise, each the last the file writes, as MSBuild takes it; it builds that file into
 *   each folder an `OutDir` of any of its configurations names, else each its `OutputPath`s name, as MSBuild's
 *   `OutDir` defaults to the `OutputPath`; an SDK-style project builds each target framework into a folder of that
 *   name under its `OutputPath`, unless it sets `AppendTargetFrameworkToOutputPath` false, and under that a folder of
 *   its `RuntimeIdentifier`, unless it sets `AppendRuntimeIdentifierToOutputPath` false. A default the file does not
 *   write (an SDK-style project's `bin\Debug\net48\`) is not read: no project of the standing run's corpora is
 *   referenced there. Where it is the folder that is not read, the file's name still is (`file`).
 * - a reference is a `<Reference>` with a `<HintPath>` child.
 */
export function readProjectBuild(projectFile: string, text: string): { file: string | undefined; builds: string[]; hinted: Array<{ name: string; hint: string; target: string | undefined }> } {
  const { elements, text: content } = xmlElements(text);
  const valueOf  = (name: string): string | undefined => lastProperty(elements, content, name);
  const folder   = folderOf(projectFile);
  const assembly = valueOf("AssemblyName") ?? path.basename(projectFile).replace(/\.[^.]+$/u, "");
  const output   = (valueOf("OutputType") ?? "").toLowerCase();
  const file     = assembly.includes("$(") ? undefined : `${assembly}${output === "exe" || output === "winexe" ? ".exe" : ".dll"}`;

  const sdk        = SDK_ATTRIBUTE.test(content) || SDK_ELEMENT.test(content);
  const frameworks = sdk && (valueOf("AppendTargetFrameworkToOutputPath") ?? "").toLowerCase() !== "false"
    ? (valueOf("TargetFrameworks") ?? valueOf("TargetFramework") ?? "").split(";").map((framework) => framework.trim()).filter(Boolean)
    : undefined;
  const runtime    = sdk && (valueOf("AppendRuntimeIdentifierToOutputPath") ?? "").toLowerCase() !== "false" ? valueOf("RuntimeIdentifier") : undefined;
  const written    = (name: string): string[] => elements.filter((element) => element.name.toLowerCase() === name).map((element) => xmlText(content, element).trim());
  const outDirs    = written("outdir");
  const folders    = outDirs.length > 0 ? outDirs : written("outputpath").flatMap((outputPath) => {
    const under = frameworks === undefined ? [outputPath] : frameworks.map((framework) => `${outputPath}/${framework}`);
    return runtime ? under.map((at) => `${at}/${runtime}`) : under;
  });
  const builds = new Set<string>();
  if (file !== undefined) {
    for (const at of folders.map((written) => builtPath(folder, written))) {
      if (at !== undefined) builds.add(at === "" ? file : `${at}/${file}`);
    }
  }

  const hinted: Array<{ name: string; hint: string; target: string | undefined }> = [];
  for (const element of elements) {
    if (element.name.toLowerCase() !== "reference") continue;
    const hintElement = element.children.find((child) => child.name.toLowerCase() === "hintpath");
    if (!hintElement) continue;
    const hint = xmlText(content, hintElement).trim();
    hinted.push({ name: (element.attributes.get("Include") ?? "").split(",")[0].trim(), hint, target: builtPath(folder, hint) });
  }
  return { file, builds: [...builds], hinted };
}

async function buildReach(workspaceRoot: string, fileIndex: WorkspaceFileIndex): Promise<ProjectReach> {
  const nodes = new Map<string, ProjectNode>();
  const read: Array<{ projectFile: string; hinted: ReturnType<typeof readProjectBuild>["hinted"] }> = [];
  // Who builds what, without regard to case, as Windows finds a file: by the built file's whole path, and by its name.
  const buildersOf  = new Map<string, Set<string>>();
  const namesakesOf = new Map<string, Set<string>>();
  const add = (map: Map<string, Set<string>>, key: string, projectFile: string): void => {
    map.set(key, (map.get(key) ?? new Set<string>()).add(projectFile));
  };
  for (const projectFile of Array.from(fileIndex).filter(isProjectFile).sort()) {
    let content: string;
    try {
      content = await readSourceText(path.join(workspaceRoot, projectFile), fileIndex);
    } catch (error) {
      // A failure of the machine's is thrown on, to the generator's catch, which names it; a project file that cannot
      // be read for a cause of its own references nothing here.
      throwIfMachineFailure(error);
      continue;
    }
    const { references, transitive } = readProjectReferences(projectFile, content, fileIndex);
    const folder = folderOf(projectFile);
    const node = nodes.get(folder) ?? { references: new Set<string>(), assemblies: new Set<string>(), transitive: false };
    for (const reference of references) if (reference !== folder) node.references.add(reference);
    node.transitive ||= transitive;
    nodes.set(folder, node);

    const { file, builds, hinted } = readProjectBuild(projectFile, content);
    for (const built of builds) add(buildersOf, built.toLowerCase(), projectFile);
    // A project builds a file of its name wherever its folder is, read or not: one whose output the text does not
    // place is still a namesake, so that a reference to it is said and not taken for a vendor's.
    if (file !== undefined) add(namesakesOf, file.toLowerCase(), projectFile);
    read.push({ projectFile, hinted });
  }

  const assemblyReferences = new Map<string, AssemblyReference[]>();
  for (const { projectFile, hinted } of read) {
    const node = nodes.get(folderOf(projectFile))!;
    const joined: AssemblyReference[] = [];
    for (const { name, hint, target } of hinted) {
      const others   = (projects: Set<string> | undefined): string[] => Array.from(projects ?? []).filter((other) => other !== projectFile).sort();
      const builders = target === undefined ? [] : others(buildersOf.get(target.toLowerCase()));
      if (builders.length === 1) {
        joined.push({ name, hint, project: builders[0] });
        if (folderOf(builders[0]) !== folderOf(projectFile)) node.assemblies.add(folderOf(builders[0]));
        continue;
      }
      const namesakes = builders.length > 1 ? builders : others(namesakesOf.get(path.posix.basename(target ?? hint.replace(/\\/gu, "/")).toLowerCase()));
      joined.push(namesakes.length > 0 ? { name, hint, namesakes } : { name, hint });
    }
    assemblyReferences.set(projectFile, joined);
  }

  const tiers = new Map<string, string[][]>();
  const tiersOfProject = (project: string): string[][] => {
    let cached = tiers.get(project);
    if (cached) return cached;
    const node   = nodes.get(project);
    const viaProjects = Array.from(node?.references ?? []);
    const direct = Array.from(new Set([...viaProjects, ...(node?.assemblies ?? [])])).sort();
    const seen   = new Set([project, ...direct]);
    const further: string[] = [];
    if (node?.transitive) {
      // Only project references pass their references on; a built file gives the compiler that one assembly.
      const queue = [...viaProjects];
      while (queue.length > 0) {
        for (const next of nodes.get(queue.shift()!)?.references ?? []) {
          if (seen.has(next)) continue;
          seen.add(next);
          further.push(next);
          queue.push(next);
        }
      }
    }
    cached = [[project], direct, further.sort()];
    tiers.set(project, cached);
    return cached;
  };

  const outputs = new Map<string, string[]>();
  const outputOfProject = (project: string): string[] => {
    let cached = outputs.get(project);
    if (cached) return cached;
    const seen  = new Set([project]);
    const queue = [project];
    while (queue.length > 0) {
      const node = nodes.get(queue.shift()!);
      for (const next of [...(node?.references ?? []), ...(node?.assemblies ?? [])]) {
        if (seen.has(next)) continue;
        seen.add(next);
        queue.push(next);
      }
    }
    cached = [...seen].sort();
    outputs.set(project, cached);
    return cached;
  };

  return {
    projectOf: (file) => nearestProjectFolder(file, fileIndex),
    tiersOf:   (file) => {
      const project = nearestProjectFolder(file, fileIndex);
      return project === undefined ? undefined : tiersOfProject(project);
    },
    outputOf:  (file) => {
      const project = nearestProjectFolder(file, fileIndex);
      return project === undefined ? undefined : outputOfProject(project);
    },
    assemblyReferencesOf: (projectFile) => assemblyReferences.get(projectFile) ?? []
  };
}
