// Does the protocol's own drag hand the page's drop a real directory handle from disk?
import { chromium } from "@playwright/test";
import path from "node:path";
import { pathToFileURL } from "node:url";

const page_ = process.argv[2];
const folder = process.argv[3];
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
page.on("console", (m) => console.log("console", m.type(), m.text().slice(0, 300)));
page.on("pageerror", (e) => console.log("pageerror", e.message));
await page.addInitScript({ content: `(() => {
  window.__dropSeen = [];
  document.addEventListener("drop", async (event) => {
    const items = Array.from(event.dataTransfer?.items ?? []);
    for (const item of items) {
      const info = { kind: item.kind, type: item.type, hasHandle: typeof item.getAsFileSystemHandle === "function" };
      try { const entry = item.webkitGetAsEntry && item.webkitGetAsEntry(); info.entry = entry ? { isDirectory: entry.isDirectory, name: entry.name } : null; } catch (e) { info.entryError = String(e); }
      window.__dropSeen.push(info);
    }
  }, true);
})();` });
await page.goto(pathToFileURL(page_).href);
await page.locator("#scanner-drop-zone").waitFor();
const box = (await page.locator("#scanner-drop-zone").boundingBox())!;
const x = box.x + box.width / 2, y = box.y + box.height / 2;
const cdp = await context.newCDPSession(page);
const data = { items: [], files: [path.resolve(folder)], dragOperationsMask: 1 };
const t0 = Date.now();
for (const type of ["dragEnter", "dragOver", "drop"] as const) {
  await cdp.send("Input.dispatchDragEvent", { type, x, y, data });
}
await page.waitForTimeout(3000);
console.log("dropSeen", JSON.stringify(await page.evaluate(() => (window as unknown as { __dropSeen: unknown }).__dropSeen)));
console.log("state", await page.evaluate(() => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state));
console.log("totals", await page.locator("#scanner-totals").textContent().catch(() => null));
console.log("timings", await page.locator("#scanner-timings").textContent().catch(() => null));
console.log("error", await page.locator("#scanner-error").textContent().catch(() => null));
console.log("ms", Date.now() - t0);
await browser.close();
