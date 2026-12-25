/**
 * What a price on passing through others' folders does to where the cards stand, over many pictures: how many fewer lines
 * pass between two columns through a folder that holds neither of their ends, and what the other forces pay. It needs
 * `roads.patch`, which gives the layout that price.
 *
 *   npx tsx --tsconfig tsconfig.base.json <this file> <held files, 1 to 4> <scan.fpk> ...
 */
import { layoutHeld, WEIGHTS, type HeldWeights } from "../../../../../../../packages/explorer/src/client/views/localView/held-layout";
import { explorerGraphOf } from "../../../../../../../packages/explorer/src/shared/graph";
import { readStoredFormGraph } from "../../../../../../../scripts/live-documentation/storedFormCli";
import { pictureOf } from "../layout-forces/contest.mts";
const [many, ...scans] = process.argv.slice(2), each = Math.ceil(60 / scans.length);
const PRICES: Record<string, HeldWeights> = Object.fromEntries([0, 100, 200, 400, 800].map(through => [`road ${through}`, { ...WEIGHTS, roadWidth: 2, through } as HeldWeights]));
const found = Object.fromEntries(Object.keys(PRICES).map(name => [name, [] as number[][]]));
for (const scan of scans) {
  const graph = explorerGraphOf((await readStoredFormGraph(scan)).graph), files = graph.nodes.filter(node => (node.publicSymbols?.length ?? 0) > 0 && node.dependents.length + node.dependencies.length > 3);
  const users = new Map(files.map(node => [node.id, new Set([...node.dependencies, ...node.dependents].map(id => typeof id === "string" ? id : (id as { id?: string; target?: string }).id ?? ""))]));
  for (let index = 0; index < each; index++) {
    const held = [files[Math.floor(index * files.length / each)].id];
    while (held.length < Number(many)) { const next = [...users.get(held.at(-1)!) ?? []].find(id => users.has(id) && !held.includes(id)); if (!next) break; held.push(next); }
    if (held.length < Number(many)) continue;
    const { cards, lines } = pictureOf(graph, held), first = new Map<string, { left: number; top: number }>();
    for (const [name, weights] of Object.entries(PRICES)) {
      const from = performance.now(), { places, folders } = layoutHeld(cards, lines, [], null, { weights }), ms = performance.now() - from;
      const y = (id: string, row: number): number => places.get(id)!.top + row * 24, climb = lines.reduce((sum, { from, at, to, on }) => sum + Math.abs(y(from, at) - y(to, on)), 0);
      const count = new Map<string, number>(); for (const { from, to } of lines) for (const id of [from, to]) if (held.includes(id)) count.set(id, (count.get(id) ?? 0) + 1);
      const stretches = new Map<string, Array<[number, number]>>();
      for (const { from, at, to, on } of lines) { if (places.get(from)!.left >= places.get(to)!.left) continue; const of = [from, to].filter(id => held.includes(id)).sort((a, b) => count.get(b)! - count.get(a)!)[0], key = `${of}${of === from}`, a = y(from, at), b = y(to, on); (stretches.get(key) ?? stretches.set(key, []).get(key)!).push([Math.min(a, b), Math.max(a, b)]); }
      // Lines that pass, between two columns, through a folder that holds neither end.
      let road = 0; const hit = new Set<string>();
      for (const [n, { from, at, to, on }] of lines.entries()) { const left = places.get(from)!, right = places.get(to)!; if (left.left >= right.left) continue; const y0 = y(from, at), y1 = y(to, on);
        if (right.left - left.left > 440) continue;
        for (const folder of folders) { if (folder.holds.includes(from) || folder.holds.includes(to)) continue; const p = folder.segments.find(one => Math.abs(one.right - (left.left + 288)) < 60), q = folder.segments.find(one => Math.abs(one.left - right.left) < 60); if (!p || !q || p === q) continue; const top = Math.max(p.top, q.top), bottom = Math.min(p.bottom, q.bottom); if (Math.min(y0, y1) < top && Math.max(y0, y1) > bottom) { road++; hit.add(String(n)); } } }
      let crossings = 0; for (const [i, a] of lines.entries()) for (const b of lines.slice(i + 1)) if (places.get(a.from)!.left === places.get(b.from)!.left && places.get(a.to)!.left === places.get(b.to)!.left && (y(a.from, a.at) - y(b.from, b.at)) * (y(a.to, a.on) - y(b.to, b.on)) < 0) crossings++;
      let moved = 0; for (const [id, at] of places) { const was = first.get(id); if (!was) first.set(id, { left: at.left, top: at.top }); else if (Math.abs(was.top - at.top) > 1 || was.left !== at.left) moved++; }
      found[name].push([climb, road, crossings, folders[0].height, moved ? 1 : 0, ms, folders.reduce((sum, { segments }) => sum + segments.slice(1).filter((one, at) => one.top !== segments[at].top).length + segments.slice(1).filter((one, at) => one.bottom !== segments[at].bottom).length, 0)]);
    }
  }
}
const mean = (all: number[]): number => all.reduce((a, b) => a + b, 0) / all.length, base = found["road 0"], of = (all: number[][], at: number): string => `${(100 * (mean(all.map(one => one[at])) / mean(base.map(one => one[at])) - 1)).toFixed(1).padStart(5)}%`;
console.log(`${base.length} pictures, ${many} held; ${mean(base.map(one => one[1])).toFixed(1)} times a line passes through a stranger's folder`);
for (const [name, all] of Object.entries(found)) console.log(name.replace("road", "price").padEnd(10), "through", of(all, 1), " climb", of(all, 0), " crossings", of(all, 2), " height", of(all, 3), ` pictures that change ${(100 * mean(all.map(one => one[4]))).toFixed(0)}%`, ` steps ${mean(all.map(one => one[6])).toFixed(2)}`, ` ms ${mean(all.map(one => one[5])).toFixed(0)}`);
