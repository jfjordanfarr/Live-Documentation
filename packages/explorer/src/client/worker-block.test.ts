import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { afterEach, describe, expect, it } from "vitest";

import type { FileHost } from "@live-documentation/engine/tooling/workspaceFiles";

import { answerFrom } from "./scan-worker";
import { createPageGrammars } from "./scanner-ui";
import {
  BLOCK_REFUSED,
  BlockRefusedError,
  checkedBlock,
  grammarBlockKey,
  SCAN_WORKER_ELEMENT_ID,
  sha256Base64,
  unpackedBlock,
  verifiedWorkerScript,
  verifyAllBlocks,
  vouchForBlocks,
  WORKER_BLOCK
} from "./worker-block";

/** A minimal document holding the worker block and any grammar blocks by `data-grammar` key. */
function pageWith(
  workerText: string | undefined,
  grammars: Record<string, string | undefined> = {}
): Pick<Document, "getElementById" | "querySelector"> {
  return {
    getElementById: (id: string) =>
      id === SCAN_WORKER_ELEMENT_ID && workerText !== undefined ? ({ textContent: workerText } as HTMLElement) : null,
    querySelector: (<E extends Element = Element>(selector: string): E | null => {
      const match = /data-grammar="([^"]+)"/u.exec(selector);
      if (!match) return null;
      const key = match[1].replace(/\\(.)/gu, "$1");
      const text = Object.hasOwn(grammars, key) ? grammars[key] : undefined;
      return text !== undefined ? ({ textContent: text } as unknown as E) : null;
    }) as Document["querySelector"]
  };
}

const packText = (text: string): string => gzipSync(Buffer.from(text, "utf8")).toString("base64");
const hashOf = (text: string): string => createHash("sha256").update(text, "utf8").digest("base64");

