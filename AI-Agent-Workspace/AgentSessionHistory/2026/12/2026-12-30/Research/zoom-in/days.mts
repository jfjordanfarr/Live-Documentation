/**
 * @file days.mts
 * @description Makes one scan of all the days of a history, for prepare.mts to pack once, and says of each day what came,
 * what left and what changed on it, so that the trial page can go from day to day while nothing moves.
 * npx tsx days.mts <history.fpk> <explorer-data.json, for its board> <days> <out: the scan> <out: the days>
 */
import fs from "node:fs";
import { openNodeHistoryPack } from "../../../../../../../packages/engine/src/live-docs/history/nodeSource";
import { graphOfShape } from "../../../../../../../packages/engine/src/live-docs/history/queries";

type Shape = { files: Record<string, { symbols?: { name: string }[]; outbound: string[]; inbound?: string[]; edges?: { to?: string }[] }> };
const [from, boardFrom, count, out, daysOut] = process.argv.slice(2), { reader } = await openNodeHistoryPack(from), evenings = new Map<string, number>();
reader.commits.forEach((commit, step) => { if (step <= reader.stepCount) evenings.set(new Date(commit.date).toISOString().slice(0, 10), step); });
const list = await Promise.all([...evenings].slice(-Number(count)).map(async ([day, step]) => ({ day, graph: graphOfShape(await reader.shapeAt(step)) as unknown as Shape }))), ever: Shape["files"] = {};
const says = (file: Shape["files"][string]): string => JSON.stringify([(file.symbols ?? []).map(symbol => symbol.name).sort(), [...file.outbound].sort()]), nameOf = (day: string): string => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC", ...(list[0].day.slice(0, 4) === list.at(-1)!.day.slice(0, 4) ? {} : { year: "numeric" }) });
const days = list.map(({ day, graph: { files } }, i) => {
  for (const [path, file] of Object.entries(files)) { const known = ever[path], edges = [...known?.edges ?? [], ...file.edges ?? []], seen = new Set<string>(); ever[path] = { ...known, ...file, outbound: [...new Set([...known?.outbound ?? [], ...file.outbound])], inbound: [...new Set([...known?.inbound ?? [], ...file.inbound ?? []])], edges: edges.filter(edge => { const key = JSON.stringify(edge); return !seen.has(key) && seen.add(key); }), symbols: (file.symbols?.length ?? 0) >= (known?.symbols?.length ?? 0) ? file.symbols : known!.symbols }; }
  const before = list[i - 1]?.graph.files ?? {}, now = Object.keys(files);
  const touched = i ? now.filter(path => path in before && says(before[path]) !== says(files[path])) : [];
  return { name: nameOf(day), came: now.filter(path => !(path in before)), left: Object.keys(before).filter(path => !(path in files)), changed: touched, uses: Object.fromEntries([...now.filter(path => !(path in before)), ...touched].map(path => [path, files[path].outbound.filter(to => to in files && to !== path)])) };
});
// Each path is written once, and named by its place in the list.
const paths = Object.keys(ever).sort(), at = new Map(paths.map((path, i) => [path, i])), short = (some: string[]): number[] => some.map(path => at.get(path)!);
const { board } = JSON.parse(fs.readFileSync(boardFrom, "utf8")); fs.writeFileSync(out, JSON.stringify({ graph: { ...list.at(-1)!.graph, files: ever }, board })); fs.writeFileSync(daysOut, JSON.stringify({ trips: [], paths, days: days.map(({ name, came, left, changed, uses }) => ({ name, came: short(came), left: short(left), changed: short(changed), uses: Object.entries(uses).map(([path, to]) => [at.get(path), ...short(to)]) })) }));
console.log(Object.keys(ever).length, "files;", days.map(day => `${day.name} +${day.came.length} -${day.left.length} ~${day.changed.length}`).join(", "));
