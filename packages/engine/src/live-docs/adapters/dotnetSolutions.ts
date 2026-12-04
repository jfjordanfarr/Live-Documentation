/**
 * The solutions of a scan, read once and the same way by every reader: which solutions a file belongs to, and what a
 * solution holds.
 *
 * @remarks
 * A solution file (`.sln`, or the XML `.slnx`) is text that lists the projects of one system, as a project file's
 * `ProjectReference` lists what a project stands on. The one reading (2026-12-04, the fourth milestone of the
 * service-proxies record, `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/service-proxies/README.md`):
 *
 * - *A file belongs to the solutions that list its project*: whatever a solution lists, a `.csproj`, `.vbproj`,
 *   `.sqlproj` or any other project file, or a Web Site project listed by its folder. A file's project is the nearest
 *   folder at or above its own that holds a project file of any kind or is a listed Web Site folder.
 * - *A file in no listed project belongs to the nearest solution file above its folder*, every solution file of that
 *   folder when it holds several. That is where a script that stands in no project, or a project no solution lists,
 *   belongs.
 *
 * Paths a solution writes are read as Windows reads them, through `dotnetPaths`; a project it lists that the scan does
 * not hold is not one of its projects here; solution folders name no file and are not read (`solutionProjects`).
 *
 * @module dotnetSolutions
 */
import { compareText } from "../../tooling/compareText";
import path from "../../tooling/enginePath";
import { readSourceText, throwIfMachineFailure } from "../../tooling/sourceText";
import { folderOf, joinWorkspacePath, lookUpWorkspaceFile } from "./dotnetPaths";
import type { WorkspaceFileIndex } from "./index";
import { solutionProjects } from "./solution";

/** One solution of the scan. */
export interface Solution {
  /** The solution file, a workspace path. */
  file: string;
  /**
   * The projects it lists that the scan holds, each as its folder (`""` for the scan's top): a project file's folder, or
   * the folder a Web Site project is listed by. Sorted.
   */
  projects: string[];
}

/** The scan's solutions, read once per file index ({@link solutionIndex}). */
export interface SolutionIndex {
  /** Every solution file of the scan, by path. */
  readonly solutions: readonly Solution[];
  /**
   * The project a file belongs to, as its folder: the nearest folder at or above the file's own that holds a project
   * file of any kind or is a listed Web Site folder. Undefined when there is none.
   */
  projectOf(file: string): string | undefined;
  /**
   * The solutions a file belongs to: those that list its project; for a file in no listed project, the solution files
   * of the nearest folder above it that holds any. Empty when there is none.
   */
  solutionsOf(file: string): readonly Solution[];
  /** True when the two files share a solution, by {@link SolutionIndex.solutionsOf}. */
  shareSolution(left: string, right: string): boolean;
  /**
   * The files of the scan a solution holds: the files of the projects it lists, and the files in no listed project
   * whose nearest solution it is. Read on asking, in path order.
   */
  filesOf(solution: Solution): string[];
}

const NO_SOLUTIONS: SolutionIndex = {
  solutions:     [],
  projectOf:     () => undefined,
  solutionsOf:   () => [],
  shareSolution: () => false,
  filesOf:       () => []
};

/** A solution file, by its extension. */
const SOLUTION_FILE = /\.slnx?$/iu;
/** A project file of any kind: `.csproj`, `.vbproj`, `.fsproj`, `.sqlproj`, `.vcxproj`, `.njsproj`, … */
const PROJECT_FILE = /\.[a-z0-9]+proj$/iu;

const cache = new WeakMap<WorkspaceFileIndex, Promise<SolutionIndex>>();

/** The scan's solutions, read once per file index, as `projectReach` reads the scan's projects; none without an index. */
export function solutionIndex(workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined): Promise<SolutionIndex> {
  if (!fileIndex) return Promise.resolve(NO_SOLUTIONS);
  let pending = cache.get(fileIndex);
  if (!pending) {
    pending = buildIndex(workspaceRoot, fileIndex);
    cache.set(fileIndex, pending);
  }
  return pending;
}

async function buildIndex(workspaceRoot: string, fileIndex: WorkspaceFileIndex): Promise<SolutionIndex> {
  const files = Array.from(fileIndex).sort(compareText);
  /** Every folder of the scan, by its case-folded path, to its spelling: a Web Site project is listed by a folder. */
  const folders = new Map<string, string>();
  for (const file of files) {
    for (let folder = folderOf(file); !folders.has(folder.toLowerCase()); folder = folderOf(folder)) {
      folders.set(folder.toLowerCase(), folder);
      if (folder === "") break;
    }
  }
  const projectFolders = new Set(files.filter((file) => PROJECT_FILE.test(file)).map(folderOf));
  const solutionsByFolder = new Map<string, Solution[]>();
  const solutions: Solution[] = [];
  const listedBy = new Map<string, Solution[]>();

  for (const file of files.filter((candidate) => SOLUTION_FILE.test(candidate))) {
    let text: string;
    try {
      text = await readSourceText(path.join(workspaceRoot, file), fileIndex);
    } catch (error) {
      // A failure of the machine's is thrown on, to the generator's catch, which names it; a solution file that cannot
      // be read for a cause of its own lists nothing here.
      throwIfMachineFailure(error);
      continue;
    }
    const projects = new Set<string>();
    for (const written of solutionProjects(text, path.extname(file).toLowerCase())) {
      const joined = joinWorkspacePath(folderOf(file), written);
      if (joined === undefined) continue;
      const lookup = lookUpWorkspaceFile(joined, fileIndex);
      if ("file" in lookup && PROJECT_FILE.test(lookup.file)) {
        projects.add(folderOf(lookup.file));
      } else if (!("file" in lookup)) {
        // A Web Site project is listed by its folder, which holds no project file.
        const folder = folders.get(joined.toLowerCase());
        if (folder !== undefined) {
          projects.add(folder);
          projectFolders.add(folder);
        }
      }
    }
    const solution: Solution = { file, projects: Array.from(projects).sort(compareText) };
    solutions.push(solution);
    const folder = folderOf(file);
    solutionsByFolder.set(folder, [...(solutionsByFolder.get(folder) ?? []), solution]);
    for (const project of solution.projects) listedBy.set(project, [...(listedBy.get(project) ?? []), solution]);
  }
  if (solutions.length === 0) return NO_SOLUTIONS;

  const projectOf = (file: string): string | undefined => {
    for (let folder = folderOf(file); ; folder = folderOf(folder)) {
      if (projectFolders.has(folder)) return folder;
      if (folder === "") return undefined;
    }
  };
  const nearestAbove = (file: string): Solution[] => {
    for (let folder = folderOf(file); ; folder = folderOf(folder)) {
      const here = solutionsByFolder.get(folder);
      if (here) return here;
      if (folder === "") return [];
    }
  };
  const memo = new Map<string, readonly Solution[]>();
  const solutionsOf = (file: string): readonly Solution[] => {
    let found = memo.get(file);
    if (!found) {
      const project = projectOf(file);
      found = (project === undefined ? undefined : listedBy.get(project)) ?? nearestAbove(file);
      memo.set(file, found);
    }
    return found;
  };
  return {
    solutions,
    projectOf,
    solutionsOf,
    shareSolution: (left, right) => {
      const theirs = solutionsOf(right);
      return solutionsOf(left).some((solution) => theirs.includes(solution));
    },
    filesOf: (solution) => files.filter((file) => solutionsOf(file).includes(solution))
  };
}
