import { defineConfig, devices } from "@playwright/test";
import os from "node:os";
import path from "node:path";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { asksForCard, browserLaunchOptions } from "./browser-launch";
import { serverPortForThisRun, type ServerPort } from "./served-build";

/**
 * Playwright E2E configuration for Live Documentation.
 *
 * Tests run against a pre-built static explorer bundle served via http-server.
 * The `webServer` block starts the server automatically before the first test
 * and tears it down after the last.
 *
 * Run:   npx playwright test --config tests/e2e/playwright.config.ts   (every case, one worker, bundles as built)
 * Or:    npm run test:e2e   (builds the bundles, then three passes: `dom`, `webgl`, and `alone`)
 *
 * The server is the suite's own, on a port found free unless `LIVE_DOCUMENTATION_E2E_PORT` names one, and a named port that
 * already answers is refused unless `LIVE_DOCUMENTATION_E2E_REUSE=1` asks to use it: several checkouts run the suite on one
 * machine at once, and a run handed another checkout's server would test that checkout's pages without a word
 * (2026-11-19). The first global setup proves that the server serves this checkout's `dist/explorer` and that its
 * bundles were built together (`served-build.ts`).
 */
// http-server's own script, run by this Node: through `npx` a wrapper stood between Playwright and the server, and a
// cleanup that ended the wrapper left the server holding its port (2026-11-19).
const httpServer = require.resolve("http-server/bin/http-server");

/** Set to a positive integer to override the adaptive worker count of the `dom` and `webgl` passes (`alone` stays 1). */
export const WORKERS_VARIABLE = "LIVE_DOCUMENTATION_E2E_WORKERS";

/** Set to `"1"` to record Playwright traces (`retain-on-failure`, no DOM snapshots) when diagnosing a failure. */
export const TRACE_VARIABLE = "LIVE_DOCUMENTATION_E2E_TRACE";

/**
 * Matches spec files that drive WebGL 3D rendering or 3D history playback so the runner can give pure DOM/2D/World/Scanner
 * specs higher CPU concurrency (`dom` pass) without saturating the GPU/Mesa D3D12 driver (or SwiftShader in software mode).
 * Used as `testMatch` in `webgl` and `testIgnore` in `dom`, guaranteeing an exact mathematical partition of every spec file.
 */
export const WEBGL_SPEC_PATTERN =
  /(?:^|[\\/])(?:(?:force-graph-|history-)[^\\/]*|[^\\/]*(?:webgl|3d)[^\\/]*|backward-cue|camera-tracking-and-stepping|card-reading|cited-by|copy|display-filters|explorer-navigation|flow-directory-trial|inspection|inventory-counts|labels-and-controls|link-command|local-map-branches|local-map-hidden|local-map-packing|local-map-path|nested-cell-bags|no-network|others|perspective-zoom|return-cost|returning-connections|scan-growth|scanner-left-out-names|scanner-page|spatial-legend|structure-on-pins|tuning|unsupported-files)\.spec\.ts$/u;

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

/**
 * Adaptive worker count for a pass given the machine's CPU threads and WebGL renderer:
 * - Direct `npx playwright test` (no pass) and `alone` stay at `1`.
 * - With hardware WebGL (`hasCard`): `dom` scales up to 6 (`floor(cpus / 3)`), `webgl` up to 4 (`floor(cpus / 5)`),
 *   measured on the 10-core/20-thread RTX 3090 machine (8 DOM workers nearly doubled `layout-lab` repository latencies).
 * - With software WebGL (SwiftShader): `dom` still scales up to 4 while `webgl` stays capped at 1–2 so software threads
 *   do not starve test timeouts.
 */
export function workersFor(
  pass: string | undefined,
  env: NodeJS.ProcessEnv = process.env,
  machine: { cpus?: number; hasCard?: boolean } = {}
): number {
  if (pass !== "dom" && pass !== "webgl") return 1;
  const override = Number(env[WORKERS_VARIABLE]);
  if (Number.isInteger(override) && override >= 1) return override;
  const cpus = Math.max(1, machine.cpus ?? os.cpus().length);
  const hasCard = machine.hasCard ?? asksForCard(browserLaunchOptions(env));
  if (pass === "dom") {
    return hasCard ? clamp(Math.floor(cpus / 3), 2, 6) : clamp(Math.floor(cpus / 3), 1, 4);
  }
  return hasCard ? clamp(Math.floor(cpus / 5), 2, 4) : cpus >= 8 ? 2 : 1;
}

