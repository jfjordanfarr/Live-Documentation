/**
 * Unit tests for the no-list discovery left-out tally in {@link discoverWorkspaceTargetFilesWithHost}.
 *
 * Verifies that scans run without an explicit `--leave-out` list count files and whole folders dropped by Git ignore
 * rules and configuration `exclude` accurately, never double-count overlaps, never count the tool's own output folder
 * or derived outputs, and omit the walk tally when an explicit leave-out list decides instead.
 */
import { execFileSync } from "node:child_process";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig } from "../config/liveDocumentationConfig";
import { walkLeftOutRecord } from "../tooling/leaveOutModel";
import type { FileHost, FolderEntries } from "../tooling/workspaceFiles";
import { discoverWorkspaceTargetFiles } from "./discovery";
import { discoverWorkspaceTargetFilesWithHost } from "./discoveryCore";

function memoryHost(
  root: string,
  tree: Record<string, FolderEntries | Error>,
  texts: Record<string, string> = {}
): { host: FileHost; listed: string[] } {
  const resolved = path.resolve(root);
  const listed: string[] = [];
  const host: FileHost = {
    read: async (absolutePath) => {
      const rel = path.relative(resolved, absolutePath).split(path.sep).join("/");
      if (Object.hasOwn(texts, rel)) return new TextEncoder().encode(texts[rel]);
      throw Object.assign(new Error(`ENOENT: ${rel}`), { code: "ENOENT", syscall: "open" });
    },
    head: () => Promise.reject(new Error("unexpected head")),
    entries: async (absoluteFolder) => {
      const rel = path.relative(resolved, absoluteFolder).split(path.sep).join("/");
      const key = rel === "." ? "" : rel;
      listed.push(key);
      const entry = tree[key];
      if (entry instanceof Error) throw entry;
      return entry ?? { files: [], folders: [] };
    }
  };
  return { host, listed };
}

describe("discoveryCore no-list left-out tally (host without git)", () => {
  it("counts root .gitignore drops and configuration exclude files/folders without double-counting or counting own output", async () => {
    const root = "/virtual/no-git-tally";
    const { host, listed } = memoryHost(
      root,
      {
        "": {
          files: [".gitignore", "LICENSE", "package-lock.json", "app.ts", "debug.log"],
          folders: [".git", ".live-documentation", "node_modules", "src", "vendor", "out"]
        },
        ".live-documentation": { files: ["scan.fpk"], folders: ["cache", "history"] },
        ".live-documentation/cache": { files: ["extraction-v1.json"], folders: [] },
        ".live-documentation/history": { files: ["history.fpk"], folders: [] },
        "src": { files: ["index.ts", "skip.ts", "both.log"], folders: [] },
        "vendor": { files: ["lib.ts"], folders: [] },
        "out": { files: ["built.js"], folders: ["ld"] },
        "out/ld": { files: ["scan.fpk"], folders: [] }
      },
      {
        ".gitignore": "*.log\n.live-documentation/\n"
      }
    );

    const config = normalizeLiveDocumentationConfig({
      exclude: ["vendor/**", "src/skip.ts", "src/both.log", ".live-documentation/**"]
    });
    const result = await discoverWorkspaceTargetFilesWithHost({
      workspaceRoot: root,
      config,
      include: new Set(),
      changedOnly: false,
      host
    });

    expect(result.files.map((file) => path.relative(root, file).split(path.sep).join("/"))).toEqual([
      ".gitignore",
      "LICENSE",
      "app.ts",
      "out/built.js",
      "out/ld/scan.fpk",
      "src/index.ts"
    ]);
    // `vendor` was excluded whole and never listed.
    expect(listed).not.toContain("vendor");
    // `debug.log` and `src/both.log` are counted under gitIgnore (git ignore checked before exclude);
    // `src/skip.ts` is counted under configurationExclude files, and `vendor` under configurationExclude folders;
    // `.live-documentation`, `.git`, `node_modules` are never counted; `package-lock.json` has a count of its own.
    expect(result.lockFiles).toBe(1);
    expect(result.leftOut).toEqual({
      gitIgnore: { files: 2, folders: 0 },
      configurationExclude: { files: 1, folders: 1, patterns: 4 }
    });
    expect(walkLeftOutRecord(result.leftOut!)).toEqual([
      { reason: "git ignore", count: 2, detail: "" },
      { reason: "configuration exclude", count: 1, detail: "4 patterns" },
      { reason: "configuration exclude, folders not looked inside", count: 1, detail: "1 folder" }
    ]);

    // When `config.root` lives inside `out/ld`, excluding `out/**` does not count `out` because it holds the output root.
    const nestedRoot = normalizeLiveDocumentationConfig({ root: "out/ld", exclude: ["out/**"] });
    const nested = await discoverWorkspaceTargetFilesWithHost({
      workspaceRoot: root,
      config: nestedRoot,
      include: new Set(),
      changedOnly: false,
      host: memoryHost(root, {
        "": { files: ["app.ts"], folders: ["out"] },
        "out": { files: ["built.js"], folders: ["ld"] },
        "out/ld": { files: ["scan.fpk"], folders: [] }
      }).host
    });
    expect(nested.leftOut).toEqual({
      gitIgnore: { files: 0, folders: 0 },
      configurationExclude: { files: 0, folders: 0, patterns: 1 }
    });
  });

  it("counts an unreadable folder ignored whole by root .gitignore under gitIgnore folders", async () => {
    const root = "/virtual/unreadable-ignored";
    const locked = Object.assign(new Error("EACCES: permission denied, scandir"), { code: "EACCES", syscall: "scandir" });
    const { host } = memoryHost(
      root,
      {
        "": { files: [".gitignore", "app.ts"], folders: ["pgdata"] },
        "pgdata": locked
      },
      { ".gitignore": "pgdata/\n" }
    );
    const result = await discoverWorkspaceTargetFilesWithHost({
      workspaceRoot: root,
      config: normalizeLiveDocumentationConfig({}),
      include: new Set(),
      changedOnly: false,
      host
    });
    expect(result.leftOut).toEqual({
      gitIgnore: { files: 0, folders: 1 },
      configurationExclude: { files: 0, folders: 0, patterns: 0 }
    });
  });

  it("omits the walk tally when an explicit leave-out list decides instead", async () => {
    const root = "/virtual/explicit-list";
    const { host } = memoryHost(root, {
      "": { files: ["app.ts", "skip.gen.ts"], folders: ["dist"] },
      "dist": { files: ["out.js"], folders: [] }
    });
    const result = await discoverWorkspaceTargetFilesWithHost({
      workspaceRoot: root,
      config: normalizeLiveDocumentationConfig({ exclude: ["dist/**"] }),
      include: new Set(),
      changedOnly: false,
      host,
      leaveOut: { list: "*.gen.ts\n", ignoreCase: true }
    });
    expect(result.leftOut).toBeUndefined();
  });
});

