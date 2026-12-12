/** Read one line, choose one of several parameters, open a phone crossing, and try Back. */
const { chromium } = require("playwright");
const { compressToEncodedURIComponent } = require("lz-string");
const fs = require("node:fs");
const path = require("node:path");
const { localMapStill } = require(path.resolve("tests/e2e/still-picture.ts"));
const [build, out] = process.argv.slice(2);
if (!process.env.LIVE_DOCUMENTATION_BROWSER_LANE || !build || !out) throw Error("Run in scripts/browser-lane.mjs with input build and output folders");
fs.mkdirSync(out, { recursive: true });

const cases = [
  ["file", "packages/generator/src/generatorCore.ts", "generatorCore.ts uses enginePath.ts", 1440],
  ["multi", "packages/engine/src/live-docs/dependencies.ts", "mergeDependencyEntries uses coreTypes.ts: DependencyEntry", 1440],
  ["mobile", "Gateway/Web.config", "Web.config uses App.config", 390],
  ["tiny", "Gateway/Web.config", "Web.config uses App.config", 320],
  ["post", "Gateway/Controllers/PaymentsController.cs", "Post uses PaymentRequest", 1440],
  ["mirror", "Gateway/Controllers/PaymentsController.cs", "Post uses PaymentRequest", 1280],
  ["import", "Gateway/Controllers/PaymentsController.cs", "PaymentsController.cs uses PaymentRequest.cs", 1440]
];

async function main() {
  const server = require("http-server").createServer({ root: build, cache: -1 });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const host = "http://127.0.0.1:" + server.server.address().port + "/";
  const browser = await chromium.launch();
  try {
    for (const [id, subject, label, width] of cases) {
      const page = await browser.newPage({ viewport: { width, height: width < 500 ? 844 : 900 }, hasTouch: width < 500 });
      page.setDefaultTimeout(12000);
      const shot = step => page.screenshot({ path: path.join(out, id + step + ".jpg"), quality: 94 });
      const base = host + (subject.startsWith("packages/") ? "" : "samples/estate/");
      const code = compressToEncodedURIComponent(JSON.stringify({ v: 3, n: subject, p: [{ n: subject, s: "*" }], z: "flow" }));
      await page.goto(base + "?s=" + code);
      await page.waitForSelector(".node-card[data-id]");
      await localMapStill(page);
      if (id === "mirror") {
        await page.getByRole("button", { name: "Mirror the map", exact: true }).click();
        await localMapStill(page);
      }
      await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
      await page.mouse.move(1, 1);
      await localMapStill(page);
      const band = page.locator('.wire-band:not(.run-band)[aria-label*="' + label + '"]');
      if (width < 500) {
        const point = await band.evaluate(b => {
          const middle = b.getPointAtLength(b.getTotalLength() / 2).matrixTransform(b.getScreenCTM());
          return { x: middle.x, y: middle.y };
        });
        await page.touchscreen.tap(point.x, point.y);
      } else {
        await band.focus();
        await page.keyboard.press("Enter");
        const steps = id === "multi" ? 3 : 1;
        for (let step = 0; step < steps; step++) await page.keyboard.press("Tab");
      }
      console.log(id, await page.locator(".wire-answer").innerText());
      await shot("start");
      if (width < 500) await page.locator(".wire-answer .follow").tap();
      else await page.keyboard.press("Enter");
      await page.locator("#view-map.has-path").waitFor();
      await localMapStill(page);
      await shot("follow");
      console.log("Follow", await page.locator("#pathfind-status").innerText());
      await page.goBack();
      await localMapStill(page);
      await shot("back");
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(e => { console.error(e); process.exitCode = 1; });

