// What a `<Reference><HintPath>` of a .NET project names, measured by plain text and nothing of the product: for each
// reference with a HintPath, the projects of the folder that build the file it names (by the project's OutputPath and
// assembly name), the projects whose assembly has the file's name, and what nearness and the solutions would choose
// among those. Comments in project files are written over first; paths are resolved from the project's folder as
// Windows reads them (backslash a separator, case not told apart).
//
// Usage: node hintpaths.mjs <folder> [--rows] [--name <label>]
//   prints a tally as JSON; with --rows, one line a reference.
// 2026-12-04, builder bin.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2]);
const wantRows = process.argv.includes("--rows");
const label = process.argv.includes("--name") ? process.argv[process.argv.indexOf("--name") + 1] : path.basename(root);

/** Every file under the folder, as a path relative to it with forward slashes; `.git` is passed over. */
const files = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile()) files.push(path.relative(root, full).split(path.sep).join("/"));
  }
})(root);
const folded = new Set(files.map((file) => file.toLowerCase()));

const dirOf = (file) => { const at = file.lastIndexOf("/"); return at === -1 ? "" : file.slice(0, at); };
const baseOf = (file) => file.slice(file.lastIndexOf("/") + 1);
const noComments = (text) => text.replace(/<!--[\s\S]*?-->/gu, " ");
const unescape = (text) => text.replace(/&amp;/gu, "&").replace(/&lt;/gu, "<").replace(/&gt;/gu, ">").trim();

