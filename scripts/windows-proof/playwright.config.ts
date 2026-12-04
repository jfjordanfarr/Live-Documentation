import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

/**
 * The browser leg of the proof on Windows (`.github/workflows/windows.yml`): the scanning page opened from disk, with
 * no server, in each browser the run names. Chromium is Playwright's own; `msedge` is the machine's installed Edge,
 * the browser of the showing, and is named only where Edge is installed (`WINDOWS_PROOF_BROWSERS=chromium,msedge`).
 *
 * Three files of cases: this folder's own (`scanning-page.spec.ts`: roads, line endings and a long path, one stored
 * form); the suite's walk of the page (`tests/e2e/scanner-page.spec.ts`: leave-out, scan, 2D and 3D, the saved copies
 * reopened); and, in the first browser named only, the check that the engine in a page writes what Node writes
 * (`tests/e2e/page-scan.spec.ts`, over every sample folder), which compares one engine with itself and gains nothing
 * from a second browser of the same engine.
 *
 *   npx playwright test --config scripts/windows-proof/playwright.config.ts
 *
 * One worker: a runner has few cores, and the cases write their digests into one file per browser.
 */
const REPO = path.resolve(__dirname, "..", "..");
const browsers = (process.env.WINDOWS_PROOF_BROWSERS ?? "chromium").split(",").map((name) => name.trim()).filter(Boolean);
const OWN = "**/scripts/windows-proof/scanning-page.spec.ts";
const WALK = "**/tests/e2e/scanner-page.spec.ts";
const ENGINE = "**/tests/e2e/page-scan.spec.ts";

export default defineConfig({
  testDir: REPO,
  // `.claude` holds builders' worktrees in a working copy: each is a whole copy of these cases with a Playwright of its own, which Playwright refuses to load beside this one.
  testIgnore: ["**/node_modules/**", "**/dist/**", "**/AI-Agent-Workspace/**", "**/.claude/**"],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  // The log is the record: one line a case, and on GitHub an annotation for each failure.
  reporter: process.env.GITHUB_ACTIONS === "true" ? [["list"], ["github"]] : [["list"]],
  outputDir: path.join(REPO, "dist", "windows-proof", "test-results"),
  use: {
    screenshot: "only-on-failure",
    trace: "off",
    video: "off"
  },
  projects: browsers.map((name, index) => ({
    name,
    testMatch: index === 0 ? [OWN, WALK, ENGINE] : [OWN, WALK],
    use: name === "chromium" ? { ...devices["Desktop Chrome"] } : { ...devices["Desktop Edge"], channel: name }
  }))
});
