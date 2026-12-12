/** Compare a still map, possible camera moves, and a deliberate keyboard walk without changing its layout. */
const { chromium } = require("playwright");
const { compressToEncodedURIComponent } = require("lz-string");
const fs = require("node:fs");
const path = require("node:path");
const camera = require("../follow-reference/layout/camera.json");
const {
  readPicture, LOCAL_MAP, displayNames, loadGraph, localMapStill, legibleNames, scoreLegibility, factsInScope
} = require(path.resolve("tests/e2e/still-picture.ts"));

const [build, out] = process.argv.slice(2);
if (!process.env.LIVE_DOCUMENTATION_BROWSER_LANE || !build || !out) throw Error("Run in scripts/browser-lane.mjs with input build and output folders");
fs.mkdirSync(out, { recursive: true });
const write = (name, value) => fs.writeFileSync(path.join(out, name + ".json"), JSON.stringify(value, null, 2) + "\n");
const shot = (page, name, quality = 94) => page.screenshot({ path: path.join(out, name + ".jpg"), quality });
const address = (base, file) => base + "?s=" + compressToEncodedURIComponent(JSON.stringify({
  v: 3, n: file, p: [{ n: file, s: "*" }], z: "flow"
}));

// Give each pair its own best possible camera. This ignores obstacles, wiring, zoom limits and camera paths.
// DOM ranges describe the words themselves, a more permissive check than whole card headers.
function measureText({ subject, names, direct }) {
  const k = new DOMMatrix(getComputedStyle(document.querySelector("#map-viewport")).transform).a;
  const frame = document.querySelector("#main").getBoundingClientRect();
  const box = element => {
    if (!element) return null;
    const range = document.createRange();
    range.selectNodeContents(element);
    const { left, top, bottom, right, height } = range.getBoundingClientRect();
    return height < .01 ? null : { left, top, bottom, right, px: parseFloat(getComputedStyle(element).fontSize) * k };
  };
  const end = (file, slug) => {
    const card = document.querySelector('.node-card[data-id="' + CSS.escape(file) + '"]');
    const symbol = slug ? names[file][slug] : "__internals__";
    const row = card.querySelector('.symbol-row[data-symbol="' + CSS.escape(symbol) + '"]');
    const title = card.querySelector(".local-file-name-text");
    const label = row?.querySelector(".symbol-label-text") ?? row?.querySelector(".symbol-label") ?? (slug ? undefined : title);
    return [box(title), box(label)];
  };
  const fits = (entries, w = frame.width, h = frame.height, px = 9) => {
    const min = Math.min(...entries.map(e => e.px));
    const width = Math.max(...entries.map(e => e.right)) - Math.min(...entries.map(e => e.left));
    const height = Math.max(...entries.map(e => e.bottom)) - Math.min(...entries.map(e => e.top));
    return width * px <= min * w && height * px <= min * h;
  };
  const inView = e => e.left >= frame.left && e.right <= frame.right && e.top >= 0 && e.bottom <= 900 && e.px >= 9;
  const m = { pairs: direct.length, noRow: 0, read9: 0, fit9: 0, fit11: 0, fit13: 0, readableOnlyRows: 0,
    fit9Rows: 0, fit9screen: 0, fit9mobile: 0, missing: [] };
  for (const f of direct) {
    const es = [...end(f.consumer, f.consumerSymbol), ...end(f.provider, f.providerSymbol)];
    if (es.some(e => !e)) { m.noRow++; m.missing.push(f); continue; }
    const rows = [es[1], es[3]];
    if (es.every(inView)) m.read9++;
    if (rows.every(inView)) m.readableOnlyRows++;
    if (fits(es)) m.fit9++;
    if (fits(es, frame.width, frame.height, 11)) m.fit11++;
    if (fits(es, frame.width, frame.height, 13)) m.fit13++;
    if (fits(rows)) m.fit9Rows++;
    if (fits(es, 1440, 900)) m.fit9screen++;
    if (fits(es, 390, 844)) m.fit9mobile++;
  }
  const spoken = [...document.querySelectorAll(".wire-band:not(.run-band)")]
    .filter(b => b.dataset.sourceId === subject || b.dataset.targetId === subject).map(b => b.getAttribute("aria-label"));
  m.bands = spoken.length;
  m.duplicates = spoken.filter((s, i) => spoken.indexOf(s) !== i || spoken.lastIndexOf(s) !== i).length;
  m.distinct = new Set(spoken).size;
  return m;
}

