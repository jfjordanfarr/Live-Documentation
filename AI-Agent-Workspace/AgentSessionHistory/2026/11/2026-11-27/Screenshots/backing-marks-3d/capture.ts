/**
 * The 3D backing marks builder's capture of 2026-11-27: the trial's pictures on the built Explorer, this repository's own
 * bundle and the history sample, at 1440 x 900, one device pixel to a CSS pixel. Each choice is the one a viewer's saved
 * tuning holds; nothing of the page is changed. What each sphere wears is read from the submitted buffers
 * (`tests/e2e/force-graph-observation.ts`) and printed beside the picture. Run from the repository's root after
 * `npm run build` and `npm run e2e:bundles`, through the lane, one part at a time (each fits in a hold):
 *
 *   node scripts/browser-lane.mjs --label <who> -- npx tsx --tsconfig tsconfig.base.json AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Screenshots/backing-marks-3d/capture.ts <part>
 *
 * Parts: sheets, moonlit, client, sizes, switches, history, states, transition; and for the root's second round, the
 * matched sheet of the marks as built and as proportional: `matched:built` on a build of the first, `matched:proportional`
 * on a build of the second, then `matched:sheet`, which lays the two sides' pictures in pairs.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import path from "node:path";

import { chromium, type Browser, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT, type UrlStateSnapshot } from "../../../../../../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../../../../../../packages/explorer/src/client/persistence/local-storage";
import { observeGraph, renderedBacking, renderedBodyCarriers, renderedNodes } from "../../../../../../../tests/e2e/force-graph-observation";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Screenshots/backing-marks-3d");
const require = createRequire(path.join(ROOT, "package.json"));
const SITE = path.join(ROOT, "dist/explorer");
const CLIENT = "packages/explorer/src/client";
const SUBJECT = `${CLIENT}/palette.ts`;
const VIEWPORT = { width: 1440, height: 900 };
const say = (line: string): void => { console.log(line); fs.appendFileSync(path.join(OUT, "measurements.txt"), `${line}\n`); };

interface Open {
  choice?: "edge" | "rings"; palette?: string; wrappers?: "off" | "skin"; emphasis?: "dim" | "glow"; base?: string;
  snapshot: Partial<UrlStateSnapshot>;
}

async function open(browser: Browser, origin: string, { choice = "edge", palette, wrappers, emphasis, base = "/", snapshot }: Open): Promise<{ page: Page; close(): Promise<void> }> {
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  const tuning = { localMap: { backingMarks: choice, arrival: "reading", searchStarts: 0 }, ...(wrappers ? { forceGraph: { groupWrappers: wrappers } } : {}),
    ...(emphasis ? { history: { changeEmphasis: emphasis } } : {}), ...(palette ? { appearance: { palette } } : {}) };
  // tsx keeps functions' names with a helper of its own, which the functions this script hands the page call.
  await context.addInitScript("globalThis.__name = target => target;");
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), { key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning }) });
  const page = await context.newPage();
  await observeGraph(page);
  await page.goto(`${origin}${base}?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, ...snapshot })}`);
  if (snapshot.perspective === "3d") await settled3d(page); else await page.waitForSelector("#map-container .node-card", { timeout: 60_000 }).then(() => page.waitForTimeout(4000));
  await page.mouse.move(VIEWPORT.width - 5, VIEWPORT.height - 5);
  return { page, close: () => context.close() };
}

async function settled3d(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const graph = document.getElementById("graph-svg");
    return graph?.getAttribute("aria-busy") === "false" && !graph.dataset.building;
  }, undefined, { timeout: 120_000, polling: 250 });
  await page.waitForTimeout(800);
}

/** Every drawn sphere's marks, its place and size on screen. */
async function marks(page: Page) {
  const [backing, spheres] = await Promise.all([renderedBacking(page), renderedNodes(page)]);
  const byId = new Map(spheres.map(sphere => [sphere.id, sphere]));
  return backing.map(mark => ({ ...mark, x: byId.get(mark.id)!.x, y: byId.get(mark.id)!.y, r: byId.get(mark.id)!.screenRadius }));
}

