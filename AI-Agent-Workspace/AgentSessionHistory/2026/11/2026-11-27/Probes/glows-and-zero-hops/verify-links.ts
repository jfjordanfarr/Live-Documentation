/**
 * Opens the links root gives the owner for the zero-hop trial against this checkout's built Explorer and says what
 * each shows: the dropdown's value, the sidebar's count, and a picture. Run through the browser lane:
 *   node scripts/browser-lane.mjs --label root -- npx tsx --tsconfig ./tsconfig.base.json <this file> <out dir>
 */
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "/workspaces/Live-Documentation/packages/explorer/src/client/persistence/compressed-url-state";
import { browserLaunchOptions } from "/workspaces/Live-Documentation/tests/e2e/browser-launch";

const OUT = path.resolve(process.argv[2] ?? ".");
const query = (hops: number, where: { directory?: string; file?: string }): string => `/?s=${compressSnapshot({
  ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "connections",
  selectedNodeId: where.file ?? null, openDirectories: new Set(where.directory ? [where.directory] : []),
  layout: { forceGraph: { hops } }
})}`;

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
    for (const [slug, address] of [
      ["client-directory-0-hops", query(0, { directory: "packages/explorer/src/client" })],
      ["config-hub-0-hops", query(0, { file: "packages/engine/src/config/liveDocumentationConfig.ts" })],
      ["plain-link-then-default", "/?view=graph&dir=packages/explorer/src/client"]
    ] as const) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      await page.goto(`http://127.0.0.1:${port}${address}`);
      await page.waitForFunction(() => document.querySelector("#graph-svg")?.getAttribute("aria-busy") === "false", undefined, { timeout: 150_000 });
      await page.waitForTimeout(1500);
      const dropdown = await page.evaluate(() => {
        const select = document.querySelector<HTMLSelectElement>('select[aria-label="Hops shown"]');
        return select ? `${select.value} of [${[...select.options].map(option => option.value).join(",")}]` : "none";
      });
      const stats = ((await page.locator("#stats-line").textContent()) ?? "").replace(/\s+/g, " ").trim();
      console.log(`[${slug}] dropdown ${dropdown}; ${stats}`);
      await page.screenshot({ path: path.join(OUT, `verify-${slug}.png`) });
      await context.close();
    }
  } finally {
    await browser.close();
    server.kill();
  }
}

main().catch(error => { console.error(error); process.exit(1); });
