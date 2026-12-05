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
 * file: a `<Reference>` of that assembly whose `<HintPath>` names a file that
 * project may build, one of the folders its file writes for its output with
 * one of the assembly names it writes (`readProjectBuild`).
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
import { folderOf, isProjectFile, joinWorkspacePath, projectFolders, workspaceFile } from "./dotnetPaths";
import { withoutXmlComments, xmlElements, xmlText, type XmlElement } from "./dotnetXml";
import type { WorkspaceFileIndex } from "./index";

const PROJECT_REFERENCE   = /<ProjectReference\b([^>]*?)(?:\/>|>([\s\S]*?)<\/ProjectReference>)/giu;
const SDK_ATTRIBUTE       = /<Project\b[^>]*?\bSdk\s*=\s*["'][^"']+["']/iu;
const SDK_ELEMENT         = /<Sdk\b[^>]*?\bName\s*=\s*["'][^"']+["']/iu;
const SDK_IMPORT          = /<Import\b[^>]*?\bSdk\s*=\s*["'][^"']+["']/iu;
const NO_TRANSITIVE       = /<DisableTransitiveProjectReferences>\s*true\s*<\/DisableTransitiveProjectReferences>/iu;
const NO_OUTPUT_REFERENCE = /\bReferenceOutputAssembly\s*(?:=\s*["']\s*false\s*["']|>\s*false\s*<)/iu;

/** Visual Studio's fixed project type GUID for a file-based ASP.NET Web Site project in a `.sln` file. */
const WEBSITE_PROJECT_GUID       = "e24c65dc-7377-472b-9aba-bc803b73c61a";
const SLN_PROJECT_BLOCK          = /^\s*Project\s*\(\s*"\{([0-9A-Fa-f-]+)\}"\s*\)\s*=\s*"([^"]*)"\s*,\s*"([^"]*)"\s*,\s*"\{([0-9A-Fa-f-]+)\}"([\s\S]*?)^\s*EndProject\b/gmu;
const WEBSITE_PROJECT_REFERENCES = /^\s*ProjectReferences\s*=\s*"([^"]*)"/imu;
const WEBSITE_PHYSICAL_PATH      = /^\s*[^=\r\n]+\.AspNetCompiler\.PhysicalPath\s*=\s*"([^"]*)"/imu;

function isSdkProject(content: string): boolean {
  return SDK_ATTRIBUTE.test(content) || SDK_ELEMENT.test(content) || SDK_IMPORT.test(content);
}

function decodeMsBuildEscapes(written: string): string {
  return written.replace(/%([0-9a-f]{2})/giu, (_, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)));
}

function xmlAttribute(element: XmlElement, name: string): string | undefined {
  const lower = name.toLowerCase();
  for (const [key, value] of element.attributes) if (key.toLowerCase() === lower) return value;
  return undefined;
}

/** A metadata value on an MSBuild item element: child element (last wins), falling back to an MSBuild 15+ attribute. */
function itemMetadata(element: XmlElement, content: string, name: string): string | undefined {
  const lower = name.toLowerCase();
  const children = element.children.filter((child) => child.name.toLowerCase() === lower);
  if (children.length > 0) return xmlText(content, children[children.length - 1]).trim();
  const attr = xmlAttribute(element, lower);
  return attr === undefined ? undefined : attr.trim();
}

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
  /** The folders of the projects that may build an assembly of that name (`readProjectBuild`'s names), without regard to case. */
  projectsBuilding(assembly: string): string[];
}

const reachCache = new WeakMap<WorkspaceFileIndex, Promise<ProjectReach>>();

