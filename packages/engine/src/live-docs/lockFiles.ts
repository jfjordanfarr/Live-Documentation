/**
 * What a repository stands on, down to the last package that comes along with another: npm's `package-lock.json` and pnpm's
 * `pnpm-lock.yaml`, read as text into one shape. A manifest names what somebody asked for; only the lock file says what that
 * brought with it. Nothing is fetched, and nothing is looked up anywhere but in the file.
 */

/** One package at one version, and the keys of those it asks for. */
export interface LockedPackage { name: string; version: string; brings: string[] }
/** A lock file: every package by its key, and for each folder that has a manifest which of them each name it declares stands for. */
export interface LockFile { packages: Map<string, LockedPackage>; declared: Map<string, Map<string, string>> }

interface NpmEntry { version?: string; link?: boolean; dependencies?: Record<string, string>; devDependencies?: Record<string, string>; optionalDependencies?: Record<string, string>; peerDependencies?: Record<string, string> }

/** Reads npm's lock file, version 2 or 3; null where the text is none. */
export function readNpmLock(text: string): LockFile | null {
  let entries: Record<string, NpmEntry>;
  try { const read = JSON.parse(text) as { packages?: Record<string, NpmEntry> } | null; if (!read?.packages || typeof read.packages !== "object") return null; entries = read.packages; } catch { return null; }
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

/** Reads whichever of the two this file is, by its name. */
export function readLock(file: string, text: string): LockFile | null {
  const name = file.slice(file.lastIndexOf("/") + 1); return name === "package-lock.json" || name === "npm-shrinkwrap.json" ? readNpmLock(text) : name === "pnpm-lock.yaml" ? readPnpmLock(text) : null;
}
