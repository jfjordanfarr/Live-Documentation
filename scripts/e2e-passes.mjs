#!/usr/bin/env node
// Runs the browser suite in three partitioned passes over bundles already built:
//   1. `dom`: pure DOM / 2D / World Map / Scanner specs (excluding `@alone`), at higher adaptive CPU concurrency
//      (up to 6 workers on a 20-thread hardware-WebGL box, 1–4 on smaller or software machines).
//   2. `webgl`: 3D WebGL / History specs (excluding `@alone`), at adaptive GPU-safe concurrency
//      (up to 4 workers on hardware WebGL, 1–2 in software).
//   3. `alone`: the few cases tagged `@alone`, strictly at 1 worker so their own work never contends with a neighbour.
//
// Which cases and how many workers each pass takes is decided in `tests/e2e/playwright.config.ts` from
// `LIVE_DOCUMENTATION_E2E_PASS`, so the pass's filter and any caller `--grep` compose cleanly. Arguments are forwarded
// to every pass (a spec file, `--grep`, `--list`, `--repeat-each`); a pass that selects no case passes, while a
// narrowing that selects nothing across the whole suite fails before any pass starts. Every pass runs whatever earlier
// passes returned, the exit code is the worst of the three, and each pass keeps its own report and failure artifacts.
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const cli = createRequire(import.meta.url).resolve("@playwright/test/cli");
const config = fileURLToPath(new URL("../tests/e2e/playwright.config.ts", import.meta.url));
const extra = process.argv.slice(2);

function playwright(args, pass, stdio) {
  const run = spawnSync(process.execPath, [cli, "test", "--config", config, ...args, ...extra], {
    stdio,
    env: { ...process.env, LIVE_DOCUMENTATION_E2E_PASS: pass }
  });
  if (run.error) {
    console.error(`Playwright could not be started: ${run.error.message}`);
  }
  return run.status ?? 1;
}

function pass(name, value) {
  const started = performance.now();
  console.log(`\nBrowser suite, ${name}`);
  const status = playwright(["--pass-with-no-tests"], value, "inherit");
  console.log(`Browser suite, ${value} pass finished in ${((performance.now() - started) / 1000).toFixed(1)}s (exit ${status})`);
  return status;
}

// Any pass may select no case, but not all three: a narrowing that selects none at all, such as a misspelt spec path,
// fails as Playwright alone fails on it. So the whole suite is first listed with the caller's arguments and no pass
// filter, which Playwright refuses with "No tests found" (on stderr, shown here) when nothing is selected.
const listed = playwright(["--list"], "", ["ignore", "ignore", "inherit"]);
if (listed !== 0) {
  process.exit(listed);
}
const started = performance.now();
const dom = pass("first pass: pure DOM / 2D / World / Scanner specs (adaptive workers)", "dom");
const webgl = pass("second pass: 3D WebGL / History specs (adaptive GPU-safe workers)", "webgl");
const alone = pass("third pass: the cases that need the machine to themselves (one worker)", "alone");
const exitCode = Math.max(dom, webgl, alone);
console.log(`\nBrowser suite total: ${((performance.now() - started) / 1000).toFixed(1)}s (exit ${exitCode})`);
process.exit(exitCode);
