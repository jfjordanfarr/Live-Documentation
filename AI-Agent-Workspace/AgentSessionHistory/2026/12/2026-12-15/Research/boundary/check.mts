/** Check what a recipient can recover after scanning a made-up folder and pinning one file. */
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium, type Page } from "playwright";
import { textOf } from "@live-documentation/stored-form";
import LZString from "lz-string";

const local = (path: string) => pathToFileURL(resolve(path)).href;
const { browserLaunchOptions } = await import(local("tests/e2e/browser-launch.ts"));
const { localMapStill } = await import(local("tests/e2e/still-picture.ts"));
const scanner = resolve(process.argv[2] ?? "dist/scanner/live-documentation-scanner.html");
const files = {
  "Relay47.ts": `/** Plans a transfer for Violet63. */
export class Bridge22 {
  public forward() { return this.choose38(); }
  private choose38() { return "Tulip41"; }
}`,
  "Other52.ts": "export function separate73() {}",
  "Notes.md": "# Example\n\nLaunch on Cedar62.",
  "Web.config": `<configuration>
  <appSettings><add key="Mode" value="Mock57"/></appSettings>
  <system.serviceModel><services><service name="Sample.Bridge">
    <endpoint address="https://beam72.invalid/relay" binding="basicHttpBinding" contract="Sample.IBridge"/>
  </service></services></system.serviceModel>
</configuration>`,
  "Skip84.ts": "export function decline83() {}",
};
const marks = [
  "Relay47.ts",
  "Bridge22",
  "Violet63",
  "choose38",
  "Tulip41",
  "Other52.ts",
  "separate73",
  "Cedar62",
  "Mock57",
  "beam72.invalid",
  "Skip84.ts",
  "decline83",
  "Bundle26",
];
function present(s: string) {
  return marks.filter((m) => s.toLowerCase().includes(m.toLowerCase()));
}
const unpack = (code: string) => LZString.decompressFromEncodedURIComponent(code.replace(/^ld:/u, "")) || "";
const explorer = async (page: Page) =>
  page.waitForFunction(() => window.__liveDocsScanner?.state === "explorer");
