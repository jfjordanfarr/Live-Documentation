/**
 * Scratch driver: opens a built Explorer with a file pinned, the hub trial set or not, and screenshots the arrival,
 * after Fit, and optionally after a press on a count. Also reports the counts' on-screen size and the cards drawn.
 *
 *   npx tsx shot.mts --site <dir> --file <path> --out <prefix> [--hub folders|cards|default] [--press <directory>] [--fit]
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = process.env.REPO!;
const { chromium } = await import(pathToFileURL(path.join(REPO, "node_modules/@playwright/test/index.mjs")).href);
const { browserLaunchOptions } = await import(pathToFileURL(path.join(REPO, "tests/e2e/browser-launch.ts")).href);
const { compressSnapshot, DEFAULT_SNAPSHOT } = await import(pathToFileURL(path.join(REPO, "packages/explorer/src/client/persistence/compressed-url-state.ts")).href);
const { addPin, EMPTY_PIN_SET } = await import(pathToFileURL(path.join(REPO, "packages/explorer/src/client/views/pin-state.ts")).href);

const argv = process.argv.slice(2);
const arg = (name: string, fallback?: string): string | undefined => { const at = argv.indexOf(`--${name}`); return at === -1 ? fallback : argv[at + 1]; };
const has = (name: string): boolean => argv.includes(`--${name}`);
const site = path.resolve(arg("site")!);
const file = arg("file")!;
const out = arg("out")!;
const hub = arg("hub", "default");
const press = arg("press");
const zoomOut = Number(arg("zoomout", "0"));

const types: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".map": "application/json" };
const server = http.createServer((request, response) => {
  const url = new URL(request.url!, "http://127.0.0.1");
  const local = path.join(site, decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
  if (!local.startsWith(site) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) { response.writeHead(404); response.end(); return; }
  response.writeHead(200, { "content-type": types[path.extname(local)] ?? "application/octet-stream" });
  fs.createReadStream(local).pipe(response);
});
await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
const browser = await chromium.launch({ ...browserLaunchOptions(process.env), headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const page = await context.newPage();
page.setDefaultTimeout(45_000);
// tsx names inner functions through a helper of its own, which the page does not have.
await page.addInitScript("window.__name = (f) => f;");
page.on("pageerror", error => console.log("pageerror", error.message));
const layout = hub === "default" ? {} : { layout: { localMap: { hubPins: hub } } };
const snapshot = { ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", selectedNodeId: file, pinSet: addPin(EMPTY_PIN_SET, file, "*"), ...layout };
const started = Date.now();
await page.goto(`${base}/?s=${compressSnapshot(snapshot)}`);
await page.locator(`#map-container .node-card[data-id="${file}"]`).waitFor({ timeout: 280_000 });
const settled = async (): Promise<void> => {
  await page.waitForFunction(() => {
    const map = document.querySelector<HTMLElement>("#map-container");
    const root = map?.querySelector<HTMLElement>(".local-placed");
    if (!map || !root) return false;
    return map.dataset.camera !== "moving" && !map.classList.contains("local-look-fading") && root.dataset.moving !== "true" && root.dataset.searchStatus !== "running";
  }, undefined, { timeout: 90_000 });
  await page.waitForTimeout(600);
};
await settled();
const report = async (label: string): Promise<void> => {
  const facts = await page.evaluate(() => {
    const map = document.querySelector<HTMLElement>("#map-container")!;
    const cards = map.querySelectorAll(".node-card[data-id]").length;
    const closed = map.querySelectorAll(".local-directory-closed").length;
    const frame = document.querySelector("#main")!.getBoundingClientRect();
    const inFrame = (r: DOMRect): boolean => r.width > 0 && r.right > frame.left && r.left < frame.right && r.bottom > frame.top && r.top < frame.bottom;
    const fontPx = (el: HTMLElement): number => { const r = el.getBoundingClientRect(); const ratio = el.offsetHeight > 0 ? r.height / el.offsetHeight : 1; return parseFloat(getComputedStyle(el).fontSize) * ratio; };
    const counts = [...map.querySelectorAll<HTMLElement>(".local-directory-joined button")].filter(b => inFrame(b.getBoundingClientRect())).map(button => {
      const r = button.getBoundingClientRect();
      const after = getComputedStyle(button, "::after");
      const hit = (() => { const x = r.left + r.width / 2, y = r.top + r.height / 2; const at = document.elementFromPoint(x, y); return at === button || button.contains(at); })();
      const scale = r.height / Math.max(1, button.offsetHeight);
      return `${button.textContent} ${fontPx(button).toFixed(1)}px area ${(Math.max(button.offsetWidth, parseFloat(after.width) || 0) * scale).toFixed(0)}x${(Math.max(button.offsetHeight, parseFloat(after.height) || 0) * scale).toFixed(0)} hit ${hit}`;
    });
    const namePx = [...map.querySelectorAll<HTMLElement>(".node-card[data-id]")].filter(c => inFrame(c.getBoundingClientRect())).map(card => {
      const held = card.querySelector<HTMLElement>(".local-file-name-held");
      const el = held && getComputedStyle(held).display !== "none" && held.offsetHeight > 0 ? held : card.querySelector<HTMLElement>(".local-file-name-text");
      return el ? fontPx(el) : 0;
    }).sort((a, b) => a - b);
    const readable = namePx.filter(px => px >= 9).length;
    const median = namePx.length ? namePx[Math.floor(namePx.length / 2)] : 0;
    return { cards, inFrame: namePx.length, readable, minPx: +(namePx[0] ?? 0).toFixed(1), medianPx: +median.toFixed(1), closed, counts: counts.slice(0, 8), look: map.dataset.look };
  });
  console.log(label, JSON.stringify(facts));
};
await page.screenshot({ path: `${out}-arrival.jpg`, type: "jpeg", quality: 90 });
console.log("arrival at", Date.now() - started, "ms");
await report("arrival");
if (has("fit")) {
  await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
  await settled();
  await page.screenshot({ path: `${out}-fit.jpg`, type: "jpeg", quality: 90 });
  await report("fit");
  if (has("fit2")) {
    await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
    await settled();
    await page.screenshot({ path: `${out}-fit2.jpg`, type: "jpeg", quality: 90 });
    await report("fit2");
  }
}
for (let at = 0; at < zoomOut; at += 1) {
  await page.getByRole("button", { name: "Zoom out", exact: true }).click();
  await settled();
}
if (zoomOut) { await page.screenshot({ path: `${out}-zoomout${zoomOut}.jpg`, type: "jpeg", quality: 90 }); await report(`zoomout${zoomOut}`); }
if (press) {
  const button = page.locator(`#map-container [data-directory="${press}"] .local-directory-joined button`).first();
  const box = await button.boundingBox();
  console.log("press target", JSON.stringify(box), await page.evaluate(b => { if (!b) return "none"; const at = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return at ? `${at.tagName}.${at.className}` : "nothing"; }, box));
  await button.click({ timeout: 20_000 });
  await settled();
  await page.screenshot({ path: `${out}-pressed.jpg`, type: "jpeg", quality: 90 });
  await report("pressed");
}
await browser.close();
server.close();
