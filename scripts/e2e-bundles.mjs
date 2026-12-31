#!/usr/bin/env node
// Every bundle the browser suite serves, in one list: built by `npm run e2e:bundles` (and so by `npm run test:e2e`
// before its passes), and checked at the suite's start by `node scripts/e2e-bundles.mjs --check`, which refuses a run
// whose bundles were not built together from the client as it stands. Each bundle carries its own copy of the client's script, built from the
// same sources by the same step, so the copies of bundles built together are the same bytes; a sample whose copy
// differs from the Explorer's was built at another time. On 2026-11-19 a check rebuilt the Explorer and the estate
// sample but not the history or Rosetta samples, and the history's cases then failed on a page hours old.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { runNpmScript, runNpmScriptAsync, runParallelSteps, runStepAsync } from "./steps.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Where the suite's site is built, the folder its server serves. */
export const SITE = path.join(repoRoot, "dist", "explorer");

/**
 * The npm scripts that build the suite's bundles, in order, each with the folders it writes under the site; a folder
 * ending in `/*` stands for each bundle one level beneath it. The scripts' own command lines name the same folders, and
 * the unit test of this file holds the two together.
 */
export const SUITE_BUNDLES = [
  { script: "live-documentation:visualize", folders: ["."] },
  { script: "live-documentation:visualize:estate", folders: ["samples/estate"] },
  { script: "live-documentation:visualize:link-targets", folders: ["samples/link-targets"] },
  {
    script: "live-documentation:visualize:history-sample",
    folders: ["samples/history", "samples/history-window", "samples/history-collision", "samples/history-growth", "samples/history-veil", "samples/history-packages"]
  },
  { script: "live-documentation:visualize:rosetta", folders: ["samples/rosetta/*"] },
  { script: "live-documentation:visualize:tidepool", folders: ["samples/tidepool"] },
  { script: "live-documentation:visualize:powershell", folders: ["samples/powershell"] },
  { script: "live-documentation:visualize:shelf", folders: ["samples/shelf"] }
];

/** The sources whose change changes the client's built script: the client's own files, tests aside, and its builder. */
const CLIENT_SOURCES = [
  path.join(repoRoot, "packages", "explorer", "src", "client"),
  path.join(repoRoot, "packages", "explorer", "src", "shared", "buildAssets.ts"),
  path.join(repoRoot, "packages", "explorer", "src", "shared", "template.html"),
  path.join(repoRoot, "scripts", "build-explorer-assets.mjs")
];

const SCRIPT = path.join("static", "index.js");

/** The newest file among the given files and folders, tests left out; undefined when there is none. */
function newestFile(places) {
  let newest;
  const visit = place => {
    let stat;
    try {
      stat = fs.statSync(place);
    } catch {
      return;
    }
    if (stat.isDirectory()) {
      for (const entry of fs.readdirSync(place)) visit(path.join(place, entry));
    } else if (!/\.test\.ts$/.test(place) && (!newest || stat.mtimeMs > newest.mtimeMs)) {
      newest = { file: place, mtimeMs: stat.mtimeMs };
    }
  };
  places.forEach(visit);
  return newest;
}

/** The bundle folders a declared folder stands for, beneath the site: itself, or each folder beneath it for `/*`. */
function expand(site, folder) {
  if (!folder.endsWith("/*")) return [path.join(site, folder)];
  const parent = path.join(site, folder.slice(0, -2));
  try {
    return fs.readdirSync(parent, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => path.join(parent, entry.name));
  } catch {
    return [parent];
  }
}

const when = mtimeMs => new Date(mtimeMs).toISOString().replace("T", " ").slice(0, 19);

/**
 * Why the suite's bundles are not fit to test, one plain sentence each; an empty list when they are. The Explorer's
 * own script must be newer than every source of the client, every sample's copy of it must be the same bytes, and when
 * the repository scan exists, `explorer-data.json` must exist and be at least as new as that scan.
 *
 * @param {string} [site]
 * @param {readonly string[]} [sources]
 * @param {typeof SUITE_BUNDLES} [bundles]
 * @param {string | null} [scanFile]
 */
