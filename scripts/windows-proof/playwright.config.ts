/**
 * Playwright config for the Windows proof browser leg (`.github/workflows/windows.yml`),
 * opening the scanning page directly from disk without a dev server in each
 * browser listed in `WINDOWS_PROOF_BROWSERS` (`chromium`, `msedge`).
 *
 * Each browser registers two scoped projects (`__dirname` and `tests/e2e`) and
 * never sets `testDir` to the repository root: Playwright scans `testDir`
 * ignoring `.gitignore`, so rooting at the repo walked `node_modules`, `dist`,
 * and worktrees on every test listing. Runs with a single worker because specs
 * write per-browser digests; `page-scan.spec.ts` runs only in the first browser
 * because it compares one engine with itself.
 */

import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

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
