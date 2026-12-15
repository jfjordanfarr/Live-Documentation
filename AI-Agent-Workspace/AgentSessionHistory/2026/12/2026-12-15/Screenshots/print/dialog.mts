/** Open and cancel the real Chromium print dialog on an isolated virtual display. */
import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";
const display = spawn("Xvfb", ["-displayfd", "1", "-screen", "0", "1480x960x24", "-nolisten", "tcp"], {
  stdio: ["ignore", "pipe", "inherit"],
});
try {
  const [num] = await once(display.stdout, "data");
  process.env.DISPLAY = ":" + num.toString().trim();
  const { localMapSettled } = await import(pathToFileURL(resolve("tests/e2e/still-picture.ts")).href);
  const browser = await chromium.launch({
    headless: false,
    args: ["--window-size=1480,960", "--window-position=0,0", "--no-first-run"],
  });
  try {
    const page = await browser.newPage({ viewport: null });
    await page.addInitScript("window.__name = fn => fn");
    page.on("pageerror", (e) => console.error(e));
    page.on("console", (msg) => {
      if (msg.type() === "error") console.error(msg.text().slice(0, 200));
    });
    await page.goto(pathToFileURL(resolve("dist/Print/Isolate.html")).href, { waitUntil: "commit" });
    await page.waitForSelector("#view-map.active .node-card", { timeout: 12000 });
    await localMapSettled(page);
    await sleep(800);
    const button = page.locator("#print-map-btn");
    const pos = () =>
      page
        .locator(".node-card")
        .evaluateAll((cards) => cards.map((c) => [c.getAttribute("data-id"), c.getBoundingClientRect().toJSON()]));
    const before = await pos();
    const sidebar = () => page.locator("#sidebar").getAttribute("class");
    const nav = await sidebar();
    assert.equal(await button.isVisible(), true);
    assert.equal(await button.isEnabled(), true);
    assert.equal(before.length, 5);
    await page.evaluate(() => {
      for (const event of ["beforeprint", "afterprint"])
        window.addEventListener(event, () => (document.body.dataset[event] = "yes"));
    });
    const capture = (key: string) =>
      execFileSync("import", ["-window", "root", "-quality", "93", "dist/Print/" + key + ".jpg"]);
    const film = process.env.FFMPEG
      ? spawn(
          process.env.FFMPEG,
          [
            "-loglevel",
            "error",
            "-y",
            "-f",
            "x11grab",
            "-video_size",
            "1480x960",
            "-framerate",
            "20",
            "-i",
            process.env.DISPLAY!,
            "-c:v",
            "libvpx-vp9",
            "-b:v",
            "0",
            "-crf",
            "27",
            "-deadline",
            "realtime",
            "-cpu-used",
            "6",
            "-threads",
            "3",
            "-pix_fmt",
            "yuv420p",
            "dist/Print/Print.webm",
          ],
          { stdio: ["pipe", "ignore", "inherit"] },
        )
      : undefined;
    try {
      await sleep(1100);
      await button.hover();
      await sleep(590);
      capture("Before");
      const opening = button.click({ timeout: 11000 });
      await sleep(4200);
      capture("Dialog");
      execFileSync("python3", [
        "-c",
        `
from Xlib import X, display, XK
from Xlib.ext import xtest
d=display.Display()
key=d.keysym_to_keycode(XK.string_to_keysym("Escape"))
xtest.fake_input(d, X.KeyPress, key)
xtest.fake_input(d, X.KeyRelease, key)
d.sync()
`,
      ]);
      await opening;
      await sleep(1100);
      capture("After");
      const status = await page.evaluate(() => [
        document.body.dataset.beforeprint,
        document.body.dataset.afterprint,
        document.querySelectorAll("#map-print").length,
      ]);
      console.log("before, after, remaining sheets", status);
      assert.deepEqual(status, ["yes", "yes", 0]);
      assert.deepEqual(await pos(), before);
      assert.equal(await sidebar(), nav);
      await page.keyboard.press("Control+p");
      assert.equal(await page.evaluate(() => document.activeElement?.id), "search-subject");
      await sleep(1050);
    } finally {
      if (film && film.exitCode === null) {
        const done = once(film, "close");
        film.stdin!.end("q");
        assert.equal((await done)[0], 0);
      }
    }
  } finally {
    await browser.close();
  }
} finally {
  display.kill();
}
