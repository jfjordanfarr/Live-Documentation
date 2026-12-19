// Replay actual Tab sequences into a shared client/ view and record focus without moving it by selector.
import { chromium } from "@playwright/test";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const url = new URL(process.argv[2] ?? "http://127.0.0.1:8999/");
if (!url.search) url.search = "?s=" + readFileSync(new URL("./view.txt", import.meta.url), "utf8").trim();
const output = mkdtempSync(join(tmpdir(), "keyboard-"));
console.log(output);
const desktop = { width: 1366, height: 768 };
const narrow = { width: 390, height: 844 };
const records = [];
const browser = await chromium.launch();
try {
  for (const run of ["header", "fit", "centre"]) {
    const page = await browser.newPage({ viewport: desktop });
    page.on("pageerror", error => console.error(error.message));
    await page.goto(url.href);
    await page.waitForTimeout(2200);

    async function enter(key, count = 1, delay = 530) {
      for (let i = 0; i < count; i++) {
        await page.keyboard.press(key);
        await page.waitForTimeout(delay);
      }
    }
    async function note(name) {
      const focus = await page.evaluate(() => {
        const element = document.activeElement;
        const r = element.getBoundingClientRect();
        return {
          tag: element.localName,
          name: element.getAttribute("aria-label") || element.title || (element === document.body ? "" : element.innerText),
          box: [r.x, r.y, r.width, r.height].map(Math.round),
          position: history.state?.liveDocsPosition
        };
      });
      records.push({ frame: name, ...focus });
      console.log(name, focus.tag, focus.name, focus.box, focus.position);
      await page.screenshot({ path: join(output, name + ".jpg"), quality: 90 });
    }

    if (run === "header") {
      await enter("Tab", 4);
      await note("packages");
      await enter("Tab");
      await note("next");
      await enter("Enter");
      await note("activate");
      await enter("Tab");
      await note("following");
    } else if (run === "fit") {
      console.log("Aim for Fit at (446,727)");
      await page.mouse.click(446, 727);
      await page.waitForTimeout(700);
      await enter("Tab", 14, 100);
      await note("skip");
      await enter("Enter");
      await enter("Tab", 4, 300);
      await note("bootstrap");
      await enter("Tab", 2);
      await note("filename");
      await enter("Tab");
      await note("connected");
      await enter("Tab");
      await note("all");
      await enter("Tab");
      await note("outside");
    } else {
      await enter("Tab");
      await enter("Enter");
      await enter("Tab", 10, 160);
      await note("pin");
      await enter("Enter", 1, 1150);
      await note("pinned");
      await enter("Tab", 2);
      await note("centre-button");
      await enter("Enter", 1, 2000);
      await note("centred");
      await page.setViewportSize(narrow);
      await page.waitForTimeout(1150);
      await enter("Tab", 1, 1150);
      await note("narrow");
      await page.setViewportSize(desktop);
      await page.waitForTimeout(800);
      await note("wide");
      await enter("Shift+Tab", 3);
      await note("before-open");
      await enter("Enter", 1, 1150);
      await note("opened");
      console.log("Aim for Back at (29,24)");
      await page.mouse.click(29, 24);
      await page.waitForTimeout(1150);
      await note("back");
    }
    await page.close();
  }
} finally {
  await browser.close();
}
writeFileSync(join(output, "focus.jsonl"), records.map(record => JSON.stringify(record) + "\n").join(""));