/** The workspace's project graph, read once per file index. */
export function projectReach(workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined): Promise<ProjectReach> {
  if (!fileIndex) return Promise.resolve({ projectOf: () => undefined, tiersOf: () => undefined, outputOf: () => undefined, assemblyReferencesOf: () => [], projectsBuilding: () => [] });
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
    const rawInclude = /\bInclude\s*=\s*(?:"([^"]+)"|'([^']+)')/iu.exec(match[1]);
    const include = rawInclude?.[1] ?? rawInclude?.[2];
    if (!include || NO_OUTPUT_REFERENCE.test(match[1]) || NO_OUTPUT_REFERENCE.test(match[2] ?? "")) continue;
    const target = workspaceFile(joinWorkspacePath(folderOf(projectFile), decodeMsBuildEscapes(include)), fileIndex);
    if (target) references.push(folderOf(target));
  }
  const sdk = isSdkProject(content);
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
  const slashed = decodeMsBuildEscapes(written).trim().replace(/\\/gu, "/");
  if (slashed === "" || slashed.includes("$(") || slashed.startsWith("/") || /^[A-Za-z]:/u.test(slashed)) return undefined;
  const joined = path.posix.normalize(path.posix.join(folder || ".", slashed)).replace(/\/$/u, "");
  return joined === "." ? "" : joined;
}

/** A built file's path with its extension taken off, when it is an assembly's (`.dll`, `.exe`, `.winmd`); folded to lower case. */
function assemblyStem(file: string): string | undefined {
  const match = /^(.*)\.(?:dll|exe|winmd)$/iu.exec(file);
  return match?.[1].toLowerCase();
}

/**
 * Where a project file may put its assembly, and which files it references by a `HintPath`, each a path as
 * {@link builtPath} reads it. Every configuration's answer is taken, every condition met, as the reader takes every
 * `ProjectReference`; the extension is not asked, since an `.exe`, a `.dll` or a `.winmd` of one name is one assembly:
 *
 * - its names: each `AssemblyName` it writes, and the project file's own name where it writes none, an empty one or
 *   `$(MSBuildProjectName)`; a name written with another property is no name the text gives;
 * - its folders: each folder an `OutputPath` or `OutDir` it writes names; for an SDK-style project, a target
 *   framework's folder under each `OutputPath`, and under that its `RuntimeIdentifier`'s, and the `OutputPath` itself
 *   where it sets `AppendTargetFrameworkToOutputPath` false. A default it does not write (an SDK-style project's
 *   `bin\Debug\net48\`) is no folder the text gives;
 * - its builds: each of its names in each of its folders, written `folder/name` without an extension;
 * - a reference: a `<Reference>` with a `<HintPath>`, the last it writes, as MSBuild takes it.
 *
 * Until a second independent review (2026-12-04) this read the build as MSBuild would choose it for one configuration:
 * the last `AssemblyName`, an `OutDir` over every `OutputPath`, `.exe` for an `Exe`. Each was broken by a case MSBuild
 * answers otherwise (a name or an `OutDir` under a condition, a classic project's default `Exe`, an SDK `Exe` that
 * builds a `.dll`, a `.winmd`), the second time a review broke that promise; this reading does not make it.
 */
