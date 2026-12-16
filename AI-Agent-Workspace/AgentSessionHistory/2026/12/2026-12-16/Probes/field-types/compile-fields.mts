/**
 * Runs the probe's copy of the C# compiler program over a folder and writes how the compiler binds every type a
 * declaration's signature writes, a field's, property's, indexer's and event's own type among them.
 *
 * The copy is `scripts/oracle/csharp-compiler.cs` with `compiler-fields.patch` applied; the projects' references are
 * read as `oracle:csharp` reads them (MSBuild's evaluation, or the project's XML where MSBuild cannot evaluate it).
 *
 * Usage: npx tsx --tsconfig ./tsconfig.base.json compile-fields.mts <patched-compiler.cs> <folder> <out.json>
 */
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import path from "node:path";
import process from "node:process";

import { folderFiles } from "../../../../../../../scripts/oracle/powershell-compare";
import { msbuildProjectReferences } from "../../../../../../../scripts/oracle/scip-edges";

const [compiler, folder, out] = process.argv.slice(2);
if (!compiler || !folder || !out) {
  console.error("Usage: compile-fields.mts <patched-compiler.cs> <folder> <out.json>");
  process.exit(2);
}
const NOT_SOURCE = /(?:^|\/)(?:bin|obj|node_modules|expected)\//u;
const references: Record<string, string[] | null> = {};
for (const project of folderFiles(folder).filter((file) => file.toLowerCase().endsWith(".csproj") && !NOT_SOURCE.test(file))) {
  try {
    references[project] = msbuildProjectReferences(path.join(folder, project)).map((full) => path.relative(folder, full).split(path.sep).join("/"));
  } catch (error) {
    if (!(error instanceof Error) || !error.message.startsWith("MSBuild could not evaluate")) throw error;
    references[project] = null;
  }
}
const started = Date.now();
const run = spawnSync("dotnet", ["run", compiler, "--", folder, "--signatures"], {
  input: JSON.stringify({ references }),
  encoding: "utf8",
  maxBuffer: 2 * 1024 * 1024 * 1024,
  env: { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: "1", DOTNET_NOLOGO: "1" }
});
if (run.error) throw new Error(`dotnet could not be run: ${run.error.message}`);
if (run.status !== 0) throw new Error(`dotnet exited with ${run.status}:\n${run.stdout.slice(0, 2000)}\n${run.stderr.slice(0, 4000)}`);
const record = JSON.parse(run.stdout) as { tool: string; projects: Array<{ readBy: string }>; files: number; names: number; bound: number; signatures: unknown[] };
fs.writeFileSync(out, JSON.stringify({ tool: record.tool, projects: record.projects, files: record.files, names: record.names, bound: record.bound, signatures: record.signatures }));
console.log(`${record.tool}: ${record.files} C# files, ${record.projects.length} projects (${record.projects.filter((project) => project.readBy === "xml").length} read from XML), ${record.bound} of ${record.names} names bound, ${record.signatures.length} signature types, ${((Date.now() - started) / 1000).toFixed(0)} s`);
