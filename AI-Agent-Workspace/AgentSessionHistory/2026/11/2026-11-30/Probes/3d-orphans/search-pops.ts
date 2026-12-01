/**
 * Which pops the owner's page held: the link carries none, and their status line read 43 files shown where the link's
 * own state shows 3. Every set of up to three presses on a shell or on the opened directory's bubble, each press on one
 * the picture before it draws, is composed by `picture.ts`; those with 43 file spheres are printed with their shells.
 * The owner's picture names "engine/src · 18", "generator/src · 6" and "explorer/src · 24" and the chips of three
 * opened directories, "live-docs", "inspect" and "history". A probe of 2026-12-01, historical.
 *
 *   npx tsx --tsconfig ./tsconfig.base.json <this folder>/search-pops.ts
 */
import { loadGraph, picture, type Question } from "./picture";

const graph = loadGraph();
const base: Question = { pins: ["scripts/live-docs/generate.ts", "scripts/live-docs/inspect/resolve.ts", "scripts/live-docs/link/address.ts"],
  directories: ["packages/engine/src/live-docs/history"], hops: 0 };
type Pops = { popped: string[]; pinnedPopped: string[] };
const seen = new Set<string>();
let frontier: Pops[] = [{ popped: [], pinnedPopped: [] }];
let tried = 0;
for (let depth = 0; depth <= 3; depth++) {
  const next: Pops[] = [];
  for (const pops of frontier) {
    const key = JSON.stringify([[...pops.popped].sort(), [...pops.pinnedPopped].sort()]);
    if (seen.has(key)) continue;
    seen.add(key);
    tried++;
    const p = picture(graph, { ...base, ...pops });
    const files = p.spheres.filter(id => p.data.nodes.some(node => node.id === id && node.directoryPath === undefined && node.archetype !== "related-doc"));
    if (files.length === 43) console.log(`${key}: 43 files; shells ${p.held.shells.map(shell => `${shell.name} · ${shell.files.length}`).join(", ")}`);
    if (depth < 3) for (const shell of [...p.held.shells, ...p.held.pinned.shells]) {
      const pinned = p.held.pinned.shells.some(other => other.id === shell.id);
      next.push(pinned ? { popped: pops.popped, pinnedPopped: [...pops.pinnedPopped, shell.directory] } : { popped: [...pops.popped, shell.directory], pinnedPopped: pops.pinnedPopped });
    }
  }
  frontier = next;
}
console.log(`${tried} sets of pops composed.`);
