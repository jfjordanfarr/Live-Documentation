import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { readScan, textOf } from "@live-documentation/stored-form";

import {
  createNodeExtractionCacheStore,
  generateLiveDocs,
  type LiveDocGeneratorLogger,
  type LiveDocGeneratorResult
} from "../../../packages/generator/src/generator";
import { renderStoredFileMarkdown } from "../../../packages/generator/src/storedFormExport";

const REPO_ROOT = path.resolve(__dirname, "../../..");
const GENERATE_SCRIPT = path.join(REPO_ROOT, "scripts/live-documentation/generate.ts");
const TSX_CLI = path.join(REPO_ROOT, "node_modules/tsx/dist/cli.mjs");

const SILENT_LOGGER: LiveDocGeneratorLogger = {
  info: () => {},
  warn: () => {},
  error: () => {}
};

function writeFiles(root: string, files: Record<string, string | Uint8Array>, mtimeMs?: number): void {
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(root, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    if (typeof content === "string") {
      fs.writeFileSync(abs, content, "utf8");
    } else {
      fs.writeFileSync(abs, content);
    }
    if (mtimeMs !== undefined) {
      const date = new Date(mtimeMs);
      fs.utimesSync(abs, date, date);
    }
  }
}

function ageAllFiles(root: string, mtimeMs: number): void {
  const date = new Date(mtimeMs);
  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === ".live-documentation") continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        fs.utimesSync(full, date, date);
      }
    }
  };
  walk(root);
}

