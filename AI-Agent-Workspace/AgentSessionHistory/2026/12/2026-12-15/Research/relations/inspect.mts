/** Open two of the measured rows in an unmodified offline Explorer and follow their actual badges. */
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const url = (path: string) => pathToFileURL(resolve(path)).href;
const { browserLaunchOptions } = await import(url("tests/e2e/browser-launch.ts"));
const { localMapStill } = await import(url("tests/e2e/still-picture.ts"));
const directory = "dist/Relations/";
const views = [
  {
    title: "Extends",
    file: "boardGraph",
    symbol: "ServedDoor",
    kind: "extends",
    to: "board.ts#Door",
    fileName: "board.ts",
  },
  {
    title: "Parameters",
    file: "archetype",
    symbol: "resolveArchetype",
    kind: "param",
    to: "coreTypes.ts#WorkspaceTestIndex",
    fileName: "liveDocumentationConfig.ts",
  },
];
const observations = [];
for (const v of views) {
  const prefix = "packages/engine/src/live-docs/";
  const args = [
    "--from-stored-form",
    process.argv[2] || ".live-documentation/scan.fpk",
    "--pin",
    prefix + v.file + ".ts#" + v.symbol,
  ];
  if (v.to) args.push("--to", prefix + v.to);
  const address = execFileSync(
    process.execPath,
    [
      "node_modules/tsx/dist/cli.mjs",
      "--tsconfig",
      "tsconfig.base.json",
      "scripts/live-documentation/link.ts",
      ...args,
    ],
    { encoding: "utf8" },
  ).trim();
  assert.match(address, /^\/\?s=[A-Za-z0-9+$-]+$/);
  const href = "Explorer.html" + address.slice(1);
  writeFileSync(
    directory + v.title + ".html",
    "<!doctype html><title>" +
      v.title +
      '</title><meta name="color-scheme" content="dark"><meta http-equiv="refresh" content="0;url=' +
      href +
      '"><a href="' +
      href +
      '">Open ' +
      v.symbol +
      "</a>",
  );
}
const browser = await chromium.launch(browserLaunchOptions());
try {
  for (const v of views) {
    const page = await browser.newPage({ viewport: { width: 1420, height: 820 } });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    page.setDefaultTimeout(8000);
    await page.goto(url(directory + v.title + ".html"), { waitUntil: "commit" });
    const badge = page.locator('.symbol-row[data-symbol="' + v.symbol + '"] .type-badge-' + v.kind);
    await badge.waitFor();
    await localMapStill(page);
    const capture = async (name: string) => page.screenshot({ path: directory + v.title + name + ".png" });
    await capture("");
    const details = await badge.evaluate((b) => ({
      name: b.getAttribute("aria-label"),
      target: b.getAttribute("data-target-id"),
      title: b.title,
      mark: b.textContent,
    }));
    assert.ok(details.target?.endsWith("/" + v.fileName));
    await badge.click();
    const reader = page.locator("#detail-panel.visible #detail-title");
    await reader.waitFor();
    await page.waitForTimeout(550);
    const heading = await reader.innerText();
    await capture("-opened");
    console.log(v.title, details, heading, errors);
    assert.ok(heading.includes(v.fileName));
    assert.deepEqual(errors, []);
    observations.push({ symbol: v.symbol, details, heading });
    await page.close();
  }
} finally {
  await browser.close();
}
writeFileSync(directory + "checked.json", JSON.stringify(observations, null, 2) + "\n");
