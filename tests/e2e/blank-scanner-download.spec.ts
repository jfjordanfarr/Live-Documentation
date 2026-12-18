import { expect, test, type Download, type Page } from "@playwright/test";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { writeScan, type Scan } from "../../packages/stored-form/src/storedForm";
import { AA_SMALL_TEXT, backdrop, contrastRatio, parseColour } from "./contrast";
import { describeFaults, overlapsAmong, textBoxes, truncations } from "./design-audit";
import { openKnowledgeCenter, scanAction, scanActions } from "./shell-nav";

/**
 * End-to-end regressions proving every hosted static Explorer can produce a fresh, blank single-file copy of
 * Live Documentation ready to take its first scan (owner's standing requirement, 2026-11-21 / 2026-11-30 / 2026-12-05).
 */

const REPO = path.resolve(__dirname, "..", "..");
const SCANNER_HTML = path.join(REPO, "dist", "scanner", "live-documentation-scanner.html");

async function readDownloadText(download: Download): Promise<string> {
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString("utf8");
}

function assertValidBlankScannerHtml(html: string): { scriptHash: string; csp: string } {
  const scriptMatches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gu)];
  expect(scriptMatches, "exactly one executable <script> block").toHaveLength(1);
  const scriptBody = scriptMatches[0][1];
  const actualHash = createHash("sha256").update(scriptBody, "utf8").digest("base64");

  const cspMatch = /<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"\s*\/>/u.exec(html);
  expect(cspMatch, "strict CSP meta tag").not.toBeNull();
  const csp = cspMatch![1];
  expect(csp).toContain(`'sha256-${actualHash}'`);
  expect(csp).toContain("connect-src 'none'");
  expect(csp).toContain("'wasm-unsafe-eval'");
  expect(csp).toContain("worker-src blob:");

  const storedData = /<script id="live-docs-stored-scan" type="application\/octet-stream">([\s\S]*?)<\/script>/u.exec(html);
  expect(storedData?.[1], "blank copy embeds no stored scan").toBe("");

  return { scriptHash: actualHash, csp };
}

async function started(page: Page): Promise<void> {
  await expect(page.locator("#stats-line")).not.toHaveText(/^Loading/u, { timeout: 15_000 });
  await expect(page.locator("#stats-line")).not.toHaveText(/^Error/u);
}

async function textContrast(page: Page, selector: string): Promise<number> {
  const reading = await page.evaluate((sel) => {
    const el = document.querySelector<HTMLElement>(sel)!;
    const layers: string[] = [];
    for (let layer: Element | null = el; layer; layer = layer.parentElement) {
      layers.unshift(getComputedStyle(layer).backgroundColor);
    }
    return { colour: getComputedStyle(el).color, layers };
  }, selector);
  return contrastRatio(parseColour(reading.colour), backdrop(reading.layers));
}

function makeTinyScan(): Scan {
  return {
    head: {
      root: ".live-documentation",
      scanner: "live-documentation 0.0.0",
      leftOut: []
    },
    files: [
      {
        codePath: "src/app.ts",
        archetype: "implementation",
        entries: [{ reason: "module" }],
        generatedAt: "2026-12-05T00:00:00.000Z",
        authored: "### Purpose\nTiny synthetic entry file.\n",
        symbols: [],
        dependencies: []
      }
    ]
  };
}

