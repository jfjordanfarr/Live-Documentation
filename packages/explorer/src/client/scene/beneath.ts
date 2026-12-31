/**
 * What a system stands on, all of it: each package it declares, how many of its files use that one by name, and every further
 * package that one brings along, as the lock file says. Also what it stands on that has a building of its own on the board.
 */
import type { LockFile } from "@live-documentation/engine/live-docs/lockFiles";

import { reachOf } from "./light";
import type { Beneath } from "./roots";

/** The package a declared name stands for in a lock file, asked from a folder: its own manifest's answer, or that of the nearest folder above it that has one. */
function keyIn(lock: LockFile, folder: string, name: string): string | null { for (let at = folder; ;) { const key = lock.declared.get(at)?.get(name); if (key !== undefined) return key; if (!at) break; at = at.includes("/") ? at.slice(0, at.lastIndexOf("/")) : ""; } const inside = [...lock.declared].filter(([where]) => !folder || where === folder || where.startsWith(`${folder}/`)); for (const [, own] of inside) { const key = own.get(name); if (key !== undefined) return key; } return null; }

/**
 * Each package stands below the files that use it, and reaches the higher the more there are, on one scale for every system;
 * one that is only declared, and used by no file that was read, is a stub at the edge. Bare names, such as `lodash/fp`,
 * count for the package they are of. What they bring along is told once, under whichever is the fewest steps away.
 */
export function beneath(labels: readonly string[], libraries: readonly { name: string; holds: (path: string) => boolean }[], own: readonly string[], edgesOf: (path: string) => readonly { label: string; to?: string }[], stand: ReadonlyMap<string, readonly [number, number]>, half: readonly number[], lock: LockFile | null, folder: string, placeOf: (path: string) => number | undefined): Beneath[] {
  const nameOf = (label: string): string => { const at = label.lastIndexOf("@"); return at > 0 ? label.slice(0, at) : label; }, names = [...new Set(labels.map(nameOf))], users = new Map([...names, ...libraries.map(({ name }) => name)].map(name => [name, new Set<string>()])), whole = new Set(labels.filter(label => label.includes("@", 1)));
  for (const path of own) for (const { label, to } of edgesOf(path)) { if (to !== undefined) { const library = libraries.find(({ holds }) => holds(to)); if (library) users.get(library.name)!.add(path); continue; } const name = label.split("/").slice(0, label.startsWith("@") ? 2 : 1).join("/"); if (!whole.has(name)) users.get(name)?.add(path); }
  const wide = 0.86, gap = Math.min(0.17, 1.25 / Math.sqrt(users.size + 1)) * Math.min(half[0], half[2]);
  const list = [...users.keys()].sort((a, b) => users.get(b)!.size - users.get(a)!.size || (a < b ? -1 : 1)).map((name, i): Beneath => { const by = [...users.get(name)!].flatMap(path => stand.has(path) ? [stand.get(path)!] : []), turn = i * 2.39996, edge = 0.62 + 0.24 * ((i * 0.618) % 1), used = users.get(name)!.size; return { name, used, x: by.length ? by.reduce((sum, p) => sum + p[0], 0) / by.length : Math.cos(turn) * half[0] * edge, z: by.length ? by.reduce((sum, p) => sum + p[1], 0) / by.length : Math.sin(turn) * half[2] * edge, by: [...users.get(name)!].flatMap(path => placeOf(path) ?? []), high: used ? 0.07 + 0.23 * reachOf(used) : 0.035, brings: null, below: [], ...(libraries.some(library => library.name === name) ? { own: true } : {}) }; });
  for (let round = 0; round < 120; round++) { for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j], dx = b.x - a.x || 0.01 * (i + 1), dz = b.z - a.z || 0.013 * (j + 1), d = Math.hypot(dx, dz); if (d >= gap) continue; const by = (gap - d) / d / 2; a.x -= dx * by; a.z -= dz * by; b.x += dx * by; b.z += dz * by; } for (const one of list) { one.x = Math.max(-wide * half[0], Math.min(wide * half[0], one.x)); one.z = Math.max(-wide * half[2], Math.min(wide * half[2], one.z)); } }
  if (!lock) return list;
  const seen = new Set<string>(), queue: { key: string; root: Beneath; at: number }[] = [], asks = (key: string): readonly string[] => lock.packages.get(key)?.brings ?? [];
  for (const root of list) { if (root.own) continue; const key = keyIn(lock, folder, root.name); if (!key) continue; root.version = lock.packages.get(key)?.version; const all = new Set([key]); for (const each of all) for (const next of asks(each)) all.add(next); root.brings = all.size - 1; seen.add(key); queue.push({ key, root, at: -1 }); }
  for (const { key, root, at } of queue) for (const next of asks(key)) if (!seen.has(next)) { seen.add(next); queue.push({ key: next, root, at: root.below.length }); const { name, version } = lock.packages.get(next) ?? { name: next, version: "" }; root.below.push([`${name}@${version}`, at]); }
  return list;
}
