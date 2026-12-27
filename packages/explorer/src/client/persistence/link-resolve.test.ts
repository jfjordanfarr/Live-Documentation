import { describe, expect, it } from "vitest";

import { formatAddress, type AddressFile, type Reference } from "@live-documentation/engine/live-docs/address";
import type { GraphEdge, GraphSymbol } from "@live-documentation/stored-form";

import { packLink, readLinkText, type Format4Payload } from "./link-format";
import { resolveLink, type LinkGround } from "./link-resolve";

function sym(
  name: string,
  kind = "method",
  extra: Partial<Pick<GraphSymbol, "owner" | "reducedParameters" | "openings" | "slug">> = {}
): GraphSymbol {
  return { name, kind, flags: [], references: [], sections: [], ...extra };
}

function edge(
  to: string,
  kind: GraphEdge["kind"],
  label: string,
  extra: Partial<Pick<GraphEdge, "from" | "toSymbol" | "parameter">> = {}
): GraphEdge {
  return { kind, label, to, ...extra };
}

function makeFixtureGround(): LinkGround {
  const orders: AddressFile & { edges: GraphEdge[] } = {
    codePath: "src/Orders.cs",
    symbols: [
      sym("Order (class)", "class", { slug: "symbol-order-class" }),
      sym("Order (constructor)", "constructor", { owner: "Order", reducedParameters: "()", slug: "symbol-order-constructor" }),
      sym("Get (method overload 1)", "method", { owner: "Orders", reducedParameters: "(int)", slug: "symbol-get-method-overload-1" }),
      sym("Get (method overload 2)", "method", { owner: "Orders", reducedParameters: "(string)", slug: "symbol-get-method-overload-2" }),
      sym("Post", "method", { owner: "Orders", reducedParameters: "(int)", slug: "symbol-post" }),
      sym("Total", "property", { slug: "symbol-total" })
    ],
    edges: [
      edge("src/Client.cs", "returns", "Send", { from: "symbol-post", toSymbol: "symbol-send" }),
      edge("src/Client.cs", "parameter", "req", { from: "symbol-post", toSymbol: "symbol-send", parameter: "request" }),
      edge("src/Client.cs", "returns", "dup", { from: "symbol-get-method-overload-1", toSymbol: "symbol-send" }),
      edge("src/Client.cs", "returns", "dup", { from: "symbol-get-method-overload-1", toSymbol: "symbol-send" })
    ]
  };
  const client: AddressFile & { edges: GraphEdge[] } = {
    codePath: "src/Client.cs",
    symbols: [
      sym("Send", "method", { slug: "symbol-send" }),
      sym("Ping", "method", { slug: "symbol-ping" })
    ],
    edges: []
  };
  const readme: AddressFile & { edges: GraphEdge[] } = {
    codePath: "docs/README.md",
    symbols: [],
    edges: []
  };

  return {
    scan: {
      files: {
        "src/Orders.cs": orders,
        "src/Client.cs": client,
        "docs/README.md": readme
      },
      board: {
        system: new Set(["portal", "gateway"]),
        door: new Set(["gateway.POST api/payments"]),
        region: new Set(["payments"]),
        token: new Set(["auth"]),
        crossing: new Set(["portal>gateway"])
      },
      documents: new Set(["board.md"])
    },
    scanHash: "7df2a68d",
    commits: [
      "a1b2c3d4e5f60708090a0b0c0d0e0f1011121314",
      "a1b2c3d999999999999999999999999999999999",
      "f00d1234567890abcdef1234567890abcdef1234"
    ],
    sections(doc) {
      if (doc === "board.md") return new Set(["overview", "contracts"]);
      if (doc === "docs/README.md") return new Set(["intro"]);
      return undefined;
    }
  };
}

