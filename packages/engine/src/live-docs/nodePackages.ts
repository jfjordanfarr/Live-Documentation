/**
 * An import by a package's name, when that package is a folder of the same repository. npm, pnpm and Yarn put a link to
 * such a folder where Node looks for packages; a scan reads no `node_modules`, so without this the packages of one
 * repository look as if none of them used another. t3code writes about nine in ten of its cross-folder imports this way.
 *
 * Only what the repository itself says is one package manager's workspace is taken for one: the members its
 * `pnpm-workspace.yaml`, its root `package.json` or its `lerna.json` lists, and a folder a manifest names by path
 * (`file:../shared`). A copy of a library kept in the tree for reading shares the library's name and is not it.
 *
 * A package may offer a file that only its build writes, from sources nothing names: a bundle, or a parser made from a
 * grammar. The import then leads to the package's `package.json`, where the name it uses is declared.
 */
import { minimatch } from "minimatch";
import ts from "typescript";

import path from "../tooling/enginePath";
import { toWorkspaceRelativePath } from "../tooling/pathUtils";
import { readSourceText, type SourceReads, throwIfMachineFailure } from "../tooling/sourceText";
import { folderChildren, type ListedFiles, pathKind } from "../tooling/workspaceProbes";
import { packageModules } from "./adapters/json";
import { compilerOptions, sourceMapper, styled, withCompilerHost } from "./tsConfig";

type Files = ListedFiles & SourceReads;
type Manifest = Record<string, unknown>;

/** What one run has already found out: each folder's manifest, the packages of each workspace, and where each name led. */
interface Known {
  manifests: Map<string, Promise<Manifest | undefined>>;
  workspaces: Map<string, Promise<Map<string, string> | undefined>>;
  led: Map<string, Promise<string | undefined>>;
}
const runs = new WeakMap<Files, Known>();

/** The value a key holds, made once. */
function once<T>(map: Map<string, T>, key: string, make: () => T): T {
  let value = map.get(key);
  if (value === undefined) {
    value = make();
    map.set(key, value);
  }
  return value;
}

