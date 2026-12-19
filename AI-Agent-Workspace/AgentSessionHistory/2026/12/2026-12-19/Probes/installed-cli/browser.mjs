/** Replay both local HTML files made by accept.sh, including a copy saved by a person at the page. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const dir = path.resolve(process.argv[2]);
const file = name => pathToFileURL(path.join(dir, name)).href;
const browser = await chromium.launch();
const issues = [];
try {
  const visit = async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.on("pageerror", e => issues.push(e.message));
    page.on("request", request => {
      if (/^https?:/i.test(request.url())) issues.push(request.url());
    });
    return page;
  };
  const capture = async (page, name) => {
    await page.waitForTimeout(1150);
    await page.screenshot({ path: path.join(dir, name + ".png") });
    console.log(name, new URL(page.url()).hash.length);
  };
  const page = await visit();
  if (fs.existsSync(path.join(dir, "map.html"))) {
    await page.goto(file("map.html"));
    await capture(page, "readme");
  }
  const code = fs.readFileSync(path.join(dir, "code"), "utf8").trim();
  await page.goto(file("my map.html") + "#s=" + code.slice(3));
  await capture(page, "packed");
  assert.equal(new URL(page.url()).hash, "");
  await page.goto(file("scan a folder.html"));
  await capture(page, "blank");
  await page.setInputFiles("#scanner-folder-input", path.join(dir, "Browser copy"));
  await capture(page, "ready");
  for (const arg of process.argv.slice(3)) {
    const [name, x, y] = arg.split(",");
    console.log("Target", x, y);
    await page.mouse.move(+x, +y, { steps: 12 });
    const download = name === "save" ? page.waitForEvent("download", { timeout: 8000 }) : undefined;
    await page.mouse.down();
    await page.waitForTimeout(95);
    await page.mouse.up();
    await capture(page, name);
    if (name === "scanned") {
      await page.waitForTimeout(5300);
      await capture(page, "settled");
    }
    if (download) {
      await (await download).saveAs(path.join(dir, "another copy.html"));
      await page.close();
      const reopened = await visit();
      await reopened.goto(file("another copy.html"));
      await capture(reopened, "reopened");
      for (const name of ["app.ts", "price.ts"]) {
        assert.ok((await reopened.locator("body").innerText()).includes(name), name);
      }
    }
  }
  assert.deepEqual(issues, []);
  console.log("No page errors or HTTP(S) requests observed.");
} finally {
  await browser.close();
}
