import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

import { dropFolder, openSlowed, SCANNER_HTML } from "./scanner-drop";
import { makeScannerSample } from "./scanner-sample";

/**
 * The scanning page answers all through a scan, whatever one file costs to read (root, 2026-12-04). Since 2026-12-03 the
 * engine gives the page its turn between one file and the next; but one file is read in one piece, and a bundled script
 * of a few megabytes held the page's thread for 5.5 s at a time on DNN Platform at the owner's scale, slowed four times,
 * in "Connecting Files..." (MonacoEditor's `editor.main.js`, 2.3 MB; 8.2 s before the turns).
 *
 * The case: a made folder of C# and PowerShell with one bundled script of about three megabytes beside them, dropped on
 * the page and scanned with the processor slowed four times. From Scan pressed until the stored form is read back
 * ("Opening Map..."), no task of the page's thread is longer than a bound, and the page answers a question asked every
 * 250 ms within it.
 */

/** Longer than any task of the page's own drawing and answering on a slowed machine; far shorter than one file's read. */
const LONGEST_TASK_MS = 1000;

declare global {
  interface Window {
    __tasks: Array<{ at: number; ms: number; heading: string }>;
  }
}

/** One line of a bundle as a minifier leaves it: modules of functions, objects and strings, about `bytes` long. */
function bundledScript(bytes: number): string {
  const parts: string[] = [];
  let length = 0;
  for (let i = 0; length < bytes; i++) {
    const part = `var m${i}=function(e,t,n){"use strict";function r${i}(o,a){return o&&a?{id:${i},name:"part${i}",size:o.length+a*${i % 97},items:[o,a,"${"x".repeat(i % 13)}"]}:null}var s=Object.freeze({create:r${i},kind:"m${i}",flags:[${i % 7},${i % 11},${i % 5}]});t.exports=s;return n&&n(s),s}({},{exports:{}},null);`;
    parts.push(part);
    length += part.length;
  }
  return `/*! made bundle */(function(){${parts.join("")}})();\n`;
}

async function watchTasks(page: Page): Promise<void> {
  await page.addInitScript({ content: `(() => {
    window.__tasks = [];
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const heading = document.querySelector("#scanner-progress-heading")?.textContent
          || (document.body.dataset.scannerMode === "explorer" ? "Opening Map..." : "");
        window.__tasks.push({ at: entry.startTime, ms: entry.duration, heading });
      }
    }).observe({ type: "longtask", buffered: true });
  })();` });
}

test.describe("the scanning page answers all through a scan", () => {
  let root: string | undefined;
  test.beforeAll(() => {
    if (!fs.existsSync(SCANNER_HTML)) throw new Error(`Missing ${SCANNER_HTML}. Run \`npm run e2e:bundles\`.`);
    root = makeScannerSample({ projects: 2, filesPerProject: 10, scripts: 20 });
    fs.mkdirSync(path.join(root, "Website", "Scripts"), { recursive: true });
    fs.writeFileSync(path.join(root, "Website", "Scripts", "editor.bundle.js"), bundledScript(3 * 1024 * 1024));
  });
  test.afterAll(() => {
    if (root) fs.rmSync(root, { recursive: true, force: true });
  });

  test("no task of the page outlasts the bound while a large bundled script is read, slowed four times @alone", async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await watchTasks(page);
    await openSlowed(page, "", 0);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await dropFolder(page, root!);
    await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 60_000 });
    const pressed = await page.evaluate(() => performance.now());
    await page.locator("#scanner-start-scan").click();

    // A question every 250 ms until the stored form is read back, each timed from the asking: it waits for the page's
    // thread as a click would.
    const slowest = { ms: 0, heading: "" };
    for (;;) {
      // One question, what the page is doing, timed from its asking: it waits for the page's thread as a click would.
      const asked = Date.now();
      const now = await page.evaluate(() => ({
        heading: document.querySelector("#scanner-progress-heading")?.textContent ?? "",
        state: (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state ?? ""
      }));
      const ms = Date.now() - asked;
      if (now.heading.startsWith("Opening Map") || now.state === "explorer") break;
      if (ms > slowest.ms) Object.assign(slowest, { ms, heading: now.heading });
      await page.waitForTimeout(250);
    }
    const tasks = (await page.evaluate(() => window.__tasks)).filter((task) => task.at >= pressed && !task.heading.startsWith("Opening Map"));
    const longest = tasks.reduce((most, task) => (task.ms > most.ms ? task : most), { at: 0, ms: 0, heading: "" });
    console.log(`[scanner-answers] longest task ${Math.round(longest.ms)} ms under "${longest.heading}"; slowest answer ${slowest.ms} ms under "${slowest.heading}"; ${tasks.length} long tasks`);
    expect(Math.round(longest.ms), `the longest task, under "${longest.heading}"`).toBeLessThanOrEqual(LONGEST_TASK_MS);
    expect(slowest.ms, `the slowest answer, under "${slowest.heading}"`).toBeLessThanOrEqual(LONGEST_TASK_MS);
    await page.waitForFunction(() => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state === "explorer", undefined, { timeout: 120_000 });
  });
});

