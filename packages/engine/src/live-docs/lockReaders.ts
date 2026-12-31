/**
 * Reads what a repository stands on, down to the last package that comes along with another: npm's `package-lock.json`, pnpm's
 * `pnpm-lock.yaml`, bun's `bun.lock`, Cargo's `Cargo.lock` and uv's `uv.lock`, as text, into one shape. Nothing is fetched,
 * and nothing is looked up anywhere but in the file.
 */
import { parse as parseToml } from "smol-toml";

import type { LockFile } from "./lockFiles";

interface NpmEntry { version?: string; link?: boolean; dependencies?: Record<string, string>; devDependencies?: Record<string, string>; optionalDependencies?: Record<string, string>; peerDependencies?: Record<string, string> }

interface OldEntry { version?: string; requires?: Record<string, string> | boolean; dependencies?: Record<string, OldEntry> }
/** What npm wrote until 2020 (version 1), told as it has written since. It says what lies beside the manifest and not which of that is asked for, so everything there is one that may be. */
function told(old: Record<string, OldEntry>): Record<string, NpmEntry> {
  const entries: Record<string, NpmEntry> = { "": { dependencies: Object.fromEntries(Object.keys(old).map(name => [name, ""])) } }, lay = (list: Record<string, OldEntry>, at: string): void => { for (const [name, { version, requires, dependencies }] of Object.entries(list)) { const key = `${at}node_modules/${name}`; entries[key] = { version, ...(typeof requires === "object" ? { dependencies: requires } : {}), ...(version?.startsWith("file:") ? { link: true } : {}) }; if (dependencies) lay(dependencies, `${key}/`); } }; lay(old, ""); return entries;
}
/** Reads npm's lock file; null where the text is none. */
export function readNpmLock(text: string): LockFile | null {
  let entries: Record<string, NpmEntry>;
  try { const read = JSON.parse(text) as { packages?: Record<string, NpmEntry>; dependencies?: Record<string, OldEntry>; lockfileVersion?: number } | null, own = read?.packages ?? (read?.lockfileVersion && read.dependencies && typeof read.dependencies === "object" ? told(read.dependencies) : null); if (!own || typeof own !== "object") return null; entries = own; } catch { return null; }
  const has = (key: string): boolean => Object.hasOwn(entries, key);
  // Where npm finds a package that is asked for from here: beside whoever asks, or else further out.
  const found = (from: string, name: string): string | null => {
    for (let at = from; ;) {
      const key = `${at ? `${at}/` : ""}node_modules/${name}`; if (has(key)) return entries[key].link ? null : key; if (!at) return null;
      const outer = at.lastIndexOf("/node_modules/"); at = outer >= 0 ? at.slice(0, outer) : at.startsWith("node_modules/") ? "" : at.includes("/") ? at.slice(0, at.lastIndexOf("/")) : "";
    }
  };
  const lock: LockFile = { packages: new Map(), declared: new Map() };
  for (const [key, entry] of Object.entries(entries)) {
    const inside = key.lastIndexOf("node_modules/"), asked = { ...entry.dependencies, ...entry.optionalDependencies };
    if (inside >= 0) { if (!entry.link) lock.packages.set(key, { name: key.slice(inside + 13), version: entry.version ?? "", brings: Object.keys(asked).sort().flatMap(name => found(key, name) ?? []) }); continue; }
    const own = new Map<string, string>(); for (const name of Object.keys({ ...asked, ...entry.devDependencies, ...entry.peerDependencies })) { const at = found(key, name); if (at) own.set(name, at); }
    lock.declared.set(key, own);
  }
  return lock;
}

