// The C# files of a folder that no project holds (no .csproj, .vbproj or .fsproj in their folder or above), counted by
// where they stand: under an App_Code folder (a Web Site's shared code), beside a .aspx/.ascx/.asmx/.ashx/.master page
// (a page's code-behind), or elsewhere; and the Web Site roots (a folder holding App_Code or a Bin of *.refresh files).
// Plain text, nothing of the product. Usage: node no-project.mjs <folder> [--list]
// 2026-12-04, builder bin.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2]);
const files = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile()) files.push(path.relative(root, full).split(path.sep).join("/"));
  }
})(root);
const dirOf = (file) => (file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : "");
const projectDirs = new Set(files.filter((file) => /\.(?:cs|vb|fs)proj$/iu.test(file)).map(dirOf));
const held = (file) => { for (let dir = dirOf(file); ; dir = dirOf(dir)) { if (projectDirs.has(dir)) return true; if (dir === "") return false; } };
const loose = files.filter((file) => /\.cs$/iu.test(file) && !held(file));
const pages = new Set(files.filter((file) => /\.(?:aspx|ascx|asmx|ashx|master|asax|svc)$/iu.test(file)).map((file) => file.toLowerCase()));
const tally = { csFiles: files.filter((file) => /\.cs$/iu.test(file)).length, inNoProject: loose.length, appCode: 0, codeBehind: 0, elsewhere: 0 };
const kinds = new Map();
for (const file of loose) {
  const kind = /(?:^|\/)App_Code\//iu.test(file) ? "appCode" : pages.has(file.toLowerCase().replace(/\.cs$/iu, "")) ? "codeBehind" : "elsewhere";
  tally[kind] += 1;
  kinds.set(file, kind);
}
const siteRoots = [...new Set(files.filter((file) => /(?:^|\/)App_Code\//iu.test(file)).map((file) => file.slice(0, file.search(/(?:^|\/)App_Code\//iu))))].filter((site) => !held(`${site}/x.cs`));
const refresh = files.filter((file) => /\.dll\.refresh$/iu.test(file)).length;
console.log(JSON.stringify({ folder: path.basename(root), ...tally, webSitesWithAppCodeInNoProject: siteRoots.length, refreshFiles: refresh }));
if (process.argv.includes("--list")) for (const file of loose) console.log(`${kinds.get(file)}\t${file}`);
