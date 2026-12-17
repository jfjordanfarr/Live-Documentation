/**
 * Security boundary proofs for Link Format 4 parsing, decompression bounds, single-gate resolution,
 * outgoing link summaries, retired settings, and scan-tag neutrality.
 */
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from "lz-string";
import { describe, expect, it } from "vitest";

import {
  formatAddress,
  formatHeld,
  MAX_ADDRESS_LENGTH,
  type AddressFile,
  type AddressGround,
  type ReferenceEdge
} from "@live-documentation/engine/live-docs/address";

import { applyLayoutSettings } from "../layout-presets";
import {
  LINK_FORMAT,
  MAX_LINK_NAMES,
  MAX_LINK_SETTINGS,
  MAX_SETTING_NAME,
  packLink,
  readLinkText,
  type Format4Payload
} from "./link-format";
import { resolveLink, type LinkGround } from "./link-resolve";
import { formatLinkSummary, SHOW_AUTHORS_LABEL, summarizeLinkCode, summarizeLinkPayload } from "./link-summary";
import { changedFromDefaults, getDefaultFilters, getDefaultTuning } from "./local-storage";
import { MAX_VIEW_STATE_CHARACTERS, unpacksWithin } from "./lz-bound";
import { createOwnSettings, type Settings } from "./own-settings";
import {
  extractCompressedFromInput,
  isValidCompressedSnapshot,
  readCompressedPayload,
  readLocationParam
} from "./view-code";

type TestFile = AddressFile & { edges: ReferenceEdge[] };

const packRaw = (json: string): string => compressToEncodedURIComponent(json);
const packJson = (value: unknown): string => packRaw(JSON.stringify(value));

const LZ_URI_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-$";

/**
 * Constructs a valid `lz-string` URI-encoded stream that decompresses to `(steps + 1) * (steps + 2) / 2`
 * repetitions of `"a"`, in O(steps) time without allocating the unpacked string.
 */
function makeRepeatedABomb(steps: number): { packed: string; unpackedLength: number } {
  const out: string[] = [];
  let bits = 0;
  let count = 0;
  const pushBit = (bit: number): void => {
    bits = (bits << 1) | bit;
    count += 1;
    if (count === 6) {
      out.push(LZ_URI_ALPHABET[bits]);
      bits = 0;
      count = 0;
    }
  };
  const writeBits = (value: number, width: number): void => {
    for (let i = 0; i < width; i += 1) {
      pushBit((value >>> i) & 1);
    }
  };

  // First symbol: 8-bit literal 'a' (code point 97).
  writeBits(0, 2);
  writeBits(97, 8);

  let nextCode = 4;
  let enlargeIn = 4;
  let bitCount = 3;
  for (let i = 0; i < steps; i += 1) {
    // Emit the KwKwK code (`nextCode`), growing each decoded chunk by +1 character.
    writeBits(nextCode, bitCount);
    nextCode += 1;
    enlargeIn -= 1;
    if (enlargeIn === 0) {
      enlargeIn = 2 ** bitCount;
      bitCount += 1;
    }
  }
  // End-of-stream marker (code 2), padded to the next 6-bit boundary.
  writeBits(2, bitCount);
  if (count > 0) {
    out.push(LZ_URI_ALPHABET[bits << (6 - count)]);
  }
  return {
    packed: out.join(""),
    unpackedLength: ((steps + 1) * (steps + 2)) / 2
  };
}

function makeTestGround(): LinkGround {
  const files: Record<string, TestFile> = {
    "src/Orders.cs": {
      codePath: "src/Orders.cs",
      symbols: [
        {
          name: "Post",
          slug: "symbol-post",
          kind: "method",
          owner: "OrdersController",
          reducedParameters: "(int)",
          flags: [],
          references: [],
          sections: []
        },
        {
          name: "Duplicate",
          slug: "symbol-dup-1",
          kind: "method",
          flags: [],
          references: [],
          sections: []
        },
        {
          name: "Duplicate",
          slug: "symbol-dup-2",
          kind: "method",
          flags: [],
          references: [],
          sections: []
        }
      ],
      edges: [
        { kind: "import", label: "Ledger", to: "src/Ledger.cs", from: "symbol-post", toSymbol: "symbol-record" }
      ]
    },
    "src/Ledger.cs": {
      codePath: "src/Ledger.cs",
      symbols: [
        {
          name: "Record",
          slug: "symbol-record",
          kind: "method",
          flags: [],
          references: [],
          sections: []
        }
      ],
      edges: []
    },
    "src/a#b.ts": {
      codePath: "src/a#b.ts",
      symbols: [
        {
          name: "Run",
          slug: "symbol-run",
          kind: "function",
          flags: [],
          references: [],
          sections: []
        }
      ],
      edges: []
    }
  };

  const scan: AddressGround = {
    files,
    board: {
      system: new Set(["Gateway"]),
      door: new Set(["Gateway.POST api/orders"]),
      region: new Set(["Core"])
    },
    documents: new Set(["docs/notes.md"])
  };

  return {
    scan,
    scanHash: "a1b2c3d4",
    commits: ["1111111aaaaaaa", "2222222bbbbbbb"],
    sections: (doc) => (doc === "docs/notes.md" ? new Set(["overview"]) : undefined)
  };
}

