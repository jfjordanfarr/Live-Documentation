/** Replay two distinct Reader visits while zero-delay browser timers are still queued. */
const { chromium } = require(process.cwd() + "/node_modules/playwright");
const { linkIn } = require(process.cwd() + "/tests/e2e/link-state.ts");

const file = "Portal/Services/GatewayClient.cs";
const result = "Portal/Models/PaymentResultModel.cs";
const read = href => href.includes("?s=") ? linkIn(href).read ?? "-" : "initial";

async function inspect(browser, delay) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await page.addInitScript(() => {
    const localMap = { arrival: "reading", searchStarts: 0 };
    localStorage.setItem("live-docs-explorer:ui:v2", JSON.stringify({ version: 2, tuning: { localMap } }));
    window.logged = [];
    const log = event => window.logged.push([event, performance.now(), history.state?.liveDocsPosition, location.href]);
    for (const name of ["pushState", "replaceState"]) {
      const original = history[name].bind(history);
      history[name] = (...args) => {
        const value = original(...args);
        log(name);
        return value;
      };
    }
    for (const event of ["keydown", "popstate"]) window.addEventListener(event, () => log(event), true);
  });
  const origin = process.argv[2] ?? "http://127.0.0.1:18741";
  await page.goto(origin + "/samples/estate/?view=local&node=" + encodeURIComponent(file));
  const more = page.locator(`.node-card[data-id="${file}"] .local-file-more`);
  await more.waitFor();
  await page.waitForTimeout(850);
  await page.evaluate(() => {
    const timer = window.setTimeout;
    window.setTimeout = (fn, ms, ...args) => timer(fn, ms > 0 ? ms : 900, ...args);
  });
  await more.focus();
  await page.keyboard.press("Enter", { delay });
  await page.getByRole("menuitem", { name: "Inspect GatewayClient.cs", exact: true }).press("Enter", { delay });
  await page.locator(`#detail-panel .node-link[data-node-id="${result}"]`).first().focus();
  await page.keyboard.press("Enter", { delay });
  await page.waitForTimeout(260);
  const visit = await page.evaluate(() => ({
    log: window.logged, now: history.state.liveDocsPosition, title: document.querySelector("#detail-title")?.textContent
  }));
  console.log(delay, visit.now, visit.title, visit.log.slice(-8)
    .map(([method, ms, i, url]) => [method, Math.round(ms), i, read(url)].join(" ")).join(" | "));
  await page.goBack();
  await page.waitForTimeout(150);
  console.log("after Back", read(page.url()));
  await page.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const delay of [0, 95]) await inspect(browser, delay);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
