/**
 * What lock files say, in one shape whatever wrote them (`lockReaders.ts` reads them): every package at its version with those
 * it asks for, and for each folder which of them the names in its manifest stand for. A manifest names what somebody asked
 * for; only the lock file says what that brought with it.
 */

/** One package at one version, and the keys of those it asks for. */
export interface LockedPackage { name: string; version: string; brings: string[] }
/** A lock file: every package by its key, and for each folder that has a manifest which of them each name it declares stands for. Where a file does not say in which folder those lie that ask, it is all of theirs together, by the folder the file lies in. */
export interface LockFile { packages: Map<string, LockedPackage>; declared: Map<string, Map<string, string>>; anywhere?: Map<string, Map<string, string>> }

/** A name as Python's and Rust's own tools compare names: `PyOpenSSL` is `pyopenssl`, and `charset_normalizer` is `charset-normalizer`. */
export const plainName = (name: string): string => name.toLowerCase().replace(/[-_.]+/gu, "-");

/** Several lock files of one repository as one, each with the folder it lies in: what each folder asks for, and every package under the folder whose file names it. */
export function joinLocks(locks: readonly { folder: string; lock: LockFile }[]): LockFile | null {
  if (locks.length < 2 && !locks[0]?.folder) return locks[0]?.lock ?? null; const all: LockFile = { packages: new Map(), declared: new Map() };
  locks.forEach(({ folder, lock }, i) => {
    const own = (key: string): string => `${i} ${key}`, at = (inner: string): string => folder && inner ? `${folder}/${inner}` : folder || inner; for (const [key, { name, version, brings }] of lock.packages) all.packages.set(own(key), { name, version, brings: brings.map(own) });
    for (const [from, to] of [[lock.declared, all.declared], [lock.anywhere ?? new Map<string, Map<string, string>>(), all.anywhere ??= new Map<string, Map<string, string>>()]] as const) for (const [inner, asks] of from) { const where = at(inner), known = to.get(where) ?? to.set(where, new Map()).get(where)!; for (const [name, key] of asks) known.set(name, own(key)); }
  }); return all;
}
/**
 * The package that a name stands for which a manifest in this folder declares; null where no lock file says so. A folder that
 * a lock file does not know is no part of what it locks, and what stands above it may be another version.
 */
export function lockedFor({ declared, anywhere }: LockFile, folder: string, name: string): string | null {
  const plain = plainName(name), said = (own: ReadonlyMap<string, string> | undefined): string | undefined => own?.get(name) ?? own?.get(plain) ?? (own && plain.includes("-") ? [...own].find(([other]) => plainName(other) === plain)?.[1] : undefined), here = said(declared.get(folder)); if (here !== undefined) return here;
  for (let at = folder; anywhere?.size; at = at.includes("/") ? at.slice(0, at.lastIndexOf("/")) : "") { const key = said(anywhere.get(at)); if (key !== undefined) return key; if (!at) break; } return null;
}