const reportFolderFor = (pass: string | undefined): string =>
  pass === "dom" ? "../../reports/e2e-dom"
    : pass === "webgl" ? "../../reports/e2e-webgl"
      : pass === "alone" ? "../../reports/e2e-alone"
        : "../../reports/e2e";

const outputDirFor = (pass: string | undefined): string | undefined =>
  pass === "dom" ? "../../test-results-dom"
    : pass === "webgl" ? "../../test-results-webgl"
      : pass === "alone" ? "../../test-results-alone"
        : undefined;

// Set by scripts/e2e-passes.mjs: "dom" for pure DOM/2D/World/Scanner specs (excluding `@alone`), "webgl" for 3D WebGL
// and History specs (excluding `@alone`), and "alone" for `@alone` cases at one worker. Unset, Playwright run directly
// takes every case at one worker. The pass's filter stands here and not on the runner's command line, because Playwright
// applies a configuration's `grep` and a command line's `--grep` together, whereas a second `--grep` on the command line
// replaces the first. The configuration is a function of the pass's name so unit tests read each pass as Playwright does.
export const configFor = (
  pass: string | undefined,
  { port, reuse }: ServerPort = { port: 8766, reuse: false },
  env: NodeJS.ProcessEnv = process.env,
  machine: { cpus?: number; hasCard?: boolean } = {}
) => {
  const outputDir = outputDirFor(pass);
  const traceEnabled = env[TRACE_VARIABLE] === "1";
  return defineConfig({
    testDir: ".",
    testMatch: pass === "webgl" ? WEBGL_SPEC_PATTERN : "**/*.spec.ts",
    ...(pass === "dom" ? { testIgnore: WEBGL_SPEC_PATTERN } : {}),
    fullyParallel: pass === "dom" || pass === "webgl",
    retries: 0,
    workers: workersFor(pass, env, machine),
    ...(pass === "dom" || pass === "webgl" ? { grepInvert: /@alone/ } : pass === "alone" ? { grep: /@alone/ } : {}),
    // Each pass keeps its own report and failure artifacts so later passes never overwrite earlier ones.
    reporter: [["list"], ["html", { open: "never", outputFolder: reportFolderFor(pass) }]],
    ...(outputDir ? { outputDir } : {}),
    timeout: 30_000,
    // First, that the bundles are current and the server serves them; then which renderer draws the run's WebGL.
    globalSetup: ["./served-build", "./renderer-report"],

    use: {
      baseURL: `http://localhost:${port}`,
      // On the host's graphics card where the container was given one, and Playwright's own launch everywhere else.
      launchOptions: browserLaunchOptions(env),
      screenshot: "only-on-failure",
      // Trace recording is off by default: even with `snapshots: false`, CDP screencast readbacks over WSL2 D3D12 added
      // 13.6% overall and 25–41% on 3D WebGL cases (measured 2026-12-11 on a 67-test mixed subset: 200.3 s vs 173.0 s).
      // Failure screenshots and error context remain on; opt into traces with `LIVE_DOCUMENTATION_E2E_TRACE=1`.
      trace: traceEnabled ? { mode: "retain-on-failure", snapshots: false } : "off",
      // The Local Map's continuing search is off for the suite, so that a picture read after it is drawn is the picture
      // it first drew; the search has its own spec, and a spec that seeds the tuning itself chooses (2026-10-07). Nothing
      // else is seeded: the suite runs on the arrival that ships, at reading size and then eased back to the neighbours
      // (2026-11-22), and a case whose subject is the picture at reading size says so in its own seed (AT_READING_SIZE,
      // still-picture.ts). A suite seeded away from the default would test a product nobody has.
      storageState: {
        cookies: [],
        origins: [{ origin: `http://localhost:${port}`, localStorage: [{ name: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { searchStarts: 0 } } }) }] }]
      },
    },

    projects: [
      {
        name: "chromium",
        use: { ...devices["Desktop Chrome"] },
      },
    ],

    webServer: {
      // `dist/explorer` is immutable during a run (`served-build.ts` probes with a unique filename before tests start);
      // caching for 60 s avoids re-serving unchanged bundles across repeated navigations within a single browser context.
      command: `"${process.execPath}" "${httpServer}" "${path.resolve(__dirname, "../../dist/explorer")}" -p ${port} -c60 --silent`,
      port,
      reuseExistingServer: reuse,
      timeout: 15_000,
    },
  });
};

export default configFor(process.env.LIVE_DOCUMENTATION_E2E_PASS, serverPortForThisRun());