describe("resolveLink full field resolution and recipient spelling", () => {
  it("resolves every ask and look field into recipient-side addresses and normalizes over-qualified row spellings", () => {
    const road: Reference = {
      from: { kind: "system", name: "portal" },
      to: { kind: "door", name: "gateway.POST api/payments" },
      kind: "contract"
    };
    const base = makeFixtureGround();
    const ground: LinkGround = {
      ...base,
      reference(ref) {
        if (ref.from.kind === "system" && ref.from.name === "portal" && ref.to.kind === "door" && ref.to.name === "gateway.POST api/payments") {
          return { outcome: "one", reference: road };
        }
        if (ref.from.kind === "row" && ref.from.path === "src/Orders.cs" && ref.to.kind === "row" && ref.to.path === "src/Client.cs") {
          return {
            outcome: "one",
            reference: {
              from: { kind: "row", path: "src/Orders.cs", row: "Post" },
              to: { kind: "row", path: "src/Client.cs", row: "Send" },
              kind: "parameter",
              label: "request"
            }
          };
        }
        return { outcome: "not in this scan" };
      }
    };

    const payload: Format4Payload = {
      v: 4,
      scan: "7df2a68d",
      ask: {
        subject: "src/Orders.cs",
        held: [
          // Over-qualified spelling normalizes to the recipient scan's own address (`Get(int)`).
          "src/Orders.cs#Orders.Get~method(int)",
          "src/Orders.cs#Post",
          "src/Client.cs",
          "internals:src/Orders.cs",
          "src/",
          ".",
          "system:portal",
          "door:gateway.POST api/payments",
          "system:portal -> door:gateway.POST api/payments -> contract"
        ],
        to: "src/Client.cs#Send",
        via: "src/Orders.cs#Orders.Post~method(int) -> src/Client.cs#Send -> parameter request",
        at: { step: 1, address: "src/Client.cs#Send" },
        compare: {
          rows: ["src/Orders.cs#Orders.Get~method(int)", "src/Orders.cs#Post"],
          with: "src/Client.cs",
          front: 1
        },
        read: { of: "board.md", as: "document", section: "overview" },
        found: "src/",
        reachFrom: "src/Orders.cs#Post",
        open: [{ of: "src/Orders.cs#Orders.Get~method(string)", way: ["key"] }],
        group: true,
        when: "f00d123",
        hidden: ["tests", "docs"],
        builtOn: true
      },
      start: { picture: "cards", arranged: "flow" },
      look: {
        room: "structure",
        dialog: true,
        popped: ["."],
        descriptions: false,
        connections: { world: false, map: true },
        authors: true,
        settings: { localMap: { columnGap: 96 } }
      }
    };

    const result = resolveLink(payload, ground);
    expect(result.scanMismatch).toBeNull();
    expect(result.notFound).toEqual([]);
    expect(result.ambiguous).toEqual([]);
    expect(result.fromPast.size).toBe(0);
    expect(result.droppedSettings).toEqual([]);

    expect(result.state.subject).toEqual({ kind: "file", path: "src/Orders.cs" });
    expect(result.state.held).toEqual([
      { kind: "row", path: "src/Orders.cs", row: "Get(int)" },
      { kind: "row", path: "src/Orders.cs", row: "Post" },
      { kind: "file", path: "src/Client.cs" },
      { kind: "internals", path: "src/Orders.cs" },
      { kind: "folder", path: "src" },
      { kind: "folder", path: "" },
      { kind: "system", name: "portal" },
      { kind: "door", name: "gateway.POST api/payments" },
      road
    ]);
    expect(result.state.to).toEqual({ kind: "row", path: "src/Client.cs", row: "Send" });
    expect(result.state.via).toEqual({
      from: { kind: "row", path: "src/Orders.cs", row: "Post" },
      to: { kind: "row", path: "src/Client.cs", row: "Send" },
      kind: "parameter",
      label: "request"
    });
    expect(result.state.at).toEqual({ step: 1, of: { kind: "row", path: "src/Client.cs", row: "Send" } });
    expect(result.state.compare).toEqual({
      rows: [
        { kind: "row", path: "src/Orders.cs", row: "Get(int)" },
        { kind: "row", path: "src/Orders.cs", row: "Post" }
      ],
      with: { kind: "file", path: "src/Client.cs" },
      front: 1
    });
    expect(result.state.read).toEqual({ of: { kind: "file", path: "board.md" }, as: "document", section: "overview" });
    expect(result.state.found).toEqual({ kind: "folder", path: "src" });
    expect(result.state.reachFrom).toEqual({ kind: "row", path: "src/Orders.cs", row: "Post" });
    expect(result.state.open).toEqual([{ of: { kind: "row", path: "src/Orders.cs", row: "Get(string)" }, way: ["key"] }]);
    expect(result.state.group).toBe(true);
    expect(result.state.when).toBe("f00d1234567890abcdef1234567890abcdef1234");
    expect([...result.state.hidden]).toEqual(["tests", "docs"]);
    expect(result.state.builtOn).toBe(true);
    expect(result.state.start).toEqual({ picture: "cards", arranged: "flow" });
    expect(result.state.look).toEqual({
      room: "structure",
      dialog: true,
      descriptions: false,
      connections: { world: false, map: true },
      authors: true,
      settings: { localMap: { columnGap: 96 } },
      popped: [{ kind: "folder", path: "" }]
    });
  });

  it("uses engine resolveReference automatically when ground.reference is omitted and scan files carry edges", () => {
    const ground = makeFixtureGround();
    const okPayload: Format4Payload = {
      v: 4,
      ask: {
        held: ["src/Orders.cs#Post"],
        to: "src/Client.cs#Send",
        via: "src/Orders.cs#Post -> src/Client.cs#Send -> parameter request"
      },
      start: { picture: "cards" }
    };
    const resolved = resolveLink(okPayload, ground);
    expect(resolved.notFound).toEqual([]);
    expect(resolved.ambiguous).toEqual([]);
    expect(resolved.state.via).toEqual({
      from: { kind: "row", path: "src/Orders.cs", row: "Post" },
      to: { kind: "row", path: "src/Client.cs", row: "Send" },
      kind: "parameter"
    });

    // Duplicate edges between the same endpoints produce "several", never picking the first.
    const dupPayload: Format4Payload = {
      v: 4,
      ask: {
        held: ["src/Orders.cs#Get(int)"],
        to: "src/Client.cs#Send",
        via: "src/Orders.cs#Get(int) -> src/Client.cs#Send -> returns dup"
      },
      start: { picture: "cards" }
    };
    const dupResult = resolveLink(dupPayload, ground);
    expect(dupResult.state.via).toBeNull();
    expect(dupResult.ambiguous).toHaveLength(1);
    expect(dupResult.ambiguous[0].field).toBe("via");
    expect(dupResult.ambiguous[0].candidates).toHaveLength(2);
  });

  it("accepts a successful LinkReading directly and forwards droppedSettings", () => {
    const ground = makeFixtureGround();
    const packed = packLink({ ask: { subject: "src/Orders.cs" }, start: { picture: "cards" } });
    const reading = readLinkText(packed);
    expect(reading.ok).toBe(true);
    if (!reading.ok) return;
    const withDropped = { ...reading, droppedSettings: ["localMap.retiredKey"] };
    const result = resolveLink(withDropped, ground);
    expect(result.state.subject).toEqual({ kind: "file", path: "src/Orders.cs" });
    expect(result.droppedSettings).toEqual(["localMap.retiredKey"]);
    expect(result.state.look).toBeNull();
  });
});

