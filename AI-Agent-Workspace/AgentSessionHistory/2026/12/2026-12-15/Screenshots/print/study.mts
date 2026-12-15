/** Check the output of the offline Explorer, including the two layouts and a large neighbourhood. */
import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
const local = (file: string) => pathToFileURL(resolve(file)).href;
const { browserLaunchOptions } = await import(local("tests/e2e/browser-launch.ts"));
const { localMapStill } = await import(local("tests/e2e/still-picture.ts"));
const { compressSnapshot, DEFAULT_SNAPSHOT } = await import(
  local("packages/explorer/src/client/persistence/compressed-url-state.ts")
);
const records = [];
const out = "dist/Print/Boards/";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(browserLaunchOptions());
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  page.on("pageerror", (e) => console.error(e));
  await page.addInitScript("window.__name = fn => fn;");
  for (const [title, file, id] of [
    ["Crop", "dist/Print/Estate.html", "Portal/Services/GatewayClient.cs"],
    ["Root", "dist/Print/Estate.html", undefined],
    ["Phone", "dist/Print/Estate.html", "Portal/Services/GatewayClient.cs"],
    ["Context", "dist/Print/Estate.html", "Gateway/Controllers/PaymentsController.cs"],
    ["New", "dist/Print/Estate.html", "Portal/Services/GatewayClient.cs"],
    ["Repo", "dist/Print/Boards/Repo.html", "packages/engine/src/live-docs/history/queries.ts"],
    ["Narrow", "dist/Print/Estate.html", "Portal/Services/GatewayClient.cs"],
    ["Whole", "dist/Print/Estate.html", "Gateway/Controllers/PaymentsController.cs"],
  ]) {
    await page.setViewportSize({
      width: title === "Crop" || title === "Phone" ? 390 : title === "Narrow" ? 710 : 1366,
      height: 768,
    });
    const url = pathToFileURL(resolve(file));
    url.search =
      "?s=" +
      compressSnapshot({
        ...DEFAULT_SNAPSHOT,
        selectedNodeId: id,
        ...(title === "Root" ? { view: "map", localLayout: "flow", openDirectories: new Set([""]) } : {}),
        descriptions: !["Phone", "New", "Crop"].includes(title),
        ...(["Crop", "Phone"].includes(title) ? { pinSet: { entries: [{ nodeId: id, symbol: "*" }] } } : {}),
      });
    await page.goto(url.href, { waitUntil: "commit" });
    await page.waitForSelector(title === "Root" ? ".local-directory-closed" : ".node-card", { timeout: 14000 });
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await localMapStill(page);
    if (title === "Whole") await button("Structure").click();
    await localMapStill(page);
    if (title === "Narrow") await button("Zoom In").click();
    else await button("Fit current scope").click();
    await localMapStill(page);
    if (title === "Phone") {
      await button("Zoom In").click();
      await localMapStill(page);
    }
    if (title === "Crop") {
      for (let i = 0; i < 4; i++) {
        await button("Zoom In").click();
        await localMapStill(page);
      }
    }
    await page.mouse.move(3, 3);
    await page.waitForTimeout(450);
    await page.screenshot({ path: out + title + "-source.jpg" });
    const sample = await page.evaluate(() => {
      const drawn = Array.from(
        document.querySelectorAll(
          "#map-connections path:is(.connection-path:not(.bundle-run), .directory-conduit)",
        ),
      ).filter(
        (p) =>
          p.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
          Number(getComputedStyle(p).strokeOpacity) > 0,
      );

      window.dispatchEvent(new Event("beforeprint"));
      const host = document.getElementById("map-print")!;
      const pages = host.querySelectorAll(":scope>div>svg");
      const lineSet = new Set(Array.from(host.querySelectorAll("path")).map((p) => p.getAttribute("d")));
      const result = {
        count: pages.length,
        drawn: drawn.length,
        missing: drawn.filter((p) => !lineSet.has(p.getAttribute("d"))).length,
        coordinates: Array.from(pages).map((s) => s.querySelectorAll("path[stroke-width]").length),
        first: host.textContent?.slice(0, 220),
        last: host.textContent?.slice(-65),
      };
      window.dispatchEvent(new Event("afterprint"));
      return result;
    });
    console.log(title, JSON.stringify(sample));
    records.push({ title, ...sample });
    if (sample.count)
      await page.pdf({ path: out + title + ".pdf", format: "Letter", landscape: true, printBackground: false });
  }
  writeFileSync(out + "study.json", JSON.stringify(records, null, 2));
} finally {
  await browser.close();
}
