// Section 12's second position on the three procedure oracles: for each hand-read call, whether either position joins
// it from the calling file. The first position (`literal-design.mts`'s literal places) joins a call on its own line.
// The second, a string constant whose whole value is the procedure's name, draws its line from the file that declares
// the constant: a call joins from its own file only when that file declares it. For a call whose constant another file
// declares, it says which file and whether the reader already draws a C# line from the calling file to it.
// Usage: npx tsx constant-position-score.mts <design.json> <expectations folder> <runs folder of the reader now> <out.json>
import fs from "node:fs";
import path from "node:path";
import { readScan } from "@live-documentation/stored-form";

const [designFile, expectations, runs, out] = process.argv.slice(2);
const design = JSON.parse(fs.readFileSync(designFile, "utf8")) as Record<string, { found: Array<{ file: string; line: number; form: string; name: string; binds: string[] }> }>;

function resolveLink(from: string, link: string): string {
  const folder = from.includes("/") ? from.slice(0, from.lastIndexOf("/")).split("/") : [];
  for (const segment of decodeURI(link.replace(/#.*$/u, "")).replace(/\.md$/u, "").split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") folder.pop();
    else folder.push(segment);
  }
  return folder.join("/");
}

const report: Record<string, unknown> = {};
for (const corpus of ["bugnet", "appleseed", "subtext"]) {
  const oracle = JSON.parse(fs.readFileSync(path.join(expectations, `${corpus}.procedures.json`), "utf8")) as { sample: Array<{ id: string; file: string; line: number; expression: string; truth: { kind: string; definedAt: Array<{ file: string }> } }> };
  const read = await readScan(new Uint8Array(fs.readFileSync(path.join(runs, corpus, "scan.fpk"))));
  if (!read.ok) throw new Error(read.reason);
  const reaches = new Map<string, Set<string>>();
  for (const file of read.value.files) reaches.set(file.codePath, new Set(file.dependencies.filter((d) => d.link).map((d) => resolveLink(file.codePath, d.link!))));
  const found = design[corpus]?.found ?? [];
  const constants = found.filter((place) => place.form.startsWith("constant "));
  const counts = { calls: 0, joinedByLiteral: 0, joinedByConstantInOwnFile: 0, constantElsewhere: 0, constantElsewhereReached: 0, neither: 0 };
  const elsewhere: string[] = [];
  for (const s of oracle.sample.filter((x) => x.truth.kind === "call" && x.truth.definedAt.length)) {
    counts.calls++;
    const scripts = new Set(s.truth.definedAt.map((d) => d.file));
    const bindsTruth = (place: { binds: string[] }) => place.binds.some((b) => scripts.has(b.split("\t")[0]));
    if (found.some((place) => !place.form.startsWith("constant ") && place.file === s.file && place.line === s.line && bindsTruth(place))) { counts.joinedByLiteral++; continue; }
    // The constant the call passes, by the name written at the call: its last identifier.
    const written = /([A-Za-z_]\w*)\s*$/u.exec(s.expression)?.[1];
    const declared = constants.filter((place) => place.form.replace(/^constant /u, "").replace(/ \(.*\)$/u, "") === written && bindsTruth(place));
    if (declared.some((place) => place.file === s.file)) { counts.joinedByConstantInOwnFile++; continue; }
    if (declared.length) {
      counts.constantElsewhere++;
      const reached = declared.some((place) => reaches.get(s.file)?.has(place.file));
      if (reached) counts.constantElsewhereReached++;
      elsewhere.push(`${s.id} ${s.file} -> ${[...new Set(declared.map((place) => place.file))].join(", ")} (${reached ? "reached by a C# line" : "not reached"})`);
      continue;
    }
    counts.neither++;
  }
  report[corpus] = { counts, elsewhere };
  console.log(corpus, JSON.stringify(counts));
}
fs.writeFileSync(out, JSON.stringify(report, null, 1));