describe("Root Ruling #2: resolved-only held list and no silent path re-origination", () => {
  it("keeps only resolved entries in state.held and places absent and ambiguous entries in notFound and ambiguous", () => {
    const ground = makeFixtureGround();
    const payload: Format4Payload = {
      v: 4,
      ask: {
        held: [
          "src/Orders.cs",
          "src/Missing.cs",
          "src/Orders.cs#Get",
          "src/Client.cs#Send",
          "src/Orders.cs",
          "src/Orders.cs#Orders.Get~method(int)",
          "src/Orders.cs#Get(int)"
        ]
      },
      start: { picture: "cards" }
    };

    const result = resolveLink(payload, ground);
    // Duplicate entries are kept once at their first place; absent and ambiguous entries never enter state.held.
    expect(result.state.held).toEqual([
      { kind: "file", path: "src/Orders.cs" },
      { kind: "row", path: "src/Client.cs", row: "Send" },
      { kind: "row", path: "src/Orders.cs", row: "Get(int)" }
    ]);
    expect(result.notFound).toEqual([{ field: "held", text: "src/Missing.cs", why: "not in this scan" }]);
    expect(result.ambiguous).toEqual([
      {
        field: "held",
        text: "src/Orders.cs#Get",
        candidates: ["src/Orders.cs#Get(int)", "src/Orders.cs#Get(string)"]
      }
    ]);
  });

  it("refuses to silently re-originate `to` onto an earlier resolved pin when the newest held file/row/folder is absent", () => {
    const ground = makeFixtureGround();
    const payload: Format4Payload = {
      v: 4,
      ask: {
        held: ["src/Orders.cs#Post", "src/Missing.cs"],
        to: "src/Client.cs#Send",
        via: "src/Orders.cs#Post -> src/Client.cs#Send -> parameter request",
        at: { step: 0, address: "src/Orders.cs#Post" }
      },
      start: { picture: "cards" }
    };

    const result = resolveLink(payload, ground);
    expect(result.state.held).toEqual([{ kind: "row", path: "src/Orders.cs", row: "Post" }]);
    expect(result.state.to).toBeNull();
    expect(result.state.via).toBeNull();
    expect(result.state.at).toBeNull();
    expect(result.notFound).toEqual([
      { field: "held", text: "src/Missing.cs", why: "not in this scan" },
      { field: "to", text: "src/Client.cs#Send", why: "its start is not in this scan" }
    ]);
  });

  it("refuses to silently re-originate `to` when the newest held file/row/folder is ambiguous", () => {
    const ground = makeFixtureGround();
    const payload: Format4Payload = {
      v: 4,
      ask: {
        held: ["src/Orders.cs#Post", "src/Orders.cs#Get"],
        to: "src/Client.cs#Send"
      },
      start: { picture: "cards" }
    };

    const result = resolveLink(payload, ground);
    expect(result.state.held).toEqual([{ kind: "row", path: "src/Orders.cs", row: "Post" }]);
    expect(result.state.to).toBeNull();
    expect(result.ambiguous).toEqual([
      {
        field: "held",
        text: "src/Orders.cs#Get",
        candidates: ["src/Orders.cs#Get(int)", "src/Orders.cs#Get(string)"]
      }
    ]);
    expect(result.notFound).toEqual([
      { field: "to", text: "src/Client.cs#Send", why: "its start is not in this scan" }
    ]);
  });

  it("keeps `to` when an earlier pin or a trailing board/internals item is absent but the newest held file/row/folder resolved", () => {
    const ground = makeFixtureGround();
    const payload: Format4Payload = {
      v: 4,
      ask: {
        held: ["src/OlderMissing.cs", "src/Orders.cs#Post", "internals:src/Missing.cs", "system:missing"],
        to: "src/Client.cs#Send"
      },
      start: { picture: "cards" }
    };

    const result = resolveLink(payload, ground);
    expect(result.state.held).toEqual([{ kind: "row", path: "src/Orders.cs", row: "Post" }]);
    expect(result.state.to).toEqual({ kind: "row", path: "src/Client.cs", row: "Send" });
    expect(result.notFound.map((issue) => issue.text)).toEqual([
      "src/OlderMissing.cs",
      "internals:src/Missing.cs",
      "system:missing"
    ]);
  });
});

