/**
 * Root's probe for Turn 3 of 2026-11-27. Nothing here is product code: it opens the built Explorer as it stands and
 * (a) draws the same 2D cards under three other ways of marking "test-backed and documented", by a stylesheet added to
 * the page; (b) offers the 3D map a "0 hops" choice the page does not yet offer, by adding the option to the dropdown,
 * and photographs what the existing machinery draws for it.
 *
 *   node scripts/browser-lane.mjs --label root -- npx tsx --tsconfig ./tsconfig.base.json <this file> <out dir> [glows|hops|rings|all]
 */
import { chromium, type Browser, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";

import { browserLaunchOptions } from "/workspaces/Live-Documentation/tests/e2e/browser-launch";
import { observeGraph, renderedLinks, renderedNodes } from "/workspaces/Live-Documentation/tests/e2e/force-graph-observation";

const REPO = "/workspaces/Live-Documentation";
const SITE = path.join(REPO, "dist/explorer");
const OUT = path.resolve(process.argv[2] ?? "");
const WHAT = process.argv[3] ?? "all";

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => { const port = (server.address() as net.AddressInfo).port; server.close(() => resolve(port)); });
  });
}
async function answers(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const socket = net.connect({ host: "127.0.0.1", port });
    socket.once("connect", () => { socket.destroy(); resolve(true); });
    socket.once("error", () => resolve(false));
  });
}
async function serve(): Promise<{ origin: string; stop(): void }> {
  const port = await freePort();
  const server: ChildProcess = spawn(process.execPath, [require.resolve("http-server/bin/http-server"), SITE, "-p", String(port), "-a", "127.0.0.1", "-c-1", "--silent"], { stdio: "ignore" });
  for (let i = 0; i < 100 && !(await answers(port)); i++) await new Promise(resolve => setTimeout(resolve, 100));
  if (!(await answers(port))) { server.kill(); throw new Error(`no answer on ${port}`); }
  return { origin: `http://127.0.0.1:${port}`, stop: () => { server.kill(); } };
}

/** The three other marks, each switched on by `data-glow-trial` on the root element; "A" is the page as built. */
const TRIAL_CSS = `
/* B. Two rings: the test ring as a lone test-backed card wears it, and the documented ring outside it. No blend. */
html[data-glow-trial="B"] .node-card.test-backed.doc-backed { border-color: var(--has-tests-border); }
html[data-glow-trial="B"] .node-card.test-backed.doc-backed::after { display: none; }
html[data-glow-trial="B"] .node-card.test-backed.doc-backed::before {
  inset: -8px; border-radius: 10px; border: 1px solid var(--has-tests-border); background: var(--has-tests-wash);
  box-shadow: 0 0 0 5px var(--has-docs-wash), 0 0 0 6px var(--has-docs-border), 0 12px 24px 6px var(--has-docs-glow);
}
/* C. One fact, one channel: the ring outside the card is the tests' and only theirs; the card's own border is the
   documentation's and only its. A card with both wears both, unchanged. */
html[data-glow-trial="C"] .node-card.doc-backed::after { display: none; }
html[data-glow-trial="C"] .node-card.doc-backed { border-color: rgb(var(--has-docs-mark-rgb)); box-shadow: inset 0 0 0 1px rgb(var(--has-docs-mark-rgb)), 0 2px 6px rgba(var(--ground-shade-rgb), 0.28); }
html[data-glow-trial="C"] .node-card.test-backed:not(.doc-backed) { border-color: var(--line-interactive); }
html[data-glow-trial="C"] .node-card.test-backed.doc-backed { border-color: rgb(var(--has-docs-mark-rgb)); }
html[data-glow-trial="C"] .node-card.test-backed.doc-backed::before {
  inset: -8px; border-radius: 10px; border: 1px solid var(--has-tests-border); background: var(--has-tests-wash);
  box-shadow: 0 12px 24px var(--has-tests-glow);
}
/* D. The ring is the tests'; documentation is a folded corner on the card, the mark of a page. */
html[data-glow-trial="D"] .node-card.doc-backed { border-color: var(--line-interactive); }
html[data-glow-trial="D"] .node-card.test-backed.doc-backed { border-color: var(--has-tests-border); }
html[data-glow-trial="D"] .node-card.doc-backed::after, html[data-glow-trial="D"] .node-card.test-backed.doc-backed::after {
  inset: auto; top: -1px; left: -1px; width: 0; height: 0; background: none; box-shadow: none; border: 0;
  border-top: 16px solid rgb(var(--has-docs-mark-rgb)); border-right: 16px solid transparent; border-radius: 6px 0 0 0; z-index: 1;
}
html[data-glow-trial="D"] .node-card.test-backed.doc-backed::before {
  inset: -8px; border-radius: 10px; border: 1px solid var(--has-tests-border); background: var(--has-tests-wash);
  box-shadow: 0 12px 24px var(--has-tests-glow);
}
/* B2 (Turn 4). Two rings of equal weight, each plainly its own colour, heavier than a lone ring: the card with both
   kinds of backing wears the heaviest frame on the map. Tests inside, documentation outside, a glow round the whole. */
html[data-glow-trial="B2"] .node-card.test-backed.doc-backed { border-color: var(--line-interactive); }
html[data-glow-trial="B2"] .node-card.test-backed.doc-backed::before {
  inset: -7px; border-radius: 10px; border: 2px solid rgba(var(--has-tests-mark-rgb), 0.85); background: var(--has-tests-wash); box-shadow: none;
}
html[data-glow-trial="B2"] .node-card.test-backed.doc-backed::after {
  inset: -13px; border-radius: 15px; border: 2px solid rgba(var(--has-docs-mark-rgb), 0.9); background: transparent;
  box-shadow: 0 0 20px 3px var(--has-docs-glow);
}
/* B3 (Turn 4). The same two rings at a lone ring's own weight and no added glow: the count of rings is the count of
   kinds of backing, and nothing more is said. */
html[data-glow-trial="B3"] .node-card.test-backed.doc-backed { border-color: var(--line-interactive); }
html[data-glow-trial="B3"] .node-card.test-backed.doc-backed::before {
  inset: -7px; border-radius: 10px; border: 1px solid var(--has-tests-border); background: var(--has-tests-wash); box-shadow: none;
}
html[data-glow-trial="B3"] .node-card.test-backed.doc-backed::after {
  inset: -13px; border-radius: 15px; border: 1px solid var(--has-docs-border); background: transparent; box-shadow: none;
}
`;

