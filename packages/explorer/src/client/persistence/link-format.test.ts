import { compressToEncodedURIComponent } from "lz-string";
import { describe, expect, it } from "vitest";

import {
  FILE_KINDS,
  LINK_FORMAT,
  MAX_LINK_NAMES,
  MAX_LINK_SETTINGS,
  MAX_SETTING_NAME,
  packLink,
  readLinkText,
  type Format4Payload,
  type LinkAsk
} from "./link-format";
import { MAX_VIEW_STATE_CHARACTERS } from "./view-code";

const packRaw = (value: unknown): string => compressToEncodedURIComponent(JSON.stringify(value));

const SENTINEL = "UNTRUSTED_SENTINEL_9472";

describe("link format 4 constants and canonical round-trip", () => {
  it("exports the documented format number, limits, and file-kind order", () => {
    expect(LINK_FORMAT).toBe(4);
    expect(MAX_LINK_NAMES).toBe(2000);
    expect(MAX_LINK_SETTINGS).toBe(256);
    expect(MAX_SETTING_NAME).toBe(64);
    expect(FILE_KINDS).toEqual(["code", "tests", "assets", "docs", "unsupported"]);
  });

  it("round-trips a minimal link canonically", () => {
    const packed = packLink({ ask: {}, start: { picture: "cards" } });
    const read = readLinkText(packed);
    expect(read).toEqual({
      ok: true,
      payload: { v: 4, ask: {}, start: { picture: "cards" } },
      droppedSettings: []
    });
    if (!read.ok) return;
    const { v: _v, ...rest } = read.payload;
    expect(packLink(rest)).toBe(packed);
  });

  it("round-trips every ask, start, look, and scan field canonically", () => {
    const input: Omit<Format4Payload, "v"> = {
      scan: "7df2a68d",
      ask: {
        subject: "src/Orders.cs",
        held: [
          "src/Orders.cs#Post(int)",
          "src/Orders.cs#Get(string)",
          "src/GatewayClient.cs",
          "internals:src/Orders.cs",
          "src/",
          ".",
          "system:portal",
          "door:gateway.POST api/payments",
          "system:portal -> door:gateway.POST api/payments -> contract",
          "system:portal -> door:gateway.POST api/payments -> contract incidental"
        ],
        to: "src/GatewayClient.cs#Send",
        via: "src/Orders.cs#Post(int) -> src/GatewayClient.cs#Send -> call request",
        at: { step: 1, address: "src/GatewayClient.cs#Send" },
        compare: {
          rows: ["src/Orders.cs#Post(int)", "src/Orders.cs#Get(string)"],
          with: "src/GatewayClient.cs",
          front: 1
        },
        read: { of: "docs/guide.md", as: "document", section: "getting-started" },
        found: "src/",
        reachFrom: "src/Orders.cs#Post(int)",
        open: [{ of: "src/Orders.cs#Post(int)", way: ["request", "0"] }, { of: "src/GatewayClient.cs#Send" }],
        group: true,
        when: "a1b2c3d4e5f607",
        hidden: ["tests", "docs", "unsupported"],
        builtOn: true
      },
      start: { picture: "cards" },
      look: {
        room: "structure",
        dialog: true,
        popped: ["."],
        descriptions: false,
        connections: { world: false, map: true },
        board: "dark",
        authors: true,
        settings: {
          localMap: { columnGap: 96, step: "whole" },
          forceGraph: { linkGap: 80, scanPace: "slower" }
        }
      }
    };

    const packed = packLink(input);
    const read = readLinkText(packed);
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    expect(read.droppedSettings).toEqual([]);
    expect(read.payload).toEqual({ v: 4, ...input });

    // Re-packing the read payload produces the exact same packed text.
    const { v: _v, ...rest } = read.payload;
    expect(packLink(rest)).toBe(packed);
  });

  it("normalizes alternate spellings, strips empty containers, clamps layout numbers, and restores spaces to pluses", () => {
    const raw = {
      v: 4,
      ask: {
        held: ["./", "src/a.ts"],
        hidden: [],
        read: { of: "internals:src/a.ts" }
      },
      start: { picture: "world" },
      look: {
        picture: "room",
        room: "flow",
        rows: [],
        unfolded: [],
        popped: [],
        described: [],
        connections: {},
        settings: {
          localMap: {
            columnGap: 9999,
            step: "lines",
            orderStarts: 8,
            searchLeastGain: 0.1
          }
        }
      }
    };

    const packed = packRaw(raw);
    // Simulate a query string that decoded `+` into spaces.
    const withSpaces = packed.replace(/\+/gu, " ");
    const read = readLinkText(withSpaces);
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    expect(read.droppedSettings).toEqual([]);
    expect(read.payload).toEqual({
      v: 4,
      ask: {
        held: [".", "src/a.ts"],
        read: { of: "internals:src/a.ts" }
      },
      start: { picture: "world" },
      look: {
        picture: "room",
        room: "flow",
        settings: {
          localMap: { columnGap: 160 }
        }
      }
    });

    // Canonical re-pack is stable.
    const { v: _v, ...rest } = read.payload;
    const canonical = packLink(rest);
    const reread = readLinkText(canonical);
    expect(reread).toEqual(read);
  });

  it("opens a link made before 2026-12-22 that names an arrangement for the cards, which now arrange themselves", () => {
    const read = (start: object, look?: object) => readLinkText(packRaw({ v: 4, ask: { held: ["src/a.ts"] }, start, ...(look ? { look } : {}) }));
    expect(read({ picture: "cards", arranged: "flow" })).toMatchObject({ ok: true, payload: { start: { picture: "cards" } } });
    const behind = read({ picture: "world" }, { picture: "cards", cards: "structure" });
    expect(behind.ok && behind.payload.look).toEqual({ picture: "cards" });
    // A word that never was an arrangement is still refused, as in any other field.
    expect(read({ picture: "cards", arranged: "spiral" }).ok).toBe(false);
    expect(read({ picture: "room", arranged: "flow" })).toMatchObject({ ok: true, payload: { start: { picture: "room", arranged: "flow" } } });
  });

  it("opens a link made before 2026-12-22 whose cards had rows, descriptions and connected files unfolded in place, and passes those over", () => {
    const read = readLinkText(packRaw({ v: 4, ask: { held: ["src/a.ts"] }, start: { picture: "cards" },
      look: { rows: [{ of: "src/a.ts", show: "all" }], described: [{ of: "src/a.ts", open: true }], unfolded: ["src/"], popped: ["lib/"] } }));
    expect(read.ok && read.payload.look).toEqual({ popped: ["lib/"] });
  });

  it("omits an empty look object when every look field is empty or default", () => {
    const packed = packRaw({
      v: 4,
      ask: {},
      start: { picture: "center" },
      look: {
        rows: [],
        unfolded: [],
        popped: [],
        described: [],
        connections: {},
        settings: { localMap: { step: "lines" } }
      }
    });
    const read = readLinkText(packed);
    expect(read).toEqual({
      ok: true,
      payload: { v: 4, ask: {}, start: { picture: "center" } },
      droppedSettings: []
    });
  });
});

