/** Exercise real print media, alternate reading direction and the two search shortcuts without a physical printer. */
import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const local = (path: string) => pathToFileURL(resolve(path)).href;
const { browserLaunchOptions } = await import(local("tests/e2e/browser-launch.ts"));
const { localMapSettled } = await import(local("tests/e2e/still-picture.ts"));
const output = "dist/Print";
const browser = await chromium.launch(browserLaunchOptions());
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errors: string[] = [];
  page.on("pageerror", (e) => {
    console.error(e);
    errors.push(e.message);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      console.error(msg.text().slice(0, 190));
      errors.push(msg.text());
    }
  });
  page.on("request", (r) => {
    if (/^https?:/u.test(r.url())) errors.push("Network request");
  });
  await page.goto(local(output + "/Isolate.html"), { waitUntil: "commit" });
  await page.waitForSelector("#view-map.active .node-card", { timeout: 12000 });
  const settle = async () => {
    await localMapSettled(page);
    await page.waitForTimeout(500);
  };
  const pos = () =>
    page
      .locator("#map-container .node-card")
      .evaluateAll((cards) =>
        cards.map((e) => ({ ...e.getBoundingClientRect().toJSON(), file: e.getAttribute("data-id") })),
      );
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await settle();
  const act = page.locator("#print-map-btn");
  assert.equal(await act.isVisible(), true);
  assert.equal(await act.isEnabled(), true);
  assert.equal((await pos()).length, 5);
  await page.screenshot({ path: output + "/Map.jpg", quality: 92 });
  for (const key of ["Control+p", "Meta+p"]) {
    await page.keyboard.press(key);
    assert.equal(await page.evaluate(() => document.activeElement?.id), "search-subject");
    await page.keyboard.press("Escape");
    await page.evaluate(() => document.querySelector<HTMLElement>("#search-subject")!.blur());
  }
  for (const variant of ["Isolate", "Mirror", "Quiet"]) {
    if (variant !== "Isolate") {
      await button(variant === "Mirror" ? "Mirror the map" : "Show connections").click();
      await settle();
    }
    await button("Fit current scope").click();
    await settle();
    await page.mouse.move(20, 15);
    await page.waitForTimeout(350);
    const before = await pos();
    const facts = await page.evaluate(() => {
      window.dispatchEvent(new Event("beforeprint"));
      const host = document.querySelector("#map-print");
      const nodes = host ? Array.from(host.querySelectorAll("text")).map((x) => x.textContent) : [];
      const paths = host?.querySelectorAll("path").length;
      const pages = host?.childElementCount;
      window.dispatchEvent(new Event("afterprint"));
      return { nodes, paths, pages };
    });
    assert.equal(facts.pages, 1);
    assert.equal(facts.paths, variant === "Quiet" ? 5 : 15);
    if (variant !== "Quiet")
      assert.equal(facts.nodes.indexOf("Uses") < facts.nodes.indexOf("Offers"), variant === "Mirror");
    console.log(variant, facts.pages, facts.paths);
    assert.equal(facts.nodes.filter((n) => n === "PaymentsController.cs").length, 2);
    assert.equal(facts.nodes.includes("Connections hidden"), variant === "Quiet");
    writeFileSync(output + "/" + variant + "-facts.json", JSON.stringify(facts));
    for (const format of variant === "Isolate" ? ["Letter", "A4"] : ["Letter"]) {
      await page.pdf({
        path: output + "/" + variant + "-" + format + ".pdf",
        format,
        landscape: true,
        printBackground: false,
        tagged: true,
      });
    }
    assert.equal(await page.locator("#map-print").count(), 0);
    assert.deepEqual(await pos(), before);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
