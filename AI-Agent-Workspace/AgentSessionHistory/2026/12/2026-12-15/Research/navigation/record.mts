/** Exercise the payment comparison once at normal speed and once by hand. */
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { accessSync } from "node:fs";
const base = "dist/Journey/";
const where = base + "sight/";
const local = (path: string) => pathToFileURL(resolve(path)).href;
const { browserLaunchOptions } = await import(local("tests/e2e/browser-launch.ts"));
const viewport = { width: 1366, height: 800 };
const browser = await chromium.launch(browserLaunchOptions());
const errors: string[] = [];
try {
  const page = await browser.newPage({
    viewport,
    ...(process.env.STILLS ? {} : { recordVideo: { dir: where, size: viewport } }),
  });
  page.setDefaultTimeout(5500);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  await page.goto(local(base + "Across.html"));
  async function save(name: string) {
    await page.waitForTimeout(380);
    await page.screenshot({ path: where + name + ".jpg", quality: 94 });
    console.log(name, await page.locator("#phase").textContent());
  }
  const press = async (id: string) => {
    await page.locator("#" + id).click();
    await page.mouse.move(25, 30);
  };
  await save("shown");
  await press("bare");
  await save("original");
  await press("bare");
  await press("play");
  await page.waitForTimeout(1030);
  await page.screenshot({ path: where + "going.jpg", quality: 94 });
  await page.waitForFunction(() => document.querySelector("#phase")!.textContent === "Reply");
  await page.waitForTimeout(420);
  await page.screenshot({ path: where + "return.jpg", quality: 94 });
  await page.waitForFunction(() => document.querySelector("#phase")!.textContent === "At rest");
  await press("get");
  await save("read");
  await press("play");
  await page.waitForTimeout(3360);
  for (const layout of ["hold", "both", "rows", "lock"]) {
    await page.selectOption("#order", layout);
    await save(layout);
    await press("post");
    await page.waitForTimeout(400);
    await press("get");
    await page.waitForTimeout(220);
  }
  await press("near");
  await save("far");
  await press("post");
  await save("far-post");
  await page.locator("#clock").fill("234");
  await save("stop");
  assert.equal(await page.locator("#phase").textContent(), "Request");
  await page.locator("#clock").fill("777");
  assert.equal(await page.locator("#phase").textContent(), "Reply");
  await save("resume");
  const vid = page.video();
  await page.close();
  if (vid) {
    await vid.saveAs(base + "Across.webm");
    await vid.delete();
  }
  for (const path of ["read/post.pdf", "read/get.pdf", "../Print/Estate.html", "../Daylight/Start.html"])
    accessSync(base + path);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