const bare = (text: string): string => { const word = text.trim(); return word.length > 1 && (word.startsWith("'") && word.endsWith("'") || word.startsWith("\"") && word.endsWith("\"")) ? word.slice(1, -1) : word; };
/** A line of YAML as far as this file needs it: how deep it stands, its key and its value. */
function lineOf(line: string): { deep: number; key: string; value: string } | null {
  const match = /^( *)('(?:[^']|'')*'|"[^"]*"|[^\s'"#-][^:]*|[^\s'"#][^:]*(?::(?! |$)[^:]*)*):(?: (.*))?$/u.exec(line); return match ? { deep: match[1].length, key: bare(match[2]), value: match[3] === undefined ? "" : bare(match[3]) } : null;
}
/** Reads pnpm's lock file, version 6 to 9; null where the text is none. Written for the plain form pnpm writes, not for YAML at large. */
export function readPnpmLock(text: string): LockFile | null {
  if (!/^lockfileVersion:/mu.test(text)) return null;
  const lock: LockFile = { packages: new Map(), declared: new Map() }; let part = "", owner = "", list = "", name = "";
  // A version may name another package it stands for, and a link leads to a folder of the same repository.
  const keyOf = (asked: string, version: string): string | null => version.startsWith("link:") || version.startsWith("file:") ? null : /^(?:npm:)?@?[^@()]+@/u.test(version) && !/^\d/u.test(version) ? version.replace(/^npm:/u, "") : `${asked}@${version}`;
  for (const raw of text.split("\n")) {
    const line = lineOf(raw.trimEnd()); if (!line) continue; const { deep, key, value } = line;
    if (deep === 0) { part = key; owner = list = name = ""; continue; }
    if (deep === 2) {
      owner = key.replace(/^\//u, ""); list = "";
      if (part === "importers") lock.declared.set(owner === "." ? "" : owner, new Map());
      if ((part === "snapshots" || part === "packages") && !lock.packages.has(owner)) { const plain = owner.replace(/\(.*$/u, ""), at = plain.lastIndexOf("@"); lock.packages.set(owner, { name: at > 0 ? plain.slice(0, at) : plain, version: at > 0 ? plain.slice(at + 1) : "", brings: [] }); }
      continue;
    }
    if (deep === 4) { list = key; continue; }
    const wanted = /^(?:dependencies|devDependencies|optionalDependencies)$/u.test(list);
    if (part === "importers" && wanted) { if (deep === 6) name = key; else if (deep === 8 && key === "version") { const to = keyOf(name, value); if (to) lock.declared.get(owner === "." ? "" : owner)!.set(name, to); } continue; }
    if ((part === "snapshots" || part === "packages") && deep === 6 && wanted && list !== "devDependencies") { const to = keyOf(key, value); if (to) lock.packages.get(owner)!.brings.push(to); }
  }
  // What the list of packages says and the list of snapshots says of the same one is one package: only those with peers are spelt out twice.
  const used = new Set([...lock.declared.values()].flatMap(own => [...own.values()])); for (const { brings } of lock.packages.values()) for (const key of brings) used.add(key);
  for (const [key, { brings }] of lock.packages) if (!key.includes("(") && !used.has(key) && !brings.length) lock.packages.delete(key);
  return lock;
}

/** The commas that bun writes after the last of a list, which JSON does not know, taken out wherever they stand in no string. */
function withoutLastCommas(text: string): string {
  let out = "", from = 0, quoted = false; for (let i = 0; i < text.length; i++) { const letter = text[i]; if (quoted) { if (letter === "\\") i++; else if (letter === "\"") quoted = false; continue; } if (letter === "\"") quoted = true; else if (letter === ",") { let next = i + 1; while (/\s/u.test(text[next] ?? "")) next++; if (text[next] === "}" || text[next] === "]") { out += text.slice(from, i); from = i + 1; } } } return out + text.slice(from);
}
/** Reads bun's lock file; null where the text is none. A package that not everybody shares stands under the name of whoever has it for itself, `web/small`. */
export function readBunLock(text: string): LockFile | null {
  interface Asks { name?: string; dependencies?: Record<string, string>; devDependencies?: Record<string, string>; optionalDependencies?: Record<string, string>; peerDependencies?: Record<string, string> }
  let read: { workspaces?: Record<string, Asks>; packages?: Record<string, unknown[]> } | null; try { read = JSON.parse(withoutLastCommas(text)) as typeof read; } catch { return null; } if (!read?.workspaces || !read.packages || typeof read.packages !== "object") return null;
  const { packages, workspaces } = read, outer = (key: string): string => { const parts = key.split("/"), last = parts.length > 1 && parts[parts.length - 2].startsWith("@") ? 2 : 1; return parts.slice(0, -last).join("/"); }, own = (key: string): boolean => /@(?:workspace|link|file):/u.test(String(packages[key][0]));
  const found = (from: string, name: string): string | null => { for (let at = from; ; at = outer(at)) { const key = at ? `${at}/${name}` : name; if (Object.hasOwn(packages, key)) return own(key) ? null : key; if (!at) return null; } };
  const lock: LockFile = { packages: new Map(), declared: new Map() };
  for (const [key, entry] of Object.entries(packages)) { if (own(key)) continue; const whole = String(entry[0]), at = whole.lastIndexOf("@"), asked = entry.find((part): part is Asks => typeof part === "object" && part !== null) ?? {}; lock.packages.set(key, { name: at > 0 ? whole.slice(0, at) : whole, version: at > 0 ? whole.slice(at + 1) : "", brings: Object.keys({ ...asked.dependencies, ...asked.optionalDependencies }).sort().flatMap(name => found(key, name) ?? []) }); }
  for (const [folder, asked] of Object.entries(workspaces)) lock.declared.set(folder, new Map(Object.keys({ ...asked.dependencies, ...asked.devDependencies, ...asked.optionalDependencies, ...asked.peerDependencies }).flatMap(name => { const key = found(asked.name ?? "", name); return key ? [[name, key] as const] : []; })));
  return lock;
}

/** What several of one repository ask for, for whom a file does not say in which folder they lie. A name that two of them mean another version by is left out: which of them asks is not known. */
function asked(each: readonly (readonly (readonly [string, string])[])[]): Map<string, string> {
  const all = new Map<string, string>(), twice = new Set<string>(); for (const list of each) for (const [name, key] of list) { const had = all.get(name); if (had !== undefined && had !== key) twice.add(name); all.set(name, key); } for (const name of twice) all.delete(name); return all;
}
interface TomlLock { package?: { name?: unknown; version?: unknown; source?: unknown; dependencies?: unknown; "optional-dependencies"?: Record<string, unknown>; "dev-dependencies"?: Record<string, unknown> }[]; root?: { name?: unknown; version?: unknown; dependencies?: unknown } }
const tomlOf = (text: string): TomlLock | null => { try { return parseToml(text); } catch { return null; } };
/** Reads Cargo's lock file; null where the text is none. Whoever has no source is a crate of the repository itself. */
export function readCargoLock(text: string): LockFile | null {
  const read = tomlOf(text), all = [...(read?.root ? [read.root] : []), ...(Array.isArray(read?.package) ? read.package : [])] as { name?: string; version?: string; source?: string; dependencies?: string[] }[]; if (!read || !all.length || all.some(({ name }) => typeof name !== "string")) return null;
  const lock: LockFile = { packages: new Map(), declared: new Map() }, byName = new Map<string, string[]>(), keyOf = ({ name, version }: { name?: string; version?: string }): string => `${name}@${version}`; for (const one of all) if (one.source) (byName.get(one.name!) ?? byName.set(one.name!, []).get(one.name!)!).push(keyOf(one));
  // It is named with its version only where there is more than one of it, and in old files always.
  const found = (written: string): string | null => { const [name, version] = written.split(" "), known = byName.get(name) ?? [], key = version ? `${name}@${version}` : known[0]; return known.includes(key) ? key : null; }, own: [string, string][][] = [];
  for (const one of all) { const brings = (one.dependencies ?? []).flatMap(written => found(written) ?? []); if (one.source) lock.packages.set(keyOf(one), { name: one.name!, version: one.version ?? "", brings }); else own.push(brings.map(key => [key.slice(0, key.lastIndexOf("@")), key])); }
  lock.anywhere = new Map([["", asked(own)]]); return lock;
}
/** Reads uv's lock file; null where the text is none. Whoever lies in a folder of the repository is its own, and that folder is where it asks from. */
export function readUvLock(text: string): LockFile | null {
  type Asks = { name: string; version?: string }; const read = tomlOf(text), all = (Array.isArray(read?.package) ? read.package : []) as { name: string; version?: string; source?: Record<string, string>; dependencies?: Asks[]; "optional-dependencies"?: Record<string, Asks[]>; "dev-dependencies"?: Record<string, Asks[]> }[]; if (!all.length || all.some(({ name }) => typeof name !== "string")) return null;
  const lock: LockFile = { packages: new Map(), declared: new Map() }, byName = new Map<string, string[]>(), homeOf = ({ source }: (typeof all)[number]): string | undefined => source?.editable ?? source?.virtual ?? source?.directory; for (const one of all) if (homeOf(one) === undefined) (byName.get(one.name) ?? byName.set(one.name, []).get(one.name)!).push(`${one.name}@${one.version ?? ""}`);
  const found = (list: readonly Asks[] = []): string[] => list.flatMap(({ name, version }) => { const known = byName.get(name) ?? [], key = version === undefined ? known[0] : `${name}@${version}`; return known.includes(key) ? [key] : []; });
  for (const one of all) { const home = homeOf(one); if (home === undefined) { lock.packages.set(`${one.name}@${one.version ?? ""}`, { name: one.name, version: one.version ?? "", brings: found(one.dependencies) }); continue; } const keys = [one.dependencies, ...Object.values(one["optional-dependencies"] ?? {}), ...Object.values(one["dev-dependencies"] ?? {})].flatMap(found); lock.declared.set(home === "." ? "" : home.replace(/^\.\//u, "").replace(/\/$/u, ""), new Map(keys.map(key => [key.slice(0, key.lastIndexOf("@")), key]))); }
  return lock;
}

const READERS: Readonly<Record<string, (text: string) => LockFile | null>> = { "pnpm-lock.yaml": readPnpmLock, "bun.lock": readBunLock, "package-lock.json": readNpmLock, "npm-shrinkwrap.json": readNpmLock, "Cargo.lock": readCargoLock, "uv.lock": readUvLock };
/** The names of the lock files that are read. Of those in one folder that are of one kind, the first that is there counts. */
export const LOCK_FILES: readonly (readonly string[])[] = [["pnpm-lock.yaml", "bun.lock", "package-lock.json", "npm-shrinkwrap.json"], ["Cargo.lock"], ["uv.lock"]];
/** Reads whichever of these a file is, by its name; null where it is none. */
export function readLock(file: string, text: string): LockFile | null { const name = file.slice(file.lastIndexOf("/") + 1); return Object.hasOwn(READERS, name) ? READERS[name](text) : null; }
