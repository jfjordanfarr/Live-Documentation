// Every name a C# or PowerShell file keeps with no line (a contract by name, the door a map of several scans can match),
// from each scan's stored form, for reading by hand: which are database objects, and which are words of a sentence.
// A kept name of a C# file is one of: a string of SQL's name no scan object matches, a route, a configuration key.
// Usage: npx tsx --tsconfig ./tsconfig.base.json kept-names.mts <runs folder> <out.json> <name>...
import fs from "node:fs";
import path from "node:path";
import { readScan } from "@live-documentation/stored-form";

const [runs, out, ...names] = process.argv.slice(2);
const result: Record<string, Array<{ file: string; name: string }>> = {};
for (const name of names) {
  const read = await readScan(new Uint8Array(fs.readFileSync(path.join(runs, name, "scan.fpk"))));
  if (!read.ok) throw new Error(`${name}: ${read.reason}`);
  const kept: Array<{ file: string; name: string }> = [];
  for (const file of read.value.files) {
    if (!/\.(?:cs|ps1|psm1)$/iu.test(file.codePath)) continue;
    for (const dependency of file.dependencies) {
      if (!dependency.link && dependency.qualifiers.includes("contract")) kept.push({ file: file.codePath, name: dependency.label });
    }
  }
  result[name] = kept;
  console.log(`${name}: ${kept.length} kept names`);
}
fs.writeFileSync(out, JSON.stringify(result, null, 1));
