/**
 * @file make.mts
 * @description Makes a page of the one scene from a scan: npx tsx make.mts <what.json>. That file says which scan and board
 * (`scan`, `board`), which lock file (`lock`), which history and how many of its days (`history`, `days`), which repository
 * the single changes are read from (`git`, `since`), what is told (`trips`), and where the page goes (`out`).
 */
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import type { LiveDocGraph } from "../../../../../../../packages/engine/src/live-docs/graph";
import { DEFAULT_PALETTE, PALETTES, paletteStylesheet } from "../../../../../../../packages/explorer/src/client/palette";
import { readStoredFormGraph } from "../../../../../../../packages/engine/src/live-docs/graphFiles";
import { openNodeHistoryPack } from "../../../../../../../packages/engine/src/live-docs/history/nodeSource";
import { graphOfShape } from "../../../../../../../packages/engine/src/live-docs/history/queries";
import { readLock } from "../../../../../../../packages/engine/src/live-docs/lockFiles";
import type { SceneData, SlimWhen } from "../../../../../../../packages/explorer/src/client/scene/payload";
import { placeScene } from "../../../../../../../packages/explorer/src/client/scene/place";
import type { Moment } from "../../../../../../../packages/explorer/src/client/scene/sound/cadence";
import { heardIn, momentsOf } from "../../../../../../../packages/explorer/src/client/scene/sound/heard";
import { answer, ask, FIRST } from "../../../../../../../packages/explorer/src/client/scene/sound/piece";
import type { Touched } from "../../../../../../../packages/explorer/src/client/scene/sound/tune";

interface What { scan: string; board: string; lock?: string; aside?: string[]; history?: string; days?: number; every?: "commit" | "day"; git?: string; since?: string; until?: string; last?: number; inside?: string; trips?: SceneData["trips"]; map?: string; tuned?: [number, number]; title?: string; /** Whether folders can be added to the board in the page, which then carries the scanner. */ newcomers?: boolean; out: string }
/** With KEEP set to a file, what was placed is kept there, and taken from there the next time, so that only the page is built. */
const KEEP = process.env.KEEP;
const what = JSON.parse(fs.readFileSync(process.argv[2], "utf8")) as What, started = performance.now(), lap = (words: string): void => console.log(`${((performance.now() - started) / 1000).toFixed(1).padStart(6)} s  ${words}`);
if (KEEP && fs.existsSync(KEEP)) { await page({ ...JSON.parse(fs.readFileSync(KEEP, "utf8")) as SceneData, ...(what.map ? { page: what.map } : {}) }); process.exit(0); }
let graph: LiveDocGraph = await readStoredFormGraph(what.scan), past: { paths: string[]; days: SlimWhen[] } | undefined;
lap(`${Object.keys(graph.files).length} files read`);
if (what.history) {
  // Every file there ever was, each as it was last seen, and of every day what came, left and changed.
  const { reader, close } = await openNodeHistoryPack(what.history), evenings = new Map<string, number>(), name = (day: string, years: boolean): string => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC", ...(years ? { year: "numeric" } : {}) });
  reader.commits.forEach((commit, step) => { if (step <= reader.stepCount) evenings.set(new Date(commit.date).toISOString().slice(0, 10), step); });
  let list = [...evenings]; if (what.days && list.length > what.days) { const every = (list.length - 1) / (what.days - 1); list = Array.from({ length: what.days }, (_, i) => list[Math.round(i * every)]); }
  type Files = LiveDocGraph["files"]; const ever: Files = {}, days: { day: string; came: string[]; left: string[]; changed: string[]; uses: Map<string, string[]> }[] = [], says = (file: Files[string]): string => `${file.symbols.map(symbol => symbol.name).sort().join()}|${[...file.outbound].sort().join()}`; let before: Files = {};
  for (const [day, step] of list) {
    const { files } = graphOfShape(await reader.shapeAt(step)), now = Object.keys(files);
    for (const at of now) { const known = ever[at], file = files[at]; if (!known) { ever[at] = file; continue; } const edges = new Map([...known.edges, ...file.edges].map(edge => [`${edge.to ?? ""}|${edge.label}|${edge.toSymbol ?? ""}|${edge.kind ?? ""}`, edge])); ever[at] = { ...known, ...file, outbound: [...new Set([...known.outbound, ...file.outbound])], inbound: [...new Set([...known.inbound, ...file.inbound])], edges: [...edges.values()], symbols: file.symbols.length >= known.symbols.length ? file.symbols : known.symbols }; }
    const came = now.filter(at => !(at in before)), changed = days.length ? now.filter(at => at in before && says(before[at]) !== says(files[at])) : []; days.push({ day, came, left: Object.keys(before).filter(at => !(at in files)), changed, uses: new Map([...came, ...changed].map(at => [at, files[at].outbound.filter(to => to in files && to !== at)])) }); before = files;
  }
  await close();
  // Today's scan knows more of what is there now than the history does: its names, its packages, and what was left unread.
  for (const [at, file] of Object.entries(graph.files)) if (at in ever) ever[at] = { ...file, outbound: ever[at].outbound, inbound: ever[at].inbound };
  const paths = Object.keys(ever).sort(), place = new Map(paths.map((at, i) => [at, i])), short = (some: Iterable<string>): number[] => [...some].map(at => place.get(at)!), years = list[0][0].slice(0, 4) !== list.at(-1)![0].slice(0, 4);
  past = { paths, days: days.map(({ day, came, left, changed, uses }) => ({ name: name(day, years), at: Date.parse(`${day}T23:59:59.999Z`), came: short(came), left: short(left), changed: short(changed), uses: [...uses].map(([at, to]) => [place.get(at)!, ...short(to)]) })) };
  graph = { ...graph, files: ever }; lap(`${paths.length} files over ${days.length} days, ${list[0][0]} to ${list.at(-1)![0]}`);
}
let said = ""; const data = placeScene({ graph, board: { text: fs.readFileSync(what.board, "utf8"), path: "board.md" }, lock: what.lock ? readLock(what.lock, fs.readFileSync(what.lock, "utf8")) : null, aside: what.aside, history: past, say: (words, done) => { const line = `${words.split(",")[0]} ${Math.floor(done * 10)}`; if (line !== said) { said = line; lap(`${words} ${Math.round(done * 100)}%`); } } });
lap("placed"); if (what.title) data.title = what.title; if (what.trips) data.trips = what.trips; if (what.map) data.page = what.map;