async function glows(browser: Browser, origin: string, trials: readonly string[], prefix: string): Promise<void> {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  const page = await context.newPage();
  await page.goto(`${origin}/?view=local&dir=packages/explorer/src/client`);
  await page.waitForSelector("#map-container .node-card", { timeout: 60_000 });
  await page.waitForTimeout(4000);
  await page.addStyleTag({ content: TRIAL_CSS });
  const cards = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("#map-container .node-card")].map(card => {
    const box = card.getBoundingClientRect();
    return { name: card.querySelector(".node-title")?.textContent ?? "", tests: card.classList.contains("test-backed"), docs: card.classList.contains("doc-backed"),
      x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.width), h: Math.round(box.height) };
  }));
  const tally = { both: 0, tests: 0, docs: 0, neither: 0 };
  for (const card of cards) tally[card.tests && card.docs ? "both" : card.tests ? "tests" : card.docs ? "docs" : "neither"]++;
  console.log("cards", cards.length, JSON.stringify(tally));
  const onScreen = cards.filter(card => card.x > 270 && card.x + card.w < 1600 && card.y > 60 && card.y + card.h < 940);
  console.log("on screen", onScreen.map(card => `${card.name}:${card.tests ? "T" : ""}${card.docs ? "D" : ""}@${card.x},${card.y} ${card.w}x${card.h}`).join(" | "));
  const clip = { x: 270, y: 60, width: 1330, height: 880 };
  const shoot = async (scale: string): Promise<void> => {
    for (const trial of trials) {
      await page.evaluate(value => { document.documentElement.dataset.glowTrial = value; }, trial);
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(OUT, `${prefix}-${scale}-${trial}.png`), clip });
    }
  };
  await shoot("reading");
  // The owner's picture was taken farther out: the same four marks again with the map zoomed out.
  await page.evaluate(() => { document.documentElement.dataset.glowTrial = "A"; });
  for (let press = 0; press < 4; press++) { await page.locator('button[data-zoom="out"]').click(); await page.waitForTimeout(500); }
  await page.waitForTimeout(1500);
  const far = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("#map-container .node-card")].map(card => {
    const box = card.getBoundingClientRect();
    return { name: card.querySelector(".node-title")?.textContent ?? "", tests: card.classList.contains("test-backed"), docs: card.classList.contains("doc-backed"),
      x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.width), h: Math.round(box.height) };
  }).filter(card => card.x > 270 && card.x + card.w < 1600 && card.y > 60 && card.y + card.h < 940));
  console.log("far, on screen", far.map(card => `${card.name}:${card.tests ? "T" : ""}${card.docs ? "D" : ""}@${card.x},${card.y} ${card.w}x${card.h}`).join(" | "));
  await shoot("far");
  await context.close();
}

