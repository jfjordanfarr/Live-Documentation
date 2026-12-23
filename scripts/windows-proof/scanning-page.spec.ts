import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { textOf } from "@live-documentation/stored-form";

import { copySample, type CopyKind, type SampleCopy } from "./copies";
import { say, sha256, writeDigests } from "./digests";

/**
 * The scanning page the owner will open, `dist/scanner/live-documentation-scanner.html`, opened from disk in the
 * browser this run names (Chromium as Playwright ships it, or the machine's own Edge), scanning sample folders as a
 * Windows machine would hand them over: chosen through **Choose Folder** (`<input webkitdirectory>`) and dropped by
 * the browser's own drag (the protocol's `Input.dispatchDragEvent`, which hands the page a real directory handle on
 * the disk, the road Pick Folder also takes).
 *
 * The proof runs in two separated parts, each scan in its own fresh browser context and page with bounded timeouts so
 * that no single failure can poison or starve another road:
 *
 * 1. **Core proof** (one test per sample folder): `chosen` as checked out (LF) and with CRLF line endings, plus
 *    `dropped` as checked out (LF). Every copy by one road must give one stored form byte for byte, the two roads must
 *    give the same facts (with left-out differences held to `ROAD_LEDGER`), and both roads' digests are written for
 *    cross-machine comparison (`compare.ts`).
 * 2. **Long-path probe** (one dedicated, bounded test per browser): both `chosen` and `dropped` under a path past
 *    Windows' 260-character limit with spaces (`copies.ts`, >= 300 characters). Whenever a scan succeeds, its stored
 *    form MUST match the LF copy by the same road byte for byte on every platform. On Linux, both roads must succeed
 *    strictly. On Windows, if Chromium or Edge refuses a >260-character path before the walk ends (for example Win32
 *    `MAX_PATH` dropping `<input webkitdirectory>` events or rejecting a drop handle), the exact refusal stage and
 *    path lengths are reported honestly as a workflow `::warning` annotation and saved to
 *    `dist/windows-proof/long-paths-<browser>-<platform>.json` instead of hanging until the job timeout.
 *
 * Written 2026-12-04 for the Windows job (`.github/workflows/windows.yml`); separated and bounded 2026-12-05 after the
 * first Windows run (`47468348490`) hit the 90-minute timeout when unbounded `setInputFiles` hung 10 minutes per folder
 * on >260-character paths and closed the shared page before `dropped` could run.
 */

const REPO = path.resolve(__dirname, "..", "..");
const SCANNER_HTML = path.join(REPO, "dist", "scanner", "live-documentation-scanner.html");
const OUT = path.join(REPO, "dist", "windows-proof");

/**
 * The folders scanned: the languages of the owner's work (C# with Web Forms and configuration, PowerShell, SQL Server)
 * and one TypeScript program with pictures, sounds and markup beside its code.
 */
const FOLDERS = ["csharp/estate", "csharp/webforms", "powershell/rollout", "fixtures/sql-server", "typescript/tidepool"] as const;

type Road = "chosen" | "dropped";

/** Roads and copies held strictly in the core proof (line endings and both input roads). */
const CORE_ROADS: ReadonlyArray<{ road: Road; copies: readonly CopyKind[] }> = [
  { road: "chosen", copies: ["lf", "crlf"] },
  { road: "dropped", copies: ["lf"] }
];

const LONG_PATH_ROADS: readonly Road[] = ["chosen", "dropped"];

interface ScanTimeouts {
  gotoMs: number;
  shellMs: number;
  inputMs: number;
  walkMs: number;
  scanMs: number;
  firstMapMs: number;
}

const CORE_TIMEOUTS: ScanTimeouts = {
  gotoMs: 30_000,
  shellMs: 15_000,
  inputMs: 30_000,
  walkMs: 60_000,
  scanMs: 120_000,
  firstMapMs: 30_000
};

const LONG_PATH_TIMEOUTS: ScanTimeouts = {
  gotoMs: 30_000,
  shellMs: 15_000,
  inputMs: 15_000,
  walkMs: 20_000,
  scanMs: 120_000,
  firstMapMs: 30_000
};

type RefusalStage = "setInputFiles" | "empty-file-list" | "drop-rejected" | "walk-timeout";

