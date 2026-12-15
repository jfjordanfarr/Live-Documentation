/** Confirm that the four links open the real 2D wires, including two distinct levels of precision. */
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
const local = (name: string) => pathToFileURL(resolve(name)).href;
const { browserLaunchOptions } = await import(local("tests/e2e/browser-launch.ts"));
const { localMapStill } = await import(local("tests/e2e/still-picture.ts"));
const { currentSnapshot } = await import(local("tests/e2e/search-bar.ts"));
const base = "dist/Journey/";
const out = base + "read/";
mkdirSync(out, { recursive: true });
const data = JSON.parse(readFileSync(base + "connections.json", "utf8"));
const browser = await chromium.launch(browserLaunchOptions());
const errors: string[] = [];
const views: Record<string, unknown> = {};
const viewport = { width: 1280, height: 760 };
try {
  const page = await browser.newPage({ viewport, recordVideo: { dir: out, size: viewport } });
  page.setDefaultTimeout(8500);
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  await page.goto(local(base + "Connections.html"));
  const press = async (name: string) => page.locator('[data-id="' + name + '"]').click();
  const keep = async (title: string) => {
    await page.mouse.move(20, 20);
    await page.waitForTimeout(650);
    await page.screenshot({ path: out + title + ".jpg", quality: 93 });
    await page.waitForTimeout(550);
  };
  const hrefs = [];
  for (const name of ["post", "get", "request", "query"]) {
    await press(name);
    await keep(name);
    const texts = await page.locator("svg#map text").allTextContents();
    assert.ok(texts.includes(name === "query" ? "PaymentQuery.cs" : "PaymentRequest.cs"));
    hrefs.push([name, await page.locator("#live").evaluate((e: HTMLAnchorElement) => e.href)]);
  }
  await press("get");
  assert.ok((await page.locator("svg#map text").allTextContents()).includes("PaymentQuery.cs"));
  await press("request");
  await page.locator("#mono").check();
  await keep("mono");
  await press("join");
  await keep("tab");
  await press("none");
  await keep("line");
  await press("square");
  await page.locator("#mirror").check();
  await keep("mirror");
  await page.locator("#mono").uncheck();
  await press("query");
  await keep("reverse");
  const video = page.video()!;
  await page.close();
  await video.saveAs(out + "Both-sides.webm");
  await video.delete();
  for (const [name, url] of hrefs) {
    const f = data.facts[name];
    const board = await browser.newPage({ viewport });
    try {
      board.on("pageerror", (err) => errors.push(err.message));
      board.on("request", (r) => {
        if (/^https?:/.test(r.url())) errors.push(r.url());
      });
      await board.goto(url, { waitUntil: "commit" });
      await board.locator("#view-map.active .node-card").first().waitFor({ timeout: 12000 });
      await localMapStill(board);
      await board.waitForTimeout(500);
      const b = currentSnapshot(board);
      const wires = await board
        .locator("#map-connections path.connection-path:not(.bundle-run)")
        .evaluateAll((paths) =>
          paths.map((p) => [p.getAttribute("data-source-symbol"), p.getAttribute("data-target-symbol")]),
        );
      views[name] = { reference: b.reference, pins: b.pinSet.entries, destination: b.destination, wires };
      console.log(name, wires);
      await board.screenshot({ path: out + name + "-live.jpg", quality: 92 });
      await board.pdf({ path: out + name + ".pdf", format: "Letter", preferCSSPageSize: true });
      assert.equal(b.reference, f.key);
      assert.equal(b.destination?.nodeId, f.peer);
      assert.equal(b.pinSet.entries[0].nodeId, f.file);
      assert.ok(wires.some(([a, b]) => (a || null) === f.from && b === f.to));
    } catch (error) {
      errors.push(name + " " + String(error).slice(0, 180));
    } finally {
      await board.close();
    }
  }
} finally {
  await browser.close();
  writeFileSync(out + "checks.json", JSON.stringify({ views, errors }, null, 2) + "\n");
}
assert.deepEqual(errors, []);
