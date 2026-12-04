import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { copyFixture } from "../../scripts/oracle/fixture";

/**
 * The same folder scanned twice in the scanning page gives the same stored form, byte for byte.
 *
 * Written 2026-12-03, before its mend. A scan in the page has no earlier doc to say when a file last changed, and each
 * file was given the clock of its reading, to the millisecond, as its `generatedAt`: a time that says nothing of the
 * file, and that made two scans of one folder two different files (tSQLt, dbatools and DNN Platform differed in every
 * pair compared, and only there:
 * `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/scanning-page-journey/README.md`). The stored
 * form's first value in its own research was the same bytes for the same facts.
 */

const REPO = path.resolve(__dirname, "..", "..");
const SCANNER_HTML = path.join(REPO, "dist", "scanner", "live-documentation-scanner.html");
const ESTATE_FIXTURE = path.join(REPO, "tests", "integration", "programs", "csharp", "estate");

async function scanOnce(page: Page, folder: string): Promise<Buffer> {
  await page.goto(pathToFileURL(SCANNER_HTML).href);
  await expect(page.locator("#scanner-shell")).toBeVisible();
  await page.setInputFiles("#scanner-folder-input", folder);
  await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 30_000 });
  await page.locator("#scanner-start-scan").click();
  await page.waitForFunction(() => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state === "explorer", undefined, { timeout: 60_000 });
  const base64 = await page.evaluate(() => {
    const bytes = (window as unknown as { __liveDocsScanner: { getLastScanBytes(): Uint8Array | null } }).__liveDocsScanner.getLastScanBytes();
    let text = "";
    for (let i = 0; bytes && i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(text);
  });
  return Buffer.from(base64, "base64");
}

test("one folder scanned twice in the page gives the same stored form, byte for byte", async ({ context }) => {
  test.setTimeout(150_000);
  expect(fs.existsSync(SCANNER_HTML), `Missing ${SCANNER_HTML}. Run \`npm run e2e:bundles\`.`).toBe(true);
  const copy = copyFixture(ESTATE_FIXTURE, "scanner-same-bytes-");
  try {
    const first = await scanOnce(await context.newPage(), copy);
    const page = await context.newPage();
    const second = await scanOnce(page, copy);
    expect(first.byteLength).toBeGreaterThan(100);
    expect(Buffer.compare(first, second), `the two scans' stored forms differ (${first.byteLength} and ${second.byteLength} bytes)`).toBe(0);

    // Nobody at the scanning page can run a command, and a scan in a page reads no version history: Knowledge
    // Sources' History row says so and offers no command (2026-12-03; until then it asked for `npm run live-docs:history`).
    await page.locator('.nav-item[data-view="sources"]').click();
    const history = page.locator('#view-sources [data-row="history"]');
    await expect(history).toContainText("a scan made in this page reads the folder's files, not its version history");
    await expect(history.locator(".sources-command, .sources-copy")).toHaveCount(0);
    // No file of a scan made in a page carries a time, so there is no Generated row, as the detail panel shows none
    // (2026-12-03; until then it said "Generated: unknown" on every such scan).
    await expect(page.locator('#view-sources [data-row="generated"]')).toHaveCount(0);
  } finally {
    fs.rmSync(copy, { recursive: true, force: true });
  }
});