describe("ask.compare validation", () => {
  const validCompare: Omit<Format4Payload, "v"> = {
    ask: {
      held: ["src/Pay.cs#Post", "src/Pay.cs#Get", "src/Client.cs"],
      compare: { rows: ["src/Pay.cs#Post", "src/Pay.cs#Get"], with: "src/Client.cs", front: 0 }
    },
    start: { picture: "cards" }
  };

  it("accepts front 0 and front 1 and row or folder targets when all three are held", () => {
    for (const front of [0, 1] as const) {
      for (const target of ["src/Client.cs", "src/Client.cs#Call", "src/"]) {
        const input: Omit<Format4Payload, "v"> = {
          ask: {
            held: ["src/Pay.cs#Post", "src/Pay.cs#Get", target],
            compare: { rows: ["src/Pay.cs#Post", "src/Pay.cs#Get"], with: target, front }
          },
          start: { picture: "cards" }
        };
        const read = readLinkText(packLink(input));
        expect(read.ok).toBe(true);
        if (read.ok) expect(read.payload.ask.compare).toEqual(input.ask.compare);
      }
    }
  });

  it("refuses malformed compare shapes, duplicate rows, unheld items, invalid front, and non-row pairs", () => {
    const badCases: unknown[] = [
      // Wrong row count
      { ...validCompare.ask, compare: { rows: ["src/Pay.cs#Post"], with: "src/Client.cs", front: 0 } },
      { ...validCompare.ask, compare: { rows: ["src/Pay.cs#Post", "src/Pay.cs#Get", "src/Pay.cs#Delete"], with: "src/Client.cs", front: 0 } },
      // Identical rows
      { ...validCompare.ask, compare: { rows: ["src/Pay.cs#Post", "src/Pay.cs#Post"], with: "src/Client.cs", front: 0 } },
      // Non-row inside rows
      { held: ["src/Pay.cs", "src/Pay.cs#Get", "src/Client.cs"], compare: { rows: ["src/Pay.cs", "src/Pay.cs#Get"], with: "src/Client.cs", front: 0 } },
      { held: ["internals:src/Pay.cs", "src/Pay.cs#Get", "src/Client.cs"], compare: { rows: ["internals:src/Pay.cs", "src/Pay.cs#Get"], with: "src/Client.cs", front: 0 } },
      // Target not a file, row, or folder
      { held: ["src/Pay.cs#Post", "src/Pay.cs#Get", "system:hub"], compare: { rows: ["src/Pay.cs#Post", "src/Pay.cs#Get"], with: "system:hub", front: 0 } },
      { held: ["src/Pay.cs#Post", "src/Pay.cs#Get", "internals:src/Client.cs"], compare: { rows: ["src/Pay.cs#Post", "src/Pay.cs#Get"], with: "internals:src/Client.cs", front: 0 } },
      // Invalid front
      { ...validCompare.ask, compare: { rows: ["src/Pay.cs#Post", "src/Pay.cs#Get"], with: "src/Client.cs", front: 2 } },
      { ...validCompare.ask, compare: { rows: ["src/Pay.cs#Post", "src/Pay.cs#Get"], with: "src/Client.cs", front: -1 } },
      { ...validCompare.ask, compare: { rows: ["src/Pay.cs#Post", "src/Pay.cs#Get"], with: "src/Client.cs", front: "0" } },
      // Missing from held
      { held: ["src/Pay.cs#Post", "src/Client.cs"], compare: { rows: ["src/Pay.cs#Post", "src/Pay.cs#Get"], with: "src/Client.cs", front: 0 } },
      { held: ["src/Pay.cs#Post", "src/Pay.cs#Get"], compare: { rows: ["src/Pay.cs#Post", "src/Pay.cs#Get"], with: "src/Client.cs", front: 0 } },
      // Unknown extra key
      { ...validCompare.ask, compare: { rows: ["src/Pay.cs#Post", "src/Pay.cs#Get"], with: "src/Client.cs", front: 0, extra: true } }
    ];

    for (const badAsk of badCases) {
      const read = readLinkText(packRaw({ v: 4, ask: badAsk, start: { picture: "cards" } }));
      expect(read.ok).toBe(false);
      if (!read.ok) expect(read.why).toBe("malformed");
      expect(() => packLink({ ask: badAsk as Format4Payload["ask"], start: { picture: "cards" } })).toThrow();
    }
  });
});

