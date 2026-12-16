import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { realPathWithin } from "./graphFiles";

/**
 * Where a path really is, when that is inside a folder: the one question by which a scan, a board, a document and a
 * history are each read only from inside the workspace. The reads themselves are held whole, over invented
 * workspaces, in `tests/integration/live-docs/published-copy.test.ts`.
 */

const scratch = mkdtempSync(path.join(os.tmpdir(), "real-path-within-"));
afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});

describe.skipIf(process.platform === "win32")("a path's real place, when it is inside a folder", () => {
  const workspace = path.join(scratch, "workspace");
  const elsewhere = path.join(scratch, "elsewhere");
  mkdirSync(path.join(workspace, "inner"), { recursive: true });
  mkdirSync(path.join(elsewhere, "deep"), { recursive: true });
  writeFileSync(path.join(workspace, "inner", "a.txt"), "inside\n");
  writeFileSync(path.join(elsewhere, "deep", "b.txt"), "outside\n");
  symlinkSync(path.join(workspace, "inner"), path.join(workspace, "alias"));
  symlinkSync(path.join(elsewhere, "deep"), path.join(workspace, "out"));
  symlinkSync(path.join(elsewhere, "deep", "b.txt"), path.join(workspace, "inner", "out.txt"));
  // The folder itself reached by another name.
  symlinkSync(workspace, path.join(scratch, "by-another-name"));
  // A sibling whose name only begins as the folder's does.
  mkdirSync(path.join(scratch, "workspace-other"));
  symlinkSync(path.join(scratch, "workspace-other"), path.join(workspace, "sibling"));

  it("is given for a file, a folder, a link that stays inside, and the folder itself by another name", async () => {
    const real = realpathSync(workspace);
    expect(await realPathWithin(workspace, path.join(workspace, "inner", "a.txt"))).toBe(path.join(real, "inner", "a.txt"));
    expect(await realPathWithin(workspace, path.join(workspace, "alias", "a.txt"))).toBe(path.join(real, "inner", "a.txt"));
    expect(await realPathWithin(workspace, workspace)).toBe(real);
    expect(await realPathWithin(path.join(scratch, "by-another-name"), path.join(scratch, "by-another-name", "inner"))).toBe(path.join(real, "inner"));
  });

  it("is not given for a link that leads out, by a folder or a file, nor for a neighbour whose name begins the same", async () => {
    expect(await realPathWithin(workspace, path.join(workspace, "out"))).toBeUndefined();
    expect(await realPathWithin(workspace, path.join(workspace, "out", "b.txt"))).toBeUndefined();
    expect(await realPathWithin(workspace, path.join(workspace, "inner", "out.txt"))).toBeUndefined();
    expect(await realPathWithin(workspace, path.join(workspace, "sibling"))).toBeUndefined();
    expect(await realPathWithin(workspace, path.join(workspace, "..", "elsewhere"))).toBeUndefined();
  });

  it("throws what the disk throws for a path that leads nowhere", async () => {
    await expect(realPathWithin(workspace, path.join(workspace, "missing.txt"))).rejects.toMatchObject({ code: "ENOENT" });
  });
});
