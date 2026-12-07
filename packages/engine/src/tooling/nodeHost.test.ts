import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { NODE_FILE_HOST, readFileSize } from "./nodeHost";

describe("nodeHost readFileSize", () => {
  let root: string;

  beforeAll(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), "live-docs-node-host-"));
    await fs.writeFile(path.join(root, "empty.bin"), new Uint8Array(0));
    await fs.writeFile(path.join(root, "payload.dll"), new Uint8Array(12_345));
    await fs.symlink(path.join(root, "payload.dll"), path.join(root, "link.dll"));
  });

  afterAll(async () => {
    if (root) await fs.rm(root, { recursive: true, force: true });
  });

  it("reads exact byte sizes via fs.stat for empty files, binaries, and symlinks without reading contents", async () => {
    expect(await readFileSize(path.join(root, "empty.bin"))).toBe(0);
    expect(await readFileSize(path.join(root, "payload.dll"))).toBe(12_345);
    expect(await readFileSize(path.join(root, "link.dll"))).toBe(12_345);
    expect(await NODE_FILE_HOST.size?.(path.join(root, "payload.dll"))).toBe(12_345);
  });

  it("propagates ENOENT for missing files", async () => {
    await expect(readFileSize(path.join(root, "missing.dll"))).rejects.toMatchObject({ code: "ENOENT" });
  });
});
