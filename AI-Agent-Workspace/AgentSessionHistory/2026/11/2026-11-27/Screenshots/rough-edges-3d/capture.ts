/**
 * The 3D rough edges builder's capture of 2026-11-27: the pictures behind four things the owner met on the day's links,
 * on the built Explorer of this repository's own bundle, at 1440 x 900, one device pixel to a CSS pixel. Each choice is
 * the one a viewer's saved tuning holds; nothing of the page is changed. What each sphere is drawn as is read from the
 * submitted buffers (`tests/e2e/force-graph-observation.ts`) and printed beside the picture. Run from the repository's
 * root after `npm run build` and `npm run live-docs:visualize`, through the lane, one part at a time:
 *
 *   node scripts/browser-lane.mjs --label <who> -- npx tsx --tsconfig tsconfig.base.json AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Screenshots/rough-edges-3d/capture.ts <part> [label]
 *
 * Parts: documents <label>, documents:sheet <x> <y>, naming <label>, naming:sheet, pins <label>, pinned, pinned:sheet,
 * neighbours <label>, neighbours:sheet, links. A label names the build; ROUGH_EDGES_SITE points at another build's site
 * (`npm run live-docs:visualize -- --output <dir>`) for one side of a matched pair.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import path from "node:path";

import { chromium, type Browser, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT, type UrlStateSnapshot } from "../../../../../../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../../../../../../packages/explorer/src/client/persistence/local-storage";
import { EMPTY_PIN_SET, retainFile } from "../../../../../../../packages/explorer/src/client/views/pin-state";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { observeGraph, renderedLinks, renderedNodes } from "../../../../../../../tests/e2e/force-graph-observation";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Screenshots/rough-edges-3d");
const require = createRequire(path.join(ROOT, "package.json"));
/** The built site: this checkout's, or another build named by ROUGH_EDGES_SITE for one side of a matched pair. */
const SITE = process.env.ROUGH_EDGES_SITE ?? path.join(ROOT, "dist/explorer");
const CLIENT = "packages/explorer/src/client";
const TYPES = `${CLIENT}/types.ts`;
const PALETTE = `${CLIENT}/palette.ts`;
const VIEWPORT = { width: 1440, height: 900 };
const say = (line: string): void => { console.log(line); fs.appendFileSync(path.join(OUT, "measurements.txt"), `${line}\n`); };

interface Open { palette?: string; snapshot: Partial<UrlStateSnapshot> }

async function open(browser: Browser, origin: string, { palette, snapshot }: Open): Promise<{ page: Page; close(): Promise<void> }> {
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  const tuning = { localMap: { arrival: "reading", searchStarts: 0 }, ...(palette ? { appearance: { palette } } : {}) };
  // tsx keeps functions' names with a helper of its own, which the functions this script hands the page call.
  await context.addInitScript("globalThis.__name = target => target;");
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), { key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning }) });
  const page = await context.newPage();
  await observeGraph(page);
  await page.goto(`${origin}/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, ...snapshot })}`);
  if (snapshot.perspective === "2d") await page.waitForSelector("#map-container .node-card", { timeout: 60_000 }).then(() => page.waitForTimeout(4000));
  else await settled(page);
  await page.mouse.move(VIEWPORT.width - 5, VIEWPORT.height - 5);
  await page.waitForTimeout(600);
  return { page, close: () => context.close() };
}

async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const graph = document.getElementById("graph-svg");
    return graph?.getAttribute("aria-busy") === "false" && !graph.dataset.building;
  }, undefined, { timeout: 150_000, polling: 250 });
  await page.waitForTimeout(1500);
}

const shortName = (id: string): string => id.split("/").pop()!;
const stats = async (page: Page): Promise<string> => ((await page.locator("#stats-line").textContent()) ?? "").replace(/\s+/g, " ").trim();
const legend = (page: Page): Promise<string> => page.evaluate(() => [...document.querySelectorAll("#spatial-legend .legend-row")].map(row => (row.textContent ?? "").replace(/\s+/g, " ").trim()).filter(Boolean).join(" | "));
const pinCount = (page: Page): Promise<string> => page.evaluate(() => [...document.querySelectorAll("button")].map(button => (button.textContent ?? "").trim()).find(text => /^\d+ pins?$/.test(text)) ?? "no pin count");
/** The names standing in the picture, each with its node and whether it reads as context (dimmed). */
const names = (page: Page): Promise<Array<{ id: string; text: string; context: string; pinned: boolean; x: number; y: number }>> => page.evaluate(() =>
  [...document.querySelectorAll<HTMLElement>("#graph-svg .force-graph-label, #graph-svg .force-graph-focus")].filter(label => !label.hidden).map(label => {
    const box = label.getBoundingClientRect();
    return { id: label.dataset.nodeId ?? "", text: (label.textContent ?? "").trim(), context: label.dataset.context ?? "", pinned: label.dataset.pinned === "true", x: box.x, y: box.y };
  }));