describe("version refusals and non-link handling without echoing untrusted text", () => {
  it("explicitly refuses format 3 and other known small integer versions without echoing payload text", () => {
    const v3 = packRaw({ v: 3, n: `${SENTINEL}/secret.ts`, p: [{ n: `${SENTINEL}.ts`, s: "*" }] });
    const read3 = readLinkText(v3);
    expect(read3).toEqual({
      ok: false,
      why: "another format",
      format: 3,
      line: "This link is in format 3. This version reads format 4."
    });
    expect(read3.ok ? "" : read3.line).not.toContain(SENTINEL);

    for (const version of [0, 1, 2, 5, 99, 999]) {
      const read = readLinkText(packRaw({ v: version, secret: SENTINEL }));
      expect(read).toEqual({
        ok: false,
        why: "another format",
        format: version,
        line: `This link is in format ${version}. This version reads format 4.`
      });
      if (!read.ok) expect(read.line).not.toContain(SENTINEL);
    }
  });

  it("refuses non-integer, negative, large, or non-numeric version values without printing them", () => {
    for (const version of [-1, 4.5, 1000, 1e9, "4", SENTINEL, null, true, { evil: SENTINEL }, [4]]) {
      const read = readLinkText(packRaw({ v: version, ask: {}, start: { picture: "cards" } }));
      expect(read).toEqual({
        ok: false,
        why: "another format",
        line: "This link is in a format this version does not read. It reads format 4."
      });
      if (!read.ok) {
        expect(read.format).toBeUndefined();
        expect(read.line).not.toContain(SENTINEL);
      }
    }
  });

  it("refuses text that is not a link without echoing it", () => {
    const nonLinks = [
      "",
      "   ",
      `${SENTINEL}!@#`,
      "hello/world.ts",
      compressToEncodedURIComponent("not valid json at all " + SENTINEL),
      packRaw(null),
      packRaw(42),
      packRaw(SENTINEL),
      packRaw([1, 2, 3]),
      packRaw({ ask: {}, start: { picture: "cards" } })
    ];
    for (const sample of nonLinks) {
      const read = readLinkText(sample);
      expect(read).toEqual({
        ok: false,
        why: "not a link",
        line: "This is not a Live Documentation link."
      });
      if (!read.ok) expect(read.line).not.toContain(SENTINEL);
    }
  });
});

