// How fast a page lists a folder dropped on it from disk, asking the browser for 1, 4, 8 or 16 folders at once
// (2026-12-03). A page of its own, opened from disk, with nothing of the product in it: it takes the drop's real
// directory handle (the road Pick Folder takes) and walks it breadth first, listing up to N folders at a time, and says
// how long the walk took and how many folders and files it met. The drop is the browser's own (`Input.dispatchDragEvent`
// with the folder among its files).
//
//   node listing-at-once.mjs --folder <dir> [--throttle 4] [--software] [--at-once 1,4,8,16] [--repeat 2]
import { chromium } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const argv = process.argv.slice(2);
const arg = (name, fallback) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : fallback);
const folder = path.resolve(arg("folder"));
const throttle = Number(arg("throttle", "1"));
const atOnce = arg("at-once", "1,4,8,16").split(",").map(Number);
const repeat = Number(arg("repeat", "2"));

const page = `<!DOCTYPE html><html><body style="margin:0"><div id="zone" style="width:100vw;height:100vh">drop</div><script>
document.addEventListener("dragover", (e) => e.preventDefault());
document.addEventListener("drop", async (e) => {
  e.preventDefault();
  const atOnce = Number(location.hash.slice(1)) || 1;
  const root = await e.dataTransfer.items[0].getAsFileSystemHandle();
  const started = performance.now();
  let folders = 0, files = 0, inFlight = 0;
  const queue = [root];
  await new Promise((done) => {
    const next = () => {
      if (queue.length === 0 && inFlight === 0) return done();
      while (inFlight < atOnce && queue.length > 0) {
        const dir = queue.shift();
        inFlight++;
        (async () => {
          for await (const [, handle] of dir.entries()) {
            if (handle.kind === "directory") queue.push(handle); else files++;
          }
          folders++;
          inFlight--;
          next();
        })();
      }
    };
    next();
  });
  window.__result = { atOnce, ms: Math.round(performance.now() - started), folders, files };
});
</script></body></html>`;
const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "listing-at-once-")), "page.html");
fs.writeFileSync(file, page);

const browser = await chromium.launch({ headless: true });
const results = [];
for (let round = 0; round < repeat; round++) {
  for (const n of atOnce) {
    const context = await browser.newContext();
    const tab = await context.newPage();
    const cdp = await context.newCDPSession(tab);
    if (throttle > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
    await tab.goto(`${pathToFileURL(file).href}#${n}`);
    const data = { items: [], files: [folder], dragOperationsMask: 1 };
    for (const type of ["dragEnter", "dragOver", "drop"]) await cdp.send("Input.dispatchDragEvent", { type, x: 100, y: 100, data });
    await tab.waitForFunction(() => window.__result, undefined, { timeout: 900_000, polling: 500 });
    const result = await tab.evaluate(() => window.__result);
    results.push({ round, throttle, ...result });
    console.log(JSON.stringify(results.at(-1)));
    await context.close();
  }
}
await browser.close();
fs.rmSync(path.dirname(file), { recursive: true, force: true });
