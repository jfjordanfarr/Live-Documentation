import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { textOf } from "@live-documentation/stored-form";

import { copySample, type CopyKind, type SampleCopy } from "./copies";
import { sha256, writeDigests } from "./digests";

/**
 * The scanning page the owner will open, `dist/scanner/live-documentation-scanner.html`, opened from disk in the
 * browser this run names (Chromium as Playwright ships it, or the machine's own Edge), scanning sample folders as a
 * Windows machine would hand them over: chosen through **Choose Folder** and dropped by the browser's own drag (the
 * protocol's `Input.dispatchDragEvent`, which hands the page a real directory handle on the disk, the road Pick Folder
 * also takes), each as checked out, with CRLF line endings, and under a path past 260 characters with spaces in it
 * (`copies.ts`). Every copy by one road must give one stored form, byte for byte, and the two roads the same facts,
 * what each records of what it left out held to a ledger (`ROAD_LEDGER`, below). Each road's digest is written for the
 * comparison with the other browsers and machines (`compare.ts`), and one picture of the first map is kept.
 *
 * Written 2026-12-04 for the Windows job (`.github/workflows/windows.yml`): the page had never been opened on Windows.
 */

const REPO = path.resolve(__dirname, "..", "..");
const SCANNER_HTML = path.join(REPO, "dist", "scanner", "live-documentation-scanner.html");
const OUT = path.join(REPO, "dist", "windows-proof");

/**
 * The folders scanned: the languages of the owner's work (C# with Web Forms and configuration, PowerShell, SQL Server)
 * and one TypeScript program with pictures, sounds and markup beside its code.
 */
const FOLDERS = ["csharp/estate", "csharp/webforms", "powershell/rollout", "fixtures/sql-server", "typescript/tidepool"];

/** Each road a folder is handed to the page by, with the copies it is handed. */
const ROADS: ReadonlyArray<{ road: "chosen" | "dropped"; copies: readonly CopyKind[] }> = [
  { road: "chosen", copies: ["lf", "crlf", "long"] },
  { road: "dropped", copies: ["lf", "long"] }
];

const absoluteOf = (name: string): string =>
  name.startsWith("fixtures/") ? path.join(REPO, "tests", "integration", "fixtures", name.slice("fixtures/".length)) : path.join(REPO, "tests", "integration", "programs", name);

/** Opens the page, hands it the folder by the road, scans it with the list as it opens, and returns its stored form. */
async function scanIn(page: Page, folder: string, road: "chosen" | "dropped"): Promise<Buffer> {
  await page.goto(pathToFileURL(SCANNER_HTML).href);
  await expect(page.locator("#scanner-shell")).toBeVisible();
  if (road === "chosen") {
    await page.setInputFiles("#scanner-folder-input", folder);
  } else {
    const cdp = await page.context().newCDPSession(page);
    const box = (await page.locator("#scanner-drop-zone").boundingBox())!;
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const data = { items: [], files: [folder], dragOperationsMask: 1 };
    for (const type of ["dragEnter", "dragOver", "drop"] as const) await cdp.send("Input.dispatchDragEvent", { type, ...at, data });
    await cdp.detach();
  }
  await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 60_000 });
  await page.locator("#scanner-start-scan").click();
  await page.waitForFunction(() => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state === "explorer", undefined, { timeout: 120_000 });
  await expect(page.locator("#map-container .local-placed").first()).toBeVisible({ timeout: 30_000 });
  const base64 = await page.evaluate(() => {
    const bytes = (window as unknown as { __liveDocsScanner: { getLastScanBytes(): Uint8Array | null } }).__liveDocsScanner.getLastScanBytes();
    let text = "";
    for (let i = 0; bytes && i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(text);
  });
  return Buffer.from(base64, "base64");
}

test.describe("the scanning page, opened from disk, on this machine", () => {
  test.beforeAll(() => {
    if (!fs.existsSync(SCANNER_HTML)) throw new Error(`Missing ${SCANNER_HTML}. Run \`npm run live-docs:scanner\`.`);
  });

  for (const name of FOLDERS) {
    test(`${name}: chosen and dropped, as checked out, with CRLF and under a long path, one stored form`, async ({ page }, testInfo) => {
      test.setTimeout(600_000);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(`page: ${error.message}`));
      page.on("console", (message) => { if (message.type() === "error") errors.push(`console: ${message.text()}`); });
      const browser = testInfo.project.name;
      const where = `${browser} on ${process.platform}`;

      const results: Array<{ road: "chosen" | "dropped"; how: string; bytes: Buffer; seconds: number }> = [];
      const faults: string[] = [];
      for (const { road, copies } of ROADS) {
        for (const kind of copies) {
          const how = kind === "lf" ? "as checked out" : kind === "crlf" ? "with CRLF" : "under a long path";
          let copy: SampleCopy;
          try {
            copy = copySample(absoluteOf(name), kind);
          } catch (error) {
            faults.push(`${road}, ${how}: this proof could not make the copy, which says nothing of the page: ${error instanceof Error ? error.message : String(error)}`);
            continue;
          }
          try {
            const started = performance.now();
            const bytes = await scanIn(page, copy.folder, road);
            const detail = kind === "crlf" ? `with CRLF (${copy.converted} files)` : kind === "long" ? `under a ${copy.folder.length}-character path` : how;
            results.push({ road, how: detail, bytes, seconds: (performance.now() - started) / 1000 });
            if (name === "csharp/estate" && road === "chosen" && kind === "lf") {
              fs.mkdirSync(path.join(OUT, "pictures"), { recursive: true });
              await page.screenshot({ path: path.join(OUT, "pictures", `first-map-${browser}-${process.platform}.jpg`), type: "jpeg", quality: 70 });
            }
          } catch (error) {
            // One copy that will not scan is said, and the others are still scanned and their digests still written.
            faults.push(`${road}, ${how}: the page did not reach its first map: ${(error instanceof Error ? error.message : String(error)).split("\n")[0]}`);
          } finally {
            copy.remove();
          }
        }
      }

      for (const result of results) {
        console.log(`  ${name} in ${where}, ${result.road}, ${result.how}: ${result.bytes.byteLength} bytes, sha256 ${sha256(result.bytes).slice(0, 16)}, ${result.seconds.toFixed(1)} s to the first map`);
      }
      // Each road is held to the first copy it scanned, as checked out unless that one failed.
      const firstOf = (road: string): (typeof results)[number] | undefined => results.find((result) => result.road === road);
      const chosenFirst = firstOf("chosen");
      const droppedFirst = firstOf("dropped");
      writeDigests(path.join(OUT, "digests", `page-${browser}-${process.platform}.digests.json`), { kind: "page", label: `page in ${browser} on ${process.platform}` }, {
        ...(chosenFirst ? { [name]: sha256(chosenFirst.bytes) } : {}),
        ...(droppedFirst ? { [`${name} (dropped)`]: sha256(droppedFirst.bytes) } : {})
      });

      // Within a road, every copy gives the same bytes: a line ending and where a folder lies are no facts of its code.
      for (const result of results) {
        if (Buffer.compare(result.bytes, firstOf(result.road)!.bytes) !== 0) faults.push(`${result.road}, ${result.how}: other bytes than ${firstOf(result.road)!.how} by the same road (${result.bytes.byteLength} against ${firstOf(result.road)!.bytes.byteLength})`);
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
      if (errors.length > 0) faults.push(`errors in the page: ${errors.slice(0, 3).join(" | ")}`);
      // One assertion, so that a failing case is one annotation (GitHub keeps ten from a step) carrying every fault.
      expect(faults, `${name} in ${where}`).toEqual([]);
    });
  }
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
