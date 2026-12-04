/**
 * Scratch: the continuing search's time, from a picture's first draw to the search's end, for a pin with every card,
 * the same pin folded, and the folded pin's count pressed; each run three times by turns inside one hold.
 *   REPO=<checkout> npx tsx timing.mts --site <dir> --file <path> --press <directory> --rounds 3
 */
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = process.env.REPO!;
const { chromium } = await import(pathToFileURL(path.join(REPO, "node_modules/@playwright/test/index.mjs")).href);
const { browserLaunchOptions } = await import(pathToFileURL(path.join(REPO, "tests/e2e/browser-launch.ts")).href);
const { compressSnapshot, DEFAULT_SNAPSHOT } = await import(pathToFileURL(path.join(REPO, "packages/explorer/src/client/persistence/compressed-url-state.ts")).href);
const { addPin, EMPTY_PIN_SET } = await import(pathToFileURL(path.join(REPO, "packages/explorer/src/client/views/pin-state.ts")).href);
const argv = process.argv.slice(2);
const arg = (name: string, fallback = ""): string => { const at = argv.indexOf(`--${name}`); return at < 0 ? fallback : argv[at + 1]; };
const site = path.resolve(arg("site")), file = arg("file"), press = arg("press"), rounds = Number(arg("rounds", "3"));
const types: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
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
/** From now until the search no longer runs: its time, and what the root says of it then. */
const searchEnd = async (page: any): Promise<{ ms: number; status: string; cards: number }> => {
  const start = Date.now();
  await page.waitForFunction(() => document.querySelector<HTMLElement>("#map-container .local-placed")?.dataset.searchStatus === "running", undefined, { timeout: 5_000 }).catch(() => undefined);
  await page.waitForFunction(() => { const root = document.querySelector<HTMLElement>("#map-container .local-placed"); return !!root && root.dataset.searchStatus !== "running"; }, undefined, { timeout: 240_000, polling: 50 });
  return { ms: Date.now() - start, ...(await page.evaluate(() => ({ status: document.querySelector<HTMLElement>("#map-container .local-placed")!.dataset.searchStatus ?? "", cards: document.querySelectorAll("#map-container .node-card[data-id]").length }))) };
};
const open = async (hubPins: "cards" | "folders"): Promise<any> => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.addInitScript("window.__name = (f) => f;");
  const snapshot = { ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", selectedNodeId: file, pinSet: addPin(EMPTY_PIN_SET, file, "*"), ...(hubPins === "cards" ? { layout: { localMap: { hubPins } } } : {}) };
  await page.goto(`${base}/?s=${compressSnapshot(snapshot)}`);
  await page.locator(`#map-container .node-card[data-id="${file}"]`).waitFor({ timeout: 120_000 });
  return page;
};
for (let round = 1; round <= rounds; round += 1) {
  if (argv.includes("--cards")) {
    const cards = await open("cards");
    console.log(`round ${round} every card, first draw: ${JSON.stringify(await searchEnd(cards))} load ${os.loadavg()[0].toFixed(1)}`);
    await cards.context().close();
  }
  const folded = await open("folders");
  console.log(`round ${round} folded, first draw: ${JSON.stringify(await searchEnd(folded))} load ${os.loadavg()[0].toFixed(1)}`);
  await folded.getByRole("button", { name: "Fit current scope", exact: true }).click();
  await folded.waitForFunction(() => document.querySelector<HTMLElement>("#map-container")?.dataset.camera !== "moving", undefined, { timeout: 60_000 });
  await folded.waitForTimeout(800);
  const target = folded.locator(`#map-container .local-directory-closed button.local-directory-joined__users >> visible=true`).first();
  console.log(`pressing ${await target.getAttribute("aria-label")}`);
  await target.click({ timeout: 20_000 });
  if (argv.includes("--sample")) {
    // The search waits while files only stands at the overview: zoom in until the look draws rows, and time from there.
    for (let press = 0; press < 4 && await folded.evaluate(() => document.querySelector<HTMLElement>("#map-container")?.hasAttribute("data-overview-files")); press += 1) {
      await folded.getByRole("button", { name: "Zoom In", exact: true }).click();
      await folded.waitForTimeout(400);
    }
    console.log(`  zoomed in to ${await folded.evaluate(() => document.querySelector<HTMLElement>("#map-container")?.dataset.look)}`);
    const began = Date.now();
    for (let at = 0; at < 30; at += 1) {
      await folded.waitForTimeout(1_000);
      const s = await folded.evaluate(() => {
        const d = document.querySelector<HTMLElement>("#map-container .local-placed")?.dataset ?? {};
        return `${d.searchStatus} tried ${d.searchTried} next ${d.searchNext} adopted ${d.searchAdopted} align ${d.searchAlignmentTried}/${d.searchAlignmentAdopted} cycles ${d.searchCycleTried}/${d.searchCycleAdopted} moving ${d.moving} cards ${document.querySelectorAll("#map-container .node-card[data-id]").length}`;
      });
      console.log(`  +${Date.now() - began} ms: ${s}`);
      if (!s.startsWith("running")) break;
    }
  } else console.log(`round ${round} folded, count pressed: ${JSON.stringify(await searchEnd(folded))} load ${os.loadavg()[0].toFixed(1)}`);
  await folded.context().close();
}
await browser.close();
server.close();