describe("decompression bomb protection", () => {
  it("refuses packed text that would unpack past MAX_VIEW_STATE_CHARACTERS before unpacking it", () => {
    const huge = JSON.stringify({ v: 4, padding: "a".repeat(MAX_VIEW_STATE_CHARACTERS * 2) });
    const bomb = compressToEncodedURIComponent(huge);
    expect(bomb.length).toBeLessThan(8_000);

    const start = performance.now();
    const read = readLinkText(bomb);
    const elapsedMs = performance.now() - start;

    expect(read).toEqual({
      ok: false,
      why: "too large",
      line: "This link is too large to read."
    });
    expect(elapsedMs).toBeLessThan(2_000);
  });
});

describe("layout settings, droppedSettings, and prototype-key safety", () => {
  it("drops unknown setting groups, unknown settings, and wrongly typed values while keeping valid ones", () => {
    const packed = packRaw({
      v: 4,
      ask: {},
      start: { picture: "cards" },
      look: {
        settings: {
          retiredGroup: { anything: 1 },
          localMap: {
            columnGap: 88,
            retiredSpacing: 12,
            itemGap: "wide",
            arrival: "not-a-choice"
          },
          forceGraph: {
            linkGap: 70,
            legacy_knob: true,
            charge: null
          }
        }
      }
    });

    const read = readLinkText(packed);
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    expect(read.payload.look?.settings).toEqual({
      localMap: { columnGap: 88 },
      forceGraph: { linkGap: 70 }
    });
    expect(read.droppedSettings).toEqual([
      "retiredGroup",
      "localMap.retiredSpacing",
      "localMap.itemGap",
      "localMap.arrival",
      "forceGraph.legacy_knob",
      "forceGraph.charge"
    ]);
  });

  it("drops prototype keys inside look.settings safely and counts them alongside other unknown settings", () => {
    // Raw JSON string so "__proto__" arrives as an own enumerable key from JSON.parse.
    const rawJson = JSON.stringify({ v: 4, ask: {}, start: { picture: "cards" } }).replace(
      /\}$/u,
      ',"look":{"settings":{"localMap":{"oldA":1,"oldB":2,"__proto__":3,"constructor":4,"toString":5,"columnGap":64}}}}'
    );
    const packed = compressToEncodedURIComponent(rawJson);
    const read = readLinkText(packed);
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    expect(read.droppedSettings).toEqual([
      "localMap.oldA",
      "localMap.oldB",
      "localMap.__proto__",
      "localMap.constructor",
      "localMap.toString"
    ]);
    expect(read.payload.look?.settings).toEqual({ localMap: { columnGap: 64 } });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(read.payload.look?.settings)).toBe(Object.prototype);

    // Also test top-level "__proto__" inside look.settings.
    const topProtoJson = '{"v":4,"ask":{},"start":{"picture":"cards"},"look":{"settings":{"oldOne":1,"oldTwo":2,"__proto__":{"polluted":true}}}}';
    const topRead = readLinkText(compressToEncodedURIComponent(topProtoJson));
    expect(topRead.ok).toBe(true);
    if (!topRead.ok) return;
    expect(topRead.droppedSettings).toEqual(["oldOne", "oldTwo", "__proto__"]);
    expect(topRead.payload.look).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("refuses prototype keys anywhere outside look.settings without echoing them", () => {
    const poisoned = [
      `{"v":4,"__proto__":{"${SENTINEL}":1},"ask":{},"start":{"picture":"cards"}}`,
      `{"v":4,"ask":{"__proto__":{"${SENTINEL}":1}},"start":{"picture":"cards"}}`,
      `{"v":4,"ask":{},"start":{"picture":"cards","__proto__":1}}`,
      `{"v":4,"ask":{},"start":{"picture":"cards"},"look":{"__proto__":1}}`,
      `{"v":4,"ask":{},"start":{"picture":"cards"},"look":{"connections":{"__proto__":true}}}`
    ];
    for (const json of poisoned) {
      const read = readLinkText(compressToEncodedURIComponent(json));
      expect(read.ok).toBe(false);
      if (!read.ok) {
        expect(read.why).toBe("malformed");
        expect(read.line).not.toContain(SENTINEL);
        expect(read.line).not.toContain("__proto__");
      }
    }
    expect(({} as Record<string, unknown>)[SENTINEL]).toBeUndefined();
  });

  it("enforces MAX_LINK_SETTINGS and MAX_SETTING_NAME limits", () => {
    const exactMax: Record<string, number> = {};
    for (let i = 0; i < MAX_LINK_SETTINGS; i += 1) exactMax[`k${i}`] = i;
    const atLimit = readLinkText(packRaw({ v: 4, ask: {}, start: { picture: "cards" }, look: { settings: { localMap: exactMax } } }));
    expect(atLimit.ok).toBe(true);
    if (atLimit.ok) expect(atLimit.droppedSettings).toHaveLength(MAX_LINK_SETTINGS);

    const overMax = { ...exactMax, overflow: 1 };
    const overLimit = readLinkText(packRaw({ v: 4, ask: {}, start: { picture: "cards" }, look: { settings: { localMap: overMax } } }));
    expect(overLimit.ok).toBe(false);
    if (!overLimit.ok) expect(overLimit.why).toBe("malformed");

    const maxName = "a".repeat(MAX_SETTING_NAME);
    const okName = readLinkText(packRaw({ v: 4, ask: {}, start: { picture: "cards" }, look: { settings: { localMap: { [maxName]: 1 } } } }));
    expect(okName.ok).toBe(true);

    const tooLongName = "a".repeat(MAX_SETTING_NAME + 1);
    const badName = readLinkText(packRaw({ v: 4, ask: {}, start: { picture: "cards" }, look: { settings: { localMap: { [tooLongName]: 1 } } } }));
    expect(badName.ok).toBe(false);
    if (!badName.ok) expect(badName.why).toBe("malformed");

    // Control characters or whitespace in setting names are refused.
    for (const bad of ["", "has space", "bad\nline", "bad\u001b[31m", "bad\u202e"]) {
      const read = readLinkText(packRaw({ v: 4, ask: {}, start: { picture: "cards" }, look: { settings: { localMap: { [bad]: 1 } } } }));
      expect(read.ok, JSON.stringify(bad)).toBe(false);
      if (!read.ok) expect(read.why).toBe("malformed");
    }
  });
});