test.describe("hosted Explorer blank copy download and scanner entry points", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("Knowledge Sources downloads a valid blank scanner HTML that opens cleanly from disk over file://", async ({ page, context }) => {
    test.setTimeout(60_000);
    await page.goto("/?view=sources");
    await page.waitForSelector("#sources-container h1", { timeout: 15_000 });

    const card = page.locator('[data-section="blank-copy"]');
    await expect(card).toBeVisible();
    await expect(card.locator("#sources-download-blank-copy")).toHaveText("Download Blank Copy (.html)");
    await expect(card.locator("#sources-open-scanner")).toHaveText("Open Scanner Here");
    await expect(card.locator(".sources-note")).toContainText("Everything runs locally in your browser.");

    // The same two ways stand at the top right of every place, beside Share.
    await expect(scanActions(page).locator("#hosted-blank-copy-bar")).toBeVisible();
    await expect(await scanAction(page, "#sidebar-download-blank-copy")).toBeVisible();
    await expect(await scanAction(page, "#sidebar-open-scanner")).toBeVisible();

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      card.locator("#sources-download-blank-copy").click()
    ]);
    expect(download.suggestedFilename()).toBe("live-documentation-scanner.html");

    const downloadedHtml = await readDownloadText(download);
    const { csp } = assertValidBlankScannerHtml(downloadedHtml);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "blank-copy-e2e-"));
    try {
      const savedPath = path.join(tmpDir, "live-documentation-scanner.html");
      fs.writeFileSync(savedPath, downloadedHtml, "utf8");

      const diskPage = await context.newPage();
      const errors: string[] = [];
      const cspViolations: string[] = [];
      diskPage.on("console", (msg) => { if (msg.type() === "error") errors.push(`console:${msg.text()}`); });
      diskPage.on("pageerror", (err) => errors.push(`pageerror:${err.message}`));
      await diskPage.addInitScript(() => {
        const list: string[] = [];
        (window as unknown as { __cspViolations: string[] }).__cspViolations = list;
        document.addEventListener("securitypolicyviolation", (event) => {
          list.push(`${event.effectiveDirective}:${event.blockedURI}`);
        }, true);
      });

      await diskPage.goto(pathToFileURL(savedPath).href);
      await expect(diskPage.locator("#scanner-shell")).toBeVisible({ timeout: 15_000 });
      await expect(diskPage.locator("#scanner-trust-statement")).toContainText("Everything happening now is happening on your machine.");
      expect(
        await diskPage.evaluate(() => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state)
      ).toBe("welcome");
      expect(await diskPage.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content")).toBe(csp);

      cspViolations.push(
        ...(await diskPage.evaluate(() => (window as unknown as { __cspViolations: string[] }).__cspViolations))
      );
      expect(errors, "console/page errors on file://").toEqual([]);
      expect(cspViolations, "CSP violations on file://").toEqual([]);
      await diskPage.close();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test("the top bar's Blank Copy works from a direct Local Map link and navigates cleanly to the scanner in the same tab", async ({ page }) => {
    await page.goto("/?view=local&mode=2d&node=packages/explorer/src/client/errors.ts");
    await started(page);

    await expect(scanActions(page).locator("#hosted-blank-copy-bar")).toBeVisible();

    const downloadLink = await scanAction(page, "#sidebar-download-blank-copy");
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      downloadLink.click()
    ]);
    expect(download.suggestedFilename()).toBe("live-documentation-scanner.html");
    const html = await readDownloadText(download);
    assertValidBlankScannerHtml(html);

    const navErrors: string[] = [];
    page.on("console", (msg) => { if (msg.type() === "error") navErrors.push(`console:${msg.text()}`); });
    page.on("pageerror", (err) => navErrors.push(`pageerror:${err.message}`));

    await (await scanAction(page, "#sidebar-open-scanner")).click();
    await expect(page.locator("#scanner-trust-statement")).toBeVisible({ timeout: 15_000 });
    expect(
      await page.evaluate(() => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state)
    ).toBe("welcome");
    await expect(page.locator("#scanner-back-to-hosted")).toBeVisible();
    expect(navErrors, "hosted scanner navigation errors").toEqual([]);

    // Stepping back returns cleanly to the hosted Explorer in the same tab.
    await page.locator("#scanner-back-to-hosted").click();
    await started(page);
    await expect(page.locator("#hosted-blank-copy-bar")).toBeVisible();
  });

  test("omits Blank Copy controls on sample bundles without blankScannerHref and rejects hostile URLs", async ({ page }) => {
    await page.goto("/samples/estate/?view=sources");
    await page.waitForSelector("#sources-container h1", { timeout: 15_000 });
    await expect(page.locator('[data-section="blank-copy"]')).toHaveCount(0);
    await expect(page.locator("#hosted-blank-copy-bar")).toHaveCount(0);

    for (const hostile of ["javascript:alert(1)", "https://example.com/evil.html", "//example.com/evil.html"]) {
      await page.unroute("**/samples/estate/explorer-data.json");
      await page.route("**/samples/estate/explorer-data.json", async (route) => {
        const data = (await (await route.fetch()).json()) as Record<string, unknown>;
        data.blankScannerHref = hostile;
        await route.fulfill({ json: data });
      });
      await page.goto("/samples/estate/?view=sources");
      await page.waitForSelector("#sources-container h1", { timeout: 15_000 });
      await expect(page.locator('[data-section="blank-copy"]'), hostile).toHaveCount(0);
      await expect(page.locator("#hosted-blank-copy-bar"), hostile).toHaveCount(0);
    }
  });

  test("does not duplicate #scanner-explorer-bar inside the scanning page itself", async ({ page }) => {
    test.setTimeout(60_000);
    if (!fs.existsSync(SCANNER_HTML)) {
      throw new Error(`Missing ${SCANNER_HTML}. Run \`npm run live-documentation:scanner\` or \`npm run e2e:bundles\`.`);
    }
    const written = await writeScan(makeTinyScan());
    if (!written.ok) throw new Error(`Synthetic writeScan failed: ${written.reason}`);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "blank-copy-fpk-"));
    try {
      const fpkPath = path.join(tmpDir, "tiny.fpk");
      fs.writeFileSync(fpkPath, Buffer.from(written.value));

      await page.goto(pathToFileURL(SCANNER_HTML).href);
      await expect(page.locator("#scanner-shell")).toBeVisible({ timeout: 15_000 });
      await page.setInputFiles("#scanner-fpk-input", fpkPath);
      await page.waitForFunction(
        () => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state === "explorer",
        undefined,
        { timeout: 20_000 }
      );

      await expect(scanActions(page).locator("#scanner-explorer-bar")).toBeVisible();
      await expect(page.locator("#scanner-explorer-bar"), "one bar, in the top bar's slot").toHaveCount(1);
      await expect(page.locator("#hosted-blank-copy-bar")).toHaveCount(0);

      await openKnowledgeCenter(page);
      await expect(page.locator("#sources-container h1")).toBeVisible();
      await expect(page.locator('[data-section="blank-copy"]')).toHaveCount(0);
      await expect(page.locator("#hosted-blank-copy-bar")).toHaveCount(0);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  for (const palette of ["graphiteVivid", "paper"] as const) {
    for (const viewport of [{ width: 1280, height: 800 }, { width: 900, height: 700 }] as const) {
      test(`${palette} at ${viewport.width}x${viewport.height}: zero text collisions, zero clipping, and AA contrast on Blank Copy controls`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
          key: PERSISTED_UI_KEY,
          value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { appearance: { palette }, localMap: { searchStarts: 0 } } })
        });
        await page.goto("/?view=sources");
        await page.waitForSelector("#sources-container h1", { timeout: 15_000 });

        await expect(await scanAction(page, "#sidebar-download-blank-copy")).toBeVisible();
        await page.locator('[data-section="blank-copy"]').scrollIntoViewIfNeeded();
        const selectors = [
          "#sidebar-download-blank-copy",
          "#sidebar-open-scanner",
          '[data-section="blank-copy"] .sources-title',
          "#sources-download-blank-copy",
          "#sources-open-scanner",
          '[data-section="blank-copy"] .sources-note'
        ];
        const boxes = await textBoxes(page, selectors);
        expect(boxes.length).toBeGreaterThanOrEqual(selectors.length);
        const overlaps = overlapsAmong(boxes);
        const cut = await truncations(page, selectors);
        expect(overlaps.length + cut.length, describeFaults(overlaps, cut)).toBe(0);

        for (const sel of [
          "#sidebar-download-blank-copy",
          "#sidebar-open-scanner",
          "#sources-download-blank-copy",
          "#sources-open-scanner",
          '[data-section="blank-copy"] .sources-note'
        ]) {
          expect(await textContrast(page, sel), `${palette} contrast of ${sel}`).toBeGreaterThanOrEqual(AA_SMALL_TEXT);
        }
      });
    }
  }
});
