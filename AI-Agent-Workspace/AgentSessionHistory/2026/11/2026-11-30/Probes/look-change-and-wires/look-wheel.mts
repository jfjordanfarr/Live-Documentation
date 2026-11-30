// A wheel's zoom across each change of look on the two-file picture of this repository's 2D map, on the real clock, as
// the motion sheet's real clock takes a scenario: every picture the browser presents (the DevTools screencast) and every
// frame the page is given, with the map's look and the class `local-look-fading`, on the page's clock. The picture is
// the motion sheet's: `graph.ts` and `staticBuilder.ts` retained, 1800 by 1100, the continuing search off. From rest, the
// wheel turns out one notch at a time at the window's middle until the look changes, then the capture waits for the
// picture to stand still; once from the reading look to the connections look and once from there to the overview.
// Each crossing is written as a log that fade-seen.mjs beside this file reads, its times from the notch that crossed.
// Run from the repository's root, after `npm run build` and `npm run live-docs:visualize`, through the browser lane:
//   node scripts/browser-lane.mjs --label <who> -- npx tsx --tsconfig ./tsconfig.base.json <this file> <out folder> [label] [runs] [built site]
import { chromium, type Page } from "@playwright/test";
import { spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../../../../../../packages/explorer/src/client/persistence/local-storage";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { localMapStill, localRetainUrl } from "../../../../../../../tests/e2e/still-picture";

const [out, label = "build", runsArg = "1", site = "dist/explorer"] = process.argv.slice(2);
if (!out) throw new Error("Usage: look-wheel.mts <out folder> [label] [runs] [built site]");
fs.mkdirSync(out, { recursive: true });
const PORT = 48330 + Math.floor(Math.random() * 100);
const origin = `http://localhost:${PORT}`;
const server = spawn(process.execPath, [createRequire(import.meta.url).resolve("http-server/bin/http-server"), site, "-p", String(PORT), "-s", "-c-1"], { stdio: "ignore" });
await new Promise(resolve => setTimeout(resolve, 1500));

// The page's frame loop: each frame's time, when its callbacks ran, the map's look, class and camera; the drawn time is
// read in the task after the frame's rendering, as the motion sheet's real clock reads it. And the long tasks.
const HOOK = `(() => {
  const M = window.__look = { frames: [], tasks: [] };
  const channel = new MessageChannel();
  const pending = [];
  channel.port1.onmessage = () => { const entry = pending.shift(); if (entry) entry.drawn = performance.now(); };
  const tick = now => {
    const map = document.querySelector('#map-container');
    const entry = { at: now, ran: performance.now(), look: (map && map.dataset.look) || null, fading: !!map && map.classList.contains('local-look-fading'),
      camera: (map && map.dataset.camera) || null, arrival: null };
    M.frames.push(entry);
    pending.push(entry);
    channel.port2.postMessage(0);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  new PerformanceObserver(list => { for (const e of list.getEntries()) M.tasks.push([e.startTime, e.duration]); }).observe({ type: 'longtask' });
})();`;

const look = (page: Page): Promise<string> => page.evaluate(() => document.querySelector<HTMLElement>("#map-container")?.dataset.look ?? "");

/**
 * The share of a restyle of the whole map that falls on what nobody sees: the map's elements, those inside a card's or a
 * closed directory's wrapper, and those inside a wrapper wholly outside the window. A restyle's cost goes roughly with
 * the elements it touches, so the last over the first is the share `content-visibility: auto` could take away, measured
 * and not built (the brief's 2(c)).
 */
const unseenShare = (page: Page): Promise<{ look: string; elements: number; wrappers: number; unseenWrappers: number; inWrappers: number; unseen: number }> => page.evaluate(() => {
  const map = document.querySelector<HTMLElement>("#map-container")!;
  const view = document.querySelector<HTMLElement>("#view-map")!.getBoundingClientRect();
  const wrappers = [...map.querySelectorAll<HTMLElement>(".local-column")];
  let unseenWrappers = 0, inWrappers = 0, unseen = 0;
  for (const wrapper of wrappers) {
    const r = wrapper.getBoundingClientRect(), count = wrapper.querySelectorAll("*").length + 1;
    inWrappers += count;
    if (r.right < view.left || r.left > view.right || r.bottom < view.top || r.top > view.bottom) { unseenWrappers++; unseen += count; }
  }
  return { look: map.dataset.look ?? "", elements: map.querySelectorAll("*").length + 1, wrappers: wrappers.length, unseenWrappers, inWrappers, unseen };
});
const browser = await chromium.launch(browserLaunchOptions());
try {
  for (let run = 1; run <= Number(runsArg); run++) {
    const context = await browser.newContext({
      viewport: { width: 1800, height: 1100 }, deviceScaleFactor: 1,
      storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { searchStarts: 0 } } }) }] }] }
    });
    const page = await context.newPage();
    await page.addInitScript("globalThis.__name = value => value");
    await page.addInitScript({ content: HOOK });
    await page.goto(`${origin}${localRetainUrl("/", ["packages/engine/src/live-docs/graph.ts", "packages/explorer/src/shared/staticBuilder.ts"])}`);
    await page.locator("#view-map.active .local-placed").waitFor({ state: "visible", timeout: 60_000 });
    await localMapStill(page);
    const cdp = await context.newCDPSession(page);
    const box = await page.locator("#view-map").boundingBox();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    console.log(`run ${run} at rest: ${JSON.stringify(await unseenShare(page))}`);
    // The landing ends in the connections look: the Zoom In button brings the reading look back, from where the wheel starts.
    for (let press = 0; press < 8 && await look(page) !== "reading"; press++) {
      await page.getByRole("button", { name: "Zoom In", exact: true }).click();
      await localMapStill(page);
    }
    // The pointer at the window's middle, where the wheel turns (the button's press moved it).
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    for (const to of ["connections", "overview"]) {
      const pictures: Array<number | { at: number; same: true }> = [];
      let last = "";
      const timeOrigin = await page.evaluate(() => performance.timeOrigin);
      const onFrame = ({ data, metadata, sessionId }: { data: string; metadata: { timestamp?: number }; sessionId: number }): void => {
        cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => undefined);
        const at = (metadata.timestamp ?? Date.now() / 1000) * 1000 - timeOrigin;
        pictures.push(data === last ? { at, same: true } : at);
        last = data;
      };
      cdp.on("Page.screencastFrame", onFrame);
      await cdp.send("Page.startScreencast", { format: "jpeg", quality: 80, everyNthFrame: 1 });
      const loadBefore = os.loadavg()[0];
      const from = await page.evaluate(() => { const M = (window as unknown as { __look: { frames: unknown[]; tasks: unknown[] } }).__look; M.frames.length = 0; M.tasks.length = 0; return performance.now(); });
      let act = from, notches = 0;
      while (await look(page) !== to && notches < 30) {
        act = await page.evaluate(() => performance.now());
        await page.mouse.wheel(0, 100);
        notches++;
        // A notch's zoom eases over about a quarter second; the next notch waits for the camera's rest.
        await page.waitForFunction(() => document.querySelector<HTMLElement>("#map-container")?.dataset.camera !== "moving", undefined, { timeout: 20_000 });
      }
      await localMapStill(page);
      await page.waitForTimeout(1500);
      await cdp.send("Page.stopScreencast");
      cdp.off("Page.screencastFrame", onFrame);
      const M = await page.evaluate(() => (window as unknown as { __look: { frames: Array<Record<string, number>>; tasks: number[][] } }).__look);
      const shift = (t: number): number => Math.round((t - act) * 10) / 10;
      const frames = M.frames.map(frame => ({ ...frame, at: shift(frame.at), ran: shift(frame.ran), drawn: frame.drawn === undefined ? undefined : shift(frame.drawn) }));
      const log = { scenario: `wheel-to-${to}`, builds: [{ label, notches, pictures: pictures.map(p => typeof p === "number" ? shift(p) : { ...p, at: shift(p.at) }).filter(p => (typeof p === "number" ? p : p.at) >= -100),
        frames: frames.filter(frame => frame.at >= -100), tasks: M.tasks.map(([s, d]) => [shift(s), Math.round(d)]).filter(([s]) => s >= -100), load: { before: Number(loadBefore.toFixed(2)), after: Number(os.loadavg()[0].toFixed(2)) } }] };
      const file = path.join(out, `wheel-to-${to}.${label}.run-${run}.json`);
      fs.writeFileSync(file, JSON.stringify(log));
      console.log(`${file}: ${notches} notches; load ${loadBefore.toFixed(1)}; at rest after: ${JSON.stringify(await unseenShare(page))}`);
    }
    await context.close();
  }
} finally {
  await browser.close();
  server.kill();
}
