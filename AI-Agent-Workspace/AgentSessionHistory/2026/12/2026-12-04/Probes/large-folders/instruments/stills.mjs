// Stills of the leave-out screen with a folder chosen: the screen as it is, then each alternative of what a person could
// be told before a folder too large for their machine, drawn into the real screen for the picture only (nothing of the
// product is changed). Also prints what the page knows of the folder and of the machine.
// Usage: node stills.mjs <folder> <outdir>   Environment: TREE.
import { createRequire } from "node:module";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
const require = createRequire("/workspaces/Live-Documentation/node_modules/");
const { chromium } = require("playwright");
const [folder, outDir] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto(pathToFileURL(`${process.env.TREE}/dist/scanner/live-documentation-scanner.html`).href, { timeout: 120000 });
await page.locator("#scanner-pick-folder").waitFor({ timeout: 120000 });
await page.setInputFiles("#scanner-folder-input", folder, { timeout: 150000 });
await page.waitForFunction(() => document.getElementById("scanner-leave-out")?.getAttribute("data-walk") === "ended", undefined, { timeout: 200000, polling: 500 });
await page.waitForTimeout(800);
const known = await page.evaluate(() => {
  const input = document.getElementById("scanner-folder-input");
  let bytes = 0; for (const f of input?.files ?? []) bytes += f.size;
  return { files: input?.files?.length ?? 0, bytes, deviceMemory: navigator.deviceMemory ?? null, cores: navigator.hardwareConcurrency, heapLimit: performance.memory?.jsHeapSizeLimit ?? null, totals: document.getElementById("scanner-totals")?.textContent };
});
console.log(JSON.stringify(known));
await page.screenshot({ path: `${outDir}/a-today.png` });
// Each alternative drawn into the screen with the screen's own classes and colours, one at a time.
const clear = () => { document.querySelectorAll("[data-still]").forEach((n) => n.remove()); const f = document.getElementById("scanner-found"); if (f) f.hidden = true; };
// The suggestion every alternative but the first offers: keep one copy of a tree the folder holds several of. Drawn as
// the screen's own suggestion card, first among them.
const copiesCard = () => {
  const first = [...document.querySelectorAll("button")].find((b) => b.textContent?.includes("What these folders hold") && b.closest("[class*=offer]"));
  const card = first?.closest("[class*=offer-card], button") ?? first;
  if (!card) return;
  const copy = card.cloneNode(true);
  copy.dataset.still = "1";
  const texts = [...copy.querySelectorAll("*")].filter((n) => n.children.length === 0 && n.textContent?.trim());
  if (texts[0]) texts[0].textContent = "Keep one copy: WebsitePanel/Trunk";
  if (texts[1]) texts[1].textContent = "10 folders · 39,740 files left out";
  card.parentElement?.insertBefore(copy, card);
};
const alternatives = [
  {
    name: "b-said-with-the-machine",
    draw: () => {
      // The screen's own banner, where it says what ignore files it found, here saying the size against the machine.
      const found = document.getElementById("scanner-found");
      if (!found) return;
      found.hidden = false;
      found.style.borderColor = "var(--signal-cue)";
      const open = document.getElementById("scanner-found-open");
      if (open) open.hidden = true;
      document.getElementById("scanner-found-what").textContent = "This folder may need more memory than this browser gives a page: about 1.3 GB of 3.8 GB.";
      document.getElementById("scanner-found-choices").innerHTML = '<button type="button" class="scanner-btn scanner-btn--ghost">Keep one copy: WebsitePanel/Trunk</button>';
    }
  },
  {
    name: "c-a-gauge",
    draw: () => {
      const totals = document.getElementById("scanner-totals");
      const gauge = document.createElement("span");
      gauge.dataset.still = "1";
      gauge.title = "About 1.3 GB of the 3.8 GB this browser gives a page";
      gauge.setAttribute("aria-label", gauge.title);
      gauge.style.cssText = "display:inline-block;vertical-align:middle;margin-left:12px;width:64px;height:8px;border-radius:4px;background:var(--ground-raised);border:1px solid var(--line-border);overflow:hidden";
      gauge.innerHTML = '<span style="display:block;height:100%;width:34%;background:var(--signal-cue)"></span>';
      totals?.appendChild(gauge);
    },
    hover: "[data-still]"
  },
  { name: "d-copies-only", draw: () => undefined }
];
for (const alt of alternatives) {
  await page.evaluate(clear);
  if (alt.name !== "b-said-with-the-machine") await page.evaluate(copiesCard);
  await page.evaluate(alt.draw);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${outDir}/${alt.name}.png` });
  if (alt.hover) {
    const box = await page.locator(alt.hover).last().boundingBox();
    const tip = await page.locator(alt.hover).last().getAttribute("title");
    console.log(`${alt.name}: hover says "${tip}" at ${JSON.stringify(box)}`);
  }
}
await browser.close();
