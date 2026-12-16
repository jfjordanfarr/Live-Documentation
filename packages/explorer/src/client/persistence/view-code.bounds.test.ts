import lz from "lz-string";
import { describe, expect, it } from "vitest";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "./compressed-url-state";
import { isValidCompressedSnapshot, MAX_VIEW_STATE_CHARACTERS, readCompressedPayload, unpacksWithin } from "./view-code";

/**
 * A pasted code or an address is a stranger's text, and its packing lets a few thousand characters name tens of
 * millions. The length a code would unpack to is worked out before it is unpacked; these hold that working-out to the
 * library it stands in front of, and hold the refusal.
 */

const pack = (text: string): string => lz.compressToEncodedURIComponent(text);

/** A small generator with a fixed seed, so that a failure names the same input every time. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

describe("the length a packed view would unpack to", () => {
  it("is the library's own, to the character, for text of every kind", () => {
    const next = seeded(20261216);
    const texts = [
      "a",
      "ab",
      "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      JSON.stringify({ v: 3, view: "map", pins: ["src/a.ts", "src/b.ts", "src/a.ts#Widget"] }),
      "payments été 中文 😀 \u0000 end",
      ...Array.from({ length: 60 }, (_, index) => Array.from({ length: 1 + Math.floor(next() * 400) }, () => String.fromCharCode(index % 3 === 0 ? 97 + Math.floor(next() * 4) : Math.floor(next() * 0x3000))).join(""))
    ];
    for (const text of texts) {
      const packed = pack(text);
      expect(lz.decompressFromEncodedURIComponent(packed)).toBe(text);
      expect(unpacksWithin(packed, text.length), JSON.stringify(text.slice(0, 40))).toBe(true);
      expect(unpacksWithin(packed, text.length - 1), JSON.stringify(text.slice(0, 40))).toBe(false);
    }
    expect(unpacksWithin(pack(""), 0)).toBe(true);
    expect(unpacksWithin("", 0)).toBe(true);
  });

  it("agrees with the library on arbitrary text in the packing's alphabet, and never fails on it", () => {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-$";
    const next = seeded(7);
    let compared = 0;
    for (let sample = 0; sample < 4000; sample += 1) {
      const text = Array.from({ length: 1 + Math.floor(next() * 48) }, () => alphabet[Math.floor(next() * alphabet.length)]).join("");
      // The fourth first value (both leading bits set): no packer writes it, and it is refused whatever the library
      // makes of it. The alphabet's sixty-fifth character reads as its first, having no bit among the six.
      if ((alphabet.indexOf(text[0]) & 48) === 48) {
        expect(unpacksWithin(text, MAX_VIEW_STATE_CHARACTERS), text).toBe(false);
        continue;
      }
      let unpacked: string | null;
      try {
        unpacked = lz.decompressFromEncodedURIComponent(text);
      } catch {
        unpacked = null;
      }
      if (unpacked === null || unpacked === "") {
        expect(() => unpacksWithin(text, MAX_VIEW_STATE_CHARACTERS), text).not.toThrow();
        continue;
      }
      compared += 1;
      expect(unpacksWithin(text, unpacked.length), text).toBe(true);
      expect(unpacksWithin(text, unpacked.length - 1), text).toBe(false);
    }
    // The comparison is made, not skipped.
    expect(compared).toBeGreaterThan(100);
  });
});

describe("a view that would unpack past the limit", () => {
  it("is refused before it is unpacked, whether it is noise or a well-formed view around a long string", () => {
    const long = MAX_VIEW_STATE_CHARACTERS * 2;
    for (const text of ["a".repeat(long), JSON.stringify({ v: 3, padding: "a".repeat(long) })]) {
      const packed = pack(text);
      // A few thousand characters name two million.
      expect(packed.length).toBeLessThan(8_000);
      const began = performance.now();
      expect(unpacksWithin(packed, MAX_VIEW_STATE_CHARACTERS)).toBe(false);
      expect(readCompressedPayload(packed)).toBeNull();
      expect(isValidCompressedSnapshot(packed)).toBe(false);
      expect(performance.now() - began).toBeLessThan(2_000);
    }
  }, 30_000);

  it("while a view of five hundred pinned files and their opened folders is read as before", () => {
    const files = Array.from({ length: 500 }, (_, index) => `packages/explorer/src/client/views/localView/folder-${index % 37}/module-${index}.ts`);
    const snapshot = {
      ...DEFAULT_SNAPSHOT,
      view: "map",
      pinSet: { ...DEFAULT_SNAPSHOT.pinSet, entries: files.map((nodeId) => ({ nodeId, symbol: "*" })) },
      openDirectories: new Set(files.map((file) => file.slice(0, file.lastIndexOf("/"))))
    } as typeof DEFAULT_SNAPSHOT;
    const packed = compressSnapshot(snapshot);
    expect(isValidCompressedSnapshot(packed)).toBe(true);
    expect(readCompressedPayload(packed)).not.toBeNull();
  });
});
