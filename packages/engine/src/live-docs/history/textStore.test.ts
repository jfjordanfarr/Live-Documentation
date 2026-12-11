import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { textHash } from "./summary";
import { putTexts, readText, textPath } from "./textStore";

let store: string;

beforeEach(async () => {
  store = await fs.mkdtemp(path.join(os.tmpdir(), "history-texts-"));
});

afterEach(async () => {
  vi.restoreAllMocks();
  await fs.rm(store, { recursive: true, force: true });
});

describe("the text store", () => {
  it("keeps each text once under the hash of its content, and reads it back", async () => {
    const texts = new Map(["### Purpose\nOne.", "### Purpose\nTwo, with an é."].map((text) => [textHash(text), text]));
    expect(await putTexts(store, texts)).toBe(2);
    expect(await putTexts(store, texts)).toBe(0);
    for (const [hash, text] of texts) {
      expect(await readText(store, hash)).toBe(text);
      expect(textPath(store, hash)).toBe(path.join(store, hash.slice(0, 2), hash));
    }
    const folders = await fs.readdir(store);
    expect(folders.every((folder) => /^[0-9a-f]{2}$/u.test(folder))).toBe(true);
  });

  it("refuses a text given under a hash that is not its own", async () => {
    await expect(putTexts(store, new Map([[textHash("one"), "two"]]))).rejects.toThrow("is not the text of that hash");
  });

  it("refuses a stored text that has been changed on disk", async () => {
    const hash = textHash("that day's words");
    await putTexts(store, new Map([[hash, "that day's words"]]));
    await fs.writeFile(textPath(store, hash), "other words", "utf8");
    await expect(readText(store, hash)).rejects.toThrow("is not the text of that hash");
  });

  it("refuses a name that is not a hash, so that no read leaves the store", () => {
    expect(() => textPath(store, "../../etc/passwd")).toThrow("is not the name of a text");
  });

  it("accepts a concurrent NTFS rename collision when the target already holds the exact text, and cleans up its .partial file", async () => {
    const text = "### Purpose\nPublished concurrently by another worker.";
    const hash = textHash(text);
    const target = textPath(store, hash);
    const realRename = fs.rename.bind(fs);
    vi.spyOn(fs, "rename").mockImplementationOnce(async (_from, to) => {
      // Simulate another worker winning the rename right before our MoveFileExW throws EPERM on Windows.
      await fs.writeFile(to as string, text, "utf8");
      throw Object.assign(new Error(`EPERM: operation not permitted, rename -> ${String(to)}`), { code: "EPERM" });
    });

    expect(await putTexts(store, new Map([[hash, text]]))).toBe(0);
    expect(await readText(store, hash)).toBe(text);
    expect(await fs.readdir(path.dirname(target))).toEqual([hash]);
    expect(realRename).toBeTypeOf("function");
  });

  it("retries transient NTFS rename errors (EBUSY/EPERM) until the rename succeeds", async () => {
    const text = "### Purpose\nTransient lock clears on retry.";
    const hash = textHash(text);
    const target = textPath(store, hash);
    const realRename = fs.rename.bind(fs);
    let calls = 0;
    vi.spyOn(fs, "rename").mockImplementation(async (from, to) => {
      calls += 1;
      if (calls === 1) throw Object.assign(new Error("EBUSY: resource busy or locked"), { code: "EBUSY" });
      if (calls === 2) throw Object.assign(new Error("EPERM: operation not permitted"), { code: "EPERM" });
      return realRename(from, to);
    });

    expect(await putTexts(store, new Map([[hash, text]]))).toBe(1);
    expect(calls).toBe(3);
    expect(await readText(store, hash)).toBe(text);
    expect(await fs.readdir(path.dirname(target))).toEqual([hash]);
  });

  it("still rejects and cleans up its .partial file when rename keeps failing and the target holds mismatched content", async () => {
    const text = "### Purpose\nExpected text.";
    const hash = textHash(text);
    const target = textPath(store, hash);
    vi.spyOn(fs, "rename").mockImplementation(async (_from, to) => {
      // Target has corrupted bytes, so the caller must NOT treat the collision as already stored.
      await fs.writeFile(to as string, "corrupted bytes", "utf8");
      throw Object.assign(new Error("EPERM: operation not permitted"), { code: "EPERM" });
    });

    await expect(putTexts(store, new Map([[hash, text]]))).rejects.toMatchObject({ code: "EPERM" });
    expect(await fs.readdir(path.dirname(target))).toEqual([hash]);
  });
});