describe("the scan's worker and grammar blocks, checked before they are run", () => {
  const script = "self.onmessage = () => '<!-- <script></script> café ✓';";
  const packedWorker = packText(script);
  const workerHash = hashOf(packedWorker);

  const grammarBytes = new Uint8Array([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]);
  const packedGrammar = gzipSync(grammarBytes).toString("base64");
  const grammarHash = hashOf(packedGrammar);

  afterEach(() => {
    vouchForBlocks({});
  });

  it("hashes as the build does, over the text's UTF-8 bytes", async () => {
    expect(await sha256Base64(script)).toBe(hashOf(script));
    expect(await sha256Base64(packedWorker)).toBe(workerHash);
  });

  it("verifies and unpacks the worker block and grammar blocks when they match the build", async () => {
    vouchForBlocks({ [WORKER_BLOCK]: workerHash, [grammarBlockKey("c-sharp")]: grammarHash });
    expect(await verifiedWorkerScript(pageWith(packedWorker, { "c-sharp": packedGrammar }))).toBe(script);
    const unpacked = await unpackedBlock(await checkedBlock(grammarBlockKey("c-sharp"), packedGrammar));
    expect([...unpacked]).toEqual([...grammarBytes]);
  });

  it("refuses with BlockRefusedError when any worker or grammar block is tampered, missing, empty, or unvouched", async () => {
    vouchForBlocks({ [WORKER_BLOCK]: workerHash, [grammarBlockKey("c-sharp")]: grammarHash });
    const flipped = `${packedWorker.slice(0, -1)}${packedWorker.endsWith("A") ? "B" : "A"}`;
    const flippedGrammar = `${packedGrammar.slice(0, -1)}${packedGrammar.endsWith("A") ? "B" : "A"}`;

    await expect(verifiedWorkerScript(pageWith(flipped, { "c-sharp": packedGrammar }))).rejects.toThrow(BlockRefusedError);
    await expect(verifiedWorkerScript(pageWith(`${packedWorker} `, { "c-sharp": packedGrammar }))).rejects.toThrow(BLOCK_REFUSED);
    await expect(verifiedWorkerScript(pageWith(undefined, { "c-sharp": packedGrammar }))).rejects.toThrow(BlockRefusedError);
    await expect(verifiedWorkerScript(pageWith("", { "c-sharp": packedGrammar }))).rejects.toThrow(BlockRefusedError);

    // Upfront verification catches a tampered or deleted grammar block even before that language is needed.
    await expect(verifyAllBlocks(pageWith(packedWorker, { "c-sharp": flippedGrammar }))).rejects.toThrow(BlockRefusedError);
    await expect(verifyAllBlocks(pageWith(packedWorker, {}))).rejects.toThrow(BlockRefusedError);

    // Grammar keys live in their own namespace: asking for a grammar named "worker" must never match the worker hash.
    await expect(checkedBlock(grammarBlockKey("worker"), packedWorker)).rejects.toThrow(BlockRefusedError);
    await expect(checkedBlock(grammarBlockKey("c-sharp"), undefined)).rejects.toThrow(BlockRefusedError);
    await expect(checkedBlock(grammarBlockKey("c-sharp"), "")).rejects.toThrow(BlockRefusedError);
    await expect(checkedBlock(grammarBlockKey("unknown"), packedGrammar)).rejects.toThrow(BlockRefusedError);
    await expect(checkedBlock("toString", packedGrammar)).rejects.toThrow(BlockRefusedError);
    await expect(checkedBlock("constructor", packedGrammar)).rejects.toThrow(BlockRefusedError);
    await expect(checkedBlock("__proto__", packedGrammar)).rejects.toThrow(BlockRefusedError);

    vouchForBlocks({ [WORKER_BLOCK]: "" });
    await expect(verifiedWorkerScript(pageWith(packedWorker))).rejects.toThrow(BlockRefusedError);

    vouchForBlocks({ [WORKER_BLOCK]: hashOf("") });
    await expect(verifiedWorkerScript(pageWith(""))).rejects.toThrow(BlockRefusedError);

    vouchForBlocks({});
    await expect(verifiedWorkerScript(pageWith(packedWorker))).rejects.toThrow(BlockRefusedError);
  });

  it("evicts rejected grammar promises in createPageGrammars and rethrows BlockRefusedError from answerFrom", async () => {
    const doc = pageWith(packedWorker, { "c-sharp": packedGrammar }) as unknown as Document;
    const grammars = createPageGrammars(doc);

    // First call before vouchForBlocks rejects with BlockRefusedError and must NOT poison the cache.
    await expect(grammars.grammar("c-sharp")).rejects.toThrow(BlockRefusedError);

    // answerFrom must rethrow BlockRefusedError so the page aborts the scan instead of silently dropping files.
    const host: FileHost = {
      entries: async () => ({ files: [], folders: [] }),
      read: async () => {
        throw Object.assign(new Error("ENOENT"), { code: "ENOENT" });
      },
      head: async () => new Uint8Array(),
      grammars
    };
    await expect(answerFrom(host, { kind: "ask", id: 1, op: "grammar", name: "c-sharp" })).rejects.toThrow(BlockRefusedError);
    // Normal file errors are still carried across to the worker.
    const fileErr = await answerFrom(host, { kind: "ask", id: 2, op: "read", path: "/ws/missing.ts" });
    expect(fileErr.ok).toBe(false);

    // Once vouched, the previously rejected grammar key succeeds cleanly (cache was not poisoned).
    vouchForBlocks({ [WORKER_BLOCK]: workerHash, [grammarBlockKey("c-sharp")]: grammarHash });
    const bytes = await grammars.grammar("c-sharp");
    expect([...bytes]).toEqual([...grammarBytes]);
  });

  it("verifies and refuses tampered blocks identically when crypto.subtle is unavailable", async () => {
    const originalCrypto = Object.getOwnPropertyDescriptor(globalThis, "crypto");
    Object.defineProperty(globalThis, "crypto", { value: { subtle: undefined }, configurable: true, writable: true });
    try {
      vouchForBlocks({ [WORKER_BLOCK]: workerHash, [grammarBlockKey("c-sharp")]: grammarHash });
      expect(await sha256Base64(script)).toBe(hashOf(script));
      expect(await checkedBlock(WORKER_BLOCK, packedWorker)).toBe(packedWorker);
      expect(await checkedBlock(grammarBlockKey("c-sharp"), packedGrammar)).toBe(packedGrammar);

      const tampered = `${packedWorker.slice(0, -1)}${packedWorker.endsWith("A") ? "B" : "A"}`;
      await expect(checkedBlock(WORKER_BLOCK, tampered)).rejects.toThrow(BlockRefusedError);
      await expect(checkedBlock(grammarBlockKey("c-sharp"), `${packedGrammar} `)).rejects.toThrow(BlockRefusedError);
    } finally {
      if (originalCrypto) Object.defineProperty(globalThis, "crypto", originalCrypto);
      else Reflect.deleteProperty(globalThis, "crypto");
    }
  });
});
