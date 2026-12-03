// How many C# files no project compiles, because the project's own Compile list leaves them out. Each .cs file
// belongs to the projects in the nearest folder above it that holds a .csproj. A project compiles it when the project
// is SDK-style (`<Project Sdk=…>`, default items on), or names it in a `<Compile Include=…>`, or matches it by a
// wildcard there. A file is counted when the folder's projects include at least one classic one and none compiles it.
// bin/ and obj/ are skipped. Usage: node compile-lists.mjs <checkout>...
import fs from "node:fs";
import path from "node:path";

function walk(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.isFile()) out.push(full);
  }
  return out;
}
function globToRegExp(glob) {
  let source = "";
  for (const part of glob.split("/")) {
    if (part === "**") { source += "(?:[^/]+/)*"; continue; }
    source += part.replace(/[.+^${}()|[\]\\]/gu, "\\$&").replace(/\*/gu, "[^/]*").replace(/\?/gu, "[^/]") + "/";
  }
  return new RegExp(`^${source.replace(/\/$/u, "")}$`, "iu");
}

for (const root of process.argv.slice(2)) {
  const files = walk(path.resolve(root), []);
  const projects = files.filter((file) => file.toLowerCase().endsWith(".csproj")).map((file) => {
    const text = fs.readFileSync(file, "utf8");
    const includes = [...text.matchAll(/<Compile\s+Include="([^"]+)"/giu)].map((m) => m[1].replace(/\\/gu, "/"));
    const sdk = /<Project\s[^>]*Sdk\s*=/iu.test(text) && !/<EnableDefaultCompileItems>\s*false/iu.test(text);
    const dir = path.dirname(file);
    return {
      dir, sdk,
      listed: new Set(includes.filter((include) => !/[*?]/u.test(include)).map((include) => path.join(dir, include).toLowerCase())),
      globs: includes.filter((include) => /[*?]/u.test(include)).map(globToRegExp)
    };
  });
  let leftOut = 0, consideredClassic = 0;
  const examples = [];
  for (const file of files.filter((candidate) => candidate.toLowerCase().endsWith(".cs"))) {
    let dir = path.dirname(file);
    let owners = [];
    for (; dir.startsWith(path.resolve(root)); dir = path.dirname(dir)) {
      owners = projects.filter((project) => project.dir === dir);
      if (owners.length > 0 || dir === path.resolve(root)) break;
    }
    if (owners.length === 0 || owners.every((project) => project.sdk)) continue;
    const rel = (project) => path.relative(project.dir, file).split(path.sep).join("/");
    if (owners.some((project) => /(^|\/)(bin|obj)\//iu.test(rel(project)))) continue;
    consideredClassic++;
    const compiled = owners.some((project) => project.sdk || project.listed.has(file.toLowerCase()) || project.globs.some((glob) => glob.test(rel(project))));
    if (compiled) continue;
    leftOut++;
    if (examples.length < 3) examples.push(path.relative(path.resolve(root), file));
  }
  console.log(JSON.stringify({ corpus: path.basename(root), csproj: projects.length, classic: projects.filter((project) => !project.sdk).length, csUnderClassicOnly: consideredClassic, leftOutByACompileList: leftOut, examples }));
}
