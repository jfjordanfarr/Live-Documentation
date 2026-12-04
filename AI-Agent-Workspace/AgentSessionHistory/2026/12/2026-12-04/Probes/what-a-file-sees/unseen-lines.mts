/**
 * The lines a scan draws from a file to a C# file its project cannot see, held to the C# compiler.
 *
 * What a project sees is read here by plain text, nothing of the product's reach: its own folder's project (the nearest
 * folder above with a `.csproj`), its `<ProjectReference>`s (comments taken out, each resolved from its folder without
 * regard to case), a `<Reference>` whose `<HintPath>` names the file another project builds (its `OutDir`, else its
 * `OutputPath`, joined with its assembly's file name; the record of 2026-12-04, Probes/shared-bin), and, for an
 * SDK-style project, what its project references reach. The compiler (`scripts/oracle/csharp-compiler.cs`, Roslyn, one
 * compilation a project, each given the compilations it references; never built, never run) is given exactly those
 * references and binds every simple name. A file no project holds is compiled with every other such file, as the
 * compiler program does.
 *
 * Each line of the scan from a file to a `.cs` file that the from-file's project cannot see is put in one cause:
 *   no-project         the from-file is in no project
 *   target-no-project  the target is in no project and the from-file is in one
 *   not-code           the from-file is no C# file (a configuration file, a page, a designer file of another kind)
 *   namesake           the compiler binds the line's name, from the same file, to a declaration of that name in another
 *                      file: the one the project sees
 *   unbound            the compiler binds the line's name, from that file, to nothing of the folder (a local, a member, a
 *                      framework type, or the name of something the project cannot see at all)
 * and the lines the compiler draws too (it should draw none of these) are counted as `compiler-agrees`.
 *
 *   npx tsx --tsconfig ./tsconfig.base.json unseen-lines.mts <folder> <scan.fpk> [--compiler <record.json>] [--sample n] [--seed s] [--rows]
 *
 * Without --compiler the compiler is run (dotnet on the path; Microsoft.CodeAnalysis.CSharp 4.12 from the package
 * cache) and its record written beside the scan as `<scan>.compiler.json`. 2026-12-04, builder bin. Run from the
 * repository root.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = path.resolve(import.meta.dirname, "../../../../../../..");
const { readScan } = await import(pathToFileURL(path.join(REPO, "packages/stored-form/src/storedForm.ts")).href);
const { resolveDocLink } = await import(pathToFileURL(path.join(REPO, "scripts/real-repositories/expectations.ts")).href);

const [folderArg, fpk] = process.argv.slice(2);
const option = (name: string): string | undefined => (process.argv.includes(`--${name}`) ? process.argv[process.argv.indexOf(`--${name}`) + 1] : undefined);
const root = path.resolve(folderArg);
let seed = Number(option("seed") ?? 20261204) >>> 0;
const random = (): number => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// The compiler program passes over these, so the measurement does too.
const skipped = (rel: string): boolean => /(?:^|\/)(?:\.git|\.live-documentation|obj|bin|node_modules|expected)\//u.test(`${rel}`);
const files: string[] = [];
(function walk(dir: string): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { if (entry.name !== ".git") walk(full); }
    else if (entry.isFile()) files.push(path.relative(root, full).split(path.sep).join("/"));
  }
})(root);
const folded = new Map(files.map((file) => [file.toLowerCase(), file]));
const dirOf = (file: string): string => (file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : "");
const noComments = (text: string): string => text.replace(/<!--[\s\S]*?-->/gu, " ");
function resolveText(folder: string, written: string): string | undefined {
  const slashed = written.replace(/%([0-9a-f]{2})/giu, (_, hex: string) => String.fromCharCode(parseInt(hex, 16))).trim().replace(/\\/gu, "/");
  if (!slashed || slashed.includes("$(") || slashed.startsWith("/") || /^[A-Za-z]:/u.test(slashed)) return undefined;
  return path.posix.normalize(path.posix.join(folder || ".", slashed)).replace(/\/$/u, "");
}

const projectFiles = files.filter((file) => file.toLowerCase().endsWith(".csproj") && !skipped(file));
const projectDirs = new Set(projectFiles.map(dirOf));
const projectOf = (file: string): string | undefined => {
  for (let dir = dirOf(file); ; dir = dirOf(dir)) {
    if (projectDirs.has(dir)) return dir;
    if (dir === "") return undefined;
  }
};
type Project = { file: string; dir: string; sdk: boolean; projectRefs: string[]; hints: string[]; builds: string[] };
const projects: Project[] = projectFiles.map((file) => {
  const text = noComments(fs.readFileSync(path.join(root, file), "utf8"));
  const dir = dirOf(file);
  const last = (name: string): string | undefined => [...text.matchAll(new RegExp(`<${name}\\b[^>]*>([^<]*)</${name}>`, "giu"))].pop()?.[1].trim();
  const sdk = /<Project\b[^>]*\bSdk\s*=/iu.test(text) || /<Sdk\b[^>]*\bName\s*=/iu.test(text) || /<Import\b[^>]*\bSdk\s*=/iu.test(text);
  const projectRefs = [...text.matchAll(/<ProjectReference\b[^>]*\bInclude\s*=\s*"([^"]+)"/giu)]
    .map((match) => resolveText(dir, match[1])).filter((at): at is string => at !== undefined).map((at) => folded.get(at.toLowerCase())).filter((at): at is string => at !== undefined);
  const hints = [...text.matchAll(/<Reference\b[^>]*>[\s\S]*?<HintPath>([^<]*)<\/HintPath>[\s\S]*?<\/Reference>/giu)].map((match) => resolveText(dir, match[1])).filter((at): at is string => at !== undefined).map((at) => at.toLowerCase());
  const assembly = last("AssemblyName") ?? path.posix.basename(file).replace(/\.[^.]+$/u, "");
  const output = (last("OutputType") ?? "").toLowerCase();
  const fileName = `${assembly}${output === "exe" || output === "winexe" ? ".exe" : ".dll"}`.toLowerCase();
  const outDirs = [...text.matchAll(/<OutDir\b[^>]*>([^<]*)<\/OutDir>/giu)].map((match) => match[1]);
  const frameworks = sdk && !/<AppendTargetFrameworkToOutputPath>\s*false/iu.test(text) ? (last("TargetFrameworks") ?? last("TargetFramework") ?? "").split(";").map((f) => f.trim()).filter(Boolean) : undefined;
  const runtime = sdk && !/<AppendRuntimeIdentifierToOutputPath>\s*false/iu.test(text) ? last("RuntimeIdentifier") : undefined;
  const folders = outDirs.length > 0 ? outDirs : [...text.matchAll(/<OutputPath\b[^>]*>([^<]*)<\/OutputPath>/giu)].flatMap((match) => {
    const under = frameworks === undefined ? [match[1]] : frameworks.map((f) => `${match[1]}/${f}`);
    return runtime ? under.map((at) => `${at}/${runtime}`) : under;
  });
  const builds = assembly.includes("$(") ? [] : folders.map((at) => resolveText(dir, at)).filter((at): at is string => at !== undefined).map((at) => (at === "" ? fileName : `${at.toLowerCase()}/${fileName}`));
  return { file, dir, sdk, projectRefs, hints, builds };
});
const builders = new Map<string, string[]>();
for (const project of projects) for (const built of new Set(project.builds)) builders.set(built, [...(builders.get(built) ?? []), project.file]);
const references: Record<string, string[]> = {};
for (const project of projects) {
  const joined = project.hints.map((hint) => (builders.get(hint) ?? []).filter((other) => other !== project.file)).filter((found) => found.length === 1).map((found) => found[0]);
  references[project.file] = [...new Set([...project.projectRefs, ...joined])].filter((other) => other !== project.file).sort();
}

// What each project's compilation sees, as the compiler program builds it: its own, its references, and for an
// SDK-style project every project its references reach.
const byDir = new Map(projects.map((project) => [project.dir, project]));
const sees = new Map<string, Set<string>>();
for (const project of projects) {
  const seen = new Set<string>([project.dir, ...references[project.file].map(dirOf)]);
  if (project.sdk) {
    const queue = [...references[project.file].map(dirOf)];
    while (queue.length > 0) {
      for (const further of references[byDir.get(queue.shift()!)?.file ?? ""] ?? []) {
        if (!seen.has(dirOf(further))) { seen.add(dirOf(further)); queue.push(dirOf(further)); }
      }
    }
  }
  const merged = sees.get(project.dir) ?? new Set<string>();
  for (const dir of seen) merged.add(dir);
  sees.set(project.dir, merged);
}

// The compiler's record.
const compilerPath = option("compiler") ?? `${fpk}.compiler.json`;
if (!fs.existsSync(compilerPath)) {
  const input = JSON.stringify({ references });
  const run = spawnSync("dotnet", ["run", path.join(REPO, "scripts/oracle/csharp-compiler.cs"), "--", root], {
    input, encoding: "utf8", maxBuffer: 1 << 30, env: { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: "1", DOTNET_NOLOGO: "1" }
  });
  if (run.status !== 0) throw new Error(`the compiler program exited ${run.status}: ${run.stderr.slice(0, 2000)}`);
  fs.writeFileSync(compilerPath, run.stdout);
}
type Edge = { from: string; to: string; type: string[]; member: string[] };
const record = JSON.parse(fs.readFileSync(compilerPath, "utf8")) as { edges: Edge[]; declared: Record<string, string[]> };
const compilerPairs = new Set(record.edges.map((edge) => `${edge.from}\u0000${edge.to}`));
const boundFrom = new Map<string, Edge[]>();
for (const edge of record.edges) boundFrom.set(edge.from, [...(boundFrom.get(edge.from) ?? []), edge]);

// The scan's lines to C# files.
const read = await readScan(new Uint8Array(fs.readFileSync(fpk)));
if (!read.ok) throw new Error(read.reason);
type Row = { cause: string; from: string; to: string; name: string; bound?: string };
const rows: Row[] = [];
let drawnToCs = 0;
let contractLines = 0;
const withinReach: Row[] = [];
for (const file of read.value.files as Array<{ codePath: string; dependencies: Array<{ label: string; link?: string; qualifiers?: string[] }> }>) {
  if (skipped(file.codePath)) continue;
  const byTarget = new Map<string, Set<string>>();
  for (const dep of file.dependencies) {
    if (dep.link === undefined) continue;
    // A generated proxy's line to the service it speaks to is no binding of a name (the service contract rule).
    if ((dep.qualifiers ?? []).includes("contract")) { contractLines += 1; continue; }
    const to = resolveDocLink(dirOf(file.codePath), dep.link);
    if (to === file.codePath || !to.toLowerCase().endsWith(".cs") || skipped(to)) continue;
    const stem = path.posix.basename(to).replace(/\.cs$/iu, "");
    const name = dep.label.startsWith(`${stem}.`) ? dep.label.slice(stem.length + 1) : dep.label;
    byTarget.set(to, (byTarget.get(to) ?? new Set<string>()).add(name.split(".")[0]));
  }
  for (const [to, names] of byTarget) {
    drawnToCs += 1;
    const fromProject = projectOf(file.codePath);
    const toProject = projectOf(to);
    if (fromProject !== undefined && toProject !== undefined && sees.get(fromProject)?.has(toProject)) {
      // Within reach: a line the compiler does not draw is kept apart, to be read for a local or a member taken for a type.
      if (file.codePath.toLowerCase().endsWith(".cs") && !compilerPairs.has(`${file.codePath}\u0000${to}`)) {
        const elsewhere = (boundFrom.get(file.codePath) ?? []).filter((edge) => [...names].some((n) => edge.type.includes(n)));
        withinReach.push({ cause: elsewhere.length > 0 ? "within-reach-namesake" : "within-reach-unbound", from: file.codePath, to, name: [...names].join(","), ...(elsewhere.length > 0 ? { bound: elsewhere.map((edge) => edge.to).join(", ") } : {}) });
      }
      continue;
    }
    const name = [...names].sort()[0];
    let cause: string;
    let bound: string | undefined;
    if (compilerPairs.has(`${file.codePath}\u0000${to}`)) cause = "compiler-agrees";
    else if (!file.codePath.toLowerCase().endsWith(".cs")) cause = "not-code";
    else if (fromProject === undefined) cause = "no-project";
    else if (toProject === undefined) cause = "target-no-project";
    else {
      const elsewhere = (boundFrom.get(file.codePath) ?? []).filter((edge) => [...names].some((n) => edge.type.includes(n)));
      if (elsewhere.length > 0) { cause = "namesake"; bound = elsewhere.map((edge) => edge.to).join(", "); }
      else cause = "unbound";
    }
    rows.push({ cause, from: file.codePath, to, name: [...names].join(","), ...(bound ? { bound } : {}) });
  }
}

const tally: Record<string, number> = {};
for (const row of rows) tally[row.cause] = (tally[row.cause] ?? 0) + 1;
const within: Record<string, number> = {};
for (const row of withinReach) within[row.cause] = (within[row.cause] ?? 0) + 1;
console.log(JSON.stringify({ folder: path.basename(root), projects: projects.length, filesInNoProject: files.filter((f) => f.toLowerCase().endsWith(".cs") && !skipped(f) && projectOf(f) === undefined).length, linesToCs: drawnToCs, contractLines, unseen: rows.length, ...tally, ...within }));
const count = Number(option("sample") ?? 0);
const byCause = new Map<string, Row[]>();
for (const row of [...rows, ...withinReach]) byCause.set(row.cause, [...(byCause.get(row.cause) ?? []), row]);
for (const [cause, list] of [...byCause].sort()) {
  const chosen = new Set<number>();
  while (chosen.size < Math.min(count, list.length)) chosen.add(Math.floor(random() * list.length));
  for (const index of [...chosen].sort((a, b) => a - b)) {
    const row = list[index];
    console.log(`${cause}\t${row.from} -> ${row.to}\t[${row.name}]${row.bound ? `\tcompiler: ${row.bound}` : ""}`);
  }
}
if (process.argv.includes("--rows")) for (const row of [...rows, ...withinReach]) console.log(`ROW\t${row.cause}\t${row.from}\t${row.to}\t${row.name}\t${row.bound ?? ""}`);
