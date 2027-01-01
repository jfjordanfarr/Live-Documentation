/**
 * The files that a web page, a style sheet or a document names by their addresses: which addresses are paths at all, the
 * file each leads to, and why one leads to none. It is one place for the readers of HTML and CSS, since a browser reads
 * an address the same in either, and for the question every such reader has to answer: is a file missing here, or is this
 * no file's address?
 *
 * @module
 */
import { compareText } from "../../tooling/compareText";
import path from "../../tooling/enginePath";
import { normalizeWorkspacePath } from "../../tooling/pathUtils";
import { type ListedFiles, pathKind } from "../../tooling/workspaceProbes";
import type { DependencyEntry } from "../core";
import type { SourceNotice } from "../coreTypes";
import { joinWorkspacePath, lookUpWorkspaceFile } from "./dotnetPaths";
import type { WorkspaceFileIndex } from "./index";

/** Why a path that a page, a style sheet, a project or a document names has no link. */
export const PATH_REASONS = {
  several:   "paths several projects hold, left unlinked",
  none:      "paths no file in the workspace holds, left unlinked",
  caseTwins: "paths two files match without regard to case, left unlinked",
  siteRoot:  "paths from the site's root, left unlinked",
  generated: "paths of a page that a tool made, to what it made beside it and is not kept here, left unlinked"
} as const;

/** An address with a scheme of its own (`https:`, `data:`, `mailto:`), or one that borrows the page's (`//cdn…`). */
const EXTERNAL = /^(?:(?!file:)[a-z][a-z0-9+.-]*:|\/\/)/iu;

/**
 * The folders a web project commonly serves its files from. The top of a site is its document root and not the scanned
 * folder, so an address from the top is looked for in each folder above the page, and in these within it.
 */
const COMMON_DOC_ROOTS = ["public", "wwwroot", "static", "dist", "assets", "web", "client"];

/** The end of a file's name, with a letter in it: `v1.0` is no file. */
const FILE_ENDING = /[^/]\.(?=[a-z0-9]*[a-z])[a-z0-9]{1,10}$/iu;
/** What a template writes in an address, or fills in later. */
const TEMPLATE = /[<>{}[\]$*|]/u;

/**
 * Whether an address that leads to no file is one that names a file. `/contact` and `help/` are places a server
 * answers for, and `{{ url }}` is a template's to fill; none of them says that a file is missing.
 */
export const namesAFile = (address: string): boolean => FILE_ENDING.test(address) && !TEMPLATE.test(address);

/** Whether a path written from this folder names a file that the scanned folder should hold and does not. */
export function isMissing(written: string, folder: string, files: WorkspaceFileIndex | undefined): boolean {
  const place = joinWorkspacePath(folder === "." ? "" : folder, written);
  return place !== undefined && namesAFile(place) && "missing" in lookUpWorkspaceFile(place, files);
}

/** An address without its query and its fragment, read with forward slashes. */
const pathPart = (address: string): string => address.replace(/[?#].*$/su, "").replace(/\\/gu, "/");

/** The address as the file system spells it, where it was escaped (`my%20logo.png`). */
function unescaped(address: string): string {
  try {
    return decodeURIComponent(address);
  } catch {
    return address;
  }
}

/** Every place a path may stand, the likeliest first. */
function placesOf(written: string, sourceDir: string, workspaceRoot: string): string[] {
  if (!written.startsWith("/")) return [path.join(sourceDir, written)];
  const fromTop = written.slice(1), root = path.resolve(workspaceRoot), places = [path.join(workspaceRoot, fromTop)];
  for (let folder = path.resolve(sourceDir); folder.length >= root.length; folder = path.dirname(folder)) {
    places.push(path.join(folder, fromTop), ...COMMON_DOC_ROOTS.map((docRoot) => path.join(folder, docRoot, fromTop)));
    if (path.dirname(folder) === folder) break;
  }
  return places;
}

/** Where an address leads: the file, or the address as written and why no file was found, when it names one. */
export interface WebPath {
  specifier: string;
  resolvedPath?: string;
  reason?: string;
}

/**
 * The file an address in a page or a style sheet leads to, or nothing where the address is no path of this workspace.
 * Its exact spelling is looked for first, and then the one file that matches without regard to case: a site served by
 * Windows finds `Images/Logo.PNG` under `images/logo.png`, and most of the sites that name files so are.
 */
export function webPath(address: string, sourceDir: string, workspaceRoot: string, files: ListedFiles | WorkspaceFileIndex | undefined): WebPath | undefined {
  const url = address.trim();
  if (!url || EXTERNAL.test(url) || url.startsWith("#")) return undefined;
  const written = pathPart(url), specifier = written || url;
  if (!written) return { specifier };
  const relative = (absolute: string): string => normalizeWorkspacePath(path.relative(workspaceRoot, absolute));
  const places = [...new Set([written, unescaped(written)])].flatMap((each) => placesOf(each, sourceDir, workspaceRoot));
  const found = places.find((place) => pathKind(place, files) === "file");
  if (found !== undefined) return { specifier: relative(found), resolvedPath: relative(found) };
  const within = places.map(relative).filter((place) => !place.startsWith("../"));
  const index = files instanceof Set ? files : undefined;
  let several = false;
  for (const place of index ? within : []) {
    const lookup = lookUpWorkspaceFile(place, index);
    if ("file" in lookup) return { specifier: lookup.file, resolvedPath: lookup.file };
    several ||= "ambiguous" in lookup;
  }
  if (several) return { specifier, reason: PATH_REASONS.caseTwins };
  // A path that leaves the scanned folder may well lead to a file there.
  if (!within.length || !namesAFile(unescaped(written))) return { specifier };
  return { specifier, reason: written.startsWith("/") ? PATH_REASONS.siteRoot : PATH_REASONS.none };
}

/** What the addresses in one file lead to: each file, or address that leads to none, once and in order; and why an address that names a file leads to none. */
export function webDependencies(addresses: Iterable<string>, sourceDir: string, workspaceRoot: string, files: WorkspaceFileIndex | undefined): { dependencies: DependencyEntry[]; notices: SourceNotice[] } {
  const found = new Map<string, WebPath>();
  for (const address of addresses) {
    const leads = webPath(address, sourceDir, workspaceRoot, files);
    if (leads && !found.has(leads.specifier)) found.set(leads.specifier, leads);
  }
  const all = [...found.values()].sort((a, b) => compareText(a.specifier, b.specifier));
  return {
    dependencies: all.map(({ specifier, resolvedPath }) => ({ specifier, resolvedPath, symbols: [], kind: "import" })),
    notices: all.flatMap(({ specifier, reason }) => reason === undefined ? [] : [{ reason, subject: specifier, path: specifier }])
  };
}
