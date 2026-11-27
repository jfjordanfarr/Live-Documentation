/**
 * Root's links for the owner to the mends of Turn 10 (2026-11-27), each with its subject pinned as a 3D press pins it
 * (`retainFile`), printed for the owner's own server and opened against this checkout's built Explorer to say what it
 * draws. Nothing here is product code. Run through the browser lane after `npm run live-docs:visualize`:
 *   node scripts/browser-lane.mjs --label root -- npx tsx --tsconfig ./tsconfig.base.json <this file> <out dir>
 */
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";

import { compressSnapshot, DEFAULT_SNAPSHOT, type UrlStateSnapshot } from "/workspaces/Live-Documentation/packages/explorer/src/client/persistence/compressed-url-state";
import { EMPTY_PIN_SET, retainFile } from "/workspaces/Live-Documentation/packages/explorer/src/client/views/pin-state";
import { browserLaunchOptions } from "/workspaces/Live-Documentation/tests/e2e/browser-launch";
import { observeGraph, renderedNodes } from "/workspaces/Live-Documentation/tests/e2e/force-graph-observation";

const OUT = path.resolve(process.argv[2] ?? ".");
const OWNER = "http://localhost:8999";
const TYPES = "packages/explorer/src/client/types.ts", PALETTE = "packages/explorer/src/client/palette.ts";
const pinned = (id: string, hops: number, more: Partial<UrlStateSnapshot> = {}): string => `/?s=${compressSnapshot({
  ...DEFAULT_SNAPSHOT, perspective: "3d", selectedNodeId: id, pinSet: retainFile(EMPTY_PIN_SET, id), layout: { forceGraph: { hops } }, ...more })}`;
const docs = { filters: { showTests: true, showAssets: false, showRelatedDocs: true } };

const LINKS: ReadonlyArray<readonly [slug: string, says: string, address: string]> = [
  ["types-0-hops-related-docs", "types.ts pinned, zero hops, Show Related Docs on", pinned(TYPES, 0, docs)],
  ["types-1-hop-related-docs", "types.ts pinned, one hop, Show Related Docs on", pinned(TYPES, 1, docs)],
  ["palette-0-hops", "palette.ts pinned, zero hops", pinned(PALETTE, 0)],
  ["types-1-hop", "types.ts pinned, one hop, as the link the owner wants filmed but pinned", pinned(TYPES, 1)]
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
      await page.addInitScript("globalThis.__name = fn => fn;");
      await observeGraph(page);
      await page.goto(`http://127.0.0.1:${port}${address}`);
      await page.waitForFunction(() => document.querySelector("#graph-svg")?.getAttribute("aria-busy") === "false", undefined, { timeout: 150_000 });
      await page.waitForTimeout(2500);
      const nodes = await renderedNodes(page), documents = nodes.filter(node => node.id.startsWith("related:"));
      const seen = await page.evaluate(() => ({
        hops: document.querySelector<HTMLSelectElement>('select[aria-label="Hops shown"]')?.value ?? "none",
        pins: [...document.querySelectorAll("button")].map(button => (button.textContent ?? "").trim()).find(text => /^\d+ pins?$/.test(text)) ?? "no pin count",
        glyphs: document.querySelectorAll(".force-graph-pin").length,
        names: [...document.querySelectorAll<HTMLElement>(".force-graph-label, .force-graph-focus")].filter(label => label.offsetParent !== null && Number(getComputedStyle(label).opacity) > .05).map(label => (label.textContent ?? "").trim()).filter(Boolean).slice(0, 14)
      }));
      console.log(`${says}\n  ${OWNER}${address}\n  hops ${seen.hops}; ${seen.pins}; ${seen.glyphs} pin glyph(s); ${nodes.length} spheres, ${documents.length} documents${documents.length ? ` (${Math.min(...documents.map(node => node.screenRadius)).toFixed(1)} to ${Math.max(...documents.map(node => node.screenRadius)).toFixed(1)} px, opacity ${Math.min(...documents.map(node => node.opacity)).toFixed(2)})` : ""}\n  names: ${seen.names.join(" | ")}`);
      await page.screenshot({ path: path.join(OUT, `link-${slug}.png`) });
      await context.close();
    }
  } finally {
    await browser.close();
    server.kill();
  }
}

main().catch(error => { console.error(error); process.exit(1); });
