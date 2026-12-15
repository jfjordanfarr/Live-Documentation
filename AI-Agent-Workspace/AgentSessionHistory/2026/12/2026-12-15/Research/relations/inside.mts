/** Carry only the verified member facts to a small offline card study and inspect every variant. */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const dir = "dist/Relations/";
const local = (p: string) => pathToFileURL(resolve(p)).href;
if (!process.argv.includes("--check")) {
  const input = JSON.parse(readFileSync(new URL("deep.json", import.meta.url), "utf8"));
  const facts = input.map(({ title, sites, edges }) => {
    assert.deepEqual(
      edges.map((e) => [e.kind, e.to]),
      [
        ["import", "channel.ts"],
        ["extends", "channel.ts"],
      ],
    );
    return { title, sites };
  });
  const template = readFileSync(new URL("inside.html", import.meta.url), "utf8");
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    dir + "Inside.html",
    template.replace("/*FACTS*/", () => JSON.stringify(facts).replaceAll("<", "\\u003c")),
  );
} else {
  const { browserLaunchOptions } = await import(local("tests/e2e/browser-launch.ts"));
  const browser = await chromium.launch(browserLaunchOptions());
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 800 } });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    await page.goto(local(dir + "Inside.html"));
    page.setDefaultTimeout(3000);
    await page.locator("#toggle").press("Enter");
    await page.waitForTimeout(400);
    for (const [i, verbs] of [
      ["3", "calls,calls"],
      ["4", "calls"],
      ["0", "calls"],
      ["1", "reads"],
      ["2", ""],
    ]) {
      await page.locator("nav button").nth(+i).click();
      const buttons = page.locator("#links button");
      assert.equal((await buttons.allTextContents()).slice(2).join(","), verbs);
      if (i === "4") assert.match(await page.locator("#evidence").innerText(), /local Channel.open/);
      await page.screenshot({ path: dir + "inside" + i + ".png" });
      for (const button of await buttons.all()) await button.click();
    }
    await page.locator("#toggle").click();
    assert.equal(await page.locator("#links button").count(), 2);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