const browser = await chromium.launch(browserLaunchOptions());
const tmp = mkdtempSync(join(tmpdir(), "share-check-"));
const root = join(tmp, "Bundle26");
const errors: string[] = [];
try {
  mkdirSync(root);
  for (const [name, text] of Object.entries(files)) writeFileSync(join(root, name), text);
  async function pinOnly(page: Page, location: string, leaveOut = "Skip84.ts\n") {
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(location);

    await page.setInputFiles("#scanner-folder-input", root);
    await page.waitForSelector('#scanner-leave-out[data-walk="ended"]');
    await page.fill("#scanner-list", leaveOut);
    await page.waitForFunction(() =>
      document.querySelector("#scanner-left-out")?.textContent?.includes("Skip84.ts"),
    );
    await page.click("#scanner-start-scan");
    await explorer(page);
    const search = page.locator("#search-subject");
    await search.fill("Relay47.ts");
    await page.locator("#search-subject-results .search-row--file").first().click();
    await page.waitForSelector('.node-card[data-id="Relay47.ts"]');
    const pin = page.locator('.node-card[data-id="Relay47.ts"] .local-file-pin');
    if ((await pin.getAttribute("aria-pressed")) !== "true") await pin.click();
    const flow = page.getByRole("button", { name: "Flow", exact: true });
    if ((await flow.getAttribute("aria-pressed")) !== "true") await flow.click();
    await page.waitForFunction(() => {
      const cards = document.querySelectorAll("#map-container .node-card");
      return (
        cards.length === 1 &&
        cards[0].getAttribute("data-id") === "Relay47.ts" &&
        cards[0].querySelector(".local-file-pin")?.getAttribute("aria-pressed") === "true"
      );
    });
  }
  async function read(page: Page) {
    const bytes = Buffer.from(
      await page.evaluate(() => Array.from(window.__liveDocsScanner!.getLastScanBytes()!)),
    );
    const decoded = await textOf(bytes);
    if (!decoded.ok) throw Error("Unreadable scan");
    return { bytes, scan: present(decoded.value) };
  }
  const page = await browser.newPage({ reducedMotion: "reduce" });
  await pinOnly(page, local(scanner));
  await localMapStill(page);
  await page.getByRole("button", { name: "Fit current scope" }).click();
  await localMapStill(page);
  const sheetText = present(
    await page.evaluate(() => {
      window.dispatchEvent(new Event("beforeprint"));
      const text = document.querySelector("#map-print")?.textContent || "";
      window.dispatchEvent(new Event("afterprint"));
      return text;
    }),
  );
  await page.click("#share-view-btn");
  const code = page.locator('.share-popover [data-section="view-code"] input');
  const view = present(unpack(await code.inputValue()));
  await page.getByRole("checkbox", { name: "Include layout settings" }).uncheck();
  const noLayout = present(unpack(await code.inputValue()));
  const ids = await page
    .locator("#map-container .node-card:visible")
    .evaluateAll((cards) => cards.map((c) => c.getAttribute("data-id")));
  const { bytes, scan } = await read(page);
  assert.deepEqual(view, ["Relay47.ts"]);
  assert.deepEqual(noLayout, view);
  assert.ok(sheetText.includes("Relay47.ts"));
  assert.ok(scan.includes("beam72.invalid") && scan.includes("Other52.ts"));
  assert.ok(!scan.includes("Skip84.ts") && !scan.includes("decline83"));
  const copies: Record<string, unknown> = {};
  for (const mode of ["workbench", "readOnly", "blank"] as const) {
    const html = await page.evaluate((mode) => {
      const s = window.__liveDocsScanner!;
      return mode === "workbench"
        ? s.serializeFilledHtml()
        : mode === "readOnly"
          ? s.serializeReadOnlyShareHtml()!
          : s.serializeBlankHtml();
    }, mode);
    const file = join(tmp, mode + ".html");
    writeFileSync(file, html);
    const fresh = await browser.newPage();
    fresh.on("pageerror", (e) => errors.push(e.message));
    await fresh.goto(local(file));
    if (mode === "blank") await fresh.waitForSelector("#scanner-folder-input", { state: "attached" });
    else await explorer(fresh);
    const embedded = Buffer.from(
      (await fresh.locator("#live-docs-stored-scan").textContent()) ?? "",
      "base64",
    );
    const meta = (await fresh.locator("#live-docs-scan-meta").textContent()) ?? "";
    if (mode === "blank") assert.equal(embedded.length, 0);
    else assert.ok(embedded.equals(bytes));
    copies[mode] = { scanBytes: embedded.length, metadata: present(meta), plainHtml: present(html) };
    await fresh.close();
  }
  const narrow = await browser.newPage();
  await pinOnly(narrow, local(scanner), "Skip84.ts\nOther52.ts\nWeb.config\nNotes.md\n");
  const rescanned = (await read(narrow)).scan;
  assert.deepEqual(rescanned, ["Relay47.ts", "Bridge22", "Violet63"]);
  await narrow.close();
  // Replay ordinary navigation on an offline test origin. Playwright answers every request locally.
  const movie = process.env.SHARING_FILM;
  const viewport = { width: 1366, height: 800 };
  const hosted = await browser.newPage({
    serviceWorkers: "block",
    viewport,
    ...(movie ? { recordVideo: { dir: tmp, size: viewport } } : {}),
  });
  const loads: { hasState: boolean; found: string[] }[] = [];
  await hosted.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== "https://example.invalid" || url.pathname !== "/test.html") return route.abort();
    loads.push({
      hasState: url.searchParams.has("s"),
      found: present(url.href + " " + unpack(url.searchParams.get("s") ?? "")),
    });
    await route.fulfill({ contentType: "text/html", body: readFileSync(scanner) });
  });
  await pinOnly(hosted, "https://example.invalid/test.html");
  // The generated film omits browser chrome. Observe the actual request below.
  if (movie) {
    await localMapStill(hosted);
    await hosted.waitForTimeout(800);
    const card = hosted.locator('.node-card[data-id="Relay47.ts"]');
    await card.locator(".local-file-name").first().click();
    await hosted.waitForSelector("#detail-panel.visible");
    await hosted.waitForTimeout(1100);
    await hosted.goBack();
    await hosted.waitForSelector("#detail-panel.visible", { state: "hidden" });
    await hosted.waitForTimeout(850);
    await hosted.click("#history-forward");
    await hosted.waitForSelector("#detail-panel.visible");
    assert.match(await hosted.locator("#detail-panel").innerText(), /Violet63/);
    await hosted.waitForTimeout(900);
    await hosted.goBack();
    await hosted.waitForSelector("#detail-panel.visible", { state: "hidden" });
    await hosted.waitForTimeout(550);
    await hosted.click("#scanner-save-copy-btn");
    await hosted.waitForSelector("#scanner-save-dialog");
    await hosted.waitForTimeout(3200);
    await hosted.click("#scanner-save-close");
    await hosted.waitForTimeout(650);
  }
  const beforeReload = loads.length;
  await hosted.reload();
  if (movie) {
    await hosted.waitForSelector("#scanner-folder-input", { state: "attached" });
    await hosted.waitForTimeout(700);
    const recording = hosted.video()!;
    await hosted.close();
    await recording.saveAs(movie);
  }
  assert.equal(beforeReload, 1);
  assert.equal(loads.length, 2);
  assert.deepEqual(errors, []);
  console.log(
    JSON.stringify(
      { ids, sheetText, view, noLayout, scan, scanBytes: bytes.length, copies, rescanned, loads },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
}
