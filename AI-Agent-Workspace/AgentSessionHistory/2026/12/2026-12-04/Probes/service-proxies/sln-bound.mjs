// The solution file as what bounds a contract, measured and not built: for each proxy the census pairs with the files
// that declare its contract (census.mjs --pairs), the declarers whose project a solution shares with the proxy's
// project. Plain text patterns over the files, nothing of the product.
// Usage: node sln-bound.mjs <folder>   (census.mjs beside this file)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2]);
const here = path.dirname(new URL(import.meta.url).pathname);
const pairs = execFileSync("node", [path.join(here, "census.mjs"), root, "--pairs"], { encoding: "utf8", maxBuffer: 1 << 28 })
  .split("\n").filter((line) => / -> /u.test(line) && /^(?:ASMX|WCF) /u.test(line));

const SKIP = new Set(["node_modules", ".git", "bin", "obj", "packages"]);
const projects = new Set();
const solutions = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { if (!SKIP.has(entry.name)) walk(full); continue; }
    if (/\.(?:cs|vb)proj$/iu.test(entry.name)) projects.add(path.relative(root, full).split(path.sep).join("/").toLowerCase());
    if (/\.sln$/iu.test(entry.name)) solutions.push(full);
  }
})(root);

/** Each solution's projects, by the path its `Project(...) = "name", "path"` line gives, from the solution's folder, case folded. */
const members = solutions.map((sln) => {
  const text = fs.readFileSync(sln, "utf8");
  const folder = path.dirname(sln);
  const listed = new Set();
  for (const match of text.matchAll(/^Project\("[^"]*"\)\s*=\s*"[^"]*",\s*"([^"]+\.(?:cs|vb)proj)"/gmu)) {
    listed.add(path.relative(root, path.resolve(folder, match[1].replace(/\\/gu, "/"))).split(path.sep).join("/").toLowerCase());
  }
  return { sln: path.relative(root, sln).split(path.sep).join("/"), listed };
});

/** The project a file belongs to: the nearest folder above it holding a project file. */
function projectOf(file) {
  let dir = path.posix.dirname(file);
  for (;;) {
    const found = [...projects].find((project) => path.posix.dirname(project) === dir.toLowerCase());
    if (found) return found;
    if (dir === "." || dir === "") return undefined;
    dir = path.posix.dirname(dir);
  }
}

const rows = [];
for (const line of pairs) {
  const [left, right] = line.split(" -> ");
  // `KIND path:line {namespace}name`: a path may hold spaces (`Connected Services`), the name begins at its brace.
  const proxy = /^(?:ASMX|WCF) (.+):\d+ \{/u.exec(left)?.[1] ?? left;
  const declarers = right === "none" ? [] : right.split(", ").map((at) => at.replace(/:\d+$/u, ""));
  const proxyProject = projectOf(proxy);
  const shared = members.filter((solution) => proxyProject && solution.listed.has(proxyProject));
  const bounded = declarers.filter((declarer) => {
    const project = projectOf(declarer);
    return project !== undefined && shared.some((solution) => solution.listed.has(project));
  });
  rows.push({ proxy, proxyProject, solutions: shared.map((solution) => solution.sln), declarers, bounded });
}

const tally = { proxies: rows.length, none: 0, one: 0, several: 0, severalToOne: 0, severalToNone: 0, severalStill: 0, oneKept: 0, oneLost: 0, proxyInNoSolution: 0 };
for (const row of rows) {
  if (row.solutions.length === 0) tally.proxyInNoSolution += 1;
  if (row.declarers.length === 0) tally.none += 1;
  else if (row.declarers.length === 1) { tally.one += 1; if (row.bounded.length === 1) tally.oneKept += 1; else tally.oneLost += 1; }
  else { tally.several += 1; if (row.bounded.length === 1) tally.severalToOne += 1; else if (row.bounded.length === 0) tally.severalToNone += 1; else tally.severalStill += 1; }
}
console.log(JSON.stringify({ root: path.basename(root), solutions: solutions.length, projects: projects.size, tally }, null, 1));
if (process.argv.includes("--rows")) for (const row of rows) console.log(`${row.proxy} [${row.solutions.join(" | ") || "no solution"}] ${row.declarers.length} -> ${row.bounded.join(", ") || "none"}`);
