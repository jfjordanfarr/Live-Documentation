/**
 * @file make.mts
 * @description Makes a page of the one scene from a scan: npx tsx make.mts <what.json>. That file says which scan and board
 * (`scan`, `board`), which lock file (`lock`), which history and how many of its days (`history`, `days`), which repository
 * the single changes are read from (`git`, `since`), what is told (`trips`), and where the page goes (`out`).
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { DEFAULT_PALETTE, PALETTES, paletteStylesheet } from "../../../../../../../packages/explorer/src/client/palette";
import { readStoredFormGraph } from "../../../../../../../packages/engine/src/live-docs/graphFiles";
import { readLock } from "../../../../../../../packages/engine/src/live-docs/lockFiles";
import type { SceneData } from "../../../../../../../packages/explorer/src/client/scene/payload";
import { buildScene } from "../../../../../../../scripts/live-documentation/sceneBuild";

interface What { scan: string; board: string; lock?: string; aside?: string[]; history?: string; days?: number; every?: "commit" | "day"; git?: string; since?: string; until?: string; last?: number; inside?: string; trips?: SceneData["trips"]; map?: string; tuned?: [number, number]; title?: string; /** Whether folders can be added to the board in the page, which then carries the scanner. */ newcomers?: boolean; out: string }
/** With KEEP set to a file, what was placed is kept there, and taken from there the next time, so that only the page is built. */
const KEEP = process.env.KEEP;
const what = JSON.parse(fs.readFileSync(process.argv[2], "utf8")) as What, started = performance.now(), lap = (words: string): void => console.log(`${((performance.now() - started) / 1000).toFixed(1).padStart(6)} s  ${words}`);
if (KEEP && fs.existsSync(KEEP)) { await page({ ...JSON.parse(fs.readFileSync(KEEP, "utf8")) as SceneData, ...(what.map ? { page: what.map } : {}) }); process.exit(0); }
let said = ""; const graph = await readStoredFormGraph(what.scan); lap(`${Object.keys(graph.files).length} files read`);
const data = await buildScene({ graph, board: { text: fs.readFileSync(what.board, "utf8"), path: "board.md" }, lock: what.lock ? readLock(what.lock, fs.readFileSync(what.lock, "utf8")) : null, aside: what.aside, history: what.history ? new Uint8Array(fs.readFileSync(what.history)) : undefined, days: what.days, git: what.git, since: what.since, until: what.until, last: what.last, tuned: what.tuned, say: (words, share) => { const line = `${words.split(",")[0]} ${share === undefined ? "" : Math.floor(share * 10)}`; if (line !== said) { said = line; lap(share === undefined ? words : `${words} ${Math.round(share * 100)}%`); } } });
if (what.title) data.title = what.title; if (what.trips) data.trips = what.trips; if (what.map) data.page = what.map;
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
