/** Switch which payment is selected, letting the two revealed operations retain the card's original order. */
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { capture } from "./measure-ends.mts";
const local = (path: string) => pathToFileURL(resolve(path)).href;
const { browserLaunchOptions } = await import(local("tests/e2e/browser-launch.ts"));
const { localMapStill } = await import(local("tests/e2e/still-picture.ts"));
const { currentSnapshot } = await import(local("tests/e2e/search-bar.ts"));
const { curveTo } = await import(local("packages/explorer/src/client/views/localView/branch-routing.ts"));
const { getDefaultTuning } = await import(local("packages/explorer/src/client/persistence/local-storage.ts"));
const dir = "dist/Journey/";
const { facts } = JSON.parse(readFileSync(dir + "connections.json", "utf8"));
const browser = await chromium.launch(browserLaunchOptions());
try {
  for (const verb of ["POST", "GET"]) {
    const fact = facts[verb.toLowerCase()];
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.addInitScript("window.__name = fn => fn");
    await page.goto(
      local(process.env.LOCK || process.env.BOTH ? "dist/Print/Estate.html" : dir + "Held.html") +
        "?s=" +
        fact.location,
    );
    const peer = page.locator('.node-card[data-id="' + fact.peer + '"]');
    await peer.waitFor();
    await localMapStill(page);
    await peer.locator('button[data-symbol-disclosure][data-disclosure-target="connected"]').click();
    await page.mouse.move(120, 60);
    await page.waitForTimeout(550);
    await localMapStill(page);
    assert.equal(currentSnapshot(page).reference, fact.key);
    if (process.env.LOCK && verb === "GET") {
      // A single controlled counterfactual. Exchange the two equal-height rendered rows without
      // allowing a new layout. Move the provider endpoint to Get using the same card routing.
      const { a, b, prior } = await peer.evaluate((card) => {
        const row = (s: string) => card.querySelector<HTMLElement>('.symbol-row[data-symbol="' + s + '"]')!;
        const path = document.querySelector<SVGPathElement>(
          '#map-connections .connection-path[data-target-symbol="Get"]',
        )!;
        const anchor = () => row("Get").querySelector(".symbol-anchor.outbound")!.getBoundingClientRect();
        const location = () => {
          const r = anchor();
          return new DOMPoint(r.x + r.width / 2, r.y + r.height / 2).matrixTransform(
            path.getScreenCTM()!.inverse(),
          );
        };
        const at = location();
        row("Get").before(row("Post"));
        const after = location();
        const end = path.getPointAtLength(path.getTotalLength());
        const start = path.getPointAtLength(0);
        const offer = [start, end].sort((p, q) => Math.abs(p.x - at.x) - Math.abs(q.x - at.x))[0];
        offer.y += after.y - at.y;
        return { a: { x: start.x, y: start.y }, b: { x: end.x, y: end.y }, prior: path.getAttribute("d") };
      });
      const d = "M " + a.x + " " + a.y + " " + curveTo(a, b, getDefaultTuning().bezier);
      const changed = await page.evaluate(
        ({ d, prior }) => {
          let n = 0;
          for (const el of document.querySelectorAll("#map-connections path"))
            if (el.getAttribute("d") === prior) {
              el.setAttribute("d", d);
              n++;
            }
          return n;
        },
        { d, prior },
      );
      console.log("paths moved", changed, prior, d);
      assert.ok(changed > 0);
      await page.waitForTimeout(480);
    }
    if (!process.env.BOTH) await capture(page, verb, process.env.LOCK ? "lock" : "hold", dir + "sight");
    await page.pdf({
      path: dir + "sight/" + verb + (process.env.BOTH ? "-both" : process.env.LOCK ? "-lock" : "-hold") + ".pdf",
      format: "Letter",
      preferCSSPageSize: true,
    });
    await page.close();
  }
} finally {
  await browser.close();
}
