/**
 * Root's probe for Turn 6 of 2026-11-27: the same 2D cards under the built colours of "test-backed" and "documented"
 * and under four calmer colourings, by overriding the page's own colour variables from outside. Nothing here is
 * product code, and no colour here has been held to the palette's checks.
 *
 *   node scripts/browser-lane.mjs --label root -- npx tsx --tsconfig ./tsconfig.base.json <this file> <out dir>
 */
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";

import { browserLaunchOptions } from "/workspaces/Live-Documentation/tests/e2e/browser-launch";

const OUT = path.resolve(process.argv[2] ?? ".");
const rgb = (hex: string): string => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16)).join(", ");
/** One colouring: the tests' colour, the documentation's, and whether the soft glow under the test ring stays. */
const colouring = (tests: string, docs: string, glow: boolean): string => `:root {
  --has-tests-mark: ${tests} !important; --has-tests-mark-rgb: ${rgb(tests)} !important; --has-tests-label: ${tests} !important; --kind-test: ${tests} !important;
  --has-docs-mark: ${docs} !important; --has-docs-mark-rgb: ${rgb(docs)} !important; --has-docs-label: ${docs} !important; --kind-document: ${docs} !important;
  ${glow ? "" : "--has-tests-glow: transparent !important; --has-docs-glow: transparent !important;"}
}`;
export const VARIANTS: ReadonlyArray<{ id: string; tests: string; docs: string; glow: boolean }> = [
  { id: "A", tests: "#80b83a", docs: "#a95ec9", glow: true },
  { id: "B", tests: "#80b83a", docs: "#a95ec9", glow: false },
  { id: "C", tests: "#89b95f", docs: "#ac7acc", glow: false },
  { id: "D", tests: "#93b876", docs: "#a987c8", glow: false },
  { id: "E", tests: "#71b96d", docs: "#9f82da", glow: false },
  { id: "F", tests: "#95bf8b", docs: "#9e9ce1", glow: false }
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
    const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
    const page = await context.newPage();
    await page.addInitScript("globalThis.__name = fn => fn;");
    await page.goto(`http://127.0.0.1:${port}/?view=local&dir=packages/explorer/src/client`);
    await page.waitForSelector("#map-container .node-card", { timeout: 60_000 });
    await page.waitForTimeout(4000);
    const style = await page.addStyleTag({ content: "/* colouring */" });
    const clip = { x: 270, y: 60, width: 1330, height: 880 };
    const shoot = async (scale: string): Promise<void> => {
      for (const variant of VARIANTS) {
        await style.evaluate((element, content) => { element.textContent = content; }, colouring(variant.tests, variant.docs, variant.glow));
        await page.waitForTimeout(300);
        await page.screenshot({ path: path.join(OUT, `raw-${scale}-${variant.id}.png`), clip });
      }
    };
    await shoot("reading");
    for (let press = 0; press < 4; press++) { await page.locator('button[data-zoom="out"]').click(); await page.waitForTimeout(500); }
    await page.waitForTimeout(1500);
    await shoot("far");
    console.log("card ground:", await page.evaluate(() => getComputedStyle(document.querySelector("#map-container .node-card")!).backgroundColor));
    await context.close();
  } finally {
    await browser.close();
    server.kill();
  }
}

main().catch(error => { console.error(error); process.exit(1); });
