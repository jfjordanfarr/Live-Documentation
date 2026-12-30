/**
 * @file whole.mts
 * @description Which folders are not one thing? Flow answered that with clouds of its own that cut across folders. Here the
 * same clouds, as the command line gives them, are held against what a folder's skin shows by itself: how much of what is in
 * it leads out (its holes), and whether it falls into parts that nothing ties (its lobes).
 * npx tsx whole.mts <explorer-data.json> <inspect --communities --json>
 */
import fs from "node:fs";
const [from, clouds] = process.argv.slice(2), files = JSON.parse(fs.readFileSync(from, "utf8")).graph.files as Record<string, { outbound?: string[] }>, said = JSON.parse(fs.readFileSync(clouds, "utf8")) as { mainComponent: { communities: { files: string[] }[] } };
const cloudOf = new Map(said.mainComponent.communities.flatMap((cloud, i) => cloud.files.map(file => [file, i] as const))), tied = new Map(Object.keys(files).map(path => [path, new Set<string>()]));
for (const [a, { outbound }] of Object.entries(files)) for (const b of outbound ?? []) if (a !== b && tied.has(b)) { tied.get(a)!.add(b); tied.get(b)!.add(a); }
interface Row { folder: string; count: number; clouds: number; most: number; out: number; parts: number; largest: number }
function rowsOf(within: (file: string) => string[], least: number): Row[] {
  const folders = new Map<string, string[]>(); for (const file of cloudOf.keys()) for (const folder of within(file)) (folders.get(folder) ?? folders.set(folder, []).get(folder)!).push(file);
  return [...folders].filter(([, list]) => list.length >= least).map(([folder, list]) => {
    const inside = new Set(list), counts = new Map<number, number>(); for (const file of list) counts.set(cloudOf.get(file)!, (counts.get(cloudOf.get(file)!) ?? 0) + 1);
    let inner = 0, outer = 0; for (const file of list) for (const other of tied.get(file)!) if (inside.has(other)) inner += 0.5; else outer++;
    const left = new Set(list), sizes: number[] = []; while (left.size) { const [first] = left, queue = [first]; left.delete(first); let size = 0; while (queue.length) { const file = queue.pop()!; size++; for (const other of tied.get(file)!) if (left.delete(other)) queue.push(other); } sizes.push(size); }
    return { folder, count: list.length, clouds: counts.size, most: Math.max(...counts.values()) / list.length, out: outer / (inner + outer), parts: sizes.length, largest: Math.max(...sizes) / list.length };
  });
}
/** How often, of one folder that is split and one that is whole, the measure is the higher in the split one: 50% is a coin. */
const tells = (rows: Row[], split: (row: Row) => boolean, measure: (row: Row) => number): string => { const a = rows.filter(split), b = rows.filter(row => !split(row)); let won = 0; for (const x of a) for (const y of b) won += measure(x) > measure(y) ? 1 : measure(x) === measure(y) ? 0.5 : 0; return `${(100 * won / Math.max(1, a.length * b.length)).toFixed(0)}%`; };
const up = (file: string): string[] => { const parts = file.split("/").slice(0, -1); return parts.map((_, i) => parts.slice(0, i + 1).join("/")); };
for (const [name, rows] of [["a folder's own files", rowsOf(file => [file.split("/").slice(0, -1).join("/")], 2)], ["a folder with all below it", rowsOf(up, 4)]] as const) {
  const split = (row: Row): boolean => row.clouds > 1, badly = (row: Row): boolean => row.most < 0.75;
  console.log(`${name}: ${rows.length} folders, ${rows.filter(split).length} over several clouds, ${rows.filter(badly).length} with less than three quarters in one`);
  for (const [what, of] of [["over several", split], ["less than 3/4 in one", badly]] as const) console.log("  told by, for", what.padEnd(22), "share of ties that leave", tells(rows, of, row => row.out), "| parts nothing ties", tells(rows, of, row => 1 - row.largest), "| either, summed", tells(rows, of, row => row.out + 1 - row.largest), "| number of files", tells(rows, of, row => row.count));
  for (const row of [...rows].filter(row => row.count >= 6).sort((a, b) => a.most - b.most).slice(0, 8)) console.log("   ", (100 * row.most).toFixed(0).padStart(3) + "% in one cloud", String(row.clouds).padStart(2), "clouds |", (100 * row.out).toFixed(0).padStart(3) + "% of ties leave |", String(row.parts).padStart(3), "parts, largest", (100 * row.largest).toFixed(0) + "% |", String(row.count).padStart(4), row.folder);
}