type ScanOutcome =
  | { status: "scanned"; bytes: Buffer; seconds: number; pageErrors: string[] }
  | { status: "refused"; stage: RefusalStage; detail: string; seconds: number; pageErrors: string[] }
  | { status: "scan-failed"; detail: string; seconds: number; pageErrors: string[] };

interface InputDiagnostic {
  events: string[];
  fileCount: number;
}

interface DropDiagnostic {
  fired: boolean;
  itemCount: number;
  fileCount: number;
  items: string[];
}

interface LongPathRecord {
  folder: string;
  road: Road;
  pathLength: number;
  status: "matched" | "mismatched" | "refused" | "scan-failed" | "copy-failed";
  stage?: RefusalStage;
  detail: string;
  seconds: number;
  pageErrors: string[];
}

const absoluteOf = (name: string): string =>
  name.startsWith("fixtures/") ? path.join(REPO, "tests", "integration", "fixtures", name.slice("fixtures/".length)) : path.join(REPO, "tests", "integration", "programs", name);

/** LF baseline bytes populated by the core proof (`workers: 1`), reused by the long-path probe so LF is not scanned twice. */
const lfBaselines = new Map<string, Buffer>();
const baselineKey = (browserName: string, road: Road, name: string): string => `${browserName}\u0000${road}\u0000${name}`;

const firstLine = (error: unknown): string => (error instanceof Error ? error.message : String(error)).split("\n")[0] ?? String(error);

function formatInputDiagnostic(diag: InputDiagnostic | null): string {
  if (!diag) return "input events unavailable";
  const events = diag.events.length > 0 ? diag.events.join(",") : "none";
  return diag.fileCount >= 0 ? `events: ${events}; files: ${diag.fileCount}` : `events: ${events}`;
}

function formatDropDiagnostic(diag: DropDiagnostic | null): string {
  if (!diag) return "drop diagnostic unavailable";
  if (!diag.fired) return "drop event did not fire";
  const items = diag.items.length > 0 ? diag.items.join(",") : "none";
  return `drop fired: items=${diag.itemCount} [${items}], files=${diag.fileCount}`;
}

