/**
 * @file commits.mjs
 * @description Reads the changes of a repository out of git, for a scene of the zoom trial: of each commit when it was made,
 * which of the scene's files came, changed or left with it, and how many lines of each it touched. A commit that touched none of them is left out, and so are
 * merges, which bring nothing of their own. What changed before the piece begins goes along as days and files alone, since a
 * file has the note it found when it came.
 * node commits.mjs <repository> <scene.json, or the days of a history> <out.json> [since, such as 2026-12-20] [last n] [the folder it stands in within the scene]
 */
import fs from "node:fs"; import { execFileSync } from "node:child_process";
const [root, sceneFile, out, since, last, inside = ""] = process.argv.slice(2), scene = JSON.parse(fs.readFileSync(sceneFile, "utf8")), paths = scene.paths ?? scene.files.map(([path]) => path), at = new Map(paths.map((path, i) => [path, i]));
const text = execFileSync("git", ["-C", root, "log", "--reverse", "--no-merges", "--raw", "--numstat", "--no-renames", "--format=%x01%cI%x02%s", "HEAD"], { maxBuffer: 1e9, encoding: "utf8" });
const all = text.split("\x01").slice(1).map(entry => {
  const [head, ...rows] = entry.split("\n"), [date, words] = head.split("\x02"), fate = new Map(), lines = new Map(); for (const row of rows) { if (row[0] === ":") { const [facts, path] = row.split("\t"); fate.set(path, facts.split(" ")[4][0]); } else if (row) { const [more, less, path] = row.split("\t"); lines.set(path, (Number(more) || 0) + (Number(less) || 0)); } }
  const lists = { A: [], M: [], D: [] }; for (const [path, how] of fate) { const i = at.get(inside + path); if (i !== undefined) (lists[how] ?? lists.M).push([i, lines.get(path) ?? 0]); } const { A, M, D } = lists, of = (list, k) => list.map(one => one[k]); return { at: Date.parse(date), came: of(A, 0), changed: of(M, 0), left: of(D, 0), lines: of([...A, ...M, ...D], 1), words }; }).filter(({ lines }) => lines.length);
const first = last ? Math.max(0, all.length - Number(last)) : since ? all.findIndex(({ at }) => at >= Date.parse(`${since}T00:00:00Z`)) : 0, moments = all.slice(first), past = all.slice(0, first).map(({ at, came, changed, left }) => ({ day: Math.floor(at / 864e5), files: [...came, ...changed, ...left] })); fs.writeFileSync(out, JSON.stringify({ moments, past })); const sizes = moments.map(m => m.came.length + m.changed.length + m.left.length).sort((a, b) => a - b);
console.log(out, moments.length, "changes, and", past.length, "before them; half of them touch", sizes[sizes.length >> 1], "files or fewer, the largest", sizes.at(-1), new Date(moments[0].at).toISOString().slice(0, 10), "to", new Date(moments.at(-1).at).toISOString().slice(0, 10));