describe("discoveryCore no-list left-out tally (git repository)", () => {
  const folders: string[] = [];
  afterEach(async () => {
    for (const folder of folders.splice(0)) {
      await fs.rm(folder, { recursive: true, force: true });
    }
  });

  it("counts git-ignored folders whole, git-ignored files, and configuration excludes while ignoring own output", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "discovery-tally-git-"));
    folders.push(root);
    const write = async (relative: string, text = ""): Promise<void> => {
      await fs.mkdir(path.dirname(path.join(root, relative)), { recursive: true });
      await fs.writeFile(path.join(root, relative), text, "utf8");
    };
    await write(".gitignore", ".live-documentation/\ndist/\nignored-both/\n*.tmp\nmixed/\n");
    await write("src/app.ts", "export const app = 1;\n");
    await write("src/noise.tmp", "temp\n");
    await write("dist/bundle.js", "ignored folder\n");
    await write("ignored-both/x.ts", "ignored by both git and exclude\n");
    await write("mixed/kept.ts", "export const kept = 1;\n");
    await write("mixed/dropped.ts", "untracked inside ignored folder\n");
    await write("vendor/lib.ts", "excluded folder\n");
    await write("tools/skip.ts", "excluded file\n");
    await write("tools/keep.ts", "export const tool = 1;\n");

    const git = (...args: string[]): void => {
      execFileSync("git", ["-C", root, "-c", "user.email=test@example.com", "-c", "user.name=test", ...args], { stdio: "ignore" });
    };
    git("init", "-q");
    git("add", "-f", "mixed/kept.ts");

    const config = normalizeLiveDocumentationConfig({
      exclude: ["vendor/**", "ignored-both/**", "tools/skip.ts"]
    });
    const beforeOutput = await discoverWorkspaceTargetFiles({
      workspaceRoot: root,
      config,
      include: new Set(),
      changedOnly: false
    });

    expect(beforeOutput.files.map((file) => path.relative(root, file).split(path.sep).join("/"))).toEqual([
      ".gitignore",
      "mixed/kept.ts",
      "src/app.ts",
      "tools/keep.ts"
    ]);
    // Git ignored whole: `dist` and `ignored-both` (2 folders; `ignored-both` counted once under gitIgnore, not exclude).
    // Git ignored files: `src/noise.tmp` and `mixed/dropped.ts` (2 files).
    // Configuration exclude: `tools/skip.ts` (1 file) and `vendor` (1 folder) across 3 patterns.
    expect(beforeOutput.leftOut).toEqual({
      gitIgnore: { files: 2, folders: 2 },
      configurationExclude: { files: 1, folders: 1, patterns: 3 }
    });
    expect(walkLeftOutRecord(beforeOutput.leftOut!)).toEqual([
      { reason: "git ignore", count: 2, detail: "" },
      { reason: "git ignore, folders not looked inside", count: 2, detail: "2 folders" },
      { reason: "configuration exclude", count: 1, detail: "3 patterns" },
      { reason: "configuration exclude, folders not looked inside", count: 1, detail: "1 folder" }
    ]);

    // Creating `.live-documentation/scan.fpk` (ignored in `.gitignore`) must not change the tally.
    await write(".live-documentation/scan.fpk", "placeholder");
    await write(".live-documentation/cache/extraction-v1.json", "{}");
    const afterOutput = await discoverWorkspaceTargetFiles({
      workspaceRoot: root,
      config,
      include: new Set(),
      changedOnly: false
    });
    expect(afterOutput.leftOut).toEqual(beforeOutput.leftOut);
  });
});
