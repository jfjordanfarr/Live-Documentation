/**
 * Read compiler options and resolve script imports from the files visible in
 * this scan. TypeScript handles configuration inheritance, paths precedence,
 * extension substitution and package metadata on both hosts.
 */
import ts from "typescript";

import path from "../tooling/enginePath";
import { isWithinWorkspace, toWorkspaceRelativePath } from "../tooling/pathUtils";
import { readSourceReading, type SourceReads, throwIfMachineFailure } from "../tooling/sourceText";
import { type ListedFiles, pathKind } from "../tooling/workspaceProbes";
import { jsonChildren, nestingBeyondDepth, READING_DEPTH } from "./processMark";

type Files = ListedFiles & SourceReads;
type Options = Promise<ts.CompilerOptions | undefined>;
const configs = new WeakMap<Files, Map<string, Options>>();

/**
 * Options of the tsconfig beside a manifest or found above an importer. A
 * standalone reader on disk has no scan lifetime in which to cache them.
 */
export function compilerOptions(directory: string, root: string, files?: Files): Options {
  const config = path.join(directory, "tsconfig.json");
  if (!files?.kindOf || !files.readingOf) return parseOptions(config, root, files);
  let run = configs.get(files);
  if (!run) {
    run = new Map();
    configs.set(files, run);
  }
  let options = run.get(config);
  if (!options) {
    options = parseOptions(config, root, files);
    run.set(config, options);
  }
  return options;
}

function parseOptions(config: string, root: string, files?: Files): Options {
  return withCompilerHost(root, files, host => {
    const read = ts.readConfigFile(config, file => host.readFile(file));
    if (read.error || !read.config) return undefined;
    nestingBeyondDepth(read.config as unknown, jsonChildren, READING_DEPTH);
    const { options } = ts.parseJsonConfigFileContent(read.config, host, path.dirname(config), undefined, config);
    // The config parser accepts malformed path arrays that the resolver cannot read.
    if (options.paths) {
      for (const [key, list] of Object.entries(options.paths)) {
        if (!Array.isArray(list) || list.some(target => typeof target !== "string")) delete options.paths[key];
      }
    }
    return options;
  });
}

/** Resolve a bare specifier in the nearest visible project, including the importing file's Node module format. */
export async function resolveConfiguredModule(
  specifier: string,
  fromFile: string,
  root: string,
  files?: Files,
  mode?: ts.ResolutionMode
): Promise<string | undefined> {
  const source = path.resolve(fromFile);
  const config = ts.findConfigFile(path.dirname(source), file => compilerPathKind(file, root, files) === "file");
  if (!config) return undefined;
  const options = await compilerOptions(path.dirname(config), root, files);
  if (!options?.paths && !options?.baseUrl) return undefined;
  return withCompilerHost(root, files, host => {
    const format = mode ?? ts.getImpliedNodeFormatForFile(source, undefined, host, options);
    const { resolvedModule } = ts.resolveModuleName(specifier, source, options, host, undefined, undefined, format);
    if (!resolvedModule) return undefined;
    return toWorkspaceRelativePath(resolvedModule.resolvedFileName, root);
  });
}

/** A partial host must never be completed by reading the missing half from disk. */
function compilerPathKind(file: string, root: string, files?: Files) {
  if (files?.kindOf) return files.readingOf ? files.kindOf(file) : undefined;
  if (files?.readingOf || !isWithinWorkspace(file, root)) return undefined;
  return pathKind(file, files);
}

/**
 * TypeScript's probes are synchronous. Run its query with the text already in
 * hand, await any new files it asked for through the scan's shared readings,
 * then repeat. This lets the compiler itself choose the files behind extends
 * and package.json even when the host reads a picked folder asynchronously.
 * TypeScript can turn a thrown probe into a diagnostic, so a machine failure
 * must also escape after the query.
 */
async function withCompilerHost<T>(root: string, files: Files | undefined, query: (host: ts.ParseConfigHost) => T): Promise<T> {
  const given = new Map<string, string | undefined>();
  const wanted = new Set<string>();
  const failures: unknown[] = [];
  const kind = (file: string) => {
    try {
      return compilerPathKind(file, root, files);
    } catch (error) {
      failures.push(error);
      return undefined;
    }
  };
  const host: ts.ParseConfigHost = {
    useCaseSensitiveFileNames: true,
    readDirectory: () => [], // Only the options are needed.
    directoryExists: directory => kind(directory) === "folder",
    fileExists: file => kind(file) === "file",
    readFile: file => {
      if (!given.has(file) && kind(file) === "file") wanted.add(file);
      return given.get(file);
    }
  };
  for (;;) {
    const result = query(host);
    failures.forEach(throwIfMachineFailure);
    if (!wanted.size) return result;
    for (const file of wanted) {
      try {
        const reading = await readSourceReading(file, files);
        given.set(file, reading.encoding === "unread" ? undefined : reading.text);
      } catch (error) {
        throwIfMachineFailure(error);
        given.set(file, undefined);
      }
    }
    wanted.clear();
  }
}
