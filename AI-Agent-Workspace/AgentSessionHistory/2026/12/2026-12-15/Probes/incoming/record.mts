/** Record matched views in Chromium. Run through scripts/browser-lane.mjs after building both pages. */
import { chromium, type Page } from "@playwright/test";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { pathToFileURL } from "node:url";
import { writeFileSync } from "node:fs";
import { strict as assert } from "node:assert";

const out = "dist/Density/";
const viewport = { width: 1366, height: 814 };
const browser = await chromium.launch(browserLaunchOptions());
const errors: string[] = [];

async function geometry(page: Page) {
  return page.evaluate(() => {
    const t = (window as any).trial,
      g = t.graph;
    const box = document.querySelector("#graph-svg canvas")!.getBoundingClientRect();
    const positions = Object.fromEntries(
      g.data.nodes
        .filter((n) => n.codeRelativePath?.includes("live-docs/history/"))
        .map((n) => {
          const p = g.graph2ScreenCoords(n.x, n.y, n.z);
          return [n.codeRelativePath.split("/").pop(), [box.left + p.x, box.top + p.y]];
        }),
    );
    return { eye: g.eye.matrixWorld.toArray(), positions, stats: t.stats, files: t.files };
  });
}
async function record(name: string) {
  const flow = name === "Flow";
  const page = await browser.newPage({ viewport, recordVideo: { dir: out, size: viewport } });
  const video = page.video()!;
  const start = Date.now();
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text().slice(0, 800));
  });
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 260)));
  page.on("request", (e) => {
    if (/^https?:/.test(e.url())) errors.push("External request");
  });
  const snap = async (label: string) => page.screenshot({ path: out + name + "-" + label + ".png" });
  const click = async (label: string, ms = 1000) => {
    await page.locator("#compare button").getByText(label, { exact: true }).click();
    await page.waitForTimeout(ms);
  };
  await page.goto(pathToFileURL(out + name + ".html").href, { waitUntil: "commit" });
  await page.waitForSelector("#view-graph.active #graph-svg canvas");
  await page.waitForFunction(() => !!(window as any).trial?.graph);
  await page.waitForTimeout(7300);
  console.log(name, "wide after", (Date.now() - start) / 1000);
  await snap("wide");
  const wide = await geometry(page);
  await click("Closer", 1600);
  const still = await geometry(page);
  assert.notDeepEqual(wide.eye, still.eye);
  await snap("Current");
  let drift = 0;
  const states = flow
    ? ["Incoming", "Excess in", "Surface", "Local", "Excess out", "Current"]
    : ["Fine rims", "By size", "Branches", "Current"];
  const run = [...states, "Paper", "Room", "Linen", flow ? "Excess in" : "Branches"];
  for (const [index, mode] of run.entries()) {
    await click(mode, 1200);
    const frame = await geometry(page);
    assert.deepEqual(frame.eye, still.eye);
    for (const [file, p] of Object.entries(still.positions) as [string, number[]][]) {
      const [x, y] = frame.positions[file];
      drift = Math.max(drift, Math.hypot(x - p[0], y - p[1]));
    }
    if (mode !== "Current") await snap((index === run.length - 1 ? "Linen-" : "") + mode.replaceAll(" ", "-"));
  }
  assert.ok(drift < 0.01, `Camera drift ${drift}`);
  const measure = { ...still, drift };
  console.log(name, still.stats, still.files.length, { drift });
  writeFileSync(out + name + ".json", JSON.stringify(measure, null, 2));
  if (flow) {
    writeFileSync(out + "palettes.json", await page.evaluate(() => JSON.stringify((window as any).trial.palettes)));
    await click("Current", 350);
    await page.getByRole("button", { name: "2D", exact: true }).click();
    await page.waitForSelector("#map-container .node-card", { timeout: 13000 });
    await page.waitForTimeout(3000);
    for (const label of ["Paper", "Linen"]) {
      await click(label, 1600);
      await snap("Cards-" + label);
    }
  } else {
    await click("Dark");
    await page.mouse.move(665, 495);
    await page.mouse.down();
    for (let i = 1; i <= 32; i++) {
      await page.mouse.move(665 + i * 3, 495 - i);
      await page.waitForTimeout(27);
    }
    await page.mouse.up();
    await page.mouse.move(62, 72);
    await page.waitForTimeout(1200);
    await click("Current");
    await click("Branches");
  }
  await page.close();
  await video.saveAs(out + name + "-raw.webm");
  await video.delete();
}
try {
  const args = process.argv.slice(2);
  for (const name of args.length ? args : ["Flow", "Folders"]) await record(name);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
