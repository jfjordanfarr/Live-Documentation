import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { emptyGitConfigFile } from "../live-docs/history/git";
import { leftOutByIgnoreRules } from "./gitIgnored";

/**
 * What a step after a scan may read again from the disk: nothing the workspace's ignore rules leave out, judged as a
 * scan with no list of its own judges it.
 */
describe("the paths a workspace's ignore rules leave out", () => {
  const scratch = mkdtempSync(path.join(os.tmpdir(), "left-out-by-ignore-rules-"));
  afterAll(() => rmSync(scratch, { recursive: true, force: true }));

  const workspace = (name: string, ignore: string | undefined): string => {
    const root = path.join(scratch, name);
    mkdirSync(path.join(root, "private"), { recursive: true });
    mkdirSync(path.join(root, "docs"));
    writeFileSync(path.join(root, "private", "notes.md"), "");
    writeFileSync(path.join(root, "docs", "kept.md"), "");
    if (ignore !== undefined) writeFileSync(path.join(root, ".gitignore"), ignore);
    return root;
  };
  const asked = ["private/notes.md", "docs/kept.md", "docs/absent.md"];

  it("are judged by the root ignore file where the workspace lies in no repository", () => {
    expect(leftOutByIgnoreRules(workspace("plain", "private/\n"), asked)).toEqual(new Set(["private/notes.md"]));
    expect(leftOutByIgnoreRules(workspace("none", undefined), asked)).toEqual(new Set());
    expect(leftOutByIgnoreRules(workspace("empty", ""), [])).toEqual(new Set());
  });

  it("are judged by git where it lies in one, the repository's own exclude file among its rules", () => {
    const root = workspace("repository", "docs/absent.md\n");
    const env = { ...process.env, GIT_CONFIG_GLOBAL: emptyGitConfigFile(), GIT_CONFIG_NOSYSTEM: "1" };
    execFileSync("git", ["init", "-q", "."], { cwd: root, env });
    writeFileSync(path.join(root, ".git", "info", "exclude"), "private/\n");
    // Git's listing is of files that are there: a path a rule names and the disk does not hold is nothing to read.
    expect(leftOutByIgnoreRules(root, asked)).toEqual(new Set(["private/notes.md"]));
  });

  it("honors nested .gitignore files inside nested repositories and gitless workspaces", () => {
    const root = workspace("nested", "*.tmp\n");
    mkdirSync(path.join(root, "libs", "auth", "dist"), { recursive: true });
    writeFileSync(path.join(root, "libs", "auth", ".gitignore"), "secret.md\ndist/\n");
    writeFileSync(path.join(root, "libs", "auth", "secret.md"), "");
    writeFileSync(path.join(root, "libs", "auth", "dist", "gen.md"), "");
    writeFileSync(path.join(root, "libs", "auth", "public.md"), "");
    writeFileSync(path.join(root, "libs", "auth", "note.tmp"), "");
    const env = { ...process.env, GIT_CONFIG_GLOBAL: emptyGitConfigFile(), GIT_CONFIG_NOSYSTEM: "1" };
    execFileSync("git", ["init", "-q", "."], { cwd: path.join(root, "libs", "auth"), env });
    // Gitless outer root.
    const paths = ["libs/auth/secret.md", "libs/auth/dist/gen.md", "libs/auth/public.md", "libs/auth/note.tmp"];
    expect(leftOutByIgnoreRules(root, paths)).toEqual(new Set(["libs/auth/secret.md", "libs/auth/dist/gen.md", "libs/auth/note.tmp"]));
    // Outer git root (never calling git inside `libs/auth`).
    execFileSync("git", ["init", "-q", "."], { cwd: root, env });
    expect(leftOutByIgnoreRules(root, paths)).toEqual(new Set(["libs/auth/secret.md", "libs/auth/dist/gen.md", "libs/auth/note.tmp"]));
  });

  it.skipIf(process.platform === "win32")("judges symlinked files and directories by both the link path and the resolved target path", () => {
    const root = workspace("symlinks", ".env\nprivate/\n");
    writeFileSync(path.join(root, ".env"), "SECRET=1\n");
    writeFileSync(path.join(root, "private", "secret.ts"), "export const s = 1;\n");
    symlinkSync(path.join("..", ".env"), path.join(root, "docs", "settings.md"));
    symlinkSync(path.join("..", "private", "secret.ts"), path.join(root, "docs", "alias.ts"));
    symlinkSync(path.join("..", "private"), path.join(root, "docs", "leak"));
    symlinkSync("kept.md", path.join(root, "docs", "ok-link.md"));

    const paths = ["docs/settings.md", "docs/alias.ts", "docs/leak/notes.md", "docs/ok-link.md"];
    // Gitless workspace.
    expect(leftOutByIgnoreRules(root, paths)).toEqual(new Set(["docs/settings.md", "docs/alias.ts", "docs/leak/notes.md"]));
    // Git-backed workspace, including `.git/info/exclude`.
    const env = { ...process.env, GIT_CONFIG_GLOBAL: emptyGitConfigFile(), GIT_CONFIG_NOSYSTEM: "1" };
    execFileSync("git", ["init", "-q", "."], { cwd: root, env });
    writeFileSync(path.join(root, ".git", "info", "exclude"), "docs/local-only.md\n");
    writeFileSync(path.join(root, "docs", "local-only.md"), "LOCAL\n");
    symlinkSync("local-only.md", path.join(root, "docs", "local-alias.md"));
    expect(leftOutByIgnoreRules(root, [...paths, "docs/local-alias.md"])).toEqual(
      new Set(["docs/settings.md", "docs/alias.ts", "docs/leak/notes.md", "docs/local-alias.md"])
    );
  });
});
