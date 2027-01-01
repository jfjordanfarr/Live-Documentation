import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { textOf } from "@live-documentation/stored-form";

import { LOST_GRACE_MS } from "../../packages/explorer/src/client/views/webgl-support";
import { copyFixture } from "../../scripts/oracle/fixture";
import { describeFaults, overlapsAmong, textBoxes, truncations } from "./design-audit";
import { dropFolder, SCANNER_HTML } from "./scanner-drop";
import { goToWorldMap, scanAction } from "./shell-nav";

/**
 * End-to-end regressions for the self-contained single-file scanning HTML page
 * (`dist/scanner/live-documentation-scanner.html`, built by `npm run live-documentation:scanner` / `npm run e2e:bundles`).
 *
 * Every test opens the page directly from disk over `file://` with zero web server and proves:
 * - Strict no-network CSP (`connect-src 'none'`, `'wasm-unsafe-eval'`, SHA-256 script hash) with zero console/page errors.
 * - One-list leave-out editing updates kept/left-out counts live and governs what the scan reads.
 * - Scanning runs in-browser with the owner's plain progress wording (`Listing Files...`, `Reading File Text...`,
 *   `Saving...`), emits verified `@live-documentation/stored-form` bytes, and hydrates the full 2D & 3D Explorer.
 * - Self-saved Filled HTML and Blank Scanner HTML preserve the exact same executable script SHA-256 CSP hash and
 *   reopen cleanly on fresh `file://` tabs with honest provenance (`Scanned locally` -> `Saved scan`).
 * - A tampered `.fpk` binary is refused honestly without crashing.
 */

const REPO = path.resolve(__dirname, "..", "..");
const ESTATE_FIXTURE = path.join(REPO, "tests", "integration", "programs", "csharp", "estate");

interface ScannerHandle {
  state: string;
  getLastScanBytes(): Uint8Array | null;
  getLastScanMeta(): Record<string, unknown> | null;
  serializeFilledHtml(): string;
  serializeReadOnlyShareHtml(): string | null;
  serializeBlankHtml(): string;
}

declare global {
  interface Window {
    __liveDocsScanner?: ScannerHandle;
  }
}

