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
 *
 * Each browser is two projects, because a project searches one folder: one of the browser's own name for this
 * folder's cases, which write their digests under that name, and one for the suite's files. The search is never the
 * repository's root. A folder named as `testDir` is searched whole, whatever `.gitignore` says, so from the root every
 * listing walked `node_modules`, `dist` and each builder's worktree: 58 s to list 64 cases on 2026-12-04, and an
 * editor's Playwright extension, which lists again at every change it sees, held a core for as long as builders wrote.
 */
const REPO = path.resolve(__dirname, "..", "..");
const SUITE = path.join(REPO, "tests", "e2e");
const browsers = (process.env.WINDOWS_PROOF_BROWSERS ?? "chromium").split(",").map((name) => name.trim()).filter(Boolean);
const OWN = "**/scanning-page.spec.ts";
const WALK = "**/scanner-page.spec.ts";
const ENGINE = "**/page-scan.spec.ts";

export default defineConfig({
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  // The log is the record: one line a case, and on GitHub an annotation for each failure.
  reporter: process.env.GITHUB_ACTIONS === "true" ? [["list"], ["github"]] : [["list"]],
  outputDir: path.join(REPO, "dist", "windows-proof", "test-results"),
  use: {
    // Bound every Playwright action so a browser-level stall (such as Windows MAX_PATH on <input webkitdirectory>)
    // fails promptly instead of hanging until a multi-minute test timeout closes the page.
    actionTimeout: 60_000,
    screenshot: "only-on-failure",
    trace: "off",
    video: "off"
  },
  projects: browsers.flatMap((name, index) => {
    const use = name === "chromium" ? { ...devices["Desktop Chrome"] } : { ...devices["Desktop Edge"], channel: name };
    return [
      { name, testDir: __dirname, testMatch: [OWN], use },
      { name: `${name}, the suite's cases`, testDir: SUITE, testMatch: index === 0 ? [WALK, ENGINE] : [WALK], use }
    ];
  })
});
