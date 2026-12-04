// What a scan holds for the files a path matches: each file's symbols and its dependency lines, as the stored form
// carries them. Used by the designer-file probe of 2026-12-04 to read what the readers draw from and to designer files,
// and the trail from a caller through generated code to a designer file to the database.
// Usage: npx tsx --tsconfig ./tsconfig.base.json lines.mts <scan.fpk> <regular expression over code paths> [--into] [--summary]
//   --summary gives one line per file: its symbols, its lines and the scripts they reach, the names it keeps.
//   --into also lists, for each matched file, the files whose lines link to it.
import fs from "node:fs";
import { readScan } from "@live-documentation/stored-form";

const [scanPath, pattern, ...flags] = process.argv.slice(2);
const read = await readScan(new Uint8Array(fs.readFileSync(scanPath)));
if (!read.ok) throw new Error(read.reason);
const matcher = new RegExp(pattern, "iu");
const resolveLink = (from: string, link: string): string => {
  const folder = from.includes("/") ? from.slice(0, from.lastIndexOf("/")).split("/") : [];
  for (const segment of decodeURI(link.replace(/#.*$/u, "")).replace(/\.md$/u, "").split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") folder.pop();
    else folder.push(segment);
  }
  return folder.join("/");
};
for (const file of read.value.files) {
  if (!matcher.test(file.codePath)) continue;
  if (flags.includes("--summary")) {
    const lines = file.dependencies.filter((dependency) => dependency.link);
    const scripts = new Set(lines.map((dependency) => resolveLink(file.codePath, dependency.link!)));
    console.log(`${file.codePath} | ${file.symbols.length} symbols | ${lines.length} lines to ${scripts.size} scripts | ${file.dependencies.length - lines.length} names kept`);
    continue;
  }
  console.log(`\n## ${file.codePath}`);
  console.log(`  symbols (${file.symbols.length}): ${file.symbols.slice(0, 60).map((symbol) => `${symbol.name} [${symbol.kind}]`).join(", ")}${file.symbols.length > 60 ? ", …" : ""}`);
  for (const dependency of file.dependencies) {
    const target = dependency.link ? resolveLink(file.codePath, dependency.link) : "";
    console.log(`  -> ${dependency.label}${target ? ` = ${target}${dependency.link!.includes("#") ? dependency.link!.slice(dependency.link!.indexOf("#")) : ""}` : ""}${dependency.qualifiers.length ? ` (${dependency.qualifiers.join(", ")})` : ""}`);
  }
  if (flags.includes("--into")) {
    for (const other of read.value.files) {
      for (const dependency of other.dependencies) {
        if (dependency.link && resolveLink(other.codePath, dependency.link) === file.codePath) console.log(`  <- ${other.codePath} (${dependency.label}${dependency.qualifiers.length ? `, ${dependency.qualifiers.join(", ")}` : ""})`);
      }
    }
  }
}
