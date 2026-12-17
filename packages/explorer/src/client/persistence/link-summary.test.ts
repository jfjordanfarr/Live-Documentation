import { compressToEncodedURIComponent } from "lz-string";
import { describe, expect, it } from "vitest";

import { packLink, type Format4Payload } from "./link-format";
import {
  formatLinkSummary,
  rowHasParameterTypes,
  SHOW_AUTHORS_LABEL,
  summarizeLinkCode,
  summarizeLinkPayload
} from "./link-summary";
import { MAX_VIEW_STATE_CHARACTERS } from "./view-code";

describe("rowHasParameterTypes", () => {
  it("returns false for bare names, empty parameter lists, type-only qualifiers, unspelled types, and parens in openings", () => {
    const none = [
      "Run",
      "Run()",
      "Run(  )",
      "Order.OrderId",
      "Order~class",
      "Store<>",
      "Store<T>",
      "Get<T>()",
      "Post(_)",
      "Post(_, _)",
      "operator()",
      "Post@POST api/payments(v1)",
      "Post()@POST api/payments(v1)"
    ];
    for (const row of none) {
      expect(rowHasParameterTypes(row), row).toBe(false);
    }
  });

  it("returns true when the parameter list names at least one type", () => {
    const withTypes = [
      "Post(int)",
      "Post(PaymentRequest)",
      "Post(PaymentRequest,CancellationToken)",
      "Get<T>(string)",
      "Post(_,int)",
      "operator()(int)",
      "Post(int)@POST api/payments",
      "Order.Get~method<T>(ref int,List<string>?)@GET api/orders/{id}",
      "Map(Dictionary<string,int>)",
      "@event(int)",
      "Order.@event(string)"
    ];
    for (const row of withTypes) {
      expect(rowHasParameterTypes(row), row).toBe(true);
    }
  });
});