const shortName = (id: string): string => id.split("/").pop()!;
async function report(page: Page, label: string): Promise<void> {
  const drawn = await marks(page);
  const worn = drawn.filter(mark => mark.rim !== "none" || mark.ringEnabled);
  const shown = worn.filter(mark => mark.rim === "documented" || mark.ringDrawn);
  say(`${label}: ${drawn.length} spheres, ${worn.length} with a mark by the facts, ${shown.length} large enough to carry it; `
    + shown.slice(0, 12).map(mark => `${shortName(mark.id)} (r ${mark.r.toFixed(1)} px, rim ${mark.rim}${mark.rimWidth ? ` ${mark.rimWidth.toFixed(2)} px` : ""}, ring ${mark.ringDrawn ? `${mark.ringCode} at ${mark.ringWidth.toFixed(2)} px` : "none"})`).join("; "));
}

async function shot(page: Page, name: string, clip?: { x: number; y: number; width: number; height: number }): Promise<string> {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, ...(clip ? { clip } : {}) });
  return file;
}

/** A square around a point, kept inside the viewport. */
const around = (x: number, y: number, size: number) => ({
  x: Math.max(0, Math.min(VIEWPORT.width - size, x - size / 2)), y: Math.max(0, Math.min(VIEWPORT.height - size, y - size / 2)), width: size, height: size
});