async function shot(page: Page, name: string, clip?: { x: number; y: number; width: number; height: number }): Promise<string> {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, ...(clip ? { clip } : {}) });
  return file;
}

/** A rectangle around a point, kept inside the viewport. */
const around = (x: number, y: number, width: number, height = width) => ({
  x: Math.max(0, Math.min(VIEWPORT.width - width, x - width / 2)), y: Math.max(0, Math.min(VIEWPORT.height - height, y - height / 2)), width, height
});

const subject3d = (id: string, hops: number, extra: Partial<UrlStateSnapshot> = {}): Partial<UrlStateSnapshot> =>
  ({ view: "map", perspective: "3d", spatialLayout: "connections", selectedNodeId: id, layout: { forceGraph: { hops } }, ...extra });

/** What the page drew of the documents: how many, how large, how strong, how many named. */
async function documentReport(page: Page, label: string): Promise<void> {
  const nodes = await renderedNodes(page), links = await renderedLinks(page), named = new Set((await names(page)).map(name => name.id));
  const docs = nodes.filter(node => node.id.startsWith("related:"));
  const wires = links.filter(link => link.kind === "related-doc" || link.kind === "cited-by");
  const radii = docs.map(doc => doc.screenRadius), opacities = docs.map(doc => doc.opacity);
  const range = (values: number[], digits = 1): string => values.length ? `${Math.min(...values).toFixed(digits)} to ${Math.max(...values).toFixed(digits)}` : "none";
  say(`${label}: ${nodes.length} spheres, ${docs.length} documents (radius ${range(radii)} px, opacity ${range(opacities, 2)}, ${docs.filter(doc => named.has(doc.id)).length} named), ${wires.length} document wires`);
  const subject = nodes.find(node => node.id === TYPES);
  if (subject) say(`  types.ts at ${subject.x.toFixed(0)},${subject.y.toFixed(0)}, ${subject.screenRadius.toFixed(1)} px, opacity ${subject.opacity.toFixed(2)}`);
  say(`  ${await stats(page)}`);
  say(`  key: ${await legend(page)}`);
  for (const doc of docs.slice(0, 10)) say(`  ${doc.id.slice(8)}: ${doc.screenRadius.toFixed(1)} px, opacity ${doc.opacity.toFixed(2)}${named.has(doc.id) ? ", named" : ""}`);
}

async function documents(browser: Browser, origin: string): Promise<void> {
  const label = process.argv[3] ?? "now";
  for (const palette of ["graphiteVivid", "moonlitInk"]) for (const hops of [1, 0]) {
    const pins = { entries: [{ nodeId: TYPES, symbol: "*" }] };
    for (const switches of [{ showRelatedDocs: false, showCitingDocs: false }, { showRelatedDocs: true, showCitingDocs: false }, { showRelatedDocs: true, showCitingDocs: true }]) {
      if (palette === "moonlitInk" && !switches.showRelatedDocs) continue;
      const { page, close } = await open(browser, origin, { palette, snapshot: subject3d(TYPES, hops, { pinSet: pins, filters: { showTests: true, showAssets: false, ...switches } }) });
      const name = `documents-${label}-${hops}-hop-${switches.showRelatedDocs ? switches.showCitingDocs ? "both" : "related" : "neither"}${palette === "moonlitInk" ? "-moonlitInk" : ""}`;
      await documentReport(page, `${name}`);
      await shot(page, `${name}.png`);
      // Close, about the subject: what an eye looking for the documents meets first.
      const subject = (await renderedNodes(page)).find(node => node.id === TYPES);
      if (subject && switches.showRelatedDocs && !switches.showCitingDocs) await shot(page, `${name}-close.png`, around(subject.x, subject.y, 480));
      await close();
    }
  }
}

