import * as assert from "node:assert";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { describe, it } from "vitest";

import { graphOf, readScan } from "@live-documentation/stored-form";

import {
  DEFAULT_LIVE_DOCUMENTATION_CONFIG,
  normalizeLiveDocumentationConfig,
  storedFormPath
} from "../../../packages/engine/src/config/liveDocumentationConfig";
import { readLiveDocGraph } from "../../../packages/engine/src/live-docs/graphFiles";
import { generateLiveDocs } from "../../../packages/generator/src/generator";
import { renderStoredFileMarkdown } from "../../../packages/generator/src/storedFormExport";

describe("Live Docs generator", () => {
  it("writes deterministic stored-form scans without writing Markdown mirror files", async () => {
    const workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "live-docs-generator-"));

    try {
      const sourcePath = path.join(workspaceRoot, "packages", "app", "src");
      await fs.mkdir(sourcePath, { recursive: true });

      const sourceFile = path.join(sourcePath, "example.ts");
      await fs.writeFile(
        sourceFile,
        [
          "export interface Greeter {",
          "  greet(name: string): string;",
          "}",
          "",
          "export function greet(name: string): string {",
          "  return `Hello, ${name}!`;",
          "}"
        ].join("\n"),
        "utf8"
      );

      const config = normalizeLiveDocumentationConfig({
        ...DEFAULT_LIVE_DOCUMENTATION_CONFIG,
        glob: ["packages/**/*.ts"]
      });

      const firstRun = await generateLiveDocs({
        workspaceRoot,
        config,
        changedOnly: false,
        dryRun: false
      });

      const scanFile = storedFormPath(workspaceRoot, config);
      const firstBytes = await fs.readFile(scanFile);
      assert.strictEqual(Buffer.compare(firstBytes, Buffer.from(firstRun.storedFormBytes)), 0);

      // Only scan.fpk (and cache/) are written under config.root; no Markdown mirror tree is written on disk.
      const mirrorExists = await fs
        .stat(path.join(workspaceRoot, config.root, "source"))
        .then(() => true, () => false);
      assert.strictEqual(mirrorExists, false);

      const decoded = await readScan(new Uint8Array(firstBytes.buffer, firstBytes.byteOffset, firstBytes.byteLength));
      assert.strictEqual(decoded.ok, true);
      if (!decoded.ok) return;

      const exported = renderStoredFileMarkdown(decoded.value.files[0], { root: "", extension: ".md" });
      assert.match(exported, /### Public Symbols/);
      assert.match(exported, /Greeter/);
      assert.match(exported, /greet/);

      await generateLiveDocs({
        workspaceRoot,
        config,
        changedOnly: false,
        dryRun: false
      });

      const secondBytes = await fs.readFile(scanFile);
      assert.strictEqual(Buffer.compare(firstBytes, secondBytes), 0, "Regeneration should be byte-deterministic");

      // Reading the workspace graph decodes `<root>/scan.fpk` directly.
      const graph = await readLiveDocGraph({ workspaceRoot, config });
      assert.deepStrictEqual(
        JSON.parse(JSON.stringify(graph)),
        JSON.parse(JSON.stringify(graphOf(decoded.value)))
      );
      assert.deepStrictEqual(Object.keys(graph.files), ["packages/app/src/example.ts"]);
    } finally {
      await fs.rm(workspaceRoot, { recursive: true, force: true });
    }
  });
});