export function readProjectBuild(projectFile: string, text: string): {
  names: string[];
  builds: string[];
  unplaced: boolean;
  unnamedFolders: string[];
  unnamedUnplaced: boolean;
  hinted: Array<{ name: string; hint: string; target: string | undefined; versioned: boolean }>;
} {
  const { elements, text: content } = xmlElements(text);
  const written = (name: string): string[] => elements.filter((element) => element.name.toLowerCase() === name).map((element) => xmlText(content, element).trim());
  const folder  = folderOf(projectFile);
  const stem    = path.basename(projectFile).replace(/\.[^.]+$/u, "");
  const assemblyNames = written("assemblyname");
  const names = new Set<string>();
  let hasUnnamed = false;
  if (assemblyNames.length === 0) names.add(stem.toLowerCase());
  for (const name of assemblyNames) {
    if (name === "" || /^\$\(MSBuildProjectName\)$/iu.test(name)) names.add(stem.toLowerCase());
    else if (!name.includes("$(")) names.add(decodeMsBuildEscapes(name).toLowerCase());
    else hasUnnamed = true;
  }

  const propertyFlag = (name: string): { alwaysOff: boolean; canOmit: boolean } => {
    const matching = elements.filter((element) => element.name.toLowerCase() === name);
    let lastUnconditional: string | undefined;
    let hasConditionalTrue = false;
    let canOmit = false;
    for (const element of matching) {
      const value = xmlText(content, element).trim().toLowerCase();
      if (value === "false") canOmit = true;
      if (xmlAttribute(element, "condition") === undefined) lastUnconditional = value;
      else if (value === "true") hasConditionalTrue = true;
    }
    return { alwaysOff: lastUnconditional === "false" && !hasConditionalTrue, canOmit };
  };

  const sdk        = isSdkProject(content);
  const tfmFlag    = propertyFlag("appendtargetframeworktooutputpath");
  const ridFlag    = propertyFlag("appendruntimeidentifiertooutputpath");
  const frameworks = [...written("targetframeworks"), ...written("targetframework")].flatMap((value) => value.split(";")).map((framework) => framework.trim()).filter(Boolean);
  const runtimes   = ridFlag.alwaysOff ? [] : written("runtimeidentifier").filter(Boolean);
  const folders    = [
    ...written("outdir"),
    ...written("outputpath").flatMap((outputPath) => {
      if (!sdk) return [outputPath];
      const prefixes = [
        ...(tfmFlag.canOmit ? [outputPath] : []),
        ...(!tfmFlag.alwaysOff ? frameworks.map((framework) => `${outputPath}/${framework}`) : [])
      ];
      return prefixes.flatMap((prefix) => [prefix, ...runtimes.map((runtime) => `${prefix}/${runtime}`)]);
    })
  ];
  const builds = new Set<string>();
  // A project whose file writes no folder for its output, or one the text does not place, may build anywhere; one that
  // writes an AssemblyName using an unread property (`$(RootNamespace)`) may build any file of its folders (`unnamedFolders`).
  let unplaced = folders.length === 0;
  const unnamedFolders = new Set<string>();
  for (const at of folders.map((written) => builtPath(folder, written))) {
    if (at === undefined) { unplaced = true; continue; }
    if (hasUnnamed) unnamedFolders.add(at.toLowerCase());
    for (const name of names) builds.add(at === "" ? name : `${at.toLowerCase()}/${name}`);
  }

  const hinted: Array<{ name: string; hint: string; target: string | undefined; versioned: boolean }> = [];
  for (const element of elements) {
    if (element.name.toLowerCase() !== "reference") continue;
    const include = xmlAttribute(element, "include");
    if (!include) continue;
    const hint = itemMetadata(element, content, "hintpath");
    if (hint === undefined) continue;
    // A reference aliased exclusively outside `global` (`<Aliases>ExtAlias</Aliases>`) is not visible to unqualified C#
    // names without `extern alias`, which this reader does not resolve.
    const aliases = itemMetadata(element, content, "aliases");
    if (aliases !== undefined && aliases !== "" && !aliases.split(",").some((alias) => alias.trim().toLowerCase() === "global")) continue;
    // MSBuild checks strong-name identity (Version or PublicKeyToken) unless `SpecificVersion` is explicitly false;
    // by owner decision (2026-12-04), versions and public-key tokens are not matched in source.
    const specific = itemMetadata(element, content, "specificversion")?.toLowerCase();
    const versioned = /,\s*(?:Version|PublicKeyToken)\s*=/iu.test(include) && specific !== "false";
    hinted.push({ name: include.split(",")[0].trim(), hint, target: builtPath(folder, hint), versioned });
  }
  return { names: [...names], builds: [...builds], unplaced, unnamedFolders: [...unnamedFolders], unnamedUnplaced: hasUnnamed && unplaced, hinted };
}

/**
 * Reads file-based ASP.NET Web Site projects listed in `.sln` files (`Project("{E24C65DC-...}")`), together with the
 * projects of the same solution named in their `ProjectSection(WebsiteProperties)` `ProjectReferences`.
 */