async function settled3d(page: Page): Promise<void> {
  await page.waitForFunction(() => document.querySelector("#graph-svg")?.getAttribute("aria-busy") === "false", undefined, { timeout: 150_000 });
  await page.waitForTimeout(1500);
}

async function counts(page: Page): Promise<string> {
  const nodes = await renderedNodes(page);
  const links = await renderedLinks(page);
  const stats = ((await page.locator("#stats-line").textContent()) ?? "").replace(/\s+/g, " ").trim();
  return `${nodes.length} spheres, ${links.length} wires; sidebar: ${stats}`;
}

async function hops(browser: Browser, origin: string): Promise<void> {
  const subjects: Array<{ slug: string; query: string }> = [
    { slug: "client-directory", query: "view=graph&dir=packages/explorer/src/client" },
    { slug: "config-hub-file", query: "view=graph&node=packages/engine/src/config/liveDocumentationConfig.ts" },
    { slug: "pathfind-file", query: "view=graph&node=packages/explorer/src/client/pathfind.ts" }
  ];
  for (const subject of subjects) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    page.on("pageerror", error => console.log(`[${subject.slug}] page error: ${error.message}`));
    // `tsx` marks the functions it compiles with a helper the page does not have; the browser suite's runner does not.
    await page.addInitScript("globalThis.__name = fn => fn;");
    await observeGraph(page);
    // The page as built refuses zero hops in two places, the control's range in its script and in its markup; the
    // scope beneath (`spatialScope`) already takes zero. Both are changed in transit, for this probe's page alone.
    await page.route("**/static/index.js", async route => {
      const response = await route.fetch();
      const body = await response.text();
      if (!body.includes("hops:[1,4,1]")) throw new Error("the built script no longer carries the hops range as expected");
      await route.fulfill({ response, body: body.replace("hops:[1,4,1]", "hops:[0,4,1]") });
    });
    await page.route(url => url.pathname === "/" || url.pathname === "/index.html", async route => {
      const response = await route.fetch();
      const body = await response.text();
      await route.fulfill({ response, body: body.replace('id="tuning-force-hops" min="1"', 'id="tuning-force-hops" min="0"') });
    });
    await page.goto(`${origin}/?${subject.query}`);
    await settled3d(page);
    console.log(`[${subject.slug}] 1 hop: ${await counts(page)}`);
    await page.screenshot({ path: path.join(OUT, `3d-${subject.slug}-1-hop.png`) });
    const chose = await page.evaluate(() => {
      const select = document.querySelector<HTMLSelectElement>('select[aria-label="Hops shown"]');
      if (!select) return "no dropdown";
      const offered = [...select.options].map(option => option.value).join(",");
      select.value = "0";
      select.dispatchEvent(new Event("change", { bubbles: true }));
      return `offered ${offered}; chose ${select.value}`;
    });
    await page.waitForTimeout(500);
    await settled3d(page);
    console.log(`[${subject.slug}] ${chose}; 0 hops: ${await counts(page)}; dropdown now ${await page.evaluate(() => document.querySelector<HTMLSelectElement>('select[aria-label="Hops shown"]')?.value)}`);
    await page.screenshot({ path: path.join(OUT, `3d-${subject.slug}-0-hops.png`) });
    await context.close();
  }
}

async function main(): Promise<void> {
  fs.mkdirSync(OUT, { recursive: true });
  const site = await serve();
  const browser = await chromium.launch(browserLaunchOptions());
  try {
    if (WHAT === "glows" || WHAT === "all") await glows(browser, site.origin, ["A", "B", "C", "D"], "glows");
    if (WHAT === "rings") await glows(browser, site.origin, ["C", "B", "B2", "B3"], "rings");
    if (WHAT === "hops" || WHAT === "all") await hops(browser, site.origin);
  } finally {
    await browser.close();
    site.stop();
  }
}

main().catch(error => { console.error(error); process.exit(1); });