describe("summarizeLinkPayload", () => {
  it("returns zero counts for a minimal empty link", () => {
    const empty: Format4Payload = { v: 4, ask: {}, start: { picture: "cards" } };
    const summary = summarizeLinkPayload(empty);
    expect(summary).toEqual({
      files: 0,
      rows: 0,
      rowsWithParameters: 0,
      folders: 0,
      boardItems: 0,
      commits: 0,
      includesLook: false,
      includesAuthors: false,
      authorsLabel: null,
      sliceLabel: null,
      absentNames: [],
      absentCount: 0
    });
    expect(formatLinkSummary(summary)).toBe("Names this map");
  });

  it("counts distinct names across all ask and look fields, including reference ends, internals, documents, and commits", () => {
    const payload: Format4Payload = {
      v: 4,
      scan: "7df2a68d",
      ask: {
        subject: "src/Orders.cs",
        held: [
          "src/Orders.cs#Post(int)",
          "src/Orders.cs#Run()",
          "internals:src/Orders.cs",
          "src/Client.cs",
          "src/",
          ".",
          "system:portal",
          "system:portal -> door:gateway.POST api/payments -> contract"
        ],
        to: "src/Client.cs#Send(string)",
        via: "src/Orders.cs#Post(int) -> src/Client.cs#Send(string) -> call request",
        at: { step: 1, address: "src/Client.cs#Send(string)" },
        compare: {
          rows: ["src/Orders.cs#Post(int)", "src/Orders.cs#Run()"],
          with: "src/Client.cs",
          front: 0
        },
        read: { of: "docs/guide.md", as: "document", section: "intro" },
        found: "src/",
        reachFrom: "src/Entry.cs",
        when: "a1b2c3d"
      },
      start: { picture: "cards", arranged: "flow" },
      look: {
        rows: [
          { of: "src/Orders.cs", show: "all" },
          { of: "src/ExtraLook.cs", show: "connected" }
        ],
        unfolded: ["src/", "lib/"],
        popped: ["."],
        described: [
          { of: "src/Orders.cs#Post(int)", open: true },
          { of: "internals:src/Client.cs", open: false }
        ],
        authors: true
      }
    };

    const withLook = summarizeLinkPayload(payload);
    // Distinct files: Orders.cs, Client.cs, docs/guide.md, Entry.cs, ExtraLook.cs = 5
    // Distinct rows: Orders.cs#Post(int), Orders.cs#Run(), internals:Orders.cs, Client.cs#Send(string), internals:Client.cs = 5
    // Rows with parameter types: Orders.cs#Post(int), Client.cs#Send(string) = 2 (Run() and internals = 0)
    // Distinct folders: src/, ., lib/ = 3
    // Distinct board items: system:portal, door:gateway.POST api/payments = 2
    // Distinct commits: a1b2c3d = 1
    expect(withLook).toEqual({
      files: 5,
      rows: 5,
      rowsWithParameters: 2,
      folders: 3,
      boardItems: 2,
      commits: 1,
      includesLook: true,
      includesAuthors: true,
      authorsLabel: SHOW_AUTHORS_LABEL,
      sliceLabel: null,
      absentNames: [],
      absentCount: 0
    });
    expect(formatLinkSummary(withLook)).toBe(
      "Names 5 files \u00b7 5 rows (2 with parameter types) \u00b7 3 folders \u00b7 2 board items \u00b7 1 commit \u00b7 Show authors"
    );

    // Dropping `look` removes names that only appeared in `look` (`src/ExtraLook.cs`, `lib/`, `internals:src/Client.cs`) and turns off authors.
    const { look: _look, ...withoutLookPayload } = payload;
    const withoutLook = summarizeLinkPayload(withoutLookPayload);
    expect(withoutLook).toEqual({
      files: 4,
      rows: 4,
      rowsWithParameters: 2,
      folders: 2,
      boardItems: 2,
      commits: 1,
      includesLook: false,
      includesAuthors: false,
      authorsLabel: null,
      sliceLabel: null,
      absentNames: [],
      absentCount: 0
    });
  });

  it("describes look.authors === true as Show authors without adding any name counts", () => {
    const authorsOnly: Format4Payload = {
      v: 4,
      ask: {},
      start: { picture: "room" },
      look: { authors: true }
    };
    const summary = summarizeLinkPayload(authorsOnly);
    expect(summary.files).toBe(0);
    expect(summary.rows).toBe(0);
    expect(summary.commits).toBe(0);
    expect(summary.includesAuthors).toBe(true);
    expect(summary.authorsLabel).toBe("Show authors");
    expect(formatLinkSummary(summary)).toBe("Show authors");
  });

  it("excludes absent names from resolved counts and reports them separately via array, notFound, or absentCount", () => {
    const payload: Format4Payload = {
      v: 4,
      ask: {
        subject: "src/Live.cs",
        held: [
          "src/Live.cs#Post(int)",
          "src/Gone.cs",
          "src/GoneOnlyRowFile.cs#Missing(string)",
          "src/Live.cs#GoneRow(int)",
          "gone/",
          "system:missing -> door:missing.GET -> contract"
        ],
        read: { of: "docs/guide.md", as: "document", section: "missing-sec" },
        when: "deadbee"
      },
      start: { picture: "cards" }
    };

    const absentList = [
      "src/Gone.cs",
      "src/GoneOnlyRowFile.cs#Missing(string)",
      "src/Live.cs#GoneRow(int)",
      "gone/",
      "system:missing -> door:missing.GET -> contract",
      "docs/guide.md#missing-sec",
      "deadbee"
    ];

    // Supports array shorthand, { absent }, and { notFound: LinkIssue[] }
    const fromArray = summarizeLinkPayload(payload, absentList);
    const fromIssues = summarizeLinkPayload(payload, {
      notFound: absentList.map((text) => ({ field: "held" as const, text, why: "not in this scan" as const }))
    });

    const expected = {
      // Only Live.cs and docs/guide.md remain as resolved files (Gone.cs and GoneOnlyRowFile.cs are excluded!)
      files: 2,
      // Only Live.cs#Post(int) remains (GoneRow and Missing are excluded!)
      rows: 1,
      rowsWithParameters: 1,
      folders: 0,
      boardItems: 0,
      commits: 0,
      includesLook: false,
      includesAuthors: false,
      authorsLabel: null,
      sliceLabel: null,
      absentNames: absentList,
      absentCount: absentList.length
    };
    expect(fromArray).toEqual(expected);
    expect(fromIssues).toEqual(expected);

    // Explicit absentCount works when only a count is supplied.
    const countOnly = summarizeLinkPayload({ v: 4, ask: { subject: "src/Live.cs" }, start: { picture: "cards" } }, { absentCount: 3 });
    expect(countOnly.files).toBe(1);
    expect(countOnly.absentNames).toEqual([]);
    expect(countOnly.absentCount).toBe(3);
  });

  it("proves absent names dropped to zero once omitted from the outgoing packed code", () => {
    const absent = ["src/Gone.cs", "gone/"];
    const withAbsent = packLink({
      ask: { held: ["src/Live.cs", "src/Gone.cs", "gone/"] },
      start: { picture: "cards" }
    });
    const withoutAbsent = packLink({
      ask: { held: ["src/Live.cs"] },
      start: { picture: "cards" }
    });

    const before = summarizeLinkCode(withAbsent, absent);
    expect(before?.files).toBe(1);
    expect(before?.folders).toBe(0);
    expect(before?.absentNames).toEqual(["src/Gone.cs", "gone/"]);
    expect(before?.absentCount).toBe(2);

    // Even when the caller still passes the arrival's absent list, the re-packed code carries zero of them.
    const after = summarizeLinkCode(withoutAbsent, absent);
    expect(after?.files).toBe(1);
    expect(after?.absentNames).toEqual([]);
    expect(after?.absentCount).toBe(0);
  });
});

