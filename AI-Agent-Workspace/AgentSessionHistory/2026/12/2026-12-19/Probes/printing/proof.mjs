/** Save the office and poster PDFs from the browser's print pipeline and compare the screen before and after. */
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const [origin, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const twoFiles = readFileSync(new URL("../../Screenshots/follow-a-file/two-files.txt", import.meta.url), "utf8").trim().slice(3);
const readme = readFileSync("README.md", "utf8");
const world = readme.match(/\[Open the World Map\]\(https:\/\/[^?]+(\?s=[^)]+)\)/u)?.[1];
if (!world) throw new Error("Check the World Map example in README.md.");
const folder = readFileSync(new URL("../../Screenshots/follow-a-file/start.txt", import.meta.url), "utf8").trim().slice(3);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: {width: 1366, height: 768} });
  page.on("pageerror", e => console.error(e.message));
  const shot = async name => {
    await page.waitForTimeout(820);
    await page.screenshot({ path: join(out, name + ".png") });
  };
  for (const [name, link] of Object.entries({
    folder: "/?s=" + encodeURIComponent(folder), pins: "/?s=" + encodeURIComponent(twoFiles), world: "/" + world, estate: "/samples/estate/" + world
  })) {
    await page.goto(origin + link);
    await page.waitForTimeout(3400);
    if (name === "folder" || name === "pins") {
      console.log("Target Fit", 446, 728);
      await page.mouse.move(446, 728, {steps: 15});
      await page.mouse.down();
      await page.waitForTimeout(95);
      await page.mouse.up();
    }
    await shot(name);
    const before = page.url();
    const pdf = await page.pdf({ path: join(out, name + ".pdf"), printBackground: true, preferCSSPageSize: true });
    await shot(name + "-after");
    if (page.url() !== before) throw new Error("Address changed during print");
    console.log(name, pdf.byteLength);
    if (name === "pins") {
      console.log("Target Export", 1298, 24);
      await page.mouse.click(1298, 24, { delay: 95 });
      const dialog = page.locator("#print-map-notice");
      const size = dialog.getByLabel("Size");
      const message = dialog.locator(".print-map-notice__message");
      console.log("Auto", await message.innerText());
      for (const paper of ["letter", "a4", "a3", "arch-d", "a0"]) {
        await size.selectOption(paper);
        console.log(paper, await message.innerText());
      }
      await dialog.getByLabel("Color", { exact: true }).check();
      await shot("poster-control");
      await page.keyboard.press("Escape");
      const poster = await page.pdf({ path: join(out, "poster.pdf"), printBackground: true, preferCSSPageSize: true });
      console.log("Poster", poster.byteLength);
      await page.mouse.click(1298, 24, { delay: 95 });
      await size.selectOption("auto");
      await dialog.getByLabel("Monochrome", { exact: true }).check();
      await page.keyboard.press("Escape");
    }
  }
} finally {
  await browser.close();
}
