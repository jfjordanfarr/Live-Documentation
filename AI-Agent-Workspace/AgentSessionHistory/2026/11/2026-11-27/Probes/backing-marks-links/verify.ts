/**
 * Root's links for the owner to the 3D backing marks trial and the Structure layout's floor (2026-11-27), each printed
 * for the owner's own server and opened against this checkout's built Explorer to say what it shows: the hops control,
 * the marks' choice on the page's root, the sidebar's count, and a picture. Nothing here is product code. Run through
 * the browser lane after `npm run build` and `npm run live-docs:visualize`:
 *   node scripts/browser-lane.mjs --label root -- npx tsx --tsconfig ./tsconfig.base.json <this file> <out dir>
 */
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";

import { compressSnapshot, DEFAULT_SNAPSHOT, type UrlStateSnapshot } from "/workspaces/Live-Documentation/packages/explorer/src/client/persistence/compressed-url-state";
import { browserLaunchOptions } from "/workspaces/Live-Documentation/tests/e2e/browser-launch";

const OUT = path.resolve(process.argv[2] ?? ".");
const OWNER = "http://localhost:8999";
const PALETTE = "packages/explorer/src/client/palette.ts";
const query = (state: Partial<UrlStateSnapshot>): string => `/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, ...state })}`;

const LINKS: ReadonlyArray<readonly [slug: string, says: string, address: string]> = [
  ["3d-edge-and-ring", "palette.ts in 3D, Edge and ring, zero hops", query({ perspective: "3d", selectedNodeId: PALETTE, layout: { forceGraph: { hops: 0 } } })],
  ["3d-rings", "palette.ts in 3D, Rings, zero hops", query({ perspective: "3d", selectedNodeId: PALETTE, layout: { forceGraph: { hops: 0 }, localMap: { backingMarks: "rings" } } })],
  ["3d-one-hop", "types.ts in 3D at one hop, where most spheres are marked", query({ perspective: "3d", selectedNodeId: "packages/explorer/src/client/types.ts", layout: { forceGraph: { hops: 1 } } })],
  ["3d-tests-off", "palette.ts in 3D with Show Tests off", query({ perspective: "3d", selectedNodeId: PALETTE, filters: { showTests: false, showAssets: false }, layout: { forceGraph: { hops: 0 } } })],
  ["2d-tests-off", "palette.ts in 2D with Show Tests off", query({ perspective: "2d", selectedNodeId: PALETTE, filters: { showTests: false, showAssets: false } })],
  ["3d-wrappers-off", "palette.ts in 3D with Group Wrappers Off", query({ perspective: "3d", selectedNodeId: PALETTE, layout: { forceGraph: { hops: 0, groupWrappers: "off" } } })],
  ["structure-floor", "pathfind.ts in Structure with zero hops saved", query({ perspective: "3d", spatialLayout: "structure", selectedNodeId: "packages/explorer/src/client/pathfind.ts", layout: { forceGraph: { hops: 0 } } })]
];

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
    for (const [slug, says, address] of LINKS) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      await page.goto(`http://127.0.0.1:${port}${address}`);
      if (slug.startsWith("2d")) {
        await page.waitForSelector("#map-container .node-card", { timeout: 60_000 });
        await page.waitForTimeout(4000);
      } else {
        await page.waitForFunction(() => document.querySelector("#graph-svg")?.getAttribute("aria-busy") === "false", undefined, { timeout: 150_000 });
        await page.waitForTimeout(2500);
      }
      const seen = await page.evaluate(() => {
        const select = document.querySelector<HTMLSelectElement>('select[aria-label="Hops shown"]');
        const legend = [...document.querySelectorAll("#spatial-legend .legend-row")].map(row => (row.textContent ?? "").trim()).filter(Boolean);
        const cards = [...document.querySelectorAll("#map-container .node-card")];
        return {
          hops: select && !select.hidden ? `${select.value}${select.title ? ` ("${select.title}")` : ""}` : "not shown",
          marks: document.documentElement.dataset.backingMarks ?? "none",
          legend: legend.join(", "),
          cards: cards.length ? `${cards.length} cards, ${cards.filter(card => card.classList.contains("test-backed")).length} test-backed, ${cards.filter(card => card.querySelector(".node-tests")).length} naming their tests` : ""
        };
      });
      const stats = ((await page.locator("#stats-line").textContent()) ?? "").replace(/\s+/g, " ").trim();
      console.log(`${says}\n  ${OWNER}${address}\n  hops ${seen.hops}; marks ${seen.marks}; ${seen.cards || `key: ${seen.legend}`}\n  ${stats}`);
      await page.screenshot({ path: path.join(OUT, `verify-${slug}.png`) });
      await context.close();
    }
  } finally {
    await browser.close();
    server.kill();
  }
}

main().catch(error => { console.error(error); process.exit(1); });