describe("strict shape, name-count ceiling, and address safety", () => {
  it("enforces MAX_LINK_NAMES across addresses and reference ends", () => {
    const exactNames = Array.from({ length: MAX_LINK_NAMES }, (_, i) => `src/f${i}.ts`);
    const okRead = readLinkText(packLink({ ask: { held: exactNames }, start: { picture: "cards" } }));
    expect(okRead.ok).toBe(true);

    const oneTooMany = [...exactNames, "src/extra.ts"];
    expect(() => packLink({ ask: { held: oneTooMany }, start: { picture: "cards" } })).toThrow();
    const overRead = readLinkText(packRaw({ v: 4, ask: { held: oneTooMany }, start: { picture: "cards" } }));
    expect(overRead.ok).toBe(false);
    if (!overRead.ok) expect(overRead.why).toBe("malformed");

    // A reference counts as 2 names: 1999 files + 1 reference = 2001 names -> refused.
    const withRef = [...exactNames.slice(0, MAX_LINK_NAMES - 1), "system:a -> system:b -> source"];
    const refOver = readLinkText(packRaw({ v: 4, ask: { held: withRef }, start: { picture: "cards" } }));
    expect(refOver.ok).toBe(false);
    if (!refOver.ok) expect(refOver.why).toBe("malformed");
  });

  it("refuses unknown keys, invalid scan or commit hashes, dependent fields without their parent, and conflicting arrangements", () => {
    const malformedPayloads: unknown[] = [
      // Unknown top-level key
      { v: 4, ask: {}, start: { picture: "cards" }, [SENTINEL]: true },
      // Invalid scan tags
      { v: 4, scan: "7df2a68", ask: {}, start: { picture: "cards" } },
      { v: 4, scan: "7df2a68da", ask: {}, start: { picture: "cards" } },
      { v: 4, scan: "7DF2A68D", ask: {}, start: { picture: "cards" } },
      { v: 4, scan: "7df2a68g", ask: {}, start: { picture: "cards" } },
      // Invalid commit hashes
      { v: 4, ask: { when: "123456" }, start: { picture: "cards" } },
      { v: 4, ask: { when: "a".repeat(65) }, start: { picture: "cards" } },
      { v: 4, ask: { when: "ABCDEF1" }, start: { picture: "cards" } },
      // Path `to` without a path-startable held entry
      { v: 4, ask: { to: "src/b.ts" }, start: { picture: "cards" } },
      { v: 4, ask: { held: ["system:hub", "internals:src/a.ts"], to: "src/b.ts" }, start: { picture: "cards" } },
      // `via` or `at` without `to`
      { v: 4, ask: { held: ["src/a.ts"], via: "src/a.ts -> src/b.ts -> call" }, start: { picture: "cards" } },
      { v: 4, ask: { held: ["src/a.ts"], at: { step: 0, address: "src/a.ts" } }, start: { picture: "cards" } },
      // Invalid `at` step or address kind
      { v: 4, ask: { held: ["src/a.ts"], to: "src/b.ts", at: { step: -1, address: "src/a.ts" } }, start: { picture: "cards" } },
      { v: 4, ask: { held: ["src/a.ts"], to: "src/b.ts", at: { step: 1.5, address: "src/a.ts" } }, start: { picture: "cards" } },
      { v: 4, ask: { held: ["src/a.ts"], to: "src/b.ts", at: { step: 100_001, address: "src/a.ts" } }, start: { picture: "cards" } },
      { v: 4, ask: { held: ["src/a.ts"], to: "src/b.ts", at: { step: 0, address: "src/" } }, start: { picture: "cards" } },
      // Invalid `read`
      { v: 4, ask: { read: { of: "docs/a.md", section: "intro" } }, start: { picture: "cards" } },
      { v: 4, ask: { read: { of: "src/a.ts#Row", as: "document" } }, start: { picture: "cards" } },
      { v: 4, ask: { read: { of: "docs/a.md", as: "document", section: "" } }, start: { picture: "cards" } },
      { v: 4, ask: { read: { of: "docs/a.md", as: "document", section: "a".repeat(513) } }, start: { picture: "cards" } },
      { v: 4, ask: { read: { of: "docs/a.md", as: "document", section: "bad\nline" } }, start: { picture: "cards" } },
      { v: 4, ask: { read: { of: "docs/a.md", as: "document", section: "bad\u2028sep" } }, start: { picture: "cards" } },
      { v: 4, ask: { read: { of: "docs/a.md", as: "document", section: "bad\u2029sep" } }, start: { picture: "cards" } },
      { v: 4, ask: { read: { of: "docs/a.md", as: "document", section: "bad\u202ebidi" } }, start: { picture: "cards" } },
      // Invalid `hidden` ordering or duplicates
      { v: 4, ask: { hidden: ["docs", "tests"] }, start: { picture: "cards" } },
      { v: 4, ask: { hidden: ["tests", "tests"] }, start: { picture: "cards" } },
      // Invalid booleans that must be exact literals
      { v: 4, ask: { group: false }, start: { picture: "cards" } },
      { v: 4, ask: { builtOn: false }, start: { picture: "cards" } },
      { v: 4, ask: {}, start: { picture: "cards" }, look: { descriptions: true } },
      { v: 4, ask: {}, start: { picture: "cards" }, look: { authors: false } },
      { v: 4, ask: {}, start: { picture: "cards" }, look: { dialog: false } },
      // Start / look arrangement conflicts
      { v: 4, ask: {}, start: { picture: "world", arranged: "flow" } },
      { v: 4, ask: {}, start: { picture: "center", arranged: "structure" } },
      { v: 4, ask: {}, start: { picture: "room" }, look: { room: "flow" } },
      { v: 4, ask: {}, start: { picture: "cards" }, look: { cards: "flow" } },
      { v: 4, ask: {}, start: { picture: "room" }, look: { picture: "cards" } },
      { v: 4, ask: {}, start: { picture: "cards" }, look: { picture: "room" } },
      // Invalid addresses (control chars, bidi, traversal, wrong kind)
      { v: 4, ask: { subject: `src/${SENTINEL}\u0007.ts` }, start: { picture: "cards" } },
      { v: 4, ask: { subject: `src/${SENTINEL}\u202e.ts` }, start: { picture: "cards" } },
      { v: 4, ask: { subject: "../outside.ts" }, start: { picture: "cards" } },
      { v: 4, ask: { subject: "src/" }, start: { picture: "cards" } },
      { v: 4, ask: { subject: "src/a.ts#Row" }, start: { picture: "cards" } },
      { v: 4, ask: {}, start: { picture: "cards" }, look: { popped: ["src/a.ts"] } },
      // An open name is a row, and each step of its way one part's name or place
      { v: 4, ask: { open: [{ of: "src/a.ts" }] }, start: { picture: "cards" } },
      { v: 4, ask: { open: [{ of: "src/a.ts#Row", way: ["a/b"] }] }, start: { picture: "cards" } },
      { v: 4, ask: { open: [{ of: "src/a.ts#Row", way: ["a#b"] }] }, start: { picture: "cards" } },
      { v: 4, ask: { open: [{ of: "src/a.ts#Row", way: ["\u202e"] }] }, start: { picture: "cards" } },
      { v: 4, ask: { open: [{ of: "src/a.ts#Row", way: Array.from({ length: 65 }, () => "next") }] }, start: { picture: "cards" } },
      // Invalid `ask.slice` shapes, seed kinds, or show modes
      { v: 4, ask: { slice: { of: [], show: "only" } }, start: { picture: "world" } },
      { v: 4, ask: { slice: { of: ["src/a.ts"], show: "only" } }, start: { picture: "world" } },
      { v: 4, ask: { slice: { of: ["door:gateway.POST api/payments"], show: "only" } }, start: { picture: "world" } },
      { v: 4, ask: { slice: { of: ["system:gateway"], show: "all" } }, start: { picture: "world" } },
      { v: 4, ask: { slice: { of: ["system:gateway"], show: "both", extra: true } }, start: { picture: "world" } }
    ];

    for (const bad of malformedPayloads) {
      const read = readLinkText(packRaw(bad));
      expect(read.ok, JSON.stringify(bad)).toBe(false);
      if (!read.ok) {
        expect(read.why).toBe("malformed");
        expect(read.line).not.toContain(SENTINEL);
      }
    }
  });

  it("round-trips ask.slice across all four traversal modes and deduplicates repeated seeds", () => {
    for (const show of ["only", "uses", "usedBy", "both"] as const) {
      const packed = packLink({
        ask: {
          held: ["system:gateway"],
          slice: { of: ["region:ON-PREM", "system:portal", "region:ON-PREM"], show }
        },
        start: { picture: "world" }
      });
      const read = readLinkText(packed);
      expect(read.ok).toBe(true);
      if (!read.ok) continue;
      expect(read.payload.ask.slice).toEqual({
        of: ["region:ON-PREM", "system:portal"],
        show
      });
      expect(packLink(read.payload)).toBe(packed);
    }
  });

  it("round-trips a story by its title or a path told by its two ends, and refuses one that is both or half", () => {
    const pack = (story: object): string => packLink({ ask: { story } as LinkAsk, start: { picture: "world" } });
    for (const story of [{ title: "An order", step: 2 }, { path: ["src/a.ts#Get", "lib/"], step: 3 }]) {
      const read = readLinkText(pack(story));
      expect(read.ok && read.payload.ask.story).toEqual(story);
    }
    for (const story of [{ step: 1 }, { path: ["src/a.ts"], step: 1 }, { path: ["src/a.ts", "system:hub"], step: 1 }, { path: ["src/a.ts", "src/b.ts"], title: "An order", step: 1 }, { path: ["src/a.ts", "src/b.ts"], step: -1 }]) {
      expect(readLinkText(packRaw({ v: 4, ask: { story }, start: { picture: "world" } })).ok, JSON.stringify(story)).toBe(false);
    }
  });
});
