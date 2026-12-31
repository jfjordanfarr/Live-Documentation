/**
 * How well a measure of change finds the turning points that a person picked by hand from a project's documents and its changes.
 *
 *   npx tsx --tsconfig tsconfig.base.json <this file> t3code libuv …
 *
 * Reads the histories and the boards of `live-documentation-examples/`; the turning points are the dated steps of each board's
 * story. Each measure names as many landmarks as were picked by hand, by the product's own rule for choosing them.
 */
import { readFileSync } from "node:fs";

import { changeAt, commitCount, timelineOfReader } from "@live-documentation/engine/live-docs/history/sequence";
import { landmarksOf, sizeReferenceOf, Stirring, stirOf } from "@live-documentation/engine/live-docs/history/stir";
import { memoryByteRangeSource, openHistoryPack } from "@live-documentation/stored-form/history";

const MONTHS = "January February March April May June July August September October November December".split(" "), log = Math.log10, total: Record<string, [number, number]> = {}; let picked = 0;
for (const name of process.argv.slice(2)) {
  const opened = await openHistoryPack(memoryByteRangeSource(readFileSync(`live-documentation-examples/work/${name}/.live-documentation/history/history.fpk`))); if (!opened.ok) { console.log(name, opened.reason); continue; }
  const reader = opened.value; await reader.ensureAllShapeChunks(); const line = timelineOfReader(reader), n = commitCount(line), dates = reader.commits.map(({ date }) => Date.parse(date)), first = await reader.shapeAt(0), last = await reader.shapeAt(reader.stepCount);
  const walk = new Stirring(first, sizeReferenceOf(last.files.values())), stirs = [stirOf(walk.begin(first.edges).values(), walk.there)], bytes = new Map([...first.files].map(([path, file]) => [path, file.fileBytes ?? 0])), start = [...bytes.values()].reduce((sum, each) => sum + each, 0), logs = [log(1 + start)], plain = [start], files = [bytes.size];
  for (let step = 1; step < n; step++) {
    const change = changeAt(line, step); let more = 0, less = 0; stirs.push(stirOf(walk.by(change).values(), walk.there));
    for (const path of change.dead) { less += bytes.get(path) ?? 0; bytes.delete(path); } const moved = change.renamed.map(([from, to]) => [to, bytes.get(from) ?? 0] as const); for (const [from] of change.renamed) bytes.delete(from); for (const [to, own] of moved) bytes.set(to, own);
    for (const [path, file] of change.born) { bytes.set(path, file.fileBytes ?? 0); more += file.fileBytes ?? 0; } for (const [path, own] of change.bytesChanged) { const by = (own ?? 0) - (bytes.get(path) ?? 0); if (by > 0) more += by; else less -= by; bytes.set(path, own ?? 0); }
    logs.push(log(1 + more) + log(1 + less)); plain.push(more + less); files.push(change.born.length + change.dead.length + change.renamed.length + change.modified.length);
  }
  const board = readFileSync(`live-documentation-examples/${name}/board.md`, "utf8"), ends = [...board.matchAll(/^#### ([A-Z][a-z]+) (?:(\d+), )?(\d{4})$/gmu)].filter(([, month]) => MONTHS.includes(month)).map(([, month, day, year]) => Date.UTC(+year, MONTHS.indexOf(month) + (day ? 0 : 1), day ? +day + 1 : 1) - 1), at = [...new Set(ends.map(end => { let step = n - 1; while (step > 0 && dates[step] > end) step--; return step; }))];
  if (!at.length) continue; picked += at.length; const says: string[] = [];
  for (const [word, much] of Object.entries({ "this measure": stirs, "log bytes added + log bytes removed": logs, "bytes added + removed": plain, "files touched": files })) {
    const found = landmarksOf(much, at.length), exact = at.filter(step => found.includes(step)).length, near = at.filter(step => found.some(other => Math.abs(other - step) <= 1)).length; (total[word] ??= [0, 0])[0] += exact; total[word][1] += near; says.push(`${exact}, ${near}`);
  }
  console.log(`| ${name} | ${n} | ${at.length} | ${says.join(" | ")} |`);
}
console.log(`| all | | ${picked} | ${Object.values(total).map(each => each.join(", ")).join(" | ")} |`);
