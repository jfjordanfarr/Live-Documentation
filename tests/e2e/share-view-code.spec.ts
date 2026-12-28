/** Exercise both ways of handing a colleague a view on a hosted map or a local copy. */
import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { buildScannerHtml } from "../../packages/explorer/src/shared/scannerBuilder";
import { writeScan, type Scan } from "../../packages/stored-form/src/storedForm";
import { AA_SMALL_TEXT, backdrop, contrastRatio, parseColour } from "./contrast";
import { describeFaults, overlapsAmong, textBoxes, truncations } from "./design-audit";
import { linkAt, pathLink, readLink } from "./link-state";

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

function makeMiniScan(): Scan {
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
        authored: "### Purpose\nApplication entry coordinating configuration.\n",
        symbols: [
          {
            name: "startApp",
            slug: "symbol-startapp",
            kind: "function",
            flags: [],
            references: [],
            sections: [{ title: "Summary", body: ["Starts the application."] }],
            documentation: []
          }
        ],
        dependencies: [{ label: "./config", to: "src/config.ts", symbols: ["loadConfig"], qualifiers: [] }]
      },
      {
        codePath: "src/config.ts",
        archetype: "implementation",
        entries: [],
        authored: "### Purpose\nLoads runtime configuration.\n",
        symbols: [
          {
            name: "loadConfig",
            slug: "symbol-loadconfig",
            kind: "function",
            flags: [],
            references: [],
            sections: [{ title: "Summary", body: ["Reads configuration settings."] }],
            documentation: []
          }
        ],
        dependencies: []
      }
    ]
  };
}

