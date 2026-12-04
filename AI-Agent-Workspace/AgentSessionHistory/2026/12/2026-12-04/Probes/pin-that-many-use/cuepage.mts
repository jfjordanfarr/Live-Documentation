// Scratch: what the 3D button's cue says on the page, every card and folded, for files given.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = process.env.REPO!;
const { chromium } = await import(pathToFileURL(path.join(REPO, "node_modules/@playwright/test/index.mjs")).href);
const { browserLaunchOptions } = await import(pathToFileURL(path.join(REPO, "tests/e2e/browser-launch.ts")).href);
const { compressSnapshot, DEFAULT_SNAPSHOT } = await import(pathToFileURL(path.join(REPO, "packages/explorer/src/client/persistence/compressed-url-state.ts")).href);
const site = path.resolve(process.argv[2]);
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
for (const file of process.argv.slice(3)) for (const hub of ["cards", "folders"]) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await page.addInitScript("window.__name = (f) => f;");
  const snapshot = { ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", selectedNodeId: file, ...(hub === "cards" ? { layout: { localMap: { hubPins: "cards" } } } : {}) };
  const started = Date.now();
  await page.goto(`${base}/?s=${compressSnapshot(snapshot)}`);
  await page.locator(`#map-container .node-card[data-id="${file}"]`).waitFor({ timeout: 120_000 });
  const drawn = Date.now() - started;
  await page.waitForTimeout(2500);
  const cue = await page.evaluate(() => { const b = [...document.querySelectorAll<HTMLButtonElement>("button")].find(x => x.textContent?.trim() === "3D"); return { backward: b?.dataset.backward ?? "", title: b?.title ?? "" }; });
  console.log(`${file} ${hub}: first draw ${drawn} ms; cue ${JSON.stringify(cue)}`);
  await page.context().close();
}
await browser.close();
server.close();