async function renderMarkdownSnapshot(bytes: Uint8Array): Promise<Record<string, string>> {
  const decoded = await readScan(bytes);
  if (!decoded.ok) {
    throw new Error(`readScan failed: ${decoded.reason}`);
  }
  const snapshot: Record<string, string> = {};
  const exportLocation = { root: "", extension: ".md" };
  for (const file of decoded.value.files) {
    snapshot[`${file.codePath}${exportLocation.extension}`] = renderStoredFileMarkdown(file, exportLocation);
  }
  return Object.fromEntries(Object.entries(snapshot).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

async function readMarkdownSnapshot(workspaceRoot: string, docsRoot = ".live-documentation"): Promise<Record<string, string>> {
  const fpkPath = path.join(workspaceRoot, docsRoot, "scan.fpk");
  if (!fs.existsSync(fpkPath)) return {};
  return renderMarkdownSnapshot(new Uint8Array(fs.readFileSync(fpkPath)));
}

function utf16LeWithBom(text: string): Uint8Array {
  const bom = Buffer.from([0xff, 0xfe]);
  const body = Buffer.from(text, "utf16le");
  return new Uint8Array(Buffer.concat([bom, body]));
}

async function assertStoredFormByteEqual(actual: Uint8Array | undefined, expected: Uint8Array | undefined, label: string): Promise<void> {
  expect(actual, `${label}: actual storedFormBytes missing`).toBeDefined();
  expect(expected, `${label}: expected storedFormBytes missing`).toBeDefined();
  if (Buffer.from(actual!).equals(Buffer.from(expected!))) {
    return;
  }
  const actualText = await textOf(actual!);
  const expectedText = await textOf(expected!);
  expect(actualText.ok ? actualText.value : "<unreadable>", `${label} stored-form text diff`).toBe(
    expectedText.ok ? expectedText.value : "<unreadable>"
  );
  expect(Buffer.from(actual!).equals(Buffer.from(expected!)), `${label} raw bytes differ`).toBe(true);
}

async function scanWithBothOutputs(
  workspaceRoot: string,
  options: { cache: boolean | string | ReturnType<typeof createNodeExtractionCacheStore>; dryRun?: boolean }
): Promise<{ result: LiveDocGeneratorResult; markdown: Record<string, string> }> {
  const result = await generateLiveDocs({
    workspaceRoot,
    logger: SILENT_LOGGER,
    cache: options.cache,
    dryRun: options.dryRun,
    storedForm: {
      scanner: "live-documentation-test 1.0.0"
    }
  });
  return { result, markdown: await renderMarkdownSnapshot(result.storedFormBytes) };
}

/** Multi-language non-Git fixture covering all cached extractors, encodings, binary assets, and parse errors. */
function buildMultiLanguageFixture(): Record<string, string | Uint8Array> {
  // Minimal 16-byte PNG header + NUL bytes so binary detection marks it binary.
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52]);

  return {
    "src/types.ts": [
      "/** Core domain types shared across the application. */",
      "export interface Account {",
      "  id: string;",
      "  balance: number;",
      "}",
      "export function formatAccount(account: Account): string {",
      "  return `${account.id}:${account.balance}`;",
      "}",
      ""
    ].join("\n"),
    "src/barrel.ts": "export * from \"./types\";\n",
    "src/app.ts": [
      "import { formatAccount, type Account } from \"./barrel\";",
      "export function renderAccount(account: Account): string {",
      "  return formatAccount(account);",
      "}",
      ""
    ].join("\n"),
    "src/utf16.ts": utf16LeWithBom("/** UTF-16 module with CRLF line breaks. */\r\nexport const unicodeLabel = \"hello\";\r\n"),
    "dotnet/App.csproj": [
      "<Project Sdk=\"Microsoft.NET.Sdk\">",
      "  <PropertyGroup><TargetFramework>net8.0</TargetFramework></PropertyGroup>",
      "</Project>",
      ""
    ].join("\n"),
    "dotnet/Web.config": [
      "<configuration>",
      "  <appSettings>",
      "    <add key=\"BillingEndpoint\" value=\"https://example.invalid\" />",
      "  </appSettings>",
      "</configuration>",
      ""
    ].join("\n"),
    "dotnet/Model.cs": [
      "// Domain entity for ledger entries.",
      "namespace Acme.Billing",
      "{",
      "    /// <summary>Represents one ledger entry.</summary>",
      "    public class LedgerEntry",
      "    {",
      "        public string Id { get; set; }",
      "    }",
      "}",
      ""
    ].join("\n"),
    "dotnet/Service.cs": [
      "using System.Configuration;",
      "using Acme.Billing;",
      "namespace Acme.Services",
      "{",
      "    public class BillingService",
      "    {",
      "        /// <summary>Reads the ledger entry.</summary>",
      "        public LedgerEntry Load(string id)",
      "        {",
      "            var url = ConfigurationManager.AppSettings[\"BillingEndpoint\"];",
      "            return new LedgerEntry { Id = id + url };",
      "        }",
      "    }",
      "}",
      ""
    ].join("\n"),
    "ps/Lib.psm1": [
      "function Get-Greeting {",
      "  <# .SYNOPSIS",
      "     Returns a greeting.",
      "     .PARAMETER Name",
      "     Target name.",
      "  #>",
      "  param([string]$Name)",
      "  return \"Hello $Name\"",
      "}",
      "Export-ModuleMember -Function Get-Greeting",
      ""
    ].join("\n"),
    "ps/Mod.psd1": [
      "@{",
      "  RootModule = 'Lib.psm1'",
      "  ModuleVersion = '1.0.0'",
      "  FunctionsToExport = @('Get-Greeting')",
      "}",
      ""
    ].join("\n"),
    "ps/Run.ps1": [
      ". \"$PSScriptRoot/Lib.psm1\"",
      "Write-Output (Get-Greeting -Name 'World')",
      ""
    ].join("\n"),
    "py/util.py": [
      "\"\"\"Utility helpers for Python.\"\"\"",
      "def double(value: int) -> int:",
      "    return value * 2",
      ""
    ].join("\n"),
    "py/main.py": [
      "from util import double",
      "def run() -> int:",
      "    return double(21)",
      ""
    ].join("\n"),
    "py/broken.py": "def broken(:\n    @@@ invalid syntax\n",
    "java/com/acme/Item.java": [
      "package com.acme;",
      "public class Item {",
      "  public String title;",
      "}",
      ""
    ].join("\n"),
    "java/com/acme/Store.java": [
      "package com.acme;",
      "public class Store {",
      "  public Item fetch() { return new Item(); }",
      "}",
      ""
    ].join("\n"),
    "rust/helper.rs": "pub fn compute(n: i32) -> i32 { n + 1 }\n",
    "rust/lib.rs": [
      "mod helper;",
      "use helper::*;",
      "pub fn entry(n: i32) -> i32 { compute(n) }",
      ""
    ].join("\n"),
    "go/go.mod": "module example.com/sample\n\ngo 1.22\n",
    "go/pkg/a.go": [
      "package pkg",
      "type Record struct { Name string }",
      ""
    ].join("\n"),
    "go/pkg/b.go": [
      "package pkg",
      "func MakeRecord(name string) Record { return Record{Name: name} }",
      ""
    ].join("\n"),
    "native/math.h": "int add_numbers(int a, int b);\n",
    "native/math.c": "#include \"math.h\"\nint add_numbers(int a, int b) { return a + b; }\n",
    "native/calc.cpp": "#include \"math.h\"\nint triple_add(int a, int b) { return add_numbers(a, b) * 3; }\n",
    "rb/helper.rb": [
      "class Helper",
      "  def call",
      "    42",
      "  end",
      "end",
      ""
    ].join("\n"),
    "rb/main.rb": [
      "require_relative 'helper'",
      "if __FILE__ == $0",
      "  puts Helper.new.call",
      "end",
      ""
    ].join("\n"),
    "docs/guide.md": [
      "# Architecture Guide",
      "",
      "Overview of the workspace modules.",
      "",
      "## Billing Flow",
      "",
      "Explains how [the app](../src/app.ts) renders accounts.",
      ""
    ].join("\n"),
    "docs/readme.md": [
      "# Project Readme",
      "",
      "See [Billing Flow](./guide.md#billing-flow) for details.",
      ""
    ].join("\n"),
    "assets/logo.png": pngBytes
  };
}