export function staleBundles(
  site = SITE,
  sources = CLIENT_SOURCES,
  bundles = SUITE_BUNDLES,
  scanFile = path.join(path.dirname(path.dirname(site)), ".live-documentation", "scan.fpk")
) {
  const named = place => path.relative(path.dirname(path.dirname(site)), place).split(path.sep).join("/");
  const reference = path.join(site, SCRIPT);
  let referenceStat;
  try {
    referenceStat = fs.statSync(reference);
  } catch {
    return [`${named(site)} holds no built Explorer (${named(reference)} is missing)`];
  }
  const faults = [];
  const newest = newestFile(sources);
  if (newest && newest.mtimeMs > referenceStat.mtimeMs) {
    faults.push(`${named(reference)} (built ${when(referenceStat.mtimeMs)}) is older than ${named(newest.file)} (changed ${when(newest.mtimeMs)})`);
  }
  if (scanFile) {
    let scanStat;
    try {
      scanStat = fs.statSync(scanFile);
    } catch {
      scanStat = undefined;
    }
    if (scanStat) {
      const dataFile = path.join(site, "explorer-data.json");
      let dataStat;
      try {
        dataStat = fs.statSync(dataFile);
      } catch {
        dataStat = undefined;
      }
      if (!dataStat) {
        faults.push(`${named(dataFile)} is missing (expected data built from ${named(scanFile)}, updated ${when(scanStat.mtimeMs)})`);
      } else if (dataStat.mtimeMs < scanStat.mtimeMs) {
        faults.push(`${named(dataFile)} (built ${when(dataStat.mtimeMs)}) is older than ${named(scanFile)} (updated ${when(scanStat.mtimeMs)})`);
      }
    }
  }
  const referenceBytes = fs.readFileSync(reference);
  for (const folder of bundles.flatMap(bundle => bundle.folders).filter(folder => folder !== ".").flatMap(folder => expand(site, folder))) {
    const copy = path.join(folder, SCRIPT);
    let stat;
    try {
      stat = fs.statSync(copy);
    } catch {
      faults.push(`${named(folder)} is missing`);
      continue;
    }
    if (stat.size === referenceBytes.length && fs.readFileSync(copy).equals(referenceBytes)) continue;
    faults.push(stat.mtimeMs < referenceStat.mtimeMs
      ? `${named(folder)} embeds a client script built ${when(stat.mtimeMs)}, older than ${named(reference)} (built ${when(referenceStat.mtimeMs)})`
      : `${named(folder)} embeds a client script built ${when(stat.mtimeMs)} that differs from ${named(reference)}, which is older (built ${when(referenceStat.mtimeMs)})`);
  }
  return faults;
}

/** The refusal for a list of faults, naming each and the command that rebuilds the bundles; undefined for none. */
export function refusal(faults) {
  if (faults.length === 0) return undefined;
  return `The browser suite will not run on bundles that were not built together from the client as it stands:\n${faults.map(fault => `  - ${fault}`).join("\n")}\nRun \`npm run e2e:bundles\`, which builds the Explorer and every sample the suite serves.`;
}

/** With `--check`, says nothing and exits 0 when the bundles are fit to test, else prints the refusal and exits 1. */
function check() {
  const refused = refusal(staleBundles());
  if (refused) {
    console.error(refused);
    process.exit(1);
  }
}

/**
 * The scanning page of the check that the engine runs in a browser page (`tests/e2e/page-scan.spec.ts`), built apart
 * from the Explorer's bundles and outside the site, since it is opened from disk; its spec refuses a page built from
 * other sources.
 */
export const SCANNING_PAGE = path.join(repoRoot, "dist", "page-scan");

/**
 * Builds every bundle of the suite after refreshing `<root>/scan.fpk`: runs the
 * independent sample bundles and the page-scan harness concurrently (longest
 * sample first so shorter builds finish behind it), then copies the identical
 * blank scanner HTML written beside the main Explorer to `dist/scanner/` instead
 * of bundling esbuild and all 9 tree-sitter WASM grammars a second time.
 */
async function buildAll() {
  const started = performance.now();
  try {
    runNpmScript("Build explorer assets (packages/explorer)", ["run", "build", "-w", "packages/explorer"]);
    runNpmScript("Generate repository scan (.live-documentation/scan.fpk)", ["run", "live-documentation:generate"]);

    // Start the slowest bundle (`history-sample`) first so every smaller bundle finishes alongside it.
    const ordered = [
      ...SUITE_BUNDLES.filter(bundle => bundle.script === "live-documentation:visualize:history-sample"),
      ...SUITE_BUNDLES.filter(bundle => bundle.script !== "live-documentation:visualize:history-sample")
    ];
    const concurrency = Math.max(2, Math.min(6, Math.floor(os.cpus().length / 2)));
    await runParallelSteps([
      ...ordered.map(bundle => () => runNpmScriptAsync(`Bundle: ${bundle.script}`, ["run", bundle.script])),
      () => runStepAsync("Bundle: the scanning page", process.execPath, [path.join(repoRoot, "tests", "page-scan", "build-page.mjs"), "--out", SCANNING_PAGE])
    ], concurrency);

    // `live-documentation:visualize` emits `dist/explorer/live-documentation-scanner.html` via the exact same
    // `buildScannerHtml` call as `live-documentation:scanner`, producing bit-for-bit identical bytes.
    const builtScanner = path.join(SITE, "live-documentation-scanner.html");
    const standaloneScanner = path.join(repoRoot, "dist", "scanner", "live-documentation-scanner.html");
    if (fs.existsSync(builtScanner)) {
      fs.mkdirSync(path.dirname(standaloneScanner), { recursive: true });
      fs.copyFileSync(builtScanner, standaloneScanner);
      console.log(`\n=== Bundle: standalone scanner (copied identical blank scanner to ${path.relative(repoRoot, standaloneScanner)}) ===`);
    } else {
      runNpmScript("Bundle: live-documentation:scanner", ["run", "live-documentation:scanner"]);
    }
    console.log(`\nAll E2E bundles built in ${((performance.now() - started) / 1000).toFixed(1)}s.`);
  } catch (error) {
    console.error(`\nThe suite's bundles could not be built: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  if (process.argv[2] === "--check") check();
  else await buildAll();
}
