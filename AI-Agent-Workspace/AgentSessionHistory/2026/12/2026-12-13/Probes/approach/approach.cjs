// Replay the same aim and delayed press, or Tab, in a single-file Explorer.
const { chromium } = require("playwright");
const { readFileSync, mkdirSync, writeFileSync } = require("node:fs");
const { resolve, join } = require("node:path");
const { pathToFileURL } = require("node:url");
const { browserLaunchOptions } = require(resolve("tests/e2e/browser-launch.ts"));
const [file, link, out] = process.argv.slice(2);
const url = pathToFileURL(resolve(file)).href + readFileSync(link, "utf8").trim().slice(1);
const service = '.node-card[data-id="PaymentService/PaymentService.cs"]';
const query = service + ' [aria-label="Inspect PaymentQuery"]';
const neighbour = '.node-card[data-id="PaymentService/Data/PaymentsContext.cs"] .local-file-name';
const rows = ["target\tstep\tms since pullback\tcentre x\tcentre y\twidth\tunder pointer\tfocused\treader"];
async function visit(browser, target, at, wait) {
  const p = await browser.newPage({viewport: {width: 1366, height: 720}, offline: true});
  await p.clock.install({time: new Date("2026-12-13T12:00:00Z")});
  await p.clock.pauseAt(new Date("2026-12-13T12:01:00Z"));
  await p.goto(url);
  await p.locator(query).waitFor();
  const phase = () => p.locator("#map-container").getAttribute("data-arrival");
  for (let i = 0; i < 400 && await phase() !== "easing"; ++i) await p.clock.runFor(16);
  if (await phase() !== "easing") throw new Error("No automatic pullback");
  await p.clock.runFor(at);
  const control = p.locator(target === "name" ? neighbour : query);
  const box = await control.boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  const sample = async (step, ms) => {
    const values = await control.evaluate((button, {x, y}) => {
      const r = button.getBoundingClientRect();
      const label = e => e?.closest("button")?.ariaLabel || e?.closest("button")?.textContent.trim() || e?.closest(".node-card")?.dataset.id || "—";
      return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2), Math.round(r.width),
        label(document.elementFromPoint(x, y)), label(document.activeElement), document.querySelector("#detail-title").textContent.trim()];
    }, {x, y});
    if (target === "tab") values[3] = "—";
    rows.push([target, step, ms, ...values].join("\t"));
    await p.screenshot({path: join(out, target + "-" + step + ".jpg"), quality: 88});
  };
  if (target === "tab") {
    await p.locator(service + ' [data-symbol="Get"] [aria-label="Inspect PaymentResult"]').focus();
    await p.keyboard.press("Tab");
  } else await p.mouse.move(x, y);
  await sample("aim", at);
  await p.clock.runFor(wait);
  await sample("wait", at + wait);
  if (target !== "tab") {
    await p.mouse.down();
    await p.mouse.up();
    // CSS transitions run on a separate timeline while the page clock is paused.
    await p.waitForTimeout(450);
    await p.clock.runFor(800);
    await sample("open", at + wait + 800);
  }
  await p.close();
}
(async () => {
  mkdirSync(out, {recursive: true});
  const browser = await chromium.launch(browserLaunchOptions());
  try {
    await visit(browser, "badge", 64, 176);
    await visit(browser, "name", 400, 176);
    await visit(browser, "tab", 128, 900);
    writeFileSync(join(out, "targets.tsv"), rows.join("\n") + "\n");
    console.log(rows.join("\n"));
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
