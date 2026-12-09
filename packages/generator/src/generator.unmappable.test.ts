/**
 * A run that meets a file it cannot map finishes: the file is skipped and named by its source path with the reason,
 * every other file's facts are written into `<root>/scan.fpk`, and the result counts the failures for the command to
 * exit 1 on.
 */
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";

import { normalizeLiveDocumentationConfig, storedFormPath } from "@live-documentation/engine/config/liveDocumentationConfig";
import { readLiveDocGraph } from "@live-documentation/engine/live-docs/graphFiles";

import { generateLiveDocs } from "./generator";

vi.mock("@live-documentation/engine/live-docs/core", async (importOriginal) => {
  const original = await importOriginal<typeof import("@live-documentation/engine/live-docs/core")>();
  return {
    ...original,
    analyzeSourceFile: async (...args: Parameters<typeof original.analyzeSourceFile>) => {
      if (path.basename(args[0]) === "hostile.ts") {
        throw new Error("Simulated analyzer crash on hostile.ts");
      }
      return original.analyzeSourceFile(...args);
    }
  };
});

const folders: string[] = [];
afterAll(() => {
  for (const folder of folders.splice(0)) {
    chmodSync(folder, 0o755);
    rmSync(folder, { recursive: true, force: true });
  }
});

const silent = { info: () => undefined, warn: () => undefined, error: () => undefined };

describe("a run that meets a file it cannot map", () => {
  it("skips and names that file by its source path, writes scan.fpk over every other file, and counts the failure", async () => {
    const workspace = mkdtempSync(path.join(tmpdir(), "generator-unmappable-"));
    folders.push(workspace);
    const src = path.join(workspace, "src");
    mkdirSync(src);
    writeFileSync(path.join(src, "a.ts"), "export const a = 1;\n");
    writeFileSync(path.join(src, "b.ts"), "import { a } from \"./a\";\nexport const b = a;\n");
    writeFileSync(path.join(src, "hostile.ts"), "export const hostile = 2;\n");

    const config = normalizeLiveDocumentationConfig({});
    const result = await generateLiveDocs({ workspaceRoot: workspace, config, logger: silent });

    expect(result.failed).toEqual([{ sourcePath: "src/hostile.ts", reason: "Simulated analyzer crash on hostile.ts", error: expect.any(Error) }]);
    // The error itself is kept, so that the command can print where it failed under --stack.
    expect((result.failed[0].error as Error).stack).toContain("generator");
    expect(existsSync(storedFormPath(workspace, config))).toBe(true);
    const graph = await readLiveDocGraph({ workspaceRoot: workspace, config });
    expect(Object.keys(graph.files).sort()).toEqual(["src/a.ts", "src/b.ts"]);
  });

  it.skipIf(process.platform === "win32" || process.getuid?.() === 0)("skips and names a file that cannot be opened, and goes on", async () => {
    const workspace = mkdtempSync(path.join(tmpdir(), "generator-unreadable-"));
    folders.push(workspace);
    writeFileSync(path.join(workspace, "a.ts"), "export const a = 1;\n");
    writeFileSync(path.join(workspace, "locked.py"), "def locked():\n    pass\n");
    chmodSync(path.join(workspace, "locked.py"), 0o000);
    try {
      const config = normalizeLiveDocumentationConfig({});
      const result = await generateLiveDocs({ workspaceRoot: workspace, config, logger: silent });
      expect(result.failed).toEqual([{ sourcePath: "locked.py", reason: expect.stringContaining("EACCES"), error: expect.objectContaining({ code: "EACCES" }) }]);
      expect(existsSync(storedFormPath(workspace, config))).toBe(true);
      const graph = await readLiveDocGraph({ workspaceRoot: workspace, config });
      expect(Object.keys(graph.files)).toEqual(["a.ts"]);
    } finally {
      chmodSync(path.join(workspace, "locked.py"), 0o644);
    }
  });
});