/** Lay pictures side by side in one sheet, each under its caption, scaled by `zoom` with no smoothing. */
async function sheet(browser: Browser, name: string, pictures: Array<{ file: string; caption: string }>, zoom = 1): Promise<void> {
  const context = await browser.newContext({ viewport: { width: 400, height: 300 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const cells = pictures.map(({ file, caption }) => `<figure><img style="zoom:${zoom}" src="data:image/png;base64,${fs.readFileSync(file).toString("base64")}"><figcaption>${caption}</figcaption></figure>`).join("");
  await page.setContent(`<!doctype html><style>body{margin:0;background:#202024;font:14px system-ui;color:#ddd;display:flex;gap:12px;padding:12px;width:max-content}figure{margin:0}img{display:block;image-rendering:pixelated}figcaption{padding:6px 2px}</style>${cells}`);
  await page.locator("body").screenshot({ path: path.join(OUT, name) });
  await context.close();
}

/** A card on the 2D map, a square holding its top left corner, where its ring and its edge both show. */
async function cardClip(page: Page, id: string, size: number) {
  const box = (await page.locator(`#map-container .node-card[data-id="${id}"]`).first().boundingBox())!;
  return around(box.x + size / 2 - 40, box.y + size / 2 - 40, size);
}
async function sphereClip(page: Page, id: string, size: number) {
  const sphere = (await marks(page)).find(mark => mark.id === id)!;
  return around(sphere.x, sphere.y, size);
}

const subject2d = (filters = { showTests: true, showAssets: false }): Partial<UrlStateSnapshot> => ({ view: "map", perspective: "2d", selectedNodeId: SUBJECT, filters });
const subject3d = (filters = { showTests: true, showAssets: false }): Partial<UrlStateSnapshot> => ({ view: "map", perspective: "3d", spatialLayout: "connections", selectedNodeId: SUBJECT, filters });

/** Lay rows of pictures one under another, each picture under its caption, each row under its title. */
async function grid(browser: Browser, name: string, rows: Array<{ title: string; pictures: Array<{ file: string; caption: string }> }>, zoom = 1): Promise<void> {
  const context = await browser.newContext({ viewport: { width: 400, height: 300 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const html = rows.map(({ title, pictures }) => `<section><h2>${title}</h2><div class="row">${pictures.map(({ file, caption }) =>
    `<figure><img style="zoom:${zoom}" src="data:image/png;base64,${fs.readFileSync(file).toString("base64")}"><figcaption>${caption}</figcaption></figure>`).join("")}</div></section>`).join("");
  await page.setContent(`<!doctype html><style>body{margin:0;background:#202024;font:14px system-ui;color:#ddd;padding:12px;width:max-content}h2{font-size:15px;margin:8px 2px}.row{display:flex;gap:12px}figure{margin:0}img{display:block;image-rendering:pixelated}figcaption{padding:6px 2px}</style>${html}`);
  await page.locator("body").screenshot({ path: path.join(OUT, name) });
  await context.close();
}

const MATCHED = path.join(OUT, "matched");
const PINNED = `${CLIENT}/types.ts`;
const SIZES = [12.5, 8.5, 7, 6, 5];

/**
 * One side of the matched sheet (the root's round of 2026-11-27): the same pictures, camera and crops for the marks as
 * built and as proportional, taken by two builds of the page. `label` names the build. Everything is placed by the
 * picture's own deterministic settle and by fixed wheel steps, and each crop is centred on a named file.
 */
async function matched(browser: Browser, origin: string, label: string): Promise<void> {
  fs.mkdirSync(MATCHED, { recursive: true });
  const file = (name: string): string => path.join("matched", `${label}-${name}.png`);
  // (a) The subject zoomed out by fixed wheel steps, taken at the first step at or under each radius.
  {
    const { page, close } = await open(browser, origin, { snapshot: subject3d() });
    const radius = async () => (await marks(page)).find(mark => mark.id === SUBJECT)!;
    const wanted = [...SIZES];
    for (let step = 0; step < 120 && wanted.length; step++) {
      const now = await radius();
      if (now.r <= wanted[0] + .3) {
        say(`matched ${label} size ${wanted[0]}: step ${step}, radius ${now.r.toFixed(2)} px, rim ${now.rim} ${now.rimWidth.toFixed(2)} px, ring ${now.ringDrawn ? `${now.ringWidth.toFixed(2)} px` : "none"}`);
        await shot(page, file(`size-${wanted[0]}`), around(now.x, now.y, 64));
        wanted.shift();
        continue;
      }
      await page.mouse.move(now.x, now.y + 60);
      await page.mouse.wheel(0, 30);
      await page.waitForTimeout(350);
      await page.mouse.move(VIEWPORT.width - 5, VIEWPORT.height - 5);
      await page.waitForTimeout(250);
    }
    await close();
  }
  // (b) types.ts pinned at one hop, whole and close; (d) the same under Rings.
  for (const choice of ["edge", "rings"] as const) {
    const { page, close } = await open(browser, origin, { choice, snapshot: { ...subject3d(), layout: { forceGraph: { hops: 1 } }, pinSet: { entries: [{ nodeId: PINNED, symbol: "*" }] } } });
    await report(page, `matched ${label}, types.ts pinned, ${choice}`);
    const pinned = (await marks(page)).find(mark => mark.id === PINNED)!;
    say(`  types.ts at (${pinned.x.toFixed(1)}, ${pinned.y.toFixed(1)}), ${pinned.r.toFixed(2)} px`);
    if (choice === "edge") await shot(page, file("pinned-whole"));
    await shot(page, file(`pinned-close-${choice}`), around(pinned.x, pinned.y, 420));
    await close();
  }
  // (c) The client folder popped, close, about types.ts.
  {
    const { page, close } = await open(browser, origin, { snapshot: { view: "map", perspective: "3d", spatialLayout: "connections", openDirectories: new Set([CLIENT]) } });
    const bubble = (await renderedBodyCarriers(page)).find(body => body.id.endsWith(CLIENT));
    if (bubble) {
      await page.mouse.click(bubble.x, bubble.y);
      await page.waitForTimeout(500);
      await settled3d(page);
      await page.mouse.move(VIEWPORT.width - 5, VIEWPORT.height - 5);
      await page.waitForTimeout(600);
      await report(page, `matched ${label}, the client folder popped`);
      const centre = (await marks(page)).find(mark => mark.id === PINNED)!;
      say(`  types.ts at (${centre.x.toFixed(1)}, ${centre.y.toFixed(1)}), ${centre.r.toFixed(2)} px`);
      await shot(page, file("client-close"), around(centre.x, centre.y, 420));
    }
    await close();
  }
}

/** The matched sheet from both sides' pictures. */
async function matchedSheet(browser: Browser): Promise<void> {
  const side = (label: string, name: string): string => path.join(MATCHED, `${label}-${name}.png`);
  const titles = { built: "As built: 2 px from 8 px radius, a quarter of the radius below, cut at 5 px", proportional: "Proportional: 2 px from 12 px radius, a sixth below, fading in from 5 to 6.5 px" };
  await grid(browser, "matched-sizes.png", (["built", "proportional"] as const).map(label => ({ title: titles[label],
    pictures: [...SIZES].reverse().map(size => ({ file: side(label, `size-${size}`), caption: `about ${size} px` })) })), 4);
  await grid(browser, "matched-pinned-whole.png", [{ title: "types.ts pinned at one hop", pictures: (["built", "proportional"] as const).map(label => ({ file: side(label, "pinned-whole"), caption: titles[label] })) }], .6);
  for (const [name, title] of [["pinned-close-edge", "types.ts pinned, close"], ["client-close", "The client folder popped, close"], ["pinned-close-rings", "types.ts pinned, close, under Rings"]] as const) {
    await grid(browser, `matched-${name}.png`, [{ title, pictures: (["built", "proportional"] as const).map(label => ({ file: side(label, name), caption: titles[label] })) }]);
  }
}

const parts: Record<string, (browser: Browser, origin: string) => Promise<void>> = {
  "matched:built": (browser, origin) => matched(browser, origin, "built"),
  "matched:proportional": (browser, origin) => matched(browser, origin, "proportional"),
  "matched:sheet": browser => matchedSheet(browser),
  /** palette.ts in 2D and in 3D under each choice, whole and close, and the 3D key. */
  async sheets(browser, origin) {
    for (const choice of ["edge", "rings"] as const) await subjectSheet(browser, origin, choice);
  },
  async moonlit(browser, origin) {
    for (const choice of ["edge", "rings"] as const) await subjectSheet(browser, origin, choice, "moonlitInk");
  },
  /** The client folder at zero hops, and after one press on its bubble. */
  async client(browser, origin) {
    const { page, close } = await open(browser, origin, { snapshot: { view: "map", perspective: "3d", spatialLayout: "connections", openDirectories: new Set([CLIENT]) } });
    await report(page, "the client folder at zero hops");
    await shot(page, "client-zero-hops.png");
    const bubbles = (await renderedBodyCarriers(page)).filter(body => body.id.endsWith(CLIENT));
    say(`  bubbles of the client folder: ${bubbles.map(body => `${body.id} at (${body.x.toFixed(0)}, ${body.y.toFixed(0)}) holding ${body.files.length} drawn cells`).join("; ")}`);
    if (bubbles.length) {
      await page.mouse.click(bubbles[0].x, bubbles[0].y);
      await page.waitForTimeout(500);
      await settled3d(page);
      await page.mouse.move(VIEWPORT.width - 5, VIEWPORT.height - 5);
      await page.waitForTimeout(600);
      await report(page, "the client folder after one press on its bubble");
      await shot(page, "client-popped.png");
      const big = (await marks(page)).filter(mark => mark.rim === "documented" || mark.ringDrawn).sort((a, b) => b.r - a.r)[0];
      if (big) await shot(page, "client-popped-close.png", around(big.x, big.y, 420));
    }
    await close();
  },
  /** A marked sphere zoomed out until its marks stop, at the size where they stop, and one step larger. */
  async sizes(browser, origin) {
    const { page, close } = await open(browser, origin, { snapshot: subject3d() });
    const canvas = (await page.locator("#graph-svg canvas").boundingBox())!;
    const radius = async () => (await marks(page)).find(mark => mark.id === SUBJECT)!.r;
    const pictures: Array<{ file: string; caption: string }> = [];
    let previous = await radius();
    say(`sizes: palette.ts starts ${previous.toFixed(2)} px in radius`);
    for (let step = 0; step < 80 && previous >= 3.5; step++) {
      const sphere = (await marks(page)).find(mark => mark.id === SUBJECT)!;
      await page.mouse.move(sphere.x, sphere.y + 60);
      await page.mouse.wheel(0, 60);
      await page.waitForTimeout(350);
      const now = await radius();
      const wanted = [{ at: 12, name: "size-12" }, { at: 8, name: "size-8" }, { at: 5.6, name: "size-cutoff-drawn" }, { at: 4.95, name: "size-cutoff-gone" }];
      for (const { at, name } of wanted) if (previous > at && now <= at + (at === 4.95 ? 0 : .6) && !pictures.some(picture => picture.file.endsWith(`${name}.png`))) {
        await page.mouse.move(canvas.x + canvas.width - 5, canvas.y + canvas.height - 5);
        await page.waitForTimeout(500);
        const drawn = (await marks(page)).find(mark => mark.id === SUBJECT)!;
        say(`  ${name}: radius ${drawn.r.toFixed(2)} px, rim ${drawn.rim} ${drawn.rimWidth.toFixed(2)} px, ring ${drawn.ringDrawn ? `drawn ${drawn.ringWidth.toFixed(2)} px` : "not drawn"}`);
        pictures.push({ file: await shot(page, `${name}.png`, around(drawn.x, drawn.y, 64)), caption: `${drawn.r.toFixed(1)} px radius` });
      }
      previous = now;
    }
    await sheet(browser, "sizes.png", pictures.reverse(), 4);
    await close();
  },
  /** Show Tests off, the subject in 2D and in 3D; Group Wrappers Off under each choice. */
  async switches(browser, origin) {
    const filters = { showTests: false, showAssets: false };
    const two = await open(browser, origin, { snapshot: subject2d(filters) });
    const twoFile = await shot(two.page, "tests-off-2d.png");
    const twoClose = await shot(two.page, "tests-off-2d-close.png", await cardClip(two.page, SUBJECT, 420));
    await two.close();
    const three = await open(browser, origin, { snapshot: subject3d(filters) });
    await report(three.page, "Show Tests off, 3D");
    const threeFile = await shot(three.page, "tests-off-3d.png");
    const threeClose = await shot(three.page, "tests-off-3d-close.png", await sphereClip(three.page, SUBJECT, 420));
    await three.close();
    await sheet(browser, "tests-off.png", [{ file: twoClose, caption: "2D, Show Tests off" }, { file: threeClose, caption: "3D, Show Tests off" }]);
    void twoFile; void threeFile;
    for (const choice of ["edge", "rings"] as const) {
      const off = await open(browser, origin, { choice, wrappers: "off", snapshot: subject3d() });
      await report(off.page, `Group Wrappers Off, ${choice}`);
      await shot(off.page, `wrappers-off-${choice}.png`);
      await shot(off.page, `wrappers-off-${choice}-close.png`, await sphereClip(off.page, SUBJECT, 420));
      await off.page.locator("#spatial-legend").screenshot({ path: path.join(OUT, `legend-wrappers-off-${choice}.png`) });
      await off.close();
    }
  },
  /** The history sample today, under Dim and Glow, and at a past moment. */
  async history(browser, origin) {
    const data = await (await fetch(`${origin}/samples/history/explorer-data.json`)).json() as { history: { file: string } };
    const sequence = await (await fetch(`${origin}/samples/history/${data.history.file}`)).json() as { steps: Array<{ commit: { id: string; subject: string } }> };
    const last = sequence.steps[sequence.steps.length - 1].commit, first = sequence.steps[0].commit;
    for (const [name, commit, emphasis] of [["history-today-dim", last.id, "dim"], ["history-today-glow", last.id, "glow"], ["history-past", first.id, "dim"]] as const) {
      const { page, close } = await open(browser, origin, { base: "/samples/history/", emphasis, snapshot: { view: "map", perspective: "3d", spatialLayout: "connections", openDirectories: new Set([""]), commit } });
      await report(page, `${name} (${commit === last.id ? `today's step, "${last.subject}"` : `the first step, "${first.subject}"`})`);
      await shot(page, `${name}.png`);
      await close();
    }
  },
  /** A marked sphere selected (the subject), pinned, and hovered. */
  async states(browser, origin) {
    // At one hop, where marked neighbours stand free.
    const { page, close } = await open(browser, origin, { snapshot: { ...subject3d(), layout: { forceGraph: { hops: 1 } } } });
    const neighbour = (await marks(page)).filter(mark => mark.id !== SUBJECT && mark.rim === "documented" && mark.ringDrawn).sort((a, b) => b.r - a.r)[0];
    say(`states: the marked neighbour is ${neighbour?.id ?? "none"}`);
    const selected = await shot(page, "state-selected.png", await sphereClip(page, SUBJECT, 300));
    await page.mouse.move((await marks(page)).find(mark => mark.id === SUBJECT)!.x, (await marks(page)).find(mark => mark.id === SUBJECT)!.y);
    await page.waitForTimeout(900);
    const hovered = await shot(page, "state-hovered.png", await sphereClip(page, SUBJECT, 300));
    await close();
    const pictures = [{ file: selected, caption: "palette.ts, the subject" }, { file: hovered, caption: "palette.ts hovered" }];
    if (neighbour) {
      const pinned = await open(browser, origin, { snapshot: { ...subject3d(), layout: { forceGraph: { hops: 1 } }, pinSet: { entries: [{ nodeId: neighbour.id, symbol: "*" }] } } });
      await report(pinned.page, `${shortName(neighbour.id)} pinned`);
      pictures.push({ file: await shot(pinned.page, "state-pinned.png", await sphereClip(pinned.page, neighbour.id, 300)), caption: `${shortName(neighbour.id)} pinned` });
      await shot(pinned.page, "state-pinned-whole.png");
      await pinned.close();
    }
    await sheet(browser, "states.png", pictures);
  },
  /** The change of perspective, 2D to 3D and back, at its start, middle and end. */
  async transition(browser, origin) {
    const { page, close } = await open(browser, origin, { snapshot: subject2d() });
    const frames: Array<{ file: string; caption: string }> = [];
    await page.getByRole("button", { name: "3D", exact: true }).click();
    const start = Date.now();
    for (const at of [150, 500, 900, 1250]) {
      await page.waitForTimeout(Math.max(0, at - (Date.now() - start)));
      const progress = await page.locator(".perspective-transition").getAttribute("data-progress").catch(() => null);
      frames.push({ file: await shot(page, `to-3d-${at}.png`), caption: `to 3D, ${at} ms (progress ${progress ?? "done"})` });
    }
    await settled3d(page);
    frames.push({ file: await shot(page, "to-3d-end.png"), caption: "3D, settled" });
    await sheet(browser, "transition-to-3d.png", frames, .45);
    const back: Array<{ file: string; caption: string }> = [];
    await page.getByRole("button", { name: "2D", exact: true }).click();
    const begun = Date.now();
    for (const at of [150, 700, 1250]) {
      await page.waitForTimeout(Math.max(0, at - (Date.now() - begun)));
      const progress = await page.locator(".perspective-transition").getAttribute("data-progress").catch(() => null);
      back.push({ file: await shot(page, `to-2d-${at}.png`), caption: `to 2D, ${at} ms (progress ${progress ?? "done"})` });
    }
    await sheet(browser, "transition-to-2d.png", back, .45);
    await close();
  }
};

async function subjectSheet(browser: Browser, origin: string, choice: "edge" | "rings", palette?: string): Promise<void> {
  const suffix = `${choice}${palette ? `-${palette}` : ""}`;
  const two = await open(browser, origin, { choice, palette, snapshot: subject2d() });
  await shot(two.page, `subject-2d-${suffix}.png`);
  const twoClose = await shot(two.page, `subject-2d-${suffix}-close.png`, await cardClip(two.page, SUBJECT, 420));
  await two.close();
  const three = await open(browser, origin, { choice, palette, snapshot: subject3d() });
  await report(three.page, `palette.ts in 3D, ${suffix}`);
  await shot(three.page, `subject-3d-${suffix}.png`);
  const threeClose = await shot(three.page, `subject-3d-${suffix}-close.png`, await sphereClip(three.page, SUBJECT, 420));
  await three.page.locator("#spatial-legend").screenshot({ path: path.join(OUT, `legend-3d-${suffix}.png`) });
  await three.close();
  await sheet(browser, `sheet-${suffix}.png`, [{ file: twoClose, caption: `2D, ${choice === "edge" ? "Edge and ring" : "Rings"}${palette ? `, ${palette}` : ""}` },
    { file: threeClose, caption: `3D, ${choice === "edge" ? "Edge and ring" : "Rings"}${palette ? `, ${palette}` : ""}` }]);
}

const freePort = (): Promise<number> => new Promise((resolve, reject) => {
  const server = net.createServer();
  server.once("error", reject);
  server.listen(0, "127.0.0.1", () => { const port = (server.address() as net.AddressInfo).port; server.close(() => resolve(port)); });
});
const answers = (port: number): Promise<boolean> => new Promise(resolve => {
  const socket = net.connect({ host: "127.0.0.1", port });
  socket.once("connect", () => { socket.destroy(); resolve(true); });
  socket.once("error", () => resolve(false));
});

async function main(): Promise<void> {
  const port = await freePort();
  const server = spawn(process.execPath, [require.resolve("http-server/bin/http-server"), SITE, "-p", String(port), "-a", "127.0.0.1", "-c-1", "--silent"], { stdio: "ignore" });
  for (let i = 0; i < 100 && !(await answers(port)); i++) await new Promise(resolve => setTimeout(resolve, 100));
  const browser = await chromium.launch();
  try {
    for (const part of process.argv.slice(2)) {
      say(`== ${part} (${new Date().toISOString()})`);
      await parts[part](browser, `http://127.0.0.1:${port}`);
    }
  } finally {
    await browser.close();
    server.kill();
  }
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
