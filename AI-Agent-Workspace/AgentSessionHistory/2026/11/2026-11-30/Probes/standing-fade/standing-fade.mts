// Does a change of look's fade ever stay standing? A builder's probe of the night of 2026-11-30 (run on 2026-12-01 UTC), asked after `card-slots.spec.ts` saw a
// card's description still drawn seconds after three Zoom Outs into the connections look, at two workers. On the case's
// own picture (the estate sample's PaymentService.cs selected, slot cards, the search off, 1600 by 1000), with the page's
// processor slowed through the DevTools protocol, it presses Zoom Out and Zoom In by real clicks in sequences whose
// presses stand a given interval apart, waits well past any fade, and asks the page: is `local-look-fading` still on,
// how many animations stand paused (and on what), and is any `.local-reading-purpose` drawn at the connections look.
// Run from the repository's root, after `npm run build` and `npm run e2e:bundles`, through the browser lane:
//   node scripts/browser-lane.mjs --label <who> -- npx tsx --tsconfig ./tsconfig.base.json <this file> [throttle...]
import { chromium, type Page } from "@playwright/test";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../../../../../../packages/explorer/src/client/persistence/local-storage";
import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../../../../../../packages/explorer/src/client/persistence/compressed-url-state";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { AT_READING_SIZE, localMapStill } from "../../../../../../../tests/e2e/still-picture";

const throttles = process.argv.slice(2).map(Number).filter(n => n >= 1);
const PORT = 48530 + Math.floor(Math.random() * 100);
const origin = `http://localhost:${PORT}`;
const server = spawn(process.execPath, [createRequire(import.meta.url).resolve("http-server/bin/http-server"), "dist/explorer", "-p", String(PORT), "-s", "-c-1"], { stdio: "ignore" });
await new Promise(resolve => setTimeout(resolve, 1500));
const payment = "tests/integration/programs/csharp/estate/PaymentService/PaymentService.cs";
const address = `/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", selectedNodeId: payment })}`;

/** What the page says once the presses have long settled. */
const ask = (page: Page) => page.evaluate(() => {
  const map = document.querySelector<HTMLElement>("#map-container")!;
  const paused = document.getAnimations().filter(a => a.playState === "paused");
  const what = paused.slice(0, 3).map(a => `${a.constructor.name} ${a instanceof CSSAnimation ? a.animationName : a instanceof CSSTransition ? a.transitionProperty : ""} at ${Math.round(Number(a.currentTime))} on .${((a.effect as KeyframeEffect)?.target as HTMLElement | null)?.className ?? "?"}`);
  const purposes = [...map.querySelectorAll<HTMLElement>(".local-reading-purpose")].filter(el => el.checkVisibility({ visibilityProperty: true }));
  return { look: map.dataset.look, fading: map.classList.contains("local-look-fading"), paused: paused.length, what, purposesDrawn: purposes.length };
});

const browser = await chromium.launch(browserLaunchOptions());
try {
  for (const throttle of throttles.length ? throttles : [1, 4, 6]) {
    for (const interval of [0, 50, 100, 200, 400]) {
      for (const sequence of [["Out", "Out", "Out"], ["Out", "Out", "Out", "In", "Out"], ["Out", "Out", "Out", "In", "In", "In", "Out", "Out", "Out"]]) {
        const context = await browser.newContext({
          viewport: { width: 1600, height: 1000 },
          storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0, cardText: "slot" } } }) }] }] }
        });
        const page = await context.newPage();
        await page.addInitScript("globalThis.__name = value => value");
        await page.goto(`${origin}${address}`);
        await page.locator("#view-map.active .local-placed").waitFor({ state: "visible", timeout: 60_000 });
        await localMapStill(page);
        const cdp = await context.newCDPSession(page);
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
        const started = Date.now();
        for (const [i, press] of sequence.entries()) {
          if (i > 0 && interval > 0) await page.waitForTimeout(interval);
          await page.getByRole("button", { name: `Zoom ${press}`, exact: true }).click();
        }
        // Well past any fade: its three steps on frames of a second each, and the change's own long task.
        await page.waitForTimeout(6000);
        const said = await ask(page);
        const standing = said.fading || said.paused > 0 || (said.look === "connections" && said.purposesDrawn > 0);
        console.log(`throttle ${throttle}x, ${interval} ms apart, ${sequence.join(" ")}: ${JSON.stringify(said)} after ${Date.now() - started} ms${standing ? "  <-- STANDING" : ""}`);
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
  server.kill();
}
