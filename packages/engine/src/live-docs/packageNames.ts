/**
 * What a file names that is no file of the scan, and which package a name in the code is of. A manifest names packages as one
 * asks for them, `lodash@^4`; code names what it takes out of one, `lodash/fp`. From both together follows what a system
 * stands on and who in it uses which, on any day that a history knows.
 */
import type { GraphFile } from "./graph";
import type { FileRows } from "./history/rows";
import { LEFT_OUT_LABEL } from "./leftOutPaths";
import { MANIFEST_KINDS } from "./openings";

/** What a file names that is no file of the map, and whether it is a manifest, whose names are what it asks for. */
export interface Named { manifest: boolean; labels: readonly string[] }
/** What a file names outside the map, as a scan knows it. */
export function namedIn({ symbols, edges }: GraphFile): Named { const manifest = symbols.some(({ kind }) => MANIFEST_KINDS.has(kind)); return { manifest, labels: [...new Set(edges.flatMap(({ to, label, kind, basis, leftOut, unresolved }) => to === undefined && !leftOut && basis === undefined && (kind === "import" || kind === "re-export") && !(manifest && unresolved) ? [label] : []))] }; }
/** The same as a history knows it on one of its days. */
export function namedThen({ symbols, dependencies }: Pick<FileRows, "symbols" | "dependencies">): Named { return { manifest: symbols.some(({ kind }) => MANIFEST_KINDS.has(kind)), labels: [...new Set(dependencies.flatMap(({ to, basis, label }) => to === undefined && basis === undefined && label !== LEFT_OUT_LABEL ? [label] : []))] }; }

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

/** A package under a building: as the manifest writes it that asks for it, which manifest that is, and which files of the building name it. */
export interface StandsOnPackage { label: string; manifest: string; users: readonly string[] }
const folderOf = (path: string): string => path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
/**
 * Which packages each building stands on. A building stands on what its own files name, wherever the manifest lies that asks for
 * it: the nearest one above the file counts, as the package managers have it. What no file on the whole board names, such as a
 * compiler or a formatter, stays under the building that holds the manifest. Until January 1, 2027 everything stood there, so
 * that a library whose manifest lies at the root of its repository stood on nothing, and its workshop on all it needs.
 *
 * It goes on from day to day: told what is another than the day before, it knows what each building stands on by then.
 */
export class PackagesUnder<House extends string> {
  private readonly named = new Map<string, Named>(); private readonly uses = new Map<string, readonly (readonly [manifest: string, name: string])[]>();
  private above = new Map<string, { find: (label: string) => string | undefined; of: ReadonlyMap<string, { manifest: string; label: string }> }>();
  private found: Map<House, Map<string, StandsOnPackage>> | null = null;
  constructor(private readonly houseOf: (path: string) => House | undefined) {}
  /** Takes in what each of these files names by now; null where it is gone. */
  turn(changed: Iterable<readonly [path: string, named: Named | null]>): void {
    const files: string[] = []; let asks = false;
    for (const [path, named] of changed) { const had = this.named.get(path); if (had?.manifest || named?.manifest) asks = true; if (named) this.named.set(path, named); else this.named.delete(path); files.push(path); this.found = null; }
    if (asks) this.readManifests();
    for (const path of asks ? new Set([...this.named.keys(), ...files]) : files) { const named = this.named.get(path); if (!named || named.manifest) this.uses.delete(path); else this.uses.set(path, this.usedBy(path, named.labels)); }
  }
  private readManifests(): void {
    const by = new Map<string, Map<string, { manifest: string; label: string }>>();
    for (const path of [...this.named.keys()].sort()) { const { manifest, labels } = this.named.get(path)!; if (!manifest) continue; const folder = folderOf(path), all = by.get(folder) ?? by.set(folder, new Map()).get(folder)!; for (const label of labels) { const { name, version } = packageIn(label), had = all.get(name); if (!had || version && !packageIn(had.label).version) all.set(name, { manifest: path, label }); } }
    this.above = new Map([...by].map(([folder, of]) => [folder, { of, find: packageFinder([...of.keys()]) }]));
  }
  private usedBy(path: string, labels: readonly string[]): (readonly [string, string])[] {
    const all = new Map<string, readonly [string, string]>();
    for (const label of labels) for (let folder = folderOf(path);; folder = folderOf(folder)) { const here = this.above.get(folder), name = here?.find(label); if (name !== undefined) { const { manifest } = here!.of.get(name)!; all.set(`${manifest}\0${name}`, [manifest, name]); break; } if (!folder) break; }
    return [...all.values()];
  }
  /** What each building stands on by now, each package by its name; the same object until something changes. */
  now(): ReadonlyMap<House, ReadonlyMap<string, StandsOnPackage>> { return this.found ??= this.all(); }
  /** What one building stands on. */
  under(house: House): ReadonlyMap<string, StandsOnPackage> { return this.now().get(house) ?? NOTHING; }
  private all(): Map<House, Map<string, StandsOnPackage>> {
    const by = new Map<string, Map<House, string[]>>(), found = new Map<House, Map<string, StandsOnPackage>>();
    for (const [path, used] of this.uses) { const house = this.houseOf(path); if (house === undefined) continue; for (const [manifest, name] of used) { const key = `${manifest}\0${name}`, houses = by.get(key) ?? by.set(key, new Map()).get(key)!; (houses.get(house) ?? houses.set(house, []).get(house)!).push(path); } }
    // In the order in which the manifests ask, whoever uses it.
    for (const { of } of this.above.values()) for (const [name, { manifest, label }] of of) { const own = this.houseOf(manifest), houses = by.get(`${manifest}\0${name}`) ?? (own === undefined ? [] : [[own, [] as string[]] as const]); for (const [house, users] of houses) { const all = found.get(house) ?? found.set(house, new Map()).get(house)!; if (!all.has(name) || users.length > all.get(name)!.users.length) all.set(name, { manifest, label, users: users.sort() }); } }
    return found;
  }
}
const NOTHING: ReadonlyMap<string, StandsOnPackage> = new Map();