describe("Root Ruling #3: strict ask.compare resolution", () => {
  it("drops compare without fabricating or double-reporting when any part is absent or ambiguous", () => {
    const ground = makeFixtureGround();

    const missingRow: Format4Payload = {
      v: 4,
      ask: {
        held: ["src/Orders.cs#Post", "src/Orders.cs#Missing", "src/Client.cs"],
        compare: { rows: ["src/Orders.cs#Post", "src/Orders.cs#Missing"], with: "src/Client.cs", front: 0 }
      },
      start: { picture: "cards" }
    };
    const rMissing = resolveLink(missingRow, ground);
    expect(rMissing.state.compare).toBeNull();
    expect(rMissing.state.held).toEqual([
      { kind: "row", path: "src/Orders.cs", row: "Post" },
      { kind: "file", path: "src/Client.cs" }
    ]);
    expect(rMissing.notFound).toEqual([{ field: "held", text: "src/Orders.cs#Missing", why: "not in this scan" }]);

    const ambiguousRow: Format4Payload = {
      v: 4,
      ask: {
        held: ["src/Orders.cs#Post", "src/Orders.cs#Get", "src/Client.cs"],
        compare: { rows: ["src/Orders.cs#Post", "src/Orders.cs#Get"], with: "src/Client.cs", front: 1 }
      },
      start: { picture: "cards" }
    };
    const rAmbig = resolveLink(ambiguousRow, ground);
    expect(rAmbig.state.compare).toBeNull();
    expect(rAmbig.ambiguous).toEqual([
      {
        field: "held",
        text: "src/Orders.cs#Get",
        candidates: ["src/Orders.cs#Get(int)", "src/Orders.cs#Get(string)"]
      }
    ]);
  });

  it("drops compare when two distinct link spellings collapse onto the same recipient row or target", () => {
    const ground = makeFixtureGround();

    // Two spellings of the same row (`Get(int)` and `Orders.Get~method(int)`)
    const sameRow: Format4Payload = {
      v: 4,
      ask: {
        held: ["src/Orders.cs#Get(int)", "src/Orders.cs#Orders.Get~method(int)", "src/Client.cs"],
        compare: {
          rows: ["src/Orders.cs#Get(int)", "src/Orders.cs#Orders.Get~method(int)"],
          with: "src/Client.cs",
          front: 0
        }
      },
      start: { picture: "cards" }
    };
    const rSame = resolveLink(sameRow, ground);
    expect(rSame.state.compare).toBeNull();
    expect(rSame.notFound).toEqual([]);
    expect(rSame.ambiguous).toEqual([]);

    // Target equals one of the two compared rows
    const targetEqualsRow: Format4Payload = {
      v: 4,
      ask: {
        held: ["src/Orders.cs#Post", "src/Orders.cs#Get(int)"],
        compare: {
          rows: ["src/Orders.cs#Post", "src/Orders.cs#Get(int)"],
          with: "src/Orders.cs#Post",
          front: 0
        }
      },
      start: { picture: "cards" }
    };
    expect(resolveLink(targetEqualsRow, ground).state.compare).toBeNull();

    // Direct unvalidated payload with unheld missing compare row still reports it honestly under field "compare"
    const unheldMissing: Format4Payload = {
      v: 4,
      ask: {
        held: ["src/Orders.cs#Post", "src/Client.cs"],
        compare: {
          rows: ["src/Orders.cs#Post", "src/Orders.cs#Ghost"],
          with: "src/Client.cs",
          front: 0
        }
      },
      start: { picture: "cards" }
    };
    const rUnheld = resolveLink(unheldMissing, ground);
    expect(rUnheld.state.compare).toBeNull();
    expect(rUnheld.notFound).toEqual([{ field: "compare", text: "src/Orders.cs#Ghost", why: "not in this scan" }]);
  });
});