/** A specifier's package and what it asks of it: `@scope/name/part` is `@scope/name` and `./part`. */
function partsOf(specifier: string): { name: string; part: string } | undefined {
  const match = /^((?:@[^/\\:]+\/)?[^./\\:@#][^/\\:]*)(\/.+)?$/u.exec(specifier);
  return match ? { name: match[1], part: match[2] ? `.${match[2]}` : "." } : undefined;
}

/**
 * The file of this repository an import by a package's name leads to, relative to the scan's root; nothing for a package
 * from elsewhere, and nothing without a listing, since only a listing can say which folders are members.
 */
export async function resolveNodePackage(specifier: string, fromFile: string, root: string, files?: Files, mode?: ts.ResolutionMode): Promise<string | undefined> {
  const wanted = specifier.startsWith("#") ? { name: "", part: specifier } : partsOf(specifier);
  if (!wanted || !files?.childrenOf || !files.kindOf) return undefined;
  const known: Known = runs.get(files) ?? { manifests: new Map(), workspaces: new Map(), led: new Map() };
  runs.set(files, known);

  const folder = await folderOf(wanted.name, path.dirname(path.resolve(fromFile)), path.resolve(root), files, known);
  if (!folder) return undefined;
  const asker = ts.findConfigFile(path.dirname(path.resolve(fromFile)), file => pathKind(file, files) === "file");
  const conditions = asker ? (await compilerOptions(path.dirname(asker), root, files))?.customConditions ?? [] : [];
  return once<Promise<string | undefined>>(known.led, [folder, wanted.part, mode ?? "", ...conditions].join("\0"), () => fileOf(wanted.name, wanted.part, folder, root, files, known, conditions, mode));
}

/** The folder a name stands for, seen from a folder: a path its nearest manifest gives it, else a member of the nearest workspace around it. */
async function folderOf(name: string, from: string, root: string, files: Files, known: Known): Promise<string | undefined> {
  let nearest = true;
  for (let at = from; ; at = path.dirname(at)) {
    if (nearest && pathKind(path.join(at, "package.json"), files) === "file") {
      nearest = false;
      const manifest = await manifestOf(at, files, known);
      // `#part` is always the package's own, and so is its own name where it says what that offers.
      if (!name) return manifest?.imports ? at : undefined;
      if (manifest?.name === name && manifest.exports) return at;
      for (const field of ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"]) {
        const asked = (manifest?.[field] as Record<string, unknown> | undefined)?.[name];
        const given = typeof asked === "string" ? /^(?:file|link|portal|workspace):(\.{1,2}(?:\/.*)?)$/u.exec(asked)?.[1] : undefined;
        if (given && pathKind(path.join(at, given, "package.json"), files) === "file") return path.join(at, given);
      }
    }
    const members = await once(known.workspaces, at, () => membersOf(at, files, known));
    if (members) return members.get(name);
    if (at === root || path.dirname(at) === at) return undefined;
  }
}

/** The packages of the workspace whose root this folder is, by name; nothing when it is no such root. Two folders of one name are neither. */
async function membersOf(folder: string, files: Files, known: Known): Promise<Map<string, string> | undefined> {
  const has = (name: string): boolean => pathKind(path.join(folder, name), files) === "file";
  const listed: string[] = [];
  let isRoot = false;
  const take = (list: unknown): void => {
    if (!Array.isArray(list)) return;
    isRoot = true;
    listed.push(...list.filter((each): each is string => typeof each === "string"));
  };
  if (has("pnpm-workspace.yaml")) {
    isRoot = true;
    take(pnpmMembers(await readSourceText(path.join(folder, "pnpm-workspace.yaml"), files)));
  }
  if (has("package.json")) {
    const said = (await manifestOf(folder, files, known))?.workspaces;
    take(Array.isArray(said) ? said : (said as { packages?: unknown } | undefined)?.packages);
  }
  if (has("lerna.json")) take((await jsonOf(path.join(folder, "lerna.json"), files))?.packages);
  if (!isRoot) return undefined;

  const plain = listed.map(pattern => pattern.trim().replace(/^(!?)\.?\//u, "$1").replace(/\/+$/u, ""));
  const wanted = plain.filter(pattern => !pattern.startsWith("!")), refused = plain.filter(pattern => pattern.startsWith("!")).map(pattern => pattern.slice(1));
  const folders = [folder];
  const walk = (at: string, relative: string): void => {
    const held = folderChildren(at, files);
    if (!held) return;
    if (relative && held.files.has("package.json") && wanted.some(pattern => minimatch(relative, pattern)) && !refused.some(pattern => minimatch(relative, pattern))) folders.push(at);
    for (const each of held.folders) if (each !== "node_modules") walk(path.join(at, each), relative ? `${relative}/${each}` : each);
  };
  walk(folder, "");
  const byName = new Map<string, string>(), twice = new Set<string>();
  const names = await Promise.all(folders.map(async each => (await manifestOf(each, files, known))?.name));
  names.forEach((name, index) => {
    if (typeof name !== "string") return;
    if (byName.has(name)) twice.add(name);
    byName.set(name, folders[index]);
  });
  for (const name of twice) byName.delete(name);
  return byName;
}

/** The folders `packages:` lists in a `pnpm-workspace.yaml`, in either way YAML writes a list of words. */
export function pnpmMembers(text: string): string[] {
  const bare = (word: string): string => /^(?:'([^']*)'|"([^"]*)"|(.*?))\s*(?:\s#.*)?$/u.exec(word.trim())?.slice(1).find(each => each !== undefined) ?? "";
  const lines = text.split(/\r?\n/u), start = lines.findIndex(line => /^packages\s*:/u.test(line));
  if (start < 0) return [];
  const inline = /^packages\s*:\s*\[(.*)\]/u.exec(lines[start]);
  if (inline) return inline[1].split(",").map(bare).filter(Boolean);
  const found: string[] = [];
  for (const line of lines.slice(start + 1)) {
    const item = /^\s*-\s+(.+)$/u.exec(line);
    if (item) found.push(bare(item[1]));
    else if (/^[^\s#]/u.test(line)) break;
  }
  return found.filter(Boolean);
}

/** A folder's `package.json`, read once in a run. */
function manifestOf(folder: string, files: Files, known: Known): Promise<Manifest | undefined> {
  return once(known.manifests, folder, () => jsonOf(path.join(folder, "package.json"), files));
}

async function jsonOf(file: string, files: Files): Promise<Manifest | undefined> {
  if (pathKind(file, files) !== "file") return undefined;
  try {
    const read = JSON.parse((await readSourceText(file, files)).replace(/^\uFEFF/u, "")) as unknown;
    return read && typeof read === "object" && !Array.isArray(read) ? read as Manifest : undefined;
  } catch (error) {
    throwIfMachineFailure(error);
    return undefined;
  }
}

/**
 * The file a package offers under a part of its name. TypeScript is asked from inside the package, where its own name
 * leads through `exports` to what a build would write and from there back to the source. What it does not answer, a
 * style sheet or a package that only has a `main`, is looked up as Node looks it up.
 */
async function fileOf(name: string, part: string, folder: string, root: string, files: Files, known: Known, conditions: readonly string[], mode: ts.ResolutionMode): Promise<string | undefined> {
  const manifest = await manifestOf(folder, files, known) ?? {};
  const own = pathKind(path.join(folder, "tsconfig.json"), files) === "file" ? await compilerOptions(folder, root, files) : undefined;
  const options: ts.CompilerOptions = {
    ...own, allowJs: true, resolveJsonModule: true, customConditions: [...conditions], paths: undefined, baseUrl: undefined,
    module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler
  };
  const exported = !name || manifest.exports !== undefined && manifest.exports !== null;
  const asked = !name ? part : exported ? `${name}${part.slice(1)}` : part;
  const inside = path.join(folder, pathKind(path.join(folder, "src"), files) === "folder" ? "src" : "", "package.ts");
  const from = exported ? inside : path.join(folder, "package.ts");
  const found = await withCompilerHost(root, files, host => ts.resolveModuleName(asked, from, options, host, undefined, undefined, mode).resolvedModule?.resolvedFileName);
  const relative = found ? toWorkspaceRelativePath(styled(found), root) : undefined;
  if (relative || !name) return relative;

  const toSource = await sourceMapper(folder, root, files, file => pathKind(path.join(root, file), files) === "file");
  for (const candidates of packageModules(manifest, part)) {
    const file = candidates.map(toSource).find(each => each !== undefined);
    if (file) return file;
  }
  return offers(manifest, part) ? toWorkspaceRelativePath(path.join(folder, "package.json"), root) : undefined;
}

/** Whether a manifest says that its package has something under a part of its name, be the file there or not. Without `exports` it speaks of the package as a whole alone: what lies under it is there or missing. */
function offers(manifest: Manifest, part: string): boolean {
  if (manifest.exports !== undefined && manifest.exports !== null) return packageModules(manifest, part).length > 0;
  return part === "." && ["main", "module", "types"].some(key => typeof manifest[key] === "string" && manifest[key] !== "");
}