if (what.git) {
  const places = new Map((data.paths ?? data.files.map(([at]) => at)).map((at, i) => [at, i])), all = await commitsOf(what.git), inside = what.inside ?? "", from = what.since ? Date.parse(`${what.since}T00:00:00Z`) : -Infinity, until = what.until ? Date.parse(`${what.until}T23:59:59Z`) : Infinity;
  const moments: Moment[] = all.flatMap(({ at, words, came, changed, left }) => { const of = (rows: [string, number][]): [number, number][] => rows.flatMap(([file, lines]) => { const i = places.get(inside + file); return i === undefined ? [] : [[i, lines] as [number, number]]; }), A = of(came), M = of(changed), D = of(left); return A.length + M.length + D.length ? [{ at, words, came: A.map(one => one[0]), changed: M.map(one => one[0]), left: D.map(one => one[0]), lines: [...A, ...M, ...D].map(one => one[1]) }] : []; });
  const heard = moments.filter(({ at }) => at >= from && at <= until), first = what.last ? heard.slice(-what.last) : heard; data.moments = first; if (first.length) data.past = moments.filter(({ at }) => at < first[0].at).map(({ at, came, changed, left }): Touched => ({ at, files: [...came, ...changed, ...left] }));
  if (what.tuned) data.tuned = what.tuned; const sizes = first.map(m => m.came.length + m.changed.length + m.left.length).sort((a, b) => a - b); lap(`${first.length} changes of ${all.length}; half touch ${sizes[sizes.length >> 1]} files or fewer, the largest ${sizes.at(-1)}`);
}
// The notes are found here, so that nobody waits for them.
if (data.moments ?? data.days) { const moments = momentsOf(data), question = ask(heardIn(data), moments, FIRST, data.past, data.tuned), { pitches } = answer(question); data.pitches = question.items.flatMap(({ file }, i): [number, number][] => Number.isNaN(pitches[i]) ? [] : [[file, Math.round(pitches[i] * 120) / 120]]); lap("tuned"); }
if (KEEP) fs.writeFileSync(KEEP, JSON.stringify(data)); await page(data);