/** A path written relative to a folder, resolved as text: undefined when absolute, when it climbs out, or when it uses a property. */
function resolve(folder, written) {
  const slashed = written.trim().replace(/\\/gu, "/");
  if (slashed === "" || /\$\(/u.test(slashed) || slashed.startsWith("/") || /^[A-Za-z]:/u.test(slashed)) return undefined;
  const parts = [];
  for (const part of `${folder}/${slashed}`.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") { if (parts.length === 0) return undefined; parts.pop(); continue; }
    parts.push(part);
  }
  return parts.join("/");
}

const projectFiles = files.filter((file) => /\.(?:cs|vb|fs)proj$/iu.test(file));
const projects = projectFiles.map((file) => {
  const text = noComments(fs.readFileSync(path.join(root, file), "utf8"));
  const folder = dirOf(file);
  const stem = baseOf(file).replace(/\.[^.]+$/u, "");
  const named = /<AssemblyName>([^<]*)<\/AssemblyName>/iu.exec(text)?.[1];
  const assembly = (named === undefined ? stem : unescape(named).replace(/\$\(MSBuildProjectName\)/giu, stem)).toLowerCase();
  const outputType = (/<OutputType>([^<]*)<\/OutputType>/iu.exec(text)?.[1] ?? "Library").trim().toLowerCase();
  const extension = outputType === "exe" || outputType === "winexe" ? ".exe" : ".dll";
  const written = [...text.matchAll(/<(OutputPath|OutDir)\b[^>]*>([^<]*)<\/\1>/giu)].map((match) => ({ element: match[1].toLowerCase(), value: unescape(match[2]) }));
  const outputs = written.map((output) => output.value);
  const withProperty = outputs.filter((output) => /\$\(/u.test(output));
  // An SDK-style project puts each target framework's build in a folder of its own under its OutputPath, unless it
  // says AppendTargetFrameworkToOutputPath false; an OutDir it writes is taken as it is.
  const sdk = /<Project\b[^>]*?\bSdk\s*=/iu.test(text) || /<Sdk\b[^>]*?\bName\s*=/iu.test(text);
  const append = sdk && !/<AppendTargetFrameworkToOutputPath>\s*false\s*</iu.test(text);
  const frameworks = (/<TargetFrameworks?>([^<]*)<\/TargetFrameworks?>/iu.exec(text)?.[1] ?? "").split(";").map((framework) => framework.trim()).filter(Boolean);
  const folders = written.flatMap((output) => (append && output.element === "outputpath" ? frameworks.map((framework) => `${output.value}/${framework}`) : [output.value]));
  const built = new Set(folders.map((output) => resolve(folder, output)).filter((at) => at !== undefined).map((at) => `${at}/${assembly}${extension}`.replace(/^\//u, "").toLowerCase()));
  const postBuildCopy = /<PostBuildEvent>[^<]*\b(?:x?copy|robocopy)\b/iu.test(text) || /<Copy\b[^>]*SourceFiles/iu.test(text);
  const references = [...text.matchAll(/<Reference\b([^>]*?)(?:\/>|>([\s\S]*?)<\/Reference>)/giu)].flatMap((match) => {
    const hint = /<HintPath>([^<]*)<\/HintPath>/iu.exec(match[2] ?? "")?.[1];
    if (hint === undefined) return [];
    const include = /\bInclude\s*=\s*"([^"]+)"/iu.exec(match[1])?.[1] ?? "";
    return [{ include: include.split(",")[0].trim(), hint: unescape(hint) }];
  });
  return { file, folder, assembly, extension, outputs, withProperty, built, postBuildCopy, references };
});

// Solutions: each `Project("{…}") = "name", "path"` line naming a project file, resolved from the solution's folder.
const solutions = files.filter((file) => /\.sln$/iu.test(file)).map((sln) => {
  const text = fs.readFileSync(path.join(root, sln), "utf8");
  const listed = new Set();
  for (const match of text.matchAll(/^Project\("[^"]*"\)\s*=\s*"[^"]*",\s*"([^"]+\.(?:cs|vb|fs)proj)"/gmu)) {
    const at = resolve(dirOf(sln), match[1]);
    if (at) listed.add(at.toLowerCase());
  }
  return { sln, listed };
});

const segmentsShared = (a, b) => {
  const x = a.toLowerCase().split("/"), y = b.toLowerCase().split("/");
  let n = 0;
  while (n < x.length && n < y.length && x[n] === y[n] && x[n] !== "") n += 1;
  return n;
};

const rows = [];
for (const project of projects) {
  for (const reference of project.references) {
    const resolved = resolve(project.folder, reference.hint);
    const name = baseOf(reference.hint.replace(/\\/gu, "/")).replace(/\.(?:dll|exe)$/iu, "").toLowerCase();
    const others = projects.filter((other) => other !== project);
    const byPath = resolved === undefined ? [] : others.filter((other) => other.built.has(resolved.toLowerCase()));
    const byName = others.filter((other) => other.assembly === name);
    const self = project.assembly === name;
    const best = Math.max(-1, ...byName.map((other) => segmentsShared(other.folder, project.folder)));
    const nearest = byName.filter((other) => segmentsShared(other.folder, project.folder) === best);
    const mine = solutions.filter((solution) => solution.listed.has(project.file.toLowerCase()));
    const bySolution = byName.filter((other) => mine.some((solution) => solution.listed.has(other.file.toLowerCase())));
    rows.push({
      project: project.file, include: reference.include, hint: reference.hint, resolved, self,
      inScan: resolved !== undefined && folded.has(resolved.toLowerCase()),
      underPackages: /(?:^|[\\/])packages[\\/]/iu.test(reference.hint),
      byPath: byPath.map((other) => other.file), byName: byName.map((other) => other.file),
      nearest: nearest.map((other) => other.file), bySolution: bySolution.map((other) => other.file),
      solutions: mine.length,
      byNameOutputs: byName.map((other) => `${other.file} [${other.outputs.join(" | ") || "no OutputPath"}]${other.postBuildCopy ? " post-build copy" : ""}`)
    });
  }
}

const tally = {
  corpus: label, projects: projects.length, solutions: solutions.length,
  projectsWithHintPath: projects.filter((project) => project.references.length > 0).length,
  hintPaths: rows.length,
  hintUsesProperty: rows.filter((row) => row.resolved === undefined).length,
  byPath: { one: 0, several: 0, none: 0 },
  byPathOneAmongSeveralByName: 0,
  pathNone: { nameOne: 0, nameSeveral: 0, nameNone: 0 },
  pathNoneNameOne: { inScan: 0, notInScan: 0 },
  pathNoneNameSeveral: { nearestOne: 0, solutionOne: 0, solutionNone: 0, solutionSeveral: 0 },
  nameNone: { inScan: 0, underPackages: 0, other: 0 },
  disagreements: { pathOneNearestElsewhere: 0, pathOneSolutionElsewhere: 0, pathOneOutsideItsSolutions: 0 }
};
for (const row of rows) {
  if (row.byPath.length === 1) {
    tally.byPath.one += 1;
    if (row.byName.length > 1) tally.byPathOneAmongSeveralByName += 1;
    if (!(row.nearest.length === 1 && row.nearest[0] === row.byPath[0])) tally.disagreements.pathOneNearestElsewhere += 1;
    if (row.bySolution.length >= 1 && !row.bySolution.includes(row.byPath[0])) tally.disagreements.pathOneSolutionElsewhere += 1;
    if (row.solutions > 0 && !row.bySolution.includes(row.byPath[0])) tally.disagreements.pathOneOutsideItsSolutions += 1;
  } else if (row.byPath.length > 1) tally.byPath.several += 1;
  else {
    tally.byPath.none += 1;
    if (row.byName.length === 1) { tally.pathNone.nameOne += 1; tally.pathNoneNameOne[row.inScan ? "inScan" : "notInScan"] += 1; }
    else if (row.byName.length > 1) {
      tally.pathNone.nameSeveral += 1;
      if (row.nearest.length === 1) tally.pathNoneNameSeveral.nearestOne += 1;
      if (row.bySolution.length === 1) tally.pathNoneNameSeveral.solutionOne += 1;
      else if (row.bySolution.length === 0) tally.pathNoneNameSeveral.solutionNone += 1;
      else tally.pathNoneNameSeveral.solutionSeveral += 1;
    } else {
      tally.pathNone.nameNone += 1;
      if (row.inScan) tally.nameNone.inScan += 1; else if (row.underPackages) tally.nameNone.underPackages += 1; else tally.nameNone.other += 1;
    }
  }
}
console.log(JSON.stringify(tally, null, 1));
if (wantRows) {
  for (const row of rows) {
    const verdict = row.byPath.length === 1 ? "PATH-ONE" : row.byPath.length > 1 ? "PATH-SEVERAL" : row.byName.length === 1 ? "NAME-ONE" : row.byName.length > 1 ? "NAME-SEVERAL" : "NONE";
    console.log([verdict, row.project, row.include, row.hint, row.resolved ?? "(unresolved)", row.inScan ? "in-scan" : "absent",
      `path=${row.byPath.join(",") || "-"}`, `name=${row.byName.length}`, `nearest=${row.nearest.join(",") || "-"}`, `solution=${row.bySolution.join(",") || "-"}`,
      ...(row.byPath.length === 0 && row.byName.length > 0 ? [`outputs=${row.byNameOutputs.join(" ; ")}`] : [])].join("\t"));
  }
}