test.describe("self-contained scanning page on file://", () => {
  test.beforeAll(() => {
    if (!fs.existsSync(SCANNER_HTML)) {
      throw new Error(`Missing ${SCANNER_HTML}. Run \`npm run live-documentation:scanner\` or \`npm run e2e:bundles\`.`);
    }
  });

  test("scans a folder on file:// with leave-out editing, hydrates 2D and 3D Explorer, and round-trips self-saved Filled and Blank HTML under identical CSP", async ({ context }) => {
    test.setTimeout(90_000);
    const copy = copyFixture(ESTATE_FIXTURE, "scanner-e2e-");
    const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), "scanner-e2e-saved-"));
    try {
      const page = await context.newPage();
      const errors: string[] = [];
      page.on("console", msg => { if (msg.type() === "error") errors.push(`console:${msg.text()}`); });
      page.on("pageerror", err => errors.push(`pageerror:${err.message}`));

      await page.goto(pathToFileURL(SCANNER_HTML).href);
      await expect(page.locator("#scanner-shell")).toBeVisible();
      await expect(page.locator("#scanner-trust-statement")).toContainText("Everything happening now is happening on your machine.");
      await expect(page.locator("#scanner-trust-statement")).toContainText("Your code is read as text, never built or run.");
      await expect(page.locator("#scanner-upload-note")).toContainText("nothing leaves your machine");

      const initialCsp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
      expect(initialCsp).toContain("connect-src 'none'");
      expect(initialCsp).toContain("'wasm-unsafe-eval'");
      expect(initialCsp).toMatch(/script-src 'sha256-[A-Za-z0-9+/=]+'/u);

      // Choose the copied fixture folder and verify the one-list leave-out screen.
      await page.setInputFiles("#scanner-folder-input", copy);
      await expect(page.locator("#scanner-leave-out")).toBeVisible({ timeout: 15_000 });
      await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended");
      const totalsBefore = (await page.locator("#scanner-totals").textContent()) ?? "";

      // Edit the list to exclude `Database/` and confirm counts update live.
      await page.locator("#scanner-list").fill("Database/\n");
      await expect(page.locator("#scanner-left-out")).toContainText("Database/");
      await expect(page.locator("#scanner-totals")).not.toHaveText(totalsBefore);
      await expect(page.locator("#scanner-totals")).toContainText("3 files left out");

      // Observe the owner's plain progress headings as the scan runs.
      await page.evaluate(() => {
        const seen: string[] = [];
        (window as unknown as { __seenProgress: string[] }).__seenProgress = seen;
        const shell = document.querySelector("#scanner-shell");
        if (!shell) return;
        const record = (): void => {
          const text = document.querySelector("#scanner-progress-heading")?.textContent?.trim();
          if (text && seen.at(-1) !== text) seen.push(text);
        };
        new MutationObserver(record).observe(shell, { childList: true, characterData: true, subtree: true });
      });

      await page.locator("#scanner-start-scan").click();
      await page.waitForFunction(() => window.__liveDocsScanner?.state === "explorer", undefined, { timeout: 60_000 });

      const seenProgress = await page.evaluate(() => (window as unknown as { __seenProgress: string[] }).__seenProgress);
      expect(seenProgress.some(text => text.startsWith("Listing Files..."))).toBe(true);
      expect(seenProgress.some(text => text.startsWith("Reading File Text...") || text.startsWith("Saving..."))).toBe(true);

      await expect(page.locator("#scanner-provenance-chip")).toHaveText("Scanned locally");
      const scannedStats = (await page.locator("#stats-line").textContent())?.trim() ?? "";
      expect(scannedStats).toContain("files");
      // The 3 files under `Database/` were excluded by the one-list leave-out screen.
      await expect(page.locator('#map-container [data-directory="Database"]')).toHaveCount(0);

      // Add Folder explains where files are read. Save Copy names what the whole scan can disclose.
      await expect(await scanAction(page, "#scanner-add-folder-btn")).toBeVisible();
      await expect(page.locator("#scanner-add-folder-btn")).toHaveAttribute("title", /nothing leaves your machine/u);
      await (await scanAction(page, "#scanner-save-copy-btn")).click();
      await expect(page.locator("#scanner-save-dialog")).toBeVisible();
      await expect(page.locator("#scanner-save-trust")).toHaveText(
        "Saved scans include paths, symbols, comments, links and service addresses, even outside this view. Source code bodies stay out. HTML copies keep any board and history bundled with this scan."
      );
      await expect(page.locator("#scanner-save-share-html")).toBeVisible();
      await expect(page.locator("#scanner-save-filled-html")).toBeVisible();
      await expect(page.locator("#scanner-save-blank-html")).toBeVisible();
      await expect(page.locator("#scanner-save-fpk")).toBeVisible();
      await expect(page.locator("#scanner-save-gitignore")).toBeVisible();

      // Gate proof for Trust Moment 4: verify implementation source code lines from estate are absent from both .fpk and Filled HTML.
      const scanBytesBase64 = await page.evaluate(() => {
        const bytes = window.__liveDocsScanner!.getLastScanBytes();
        if (!bytes) return "";
        let binary = "";
        for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return btoa(binary);
      });
      const fpkText = await textOf(new Uint8Array(Buffer.from(scanBytesBase64, "base64")));
      expect(fpkText.ok).toBe(true);
      const filledHtml = await page.evaluate(() => window.__liveDocsScanner!.serializeFilledHtml());
      for (const secretBodyLine of ["return Ok(hub.PostPayment(request));", "var query = new PaymentQuery"]) {
        expect(fpkText.ok ? fpkText.value : "", `.fpk omits source body line "${secretBodyLine}"`).not.toContain(secretBodyLine);
        expect(filledHtml, `Filled HTML omits source body line "${secretBodyLine}"`).not.toContain(secretBodyLine);
      }

      // Self-save Filled HTML and reopen it in a fresh file:// tab, checking Trust Moments 1 & 5 data-only copy.
      const filledFile = path.join(tmpOut, "estate-filled.html");
      fs.writeFileSync(filledFile, filledHtml, "utf8");

      const page2 = await context.newPage();
      const errors2: string[] = [];
      page2.on("console", msg => { if (msg.type() === "error") errors2.push(`console:${msg.text()}`); });
      page2.on("pageerror", err => errors2.push(`pageerror:${err.message}`));
      await page2.addInitScript(() => {
        const seenTrust: string[] = [];
        (window as unknown as { __seenOpeningTrust: string[] }).__seenOpeningTrust = seenTrust;
        const obs = new MutationObserver(() => {
          const text = document.querySelector("#scanner-progress-trust")?.textContent?.trim();
          if (text && !seenTrust.includes(text)) seenTrust.push(text);
        });
        obs.observe(document, { childList: true, subtree: true, characterData: true });
      });
      await page2.goto(pathToFileURL(filledFile).href);
      await page2.waitForFunction(() => window.__liveDocsScanner?.state === "explorer", undefined, { timeout: 20_000 });

      const seenOpeningTrust = await page2.evaluate(() => (window as unknown as { __seenOpeningTrust: string[] }).__seenOpeningTrust);
      expect(seenOpeningTrust.some(text => text.includes("no source files are read, and nothing inside the file runs")), `opening saved scan trust text: ${seenOpeningTrust.join(" | ")}`).toBe(true);

      const filledCsp = await page2.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
      expect(filledCsp).toBe(initialCsp);
      await expect(page2.locator("#scanner-provenance-chip")).toHaveText("Saved scan");
      await expect(page2.locator("#scanner-provenance-chip")).toHaveAttribute("title", /nothing inside the file runs/u);
      await expect(page2.locator("#stats-line")).toHaveText(scannedStats);

      // Verify 3D WebGL view also mounts cleanly on file://.
      await page2.getByRole("button", { name: "3D", exact: true }).click();
      await expect(page2.locator("#graph-svg canvas")).toHaveCount(1, { timeout: 15_000 });

      // A single folder has a World Map of its own inside the zero-CLI scanning page: one building, and no command to run.
      await goToWorldMap(page2);
      const world = page2.locator("#view-world");
      await expect(world.locator(".world-empty")).toHaveCount(0);
      await expect(world.locator(".w-label .w-name").first()).toBeVisible();
      await expect(world).not.toContainText("npm run");
      await expect(world).not.toContainText("live-documentation:visualize");

      // Self-save Blank Scanner HTML from the Filled copy and reopen it on a third fresh file:// tab.
      const blankHtml = await page2.evaluate(() => window.__liveDocsScanner!.serializeBlankHtml());
      const blankFile = path.join(tmpOut, "live-documentation-scanner-blank.html");
      fs.writeFileSync(blankFile, blankHtml, "utf8");

      const page3 = await context.newPage();
      const errors3: string[] = [];
      page3.on("console", msg => { if (msg.type() === "error") errors3.push(`console:${msg.text()}`); });
      page3.on("pageerror", err => errors3.push(`pageerror:${err.message}`));
      await page3.goto(pathToFileURL(blankFile).href);
      await expect(page3.locator("#scanner-shell")).toBeVisible({ timeout: 10_000 });
      expect(await page3.evaluate(() => window.__liveDocsScanner?.state)).toBe("welcome");
      const blankCsp = await page3.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
      expect(blankCsp).toBe(initialCsp);

      expect(errors, "blank scanner page errors").toEqual([]);
      expect(errors2, "reopened filled HTML errors").toEqual([]);
      expect(errors3, "reopened blank HTML errors").toEqual([]);
    } finally {
      fs.rmSync(copy, { recursive: true, force: true });
      fs.rmSync(tmpOut, { recursive: true, force: true });
    }
  });

  test("combines multiple folders via + Add Folder onto one interactive World Map and round-trips Lightweight Read-Only Share HTML on file://", async ({ context }) => {
    test.setTimeout(120_000);
    const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), "scanner-multi-e2e-"));
    const portalDir = path.join(tmpBase, "Portal");
    const gatewayDir = path.join(tmpBase, "Gateway");
    fs.cpSync(path.join(ESTATE_FIXTURE, "Portal"), portalDir, { recursive: true });
    fs.cpSync(path.join(ESTATE_FIXTURE, "Gateway"), gatewayDir, { recursive: true });

    try {
      const page = await context.newPage();
      const errors: string[] = [];
      page.on("console", (msg) => { if (msg.type() === "error") errors.push(`console:${msg.text()}`); });
      page.on("pageerror", (err) => errors.push(`pageerror:${err.message}`));

      await page.goto(pathToFileURL(SCANNER_HTML).href);
      const initialCsp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");

      // 1. Scan Portal first.
      await page.setInputFiles("#scanner-folder-input", portalDir);
      await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 20_000 });
      await page.locator("#scanner-start-scan").click();
      await page.waitForFunction(() => window.__liveDocsScanner?.state === "explorer", undefined, { timeout: 60_000 });
      await expect(page.locator("#scanner-explorer-bar .scanner-bar-folder")).toHaveText("Portal");
      await expect(await scanAction(page, "#scanner-add-folder-btn")).toBeVisible();

      // 2. Add Gateway from a live 3D map. The scanner releases the old canvas on success.
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "3D", exact: true }).click();
      await expect(page.locator("#view-graph.active canvas")).toBeVisible();
      await expect(page.getByRole("button", { name: "3D", exact: true })).toBeEnabled();
      const oldContext = await page.locator("#graph-svg canvas").evaluateHandle(canvas =>
        (canvas as HTMLCanvasElement).getContext("webgl2")!);
      expect(await oldContext.evaluate(gl => gl.isContextLost())).toBe(false);
      await expect(await scanAction(page, "#scanner-add-folder-btn")).toBeVisible();
      await page.setInputFiles("#scanner-add-folder-input", gatewayDir);
      await expect(page.locator("#scanner-leave-out")).toBeVisible({ timeout: 20_000 });
      await expect(page.locator("#scanner-folder-name")).toHaveText("Add folder: Gateway");
      await expect(page.locator("#scanner-start-scan")).toContainText("Scan & Add");
      await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 20_000 });
      await page.locator("#scanner-start-scan").click();
      await page.waitForFunction(() => window.__liveDocsScanner?.state === "explorer", undefined, { timeout: 60_000 });

      // 3. Unified multi-folder World Map opens directly with both folders and live cross-folder roads.
      await expect(page.locator("#scanner-explorer-bar .scanner-bar-folder")).toHaveText("Portal + Gateway");
      await expect(page.locator("#view-world")).toHaveClass(/active/u, { timeout: 15_000 });
      await expect(page.locator("#view-world .world-empty")).toHaveCount(0);
      await expect(page.locator('#world-root .w-piece[data-piece="Portal"]')).toBeVisible({ timeout: 15_000 });
      await expect(page.locator('#world-root .w-piece[data-piece="Gateway"]')).toBeVisible({ timeout: 15_000 });
      const roadCount = await page.locator("#world-root .w-road-group[data-road]").count();
      expect(roadCount, "cross-folder World Map roads connecting Portal and Gateway").toBeGreaterThan(0);
      await expect.poll(() => oldContext.evaluate(gl => gl.isContextLost())).toBe(true);
      await oldContext.dispose();
      // Loss of the discarded canvas used to switch the replacement board to blank 2D two seconds later.
      await page.waitForTimeout(LOST_GRACE_MS + 300);
      await expect(page.locator("#view-world")).toHaveClass(/active/u);
      await expect(page.locator('#world-root .w-piece[data-piece="Gateway"]')).toBeVisible();

      // 4. Verify Dual Save Copy popover keyboard menu & sizes (Lightweight Share vs Portable Workbench).
      await (await scanAction(page, "#scanner-save-copy-btn")).click();
      await expect(page.locator("#scanner-save-dialog")).toBeVisible();
      await expect(page.locator("#scanner-save-share-html")).toBeFocused();
      await page.keyboard.press("ArrowDown");
      await expect(page.locator("#scanner-save-filled-html")).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(page.locator("#scanner-save-dialog")).toHaveCount(0);

      const workbenchHtml = await page.evaluate(() => window.__liveDocsScanner!.serializeFilledHtml());
      const shareHtml = await page.evaluate(() => window.__liveDocsScanner!.serializeReadOnlyShareHtml());
      expect(shareHtml).not.toBeNull();
      const workbenchSize = Buffer.byteLength(workbenchHtml, "utf8");
      const shareSize = Buffer.byteLength(shareHtml!, "utf8");
      expect(shareSize, `Read-only share (${shareSize} B) should be >3 MB smaller than Workbench (${workbenchSize} B)`).toBeLessThan(workbenchSize - 3_000_000);
      expect(shareHtml).not.toMatch(/<script\b[^>]*\bid="live-docs-scan-worker"/u);
      expect(shareHtml).not.toMatch(/<script\b[^>]*\bdata-grammar=/u);

      // 5. Reopen Lightweight Read-Only Share HTML on a fresh file:// tab: zero CSP errors, zero scan chrome, interactive World Map.
      const shareFile = path.join(tmpBase, "portal-gateway-share.html");
      fs.writeFileSync(shareFile, shareHtml!, "utf8");

      const sharePage = await context.newPage();
      const shareErrors: string[] = [];
      const shareCspViolations: string[] = [];
      sharePage.on("console", (msg) => { if (msg.type() === "error") shareErrors.push(`console:${msg.text()}`); });
      sharePage.on("pageerror", (err) => shareErrors.push(`pageerror:${err.message}`));
      await sharePage.addInitScript(() => {
        const list: string[] = [];
        (window as unknown as { __cspViolations: string[] }).__cspViolations = list;
        document.addEventListener("securitypolicyviolation", (event) => {
          list.push(`${event.effectiveDirective}:${event.blockedURI}`);
        }, true);
      });

      await sharePage.goto(pathToFileURL(shareFile).href);
      await sharePage.waitForFunction(() => window.__liveDocsScanner?.state === "explorer", undefined, { timeout: 25_000 });

      expect(await sharePage.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content")).toBe(initialCsp);
      expect(await sharePage.evaluate(() => document.body.dataset.readOnlyShare)).toBe("true");
      await expect(sharePage.locator("#scanner-provenance-chip")).toHaveText("Read-only snapshot");
      // Beside it the Knowledge Center's words stay in their button, on a wide page and on a narrow one.
      const size = sharePage.viewportSize()!;
      for (const width of [1000, 1100, 1280, 1400, 1440]) {
        await sharePage.setViewportSize({ width, height: size.height });
        await expect.poll(() => sharePage.evaluate(() => { const button = document.querySelector("#knowledge-center-btn")!, { right } = button.getBoundingClientRect(); return [...button.querySelectorAll("span")].every(part => part.getBoundingClientRect().right <= right); }), `at ${width}`).toBe(true);
      }
      await sharePage.setViewportSize(size);
      await expect(sharePage.locator("#scanner-save-copy-btn")).toHaveCount(0);
      await expect(sharePage.locator("#scanner-add-folder-btn")).toHaveCount(0);
      await expect(sharePage.locator("#scanner-new-scan-btn")).toHaveCount(0);
      await expect(sharePage.locator("#view-world")).toHaveClass(/active/u);
      await expect(sharePage.locator('#world-root .w-piece[data-piece="Portal"]')).toBeVisible({ timeout: 15_000 });
      await expect(sharePage.locator('#world-root .w-piece[data-piece="Gateway"]')).toBeVisible({ timeout: 15_000 });
      expect(await sharePage.locator("#world-root .w-road-group[data-road]").count()).toBe(roadCount);

      shareCspViolations.push(
        ...(await sharePage.evaluate(() => (window as unknown as { __cspViolations: string[] }).__cspViolations))
      );
      expect(errors, "multi-folder scan page errors").toEqual([]);
      expect(shareErrors, "read-only share HTML page errors").toEqual([]);
      expect(shareCspViolations, "read-only share HTML CSP violations").toEqual([]);
    } finally {
      fs.rmSync(tmpBase, { recursive: true, force: true });
    }
  });

  test("reports + Add Folder failure honestly with a Back to map return path without losing the existing scan", async ({ page }) => {
    test.setTimeout(90_000);
    const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), "scanner-add-err-e2e-"));
    const portalDir = path.join(tmpBase, "Portal");
    const gatewayDir = path.join(tmpBase, "Gateway");
    fs.cpSync(path.join(ESTATE_FIXTURE, "Portal"), portalDir, { recursive: true });
    fs.cpSync(path.join(ESTATE_FIXTURE, "Gateway"), gatewayDir, { recursive: true });

    try {
      const pageErrors: string[] = [];
      page.on("pageerror", (err) => pageErrors.push(err.message));

      await page.goto(pathToFileURL(SCANNER_HTML).href);
      await page.setInputFiles("#scanner-folder-input", portalDir);
      await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 20_000 });
      await page.locator("#scanner-start-scan").click();
      await page.waitForFunction(() => window.__liveDocsScanner?.state === "explorer", undefined, { timeout: 60_000 });
      await expect(page.locator("#scanner-explorer-bar .scanner-bar-folder")).toHaveText("Portal");

      // Corrupt the live worker block so the subsequent + Add Folder scan fails deterministically.
      await page.evaluate(() => {
        const workerBlock = document.getElementById("live-docs-scan-worker");
        if (workerBlock) workerBlock.textContent = "corrupted";
      });

      await page.setInputFiles("#scanner-add-folder-input", gatewayDir);
      await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 20_000 });
      await page.locator("#scanner-start-scan").click();

      await expect(page.locator("#scanner-error")).toBeVisible({ timeout: 15_000 });
      await expect(page.locator("#scanner-error")).toContainText("Could not add Gateway:");
      expect(await page.evaluate(() => window.__liveDocsScanner?.state)).toBe("error");

      // Clicking Back returns cleanly to the untouched Portal Explorer map.
      await page.locator("#scanner-error-back-to-map").click();
      await expect(page.locator("#scanner-shell")).toBeHidden();
      expect(await page.evaluate(() => window.__liveDocsScanner?.state)).toBe("explorer");
      await expect(page.locator("#scanner-explorer-bar .scanner-bar-folder")).toHaveText("Portal");
      expect(pageErrors).toEqual([]);
    } finally {
      fs.rmSync(tmpBase, { recursive: true, force: true });
    }
  });

  test("refuses a tampered .fpk binary honestly on file:// without uncaught errors", async ({ page }) => {
    const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), "scanner-e2e-bad-"));
    try {
      const badFpk = path.join(tmpOut, "tampered.fpk");
      fs.writeFileSync(badFpk, Buffer.from("not-a-valid-stored-form-scan", "utf8"));
      const pageErrors: string[] = [];
      page.on("pageerror", err => pageErrors.push(err.message));

      await page.goto(pathToFileURL(SCANNER_HTML).href);
      await expect(page.locator("#scanner-shell")).toBeVisible();
      await page.setInputFiles("#scanner-fpk-input", badFpk);

      await expect(page.locator("#scanner-shell [role=\"alert\"]")).toContainText("could not be opened", { timeout: 10_000 });
      expect(pageErrors).toEqual([]);
    } finally {
      fs.rmSync(tmpOut, { recursive: true, force: true });
    }
  });

  test("preserves neighbor keyboard focus after Enter on Leave-Out row actions and passes design-audit text overlap and truncation checks", async ({ page }) => {
    const copy = copyFixture(ESTATE_FIXTURE, "scanner-leave-kbd-");
    // Include a `.gitignore` so the found-files notice banner also renders cleanly below `.scanner-columns`.
    fs.writeFileSync(path.join(copy, ".gitignore"), "bin/\nobj/\n", "utf8");
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(pathToFileURL(SCANNER_HTML).href);
      await page.setInputFiles("#scanner-folder-input", copy);
      await expect(page.locator("#scanner-leave-out")).toBeVisible({ timeout: 15_000 });
      await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 20_000 });
      await expect(page.locator("#scanner-found")).toBeVisible();

      // Static design-audit check on the Leave-Out screen with `.gitignore` notice banner visible.
      const auditSelectors = [
        "#scanner-leave-out .scanner-leave-folder",
        "#scanner-leave-out .scanner-totals",
        "#scanner-leave-out .scanner-column-title",
        "#scanner-leave-out .scanner-column-subhead",
        "#scanner-leave-out .scanner-btn",
        "#scanner-leave-out .scanner-row-grow",
        "#scanner-leave-out .scanner-counts",
        "#scanner-leave-out .scanner-found-what",
        "#scanner-leave-out .scanner-leave-footer span"
      ];
      const boxes = await textBoxes(page, auditSelectors);
      expect(boxes.length).toBeGreaterThan(10);
      const overlaps = overlapsAmong(boxes);
      const cut = await truncations(page, auditSelectors);
      expect(overlaps, describeFaults(overlaps, cut)).toEqual([]);
      expect(cut, describeFaults(overlaps, cut)).toEqual([]);

      // Verify Enter on a Will Be Read folder row moves focus cleanly to the next sibling's Leave out button (never document.body).
      const folderButtons = page.locator("#scanner-will-read > ul").first().locator(":scope > li button.scanner-row-act");
      const initialLabels = await folderButtons.evaluateAll((btns) => btns.map((b) => b.getAttribute("aria-label") ?? ""));
      expect(initialLabels.length).toBeGreaterThanOrEqual(3);
      await folderButtons.first().focus();
      await page.keyboard.press("Enter");
      await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 15_000 });
      await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? ""))
        .toBe(initialLabels[1]);

      // Press Enter on the second folder too so Left Out holds two removable rules, then test Remove rule focus preservation.
      await page.keyboard.press("Enter");
      await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 15_000 });
      await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? ""))
        .toBe(initialLabels[2]);

      const removeRuleButtons = page.locator('#scanner-left-out button.scanner-row-act[aria-label^="Remove rule"]');
      await expect(removeRuleButtons).toHaveCount(2);
      const secondRuleLabel = (await removeRuleButtons.nth(1).getAttribute("aria-label")) ?? "";
      const secondRuleText = secondRuleLabel.replace(/^Remove rule on line \d+: /u, "");
      await removeRuleButtons.first().focus();
      await page.keyboard.press("Enter");
      await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 15_000 });
      await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? ""))
        .toContain(secondRuleText);

      // Removing the final remaining rule falls back inside Leave-Out (never document.body).
      await page.keyboard.press("Enter");
      await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 15_000 });
      const finalActiveTag = await page.evaluate(() => document.activeElement?.tagName ?? "");
      expect(finalActiveTag).not.toBe("BODY");
      expect(await page.evaluate(() => document.querySelector("#scanner-leave-out")?.contains(document.activeElement) ?? false)).toBe(true);
    } finally {
      fs.rmSync(copy, { recursive: true, force: true });
    }
  });

  test("falls back to webkitGetAsEntry when getAsFileSystemHandle resolves null, rejects, or hangs asynchronously after drop", async ({ context }) => {
    test.setTimeout(120_000);
    const copy = copyFixture(ESTATE_FIXTURE, "scanner-drop-fallback-");
    const htmlBytes = fs.readFileSync(SCANNER_HTML);
    // Serve the exact single-file HTML over loopback HTTP so Blink's legacy File and Directory Entries API
    // (`webkitGetAsEntry().createReader().readEntries()`) has a non-opaque origin and can complete the full scan
    // end-to-end when `getAsFileSystemHandle()` resolves null, rejects, or hangs without settling (Edge 158).
    const server = http.createServer((_req, res) => {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(htmlBytes);
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Expected TCP server address");
    const httpUrl = `http://127.0.0.1:${address.port}/live-documentation-scanner.html`;

    const patchAsyncHandleFailure = async (page: Page, behavior: "null" | "reject" | "hang"): Promise<void> => {
      // Yields asynchronously across a macrotask (or never settles for `"hang"`, reproducing Edge 158) so `DataTransfer`
      // enters protected mode before `handleDrop`'s `await` resumes, proving `webkitGetAsEntry()` was captured synchronously.
      await page.addInitScript((mode: "null" | "reject" | "hang") => {
        const proto = window.DataTransferItem?.prototype as (DataTransferItem & { getAsFileSystemHandle?: () => Promise<unknown> }) | undefined;
        if (!proto) return;
        proto.getAsFileSystemHandle = function () {
          if (mode === "hang") return new Promise(() => undefined);
          return new Promise((resolve, reject) => {
            setTimeout(() => {
              if (mode === "reject") reject(new DOMException("Blocked on origin", "SecurityError"));
              else resolve(null);
            }, 10);
          });
        };
      }, behavior);
    };

    try {
      const scanWithHandleMode = async (mode: "normal" | "null" | "reject" | "hang"): Promise<Buffer> => {
        const page = await context.newPage();
        const errors: string[] = [];
        page.on("console", (msg) => { if (msg.type() === "error") errors.push(`console:${msg.text()}`); });
        page.on("pageerror", (err) => errors.push(`pageerror:${err.message}`));
        try {
          if (mode !== "normal") await patchAsyncHandleFailure(page, mode);
          await page.goto(httpUrl);
          await expect(page.locator("#scanner-drop-zone")).toBeVisible();
          await dropFolder(page, copy);

          await expect(page.locator("#scanner-leave-out")).toBeVisible({ timeout: 20_000 });
          await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 30_000 });
          await expect(page.locator("#scanner-error")).toHaveCount(0);
          if (mode === "normal") {
            await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-source-detail", "drop: handle=directory");
          } else if (mode === "hang") {
            await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-source-detail", /drop fallback: handle=timeout\(/u);
          }

          await page.locator("#scanner-start-scan").click();
          await page.waitForFunction(() => window.__liveDocsScanner?.state === "explorer", undefined, { timeout: 60_000 });
          await expect(page.locator("#map-container .local-placed").first()).toBeVisible({ timeout: 20_000 });

          const base64 = await page.evaluate(() => {
            const bytes = window.__liveDocsScanner!.getLastScanBytes();
            let text = "";
            for (let i = 0; bytes && i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
            return btoa(text);
          });
          expect(errors, `drop mode ${mode} page errors`).toEqual([]);
          return Buffer.from(base64, "base64");
        } finally {
          await page.close();
        }
      };

      const baseline = await scanWithHandleMode("normal");
      const onNull = await scanWithHandleMode("null");
      const onReject = await scanWithHandleMode("reject");
      const onHang = await scanWithHandleMode("hang");
      expect(baseline.byteLength).toBeGreaterThan(100);
      expect(Buffer.compare(onNull, baseline), "null handle fallback bytes vs normal drop").toBe(0);
      expect(Buffer.compare(onReject, baseline), "rejected handle fallback bytes vs normal drop").toBe(0);
      expect(Buffer.compare(onHang, baseline), "hung handle fallback bytes vs normal drop").toBe(0);

      // On file://, if getAsFileSystemHandle() fails or hangs and Blink's opaque-origin restriction rejects
      // webkitGetAsEntry().createReader().readEntries() with EncodingError, the page must never hang at
      // welcome or "Listing Files... (0)" or throw an unhandled pageerror: it must either complete the walk or return
      // cleanly to the welcome screen with an honest message pointing to Pick Folder / Choose Folder.
      for (const mode of ["null", "reject", "hang"] as const) {
        const page = await context.newPage();
        const pageErrors: string[] = [];
        page.on("pageerror", (err) => pageErrors.push(err.message));
        try {
          await patchAsyncHandleFailure(page, mode);
          await page.goto(pathToFileURL(SCANNER_HTML).href);
          await expect(page.locator("#scanner-drop-zone")).toBeVisible();
          await dropFolder(page, copy);

          const outcomeHandle = await page.waitForFunction(() => {
            const leaveOut = document.querySelector("#scanner-leave-out");
            if (leaveOut?.getAttribute("data-walk") === "ended") return { kind: "ended" as const };
            const errorEl = document.querySelector("#scanner-error");
            const text = errorEl?.textContent?.trim() ?? "";
            if (text) return { kind: "error" as const, text, detail: errorEl?.getAttribute("data-detail") ?? "" };
            return null;
          }, undefined, { timeout: 20_000 });
          const outcome = await outcomeHandle.jsonValue();
          expect(outcome).not.toBeNull();
          if (outcome && outcome.kind === "error") {
            expect(outcome.text).toContain("Pick Folder or Choose Folder");
            expect(outcome.detail).toContain("drop fallback:");
            if (mode === "hang") expect(outcome.detail).toContain("handle=timeout(");
          }
          expect(pageErrors, `file:// fallback mode ${mode} page errors`).toEqual([]);
        } finally {
          await page.close();
        }
      }
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(copy, { recursive: true, force: true });
    }
  });
});