/** Puts the page together. */
async function page(data: SceneData): Promise<void> {
  const here = path.dirname(fileURLToPath(import.meta.url)), scene = path.resolve(here, "../../../../../../../packages/explorer/src/client/scene"), tsconfig = path.resolve(here, "../../../../../../../tsconfig.base.json");
  const bundle = async (file: string, define: Record<string, string>): Promise<string> => (await build({ entryPoints: [path.join(scene, file)], bundle: true, minify: !process.env.PLAIN, format: "iife", target: "es2022", write: false, logLevel: "error", define, tsconfig })).outputFiles[0].text;
  const packed = path.resolve(here, "../../../../../../../packages/explorer/dist/assets"), hashes: Record<string, string> = {}, blocks: string[] = [];
  if (what.newcomers) {
    const { grammars } = JSON.parse(fs.readFileSync(path.join(packed, "manifest.json"), "utf8")) as { grammars: { key: string; file: string; base64Sha256: string }[] }, worker = fs.readFileSync(path.join(packed, "scanner/worker.js.gz")).toString("base64");
    hashes.worker = createHash("sha256").update(worker).digest("base64"); blocks.push(`<script id="live-docs-scan-worker" type="application/octet-stream">${worker}</script>`);
    for (const { key, file, base64Sha256 } of grammars) { hashes[`grammar:${key}`] = base64Sha256; blocks.push(`<script type="application/octet-stream" data-grammar="${key}">${fs.readFileSync(path.join(packed, "grammars", file)).toString("base64")}</script>`); }
  }
  const code = await bundle("scene-entry.ts", { SCAN_BLOCK_HASHES: JSON.stringify(hashes), PLACER: JSON.stringify(await bundle("placer.ts", {})), SKINS: JSON.stringify(await bundle("skins.ts", {})), TUNER: JSON.stringify(await bundle("sound/tuner.ts", {})), STRIPS: JSON.stringify(await bundle("sound/strips.ts", {})) }), text = JSON.stringify(data);
  fs.mkdirSync(path.dirname(what.out), { recursive: true }); fs.writeFileSync(what.out, fs.readFileSync(path.join(here, "page.html"), "utf8").replace("__PALETTE__", () => paletteStylesheet(PALETTES[DEFAULT_PALETTE])).replace("__DATA__", () => text.replace(/</gu, "\\u003c")).replace("__BLOCKS__", () => blocks.join("\n")).replace("__CODE__", () => code.replace(/<\/(script)/giu, "<\\/$1")));
  lap(`${what.out}, ${(fs.statSync(what.out).size / 1048576).toFixed(1)} MB: ${data.systems.map(system => `${system.name} ${system.nest?.c ?? 0}`).join(", ")}`);
}
interface Commit { at: number; words: string; came: [string, number][]; changed: [string, number][]; left: [string, number][] }
/** Every change of a repository but its merges, oldest first. Counting lines is slow, so several count at once. */
async function commitsOf(root: string): Promise<Commit[]> {
  const run = (args: string[], input = ""): Promise<string> => new Promise((done, fail) => { const git = spawn("git", ["-C", root, ...args]), parts: Buffer[] = []; git.stdout.on("data", (part: Buffer) => parts.push(part)); git.on("error", fail); git.on("close", code => code ? fail(new Error(`git ${args[0]} ended with ${code}`)) : done(Buffer.concat(parts).toString("utf8"))); git.stdin.end(input); });
  const ids = (await run(["rev-list", "--reverse", "--no-merges", "HEAD"])).trim().split("\n"), hands = 14, share = Math.ceil(ids.length / hands / 4), texts: string[] = [], jobs = Array.from({ length: Math.ceil(ids.length / share) }, (_, i) => i);
  await Promise.all(Array.from({ length: hands }, async () => { for (let i = jobs.shift(); i !== undefined; i = jobs.shift()) texts[i] = await run(["log", "--no-walk=unsorted", "--stdin", "--raw", "--numstat", "--no-renames", "--format=%x01%cI%x02%s"], ids.slice(i * share, (i + 1) * share).join("\n")); }));
  return texts.join("").split("\x01").slice(1).map(entry => {
    const [head, ...rows] = entry.split("\n"), [date, words] = head.split("\x02"), fate = new Map<string, string>(), lines = new Map<string, number>(); for (const row of rows) { if (row[0] === ":") { const [facts, at] = row.split("\t"); fate.set(at, facts.split(" ")[4][0]); } else if (row) { const [more, less, at] = row.split("\t"); lines.set(at, (Number(more) || 0) + (Number(less) || 0)); } }
    const one: Commit = { at: Date.parse(date), words, came: [], changed: [], left: [] }; for (const [at, how] of fate) (how === "A" ? one.came : how === "D" ? one.left : one.changed).push([at, lines.get(at) ?? 0]); return one; });
}