async function readSolutionWebSites(
  workspaceRoot: string,
  fileIndex: WorkspaceFileIndex,
  projectFileFolders: ReadonlySet<string>
): Promise<Map<string, Set<string>>> {
  const sites = new Map<string, Set<string>>();
  const slnFiles = Array.from(fileIndex).filter((file) => /\.sln$/iu.test(file)).sort();
  if (slnFiles.length === 0) return sites;

  const folders = new Map<string, string>();
  for (const file of fileIndex) {
    for (let folder = folderOf(file); !folders.has(folder.toLowerCase()); folder = folderOf(folder)) {
      folders.set(folder.toLowerCase(), folder);
      if (folder === "") break;
    }
  }

  for (const slnFile of slnFiles) {
    let text: string;
    try {
      text = await readSourceText(path.join(workspaceRoot, slnFile), fileIndex);
    } catch (error) {
      throwIfMachineFailure(error);
      continue;
    }
    const slnFolder = folderOf(slnFile);
    const byGuid = new Map<string, string>();
    const webSites: Array<{ rawPath: string; body: string }> = [];
    for (const match of text.matchAll(SLN_PROJECT_BLOCK)) {
      const typeGuid = match[1].toLowerCase();
      const rawPath = match[3].trim();
      const projGuid = match[4].toLowerCase();
      const body = match[5] ?? "";
      if (typeGuid === WEBSITE_PROJECT_GUID) {
        webSites.push({ rawPath, body });
      } else {
        const resolved = workspaceFile(joinWorkspacePath(slnFolder, rawPath), fileIndex);
        if (resolved && isProjectFile(resolved)) byGuid.set(projGuid, folderOf(resolved));
      }
    }
    for (const { rawPath, body } of webSites) {
      const resolveFolder = (candidate: string): string | undefined => {
        if (!candidate || /^https?:\/\//iu.test(candidate)) return undefined;
        const joined = joinWorkspacePath(slnFolder, candidate);
        return joined === undefined ? undefined : folders.get(joined.toLowerCase());
      };
      // Prefer the solution entry path when it names a real workspace folder; otherwise fall back to
      // `<Config>.AspNetCompiler.PhysicalPath` (used for IIS URLs and IIS Express virtual names like `localhost_12345`).
      const siteFolder = resolveFolder(rawPath) ?? resolveFolder(WEBSITE_PHYSICAL_PATH.exec(body)?.[1]?.trim() ?? "");
      if (siteFolder === undefined || projectFileFolders.has(siteFolder)) continue;
      const references = sites.get(siteFolder) ?? new Set<string>();
      const refLine = WEBSITE_PROJECT_REFERENCES.exec(body)?.[1] ?? "";
      for (const entry of refLine.split(";")) {
        const guid = /^\{([0-9A-Fa-f-]+)\}\|/u.exec(entry.trim())?.[1]?.toLowerCase();
        if (!guid) continue;
        const target = byGuid.get(guid);
        if (target !== undefined && target !== siteFolder) references.add(target);
      }
      sites.set(siteFolder, references);
    }
  }
  return sites;
}

async function buildReach(workspaceRoot: string, fileIndex: WorkspaceFileIndex): Promise<ProjectReach> {
  const nodes = new Map<string, ProjectNode>();
  const read: Array<{ projectFile: string; hinted: ReturnType<typeof readProjectBuild>["hinted"] }> = [];
  // Who builds what, without regard to case, as Windows finds a file: by the built file's whole path, and by its name.
  const buildersOf      = new Map<string, Set<string>>();
  const namesakesOf     = new Map<string, Set<string>>();
  const unplacedOf      = new Map<string, Set<string>>();
  const unnamedInFolder = new Map<string, Set<string>>();
  const unnamedAnywhere = new Set<string>();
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

    const { names, builds, unplaced, unnamedFolders, unnamedUnplaced, hinted } = readProjectBuild(projectFile, content);
    for (const built of builds) add(buildersOf, built, projectFile);
    for (const unnamedFolder of unnamedFolders) add(unnamedInFolder, unnamedFolder, projectFile);
    if (unnamedUnplaced) unnamedAnywhere.add(projectFile);
    // A project builds an assembly of its name wherever its folder is, read or not: one whose output the text does not
    // place is still a namesake, so that a reference to it is said and not taken for a vendor's; and it may build the
    // very file a reference names, so that no other project is the one that does.
    for (const name of names) {
      add(namesakesOf, name, projectFile);
      if (unplaced) add(unplacedOf, name, projectFile);
    }
    read.push({ projectFile, hinted });
  }

  const projectFileFolders = projectFolders(fileIndex);
  const webSites = await readSolutionWebSites(workspaceRoot, fileIndex, projectFileFolders);
  for (const [siteFolder, references] of webSites) {
    // Visual Studio copies referenced projects and their CopyLocal dependencies into the Web Site's `Bin/`, and
    // `aspnet_compiler` passes every assembly in `Bin/` to the compiler, so a Web Site sees transitive references.
    const node = nodes.get(siteFolder) ?? { references: new Set<string>(), assemblies: new Set<string>(), transitive: true };
    for (const reference of references) node.references.add(reference);
    node.transitive = true;
    nodes.set(siteFolder, node);
  }
  const ownedFolders = new Set<string>([...projectFileFolders, ...webSites.keys()]);
  const projectOf = (file: string): string | undefined => {
    for (let folder = folderOf(file); ; folder = folderOf(folder)) {
      if (ownedFolders.has(folder)) return folder;
      if (folder === "") return undefined;
    }
  };

  const assemblyReferences = new Map<string, AssemblyReference[]>();
  for (const { projectFile, hinted } of read) {
    const node = nodes.get(folderOf(projectFile))!;
    const joined: AssemblyReference[] = [];
    for (const { name, hint, target, versioned } of hinted) {
      const others      = (projects: Set<string> | undefined): string[] => Array.from(projects ?? []).filter((other) => other !== projectFile).sort();
      const built       = target === undefined ? undefined : assemblyStem(target);
      const builtFolder = built === undefined ? undefined : folderOf(built);
      const named       = assemblyStem(path.posix.basename(target ?? hint.replace(/\\/gu, "/")));
      const nameKey     = decodeMsBuildEscapes(name).replace(/\.(?:dll|exe|winmd)$/iu, "").toLowerCase();
      const exact       = built === undefined ? [] : others(buildersOf.get(built));
      // MSBuild takes a hint path's file only when its assembly is the one the reference names, of the version it names
      // where it names one (`versioned`, which the text cannot check); a project whose output is unplaced or whose name
      // is an unread property in that folder may build it too, preventing any false sole-builder claim.
      const builders = built === undefined || named === undefined || named !== nameKey || versioned
        ? []
        : Array.from(new Set([
          ...exact,
          ...others(unplacedOf.get(named)),
          ...others(unnamedInFolder.get(builtFolder!)),
          ...(exact.length > 0 ? others(unnamedAnywhere) : [])
        ])).sort();
      if (builders.length === 1 && buildersOf.get(built!)?.has(builders[0])) {
        joined.push({ name, hint, project: builders[0] });
        if (folderOf(builders[0]) !== folderOf(projectFile)) node.assemblies.add(folderOf(builders[0]));
        continue;
      }
      const lookupName = nameKey || named;
      const namesakes = builders.length > 0 ? builders : lookupName === undefined ? [] : others(namesakesOf.get(lookupName));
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
    projectOf,
    tiersOf:   (file) => {
      const project = projectOf(file);
      return project === undefined ? undefined : tiersOfProject(project);
    },
    outputOf:  (file) => {
      const project = projectOf(file);
      return project === undefined ? undefined : outputOfProject(project);
    },
    assemblyReferencesOf: (projectFile) => assemblyReferences.get(projectFile) ?? [],
    projectsBuilding:     (assembly) => Array.from(new Set(Array.from(namesakesOf.get(assembly.toLowerCase()) ?? []).map(folderOf))).sort()
  };
}