async function compare(browser, host) {
  const results = [], texts = [], graphs = new Map();
  for (const { id, subject, site, y } of camera) {
    const base = host + site;
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.addInitScript({ content: "globalThis.__name = value => value;" });
    await page.goto(address(base, subject));
    const zero = performance.now();
    await page.waitForSelector(".node-card[data-id]");
    if (!graphs.has(site)) graphs.set(site, await loadGraph(page, base));
    const graph = graphs.get(site), files = Object.keys(y);
    const names = displayNames(graph, files);
    const direct = factsInScope(graph, files).filter(f => [f.consumer, f.provider].includes(subject));
    const press = async name => {
      await page.getByRole("button", { name, exact: true }).click();
      await page.mouse.move(1, 1);
    };
    const read = async label => {
      await localMapStill(page);
      const a = await readPicture(page, LOCAL_MAP, names, false);
      if (a.cards.length !== files.length || a.cards.some(c => !files.includes(c.id))) throw Error("Changed scope at " + subject);
      const extra = await page.evaluate(subject => {
        const of = e => [...e.querySelectorAll('.symbol-row:not([data-symbol="__internals__"])')].filter(row => row.getBoundingClientRect().height > 0).length;
        return { visibleRows: of(document), nrow: of(document.querySelector('.node-card[data-id="' + subject + '"]')) };
      }, subject);
      results.push({ id, label, subject, k: Math.round(a.scale * 100) / 100, count: files.length, in: a.cardsInFrame,
        names: await legibleNames(page, LOCAL_MAP, files), pinRows: a.cards.find(c => c.id === subject).symbolsLegible,
        public: a.cards.reduce((n, c) => n + c.symbolsLegible, 0), ...extra, direct: direct.length,
        read: scoreLegibility(direct, a).legible });
      if (id === 11 && label === "rest" || [0, 11].includes(id) && label === "reset") await shot(page, id + "-" + label, 92);
    };
    await localMapStill(page);
    await page.waitForTimeout(Math.max(0, 3300 - (performance.now() - zero)));
    await read("rest");
    await press("Fit current scope");
    await read("fit");
    const metrics = await page.evaluate(measureText, { subject, names, direct });
    texts.push({ id, subject, ...metrics });
    await press("Return to reading size");
    await read("reset");
    await press("Descriptions");
    await press("Fit current scope");
    await read("nodesc");
    write("results", results);
    write("texts", texts);
    console.log(subject, metrics.pairs, "pairs,", metrics.fit9, "fit the text bounds,", metrics.duplicates, "duplicate band names");
    await page.close();
  }
}

async function walk(browser, host) {
  for (const { id, subject, site } of camera.filter(row => [2, 11].includes(row.id))) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(address(host + site, subject));
    await page.waitForSelector(".node-card[data-id]");
    await localMapStill(page);
    await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
    await page.mouse.move(2, 2);
    await localMapStill(page);
    await page.locator('.node-card[data-id="' + subject + '"]').focus();
    await localMapStill(page);
    const pose = () => page.locator("#map-viewport").evaluate(e => e.style.transform);
    console.log(id, "before", await pose());
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press(i ? "ArrowDown" : id === 2 ? "ArrowLeft" : "ArrowRight");
      await localMapStill(page);
      console.log(id, i, await pose());
      if (id === 2 && [0, 2].includes(i) || id === 11 && i === 5) await shot(page, "key" + id + "-" + i);
    }
    await page.close();
  }
}

async function main() {
  const server = require("http-server").createServer({ root: build, cache: -1 });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const host = "http://127.0.0.1:" + server.server.address().port + "/";
  const browser = await chromium.launch();
  try {
    await walk(browser, host);
    if (!process.argv.includes("--walk")) await compare(browser, host);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(e => { console.error(e); process.exitCode = 1; });

