/**
 * Reads the oracle's lines of one corpus (`scripts/oracle/classic-scripts.ts --json`) for a hand reading: each line's
 * caller and used script, whether the two share the nearest folder above them that holds a project file (`.csproj`,
 * `.vbproj`, `package.json`), and a sample drawn at random by a fixed seed.
 *
 *   npx tsx lines.mts <oracle.json> <corpus folder> [--sample n] [--seed s] [--cross]
 *
 * 2026-12-04, builder `scripts`.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const [input, root, ...rest] = process.argv.slice(2);
const arg = (name: string): string | undefined => { const at = rest.indexOf(`--${name}`); return at === -1 ? undefined : rest[at + 1]; };
type Line = { from: string; to: string; names: string[] };
const data = JSON.parse(fs.readFileSync(input, "utf8")) as { lines: Line[] };

const projectOf = new Map<string, string>();
const nearestProject = (file: string): string => {
  let dir = path.posix.dirname(file);
  for (;;) {
    const cached = projectOf.get(dir);
    if (cached !== undefined) return cached;
    const entries = fs.existsSync(path.join(root, dir)) ? fs.readdirSync(path.join(root, dir)) : [];
    if (entries.some((entry) => /\.(csproj|vbproj)$/iu.test(entry) || entry === "package.json")) { projectOf.set(dir, dir); return dir; }
    if (dir === "." || dir === "") { projectOf.set(dir, "(root)"); return "(root)"; }
    dir = path.posix.dirname(dir);
  }
};

const rows = data.lines.map((line) => ({ ...line, fromProject: nearestProject(line.from), toProject: nearestProject(line.to) }));
const cross = rows.filter((row) => row.fromProject !== row.toProject);
console.log(`lines ${rows.length}, names ${rows.reduce((sum, row) => sum + row.names.length, 0)}; across projects ${cross.length}`);
if (rest.includes("--cross")) for (const row of cross) console.log(`CROSS ${row.from} [${row.fromProject}] -> ${row.to} [${row.toProject}] : ${row.names.join(", ")}`);

const n = Number(arg("sample") ?? 0);
const seed = arg("seed") ?? "2026-12-04-scripts";
const ranked = rows.map((row) => ({ row, rank: createHash("sha256").update(`${seed}|${row.from}|${row.to}`).digest("hex") })).sort((a, b) => a.rank.localeCompare(b.rank));
for (const { row } of ranked.slice(0, n)) {
  // The first place the caller names each name, and the line the used script declares it, to read by eye.
  const text = fs.readFileSync(path.join(root, row.from), "utf8").split(/\r?\n/u);
  const target = fs.readFileSync(path.join(root, row.to), "utf8").split(/\r?\n/u);
  const at = row.names.map((name) => {
    const pattern = new RegExp(`(^|[^.\\w$])${name.replace(/\$/gu, "\\$")}(?![\\w$])`, "u");
    const used = text.findIndex((line) => pattern.test(line)) + 1;
    const declared = target.findIndex((line) => new RegExp(`(function|var|let|const|class)\\s+${name.replace(/\$/gu, "\\$")}(?![\\w$])`, "u").test(line)) + 1;
    return `${name} used ${row.from}:${used} declared ${row.to}:${declared}`;
  });
  console.log(`SAMPLE ${row.from} -> ${row.to}${row.fromProject !== row.toProject ? " (across projects)" : ""}\n  ${at.join("\n  ")}`);
}
