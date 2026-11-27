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

/**
 * Every card's marks as the page computed them, its box on screen and the camera's scale; for each mark its line's
 * width and its contrast against what it stands on (WCAG's ratio, as tests/e2e/contrast.ts reckons it), and how far
 * outside the card's own edge it reaches; and the boxes of the closed directories and of the directory's outline.
 */
const readCards = page => page.evaluate(() => {
  const parse = css => { const n = css.match(/-?[\d.]+/g).map(Number); return [n[0], n[1], n[2], n[3] ?? 1]; };
  const over = (top, below) => [0, 1, 2].map(i => top[i] * top[3] + below[i] * (1 - top[3])).concat(1);
  const luminance = c => { const l = v => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }; return 0.2126 * l(c[0]) + 0.7152 * l(c[1]) + 0.0722 * l(c[2]); };
  const contrast = (colour, layers) => {
    const behind = layers.reduce((below, layer) => over(parse(layer), below), [255, 255, 255, 1]);
    const a = luminance(over(parse(colour), behind)), b = luminance(behind);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  };
  const cards = [...document.querySelectorAll("#map-container .node-card")].map(card => {
    const box = card.getBoundingClientRect(), before = getComputedStyle(card, "::before"), after = getComputedStyle(card, "::after"), own = getComputedStyle(card);
    const layers = [];
    for (let layer = card.parentElement; layer; layer = layer.parentElement) layers.unshift(getComputedStyle(layer).backgroundColor);
    const border = parseFloat(own.borderTopWidth);
    // How far outside the card's own edge a mark reaches: its box is placed from the card's padding edge.
    const mark = (style, behind) => style.content === "none" ? null : {
      top: style.top, width: parseFloat(style.borderTopWidth), colour: style.borderTopColor, opacity: style.opacity, background: style.backgroundColor,
      reach: Math.max(0, -parseFloat(style.top) - border), contrast: contrast(style.borderTopColor, behind)
    };
    const band = card.closest(".local-directory-band"), outline = band?.querySelector(":scope > .local-membrane .local-membrane-shape, .local-membrane-shape");
    return {
      name: card.dataset.id.split("/").pop(), tests: card.classList.contains("test-backed"), docs: card.classList.contains("doc-backed"), subject: card.classList.contains("local-focus"),
      x: box.x, y: box.y, w: box.width, h: box.height, scale: box.width / card.offsetWidth,
      border: own.borderTopColor, borderWidth: own.borderTopWidth,
      // A ring's line stands on its own wash, unless the wash is kept inside the line; an edge stands on the card.
      before: mark(before, [...layers, ...(before.backgroundClip === "padding-box" ? [] : [before.backgroundColor])]),
      after: mark(after, after.zIndex === "-1" ? [...layers, ...(after.backgroundClip === "padding-box" ? [] : [after.backgroundColor])] : [...layers, own.backgroundColor]),
      outline: outline ? (({ left, top, right, bottom }) => ({ left, top, right, bottom }))(outline.getBoundingClientRect()) : null
    };
  });
  const closed = [...document.querySelectorAll("#map-container .local-directory-closed")].map(box => { const r = box.getBoundingClientRect(); return { name: box.textContent.trim().split(/\s/)[0], x: r.x, y: r.y, w: r.width, h: r.height, closed: true }; });
  return { cards, closed };
});

/** How far outside its own edge a card's drawn marks reach, at the camera's scale. */
const reachOf = card => Math.max(card.before?.reach ?? 0, card.after?.reach ?? 0) * (card.scale ?? 1);

/** The least room on screen between a marked card's marks and the next card or closed directory beside or below it. */
function neighbourClearance(cards, closed) {
  let least = { room: Infinity };
  const boxes = [...cards, ...closed];
  for (const card of cards.filter(one => one.before || one.after)) for (const other of boxes) {
    if (other === card) continue;
    const overlapX = Math.min(card.x + card.w, other.x + other.w) - Math.max(card.x, other.x);
    const overlapY = Math.min(card.y + card.h, other.y + other.h) - Math.max(card.y, other.y);
    let gap = Infinity;
    if (overlapX > 0) gap = Math.min(gap, other.y >= card.y + card.h - 1 ? other.y - (card.y + card.h) : card.y >= other.y + other.h - 1 ? card.y - (other.y + other.h) : Infinity);
    if (overlapY > 0) gap = Math.min(gap, other.x >= card.x + card.w - 1 ? other.x - (card.x + card.w) : card.x >= other.x + other.w - 1 ? card.x - (other.x + other.w) : Infinity);
    if (!Number.isFinite(gap)) continue;
    const room = gap - reachOf(card) - (other.closed ? 0 : reachOf(other));
    if (room < least.room) least = { room, gap, pair: `${card.name} / ${other.name}`, scale: card.scale };
  }
  return least;
}

/** The least room on screen between a marked card's marks and the outline of the directory it stands in (its box). */
function outlineClearance(cards) {
  let least = { room: Infinity };
  for (const card of cards.filter(one => (one.before || one.after) && one.outline)) {
    const o = card.outline;
    const room = Math.min(card.x - o.left, o.right - (card.x + card.w), o.bottom - (card.y + card.h)) - reachOf(card);
    if (room < least.room) least = { room, card: card.name, scale: card.scale };
  }
  return least;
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

/**
 * The marks as drawn at the look shown: each line's width in the map's units and on screen, its contrast against what
 * it stands on, how far it stands from the card, and the least room left to the next card and to the directory's outline.
 */
async function reportLook(page, choice, label) {
  const { cards, closed } = await readCards(page), where = await look(page);
  const docs = cards.find(card => card.docs && !card.tests && !card.subject), tests = cards.find(card => card.tests && !card.docs), both = cards.find(card => card.tests && card.docs);
  const scale = cards[0]?.scale ?? 1;
  const px = map => `${map.toFixed(1)} map, ${(map * scale).toFixed(2)} px`;
  const line = (what, drawn) => `${what} line ${px(drawn.width)} on screen, contrast ${drawn.contrast.toFixed(2)}, ${drawn.reach > 1 ? `from ${px(drawn.reach - drawn.width)} to ${px(drawn.reach)} outside the card` : "the card's own edge"}`;
  say(`[${choice}] ${label}: look ${where.look}, control scale ${where.control}, camera ${scale.toFixed(3)}`);
  if (docs) say(`  documented ${docs.name}: ${line("its mark", docs.after)}`);
  if (tests) say(`  test-backed ${tests.name}: ${line("ring", tests.before)}`);
  if (both) say(`  both ${both.name}: ${line("tests'", both.before)}; ${line("documentation's", both.after)}`);
  const next = neighbourClearance(cards, closed), outline = outlineClearance(cards);
  say(`  least room to the next card or closed directory: ${next.room.toFixed(2)} px on screen (${(next.room / scale).toFixed(1)} map), ${next.pair}`);
  say(`  least room to the directory's outline: ${Number.isFinite(outline.room) ? `${outline.room.toFixed(2)} px on screen (${(outline.room / scale).toFixed(1)} map), ${outline.card}` : "no outline found"}`);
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
      const read = (await readCards(page)).cards.find(card => card.subject);
      say(`[${choice}] subject ${read.name} (${kindOf(read)}): border ${read.borderWidth} ${read.border}; ::after ${read.after.width}px ${read.after.colour} at ${read.after.top}; ::before ${read.before ? `${read.before.width}px at ${read.before.top}` : "none"}`);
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
