/** Tests for the shared pure TypeScript SHA-256 implementation and WebCrypto fallback in `@live-documentation/stored-form`. */
import { createHash } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";

import { createWriter, readScan, sha256, sha256Bytes, sha256Hex } from "../src/storedForm.ts";

const originalCrypto = Object.getOwnPropertyDescriptor(globalThis, "crypto");

function stubGlobalCrypto(value: unknown): void {
  Object.defineProperty(globalThis, "crypto", {
    value,
    configurable: true,
    writable: true
  });
}

function nodeSha256(bytes: Uint8Array): { bytes: Uint8Array; hex: string } {
  const digest = createHash("sha256").update(bytes).digest();
  return { bytes: new Uint8Array(digest.buffer, digest.byteOffset, digest.byteLength), hex: digest.toString("hex") };
}

function patternBytes(length: number): Uint8Array {
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i += 1) {
    out[i] = (i * 131 + (i >>> 8) * 17 + 29) & 0xff;
  }
  return out;
}

describe("shared SHA-256 and pure-TS fallback", () => {
  afterEach(() => {
    if (originalCrypto) {
      Object.defineProperty(globalThis, "crypto", originalCrypto);
    } else {
      Reflect.deleteProperty(globalThis, "crypto");
    }
  });

  const cases: Array<[string, Uint8Array]> = [
    ["empty", new Uint8Array(0)],
    ["ASCII", new TextEncoder().encode("abc")],
    ["UTF-8", new TextEncoder().encode("café — live docs ✓")],
    ["55 bytes (single padded block)", patternBytes(55)],
    ["56 bytes (spills length to second block)", patternBytes(56)],
    ["63 bytes", patternBytes(63)],
    ["64 bytes (exact block)", patternBytes(64)],
    ["65 bytes (one past block)", patternBytes(65)],
    ["119 bytes", patternBytes(119)],
    ["120 bytes", patternBytes(120)],
    ["128 bytes", patternBytes(128)],
    ["nonzero byteOffset slice", patternBytes(200).subarray(37, 37 + 131)],
    ["1 MiB payload", patternBytes(1024 * 1024)]
  ];

  it("matches node:crypto across empty, ASCII, UTF-8, block boundaries, slices, and 1 MiB inputs", async () => {
    for (const [label, input] of cases) {
      const expected = nodeSha256(input);
      expect(sha256Hex(input), `hex ${label}`).toBe(expected.hex);
      expect([...sha256Bytes(input)], `bytes ${label}`).toEqual([...expected.bytes]);
      expect([...(await sha256(input))], `async default ${label}`).toEqual([...expected.bytes]);
    }
  });

  it("falls back to pure TypeScript when crypto.subtle or globalThis.crypto is undefined", async () => {
    for (const stub of [{ subtle: undefined }, undefined] as const) {
      stubGlobalCrypto(stub);
      for (const [label, input] of cases) {
        const expected = nodeSha256(input);
        expect([...(await sha256(input))], `${String(stub)} ${label}`).toEqual([...expected.bytes]);
      }
    }
  });

  it("round-trips a scan archive with crypto.subtle absent and refuses tampered bytes", async () => {
    const build = async (): Promise<Uint8Array> => {
      const writer = createWriter({ root: "", scanner: "test 0.0.0", leftOut: [] });
      await writer.add({
        codePath: "src/index.ts",
        entries: [],
        authored: "",
        symbols: [],
        dependencies: []
      });
      return writer.finish();
    };

    const withWebCrypto = await build();
    stubGlobalCrypto({ subtle: undefined });
    const withoutSubtle = await build();

    const parsedWith = await readScan(withWebCrypto);
    const parsedWithout = await readScan(withoutSubtle);
    expect(parsedWith.ok).toBe(true);
    expect(parsedWithout.ok).toBe(true);
    if (parsedWith.ok && parsedWithout.ok) {
      expect(parsedWithout.value.name).toBe(parsedWith.value.name);
      expect(parsedWithout.value.files.map((file) => file.codePath)).toEqual(["src/index.ts"]);
    }

    const tampered = withoutSubtle.slice();
    tampered[tampered.length - 1] ^= 0xff;
    const bad = await readScan(tampered);
    expect(bad.ok).toBe(false);
  });
});
