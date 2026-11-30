// Is the 2D map's move between two arrangements seen at all after a press on this repository's map? Root's own
// measurement of 2026-11-30, made before the 2D map's cost was mended, on a private port with the suite's launch.
// A press of a directory's Open or Close lays the whole map out in one task and then starts a move of `moveMs`
// (450 ms) whose clock is stamped inside that task (`startMove` in branch-renderer.ts); this logs every frame the
// browser gives the page after the press and how far the move had already run when each came.
// Run from the repository's root, after `npm run build` and `npm run live-docs:visualize`, through the browser lane:
//   node scripts/browser-lane.mjs --label root -- npx tsx --tsconfig ./tsconfig.base.json <this file>
import { chromium, type Page } from "@playwright/test";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import os from "node:os";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../../../../../../packages/explorer/src/client/persistence/local-storage";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { localMapStill, localRetainUrl } from "../../../../../../../tests/e2e/still-picture";

const PORT = 47813;
const origin = `http://localhost:${PORT}`;
const MOVE_MS = 450;
const LIVE_DOCS = "packages/engine/src/live-docs";
const httpServer = createRequire(import.meta.url).resolve("http-server/bin/http-server");
const server = spawn(process.execPath, [httpServer, "dist/explorer", "-p", String(PORT), "-s", "-c-1"], { stdio: "ignore" });
await new Promise(resolve => setTimeout(resolve, 1500));

interface Press { before: number; after: number; layoutMs: number; cards: number; frames: { at: number; moving: boolean; pose: string }[]; long: number[][] }

/** Presses the button inside the page, so that the press, the render it runs and every later frame share one clock. */
async function press(page: Page, selector: string): Promise<Press> {
  return page.evaluate(({ selector }) => new Promise<Press>(resolve => {
    const root = document.querySelector<HTMLElement>("#map-container .local-map-root, #map-container .branch-mode")!;
    const button = document.querySelector<HTMLButtonElement>(selector)!;
    const long: number[][] = [];
    const observer = new PerformanceObserver(list => { for (const entry of list.getEntries()) long.push([Math.round(entry.startTime), Math.round(entry.duration)]); });
    observer.observe({ type: "longtask" });
    const frames: Press["frames"] = [];
    const poseOf = (): string => [...document.querySelectorAll<HTMLElement>("#map-container .local-column")].slice(0, 12).map(wrapper => `${wrapper.style.left},${wrapper.style.top}`).join(";");
    const before = performance.now();
    button.click();
    const after = performance.now();
    let still = 0;
    const tick = (now: number): void => {
      const moving = root.dataset.moving === "true";
      frames.push({ at: now, moving, pose: poseOf() });
      still = moving ? 0 : still + 1;
      if (still < 20 && frames.length < 600) requestAnimationFrame(tick);
      else { observer.disconnect(); resolve({ before, after, layoutMs: Number(root.dataset.layoutMs), cards: document.querySelectorAll("#map-container .node-card").length, frames, long }); }
    };
    requestAnimationFrame(tick);
  }), { selector });
}

function report(name: string, result: Press): void {
  const task = result.after - result.before;
  const moving = result.frames.filter(frame => frame.moving);
  const first = result.frames[0];
  // The move's clock starts a little before the press's task ends; taking the task's end makes every share below a lower bound.
  const shares = moving.map(frame => Math.min(1, (frame.at - result.after) / MOVE_MS));
  const poses = new Set(moving.map(frame => frame.pose)).size;
  const longest = result.long.reduce((most, entry) => Math.max(most, entry[1]), 0);
  console.log(`${name}: cards after ${result.cards}; press's task ${Math.round(task)} ms (page's layout ${result.layoutMs} ms); first frame ${Math.round(first.at - result.after)} ms after the task`
    + `; frames while moving ${moving.length}, distinct poses among them ${poses}; the move's share already run at each of its first frames, at least: ${shares.slice(0, 6).map(share => share.toFixed(2)).join(", ") || "none"}`
    + `; longest task ${longest} ms; load ${os.loadavg()[0].toFixed(1)}`);
}

const browser = await chromium.launch(browserLaunchOptions());
try {
  const context = await browser.newContext({
    viewport: { width: 1800, height: 1100 },
    storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { searchStarts: 0 } } }) }] }] }
  });
  const page = await context.newPage();
  // tsx names every function it compiles through a helper the page does not have.
  await page.addInitScript("globalThis.__name = value => value");
  await page.goto(`${origin}${localRetainUrl("/", [`${LIVE_DOCS}/graph.ts`, "packages/explorer/src/shared/staticBuilder.ts"])}`);
  await page.locator("#view-map.active .local-placed").waitFor({ state: "visible", timeout: 60_000 });
  await localMapStill(page);
  const label = `#map-container .local-directory-label[data-directory="${LIVE_DOCS}"]`;
  for (let round = 1; round <= 3; round++) {
    report(`Open, round ${round}`, await press(page, `${label} .local-directory-open`));
    await localMapStill(page);
    report(`Close, round ${round}`, await press(page, `${label} .local-directory-close`));
    await localMapStill(page);
  }
  await context.close();
} finally {
  await browser.close();
  server.kill();
}