describe("hostile links and format 4 security boundaries", () => {
  // 1. Format 3 on ?s= and #s= refused whole with one line echoing nothing of the link.
  it("refuses format 3 whole on ?s= and #s= with one line echoing nothing of the link", () => {
    const sentinel = "SECRET_CLIENT_ACME_V3_9941";
    const v3Packed = packJson({
      v: 3,
      view: "local",
      node: `${sentinel}/Orders.cs`,
      pins: [`${sentinel}/Ledger.cs`]
    });

    const fromQuery = readLocationParam({ search: `?s=${v3Packed}`, hash: "" }, "s");
    const fromHash = readLocationParam({ search: "", hash: `#s=${v3Packed}` }, "s");
    const fromHashQuery = readLocationParam({ search: "", hash: `#?s=${v3Packed}` }, "s");
    expect(fromQuery).toBe(v3Packed);
    expect(fromHash).toBe(v3Packed);
    expect(fromHashQuery).toBe(v3Packed);

    const expectedRefusal = {
      ok: false as const,
      why: "another format" as const,
      format: 3,
      line: `This link is in format 3. This version reads format ${LINK_FORMAT}.`
    };

    for (const packed of [fromQuery!, fromHash!, fromHashQuery!]) {
      const reading = readLinkText(packed);
      expect(reading).toEqual(expectedRefusal);
      expect(reading.ok).toBe(false);
      if (!reading.ok) {
        expect(reading.line).not.toMatch(/[\r\n]/u);
        expect(reading.line).not.toContain(sentinel);
        expect(reading.line).not.toContain(v3Packed.slice(0, 8));
      }
      expect(readCompressedPayload(packed)).toBeNull();
      expect(isValidCompressedSnapshot(packed)).toBe(false);
    }
  });

  // 2. Format 3 pasted as ld:, URL, or bare code refuses with the exact same notice and moves nowhere.
  it("refuses format 3 pasted as ld:, as a URL, or bare with the same one-line notice", () => {
    const sentinel = "SECRET_CLIENT_ACME_PASTE_3318";
    const v3Packed = packJson({
      v: 3,
      view: "local",
      node: `${sentinel}/Orders.cs`
    });
    const expectedRefusal = readLinkText(v3Packed);
    expect(expectedRefusal).toEqual({
      ok: false,
      why: "another format",
      format: 3,
      line: `This link is in format 3. This version reads format ${LINK_FORMAT}.`
    });

    const pastedForms = [
      `ld:${v3Packed}`,
      `LD:${v3Packed}`,
      `https://example.invalid/explorer/?s=${v3Packed}`,
      `https://example.invalid/explorer/#s=${v3Packed}`,
      `/samples/estate/?s=${v3Packed}`,
      `<https://example.invalid/explorer/?s=${v3Packed}>`,
      v3Packed
    ];
    for (const pasted of pastedForms) {
      expect(extractCompressedFromInput(pasted), pasted).toBeNull();
      const rawCandidate = extractCompressedFromInput(pasted, () => true);
      expect(rawCandidate, pasted).toBe(v3Packed);
      expect(readLinkText(rawCandidate!)).toEqual(expectedRefusal);
    }
  });

  // 3. Weird versions refused without printing the version value.
  it("refuses non-integer, negative, out-of-range, and non-numeric versions without printing them", () => {
    const weirdVersions: Array<{ label: string; value: unknown; forbiddenTokens: string[] }> = [
      { label: "string '4'", value: "4", forbiddenTokens: ['"4"'] },
      { label: "string with sentinel", value: "4-LEAK_VER", forbiddenTokens: ["LEAK_VER"] },
      { label: "float 4.5", value: 4.5, forbiddenTokens: ["4.5"] },
      { label: "negative -1", value: -1, forbiddenTokens: ["-1"] },
      { label: "huge 1e9", value: 1e9, forbiddenTokens: ["1000000000", "1e9"] },
      { label: "upper edge 1000", value: 1000, forbiddenTokens: ["1000"] },
      { label: "object", value: { secret: "OBJ_LEAK" }, forbiddenTokens: ["OBJ_LEAK", "object"] },
      { label: "array", value: [4], forbiddenTokens: ["[4]"] },
      { label: "null", value: null, forbiddenTokens: ["null"] },
      { label: "boolean", value: true, forbiddenTokens: ["true"] }
    ];

    for (const { label, value, forbiddenTokens } of weirdVersions) {
      const reading = readLinkText(packJson({ v: value, ask: {}, start: { picture: "cards" } }));
      expect(reading, label).toEqual({
        ok: false,
        why: "another format",
        line: `This link is in a format this version does not read. It reads format ${LINK_FORMAT}.`
      });
      if (!reading.ok) {
        expect(reading.format, label).toBeUndefined();
        for (const token of forbiddenTokens) {
          expect(reading.line, `${label} must not echo ${token}`).not.toContain(token);
        }
      }
    }

    // Small whole-number versions other than 4 report their integer format number cleanly.
    for (const format of [0, 1, 2, 3, 5, 999]) {
      const reading = readLinkText(packJson({ v: format, ask: {}, start: { picture: "cards" } }));
      expect(reading).toEqual({
        ok: false,
        why: "another format",
        format,
        line: `This link is in format ${format}. This version reads format ${LINK_FORMAT}.`
      });
    }
  });

  // 4. Decompression bomb refused before unpacking, in bounded time independent of unpacked size.
  it("refuses a 34-million-character inflation bomb without unpacking and in bounded time", () => {
    // Confirm the O(steps) generator produces a genuine lz-string payload that decompresses to exact length.
    const smallValid = makeRepeatedABomb(20);
    expect(decompressFromEncodedURIComponent(smallValid.packed)).toBe("a".repeat(smallValid.unpackedLength));

    const bomb2M = makeRepeatedABomb(2_000);
    const bomb34M = makeRepeatedABomb(8_246);
    const wrappedBomb2M = packRaw(`{"v":4,"ask":{"subject":"${"a".repeat(MAX_VIEW_STATE_CHARACTERS * 2)}"},"start":{"picture":"cards"}}`);

    expect(bomb2M.unpackedLength).toBeGreaterThan(2_000_000);
    expect(bomb34M.unpackedLength).toBeGreaterThan(34_000_000);
    // ~16,500–17,500 packed characters name 34 million unpacked characters.
    expect(bomb34M.packed.length).toBeLessThan(20_000);
    expect(wrappedBomb2M.length).toBeLessThan(8_000);

    const check2MStart = performance.now();
    expect(unpacksWithin(bomb2M.packed, MAX_VIEW_STATE_CHARACTERS)).toBe(false);
    const ms2M = performance.now() - check2MStart;

    const check34MStart = performance.now();
    expect(unpacksWithin(bomb34M.packed, MAX_VIEW_STATE_CHARACTERS)).toBe(false);
    const reading34M = readLinkText(bomb34M.packed);
    const readingWrapped = readLinkText(wrappedBomb2M);
    const ms34M = performance.now() - check34MStart;

    expect(reading34M).toEqual({ ok: false, why: "too large", line: "This link is too large to read." });
    expect(readingWrapped).toEqual({ ok: false, why: "too large", line: "This link is too large to read." });
    expect(readCompressedPayload(bomb34M.packed)).toBeNull();
    expect(extractCompressedFromInput(`ld:${bomb34M.packed}`)).toBeNull();
    // Bounded time: stopping at MAX_VIEW_STATE_CHARACTERS keeps the 34M check fast and non-proportional to 34M.
    expect(ms34M).toBeLessThan(500);
    expect(ms34M).toBeLessThan(Math.max(ms2M * 10, 100));
  });

  // 5. Deep bracket nesting refused cleanly with one line and zero stack-overflow crash.
  it("refuses deeply nested brackets up to and beyond the parser stack limit with one line", () => {
    const nestedPayloads = [
      `${"[".repeat(500)}${"]".repeat(500)}`,
      `${"[".repeat(25_000)}${"]".repeat(25_000)}`,
      `${'{"a":'.repeat(25_000)}1${"}".repeat(25_000)}`,
      `{"v":4,"ask":{"held":${"[".repeat(500)}${"]".repeat(500)}},"start":{"picture":"cards"}}`,
      `{"v":4,"ask":{"held":${"[".repeat(25_000)}${"]".repeat(25_000)}},"start":{"picture":"cards"}}`
    ];

    for (const raw of nestedPayloads) {
      const packed = packRaw(raw);
      const reading = readLinkText(packed);
      expect(reading.ok).toBe(false);
      if (!reading.ok) {
        expect(reading.line).not.toMatch(/[\r\n]/u);
        expect(reading.line.length).toBeGreaterThan(0);
        expect(reading.line).not.toContain("[[[[");
      }
      expect(readCompressedPayload(packed)).toBeNull();
    }
  });

  // 6. Strict shape: unknown fields outside look.settings, wrong types, bad scan, bad when.
  it("enforces strict format-4 schema, rejecting unknown fields outside look.settings, wrong types, and invalid scan/when", () => {
    const valid = { v: 4, scan: "0123abcd", ask: { subject: "src/Orders.cs", when: "0123abc" }, start: { picture: "cards" } };
    expect(readLinkText(packJson(valid)).ok).toBe(true);

    const malformedPayloads: Array<[string, string]> = [
      ["unknown top-level field", JSON.stringify({ v: 4, extra: 1, ask: {}, start: { picture: "cards" } })],
      ["__proto__ at top level", '{"v":4,"__proto__":{"polluted":1},"ask":{},"start":{"picture":"cards"}}'],
      ["__proto__ inside ask", '{"v":4,"ask":{"__proto__":{"polluted":1}},"start":{"picture":"cards"}}'],
      ["__proto__ inside start", '{"v":4,"ask":{},"start":{"picture":"cards","__proto__":{"polluted":1}}}'],
      ["__proto__ inside look", '{"v":4,"ask":{},"start":{"picture":"cards"},"look":{"__proto__":{"polluted":1}}}'],
      ["unknown field inside ask", JSON.stringify({ v: 4, ask: { rogue: true }, start: { picture: "cards" } })],
      ["unknown field inside start", JSON.stringify({ v: 4, ask: {}, start: { picture: "cards", rogue: 1 } })],
      ["unknown field inside look", JSON.stringify({ v: 4, ask: {}, start: { picture: "cards" }, look: { rogue: true } })],
      ["unknown field inside ask.read", JSON.stringify({ v: 4, ask: { read: { of: "src/Orders.cs", rogue: 1 } }, start: { picture: "cards" } })],
      ["unknown field inside ask.at", JSON.stringify({ v: 4, ask: { held: ["src/Orders.cs"], to: "src/Ledger.cs", at: { step: 0, address: "src/Orders.cs", rogue: 1 } }, start: { picture: "cards" } })],
      ["unknown field inside look.connections", JSON.stringify({ v: 4, ask: {}, start: { picture: "cards" }, look: { connections: { map: true, rogue: false } } })],
      ["number where subject text belongs", JSON.stringify({ v: 4, ask: { subject: 42 }, start: { picture: "cards" } })],
      ["number where held text belongs", JSON.stringify({ v: 4, ask: { held: [123] }, start: { picture: "cards" } })],
      ["string where held list belongs", JSON.stringify({ v: 4, ask: { held: "src/Orders.cs" }, start: { picture: "cards" } })],
      ["number where start.picture belongs", JSON.stringify({ v: 4, ask: {}, start: { picture: 1 } })],
      ["string where ask.group true belongs", JSON.stringify({ v: 4, ask: { group: "yes" }, start: { picture: "cards" } })],
      ["boolean true where look.descriptions false belongs", JSON.stringify({ v: 4, ask: {}, start: { picture: "cards" }, look: { descriptions: true } })],
      ["scan too short (7 hex)", JSON.stringify({ v: 4, scan: "1234567", ask: {}, start: { picture: "cards" } })],
      ["scan too long (9 hex)", JSON.stringify({ v: 4, scan: "123456789", ask: {}, start: { picture: "cards" } })],
      ["scan uppercase hex", JSON.stringify({ v: 4, scan: "DEADBEEF", ask: {}, start: { picture: "cards" } })],
      ["scan non-hex", JSON.stringify({ v: 4, scan: "deadbeeg", ask: {}, start: { picture: "cards" } })],
      ["scan numeric", JSON.stringify({ v: 4, scan: 12345678, ask: {}, start: { picture: "cards" } })],
      ["when too short (6 hex)", JSON.stringify({ v: 4, ask: { when: "abcdef" }, start: { picture: "cards" } })],
      ["when too long (65 hex)", JSON.stringify({ v: 4, ask: { when: "a".repeat(65) }, start: { picture: "cards" } })],
      ["when uppercase hex", JSON.stringify({ v: 4, ask: { when: "ABCDEF0" }, start: { picture: "cards" } })],
      ["when non-hex", JSON.stringify({ v: 4, ask: { when: "abcdefg" }, start: { picture: "cards" } })],
      ["when numeric", JSON.stringify({ v: 4, ask: { when: 1234567 }, start: { picture: "cards" } })]
    ];

    for (const [label, json] of malformedPayloads) {
      const reading = readLinkText(packRaw(json));
      expect(reading.ok, label).toBe(false);
      if (!reading.ok) {
        expect(reading.why, label).toBe("malformed");
        expect(reading.line, label).not.toMatch(/[\r\n]/u);
        expect(reading.line, label).not.toContain("rogue");
        expect(reading.line, label).not.toContain("DEADBEEF");
      }
    }
  });

  // 7. Names holding control chars, line breaks, bidi marks, over MAX_ADDRESS_LENGTH, or over MAX_LINK_NAMES.
  it("refuses links whose names contain raw control characters, line breaks, bidi marks, or exceed length/count limits", () => {
    const hostileNames = [
      "src/nul\u0000.ts",
      "src/ansi\u001b[31m.ts",
      "src/bell\u0007.ts",
      "src/del\u007f.ts",
      "src/csi\u009b31m.ts",
      "src/lf\nfake.ts",
      "src/cr\rfake.ts",
      "src/ls\u2028fake.ts",
      "src/ps\u2029fake.ts",
      "src/rlo\u202espoof.ts",
      "src/lri\u2066spoof.ts",
      "src/alm\u061cspoof.ts",
      "src/lrm\u200espoof.ts",
      `src/${"x".repeat(MAX_ADDRESS_LENGTH - 3)}` // total length MAX_ADDRESS_LENGTH + 1
    ];

    for (const bad of hostileNames) {
      const asSubject = readLinkText(packJson({ v: 4, ask: { subject: bad }, start: { picture: "cards" } }));
      expect(asSubject.ok, JSON.stringify(bad.slice(0, 32))).toBe(false);
      if (!asSubject.ok) expect(asSubject.why).toBe("malformed");

      const asHeld = readLinkText(packJson({ v: 4, ask: { held: [bad] }, start: { picture: "cards" } }));
      expect(asHeld.ok, `held:${JSON.stringify(bad.slice(0, 32))}`).toBe(false);
    }

    // Exact MAX_ADDRESS_LENGTH is accepted.
    const atMaxLength = `src/${"x".repeat(MAX_ADDRESS_LENGTH - 4)}`;
    expect(atMaxLength.length).toBe(MAX_ADDRESS_LENGTH);
    expect(readLinkText(packJson({ v: 4, ask: { subject: atMaxLength }, start: { picture: "cards" } })).ok).toBe(true);

    // Document section anchors also refuse control, line-break, and bidi characters.
    for (const badAnchor of ["sec\nfake", "sec\u001b[31m", "sec\u202e"]) {
      const reading = readLinkText(packJson({
        v: 4,
        ask: { read: { of: "docs/notes.md", as: "document", section: badAnchor } },
        start: { picture: "cards" }
      }));
      expect(reading.ok, JSON.stringify(badAnchor)).toBe(false);
    }

    // Exact MAX_LINK_NAMES is accepted; MAX_LINK_NAMES + 1 is refused.
    const atMaxNames = Array.from({ length: MAX_LINK_NAMES }, (_, i) => `m/f${i}.ts`);
    expect(readLinkText(packJson({ v: 4, ask: { held: atMaxNames }, start: { picture: "cards" } })).ok).toBe(true);
    const overMaxNames = Array.from({ length: MAX_LINK_NAMES + 1 }, (_, i) => `m/f${i}.ts`);
    const overReading = readLinkText(packJson({ v: 4, ask: { held: overMaxNames }, start: { picture: "cards" } }));
    expect(overReading.ok).toBe(false);
    if (!overReading.ok) expect(overReading.why).toBe("malformed");
  });

  // 8. Prototype keys (__proto__, constructor, toString) find nothing and mutate zero prototypes.
  it("handles __proto__, constructor, and toString safely across files, rows, folders, board items, and settings", () => {
    const ground = makeTestGround();
    const originalToString = Object.prototype.toString;
    const rawJson = `{
      "v": 4,
      "ask": {
        "subject": "__proto__",
        "held": [
          "__proto__",
          "constructor",
          "toString",
          "src/Orders.cs#__proto__",
          "src/Orders.cs#constructor",
          "src/Orders.cs#toString",
          "__proto__/",
          "constructor/",
          "toString/",
          "system:__proto__",
          "door:constructor",
          "region:toString"
        ]
      },
      "start": { "picture": "cards" },
      "look": {
        "settings": {
          "__proto__": { "polluted": true },
          "constructor": { "polluted": true },
          "toString": 1,
          "localMap": {
            "__proto__": 1,
            "constructor": 2,
            "toString": 3
          }
        }
      }
    }`;

    const reading = readLinkText(packRaw(rawJson));
    expect(reading.ok).toBe(true);
    if (!reading.ok) return;

    const resolved = resolveLink(reading, ground);
    expect(resolved.state.subject).toBeNull();
    expect(resolved.state.held).toEqual([]);
    expect(resolved.notFound.length).toBe(13); // 1 subject + 12 held
    expect(resolved.droppedSettings).toEqual([
      "__proto__",
      "constructor",
      "toString",
      "localMap.__proto__",
      "localMap.constructor",
      "localMap.toString"
    ]);
    expect(resolved.state.look?.settings).toBeUndefined();

    // Zero prototype mutation anywhere.
    expect("polluted" in Object.prototype).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.toString).toBe(originalToString);
    expect(Object.getPrototypeOf(resolved.state)).toBe(Object.prototype);
  });

  // 9. One gate: nothing absent from the scan ever enters ResolvedLink.
  it("never lets an absent name enter ResolvedLink through any field", () => {
    const ground = makeTestGround();
    const sentinel = "ABSENT_SENTINEL_8842";
    const payload: Format4Payload = {
      v: 4,
      ask: {
        subject: `${sentinel}/subject.ts`,
        held: [
          "src/Orders.cs",
          `${sentinel}/held-file.ts`,
          `${sentinel}/held-folder/`,
          `system:${sentinel}`,
          `src/Orders.cs#${sentinel}`,
          `${sentinel}/from.ts -> ${sentinel}/to.ts`
        ],
        // Newest held path-start is `${sentinel}/held-folder/` (absent), so `to` must NOT re-originate onto `src/Orders.cs`.
        to: "src/Ledger.cs",
        via: `src/Orders.cs -> ${sentinel}/via.ts`,
        at: { step: 1, address: `${sentinel}/at.ts` },
        read: { of: `${sentinel}/read.ts` },
        found: `${sentinel}/found.ts`,
        reachFrom: `${sentinel}/reach.ts`,
        when: "deadbeef1234",
        hidden: ["docs"]
      },
      start: { picture: "cards", arranged: "flow" },
      look: {
        rows: [{ of: "src/Orders.cs", show: "all" }, { of: `${sentinel}/rows.ts`, show: "connected" }],
        unfolded: ["src/", `${sentinel}/unfolded/`],
        popped: [`${sentinel}/popped/`],
        described: [{ of: "src/Orders.cs", open: true }, { of: `${sentinel}/described.ts`, open: false }]
      }
    };

    const resolved = resolveLink(payload, ground);
    const serializedState = JSON.stringify(resolved.state, (_key, value) => (value instanceof Set ? [...value] : value));
    expect(serializedState).not.toContain(sentinel);
    expect(serializedState).not.toContain("deadbeef1234");
    expect(resolved.state.to).toBeNull();
    expect(resolved.state.via).toBeNull();
    expect(resolved.state.at).toBeNull();
    expect(resolved.state.held.map(formatHeld)).toEqual(["src/Orders.cs"]);
    expect(resolved.notFound.some(issue => issue.field === "to" && issue.why === "its start is not in this scan")).toBe(true);
    expect(resolved.notFound.some(issue => issue.field === "when" && issue.text === "deadbeef1234")).toBe(true);
  });

  // 10. Three states kept strictly apart: live scan vs past (`fromPast`) vs `notFound`.
  it("keeps live scan entries, past-only entries, and absent entries strictly apart", () => {
    const base = makeTestGround();
    const ground: LinkGround = {
      ...base,
      past: {
        hasFile: (p) => p === "src/Deleted.cs",
        hasFolder: (p) => p === "archive"
      }
    };

    const payload: Format4Payload = {
      v: 4,
      ask: {
        held: [
          "src/Orders.cs",
          "src/",
          "src/Deleted.cs",
          "archive/",
          "src/Deleted.cs#OldRow",
          "src/NeverExisted.cs",
          "ghost/"
        ]
      },
      start: { picture: "cards" }
    };

    const resolved = resolveLink(payload, ground);
    const heldTexts = new Set(resolved.state.held.map(formatHeld));
    const notFoundByText = new Map(resolved.notFound.map(issue => [issue.text, issue.why]));

    // Live scan: in state, not in fromPast, not in notFound.
    for (const live of ["src/Orders.cs", "src/"]) {
      expect(heldTexts.has(live), live).toBe(true);
      expect(resolved.fromPast.has(live), live).toBe(false);
      expect(notFoundByText.has(live), live).toBe(false);
    }

    // Past-only files and folders: in state AND in fromPast, not in notFound.
    for (const past of ["src/Deleted.cs", "archive/"]) {
      expect(heldTexts.has(past), past).toBe(true);
      expect(resolved.fromPast.has(past), past).toBe(true);
      expect(notFoundByText.has(past), past).toBe(false);
    }

    // Past-only row: neither in state nor fromPast; reported as "not known at this precision".
    expect(heldTexts.has("src/Deleted.cs#OldRow")).toBe(false);
    expect(resolved.fromPast.has("src/Deleted.cs#OldRow")).toBe(false);
    expect(notFoundByText.get("src/Deleted.cs#OldRow")).toBe("not known at this precision");

    // Absent everywhere: strictly in notFound, never in state or fromPast.
    for (const missing of ["src/NeverExisted.cs", "ghost/"]) {
      expect(heldTexts.has(missing), missing).toBe(false);
      expect(resolved.fromPast.has(missing), missing).toBe(false);
      expect(notFoundByText.get(missing), missing).toBe("not in this scan");
    }
  });

  // 11. Found names normalized strictly to recipient scan spelling (never link's spelling or wrong case).
  it("normalizes resolved names to the recipient scan's spelling and rejects wrong-case spellings on link asking", () => {
    const ground = makeTestGround();
    const reading = readLinkText(packJson({
      v: 4,
      ask: {
        // `%4F` decodes to `O` ("src/Orders.cs"), `%61%23b` decodes to "a#b" ("src/a#b.ts").
        subject: "src/%4Frders.cs",
        held: [
          "src/Orders.cs#OrdersController.Post~method(int)",
          "src/%61%23b.ts",
          "./",
          "src/orders.cs",
          "src/Orders.cs#post"
        ]
      },
      start: { picture: "cards" }
    }));
    expect(reading.ok).toBe(true);
    if (!reading.ok) return;

    const resolved = resolveLink(reading, ground);
    expect(resolved.state.subject).toEqual({ kind: "file", path: "src/Orders.cs" });
    expect(formatAddress(resolved.state.subject!)).toBe("src/Orders.cs");

    expect(resolved.state.held.map(formatHeld)).toEqual([
      "src/Orders.cs#Post",
      "src/a%23b.ts",
      "."
    ]);
    // Wrong-case spellings never enter state under link asking.
    expect(resolved.notFound.map(issue => issue.text)).toEqual([
      "src/orders.cs",
      "src/Orders.cs#post"
    ]);
  });

  // 12. Outgoing summary counts distinct addresses by kind with look on/off and absent names separated.
  it("counts distinct names by kind with look on and off and separates absent names", () => {
    const fullPayload: Format4Payload = {
      v: 4,
      ask: {
        subject: "src/Orders.cs",
        held: [
          "src/Orders.cs",
          "src/Orders.cs#Post(int)",
          "src/Orders.cs#Run()",
          "src/Orders.cs#Blank(_)",
          "src/",
          "system:Gateway",
          "missing/Ghost.cs"
        ],
        when: "1111111"
      },
      start: { picture: "cards" },
      look: {
        rows: [{ of: "src/Ledger.cs", show: "all" }],
        unfolded: ["extra/"],
        authors: true
      }
    };
    const absent = ["missing/Ghost.cs"];
    const withLookCode = `ld:${packLink(fullPayload)}`;
    const withLookSummary = summarizeLinkCode(withLookCode, { absent });

    expect(withLookSummary).toEqual({
      files: 2, // src/Orders.cs + src/Ledger.cs (missing/Ghost.cs separated out)
      rows: 3, // Post(int), Run(), Blank(_)
      rowsWithParameters: 1, // only Post(int); Run() and Blank(_) name zero parameter types
      folders: 2, // src/ + extra/
      boardItems: 1, // system:Gateway
      commits: 1, // 1111111
      includesLook: true,
      includesAuthors: true,
      authorsLabel: SHOW_AUTHORS_LABEL,
      absentNames: ["missing/Ghost.cs"],
      absentCount: 1,
      sliceLabel: null
    });
    expect(formatLinkSummary(withLookSummary!)).toContain("Show authors");
    expect(formatLinkSummary(withLookSummary!)).not.toContain("includes author names");

    // With look unticked, look-only names and authors disappear cleanly.
    const { look: _droppedLook, ...withoutLook } = fullPayload;
    void _droppedLook;
    const withoutLookSummary = summarizeLinkCode(`ld:${packLink(withoutLook)}`, { absent });
    expect(withoutLookSummary).toEqual({
      files: 1,
      rows: 3,
      rowsWithParameters: 1,
      folders: 1,
      boardItems: 1,
      commits: 1,
      includesLook: false,
      includesAuthors: false,
      authorsLabel: null,
      absentNames: ["missing/Ghost.cs"],
      absentCount: 1,
      sliceLabel: null
    });

    // Invalid codes return null from summarizeLinkCode so the Share sheet refuses to offer a broken link.
    expect(summarizeLinkCode(`ld:${packJson({ v: 3, view: "local" })}`)).toBeNull();
    expect(summarizeLinkCode("not a link")).toBeNull();
  });

  // 13. Absent names dropped: after omitting absent names and repacking, readback holds zero absent names.
  it("reads back zero absent names after omitting them from the outgoing link", () => {
    const absent = ["missing/Ghost.cs", "missing/Phantom/"];
    const original: Format4Payload = {
      v: 4,
      ask: {
        subject: "src/Orders.cs",
        held: ["src/Orders.cs", "missing/Ghost.cs", "missing/Phantom/"]
      },
      start: { picture: "cards" }
    };
    expect(summarizeLinkCode(`ld:${packLink(original)}`, { absent })?.absentCount).toBe(2);

    const cleaned: Format4Payload = {
      ...original,
      ask: {
        ...original.ask,
        held: original.ask.held!.filter(item => !absent.includes(item))
      }
    };
    const cleanedCode = `ld:${packLink(cleaned)}`;
    const cleanedReading = readLinkText(cleanedCode.slice(3));
    expect(cleanedReading.ok).toBe(true);
    if (cleanedReading.ok) {
      expect(JSON.stringify(cleanedReading.payload)).not.toContain("missing/Ghost.cs");
      expect(JSON.stringify(cleanedReading.payload)).not.toContain("missing/Phantom/");
    }
    const cleanedSummary = summarizeLinkCode(cleanedCode, { absent });
    expect(cleanedSummary?.absentNames).toEqual([]);
    expect(cleanedSummary?.absentCount).toBe(0);
    expect(summarizeLinkPayload(cleaned, { absent })).toEqual(cleanedSummary);
  });

  // 14. Retired settings + __proto__ counted, dropped from state/storage/repacked link, and setting limits enforced.
  it("drops unknown settings and __proto__ without storing or forwarding them, and enforces setting count and name limits", () => {
    const ground = makeTestGround();
    const rawWithRetired = `{
      "v": 4,
      "ask": { "subject": "src/Orders.cs" },
      "start": { "picture": "cards" },
      "look": {
        "settings": {
          "__proto__": 1,
          "localMap": {
            "columnGap": 112,
            "retiredOne": 42,
            "retiredTwo": "legacy"
          }
        }
      }
    }`;

    const reading = readLinkText(packRaw(rawWithRetired));
    expect(reading.ok).toBe(true);
    if (!reading.ok) return;

    // Two unknown settings + __proto__ are counted as 3.
    expect(reading.droppedSettings).toEqual(["__proto__", "localMap.retiredOne", "localMap.retiredTwo"]);
    expect(reading.payload.look?.settings).toEqual({ localMap: { columnGap: 112 } });

    const resolved = resolveLink(reading, ground);
    expect(resolved.droppedSettings).toEqual(["__proto__", "localMap.retiredOne", "localMap.retiredTwo"]);
    expect(resolved.state.look?.settings).toEqual({ localMap: { columnGap: 112 } });

    // Applying the resolved settings never writes retired settings or link settings into the reader's own storage.
    const defaults = (): Settings => ({ filters: getDefaultFilters(), tuning: getDefaultTuning() });
    const own = defaults();
    const shown: Settings = {
      filters: { ...own.filters },
      tuning: applyLayoutSettings(own.tuning, resolved.state.look?.settings)
    };
    const ownSettings = createOwnSettings(own, shown);
    shown.filters.showAssets = false;
    ownSettings.act(shown);
    expect(changedFromDefaults(ownSettings.own(), defaults())).toEqual({
      filters: { showAssets: false }
    });

    // The next packed link written from the resolved payload holds none of the retired settings.
    const nextPacked = packLink({
      ask: { subject: formatAddress(resolved.state.subject!) },
      start: resolved.state.start,
      ...(resolved.state.look?.settings ? { look: { settings: resolved.state.look.settings } } : {})
    });
    const nextRead = readLinkText(nextPacked);
    expect(nextRead.ok).toBe(true);
    if (nextRead.ok) {
      expect(nextRead.droppedSettings).toEqual([]);
      expect(JSON.stringify(nextRead.payload)).not.toContain("retiredOne");
      expect(JSON.stringify(nextRead.payload)).not.toContain("retiredTwo");
      expect(JSON.stringify(nextRead.payload)).not.toContain("__proto__");
    }

    // Wrong-typed known setting is also dropped and counted.
    const wrongType = readLinkText(packJson({
      v: 4,
      ask: {},
      start: { picture: "cards" },
      look: { settings: { localMap: { columnGap: "wide" } } }
    }));
    expect(wrongType.ok).toBe(true);
    if (wrongType.ok) {
      expect(wrongType.droppedSettings).toEqual(["localMap.columnGap"]);
      expect(wrongType.payload.look?.settings).toBeUndefined();
    }

    // MAX_LINK_SETTINGS (256) accepted; MAX_LINK_SETTINGS + 1 (257) refused whole.
    const makeSettings = (count: number): Record<string, number> =>
      Object.fromEntries(Array.from({ length: count }, (_, i) => [`retired_${i}`, i]));
    const atLimit = readLinkText(packJson({
      v: 4,
      ask: {},
      start: { picture: "cards" },
      look: { settings: { localMap: makeSettings(MAX_LINK_SETTINGS) } }
    }));
    expect(atLimit.ok).toBe(true);
    if (atLimit.ok) expect(atLimit.droppedSettings).toHaveLength(MAX_LINK_SETTINGS);

    const overLimit = readLinkText(packJson({
      v: 4,
      ask: {},
      start: { picture: "cards" },
      look: { settings: { localMap: makeSettings(MAX_LINK_SETTINGS + 1) } }
    }));
    expect(overLimit.ok).toBe(false);
    if (!overLimit.ok) expect(overLimit.why).toBe("malformed");

    // MAX_SETTING_NAME (64) accepted; MAX_SETTING_NAME + 1 (65) and non-word setting names refused whole.
    expect(readLinkText(packJson({
      v: 4,
      ask: {},
      start: { picture: "cards" },
      look: { settings: { localMap: { ["a".repeat(MAX_SETTING_NAME)]: 1 } } }
    })).ok).toBe(true);

    for (const badName of ["a".repeat(MAX_SETTING_NAME + 1), "bad name", "bad\nname", "1leadingDigit", ""]) {
      const bad = readLinkText(packJson({
        v: 4,
        ask: {},
        start: { picture: "cards" },
        look: { settings: { localMap: { [badName]: 1 } } }
      }));
      expect(bad.ok, JSON.stringify(badName)).toBe(false);
      if (!bad.ok) expect(bad.why).toBe("malformed");
    }
  });

  // 15. The scan tag decides nothing: true tag, wrong tag, and absent tag yield identical resolution state.
  it("produces identical resolved state whether the scan tag matches, differs, or is absent", () => {
    const ground = makeTestGround();
    const makeReading = (scan?: string) => {
      const reading = readLinkText(packJson({
        v: 4,
        ...(scan !== undefined ? { scan } : {}),
        ask: {
          subject: "src/Orders.cs",
          held: ["src/Orders.cs#Post", "src/Orders.cs#Duplicate", "missing/Absent.cs"],
          to: "src/Ledger.cs"
        },
        start: { picture: "cards", arranged: "flow" },
        look: {
          settings: { localMap: { columnGap: 96, obsoleteLever: 1 } }
        }
      }));
      expect(reading.ok).toBe(true);
      if (!reading.ok) throw new Error(reading.line);
      return resolveLink(reading, ground);
    };

    const matching = makeReading("a1b2c3d4");
    const wrong = makeReading("deadbeef");
    const untagged = makeReading(undefined);

    expect(matching.scanMismatch).toBeNull();
    expect(wrong.scanMismatch).toEqual({ link: "deadbeef", here: "a1b2c3d4" });
    expect(untagged.scanMismatch).toBeNull();

    const withoutMark = ({ scanMismatch: _mark, ...rest }: ReturnType<typeof resolveLink>) => {
      void _mark;
      return rest;
    };
    expect(withoutMark(wrong)).toEqual(withoutMark(matching));
    expect(withoutMark(untagged)).toEqual(withoutMark(matching));
  });
});