async function readPageStateSummary(page: Page): Promise<string> {
  try {
    return await page.evaluate(() => {
      const state = (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state ?? "unknown";
      const leaveOut = document.querySelector("#scanner-leave-out");
      const walk = leaveOut?.getAttribute("data-walk") ?? "absent";
      const sourceDetail = leaveOut?.getAttribute("data-source-detail")?.trim();
      const sourcePart = sourceDetail ? `, source="${sourceDetail}"` : "";
      const errorEl = document.querySelector("#scanner-error");
      const errorText = errorEl?.textContent?.trim();
      const errorDetail = errorEl?.getAttribute("data-detail")?.trim();
      const extra = errorDetail ? ` [${errorDetail}]` : "";
      return errorText ? `state=${state}, data-walk=${walk}${sourcePart}, error="${errorText}"${extra}` : `state=${state}, data-walk=${walk}${sourcePart}`;
    });
  } catch {
    return "page state unavailable";
  }
}

/**
 * Opens the scanning page in a fresh browser context and page, hands it `folder` by `road`, scans it with the default
 * leave-out list, and returns a structured outcome. Every step has an explicit bounded timeout, and the context is
 * always closed before returning so a refusal or timeout cannot affect any other scan.
 */
async function runIsolatedScan(
  browser: Browser,
  testInfo: TestInfo,
  folder: string,
  road: Road,
  timeouts: ScanTimeouts,
  options?: { screenshotPath?: string; captureFailureScreenshotLabel?: string }
): Promise<ScanOutcome> {
  const started = performance.now();
  const elapsed = (): number => (performance.now() - started) / 1000;
  const pageErrors: string[] = [];

  const context = await browser.newContext({
    viewport: testInfo.project.use.viewport,
    deviceScaleFactor: testInfo.project.use.deviceScaleFactor,
    userAgent: testInfo.project.use.userAgent
  });
  let page: Page | undefined;

  const captureFailure = async (): Promise<void> => {
    if (!options?.captureFailureScreenshotLabel || !page || page.isClosed()) return;
    try {
      const shot = await page.screenshot({ timeout: 5_000 });
      await testInfo.attach(options.captureFailureScreenshotLabel, { body: shot, contentType: "image/png" });
    } catch {
      // Best-effort diagnostic attachment only.
    }
  };

  try {
    page = await context.newPage();
    page.on("pageerror", (error) => pageErrors.push(`page: ${error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error") pageErrors.push(`console: ${message.text()}`);
    });

    await page.goto(pathToFileURL(SCANNER_HTML).href, { timeout: timeouts.gotoMs });
    await expect(page.locator("#scanner-shell")).toBeVisible({ timeout: timeouts.shellMs });

    if (road === "chosen") {
      await page.evaluate(() => {
        const input = document.querySelector("#scanner-folder-input") as HTMLInputElement | null;
        const diag: InputDiagnostic = { events: [], fileCount: -1 };
        (window as unknown as { __proofInputDiag?: InputDiagnostic }).__proofInputDiag = diag;
        if (!input) return;
        for (const eventName of ["input", "change", "cancel"]) {
          input.addEventListener(eventName, () => {
            diag.events.push(eventName);
            if (input.files) diag.fileCount = Math.max(diag.fileCount, input.files.length);
          }, { capture: true });
        }
      });

      try {
        await page.setInputFiles("#scanner-folder-input", folder, { timeout: timeouts.inputMs });
      } catch (error) {
        const diag = await page.evaluate(() => (window as unknown as { __proofInputDiag?: InputDiagnostic }).__proofInputDiag ?? null).catch(() => null);
        await captureFailure();
        return {
          status: "refused",
          stage: "setInputFiles",
          detail: `${firstLine(error)} (${formatInputDiagnostic(diag)})`,
          seconds: elapsed(),
          pageErrors
        };
      }

      const diag = await page.evaluate(() => (window as unknown as { __proofInputDiag?: InputDiagnostic }).__proofInputDiag ?? null).catch(() => null);
      if (diag && diag.fileCount === 0) {
        await captureFailure();
        return {
          status: "refused",
          stage: "empty-file-list",
          detail: `browser handed 0 files to <input webkitdirectory> (${formatInputDiagnostic(diag)})`,
          seconds: elapsed(),
          pageErrors
        };
      }
    } else {
      await page.evaluate(() => {
        const diag: DropDiagnostic = { fired: false, itemCount: 0, fileCount: 0, items: [] };
        (window as unknown as { __proofDropDiag?: DropDiagnostic }).__proofDropDiag = diag;
        document.addEventListener("drop", (event) => {
          diag.fired = true;
          const dt = event.dataTransfer;
          if (!dt) return;
          diag.itemCount = dt.items?.length ?? 0;
          diag.fileCount = dt.files?.length ?? 0;
          const list = dt.items ? Array.from(dt.items) : [];
          diag.items = list.map((raw) => {
            const item = raw as DataTransferItem & { getAsFileSystemHandle?: unknown };
            const hasHandle = typeof item.getAsFileSystemHandle === "function";
            const hasWebkit = typeof item.webkitGetAsEntry === "function";
            return `${item.kind}(handle=${hasHandle ? "y" : "n"},webkit=${hasWebkit ? "y" : "n"})`;
          });
        }, { capture: true, once: true });
      });

      const cdp = await context.newCDPSession(page);
      try {
        const box = await page.locator("#scanner-drop-zone").boundingBox({ timeout: timeouts.shellMs });
        if (!box) {
          return { status: "refused", stage: "drop-rejected", detail: "drop zone had no bounding box", seconds: elapsed(), pageErrors };
        }
        const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        const data = { items: [], files: [folder], dragOperationsMask: 1 };
        try {
          for (const type of ["dragEnter", "dragOver", "drop"] as const) {
            await cdp.send("Input.dispatchDragEvent", { type, ...at, data });
          }
        } catch (error) {
          await captureFailure();
          return {
            status: "refused",
            stage: "drop-rejected",
            detail: `Input.dispatchDragEvent failed: ${firstLine(error)}`,
            seconds: elapsed(),
            pageErrors
          };
        }
      } finally {
        await cdp.detach().catch(() => undefined);
      }
    }

    let walkOutcome: { kind: "ended" } | { kind: "error"; text: string; detail: string };
    try {
      const handle = await page.waitForFunction(() => {
        const leaveOut = document.querySelector("#scanner-leave-out");
        if (leaveOut?.getAttribute("data-walk") === "ended") return { kind: "ended" as const };
        const errorEl = document.querySelector("#scanner-error");
        const errorText = errorEl?.textContent?.trim() ?? "";
        if (errorText) return { kind: "error" as const, text: errorText, detail: errorEl?.getAttribute("data-detail")?.trim() ?? "" };
        return null;
      }, undefined, { timeout: timeouts.walkMs });
      walkOutcome = (await handle.jsonValue())!;
    } catch (error) {
      const summary = await readPageStateSummary(page);
      const dropDiag = road === "dropped"
        ? await page.evaluate(() => (window as unknown as { __proofDropDiag?: DropDiagnostic }).__proofDropDiag ?? null).catch(() => null)
        : null;
      await captureFailure();
      return {
        status: "refused",
        stage: "walk-timeout",
        detail: dropDiag ? `${firstLine(error)} (${summary}; ${formatDropDiagnostic(dropDiag)})` : `${firstLine(error)} (${summary})`,
        seconds: elapsed(),
        pageErrors
      };
    }

    if (walkOutcome.kind === "error") {
      const dropDiag = road === "dropped"
        ? await page.evaluate(() => (window as unknown as { __proofDropDiag?: DropDiagnostic }).__proofDropDiag ?? null).catch(() => null)
        : null;
      const parts = [walkOutcome.detail, dropDiag ? formatDropDiagnostic(dropDiag) : ""].filter(Boolean);
      await captureFailure();
      return {
        status: "refused",
        stage: "drop-rejected",
        detail: parts.length > 0 ? `${walkOutcome.text} (${parts.join("; ")})` : walkOutcome.text,
        seconds: elapsed(),
        pageErrors
      };
    }

    await page.locator("#scanner-start-scan").click({ timeout: timeouts.shellMs });

    const scanHandle = await page.waitForFunction(() => {
      const scanner = (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner;
      if (scanner?.state === "explorer") return { kind: "explorer" as const };
      const errorText = document.querySelector("#scanner-error")?.textContent?.trim() ?? "";
      if (errorText) return { kind: "error" as const, text: errorText };
      return null;
    }, undefined, { timeout: timeouts.scanMs });
    const scanState = (await scanHandle.jsonValue())!;
    if (scanState.kind === "error") {
      await captureFailure();
      return { status: "scan-failed", detail: scanState.text, seconds: elapsed(), pageErrors };
    }

    await expect(page.locator("#map-container .local-placed").first()).toBeVisible({ timeout: timeouts.firstMapMs });

    if (options?.screenshotPath) {
      fs.mkdirSync(path.dirname(options.screenshotPath), { recursive: true });
      await page.screenshot({ path: options.screenshotPath, type: "jpeg", quality: 70 });
    }

    const base64 = await page.evaluate(() => {
      const bytes = (window as unknown as { __liveDocsScanner: { getLastScanBytes(): Uint8Array | null } }).__liveDocsScanner.getLastScanBytes();
      let text = "";
      for (let i = 0; bytes && i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return btoa(text);
    });
    return { status: "scanned", bytes: Buffer.from(base64, "base64"), seconds: elapsed(), pageErrors };
  } catch (error) {
    await captureFailure();
    return { status: "scan-failed", detail: firstLine(error), seconds: elapsed(), pageErrors };
  } finally {
    await context.close().catch(() => undefined);
  }
}

test.describe("the scanning page, opened from disk, on this machine", () => {
  test.beforeAll(() => {
    if (!fs.existsSync(SCANNER_HTML)) throw new Error(`Missing ${SCANNER_HTML}. Run \`npm run live-documentation:scanner\`.`);
  });

  for (const name of FOLDERS) {
    test(`${name}: chosen and dropped, as checked out and with CRLF, one stored form`, async ({ browser }, testInfo) => {
      test.setTimeout(360_000);
      const browserName = testInfo.project.name;
      const where = `${browserName} on ${process.platform}`;

      const results: Array<{ road: Road; kind: CopyKind; how: string; bytes: Buffer; seconds: number }> = [];
      const faults: string[] = [];
      const pageErrors: string[] = [];

      for (const { road, copies } of CORE_ROADS) {
        for (const kind of copies) {
          const how = kind === "lf" ? "as checked out" : "with CRLF";
          let copy: SampleCopy;
          try {
            copy = copySample(absoluteOf(name), kind);
          } catch (error) {
            faults.push(`${road}, ${how}: this proof could not make the copy, which says nothing of the page: ${firstLine(error)}`);
            continue;
          }
          try {
            const screenshotPath = name === "csharp/estate" && road === "chosen" && kind === "lf"
              ? path.join(OUT, "pictures", `first-map-${browserName}-${process.platform}.jpg`)
              : undefined;
            const outcome = await runIsolatedScan(browser, testInfo, copy.folder, road, CORE_TIMEOUTS, {
              screenshotPath,
              captureFailureScreenshotLabel: `${road}-${kind}-failure`
            });
            for (const err of outcome.pageErrors) pageErrors.push(`${road}, ${how}: ${err}`);
            if (outcome.status === "scanned") {
              const detail = kind === "crlf" ? `with CRLF (${copy.converted} files)` : how;
              results.push({ road, kind, how: detail, bytes: outcome.bytes, seconds: outcome.seconds });
              if (kind === "lf") lfBaselines.set(baselineKey(browserName, road, name), outcome.bytes);
            } else {
              const stage = outcome.status === "refused" ? outcome.stage : "scan-failed";
              const fault = `${road}, ${how}: the page did not reach its first map (${stage}): ${outcome.detail}`;
              console.error(`  FAIL ${name} in ${where}, ${fault}`);
              faults.push(fault);
            }
          } finally {
            copy.remove();
          }
        }
      }

      for (const result of results) {
        console.log(`  ${name} in ${where}, ${result.road}, ${result.how}: ${result.bytes.byteLength} bytes, sha256 ${sha256(result.bytes).slice(0, 16)}, ${result.seconds.toFixed(1)} s to the first map`);
      }

      // Each road is held to the first copy it scanned, as checked out unless that one failed.
      const firstOf = (road: Road): (typeof results)[number] | undefined => results.find((result) => result.road === road);
      const chosenFirst = firstOf("chosen");
      const droppedFirst = firstOf("dropped");
      writeDigests(path.join(OUT, "digests", `page-${browserName}-${process.platform}.digests.json`), { kind: "page", label: `page in ${browserName} on ${process.platform}` }, {
        ...(chosenFirst ? { [name]: sha256(chosenFirst.bytes) } : {}),
        ...(droppedFirst ? { [`${name} (dropped)`]: sha256(droppedFirst.bytes) } : {})
      });

      // Within a road, every copy gives the same bytes: line endings are no fact of the code.
      for (const result of results) {
        const baseline = firstOf(result.road)!;
        if (Buffer.compare(result.bytes, baseline.bytes) !== 0) {
          faults.push(`${result.road}, ${result.how}: other bytes than ${baseline.how} by the same road (${result.bytes.byteLength} against ${baseline.bytes.byteLength})`);
        }
      }

      // Across the roads, the facts of the files are the same; what the scan records of what it left out may differ
      // only as the ledger says, and a listed difference that no longer occurs fails too, so that its mend is seen.
      if (chosenFirst && droppedFirst) {
        const chosen = await linesOf(chosenFirst.bytes);
        const dropped = await linesOf(droppedFirst.bytes);
        const factsApart = setApart(chosen.filter((line) => !isLeftOutLine(line)), dropped.filter((line) => !isLeftOutLine(line)));
        const leftOutApart = setApart(chosen.filter(isLeftOutLine), dropped.filter(isLeftOutLine));
        const listed = ROAD_LEDGER[name];
        if (factsApart.length > 0) faults.push(`chosen and dropped give other facts: ${factsApart.slice(0, 4).join(" / ")}`);
        if (leftOutApart.length > 0 && !listed) faults.push(`the roads record what was left out differently: ${leftOutApart.join(" / ")}`);
        if (leftOutApart.length === 0 && listed) faults.push(`the ledger lists a difference in what is left out that no longer occurs (${listed}); remove it from ROAD_LEDGER`);
      }

      if (pageErrors.length > 0) faults.push(`errors in the page: ${pageErrors.slice(0, 3).join(" | ")}`);
      if (faults.length > 0) {
        say("notice", `Core proof fault: ${name} in ${where}`, faults.join(" | "));
      }
      // One assertion, so that a failing case is one annotation (GitHub keeps ten from a step) carrying every fault.
      expect(faults, `${name} in ${where}: ${faults.join(" | ")}`).toEqual([]);
    });
  }

  test("under a long path (>260 characters, with spaces): chosen and dropped", async ({ browser }, testInfo) => {
    test.setTimeout(360_000);
    const browserName = testInfo.project.name;
    const where = `${browserName} on ${process.platform}`;
    const isWindows = process.platform === "win32";

    const records: LongPathRecord[] = [];
    const hardFaults: string[] = [];

    const baselineFor = async (name: string, road: Road): Promise<Buffer | undefined> => {
      const cached = lfBaselines.get(baselineKey(browserName, road, name));
      if (cached) return cached;
      // Standalone invocation (`-g "long path"`): scan a fresh LF copy on demand so the probe never relies on test order.
      const lfCopy = copySample(absoluteOf(name), "lf");
      try {
        const outcome = await runIsolatedScan(browser, testInfo, lfCopy.folder, road, CORE_TIMEOUTS);
        if (outcome.status !== "scanned") {
          hardFaults.push(`${name}, ${road}: could not establish LF baseline for long-path comparison (${outcome.detail})`);
          return undefined;
        }
        lfBaselines.set(baselineKey(browserName, road, name), outcome.bytes);
        return outcome.bytes;
      } finally {
        lfCopy.remove();
      }
    };

    for (const name of FOLDERS) {
      for (const road of LONG_PATH_ROADS) {
        let copy: SampleCopy;
        try {
          copy = copySample(absoluteOf(name), "long");
        } catch (error) {
          const detail = firstLine(error);
          records.push({ folder: name, road, pathLength: 0, status: "copy-failed", detail, seconds: 0, pageErrors: [] });
          hardFaults.push(`${name}, ${road}: this proof could not make the long-path copy: ${detail}`);
          continue;
        }

        const pathLength = copy.folder.length;
        try {
          const outcome = await runIsolatedScan(browser, testInfo, copy.folder, road, LONG_PATH_TIMEOUTS, {
            captureFailureScreenshotLabel: isWindows ? undefined : `long-${name.replaceAll("/", "-")}-${road}-failure`
          });

          if (outcome.status === "scanned") {
            const baseline = await baselineFor(name, road);
            const matched = baseline !== undefined && Buffer.compare(outcome.bytes, baseline) === 0;
            const digest = sha256(outcome.bytes).slice(0, 16);
            console.log(`  ${name} in ${where}, ${road}, under a ${pathLength}-character path: ${outcome.bytes.byteLength} bytes, sha256 ${digest}, ${outcome.seconds.toFixed(1)} s (${matched ? "matches LF" : "DIFFERS from LF"})`);
            if (baseline !== undefined && !matched) {
              const detail = `other bytes than LF by the same road (${outcome.bytes.byteLength} against ${baseline.byteLength}, sha256 ${digest})`;
              records.push({ folder: name, road, pathLength, status: "mismatched", detail, seconds: outcome.seconds, pageErrors: outcome.pageErrors });
              hardFaults.push(`${name}, ${road} (${pathLength} chars): ${detail}`);
            } else {
              records.push({ folder: name, road, pathLength, status: "matched", detail: `${outcome.bytes.byteLength} bytes, sha256 ${digest}`, seconds: outcome.seconds, pageErrors: outcome.pageErrors });
            }
            if (outcome.pageErrors.length > 0) {
              hardFaults.push(`${name}, ${road} (${pathLength} chars): errors in the page: ${outcome.pageErrors.slice(0, 3).join(" | ")}`);
            }
          } else if (outcome.status === "refused") {
            console.log(`  ${name} in ${where}, ${road}, under a ${pathLength}-character path: browser refused at ${outcome.stage} in ${outcome.seconds.toFixed(1)} s (${outcome.detail})`);
            records.push({ folder: name, road, pathLength, status: "refused", stage: outcome.stage, detail: outcome.detail, seconds: outcome.seconds, pageErrors: outcome.pageErrors });
            if (!isWindows) {
              hardFaults.push(`${name}, ${road} (${pathLength} chars): refused at ${outcome.stage}: ${outcome.detail}`);
            }
          } else {
            console.log(`  ${name} in ${where}, ${road}, under a ${pathLength}-character path: scan failed in ${outcome.seconds.toFixed(1)} s (${outcome.detail})`);
            records.push({ folder: name, road, pathLength, status: "scan-failed", detail: outcome.detail, seconds: outcome.seconds, pageErrors: outcome.pageErrors });
            hardFaults.push(`${name}, ${road} (${pathLength} chars): scan failed after walk ended: ${outcome.detail}`);
          }
        } finally {
          copy.remove();
        }
      }
    }

    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(
      path.join(OUT, `long-paths-${browserName}-${process.platform}.json`),
      `${JSON.stringify({ browser: browserName, platform: process.platform, records }, null, 2)}\n`
    );

    const lengths = records.map((record) => record.pathLength).filter((length) => length > 0);
    const minLen = lengths.length > 0 ? Math.min(...lengths) : 0;
    const maxLen = lengths.length > 0 ? Math.max(...lengths) : 0;
    const range = minLen === maxLen ? `${minLen}` : `${minLen}-${maxLen}`;

    const describeRoad = (road: Road): string => {
      const entries = records.filter((record) => record.road === road);
      const matched = entries.filter((record) => record.status === "matched").length;
      const refused = entries.filter((record) => record.status === "refused");
      if (matched === entries.length) return `${road} ${matched}/${entries.length} matched LF`;
      if (refused.length > 0) {
        const stages = [...new Set(refused.map((record) => record.stage ?? "refused"))].join(", ");
        const sample = refused[0]!.detail;
        return `${road} ${matched}/${entries.length} matched LF (${refused.length} refused at ${stages}: ${sample})`;
      }
      return `${road} ${matched}/${entries.length} matched LF`;
    };

    const summary = `${FOLDERS.length} folders under ${range}-character paths with spaces: ${describeRoad("chosen")}; ${describeRoad("dropped")}.`;
    const refusals = records.filter((record) => record.status === "refused");
    if (hardFaults.length === 0) {
      if (refusals.length === 0) {
        say("notice", `Long paths in ${where}`, `${summary} Every long-path scan gave the same stored form as its LF copy.`);
      } else {
        say("warning", `Long paths in ${where}`, `${summary} Browser OS long-path limit on Windows; the Node command line still proves >260-character paths on Windows.`);
      }
    }

    expect(hardFaults, `long paths in ${where}`).toEqual([]);
  });
});

