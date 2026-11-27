/**
 * Root's probe for Turn 7 of 2026-11-27: the built green of tests beside a green about thirteen degrees less yellow at
 * the same strength, in the 2D folder grid and in the 3D map at zero hops, where files one step away are dimmed. The
 * colour is changed in transit in the page's own script, so both maps take it; nothing here is product code, and the
 * second green has not been held to the palette's checks.
 *
 *   node scripts/browser-lane.mjs --label root -- npx tsx --tsconfig ./tsconfig.base.json <this file> <out dir>
 */
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";

import { browserLaunchOptions } from "/workspaces/Live-Documentation/tests/e2e/browser-launch";

const OUT = path.resolve(process.argv[2] ?? ".");
const BUILT = "#80b83a";
const GREENS: ReadonlyArray<{ id: string; green: string }> = [{ id: "built", green: BUILT }, { id: "less-yellow", green: "#5dbe5a" }];

async function main(): Promise<void> {
  const port = await new Promise<number>((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => { const chosen = (server.address() as net.AddressInfo).port; server.close(() => resolve(chosen)); });
  });
  const server = spawn(process.execPath, [require.resolve("http-server/bin/http-server"), "/workspaces/Live-Documentation/dist/explorer", "-p", String(port), "-a", "127.0.0.1", "-c-1", "--silent"], { stdio: "ignore" });
  await new Promise(resolve => setTimeout(resolve, 1500));
  const browser = await chromium.launch(browserLaunchOptions());
  try {
    for (const { id, green } of GREENS) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      await page.route("**/static/index.js", async route => {
        const response = await route.fetch();
        const body = await response.text();
        if (!body.includes(BUILT)) throw new Error("the built script no longer carries the tests' green as expected");
        await route.fulfill({ response, body: body.split(BUILT).join(green) });
      });
      await page.goto(`http://127.0.0.1:${port}/?view=local&dir=packages/explorer/src/client`);
      await page.waitForSelector("#map-container .node-card", { timeout: 60_000 });
      await page.waitForTimeout(3500);
      for (let press = 0; press < 4; press++) { await page.locator('button[data-zoom="out"]').click(); await page.waitForTimeout(500); }
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(OUT, `raw-2d-${id}.png`), clip: { x: 262, y: 52, width: 1178, height: 770 } });
      for (const [slug, address] of [["3d-directory", "/?view=graph&dir=packages/explorer/src/client"], ["3d-hub", "/?view=graph&node=packages/engine/src/config/liveDocumentationConfig.ts"]] as const) {
        await page.goto(`http://127.0.0.1:${port}${address}`);
        await page.waitForFunction(() => document.querySelector("#graph-svg")?.getAttribute("aria-busy") === "false", undefined, { timeout: 150_000 });
        await page.waitForTimeout(1500);
        await page.screenshot({ path: path.join(OUT, `raw-${slug}-${id}.png`), clip: { x: 262, y: 52, width: 1178, height: 770 } });
      }
      await context.close();
    }
  } finally {
    await browser.close();
    server.kill();
  }
}

main().catch(error => { console.error(error); process.exit(1); });