describe("Path 1 per-file extraction cache (non-Git equivalence oracle)", () => {
  it("produces byte-for-byte identical .fpk and Markdown across all languages, encodings, binary assets, and unreadLines", async () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "extraction-cache-multi-"));
    const coldDir = path.join(tempRoot, "cold");
    const cachedDir = path.join(tempRoot, "cached");
    const oldMtimeMs = Date.now() - 60_000;

    try {
      const fixture = buildMultiLanguageFixture();
      writeFiles(coldDir, fixture, oldMtimeMs);
      writeFiles(cachedDir, fixture, oldMtimeMs);

      // 1. Fresh uncached baseline (--no-cache)
      const cold = await scanWithBothOutputs(coldDir, { cache: false });
      expect(cold.result.failed).toEqual([]);
      expect(cold.result.cacheStats).toBeUndefined();
      expect(fs.existsSync(path.join(coldDir, ".live-documentation", "cache"))).toBe(false);

      // 2. Cold scan populating default disk cache
      const populated = await scanWithBothOutputs(cachedDir, { cache: true });
      expect(populated.result.failed).toEqual([]);
      expect(populated.result.cacheStats).toBeDefined();
      expect(populated.result.cacheStats!.misses).toBeGreaterThan(0);
      expect(populated.result.cacheStats!.hits).toBe(0);
      expect(fs.existsSync(path.join(cachedDir, ".live-documentation", "cache", "extraction-v1.json"))).toBe(true);
      expect(fs.existsSync(path.join(cachedDir, ".live-documentation", "cache", ".gitignore"))).toBe(true);

      await assertStoredFormByteEqual(populated.result.storedFormBytes, cold.result.storedFormBytes, "cold-populate vs cold-no-cache");
      expect(populated.markdown).toEqual(cold.markdown);

      // 3. Warm scan (0 changed files, all mtimes > 2s before savedAtMs -> fast stat hits!)
      const warm = await scanWithBothOutputs(cachedDir, { cache: true });
      expect(warm.result.failed).toEqual([]);
      expect(warm.result.cacheStats).toBeDefined();
      expect(warm.result.cacheStats!.hits).toBe(populated.result.cacheStats!.misses);
      expect(warm.result.cacheStats!.misses).toBe(0);
      expect(warm.result.cacheStats!.statHits).toBeGreaterThan(0);
      expect(warm.result.readings).toEqual(cold.result.readings);
      expect(warm.result.unreadLines).toEqual(cold.result.unreadLines);
      expect(warm.result.notices).toEqual(cold.result.notices);

      await assertStoredFormByteEqual(warm.result.storedFormBytes, cold.result.storedFormBytes, "warm vs cold-no-cache");
      expect(warm.markdown).toEqual(cold.markdown);
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  }, 60_000);

  it("catches rapid same-size edits inside the racy-mtime window and matches uncached output byte-for-byte", async () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "extraction-cache-racy-"));
    const cachedDir = path.join(tempRoot, "cached");
    const oracleDir = path.join(tempRoot, "oracle");

    try {
      const initial = {
        "src/lib.ts": "export function alpha(): number { return 1; }\n",
        "src/app.ts": "import { alpha } from \"./lib\";\nexport const out = alpha();\n"
      };
      writeFiles(cachedDir, initial);
      const originalMtime = fs.statSync(path.join(cachedDir, "src/lib.ts")).mtime;

      // Populate cache immediately (file mtime is within the 2-second racy window of savedAtMs).
      await scanWithBothOutputs(cachedDir, { cache: true });

      // Edit src/lib.ts to EXACT same byte length AND force identical mtime!
      const editedLib = "export function bravo(): number { return 2; }\n";
      expect(Buffer.byteLength(editedLib)).toBe(Buffer.byteLength(initial["src/lib.ts"]));
      const libPath = path.join(cachedDir, "src/lib.ts");
      fs.writeFileSync(libPath, editedLib, "utf8");
      fs.utimesSync(libPath, originalMtime, originalMtime);

      writeFiles(oracleDir, { ...initial, "src/lib.ts": editedLib });

      const warm = await scanWithBothOutputs(cachedDir, { cache: true });
      const oracle = await scanWithBothOutputs(oracleDir, { cache: false });

      await assertStoredFormByteEqual(warm.result.storedFormBytes, oracle.result.storedFormBytes, "racy edit");
      expect(warm.markdown).toEqual(oracle.markdown);
      expect(warm.markdown["src/lib.ts.md"]).toContain("bravo");
      expect(warm.markdown["src/lib.ts.md"]).not.toContain("alpha");
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  }, 30_000);

  it("re-resolves cross-file links on symbol rename, file add, file delete, and Markdown heading edit while unchanged files hit cache", async () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "extraction-cache-crossfile-"));
    const workDir = path.join(tempRoot, "work");
    const oracleDir = path.join(tempRoot, "oracle");
    const oldMtimeMs = Date.now() - 60_000;

    const verifyMatchesOracle = async (label: string, currentFiles: Record<string, string>) => {
      fs.rmSync(oracleDir, { recursive: true, force: true });
      writeFiles(oracleDir, currentFiles, oldMtimeMs);
      const warm = await scanWithBothOutputs(workDir, { cache: true });
      const oracle = await scanWithBothOutputs(oracleDir, { cache: false });
      await assertStoredFormByteEqual(warm.result.storedFormBytes, oracle.result.storedFormBytes, label);
      expect(warm.markdown, `${label} markdown`).toEqual(oracle.markdown);
      return warm.result;
    };

    try {
      const files: Record<string, string> = {
        "src/b.ts": "export function greet(): string { return \"hi\"; }\n",
        "src/a.ts": "import { greet } from \"./b\";\nimport { extra } from \"./c\";\nexport const msg = greet() + String(extra);\n",
        "docs/b.md": "# Guide\n\n## Old Section\n\nDetails here.\n",
        "docs/a.md": "# Index\n\nRead [Old Section](./b.md#old-section).\n"
      };
      writeFiles(workDir, files, oldMtimeMs);

      // Populate cache on initial state.
      const initial = await verifyMatchesOracle("initial", files);
      expect(initial.cacheStats!.misses).toBeGreaterThan(0);

      // 1. Rename exported symbol in src/b.ts while src/a.ts stays untouched (fast stat hit!).
      expect((await readMarkdownSnapshot(workDir))["src/a.ts.md"]).toContain("./b.ts.md#symbol-greet");
      files["src/b.ts"] = "export function salute(): string { return \"hi\"; }\n";
      writeFiles(workDir, { "src/b.ts": files["src/b.ts"] });
      const afterRename = await verifyMatchesOracle("symbol-rename", files);
      expect(afterRename.cacheStats!.hits).toBeGreaterThanOrEqual(3); // a.ts, docs/a.md, docs/b.md all cached
      expect(afterRename.cacheStats!.misses).toBe(1); // only b.ts re-extracted
      expect((await readMarkdownSnapshot(workDir))["src/a.ts.md"]).not.toContain("#symbol-greet");

      // 2. Add new file src/c.ts resolving previously unresolved import in cached src/a.ts!
      ageAllFiles(workDir, oldMtimeMs);
      files["src/c.ts"] = "export const extra = 99;\n";
      writeFiles(workDir, { "src/c.ts": files["src/c.ts"] });
      const afterAdd = await verifyMatchesOracle("file-add", files);
      expect(afterAdd.cacheStats!.hits).toBeGreaterThanOrEqual(4);
      expect(afterAdd.cacheStats!.misses).toBe(1); // only new c.ts extracted
      expect((await readMarkdownSnapshot(workDir))["src/a.ts.md"]).toContain("./c.ts.md#symbol-extra");

      // 3. Delete src/c.ts: cached src/a.ts drops the resolved wire AND cache prunes src/c.ts!
      ageAllFiles(workDir, oldMtimeMs);
      delete files["src/c.ts"];
      fs.unlinkSync(path.join(workDir, "src/c.ts"));
      const afterDelete = await verifyMatchesOracle("file-delete", files);
      expect(afterDelete.cacheStats!.misses).toBe(0);
      expect(afterDelete.cacheStats!.hits).toBeGreaterThanOrEqual(4);
      expect((await readMarkdownSnapshot(workDir))["src/a.ts.md"]).not.toContain("./c.ts.md");
      const cacheJson = JSON.parse(
        fs.readFileSync(path.join(workDir, ".live-documentation", "cache", "extraction-v1.json"), "utf8")
      ) as { entries: Record<string, unknown> };
      expect(cacheJson.entries["src/c.ts"]).toBeUndefined();

      // 4. Edit Markdown heading in docs/b.md while docs/a.md stays untouched (fast stat hit!).
      expect((await readMarkdownSnapshot(workDir))["docs/a.md.md"]).toContain("./b.md.md#symbol-old-section");
      ageAllFiles(workDir, oldMtimeMs);
      files["docs/b.md"] = "# Guide\n\n## Renamed Section\n\nDetails here.\n";
      writeFiles(workDir, { "docs/b.md": files["docs/b.md"] });
      const afterHeading = await verifyMatchesOracle("markdown-heading-edit", files);
      expect(afterHeading.cacheStats!.misses).toBe(1); // only docs/b.md re-extracted
      expect(afterHeading.cacheStats!.hits).toBeGreaterThanOrEqual(3);
      expect((await readMarkdownSnapshot(workDir))["docs/a.md.md"]).not.toContain("#symbol-old-section");
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  }, 60_000);

  it("recovers from corrupt cache files, invalidates on tool-key change, and writes nothing on --dry-run or --no-cache", async () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "extraction-cache-safety-"));
    const workDir = path.join(tempRoot, "work");
    const dryDir = path.join(tempRoot, "dry");
    const noCacheDir = path.join(tempRoot, "nocache");
    const oldMtimeMs = Date.now() - 60_000;

    try {
      const files = {
        "src/alpha.ts": "export const alpha = 1;\n",
        "src/beta.ts": "import { alpha } from \"./alpha\";\nexport const beta = alpha + 1;\n"
      };
      writeFiles(workDir, files, oldMtimeMs);
      writeFiles(dryDir, files, oldMtimeMs);
      writeFiles(noCacheDir, files, oldMtimeMs);

      const oracle = await scanWithBothOutputs(noCacheDir, { cache: false });

      // 1. Corrupt cache file on disk -> recovers gracefully and matches oracle byte-for-byte.
      const cachePath = path.join(workDir, ".live-documentation", "cache", "extraction-v1.json");
      fs.mkdirSync(path.dirname(cachePath), { recursive: true });
      fs.writeFileSync(cachePath, "{not valid json", "utf8");

      const recovered = await scanWithBothOutputs(workDir, { cache: true });
      expect(recovered.result.failed).toEqual([]);
      expect(recovered.result.cacheStats!.hits).toBe(0);
      await assertStoredFormByteEqual(recovered.result.storedFormBytes, oracle.result.storedFormBytes, "corrupt-recovery");
      expect(recovered.markdown).toEqual(oracle.markdown);

      // 2. Tool-key mismatch invalidates every entry.
      const customStoreV1 = createNodeExtractionCacheStore(cachePath, { toolKey: "custom-tool-v1" });
      await scanWithBothOutputs(workDir, { cache: customStoreV1 });
      const customStoreV2 = createNodeExtractionCacheStore(cachePath, { toolKey: "custom-tool-v2" });
      const afterToolChange = await scanWithBothOutputs(workDir, { cache: customStoreV2 });
      expect(afterToolChange.result.cacheStats!.hits).toBe(0);
      expect(afterToolChange.result.cacheStats!.misses).toBeGreaterThan(0);
      await assertStoredFormByteEqual(afterToolChange.result.storedFormBytes, oracle.result.storedFormBytes, "tool-key-change");

      // 3. dryRun: true writes nothing to <root>/cache/.
      await scanWithBothOutputs(dryDir, { cache: true, dryRun: true });
      expect(fs.existsSync(path.join(dryDir, ".live-documentation", "cache"))).toBe(false);

      // 4. CLI --no-cache --stored-form writes zero files under .live-documentation/.
      const outFpk = path.join(tempRoot, "nocache.fpk");
      const cliRun = spawnSync(
        process.execPath,
        [TSX_CLI, GENERATE_SCRIPT, "--workspace", noCacheDir, "--stored-form", outFpk, "--no-cache"],
        { cwd: REPO_ROOT, encoding: "utf8" }
      );
      expect(cliRun.status, cliRun.stderr).toBe(0);
      expect(fs.existsSync(outFpk)).toBe(true);
      expect(fs.existsSync(path.join(noCacheDir, ".live-documentation", "cache"))).toBe(false);

      // 5. CLI --cache <external-file> with external --stored-form writes nothing into the scanned folder while warming the external cache.
      const externalCache = path.join(tempRoot, "external-cache.json");
      const outFpkExt1 = path.join(tempRoot, "ext1.fpk");
      const outFpkExt2 = path.join(tempRoot, "ext2.fpk");
      const extCold = spawnSync(
        process.execPath,
        [TSX_CLI, GENERATE_SCRIPT, "--workspace", dryDir, "--stored-form", outFpkExt1, "--cache", externalCache],
        { cwd: REPO_ROOT, encoding: "utf8" }
      );
      expect(extCold.status, extCold.stderr).toBe(0);
      expect(fs.existsSync(externalCache)).toBe(true);
      expect(fs.existsSync(path.join(dryDir, ".live-documentation"))).toBe(false);

      const extWarm = spawnSync(
        process.execPath,
        [TSX_CLI, GENERATE_SCRIPT, "--workspace", dryDir, "--stored-form", outFpkExt2, "--cache", externalCache],
        { cwd: REPO_ROOT, encoding: "utf8" }
      );
      expect(extWarm.status, extWarm.stderr).toBe(0);
      expect(extWarm.stdout).toContain("Extraction cache: 2 hit(s), 0 miss(es)");
      expect(fs.readFileSync(outFpkExt1).equals(fs.readFileSync(outFpkExt2))).toBe(true);

      // 6. Conflicting --cache and --no-cache flags are refused cleanly.
      const conflicting = spawnSync(
        process.execPath,
        [TSX_CLI, GENERATE_SCRIPT, "--workspace", dryDir, "--cache", externalCache, "--no-cache"],
        { cwd: REPO_ROOT, encoding: "utf8" }
      );
      expect(conflicting.status).toBe(1);
      expect(conflicting.stderr).toContain("--cache");
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  }, 60_000);
});
