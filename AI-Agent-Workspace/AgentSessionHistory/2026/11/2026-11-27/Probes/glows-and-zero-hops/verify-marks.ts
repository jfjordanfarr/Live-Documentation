/**
 * Opens the links root gives the owner for the card's backing marks against this checkout's built Explorer and says
 * what each shows: the choice the page carries, how many cards wear each mark, and a picture. Through the browser lane:
 *   node scripts/browser-lane.mjs --label root -- npx tsx --tsconfig ./tsconfig.base.json <this file> <out dir>
 */
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "/workspaces/Live-Documentation/packages/explorer/src/client/persistence/compressed-url-state";
import { browserLaunchOptions } from "/workspaces/Live-Documentation/tests/e2e/browser-launch";

const OUT = path.resolve(process.argv[2] ?? ".");
const DIRECTORY = "packages/explorer/src/client";
export const ringsLink = `/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, openDirectories: new Set([DIRECTORY]), layout: { localMap: { backingMarks: "rings" } } } as typeof DEFAULT_SNAPSHOT)}`;

async function main(): Promise<void> {
  console.log(`rings link: ${ringsLink}`);
  const port = await new Promise<number>((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => { const chosen = (server.address() as net.AddressInfo).port; server.close(() => resolve(chosen)); });
  });
  const server = spawn(process.execPath, [require.resolve("http-server/bin/http-server"), "/workspaces/Live-Documentation/dist/explorer", "-p", String(port), "-a", "127.0.0.1", "-c-1", "--silent"], { stdio: "ignore" });
  await new Promise(resolve => setTimeout(resolve, 1500));
  const browser = await chromium.launch(browserLaunchOptions());
  try {
    for (const [slug, address] of [["edge-and-ring-plain-link", `/?view=local&dir=${DIRECTORY}`], ["rings-link", ringsLink]] as const) {
      const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
      const page = await context.newPage();
      // `tsx` marks the functions it compiles with a helper the page does not have.
      await page.addInitScript("globalThis.__name = fn => fn;");
      await page.goto(`http://127.0.0.1:${port}${address}`);
      await page.waitForSelector("#map-container .node-card", { timeout: 60_000 });
      await page.waitForTimeout(4000);
      const seen = await page.evaluate(() => {
        const cards = [...document.querySelectorAll<HTMLElement>("#map-container .node-card")];
        const both = cards.find(card => card.classList.contains("test-backed") && card.classList.contains("doc-backed"));
        const style = (element: Element | undefined, pseudo: string): string => {
          if (!element) return "none";
          const computed = getComputedStyle(element, pseudo);
          return `${computed.borderTopWidth} ${computed.borderTopColor} inset ${computed.top}`;
        };
        return { choice: document.documentElement.dataset.backingMarks ?? "(unset)", cards: cards.length,
          bothBefore: style(both, "::before"), bothAfter: style(both, "::after") };
      });
      console.log(`[${slug}] ${JSON.stringify(seen)}`);
      await page.screenshot({ path: path.join(OUT, `verify-${slug}.png`) });
      await context.close();
    }
  } finally {
    await browser.close();
    server.kill();
  }
}

main().catch(error => { console.error(error); process.exit(1); });
