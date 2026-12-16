/**
 * Grades the signature types a scan of C# resolved against the C# compiler's binding of the same places.
 *
 * The scan's side is the rows a patched copy of the engine recorded (`reader-and-composer.patch`, `sink-preload.cjs`):
 * `kept` is what a row's signature stores today (a base list, a constraint, a method's return and parameters, generic
 * arguments among them) and `property` is the type a field, property, indexer or event of its own writes, which the
 * shipped reader does not read. The compiler's side is `compile-fields.mts`: Roslyn's binding of every such type where
 * it is written, with each declaration's file and line.
 *
 * The compilation has the folder's sources only: no framework and no binary references. A name it leaves unbound is
 * therefore not proof of anything, and is counted apart rather than as right or wrong.
 *
 * Usage: npx tsx --tsconfig ./tsconfig.base.json csharp-grade.mts <rows.json> <scan.fpk> <compiler.json> <out.json>
 */
import * as fs from "node:fs";
import process from "node:process";

import { graphOf, readScan } from "@live-documentation/stored-form";

interface RecordedType { name: string; to?: string; toSymbol?: string }
const GROUPS = ["kept", "property"] as const;
type Group = typeof GROUPS[number];
type RecordedRow = { file: string; name: string; slug?: string; kind?: string; line?: number } & Record<Group, RecordedType[]>;
interface Binding { from: string; line: number; place: string; written: string; outcome: string; files: string[]; declarations: Array<{ file: string; line: number }> }

const [rowsFile, scanFile, compilerFile, outFile] = process.argv.slice(2);
if (!rowsFile || !scanFile || !compilerFile || !outFile) {
  console.error("Usage: csharp-grade.mts <rows.json> <scan.fpk> <compiler.json> <out.json>");
  process.exit(2);
}

type Verdict = "confirmed row" | "confirmed file" | "wrong file" | "linked, compiler binds a type parameter" | "linked, compiler does not bind" | "unlinked, compiler does not bind either" | "unlinked, a type parameter" | "missed" | "not seen by the oracle";
const VERDICTS: Verdict[] = ["confirmed row", "confirmed file", "wrong file", "linked, compiler binds a type parameter", "linked, compiler does not bind", "unlinked, compiler does not bind either", "unlinked, a type parameter", "missed", "not seen by the oracle"];