/**
 * Folders whose two roads record what was left out differently, and why; anything else the roads record differently
 * fails. Found 2026-12-04 by this file's first run, on Linux: the sample keeps a `.live-documentation` folder, which
 * the page leaves out by a fixed rule ("own output"). Chosen through the input, the browser has already listed that
 * folder's five files and the record counts them; dropped, the folder is not looked inside and the record says "1
 * folder, not looked inside". The page's own rule (`summarizeLeftOut` in `packages/explorer/src/client/scanner-ui.ts`)
 * is that the same folder and list give the same saved scan "whatever the person did on the way"; the road is such a
 * way, so this was a fault of the page's, listed here so that its mend would be seen. Mended the same day by the
 * page's owner: a scan records a folder left out whole as not looked inside on every road, never the count the browser
 * happened to know (`asWalkedWhole` in `packages/engine/src/tooling/leaveOutModel.ts`), and the entry went with the
 * mend. The ledger is empty: the two roads record what was left out alike.
 */
const ROAD_LEDGER: Readonly<Record<string, string>> = {};

/** A head line of what a scan left out (`[null,"left-out",reason,count,detail]` in the stored form's text). */
const isLeftOutLine = (line: string): boolean => line.startsWith('[null,"left-out",');

async function linesOf(bytes: Buffer): Promise<string[]> {
  const text = await textOf(new Uint8Array(bytes));
  if (!text.ok) throw new Error(`the page's stored form cannot be read as text: ${text.reason}`);
  return text.value.split("\n");
}

/** The lines one list holds and the other does not, each marked by its side. */
function setApart(a: readonly string[], b: readonly string[]): string[] {
  const inA = new Set(a);
  const inB = new Set(b);
  const cut = (line: string): string => (line.length > 160 ? `${line.slice(0, 160)}…` : line);
  return [...a.filter((line) => !inB.has(line)).map((line) => `chosen only: ${cut(line)}`), ...b.filter((line) => !inA.has(line)).map((line) => `dropped only: ${cut(line)}`)];
}