describe("scan tag independence, link-strictness, documents, history, commits, and prototype safety", () => {
  it("computes scanMismatch only when both tags are valid and differ, and scan decides nothing about resolution", () => {
    const basePayload: Format4Payload = {
      v: 4,
      ask: {
        subject: "src/Orders.cs",
        held: ["src/Orders.cs#Post", "src/Missing.cs", "src/Orders.cs#Get"]
      },
      start: { picture: "cards" }
    };
    const ground = makeFixtureGround();

    const matching = resolveLink({ ...basePayload, scan: "7df2a68d" }, ground);
    const mismatched = resolveLink({ ...basePayload, scan: "00001111" }, ground);
    const untagged = resolveLink(basePayload, ground);
    const untaggedGround = resolveLink({ ...basePayload, scan: "00001111" }, { ...ground, scanHash: undefined });
    const badGroundHash = resolveLink({ ...basePayload, scan: "00001111" }, { ...ground, scanHash: "NOTHEX!!" });

    expect(matching.scanMismatch).toBeNull();
    expect(mismatched.scanMismatch).toEqual({ link: "00001111", here: "7df2a68d" });
    expect(untagged.scanMismatch).toBeNull();
    expect(untaggedGround.scanMismatch).toBeNull();
    expect(badGroundHash.scanMismatch).toBeNull();

    // Everything except scanMismatch is identical across all three scan-tag states.
    const withoutMismatch = (r: ReturnType<typeof resolveLink>) => ({
      state: r.state,
      notFound: r.notFound,
      ambiguous: r.ambiguous,
      fromPast: [...r.fromPast],
      droppedSettings: r.droppedSettings
    });
    expect(withoutMismatch(mismatched)).toEqual(withoutMismatch(matching));
    expect(withoutMismatch(untagged)).toEqual(withoutMismatch(matching));
  });

  it("never accepts headings, positional anchors, or case-mismatched names from a link", () => {
    const ground = makeFixtureGround();
    const payload: Format4Payload = {
      v: 4,
      ask: {
        subject: "src/orders.cs",
        held: [
          "src/Orders.cs#Get (method overload 2)",
          "src/Orders.cs#symbol-get-method-overload-2",
          "src/Orders.cs#total"
        ]
      },
      start: { picture: "cards" }
    };
    const result = resolveLink(payload, ground);
    expect(result.state.subject).toBeNull();
    expect(result.state.held).toEqual([]);
    expect(result.notFound).toEqual([
      { field: "subject", text: "src/orders.cs", why: "not in this scan" },
      { field: "held", text: "src/Orders.cs#Get (method overload 2)", why: "not in this scan" },
      { field: "held", text: "src/Orders.cs#symbol-get-method-overload-2", why: "not in this scan" },
      { field: "held", text: "src/Orders.cs#total", why: "not in this scan" }
    ]);
  });

  it("handles carried documents only for document reads and falls back to document top on missing sections", () => {
    const ground = makeFixtureGround();

    // Carried document `board.md` with a missing section opens the top and lists the section in notFound.
    const missingSec = resolveLink({
      v: 4,
      ask: { read: { of: "board.md", as: "document", section: "does-not-exist" } },
      start: { picture: "cards" }
    }, ground);
    expect(missingSec.state.read).toEqual({ of: { kind: "file", path: "board.md" }, as: "document" });
    expect(missingSec.notFound).toEqual([{ field: "read", text: "board.md#does-not-exist", why: "not in this scan" }]);

    // Carried document `board.md` is not a scanned source file, so subject / held / non-document read reject it.
    const asSubject = resolveLink({
      v: 4,
      ask: { subject: "board.md", held: ["board.md"], read: { of: "board.md" } },
      start: { picture: "cards" }
    }, ground);
    expect(asSubject.state.subject).toBeNull();
    expect(asSubject.state.held).toEqual([]);
    expect(asSubject.state.read).toBeNull();
    expect(asSubject.notFound).toHaveLength(3);

    // Scanned Markdown file `docs/README.md` works both as a file and as a document.
    const scannedDoc = resolveLink({
      v: 4,
      ask: { subject: "docs/README.md", read: { of: "docs/README.md", as: "document", section: "intro" } },
      start: { picture: "cards" }
    }, ground);
    expect(scannedDoc.state.subject).toEqual({ kind: "file", path: "docs/README.md" });
    expect(scannedDoc.state.read).toEqual({ of: { kind: "file", path: "docs/README.md" }, as: "document", section: "intro" });
    expect(scannedDoc.notFound).toEqual([]);
  });

  it("keeps today's scan, past-only files/folders, and truly absent names strictly distinct", () => {
    const base = makeFixtureGround();
    const ground: LinkGround = {
      ...base,
      past: {
        hasFile: (path) => path === "src/Deleted.cs",
        hasFolder: (path) => path === "legacy",
        commit: (text) => (text === "abcdef1" ? "abcdef1234567890abcdef1234567890abcdef12" : undefined)
      }
    };

    const result = resolveLink({
      v: 4,
      ask: {
        held: ["src/Orders.cs", "src/Deleted.cs", "legacy/", "src/Deleted.cs#OldRow", "src/NeverExisted.cs"],
        when: "abcdef1"
      },
      start: { picture: "room" }
    }, ground);

    expect(result.state.held).toEqual([
      { kind: "file", path: "src/Orders.cs" },
      { kind: "file", path: "src/Deleted.cs" },
      { kind: "folder", path: "legacy" }
    ]);
    expect(result.fromPast.has(formatAddress({ kind: "file", path: "src/Orders.cs" }))).toBe(false);
    expect(result.fromPast.has(formatAddress({ kind: "file", path: "src/Deleted.cs" }))).toBe(true);
    expect(result.fromPast.has(formatAddress({ kind: "folder", path: "legacy" }))).toBe(true);
    expect(result.notFound).toEqual([
      { field: "held", text: "src/Deleted.cs#OldRow", why: "not known at this precision" },
      { field: "held", text: "src/NeverExisted.cs", why: "not in this scan" }
    ]);
    expect(result.state.when).toBe("abcdef1234567890abcdef1234567890abcdef12");
  });

  it("checks ask.when against ground.commits for exact, unique prefix, ambiguous prefix, and missing commits", () => {
    const ground = makeFixtureGround();

    // Unique prefix
    expect(resolveLink({ v: 4, ask: { when: "f00d123" }, start: { picture: "room" } }, ground).state.when)
      .toBe("f00d1234567890abcdef1234567890abcdef1234");

    // Ambiguous prefix (`a1b2c3d` matches two commits) -> never picks the first!
    const ambig = resolveLink({ v: 4, ask: { when: "a1b2c3d" }, start: { picture: "room" } }, ground);
    expect(ambig.state.when).toBeNull();
    expect(ambig.ambiguous).toEqual([
      {
        field: "when",
        text: "a1b2c3d",
        candidates: [
          "a1b2c3d4e5f60708090a0b0c0d0e0f1011121314",
          "a1b2c3d999999999999999999999999999999999"
        ]
      }
    ]);

    // Missing commit
    const missing = resolveLink({ v: 4, ask: { when: "deadbee" }, start: { picture: "room" } }, ground);
    expect(missing.state.when).toBeNull();
    expect(missing.notFound).toEqual([{ field: "when", text: "deadbee", why: "not in this scan" }]);

    // Empty commits set (scan with no history) rejects any commit honestly
    const noHistory = resolveLink({ v: 4, ask: { when: "f00d123" }, start: { picture: "room" } }, { ...ground, commits: new Set() });
    expect(noHistory.state.when).toBeNull();
    expect(noHistory.notFound).toEqual([{ field: "when", text: "f00d123", why: "not in this scan" }]);
  });

  it("never matches Object.prototype keys and handles file-only scan precision honestly", () => {
    const ground = makeFixtureGround();
    const protoResult = resolveLink({
      v: 4,
      ask: {
        subject: "__proto__",
        held: ["constructor", "toString", "constructor#x", "system:constructor"]
      },
      start: { picture: "cards" }
    }, ground);
    expect(protoResult.state.subject).toBeNull();
    expect(protoResult.state.held).toEqual([]);
    expect(protoResult.notFound).toHaveLength(5);

    const fileOnlyGround: LinkGround = { scan: { paths: new Set(["src/Orders.cs"]) } };
    const precisionResult = resolveLink({
      v: 4,
      ask: {
        held: ["src/Orders.cs", "src/Orders.cs#Post", "internals:src/Orders.cs"]
      },
      start: { picture: "cards" }
    }, fileOnlyGround);
    expect(precisionResult.state.held).toEqual([{ kind: "file", path: "src/Orders.cs" }]);
    expect(precisionResult.notFound).toEqual([
      { field: "held", text: "src/Orders.cs#Post", why: "not known at this precision" },
      { field: "held", text: "internals:src/Orders.cs", why: "not known at this precision" }
    ]);
  });

  it("resolves ask.slice seeds strictly against board systems and regions and drops absent seeds honestly", () => {
    const ground = makeFixtureGround();
    const resolved = resolveLink({
      v: 4,
      ask: {
        held: ["system:gateway"],
        slice: { of: ["system:gateway", "region:payments", "system:missing"], show: "both" }
      },
      start: { picture: "world" }
    }, ground);
    expect(resolved.state.slice).toEqual({
      of: [
        { kind: "system", name: "gateway" },
        { kind: "region", name: "payments" }
      ],
      show: "both"
    });
    expect(resolved.notFound).toEqual([
      { field: "held", text: "system:missing", why: "not in this scan" }
    ]);

    // When every slice seed is absent, state.slice stays null rather than fabricating an empty slice.
    const allMissing = resolveLink({
      v: 4,
      ask: { slice: { of: ["region:GONE"], show: "only" } },
      start: { picture: "world" }
    }, ground);
    expect(allMissing.state.slice).toBeNull();
    expect(allMissing.notFound).toEqual([
      { field: "held", text: "region:GONE", why: "not in this scan" }
    ]);
  });

  it("tells a path only where both of its ends are in this scan, in this scan's own spelling", () => {
    const ground = makeFixtureGround();
    const told = (path: [string, string]) => resolveLink({ v: 4, ask: { story: { path, step: 2 } }, start: { picture: "cards" } }, ground);
    const found = told(["src/Orders.cs#Orders.Post", "src/Client.cs"]).state.story;
    expect(found && "path" in found && [found.path.map(formatAddress), found.step]).toEqual([["src/Orders.cs#Post", "src/Client.cs"], 2]);
    const { state, notFound } = told(["src/Orders.cs", "src/Gone.cs"]);
    expect(state.story).toBeNull();
    expect(notFound).toEqual([{ field: "story", text: "src/Gone.cs", why: "not in this scan" }]);
  });
});
