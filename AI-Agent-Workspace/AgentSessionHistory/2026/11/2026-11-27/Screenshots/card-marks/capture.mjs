/**
 * The card-marks builder's capture of 2026-11-27: the two Backing Marks on the built Explorer, and the measurements the
 * README beside it reports (the documented edge's width at each look, the room between stacked cards' rings). Nothing
 * here changes the page: each choice is the one a viewer's saved tuning holds, and the one forced state is said where
 * it is made. Run from the repository's root after `npm run build` and `npm run e2e:bundles`, through the lane:
 *
 *   node scripts/browser-lane.mjs --label <who> -- node AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Screenshots/card-marks/capture.mjs
 */
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = process.cwd();
const OUT = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(ROOT, "package.json"));
const { chromium } = require("@playwright/test");
const SITE = path.join(ROOT, "dist/explorer");
const STORE = "live-docs-explorer:ui:v2";
const CHOICES = ["edge", "rings"];
const CLIENT = "packages/explorer/src/client";
const SUBJECT = `${CLIENT}/palette.ts`;

const freePort = () => new Promise((resolve, reject) => {
  const server = net.createServer();
  server.once("error", reject);
  server.listen(0, "127.0.0.1", () => { const port = server.address().port; server.close(() => resolve(port)); });
});
const answers = port => new Promise(resolve => {
  const socket = net.connect({ host: "127.0.0.1", port });
  socket.once("connect", () => { socket.destroy(); resolve(true); });
  socket.once("error", () => resolve(false));
});

/** A page whose saved tuning holds the choice, the arrival at reading size, and no continuing search to move cards. */
async function pageFor(browser, choice, viewport = { width: 1600, height: 1000 }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: STORE, value: JSON.stringify({ version: 2, tuning: { localMap: { backingMarks: choice, arrival: "reading", searchStarts: 0 } } })
  });
  return { context, page: await context.newPage() };
}

/** Every card's marks as the page computed them, its box on screen, and the camera's scale. */
const readCards = page => page.evaluate(() => [...document.querySelectorAll("#map-container .node-card")].map(card => {
  const box = card.getBoundingClientRect(), before = getComputedStyle(card, "::before"), after = getComputedStyle(card, "::after"), own = getComputedStyle(card);
  const reach = style => style.content === "none" || style.display === "none" ? 0 : Math.max(0, -parseFloat(style.top));
  return {
    name: card.dataset.id.split("/").pop(), tests: card.classList.contains("test-backed"), docs: card.classList.contains("doc-backed"), subject: card.classList.contains("local-focus"),
    x: box.x, y: box.y, w: box.width, h: box.height, scale: box.width / card.offsetWidth,
    border: own.borderTopColor, borderWidth: own.borderTopWidth,
    before: { content: before.content, top: before.top, width: before.borderTopWidth, colour: before.borderTopColor, opacity: before.opacity, reach: reach(before) },
    after: { content: after.content, top: after.top, width: after.borderTopWidth, colour: after.borderTopColor, opacity: after.opacity, background: after.backgroundColor, shadow: after.boxShadow, reach: reach(after) }
  };
}));

/** The room between the drawn marks of every two cards stacked one over the other, at the camera's scale. */
function stackedClearances(cards) {
  const found = [];
  for (const above of cards) for (const below of cards) {
    if (above === below || below.y < above.y + above.h - 1) continue;
    if (Math.min(above.x + above.w, below.x + below.w) - Math.max(above.x, below.x) <= 0) continue;
    const between = cards.some(other => other !== above && other !== below && other.y >= above.y + above.h - 1 && other.y + other.h <= below.y + 1
      && Math.min(other.x + other.w, above.x + above.w) - Math.max(other.x, above.x) > 0);
    if (between) continue;
    const gap = below.y - (above.y + above.h);
    const reach = card => Math.max(card.before.reach, card.after.reach) * card.scale;
    found.push({ pair: `${above.name} / ${below.name}`, kinds: `${above.tests && above.docs ? "both" : above.tests ? "tests" : above.docs ? "docs" : "neither"} / ${below.tests && below.docs ? "both" : below.tests ? "tests" : below.docs ? "docs" : "neither"}`, gap: +gap.toFixed(1), clearance: +(gap - reach(above) - reach(below)).toFixed(1) });
  }
  return found.sort((a, b) => a.clearance - b.clearance);
}

const kindOf = card => card.tests && card.docs ? "both" : card.tests ? "tests" : card.docs ? "docs" : "neither";
const log = [];
const say = line => { log.push(line); console.log(line); };

async function settle(page, ms = 600) { await page.waitForTimeout(ms); }