/**
 * Lay pictures side by side in one sheet, each under its caption; a picture may be a crop of a saved one, so that a
 * picture of a build no longer at hand is cropped as its twin is.
 */
async function sheet(browser: Browser, name: string, pictures: Array<{ file: string; caption: string; clip?: { x: number; y: number; width: number; height: number } }>, zoom = 1): Promise<void> {
  const context = await browser.newContext({ viewport: { width: 400, height: 300 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const cells = pictures.map(({ file, caption, clip }) => {
    const source = `data:image/png;base64,${fs.readFileSync(path.join(OUT, file)).toString("base64")}`;
    const image = clip ? `<div style="zoom:${zoom};width:${clip.width}px;height:${clip.height}px;overflow:hidden"><img style="margin:${-clip.y}px 0 0 ${-clip.x}px" src="${source}"></div>` : `<img src="${source}">`;
    return `<figure>${image}<figcaption>${caption}</figcaption></figure>`;
  }).join("");
  await page.setContent(`<!doctype html><style>body{margin:0;background:#202024;font:14px system-ui;color:#ddd;display:flex;gap:12px;padding:12px;width:max-content}figure{margin:0;max-width:min-content}img{display:block;image-rendering:pixelated}figcaption{padding:6px 2px}</style>${cells}`);
  await page.locator("body").screenshot({ path: path.join(OUT, name) });
  await context.close();
}

/** The documents as they stood and as mended, close about types.ts at one hop, the same rectangle of each frame. */
async function documentsSheet(browser: Browser): Promise<void> {
  const clip = around(Number(process.argv[3] ?? 847), Number(process.argv[4] ?? 441), 480);
  await sheet(browser, "documents-matched-1-hop-close.png", [
    { file: "documents-before-1-hop-related.png", caption: "As it stood: a file with no symbols' size, dimmed as the frontier", clip },
    { file: "documents-after-1-hop-related.png", caption: "Mended: the folders' size, at full strength", clip }
  ]);
}

/**
 * One side of the naming pair: `types.ts` pinned at zero hops with Show Related Docs on, as built (its documents named
 * by Name At) or on a build that names the documents one step away at rest as it names the lone files there.
 */
async function naming(browser: Browser, origin: string): Promise<void> {
  const label = process.argv[3] ?? "built";
  const { page, close } = await open(browser, origin, { snapshot: subject3d(TYPES, 0, { pinSet: { entries: [{ nodeId: TYPES, symbol: "*" }] },
    filters: { showTests: true, showAssets: false, showRelatedDocs: true, showCitingDocs: false } }) });
  await documentReport(page, `naming-${label}`);
  const shown = await names(page);
  say(`  names at rest: ${shown.map(name => name.text).join(", ")}`);
  const subject = (await renderedNodes(page)).find(node => node.id === TYPES)!;
  await shot(page, `naming-${label}.png`);
  await shot(page, `naming-${label}-close.png`, around(subject.x, subject.y, 560));
  await close();
}

async function namingSheet(browser: Browser): Promise<void> {
  await sheet(browser, "naming-matched-close.png", [
    { file: "naming-built-close.png", caption: "As built: the documents named by Name At, so none at this framing" },
    { file: "naming-at-rest-close.png", caption: "Proposed: named at rest one step away, as the lone files there are" }
  ]);
}

/** The subject's name after one press, as the page stood before the glyph and with it, three times its size. */
async function pinnedSheet(browser: Browser): Promise<void> {
  const clip = around(851, 487, 200, 64);
  await sheet(browser, "pinned-matched-one-press.png", [
    { file: "pins-after-2-one-press.png", caption: "One press, before the glyph", clip },
    { file: "pins-glyph-2-one-press.png", caption: "One press, with the glyph", clip }
  ], 3);
}

/** A press on the subject, and a second, from "subject, not pinned" and from nothing asked about. */
async function pins(browser: Browser, origin: string): Promise<void> {
  const label = process.argv[3] ?? "now";
  const look = async (page: Page, step: string): Promise<{ x: number; y: number } | undefined> => {
    const nodes = await renderedNodes(page), subject = nodes.find(node => node.id === PALETTE);
    const address = new URL(page.url()).searchParams.get("s") ?? "";
    say(`${label} ${step}: ${nodes.length} spheres, ${await pinCount(page)}, subject ${subject ? `at ${Math.round(subject.x)},${Math.round(subject.y)}, opacity ${subject.opacity.toFixed(2)}` : "not drawn"}; ${await stats(page)}; selected ${await page.evaluate(() => document.querySelector("#graph-svg .force-graph-focus")?.textContent ?? "")}; address ${address.length} chars`);
    return subject ? { x: subject.x, y: subject.y } : undefined;
  };
  const press = async (page: Page, at: { x: number; y: number }): Promise<void> => {
    await page.mouse.move(at.x, at.y);
    await page.waitForTimeout(700);
    await page.mouse.click(at.x, at.y);
    await settled(page);
    await page.mouse.move(VIEWPORT.width - 5, VIEWPORT.height - 5);
    await page.waitForTimeout(600);
  };
  {
    const { page, close } = await open(browser, origin, { snapshot: subject3d(PALETTE, 0) });
    const first = await look(page, "subject not pinned, as the link lands");
    await shot(page, `pins-${label}-1-lands.png`);
    if (first) await press(page, first);
    const second = await look(page, "after one press");
    await shot(page, `pins-${label}-2-one-press.png`);
    if (second) await press(page, second);
    await look(page, "after a second press");
    await shot(page, `pins-${label}-3-second-press.png`);
    await close();
  }
}

/**
 * The pin on the sphere's name: `palette.ts` the subject and not pinned beside `types.ts` pinned, the subject's name and a
 * pin's side by side; the same after a press on `palette.ts`; and the 2D card of `palette.ts` pinned, whose Pin the
 * glyph is meant to be the twin of. Under Graphite Vivid and Moonlit Ink.
 */
async function pinned(browser: Browser, origin: string): Promise<void> {
  for (const palette of ["graphiteVivid", "moonlitInk"]) {
    const suffix = palette === "moonlitInk" ? "-moonlitInk" : "";
    const { page, close } = await open(browser, origin, { palette, snapshot: subject3d(PALETTE, 0, { pinSet: { entries: [{ nodeId: TYPES, symbol: "*" }] } }) });
    const both = async (): Promise<{ x: number; y: number }> => {
      const nodes = await renderedNodes(page), a = nodes.find(node => node.id === PALETTE)!, b = nodes.find(node => node.id === TYPES)!;
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    };
    say(`pinned${suffix}, palette.ts the subject, types.ts pinned: ${JSON.stringify(await names(page))}`);
    await shot(page, `pinned-subject-and-pin${suffix}.png`);
    let centre = await both();
    await shot(page, `pinned-subject-and-pin${suffix}-close.png`, around(centre.x, centre.y, 560, 420));
    const subject = (await renderedNodes(page)).find(node => node.id === PALETTE)!;
    await page.mouse.move(subject.x, subject.y);
    await page.waitForTimeout(700);
    await page.mouse.click(subject.x, subject.y);
    await settled(page);
    await page.mouse.move(VIEWPORT.width - 5, VIEWPORT.height - 5);
    await page.waitForTimeout(800);
    say(`pinned${suffix}, after a press on palette.ts: ${await pinCount(page)}; ${JSON.stringify(await names(page))}`);
    centre = await both();
    await shot(page, `pinned-both${suffix}-close.png`, around(centre.x, centre.y, 560, 420));
    await close();
    const card = await open(browser, origin, { palette, snapshot: { view: "map", perspective: "2d", selectedNodeId: PALETTE, pinSet: { entries: [{ nodeId: PALETTE, symbol: "*" }] } } });
    const box = await card.page.locator(`#map-container .node-card[data-id="${PALETTE}"]`).first().boundingBox();
    // The card's head, its name at the left and its Pin among the actions at the right.
    if (box) await shot(card.page, `pinned-2d-card${suffix}.png`, around(box.x + box.width / 2, box.y + 45, Math.min(VIEWPORT.width, Math.ceil(box.width) + 40), 110));
    await card.close();
  }
}

/**
 * One side of the neighbours' pair (pictures only, the product unchanged): `palette.ts` pinned at zero hops, as built, or
 * on a build of my own that draws what is one step away at full strength, the label naming the build. The same link,
 * settle and camera on both sides; the pointer away, then the pointer resting on the subject.
 */
async function neighbours(browser: Browser, origin: string): Promise<void> {
  const label = process.argv[3] ?? "built";
  for (const palette of ["graphiteVivid", "moonlitInk"]) {
    const suffix = palette === "moonlitInk" ? "-moonlitInk" : "";
    const { page, close } = await open(browser, origin, { palette, snapshot: subject3d(PALETTE, 0, { pinSet: { entries: [{ nodeId: PALETTE, symbol: "*" }] } }) });
    const nodes = await renderedNodes(page), subject = nodes.find(node => node.id === PALETTE)!;
    say(`neighbours ${label}${suffix}: ${nodes.map(node => `${shortName(node.id)} ${node.opacity.toFixed(2)}`).join(", ")}; names ${JSON.stringify((await names(page)).map(name => [name.text, name.context]))}`);
    say(`  palette.ts at ${subject.x.toFixed(0)},${subject.y.toFixed(0)}`);
    await shot(page, `neighbours-${label}${suffix}.png`);
    await close();
  }
}

async function neighboursSheet(browser: Browser): Promise<void> {
  // The same rectangle of every frame, wide enough for the subject, the lone file, both bubbles and every name.
  const clip = around(1060, 530, 620, 500);
  for (const suffix of ["", "-moonlitInk"]) {
    await sheet(browser, `neighbours-matched${suffix}.png`, [
      { file: `neighbours-built${suffix}.png`, caption: "As built: one step away dimmed as the frontier", clip },
      { file: `neighbours-middle${suffix}.png`, caption: "Middle: names at full, bodies at 0.6", clip },
      { file: `neighbours-full${suffix}.png`, caption: "Full: one step away as strong as the subject", clip }
    ]);
  }
}

/** The owner's links, each with its subject pinned as a 3D press pins it (`retainFile`), opened as they are given: what each draws. */
async function links(browser: Browser, origin: string): Promise<void> {
  const linkOf = (id: string, hops: number, docs: boolean): string => `/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", perspective: "3d", spatialLayout: "connections",
    selectedNodeId: id, pinSet: retainFile(EMPTY_PIN_SET, id), layout: { forceGraph: { hops } } as UrlStateSnapshot["layout"],
    filters: { showTests: true, showAssets: false, showRelatedDocs: docs, showCitingDocs: false } })}`;
  for (const [name, address] of [["types.ts, zero hops, Show Related Docs", linkOf(TYPES, 0, true)], ["types.ts, one hop, Show Related Docs", linkOf(TYPES, 1, true)],
    ["palette.ts, zero hops", linkOf(PALETTE, 0, false)]] as const) {
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
    await context.addInitScript("globalThis.__name = target => target;");
    const page = await context.newPage();
    await observeGraph(page);
    await page.goto(`${origin}${address}`);
    await settled(page);
    await page.mouse.move(VIEWPORT.width - 5, VIEWPORT.height - 5);
    await page.waitForTimeout(600);
    const nodes = await renderedNodes(page), shown = await names(page);
    say(`link ${name}: ${address}`);
    say(`  ${nodes.length} spheres, ${nodes.filter(node => node.id.startsWith("related:")).length} documents; ${await pinCount(page)}; names: ${shown.map(label => `${label.text}${label.pinned ? " (pin glyph)" : ""}`).join(", ")}`);
    await context.close();
  }
}

async function main(): Promise<void> {
  fs.mkdirSync(OUT, { recursive: true });
  const port = await new Promise<number>((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => { const chosen = (server.address() as net.AddressInfo).port; server.close(() => resolve(chosen)); });
  });
  const server = spawn(process.execPath, [require.resolve("http-server/bin/http-server"), SITE, "-p", String(port), "-a", "127.0.0.1", "-c-1", "--silent"], { stdio: "ignore" });
  await new Promise(resolve => setTimeout(resolve, 1500));
  const browser = await chromium.launch(browserLaunchOptions());
  const origin = `http://127.0.0.1:${port}`;
  const parts: Record<string, (browser: Browser, origin: string) => Promise<void>> = { documents, "documents:sheet": documentsSheet, naming, "naming:sheet": namingSheet, pins, pinned, "pinned:sheet": pinnedSheet,
    neighbours, "neighbours:sheet": neighboursSheet, links };
  try {
    const part = parts[process.argv[2] ?? ""];
    if (!part) throw new Error(`Name a part: ${Object.keys(parts).join(", ")}`);
    await part(browser, origin);
  } finally {
    await browser.close();
    server.kill();
  }
}

main().catch(error => { console.error(error); process.exit(1); });
