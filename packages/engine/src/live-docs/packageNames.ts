/**
 * What a file names that is no file of the scan, and which package a name in the code is of. A manifest names packages as one
 * asks for them, `lodash@^4`; code names what it takes out of one, `lodash/fp`. From both together follows what a system
 * stands on and who in it uses which, on any day that a history knows.
 */
import type { GraphFile } from "./graph";
import type { FileRows } from "./history/rows";
import { MANIFEST_KINDS } from "./openings";

/** What a file names that is no file of the map, and whether it is a manifest, whose names are what it asks for. */
export interface Named { manifest: boolean; labels: readonly string[] }
/** What a file names outside the map, as a scan knows it. */
export function namedIn({ symbols, edges }: GraphFile): Named { const manifest = symbols.some(({ kind }) => MANIFEST_KINDS.has(kind)); return { manifest, labels: [...new Set(edges.flatMap(({ to, label, kind, basis, leftOut, unresolved }) => to === undefined && !leftOut && basis === undefined && (kind === "import" || kind === "re-export") && !(manifest && unresolved) ? [label] : []))] }; }
/** The same as a history knows it on one of its days. */
export function namedThen({ symbols, dependencies }: Pick<FileRows, "symbols" | "dependencies">): Named { return { manifest: symbols.some(({ kind }) => MANIFEST_KINDS.has(kind)), labels: [...new Set(dependencies.flatMap(({ to, basis, label }) => to === undefined && basis === undefined ? [label] : []))] }; }

/** The name in `name@version`, and what stands behind it; a name may itself begin with the letter that parts the two. */
export function packageIn(label: string): { name: string; version: string } { const at = label.indexOf("@", 1); return at > 0 ? { name: label.slice(0, at), version: label.slice(at + 1) } : { name: label, version: "" }; }
const fold = (name: string): string => name.toLowerCase().replaceAll("-", "_");
/**
 * Which of these packages a name in the code is of: that package itself, or something inside it, as `lodash/fp`,
 * `serde_json::Value`, `Newtonsoft.Json.Linq` and `github.com/go-kit/kit/log` are. The longest that fits is meant. A Java
 * package is found by its group, where the group has only one here. Names that say nothing of their package, as `wx` for
 * wxPython, are found by nobody, and that package is then one that no file names.
 */
export function packageFinder(names: readonly string[]): (label: string) => string | undefined {
  const all = new Map(names.map(name => [fold(name), name])), groups = new Map<string, string | null>(), known = new Map<string, string | undefined>(); for (const name of names) if (name.includes(":")) { const group = fold(name.slice(0, name.indexOf(":"))); groups.set(group, groups.has(group) ? null : name); } for (const [group, name] of groups) if (name && !all.has(group)) all.set(group, name);
  const find = (label: string): string | undefined => { for (let at = fold(label); at;) { const found = all.get(at); if (found !== undefined) return found; at = at.slice(0, Math.max(0, at.lastIndexOf("/"), at.lastIndexOf("."), at.lastIndexOf(":"))).replace(/:+$/u, ""); } return undefined; };
  return label => { if (!known.has(label)) known.set(label, find(label)); return known.get(label); };
}

/** What the manifests in a folder ask for, each package by its name with every version that is written behind it. */
export function askedFor(files: Iterable<readonly [path: string, named: Named]>, within = ""): Map<string, string> {
  const all = new Map<string, Set<string>>(); for (const [path, { manifest, labels }] of files) if (manifest && (!within || path === within || path.startsWith(`${within}/`))) for (const label of labels) { const { name, version } = packageIn(label); (all.get(name) ?? all.set(name, new Set()).get(name)!).add(version); }
  return new Map([...all].map(([name, versions]) => [name, [...versions].filter(Boolean).sort().join(", ")]));
}
