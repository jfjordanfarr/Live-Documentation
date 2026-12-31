/**
 * Holds the C and C++ reader against what the linker says (linker-says.mjs), file by file: which uses between two compiled
 * sources both have, which only the linker, which only the reader.
 *
 *   npx tsx --tsconfig tsconfig.base.json against-the-linker.mts <scan.fpk> <linker.json> [folder the linker's paths start from] [how many to name]
 */
import { readFileSync } from "node:fs";
import { graphOf, readScan } from "@live-documentation/stored-form";
const [scan, said, prefix = "", most = "0"] = process.argv.slice(2), read = await readScan(new Uint8Array(readFileSync(scan))); if (!read.ok) throw new Error(read.reason);
const { files } = graphOf(read.value), { compiled, uses } = JSON.parse(readFileSync(said, "utf8")) as { compiled: string[]; uses: Record<string, Record<string, string[]>> }, at = (file: string): string => prefix + file, known = new Set(compiled.map(at));
let both = 0; const missing: string[] = [], extra: string[] = [];
for (const file of compiled) { const drawn = new Set((files[at(file)]?.outbound ?? []).filter(to => known.has(to) && to !== at(file))), real = new Map(Object.entries(uses[file] ?? {}).map(([to, names]) => [at(to), names])); real.delete(at(file));
  for (const [to, names] of real) if (drawn.has(to)) both++; else missing.push(`${file} -> ${to.slice(prefix.length)} by ${names.slice(0, 4).join(", ")}`); for (const to of drawn) if (!real.has(to)) extra.push(`${file} -> ${to.slice(prefix.length)} by ${files[at(file)].edges.filter(edge => edge.to === to).map(edge => edge.toSymbol ?? edge.label).slice(0, 4).join(", ")}`); }
console.log(`${scan.split("/").at(-1)}: ${both} in common, ${missing.length} only the linker's, ${extra.length} only the reader's: ${(both / (both + missing.length) * 100).toFixed(1)}% found, ${(both / (both + extra.length) * 100).toFixed(1)}% right`);
for (const [what, list] of [["only the linker", missing], ["only the reader", extra]] as const) for (const line of list.filter((_, i) => i % Math.ceil(list.length / (Number(most) || 1)) === 0).slice(0, Number(most))) console.log(`  ${what}: ${line}`);