describe("summarizeLinkCode", () => {
  it("decodes both bare packed codes and ld:-prefixed view codes", () => {
    const packed = packLink({
      ask: { subject: "src/Orders.cs", held: ["src/Orders.cs#Post(int)", "src/Orders.cs#Run()", "src/"] },
      start: { picture: "cards" }
    });
    const bare = summarizeLinkCode(packed);
    const prefixed = summarizeLinkCode(`  LD:${packed}  `);
    expect(bare).toEqual({
      files: 1,
      rows: 2,
      rowsWithParameters: 1,
      folders: 1,
      boardItems: 0,
      commits: 0,
      includesLook: false,
      includesAuthors: false,
      authorsLabel: null,
      sliceLabel: null,
      absentNames: [],
      absentCount: 0
    });
    expect(prefixed).toEqual(bare);
  });

  it("returns null for non-links, format 3 links, malformed format 4 links, and decompression bombs", () => {
    const v3 = compressToEncodedURIComponent(JSON.stringify({ v: 3, n: "src/a.ts" }));
    const malformed = compressToEncodedURIComponent(JSON.stringify({ v: 4, ask: { unknown: 1 }, start: { picture: "cards" } }));
    const bomb = compressToEncodedURIComponent(JSON.stringify({ v: 4, padding: "a".repeat(MAX_VIEW_STATE_CHARACTERS * 2) }));

    for (const bad of ["", "   ", "ld:", "ld:not-a-link", "hello world", v3, `ld:${v3}`, malformed, bomb]) {
      expect(summarizeLinkCode(bad), bad.slice(0, 32)).toBeNull();
    }
  });

  it("counts ask.slice seeds as board items, deduplicates against ask.held, and formats explicit filter summaries", () => {
    const packed = packLink({
      ask: {
        held: ["system:gateway"],
        slice: { of: ["system:gateway", "region:ON-PREM"], show: "both" }
      },
      start: { picture: "world" }
    });
    const summary = summarizeLinkCode(packed);
    expect(summary).toEqual({
      files: 0,
      rows: 0,
      rowsWithParameters: 0,
      folders: 0,
      boardItems: 2,
      commits: 0,
      includesLook: false,
      includesAuthors: false,
      authorsLabel: null,
      sliceLabel: "Filtered to gateway, ON-PREM (connected)",
      absentNames: [],
      absentCount: 0
    });
    expect(formatLinkSummary(summary!)).toBe("Names 2 board items \u00b7 Filtered to gateway, ON-PREM (connected)");

    const regionOnly = packLink({
      ask: { slice: { of: ["region:CLOUD"], show: "only" } },
      start: { picture: "world" }
    });
    const withCounts = summarizeLinkCode(regionOnly, { sliceCounts: { shown: 2, total: 7 } });
    expect(withCounts?.sliceLabel).toBe("Filtered to CLOUD (2 of 7)");
    expect(formatLinkSummary(withCounts!)).toBe("Names 1 board item \u00b7 Filtered to CLOUD (2 of 7)");

    const directional = packLink({
      ask: { slice: { of: ["system:gateway"], show: "uses" } },
      start: { picture: "world" }
    });
    const dirWithCounts = summarizeLinkCode(directional, { sliceCounts: { shown: 5, total: 7 } });
    expect(dirWithCounts?.sliceLabel).toBe("Filtered to gateway \u00b7 uses (5 of 7)");
    expect(formatLinkSummary(dirWithCounts!)).toBe("Names 1 board item \u00b7 Filtered to gateway \u00b7 uses (5 of 7)");

    const upstream = summarizeLinkPayload({
      v: 4,
      ask: { slice: { of: ["system:oracle"], show: "usedBy" } },
      start: { picture: "world" }
    });
    expect(upstream.sliceLabel).toBe("Filtered to oracle (used by)");
  });
});
