import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import { SCAN_WORKER_ELEMENT_ID, sha256Base64, verifiedWorkerScript, WORKER_REFUSED } from "./worker-block";

/** A document holding the worker's block with `text`, or no block. */
const pageWith = (text: string | undefined): Pick<Document, "getElementById"> => ({
  getElementById: (id: string) => (id === SCAN_WORKER_ELEMENT_ID && text !== undefined ? ({ textContent: text } as HTMLElement) : null)
});

describe("the scan's worker script, checked before it is run", () => {
  const script = "self.onmessage = () => undefined; // a worker, café ✓";
  const built = createHash("sha256").update(script, "utf8").digest("base64");

  it("hashes as the build does, over the text's UTF-8 bytes", async () => {
    expect(await sha256Base64(script)).toBe(built);
  });

  it("gives the block's script when it is the one the page was built with", async () => {
    expect(await verifiedWorkerScript(built, pageWith(script))).toBe(script);
  });

  it("refuses, in words, a block changed by one character, a missing block, an empty one, and a page that carries no hash", async () => {
    await expect(verifiedWorkerScript(built, pageWith(`${script} `))).rejects.toThrow(WORKER_REFUSED);
    await expect(verifiedWorkerScript(built, pageWith(undefined))).rejects.toThrow(WORKER_REFUSED);
    await expect(verifiedWorkerScript(createHash("sha256").update("", "utf8").digest("base64"), pageWith(""))).rejects.toThrow(WORKER_REFUSED);
    await expect(verifiedWorkerScript("", pageWith(script))).rejects.toThrow(WORKER_REFUSED);
  });
});
