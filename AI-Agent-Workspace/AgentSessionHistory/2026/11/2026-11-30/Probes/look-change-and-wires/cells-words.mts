// Every writing of a directory label's `--cells-words` (writeHandleNeeds in branch-renderer.ts) while the two-file
// picture of this repository's 2D map loads and settles, with the moment's look, camera and the words' own type, so that
// a value that differs from load to load or build to build can be traced to when it was written. 2026-11-30.
// Run from the repository's root, after `npm run build` and `npm run live-docs:visualize`, through the browser lane:
//   node scripts/browser-lane.mjs --label <who> -- npx tsx --tsconfig ./tsconfig.base.json <this file> [built site] [loads]
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../../../../../../packages/explorer/src/client/persistence/local-storage";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { localMapStill, localRetainUrl } from "../../../../../../../tests/e2e/still-picture";

const site = process.argv[2] ?? "dist/explorer";
const loads = Number(process.argv[3] ?? 1);
const PORT = 48230 + Math.floor(Math.random() * 100);
const origin = `http://localhost:${PORT}`;
const server = spawn(process.execPath, [createRequire(import.meta.url).resolve("http-server/bin/http-server"), site, "-p", String(PORT), "-s", "-c-1"], { stdio: "ignore" });
await new Promise(resolve => setTimeout(resolve, 1500));
const LIVE_DOCS = "packages/engine/src/live-docs";
const browser = await chromium.launch(browserLaunchOptions());
try {
  for (let load = 0; load < loads; load++) {
    const context = await browser.newContext({
      viewport: { width: 1800, height: 1100 },
      storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { searchStarts: 0 } } }) }] }] }
    });
    const page = await context.newPage();
    await page.addInitScript("globalThis.__name = value => value");
    // Every write of --cells-words, with the look and the label's state at that moment.
    await page.addInitScript(() => {
      const writes: unknown[] = [];
      (window as unknown as { __writes: unknown[] }).__writes = writes;
      const set = CSSStyleDeclaration.prototype.setProperty;
      CSSStyleDeclaration.prototype.setProperty = function (name: string, value: string | null, priority?: string) {
        if (name === "--cells-words") {
          const map = document.querySelector<HTMLElement>("#map-container");
          const label = [...document.querySelectorAll<HTMLElement>(".local-directory-label")].find(l => l.style === this);
          const words = label?.querySelector<HTMLElement>(".local-directory-cells-words");
          writes.push({ at: Math.round(performance.now()), dir: label?.dataset.directory, value, look: map?.dataset.look, lod: map?.dataset.lod, fading: map?.classList.contains("local-look-fading"),
            text: words?.textContent, weight: words ? getComputedStyle(words).fontWeight : null, family: words ? getComputedStyle(words).fontFamily : null, size: words ? getComputedStyle(words).fontSize : null,
            camera: map?.parentElement?.style.transform, moving: map?.dataset.camera, rowScale: label ? getComputedStyle(label).getPropertyValue("--dir-scale") : null });
        }
        return set.call(this, name, value, priority);
      };
    });
    await page.goto(`${origin}${localRetainUrl("/", [`${LIVE_DOCS}/graph.ts`, "packages/explorer/src/shared/staticBuilder.ts"])}`);
    await page.locator("#view-map.active .local-placed").waitFor({ state: "visible", timeout: 60_000 });
    await localMapStill(page);
    const writes = await page.evaluate(() => (window as unknown as { __writes: unknown[] }).__writes);
    console.log(`load ${load + 1}:`);
    for (const w of writes) console.log("  " + JSON.stringify(w));
    // The same reading as writeHandleNeeds's, on the localView label's words with other counts in them, then put back:
    // what the value would be had the directory hidden another number of files.
    const variants = await page.evaluate(() => {
      const label = document.querySelector<HTMLElement>('.local-directory-label[data-directory="packages/explorer/src/client/views/localView"]');
      const words = label?.querySelector<HTMLElement>(".local-directory-cells-words"), row = label?.querySelector<HTMLElement>(".local-directory-row");
      if (!words || !row) return null;
      const was = words.textContent;
      const read = (): string => (words.getBoundingClientRect().width * parseFloat(getComputedStyle(row).width) / row.getBoundingClientRect().width + (parseFloat(getComputedStyle(words).marginLeft) || 0)).toFixed(3);
      const out: Record<string, string> = { written: label!.style.getPropertyValue("--cells-words") };
      for (const text of [was ?? "", "+98 files, 1 directory", "+99 files, 1 directory", "+100 files, 1 directory"]) { words.textContent = text; out[text] = read(); }
      words.textContent = was;
      return out;
    });
    console.log(`  the localView label's words, read as writeHandleNeeds reads them: ${JSON.stringify(variants)}`);
    await context.close();
  }
} finally {
  await browser.close();
  server.kill();
}