/** The cards a hover has faded, and what is left of their marks: the ring's and the edge's opacity as computed. */
async function dimmedMarks(page) {
  const dimmed = await page.evaluate(() => [...document.querySelectorAll("#map-container .node-card")].filter(card => Number(getComputedStyle(card).opacity) < 1).map(card => ({
    name: card.dataset.id.split("/").pop(), tests: card.classList.contains("test-backed"), docs: card.classList.contains("doc-backed"),
    card: getComputedStyle(card).opacity, ring: getComputedStyle(card, "::before").opacity, edge: getComputedStyle(card, "::after").opacity, border: getComputedStyle(card).borderTopColor
  })));
  const marked = dimmed.filter(card => card.tests || card.docs);
  return `${dimmed.length} cards faded; marked among them: ${marked.map(card => `${card.name} (${card.tests ? "T" : ""}${card.docs ? "D" : ""}) card ${card.card} ring ${card.tests ? card.ring : "-"} edge ${card.docs ? card.edge : "-"} border ${card.border}`).join("; ") || "none"}`;
}
async function zoomOut(page, presses) {
  for (let press = 0; press < presses; press++) { await page.locator('button[data-zoom="out"]').click(); await page.waitForTimeout(450); }
  await page.waitForTimeout(1500);
}
async function look(page) { return page.evaluate(() => ({ look: document.getElementById("map-container")?.dataset.look, control: document.getElementById("map-container")?.style.getPropertyValue("--control-scale") })); }

/** The documented edge as drawn at the look shown: its width in the map's units and on screen, for each kind of card. */
async function reportLook(page, choice, label) {
  const cards = await readCards(page), where = await look(page);
  const docs = cards.find(card => card.docs && !card.tests && !card.subject), tests = cards.find(card => card.tests && !card.docs), both = cards.find(card => card.tests && card.docs);
  const scale = cards[0]?.scale ?? 1;
  say(`[${choice}] ${label}: look ${where.look}, control scale ${where.control}, camera ${scale.toFixed(3)}`);
  if (docs) say(`  documented ${docs.name}: card border ${docs.border} ${docs.borderWidth}; ::after ${docs.after.width} ${docs.after.colour} at ${docs.after.top}, ${(parseFloat(docs.after.width) * scale).toFixed(2)} px on screen`);
  if (tests) say(`  test-backed ${tests.name}: card border ${tests.border}; ::before ${tests.before.width} ${tests.before.colour} at ${tests.before.top}, the ring ${(8 * scale).toFixed(2)} px out on screen`);
  if (both) say(`  both ${both.name}: card border ${both.border}; ::before ${both.before.width} at ${both.before.top}; ::after ${both.after.width} ${both.after.colour} at ${both.after.top}`);
  return cards;
}

