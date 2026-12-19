/** Check lossless rendering across the checkout and sample scans, including malformed and absent inputs. */
import * as fs from "node:fs";
import * as os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { readScan } from "@live-documentation/stored-form";

import {
  DEFAULT_LIVE_DOCUMENTATION_CONFIG,
  normalizeLiveDocumentationConfig,
  storedFormPath
} from "../../../packages/engine/src/config/liveDocumentationConfig";
import { parseBoard } from "../../../packages/engine/src/live-docs/board";
import { LiveDocSyntaxError, parseLiveDoc, renderLiveDoc } from "../../../packages/engine/src/live-docs/document";
import { readLiveDocGraph } from "../../../packages/engine/src/live-docs/graphFiles";
import { generateLiveDocs } from "../../../packages/generator/src/generator";
import { renderStoredFileMarkdown } from "../../../packages/generator/src/storedFormExport";

const REPO_ROOT = path.resolve(__dirname, "..", "..", "..");
const PROGRAMS = path.join(REPO_ROOT, "tests", "integration", "programs");

/** Every doc the grammar must describe: parsing and re-rendering it changes nothing. */
function expectRoundTripText(text: string, label: string): void {
  let rendered: string;
  try {
    rendered = renderLiveDoc(parseLiveDoc(text));
  } catch (error) {
    throw new Error(`${label}: ${(error as Error).message}`, { cause: error });
  }
  expect(rendered, label).toBe(text);
}

describe("the Live Doc grammar over real docs", () => {
  it("describes every exported Live Doc of this repository's stored-form scan", async () => {
    const config = normalizeLiveDocumentationConfig(
      JSON.parse(fs.readFileSync(path.join(REPO_ROOT, ".live-documentation.config.json"), "utf8"))
    );
    const bytes = new Uint8Array(fs.readFileSync(storedFormPath(REPO_ROOT, config)));
    const decoded = await readScan(bytes);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.value.files.length).toBeGreaterThan(100);
    const exportLocation = { root: "", extension: ".md" };
    for (const file of decoded.value.files) {
      const rendered = renderStoredFileMarkdown(file, exportLocation);
      expectRoundTripText(rendered, file.codePath);
    }
  });

  it("reads every exported Live Doc with CRLF line endings identically through parseLiveDoc", async () => {
    const config = normalizeLiveDocumentationConfig(
      JSON.parse(fs.readFileSync(path.join(REPO_ROOT, ".live-documentation.config.json"), "utf8"))
    );
    const bytes = new Uint8Array(fs.readFileSync(storedFormPath(REPO_ROOT, config)));
    const decoded = await readScan(bytes);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.value.files.length).toBeGreaterThan(100);
    const exportLocation = { root: "", extension: ".md" };
    for (const file of decoded.value.files) {
      const lf = renderStoredFileMarkdown(file, exportLocation);
      const crlf = lf.split("\n").join("\r\n");
      expect(parseLiveDoc(crlf), file.codePath).toEqual(parseLiveDoc(lf));
    }
  });

  it("reads a doc and the board of this repository with a byte-order mark and CRLF line endings, as Windows PowerShell writes a file, as without", async () => {
    const rawConfig = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, ".live-documentation.config.json"), "utf8")) as { board: string };
    const config = normalizeLiveDocumentationConfig(rawConfig);
    const asWindowsWrites = (text: string): string => `\ufeff${text.split("\n").join("\r\n")}`;
    const bytes = new Uint8Array(fs.readFileSync(storedFormPath(REPO_ROOT, config)));
    const decoded = await readScan(bytes);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    const documentFile = decoded.value.files.find((file) => file.codePath === "packages/engine/src/live-docs/document.ts");
    expect(documentFile).toBeDefined();
    const doc = renderStoredFileMarkdown(documentFile!, { root: "", extension: ".md" });
    expect(parseLiveDoc(asWindowsWrites(doc))).toEqual(parseLiveDoc(doc));
    const board = fs.readFileSync(path.join(REPO_ROOT, rawConfig.board), "utf8");
    expect(parseBoard(asWindowsWrites(board))).toEqual(parseBoard(board));
  });

  it("describes what the generator emits for every sample program and reproduces byte-identical scans", async () => {
    const workspaceRoot = fs.mkdtempSync(path.join(os.tmpdir(), "live-docs-round-trip-"));
    try {
      fs.cpSync(PROGRAMS, path.join(workspaceRoot, "programs"), {
        recursive: true,
        filter: (source) => !/(^|\/)(bin|obj|target|node_modules|__pycache__|expected)(\/|$)/u.test(source) && !source.endsWith("index.scip")
      });
      const config = normalizeLiveDocumentationConfig({
        ...DEFAULT_LIVE_DOCUMENTATION_CONFIG,
        glob: DEFAULT_LIVE_DOCUMENTATION_CONFIG.glob.map((pattern) => pattern.replace(/^tests\//u, "programs/"))
      });
      const logger = { info: () => undefined, warn: () => undefined, error: (message: string) => { throw new Error(message); } };
      const result = await generateLiveDocs({ workspaceRoot, config, logger });
      expect(result.written).toBeGreaterThan(100);
      const decoded = await readScan(result.storedFormBytes);
      expect(decoded.ok).toBe(true);
      if (!decoded.ok) return;
      const exportLocation = { root: "", extension: ".md" };
      for (const file of decoded.value.files) {
        const rendered = renderStoredFileMarkdown(file, exportLocation);
        expectRoundTripText(rendered, file.codePath);
      }

      const rerun = await generateLiveDocs({ workspaceRoot, config, logger });
      expect(Buffer.from(rerun.storedFormBytes).equals(Buffer.from(result.storedFormBytes))).toBe(true);
    } finally {
      fs.rmSync(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("reports syntax errors on malformed Live Docs and reports missing or invalid stored-form scans clearly", async () => {
    const doc = renderLiveDoc({
      codePath: "run.js",
      layer: 4,
      entries: [{ reason: "command", command: " start", declarer: { label: "package.json", link: "./package.json.md" } }],
      authored: "### Purpose\nRuns.",
      symbols: [],
      dependencies: []
    });
    expect(() => parseLiveDoc(doc.replace("command `  start ` of", "command ` start` of"))).toThrow(LiveDocSyntaxError);

    const workspaceRoot = fs.mkdtempSync(path.join(os.tmpdir(), "live-docs-missing-scan-"));
    try {
      const config = normalizeLiveDocumentationConfig(DEFAULT_LIVE_DOCUMENTATION_CONFIG);
      await expect(readLiveDocGraph({ workspaceRoot, config })).rejects.toThrow(/No scan found at .* Run `npm run live-documentation:generate` first\./u);

      const scanFile = storedFormPath(workspaceRoot, config);
      fs.mkdirSync(path.dirname(scanFile), { recursive: true });
      fs.writeFileSync(scanFile, "not a valid fpk scan", "utf8");
      await expect(readLiveDocGraph({ workspaceRoot, config })).rejects.toThrow(/Invalid scan at /u);
    } finally {
      fs.rmSync(workspaceRoot, { recursive: true, force: true });
    }
  });
});
