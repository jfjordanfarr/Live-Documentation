import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { linksNotFollowed, listFolderEntries } from "./nodeHost";

/**
 * A symbolic link is followed only to a place inside the folder being scanned. The host is handed one folder at a
 * time and never told which is the top, so it takes the first folder a walk lists for it.
 */
describe.skipIf(process.platform === "win32")("links met while listing a folder", () => {
  let scratch: string;
  let root: string;

  beforeAll(async () => {
    scratch = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "node-host-links-")));
    root = path.join(scratch, "ws");
    await fs.mkdir(path.join(root, "src", "deep"), { recursive: true });
    await fs.mkdir(path.join(root, "shared"));
    await fs.mkdir(path.join(scratch, "outside", "folder"), { recursive: true });
    await fs.writeFile(path.join(root, "shared", "kept.ts"), "");
    await fs.writeFile(path.join(scratch, "outside", "secret.ts"), "");
    await fs.symlink(path.join("..", "..", "shared", "kept.ts"), path.join(root, "src", "deep", "inside.ts"));
    await fs.symlink(path.join("..", "..", "shared"), path.join(root, "src", "deep", "inside-folder"));
    await fs.symlink(path.join("..", "..", "..", "outside", "secret.ts"), path.join(root, "src", "deep", "outside.ts"));
    await fs.symlink(path.join("..", "..", "..", "outside", "folder"), path.join(root, "src", "deep", "outside-folder"));
    await fs.symlink("nowhere.ts", path.join(root, "src", "deep", "dangling.ts"));
  });

  afterAll(async () => {
    await fs.rm(scratch, { recursive: true, force: true });
  });

  it("follows a link that stays inside the folder a walk began at, and leaves one that leads out unlisted and remembered", async () => {
    // A walk lists its top folder first.
    expect(await listFolderEntries(root)).toEqual({ files: [], folders: ["shared", "src"] });
    const deepEntries = await listFolderEntries(path.join(root, "src", "deep"));
    expect(deepEntries.files).toEqual(["inside.ts"]);
    expect(deepEntries.folders).toEqual([]);
    expect(deepEntries.linkedFolders).toEqual(["inside-folder"]);
    expect({ ...deepEntries.linkTargets }).toEqual({
      "inside.ts": path.join(root, "shared", "kept.ts"),
      "inside-folder": path.join(root, "shared")
    });
    expect(linksNotFollowed().map((link) => path.relative(root, link)).sort()).toEqual([path.join("src", "deep", "outside-folder"), path.join("src", "deep", "outside.ts")]);
    // Listed again, a link is remembered once.
    await listFolderEntries(path.join(root, "src", "deep"));
    expect(linksNotFollowed()).toHaveLength(2);
  });

  it("takes a folder listed with nothing above it for the folder being scanned", async () => {
    const alone = path.join(scratch, "alone");
    await fs.mkdir(path.join(alone, "inner"), { recursive: true });
    await fs.mkdir(path.join(scratch, "beside"));
    await fs.writeFile(path.join(scratch, "beside", "b.ts"), "");
    await fs.symlink(path.join("..", "..", "beside", "b.ts"), path.join(alone, "inner", "b.ts"));
    // `inner` is listed with no folder above it listed before: it is where this walk began, and `beside` is outside it.
    expect(await listFolderEntries(path.join(alone, "inner"))).toEqual({ files: [], folders: [] });
    expect(linksNotFollowed().map((link) => path.relative(scratch, link))).toContain(path.join("alone", "inner", "b.ts"));
  });

  it("omits symlinked .git files and directories without following them", async () => {
    const sub = path.join(root, "sub-sym-file");
    const subDir = path.join(root, "sub-sym-dir");
    await fs.mkdir(sub);
    await fs.mkdir(subDir);
    await fs.writeFile(path.join(sub, "a.ts"), "");
    await fs.writeFile(path.join(subDir, "b.ts"), "");
    await fs.symlink(path.join("..", "shared", "kept.ts"), path.join(sub, ".git"));
    await fs.symlink(path.join("..", "shared"), path.join(subDir, ".git"));
    expect(await listFolderEntries(sub)).toEqual({ files: ["a.ts"], folders: [] });
    expect(await listFolderEntries(subDir)).toEqual({ files: ["b.ts"], folders: [] });
  });
});