async function main(): Promise<void> {
  const rows = (JSON.parse(fs.readFileSync(rowsFile, "utf8")) as RecordedRow[]).filter((row) => row.file.toLowerCase().endsWith(".cs"));
  const read = await readScan(new Uint8Array(fs.readFileSync(scanFile)));
  if (!read.ok) throw new Error(`cannot read ${scanFile}`);
  const graph = graphOf(read.value);
  const compiler = JSON.parse(fs.readFileSync(compilerFile, "utf8")) as { tool: string; files: number; projects: Array<{ readBy: string }>; signatures: Binding[] };

  /** file \0 line \0 own-or-signature \0 written name → every binding of it there. */
  const bindings = new Map<string, Binding[]>();
  for (const binding of compiler.signatures) {
    const key = `${binding.from}\0${binding.line}\0${binding.place === "own" ? "own" : "signature"}\0${binding.written}`;
    bindings.set(key, [...(bindings.get(key) ?? []), binding]);
  }
  const lineOfRow = (file: string, slug: string | undefined): number | undefined =>
    slug === undefined ? undefined : graph.files[file]?.symbols.find((symbol) => symbol.slug === slug)?.sourceLine;

  const tally = Object.fromEntries(GROUPS.map((group) => [group, {
    rows: 0, references: 0, crossFile: 0, sameFile: 0, unlinked: 0,
    verdicts: Object.fromEntries(VERDICTS.map((verdict) => [verdict, 0])) as Record<Verdict, number>,
    crossFileVerdicts: Object.fromEntries(VERDICTS.map((verdict) => [verdict, 0])) as Record<Verdict, number>,
    wires: 0, wiresBeyondKept: 0, wiresBeyondEveryRowEdge: 0, filePairsNotInScan: 0, rowsGainingAWire: 0
  }])) as Record<Group, { rows: number; references: number; crossFile: number; sameFile: number; unlinked: number; verdicts: Record<Verdict, number>; crossFileVerdicts: Record<Verdict, number>; wires: number; wiresBeyondKept: number; wiresBeyondEveryRowEdge: number; filePairsNotInScan: number; rowsGainingAWire: number }>;
  const disagreements: Array<{ group: Group; verdict: Verdict; file: string; row: string; line?: number; name: string; ours?: string; compiler?: { outcome: string[]; declarations: Array<{ file: string; line: number }> } }> = [];
  const newPairs = new Set<string>();
  let rowEdgeWires = 0;
  const kindsGaining: Record<string, number> = {};

  for (const row of rows) {
    const edges = (graph.files[row.file]?.edges ?? []).filter((edge) => edge.from === row.slug && edge.to !== undefined && edge.to !== row.file);
    const edgeWires = new Set(edges.map((edge) => `${edge.to}#${edge.toSymbol ?? ""}`));
    rowEdgeWires += edgeWires.size;
    const wireOf = (type: RecordedType): string => `${type.to}#${type.toSymbol ?? ""}`;
    const keptWires = new Set(row.kept.filter((type) => type.to && type.to !== row.file).map(wireOf));
    for (const group of GROUPS) {
      const counts = tally[group];
      if (row[group].length > 0) counts.rows++;
      const wires = new Set<string>();
      for (const type of row[group]) {
        counts.references++;
        const found = bindings.get(`${row.file}\0${row.line}\0${group === "property" ? "own" : "signature"}\0${type.name}`);
        const cross = type.to !== undefined && type.to !== row.file;
        if (type.to === undefined) counts.unlinked++; else if (cross) counts.crossFile++; else counts.sameFile++;
        const declarations = found?.flatMap((binding) => binding.declarations) ?? [];
        const typeParameter = found?.every((binding) => binding.outcome === "type parameter") ?? false;
        let verdict: Verdict;
        if (!found) verdict = "not seen by the oracle";
        else if (type.to === undefined) verdict = declarations.length > 0 ? "missed" : typeParameter ? "unlinked, a type parameter" : "unlinked, compiler does not bind either";
        else if (typeParameter) verdict = "linked, compiler binds a type parameter";
        else if (declarations.length === 0) verdict = "linked, compiler does not bind";
        else if (!declarations.some((declared) => declared.file === type.to)) verdict = "wrong file";
        else {
          const line = lineOfRow(type.to, type.toSymbol);
          verdict = line !== undefined && declarations.some((declared) => declared.file === type.to && declared.line === line) ? "confirmed row" : "confirmed file";
        }
        counts.verdicts[verdict]++;
        if (cross) counts.crossFileVerdicts[verdict]++;
        if (verdict === "wrong file" || verdict === "missed" || verdict === "confirmed file" || verdict === "linked, compiler binds a type parameter" || verdict === "not seen by the oracle") {
          disagreements.push({ group, verdict, file: row.file, row: row.name, line: row.line, name: type.name, ...(type.to ? { ours: wireOf(type) } : {}), ...(found ? { compiler: { outcome: [...new Set(found.map((binding) => binding.outcome))], declarations: declarations.slice(0, 4) } } : {}) });
        }
        if (cross) wires.add(wireOf(type));
      }
      counts.wires += wires.size;
      let gained = false;
      for (const wire of wires) {
        if (!keptWires.has(wire)) counts.wiresBeyondKept++;
        if (!keptWires.has(wire) && !edgeWires.has(wire)) { counts.wiresBeyondEveryRowEdge++; gained = true; }
        const to = wire.slice(0, wire.indexOf("#"));
        if (!(graph.files[row.file]?.outbound ?? []).includes(to)) { counts.filePairsNotInScan++; if (group === "property") newPairs.add(`${row.file} -> ${to}`); }
      }
      if (gained) { counts.rowsGainingAWire++; if (group === "property") kindsGaining[row.kind ?? "?"] = (kindsGaining[row.kind ?? "?"] ?? 0) + 1; }
    }
  }

  // The compiler's side: every own type of a field, property, indexer or event that binds to another file of the folder, and whether the scan's row for it exists and reads it.
  const rowAt = new Set(rows.map((row) => `${row.file}\0${row.line}`));
  const scanRowAt = new Set(Object.values(graph.files).flatMap((file) => file.symbols.map((symbol) => `${file.codePath}\0${symbol.sourceLine}`)));
  const compilerSide = { ownTypes: 0, ownBoundInFolder: 0, ownBoundToAnotherFile: 0, ofThoseOnARowOfTheScan: 0, ofThoseReadByThePatch: 0, ofThoseOnNoRow: 0 };
  for (const binding of compiler.signatures) {
    if (binding.place !== "own") continue;
    compilerSide.ownTypes++;
    if (binding.declarations.length === 0) continue;
    compilerSide.ownBoundInFolder++;
    if (!binding.declarations.some((declared) => declared.file !== binding.from)) continue;
    compilerSide.ownBoundToAnotherFile++;
    if (scanRowAt.has(`${binding.from}\0${binding.line}`)) {
      compilerSide.ofThoseOnARowOfTheScan++;
      if (rowAt.has(`${binding.from}\0${binding.line}`)) compilerSide.ofThoseReadByThePatch++;
    } else compilerSide.ofThoseOnNoRow++;
  }

  const result = { scan: scanFile, tool: compiler.tool, compilerFiles: compiler.files, projects: compiler.projects.length, projectsReadFromXml: compiler.projects.filter((project) => project.readBy === "xml").length, scanFiles: Object.keys(graph.files).length, csharpRowsRecorded: rows.length, rowEdgeWires, groups: tally, kindsGaining, filePairsThePropertyWiresWouldAdd: [...newPairs].sort(), compilerSide, disagreements };
  fs.writeFileSync(outFile, `${JSON.stringify(result, null, 1)}\n`);
  console.log(`${compiler.tool}: ${compiler.files} C# files, ${result.projects} projects (${result.projectsReadFromXml} read from XML); ${rows.length} C# rows with a signature type; ${rowEdgeWires} row-to-row wires across files of every kind today from those rows`);
  for (const group of GROUPS) {
    const counts = tally[group];
    console.log(`\n${group}: ${counts.references} references on ${counts.rows} rows — ${counts.crossFile} to another file, ${counts.sameFile} within the file, ${counts.unlinked} unlinked`);
    console.log(`  all:        ${VERDICTS.map((verdict) => `${verdict} ${counts.verdicts[verdict]}`).join(" · ")}`);
    console.log(`  cross-file: ${VERDICTS.map((verdict) => `${verdict} ${counts.crossFileVerdicts[verdict]}`).join(" · ")}`);
    console.log(`  row-to-row wires across files: ${counts.wires}; not a kept signature wire: ${counts.wiresBeyondKept}; not any row-level edge of the scan: ${counts.wiresBeyondEveryRowEdge} (on ${counts.rowsGainingAWire} rows); file pairs the scan does not already join: ${counts.filePairsNotInScan}`);
  }
  console.log(`\nrows gaining a wire, by kind: ${JSON.stringify(kindsGaining)}`);
  console.log(`compiler: ${compilerSide.ownTypes} own types written; ${compilerSide.ownBoundInFolder} bound inside the folder; ${compilerSide.ownBoundToAnotherFile} to another file — ${compilerSide.ofThoseOnARowOfTheScan} on a row of the scan (${compilerSide.ofThoseReadByThePatch} read by the patch), ${compilerSide.ofThoseOnNoRow} on a member with no row`);
}

main().catch((error: unknown) => { console.error(error); process.exit(1); });