const port = await freePort();
const server = spawn(process.execPath, [require.resolve("http-server/bin/http-server"), SITE, "-p", String(port), "-a", "127.0.0.1", "-c-1", "--silent"], { stdio: "ignore" });
for (let i = 0; i < 100 && !(await answers(port)); i++) await new Promise(resolve => setTimeout(resolve, 100));
const origin = `http://127.0.0.1:${port}`;
const browser = await chromium.launch();
const clip = { x: 270, y: 60, width: 1330, height: 880 };
try {
  for (const choice of CHOICES) {
    // The folder grid of the client directory: 30 cards, 8 with both kinds of backing.
    {
      const { context, page } = await pageFor(browser, choice);
      await page.goto(`${origin}/?view=local&dir=${CLIENT}`);
      await page.waitForSelector("#map-container .node-card", { timeout: 60_000 });
      await settle(page, 5000);
      const cards = await reportLook(page, choice, "reading size");
      const tally = { both: 0, tests: 0, docs: 0, neither: 0 };
      for (const card of cards) tally[kindOf(card)]++;
      say(`  cards ${cards.length} ${JSON.stringify(tally)}`);
      const clear = stackedClearances(cards);
      say(`  least room between stacked cards' marks: ${clear.slice(0, 4).map(row => `${row.pair} (${row.kinds}) gap ${row.gap}, clear ${row.clearance}`).join("; ")}`);
      const bothPairs = clear.filter(row => row.kinds === "both / both");
      if (bothPairs.length) say(`  two cards with both, stacked: ${bothPairs.map(row => `${row.pair} gap ${row.gap}, clear ${row.clearance}`).join("; ")}`);
      await page.screenshot({ path: path.join(OUT, `grid-reading-${choice}.png`), clip });
      // A card's hover in the folder grid keeps the cards it is joined to and fades every other, marks and all.
      await page.locator(`#map-container .node-card[data-id="${CLIENT}/palette.ts"] .node-title`).hover();
      await settle(page, 700);
      say(`  hovered palette.ts in the grid: ${await dimmedMarks(page)}`);
      await page.screenshot({ path: path.join(OUT, `grid-hover-${choice}.png`), clip });
      await page.mouse.move(5, 995);
      await settle(page, 500);
      await zoomOut(page, 4);
      await reportLook(page, choice, "four presses out");
      await page.screenshot({ path: path.join(OUT, `grid-zoomed-${choice}.png`), clip });
      await zoomOut(page, 3);
      await reportLook(page, choice, "seven presses out");
      await zoomOut(page, 3);
      await reportLook(page, choice, "ten presses out, the farthest");
      await page.screenshot({ path: path.join(OUT, `grid-farthest-${choice}.png`), clip });
      await page.locator("#map-legend").screenshot({ path: path.join(OUT, `legend-${choice}.png`) });
      await context.close();
    }
    // A documented subject, and the same map while a symbol of it is hovered so that unrelated cards are dimmed.
    {
      const { context, page } = await pageFor(browser, choice);
      await page.goto(`${origin}/?view=local&node=${SUBJECT}`);
      await page.waitForSelector(`#map-container .node-card.local-focus[data-id="${SUBJECT}"]`, { timeout: 60_000 });
      await settle(page, 5000);
      const subject = page.locator(`#map-container .node-card.local-focus[data-id="${SUBJECT}"]`);
      const box = await subject.boundingBox();
      const frame = { x: Math.max(0, box.x - 40), y: Math.max(0, box.y - 40), width: Math.min(560, box.width + 80), height: Math.min(380, box.height + 80) };
      await page.screenshot({ path: path.join(OUT, `subject-${choice}.png`), clip: frame });
      const read = (await readCards(page)).find(card => card.subject);
      say(`[${choice}] subject ${read.name} (${kindOf(read)}): border ${read.borderWidth} ${read.border}; ::after ${read.after.width} ${read.after.colour} at ${read.after.top}; ::before ${read.before.content === "none" ? "none" : `${read.before.width} at ${read.before.top}`}`);
      await page.screenshot({ path: path.join(OUT, `subject-map-${choice}.png`) });
      // A row's hover on this map fades rows and wires, and no card: every card here stands in the subject's own
      // column. A returning connection's lace, held by the keyboard's focus as by the pointer, fades every card it does
      // not join, which is the hover that dims cards on this map.
      await subject.locator(".symbol-row:not(.internals-row) .symbol-label").first().hover();
      await settle(page, 700);
      say(`  hovered the subject's first row: ${await dimmedMarks(page)}`);
      await page.screenshot({ path: path.join(OUT, `subject-row-hover-${choice}.png`) });
      await page.mouse.move(5, 995);
      await settle(page, 500);
      const lace = page.locator("#map-connections .connection-path.returning").first();
      if (await lace.count()) {
        await lace.focus();
        await settle(page, 700);
        say(`  a returning lace focused: ${await dimmedMarks(page)}`);
        await page.screenshot({ path: path.join(OUT, `subject-lace-${choice}.png`) });
      } else say("  no returning lace on this map");
      await context.close();
    }
  }
  // The history: the sample's last step, today's moment, the only one at which the 2D map draws backing.
  {
    const { context, page } = await pageFor(browser, "edge", { width: 1400, height: 900 });
    await page.goto(`${origin}/samples/history/?view=local&node=src/app/main.ts`);
    await page.waitForSelector("#map-container .node-card", { timeout: 60_000 });
    await settle(page, 3000);
    await page.getByRole("button", { name: "History", exact: true }).click();
    await page.locator(".history-track").focus();
    await page.keyboard.press("End");
    await settle(page, 2500);
    const state = await page.evaluate(() => [...document.querySelectorAll("#map-container .node-card")].map(card => `${card.dataset.id}${card.classList.contains("doc-backed") ? " documented" : ""}${card.classList.contains("test-backed") ? " test-backed" : ""}${card.classList.contains("is-history-changed") ? " changed" : ""}`));
    say(`[history] step ${await page.locator(".history-track").getAttribute("aria-valuenow")}: ${state.join("; ")}`);
    await page.screenshot({ path: path.join(OUT, "history-today.png") });
    for (const step of ["2", "4"]) {
      await page.locator(".history-track").focus();
      await page.keyboard.press("Home");
      for (let i = 0; i < Number(step); i++) await page.keyboard.press("ArrowRight");
      await settle(page, 2500);
      const past = await page.evaluate(() => [...document.querySelectorAll("#map-container .node-card")].map(card => `${card.dataset.id}${card.classList.contains("doc-backed") ? " documented" : ""}${card.classList.contains("is-history-changed") ? " changed" : ""}`));
      say(`[history] step ${step}: ${past.join("; ")}`);
    }
    // Forced, and said so in the README: the moment's step does not mark backing, so main.ts, documented today and
    // changed at steps 1 to 4, is drawn at today's step with the class a changed card wears, to show the two marks together.
    await page.locator(".history-track").focus();
    await page.keyboard.press("End");
    await settle(page, 2500);
    await page.evaluate(() => document.querySelector('#map-container .node-card[data-id="src/app/main.ts"]')?.classList.add("is-history-changed"));
    await settle(page, 300);
    const main = await page.locator('#map-container .node-card[data-id="src/app/main.ts"]').boundingBox();
    if (main) await page.screenshot({ path: path.join(OUT, "history-forced-documented-changed.png"), clip: { x: Math.max(0, main.x - 40), y: Math.max(0, main.y - 40), width: main.width + 80, height: main.height + 80 } });
    await context.close();
  }
} finally {
  await browser.close();
  server.kill();
  fs.writeFileSync(path.join(OUT, "measurements.txt"), log.join("\n") + "\n");
}