test.describe("context-aware Share popover, View code, and host-safe URLs", () => {
  test("Include how I arranged it affects both copies and leaves the draft, bookmark and Back alone", async ({ page }) => {
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    const estate = "/samples/estate/";
    await page.goto(estate);
    await started(page);
    const origin = "Gateway/Web.config";
    const destination = "Hub/App.config";
    const path = pathLink(estate, origin, destination, { settings: { localMap: { columnGap: 60 } } });
    await page.goto(`${path}&web=1`);
    await expect(page.locator("#view-map.active.has-path")).toBeVisible();
    const address = page.url();
    const entries = await page.evaluate(() => history.length);
    const button = page.locator("#share-view-btn");
    await button.click();
    const dialog = page.getByRole("dialog", { name: "Share view" });
    const settings = dialog.getByRole("checkbox", { name: "Include how I arranged it" });
    const paste = dialog.getByLabel("Open shared view");
    const values = async () => {
      const link = await dialog.getByLabel("Share link", { exact: true }).inputValue();
      const code = await dialog.getByLabel("View code", { exact: true }).inputValue();
      const url = new URL(link);
      expect(url.searchParams.get("web")).toBe("1");
      expect(url.searchParams.get("s")).toBe(code.slice(3));
      return { link, code, view: readLink(code) };
    };
    await expect(settings).toBeChecked();
    const withSettings = await values();
    expect(withSettings.view.settings?.localMap?.columnGap).toBe(60);
    expect(withSettings.view.pins).toEqual([origin]);
    expect(withSettings.view.to).toEqual(destination);
    await paste.fill(withSettings.code);
    await settings.press("Space");
    await expect(settings).toBeFocused();
    await expect(settings).not.toBeChecked();
    await expect(paste).toHaveValue(withSettings.code);
    const without = await values();
    expect(withSettings.view.connections).toBe(false);
    expect(withSettings.view.board).toEqual({ connections: false, light: "light" });
    expect(without.view).toEqual({ ...withSettings.view, settings: undefined, connections: undefined, board: undefined });
    for (const [name, expected] of [["Copy share link", without.link], ["Copy view code", without.code]]) {
      await dialog.getByRole("button", { name }).click();
      await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(expected);
    }
    await page.keyboard.press("Escape");
    await expect(button).toBeFocused();
    await button.click();
    await expect(settings).toBeChecked();
    expect(await values()).toEqual(withSettings);
    expect(page.url()).toBe(address);
    expect(await page.evaluate(() => history.length)).toBe(entries);
    await page.goBack();
    await expect(page.locator("#view-world")).toHaveClass(/active/u);
  });

  test("hosted Explorer offers Share link + View code, restores World Map and 2D states via popover and search bar, and preserves foreign params with #s= fallback", async ({ page, browser }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/samples/estate/");
    await started(page);
    await expect(page.locator("#view-world")).toHaveClass(/active/u);
    await expect(page.locator('#world-root .w-piece[data-piece="gateway"]')).toBeVisible({ timeout: 15_000 });

    // Pin a piece, turn World Map Show connections ON (non-default), and turn Built on ON.
    await page.locator('#world-root .w-piece[data-piece="gateway"]').click();
    await expect(page.locator("#view-world .world-evidence")).toHaveClass(/pinned/u);
    await expect(page.locator("#view-world .world-evidence")).toContainText("gateway");
    await expect(page.locator('#world-root .world-tools button[data-act="connections"]')).toHaveAttribute("aria-pressed", "false");
    await page.locator('#world-root .world-tools button[data-act="connections"]').click();
    await page.locator('#world-root .world-tools button[data-act="under"]').click();
    await expect(page.locator('#world-root .world-tools button[data-act="connections"]')).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator('#world-root .world-tools button[data-act="under"]')).toHaveAttribute("aria-pressed", "true");

    // Open Share popover on hosted HTTP origin: both Share link and View code must be present.
    const shareBtn = page.locator("#share-view-btn");
    await expect(shareBtn).toBeVisible();
    await shareBtn.click();
    const popover = page.locator(".share-popover");
    await expect(popover).toBeVisible();
    const linkInput = popover.locator('[data-section="share-link"] input');
    const codeInput = popover.locator('[data-section="view-code"] input');
    const openInput = popover.locator('[data-section="open-shared"] input');
    await expect(linkInput).toBeVisible();
    await expect(codeInput).toBeVisible();
    await expect(openInput).toBeVisible();

    const worldLink = await linkInput.inputValue();
    const worldCode = await codeInput.inputValue();
    expect(worldLink).toContain("?s=");
    expect(worldCode).toMatch(/^ld:[A-Za-z0-9+$-]+$/u);

    // Invalid code input surfaces an inline alert without closing the popover.
    await openInput.fill("not-a-valid-code");
    await popover.locator(".share-popover-section--open button[type='submit']").click();
    await expect(popover.locator(".share-popover-error")).toBeVisible();
    await expect(popover).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(popover).toBeHidden();

    // Open a colleague context on 2D Local Map, paste the World Map `ld:` code into the Share popover, and verify exact restoration.
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page2 = await ctx2.newPage();
    await page2.goto("/samples/estate/?view=local&mode=2d&node=Portal/Services/GatewayClient.cs");
    await started(page2);
    await expect(page2.locator("#view-map")).toHaveClass(/active/u);

    await page2.locator("#share-view-btn").click();
    await page2.locator('.share-popover [data-section="open-shared"] input').fill(worldCode);
    await page2.locator(".share-popover .share-popover-section--open button[type='submit']").click();
    await expect(page2.locator(".share-popover")).toBeHidden();
    await expect(page2.locator("#view-world")).toHaveClass(/active/u);
    await expect(page2.locator("#view-world .world-evidence")).toHaveClass(/pinned/u);
    await expect(page2.locator("#view-world .world-evidence")).toContainText("gateway");
    await expect(page2.locator('#world-root .world-tools button[data-act="connections"]')).toHaveAttribute("aria-pressed", "true");
    await expect(page2.locator('#world-root .world-tools button[data-act="under"]')).toHaveAttribute("aria-pressed", "true");

    // Capture a 2D Local Map state with Descriptions OFF, then paste its `ld:` code into the top Search bar (`#search-subject`).
    await page2.goto("/samples/estate/?view=local&mode=2d&node=PaymentService/PaymentService.cs");
    await started(page2);
    await expect(page2.locator(".local-placed")).toBeVisible();
    const descBtn2 = page2.getByRole("button", { name: "Descriptions", exact: true });
    await descBtn2.click();
    await expect(descBtn2).toHaveAttribute("aria-pressed", "false");

    await page2.locator("#share-view-btn").click();
    const localCode = await page2.locator('.share-popover [data-section="view-code"] input').inputValue();
    expect(localCode).toMatch(/^ld:/u);
    const localCompressed = localCode.slice(3);
    await ctx2.close();

    // Paste into `#search-subject` in a fresh recipient context (with default Descriptions ON in recipient storage):
    // must restore 2D state with Descriptions OFF without mutating recipient localStorage.
    const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page3 = await ctx3.newPage();
    await page3.goto("/samples/estate/");
    await started(page3);
    await expect(page3.locator("#view-world")).toHaveClass(/active/u);

    const subjectInput = page3.locator("#search-subject");
    await subjectInput.focus();
    await subjectInput.fill(localCode);
    const sharedRow = page3.locator('#search-subject-results [data-shared-view="true"]');
    await expect(sharedRow).toBeVisible();
    await expect(sharedRow).toContainText("Open shared view");
    await subjectInput.press("Enter");

    await expect(page3.locator("#view-map")).toHaveClass(/active/u);
    await expect(page3.locator('.node-card[data-id="PaymentService/PaymentService.cs"]')).toBeVisible({ timeout: 15_000 });
    await expect(page3.getByRole("button", { name: "Descriptions", exact: true })).toHaveAttribute("aria-pressed", "false");
    const recipientUi = await page3.evaluate((key) => localStorage.getItem(key), PERSISTED_UI_KEY);
    expect(recipientUi ? JSON.parse(recipientUi).showDescriptions : undefined).not.toBe(false);

    // Passive `#s=` read fallback + foreign query-parameter preservation (`?csf=1&web=1&e=abc`).
    await page3.goto(`/samples/estate/?csf=1&web=1&e=abc#s=${localCompressed}`);
    await started(page3);
    await expect(page3.locator("#view-map")).toHaveClass(/active/u);
    await expect(page3.locator('.node-card[data-id="PaymentService/PaymentService.cs"]')).toBeVisible({ timeout: 15_000 });
    await expect(page3.getByRole("button", { name: "Descriptions", exact: true })).toHaveAttribute("aria-pressed", "false");
    const finalUrl = new URL(page3.url());
    expect(finalUrl.searchParams.get("csf")).toBe("1");
    expect(finalUrl.searchParams.get("web")).toBe("1");
    expect(finalUrl.searchParams.get("e")).toBe("abc");
    expect(finalUrl.searchParams.get("s")).toBeTruthy();
    await ctx3.close();
  });

  test("standalone Read-Only Share HTML on file:// omits Share link completely and round-trips ld: view codes cleanly", async ({ browser }) => {
    test.setTimeout(90_000);
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "share-readonly-e2e-"));
    try {
      const written = await writeScan(makeMiniScan());
      if (!written.ok) throw new Error(written.reason);
      const htmlPath = path.join(tmpDir, "mini-share.html");
      await buildScannerHtml({
        outputFile: htmlPath,
        readOnly: true,
        embedScan: {
          bytes: written.value,
          meta: { folderName: "mini-app", scanner: "live-documentation 0.0.0", source: "saved" }
        }
      });

      const ctx1 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await ctx1.newPage();
      const errors: string[] = [];
      page.on("console", (msg) => { if (msg.type() === "error") errors.push(`console:${msg.text()}`); });
      page.on("pageerror", (err) => errors.push(`pageerror:${err.message}`));

      await page.goto(pathToFileURL(htmlPath).href);
      await page.waitForFunction(() => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state === "explorer", undefined, { timeout: 25_000 });
      expect(await page.evaluate(() => document.body.dataset.readOnlyShare)).toBe("true");
      await expect(page.locator("#scanner-save-copy-btn")).toHaveCount(0);

      // Fold Descriptions globally and pin src/config.ts, then open Share popover: Share link MUST be absent.
      await page.locator('.node-card[data-id="src/config.ts"] .local-file-pin').click();
      await page.getByRole("button", { name: "Descriptions", exact: true }).click();
      await expect(page.getByRole("button", { name: "Descriptions", exact: true })).toHaveAttribute("aria-pressed", "false");

      await page.locator("#share-view-btn").click();
      const popover = page.locator(".share-popover");
      await expect(popover).toBeVisible();
      await expect(popover.locator('[data-section="share-link"]')).toHaveCount(0);
      await expect(popover.locator('[data-section="view-code"] input')).toBeVisible();
      await expect(popover.locator(".share-popover-hint")).toBeVisible();
      await expect(popover.locator('[data-section="open-shared"] input')).toBeVisible();
      expect(await textContrast(page, ".share-popover-hint")).toBeGreaterThanOrEqual(AA_SMALL_TEXT);
      const viewCode = await popover.locator('[data-section="view-code"] input').inputValue();
      expect(viewCode).toMatch(/^ld:[A-Za-z0-9+$-]+$/u);
      const included = readLink(viewCode);
      expect(included.settings).toBeDefined();
      await popover.getByRole("checkbox", { name: "Include how I arranged it" }).uncheck();
      const shorter = await popover.locator('[data-section="view-code"] input').inputValue();
      expect(included.connections).toBe(false);
      expect(included.board).toEqual({ connections: false, light: "light" });
      expect(readLink(shorter)).toEqual({ ...included, descriptions: undefined, settings: undefined, connections: undefined, board: undefined });
      await expect(popover.locator('[data-section="share-link"]')).toHaveCount(0);

      // Open a fresh colleague file:// context of the same Read-Only Share HTML and paste the `ld:` code.
      const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page2 = await ctx2.newPage();
      const errors2: string[] = [];
      page2.on("console", (msg) => { if (msg.type() === "error") errors2.push(`console:${msg.text()}`); });
      page2.on("pageerror", (err) => errors2.push(`pageerror:${err.message}`));
      await page2.goto(pathToFileURL(htmlPath).href);
      await page2.waitForFunction(() => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state === "explorer", undefined, { timeout: 25_000 });
      await expect(page2.getByRole("button", { name: "Descriptions", exact: true })).toHaveAttribute("aria-pressed", "true");

      await page2.locator("#share-view-btn").click();
      await expect(page2.locator('.share-popover [data-section="share-link"]')).toHaveCount(0);
      await page2.locator('.share-popover [data-section="open-shared"] input').fill(viewCode);
      await page2.locator(".share-popover .share-popover-section--open button[type='submit']").click();
      await expect(page2.locator(".share-popover")).toBeHidden();
      await expect(page2.getByRole("button", { name: "Descriptions", exact: true })).toHaveAttribute("aria-pressed", "false");
      await expect(page2.locator('.node-card[data-id="src/config.ts"] .local-file-pin')).toHaveAttribute("aria-pressed", "true");
      await page2.locator("#share-view-btn").click();
      await page2.getByRole("button", { name: "Use my settings" }).click();
      await expect(page2.getByRole("button", { name: "Descriptions", exact: true })).toHaveAttribute("aria-pressed", "true");
      await expect(page2.locator('.node-card[data-id="src/config.ts"] .local-file-pin')).toHaveAttribute("aria-pressed", "true");

      expect(errors, "first file:// read-only tab errors").toEqual([]);
      expect(errors2, "second file:// read-only tab errors").toEqual([]);
      await ctx1.close();
      await ctx2.close();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test("Share popover clears design audit and WCAG AA contrast in Graphite Vivid and Paper at desktop and mobile viewports", async ({ browser }) => {
    for (const palette of ["graphiteVivid", "paper"] as const) {
      for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }, { width: 320, height: 568 }]) {
        const context = await browser.newContext({ viewport });
        await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
          key: PERSISTED_UI_KEY,
          value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { appearance: { palette } } })
        });
        const page = await context.newPage();
        await page.goto(linkAt("/samples/estate/", { start: "world", board: { connections: true }, display: { tests: false } }));
        await started(page);

        const shareBtn = page.locator("#share-view-btn");
        const subjectBox = (await page.locator("#search-subject").boundingBox())!;
        const shareBtnBox = (await shareBtn.boundingBox())!;
        expect(Math.abs(shareBtnBox.y - subjectBox.y), `${palette} ${viewport.width}x${viewport.height} share button stays on the same row as search`).toBeLessThan(12);
        await shareBtn.click();
        const popover = page.locator(".share-popover");
        await expect(popover).toBeVisible();
        await expect(popover.getByRole("button", { name: "Use my settings" })).toHaveAccessibleDescription(/file filters.*connections/);

        // Trigger the inline validation error too so we verify its contrast as well.
        await popover.locator('[data-section="open-shared"] input').fill("invalid");
        await popover.locator(".share-popover-section--open button[type='submit']").click();
        await expect(popover.locator(".share-popover-error")).toBeVisible();

        const box = (await popover.boundingBox())!;
        expect(box.x, `${palette} ${viewport.width}x${viewport.height} left inside viewport`).toBeGreaterThanOrEqual(4);
        expect(box.y, `${palette} ${viewport.width}x${viewport.height} top inside viewport`).toBeGreaterThanOrEqual(4);
        expect(box.x + box.width, `${palette} ${viewport.width}x${viewport.height} right inside viewport`).toBeLessThanOrEqual(viewport.width - 4);
        expect(box.y + box.height, `${palette} ${viewport.width}x${viewport.height} bottom inside viewport`).toBeLessThanOrEqual(viewport.height - 4);

        const labels = [".share-popover-title", ".share-popover label", ".share-popover-btn", ".share-popover-error",
          ".share-popover-restore span", ".share-popover-restore-btn"];
        const boxes = await textBoxes(page, labels);
        expect(boxes.length).toBeGreaterThanOrEqual(9);
        const collisions = overlapsAmong(boxes);
        const clipped = await truncations(page, [".share-popover", ...labels]);
        expect(collisions, `${palette} ${viewport.width}x${viewport.height} collisions: ${describeFaults(collisions)}`).toEqual([]);
        expect(clipped, `${palette} ${viewport.width}x${viewport.height} clipped text`).toEqual([]);

        for (const selector of [
          ".share-popover-title",
          ".share-popover-settings",
          ".share-popover-label",
          ".share-popover-btn--primary",
          ".share-popover-btn--open",
          ".share-popover-restore span",
          ".share-popover-restore-btn",
          ".share-popover-error"
        ]) {
          const ratio = await textContrast(page, selector);
          expect(ratio, `${palette} ${selector} contrast (${ratio.toFixed(2)}:1)`).toBeGreaterThanOrEqual(AA_SMALL_TEXT);
        }
        await context.close();
      }
    }
  });
});
