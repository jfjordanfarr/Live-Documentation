import { afterEach, describe, expect, it, vi } from "vitest";

import { applyLayoutSettings } from "../layout-presets";
import { addPin, EMPTY_PIN_SET, INTERNAL_SYMBOL } from "../views/pin-state";
import type { PinSet } from "../views/pin-state";
import {
  snapshotToPayload,
  payloadToSnapshot,
  compressSnapshot,
  decompressSnapshot,
  scrubSnapshot,
  resolveSharedLocalLayout,
  readUrlState,
  writeUrlState,
  DEFAULT_SNAPSHOT,
} from "./compressed-url-state";
import type { UrlStateSnapshot, CompressedPayload } from "./compressed-url-state";
import { getDefaultTuning } from "./local-storage";

// ─── snapshotToPayload ─────────────────────────────────────────────

describe("snapshotToPayload", () => {
  it("omits all optional fields for default snapshot", () => {
    const payload = snapshotToPayload(DEFAULT_SNAPSHOT);
    expect(payload).toEqual({ v: 3 });
  });

  it("includes view when non-default", () => {
    const snap: UrlStateSnapshot = { ...DEFAULT_SNAPSHOT, view: "world" };
    const payload = snapshotToPayload(snap);
    expect(payload.w).toBe("world");
  });

  it("includes selected node when present", () => {
    const snap: UrlStateSnapshot = { ...DEFAULT_SNAPSHOT, selectedNodeId: "packages/engine/src/types.ts" };
    const payload = snapshotToPayload(snap);
    expect(payload.n).toBe("packages/engine/src/types.ts");
  });

  it("includes pins when non-empty", () => {
    const pinSet: PinSet = {
      entries: [
        { nodeId: "a.ts", symbol: "Foo" },
        { nodeId: "b.ts", symbol: "Bar", hopIndex: 2 },
      ],
    };
    const snap: UrlStateSnapshot = { ...DEFAULT_SNAPSHOT, pinSet };
    const payload = snapshotToPayload(snap);
    expect(payload.p).toEqual([
      { n: "a.ts", s: "Foo" },
      { n: "b.ts", s: "Bar", h: 2 },
    ]);
  });

  it("shares explicit card rows independently of pins, descriptions and layout settings", () => {
    const expandedCards = new Map([["b.ts", "all"], ["a.ts", "connected"]] as const);
    const snapshot = { ...DEFAULT_SNAPSHOT, expandedCards };
    expect(snapshotToPayload(snapshot)).toEqual({ v: 3, r: [["a.ts", "connected"], ["b.ts", "all"]] });
    expect(decompressSnapshot(compressSnapshot(snapshot))).toEqual(snapshot);
    expect(snapshotToPayload({ ...snapshot, expandedCards: new Map() })).toEqual({ v: 3 });
  });

  it("includes filters as a clean 5-tuple in sidebar order when any switch is unchecked", () => {
    const snap: UrlStateSnapshot = {
      ...DEFAULT_SNAPSHOT,
      filters: { showCode: true, showTests: false, showAssets: true, showDocs: true, showUnsupported: true },
    };
    const payload = snapshotToPayload(snap);
    expect(payload.f).toEqual([1, 0, 1, 1, 1]);
  });

  it("leaves out the filters when all five Display switches are checked (cold start), and encodes any unchecked switch in f without r/j keys", () => {
    expect(DEFAULT_SNAPSHOT.filters).toEqual({ showCode: true, showTests: true, showAssets: true, showDocs: true, showUnsupported: true });
    expect(snapshotToPayload(DEFAULT_SNAPSHOT).f).toBeUndefined();
    const docsOff = snapshotToPayload({ ...DEFAULT_SNAPSHOT, filters: { ...DEFAULT_SNAPSHOT.filters, showDocs: false } });
    expect(docsOff.f).toEqual([1, 1, 1, 0, 1]);
    expect("r" in docsOff).toBe(false);
    expect("j" in docsOff).toBe(false);
    expect(decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, filters: { ...DEFAULT_SNAPSHOT.filters, showDocs: false } })).filters)
      .toEqual({ showCode: true, showTests: true, showAssets: true, showDocs: false, showUnsupported: true });
  });

  it("carries the directories shown for their connected files under a letter of their own, and none when there are none", () => {
    expect(snapshotToPayload(DEFAULT_SNAPSHOT).m).toBeUndefined();
    expect(snapshotToPayload({ ...DEFAULT_SNAPSHOT, openConnected: new Set(["b", "a/c"]) }).m).toEqual(["a/c", "b"]);
    expect([...decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, openConnected: new Set(["lib"]) })).openConnected ?? []]).toEqual(["lib"]);
    expect(payloadToSnapshot({ v: 3 }).openConnected).toBeUndefined();
  });

  it("round-trips every individual Display switch (Show Code, Show Tests, Show Assets, Show Docs, Show Unsupported Files)", () => {
    const keys = ["showCode", "showTests", "showAssets", "showDocs", "showUnsupported"] as const;
    for (let index = 0; index < keys.length; index++) {
      const key = keys[index];
      const filters = { ...DEFAULT_SNAPSHOT.filters, [key]: false };
      const payload = snapshotToPayload({ ...DEFAULT_SNAPSHOT, filters });
      const expectedTuple = [1, 1, 1, 1, 1];
      expectedTuple[index] = 0;
      expect(payload.f, key).toEqual(expectedTuple);
      expect(decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, filters })).filters, key).toEqual(filters);
    }
    const allOff = { showCode: false, showTests: false, showAssets: false, showDocs: false, showUnsupported: false };
    expect(snapshotToPayload({ ...DEFAULT_SNAPSHOT, filters: allOff }).f).toEqual([0, 0, 0, 0, 0]);
    expect(decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, filters: allOff })).filters).toEqual(allOff);
  });
});

// ─── payloadToSnapshot ─────────────────────────────────────────────

describe("payloadToSnapshot", () => {
  it("drops invalid row levels and stale files without changing the subject or retaining any files", () => {
    const r = [null, 1, "all", {}, [3, "all"], ["", "connected"], ["a.ts", "collapsed"], ["a.ts", 1],
      ["b.ts", "all", "extra"], ["c.ts", "connected"], ["gone.ts", "all"]];
    const snapshot = payloadToSnapshot({ v: 3, n: "a.ts", r: r as never });
    expect(snapshot.expandedCards).toEqual(new Map([["c.ts", "connected"], ["gone.ts", "all"]]));
    const scrubbed = scrubSnapshot(snapshot, new Map([["a.ts", {}], ["c.ts", {}]]));
    expect(snapshotToPayload(scrubbed)).toEqual({ v: 3, n: "a.ts", r: [["c.ts", "connected"]] });
    expect(scrubSnapshot(snapshot, new Map()).expandedCards).toBeUndefined();
    expect(payloadToSnapshot({ v: 3, r: true as never }).expandedCards).toBeUndefined();
  });

  it("returns all-checked defaults for minimal payload", () => {
    const snap = payloadToSnapshot({ v: 3 });
    expect(snap.view).toBe("map");
    expect(snap.selectedNodeId).toBeNull();
    expect(snap.pinSet).toEqual(EMPTY_PIN_SET);
    expect(snap.openDirectories.size).toBe(0);
    expect(snap.filters).toEqual({ showCode: true, showTests: true, showAssets: true, showDocs: true, showUnsupported: true });
  });

  it("restores all fields from a full payload", () => {
    const payload: CompressedPayload = {
      v: 1,
      w: "graph",
      n: "foo.ts",
      p: [{ n: "a.ts", s: "X", h: 0 }],
      e: ["dir1", "dir2"],
      c: ["card1.ts", "card2.ts"],
      t: [10, 20, 2],
      f: [1, 0, 1, 0, 1],
    };
    const snap = payloadToSnapshot(payload);
    expect(snap.view).toBe("map");
    expect(snap.perspective).toBe("3d");
    expect(snap.selectedNodeId).toBe("foo.ts");
    expect(snap.pinSet.entries).toHaveLength(1);
    expect(snap.pinSet.entries[0].nodeId).toBe("a.ts");
    expect(snap.pinSet.entries[0].hopIndex).toBe(0);
    expect(snap.openDirectories).toEqual(new Set());
    expect(snap.filters).toEqual({ showCode: true, showTests: false, showAssets: true, showDocs: false, showUnsupported: true });
  });

  it("returns defaults for invalid version", () => {
    const snap = payloadToSnapshot({ v: 0 } as CompressedPayload);
    expect(snap).toEqual(DEFAULT_SNAPSHOT);
  });

  it("returns defaults for negative version", () => {
    const snap = payloadToSnapshot({ v: -1 } as CompressedPayload);
    expect(snap).toEqual(DEFAULT_SNAPSHOT);
  });

  it("handles missing optional fields gracefully", () => {
    // A future v1 payload might have some fields omitted
    const payload: CompressedPayload = { v: 1, w: "sources" };
    const snap = payloadToSnapshot(payload);
    expect(snap.view).toBe("sources");
    expect(snap.pinSet).toEqual(EMPTY_PIN_SET);
    expect(snap.openDirectories.size).toBe(0);
  });
});

// ─── Round-trip (compress → decompress) ────────────────────────────

describe("compress/decompress round-trip", () => {
  it("round-trips the default snapshot", () => {
    const compressed = compressSnapshot(DEFAULT_SNAPSHOT);
    const restored = decompressSnapshot(compressed);
    expect(restored.view).toBe(DEFAULT_SNAPSHOT.view);
    expect(restored.selectedNodeId).toBe(DEFAULT_SNAPSHOT.selectedNodeId);
    expect(restored.pinSet).toEqual(DEFAULT_SNAPSHOT.pinSet);
    expect(restored.filters).toEqual(DEFAULT_SNAPSHOT.filters);
  });

  it("preserves explicit Off and custom shell depth in a shared link over the factory defaults", () => {
    const snapshot = { ...DEFAULT_SNAPSHOT, layout: { forceGraph: { groupWrappers: "off" as const, shellDepth: 4 } } };
    const restored = decompressSnapshot(compressSnapshot(snapshot));
    expect(restored.layout).toEqual(snapshot.layout);
    expect(applyLayoutSettings(getDefaultTuning(), restored.layout).forceGraph).toMatchObject({ groupWrappers: "off", shellDepth: 4 });
  });

  it("keeps the viewer's preferences for fields omitted by an older or partial shared link", () => {
    const tuning = getDefaultTuning();
    tuning.forceGraph.groupWrappers = "off";
    tuning.forceGraph.shellDepth = 4;
    expect(applyLayoutSettings(tuning, payloadToSnapshot({ v: 3 }).layout).forceGraph).toMatchObject({ groupWrappers: "off", shellDepth: 4 });
    const restored = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: { forceGraph: { gravity: 0.03 } } }));
    expect(applyLayoutSettings(tuning, restored.layout).forceGraph).toMatchObject({ groupWrappers: "off", shellDepth: 4, gravity: 0.03 });
  });

  it("round-trips a complex snapshot with pins, a 3D perspective, directories and filters", () => {
    const original: UrlStateSnapshot = {
      view: "map",
      perspective: "3d",
      spatialLayout: "structure",
      selectedNodeId: "packages/server/src/index.ts",
      pinSet: {
        entries: [
          { nodeId: "a.ts", symbol: "ClassA" },
          { nodeId: "b.ts", symbol: "fnB", hopIndex: 1 },
          { nodeId: "c.ts", symbol: "TypeC", hopIndex: 2 },
        ],
      },
      openDirectories: new Set(["packages/server/src", "packages/client"]),
      filters: { showCode: true, showTests: false, showAssets: false, showDocs: false, showUnsupported: true },
      destination: { kind: "file", nodeId: "b.ts", symbol: "fnB" },
      reachFrom: { kind: "directory", directory: "packages/client" },
      commit: "d23a6f90817839b94b8d2d3908bfa5afc022ee22",
      authors: true,
    };

    const compressed = compressSnapshot(original);
    const restored = decompressSnapshot(compressed);
    expect(restored.commit).toBe(original.commit);
    expect(restored.authors).toBe(true);

    expect(restored.view).toBe(original.view);
    expect(restored.perspective).toBe("3d");
    expect(restored.spatialLayout).toBe("structure");
    expect(restored.selectedNodeId).toBe(original.selectedNodeId);
    expect(restored.destination).toEqual(original.destination);
    expect(restored.reachFrom).toEqual(original.reachFrom);
    expect([...restored.openDirectories].sort()).toEqual(["packages/client", "packages/server/src"]);
    expect(restored.pinSet.entries).toHaveLength(3);
    expect(restored.pinSet.entries[1].hopIndex).toBe(1);
    expect(restored.openDirectories).toEqual(original.openDirectories);
    expect(restored.filters).toEqual({ showCode: true, showTests: false, showAssets: false, showDocs: false, showUnsupported: true });
  });

  it("produces a string that survives the query string", () => {
    const snap: UrlStateSnapshot = {
      ...DEFAULT_SNAPSHOT,
      selectedNodeId: "packages/engine/src/live-docs/adapters/typescript.ts",
      pinSet: {
        entries: [
          { nodeId: "packages/engine/src/live-docs/adapters/typescript.ts", symbol: "extractPublicSymbols" },
        ],
      },
    };
    const compressed = compressSnapshot(snap);
    // lz-string's URI alphabet is letters, digits, "+", "-" and "$"; a "+" reads back from a
    // query string as a space, which the decoder restores, so the round trip is what matters.
    expect(compressed).toMatch(/^[A-Za-z0-9+\-$]+$/u);
    const readBack = new URLSearchParams(`s=${compressed}`).get("s") ?? "";
    expect(decompressSnapshot(readBack).selectedNodeId).toBe(snap.selectedNodeId);
    expect(decompressSnapshot(readBack).pinSet).toEqual(snap.pinSet);
  });

  it("returns default snapshot for corrupted input", () => {
    const restored = decompressSnapshot("not-valid-compressed-data!!!");
    expect(restored).toEqual(DEFAULT_SNAPSHOT);
  });

  it("returns default snapshot for empty string", () => {
    const restored = decompressSnapshot("");
    expect(restored).toEqual(DEFAULT_SNAPSHOT);
  });
});

// ─── scrubSnapshot ─────────────────────────────────────────────────

describe("scrubSnapshot", () => {
  /** Minimal node-like map for look-ups. */
  function makeNodeMap(...ids: string[]): Map<string, unknown> {
    return new Map(ids.map(id => [id, {}]));
  }

  it("passes through a fully valid snapshot unchanged", () => {
    const nodesById = makeNodeMap("pkg/src/a.ts", "pkg/src/b.ts");
    const snap: UrlStateSnapshot = {
      ...DEFAULT_SNAPSHOT,
      openDirectories: new Set(["pkg/src"]),
      selectedNodeId: "pkg/src/b.ts",
      pinSet: { entries: [{ nodeId: "pkg/src/a.ts", symbol: "Foo" }] },
    };
    const result = scrubSnapshot(snap, nodesById);
    expect([...result.openDirectories]).toEqual(["pkg/src"]);
    expect(result.selectedNodeId).toBe("pkg/src/b.ts");
    expect(result.pinSet.entries).toHaveLength(1);
  });

  it("drops stale expanded directories while keeping docs-only directories backed by related:* nodes", () => {
    const nodesById = makeNodeMap("pkg/src/a.ts", "related:docs/guides/intro.md");
    const snap: UrlStateSnapshot = {
      ...DEFAULT_SNAPSHOT,
      openDirectories: new Set(["pkg/src", "docs/guides", "deleted/dir"]),
    };
    const result = scrubSnapshot(snap, nodesById);
    expect([...result.openDirectories].sort()).toEqual(["docs/guides", "pkg/src"]);
  });


  it("drops all-stale pins (falls to empty pinSet)", () => {
    const nodesById = makeNodeMap("pkg/src/a.ts");
    const snap: UrlStateSnapshot = {
      ...DEFAULT_SNAPSHOT,
      pinSet: {
        entries: [
          { nodeId: "deleted/x.ts", symbol: "X" },
          { nodeId: "deleted/y.ts", symbol: "Y" },
        ],
      },
    };
    const result = scrubSnapshot(snap, nodesById);
    expect(result.pinSet.entries).toHaveLength(0);
  });

  it("keeps valid pins and drops stale ones", () => {
    const nodesById = makeNodeMap("pkg/src/a.ts");
    const snap: UrlStateSnapshot = {
      ...DEFAULT_SNAPSHOT,
      pinSet: {
        entries: [
          { nodeId: "pkg/src/a.ts", symbol: "Foo" },
          { nodeId: "deleted/x.ts", symbol: "Bar" },
        ],
      },
    };
    const result = scrubSnapshot(snap, nodesById);
    expect(result.pinSet.entries).toHaveLength(1);
    expect(result.pinSet.entries[0].nodeId).toBe("pkg/src/a.ts");
  });

  it("clears stale selectedNodeId", () => {
    const nodesById = makeNodeMap("pkg/src/a.ts");
    const snap: UrlStateSnapshot = {
      ...DEFAULT_SNAPSHOT,
      selectedNodeId: "deleted/file.ts",
    };
    const result = scrubSnapshot(snap, nodesById);
    expect(result.selectedNodeId).toBeNull();
  });

  it("preserves perspective and filters untouched", () => {
    const nodesById = makeNodeMap("a.ts");
    const snap: UrlStateSnapshot = {
      ...DEFAULT_SNAPSHOT,
      filters: { showTests: false, showAssets: true },
    };
    const result = scrubSnapshot(snap, nodesById);
    expect(result.filters).toEqual({ showTests: false, showAssets: true });
  });
});

// ─── The Local Map's opened directories (2026-10-08) ──────────────

describe("the opened directories", () => {
  it("ride the payload as `d`, sorted, and are left out when none is opened", () => {
    expect(snapshotToPayload(DEFAULT_SNAPSHOT).d).toBeUndefined();
    const payload = snapshotToPayload({ ...DEFAULT_SNAPSHOT, openDirectories: new Set(["b", "a/c"]) });
    expect(payload.d).toEqual(["a/c", "b"]);
    expect([...payloadToSnapshot({ v: 1, d: ["x/y"] }).openDirectories]).toEqual(["x/y"]);
    expect(payloadToSnapshot({ v: 1 }).openDirectories.size).toBe(0);
  });

  it("are scrubbed to those with a live file under them", () => {
    const nodes = new Map([["a/b/c.ts", {}], ["d.ts", {}]]);
    const scrubbed = scrubSnapshot({ ...DEFAULT_SNAPSHOT, openDirectories: new Set(["a", "a/b", "a/bc", "gone", ""]) }, nodes);
    expect([...scrubbed.openDirectories].sort()).toEqual(["", "a", "a/b"]);
  });
});

describe("the 3D map's popped bubbles (2026-12-01)", () => {
  it("ride the payload as `k`, sorted, are omitted when empty, and stay backward-compatible with older links", () => {
    expect(snapshotToPayload(DEFAULT_SNAPSHOT).k).toBeUndefined();
    expect(snapshotToPayload({ ...DEFAULT_SNAPSHOT, poppedDirectories: new Set() }).k).toBeUndefined();
    const payload = snapshotToPayload({ ...DEFAULT_SNAPSHOT, perspective: "3d", poppedDirectories: new Set(["scripts/live-docs", "packages/explorer"]) });
    expect(payload.k).toEqual(["packages/explorer", "scripts/live-docs"]);

    const restored = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", poppedDirectories: new Set(["scripts/live-docs", ""]) }));
    expect([...(restored.poppedDirectories ?? [])].sort()).toEqual(["", "scripts/live-docs"]);

    // Older v1/v2/v3 payloads without `k` decode cleanly with no popped bubbles.
    for (const version of [1, 2, 3]) expect(payloadToSnapshot({ v: version }).poppedDirectories).toBeUndefined();
    // Malformed `k` values are ignored safely without dropping valid exploration state.
    const malformed = payloadToSnapshot({ v: 3, n: "src/a.ts", k: "scripts" as unknown as string[] });
    expect(malformed.selectedNodeId).toBe("src/a.ts");
    expect(malformed.poppedDirectories).toBeUndefined();
    expect([...(payloadToSnapshot({ v: 3, k: ["scripts", 7 as unknown as string, "packages"] }).poppedDirectories ?? [])].sort()).toEqual(["packages", "scripts"]);
  });

  it("are scrubbed to directories holding a live file or historical directory", () => {
    const nodes = new Map([["packages/explorer/a.ts", {}], ["root.ts", {}]]);
    const scrubbed = scrubSnapshot(
      { ...DEFAULT_SNAPSHOT, perspective: "3d", poppedDirectories: new Set(["packages", "packages/explorer", "packages/exp", "gone", "", "old/dir"]) },
      nodes,
      undefined,
      directory => directory === "old/dir"
    );
    expect([...(scrubbed.poppedDirectories ?? [])].sort()).toEqual(["", "old/dir", "packages", "packages/explorer"]);
    const allStale = scrubSnapshot({ ...DEFAULT_SNAPSHOT, poppedDirectories: new Set(["gone"]) }, nodes);
    expect(allStale.poppedDirectories).toBeUndefined();
  });
});

describe("retired view migration", () => {
  it("keeps the deepest opened folders and pins of old Membrane Map links", () => {
    const migrated = payloadToSnapshot({ v: 1, w: "membrane", n: "a/b/file.ts", e: ["a", "a/b", "other"], p: [{ n: "a/b/file.ts", s: "run" }], t: [50, -40, 2], c: ["a/b/file.ts"] });
    expect(migrated.view).toBe("map");
    expect(migrated.perspective).toBe("2d");
    expect(migrated.openDirectories).toEqual(new Set(["a/b", "other"]));
    expect(migrated.pinSet.entries).toEqual([{ nodeId: "a/b/file.ts", symbol: "run" }]);
    expect(snapshotToPayload(migrated)).toEqual({ v: 3, n: "a/b/file.ts", d: ["a/b", "other"], p: [{ n: "a/b/file.ts", s: "run" }] });
  });
  it("retains the representation while another view is active", () => {
    const snapshot = { ...DEFAULT_SNAPSHOT, view: "sources" as const, perspective: "3d" as const };
    expect(decompressSnapshot(compressSnapshot(snapshot))).toEqual(snapshot);
  });
});

describe("the path's destination", () => {
  it("is omitted when none is asked, and rides the payload as a file, a file's symbol or a directory", () => {
    expect(snapshotToPayload(DEFAULT_SNAPSHOT).x).toBeUndefined();
    const file = snapshotToPayload({ ...DEFAULT_SNAPSHOT, destination: { kind: "file", nodeId: "b.ts" } });
    expect(file.x).toEqual({ n: "b.ts" });
    const symbol = snapshotToPayload({ ...DEFAULT_SNAPSHOT, destination: { kind: "file", nodeId: "b.ts", symbol: "run" } });
    expect(symbol.x).toEqual({ n: "b.ts", s: "run" });
    const directory = snapshotToPayload({ ...DEFAULT_SNAPSHOT, destination: { kind: "directory", directory: "src" } });
    expect(directory.x).toEqual({ d: "src" });
    for (const snapshot of [
      { ...DEFAULT_SNAPSHOT, destination: { kind: "file", nodeId: "b.ts", symbol: "run" } as const },
      { ...DEFAULT_SNAPSHOT, destination: { kind: "directory", directory: "" } as const }
    ]) {
      expect(decompressSnapshot(compressSnapshot(snapshot)).destination).toEqual(snapshot.destination);
    }
    expect(payloadToSnapshot({ v: 2 }).destination).toBeNull();
    expect(payloadToSnapshot({ v: 2, x: { n: 7 } as unknown as { n: string } }).destination).toBeNull();
  });

  it("is scrubbed when its file is gone or its directory holds no live file, and kept otherwise", () => {
    const nodes = new Map([["src/a.ts", {}], ["src/b.ts", {}]]);
    const scrub = (destination: UrlStateSnapshot["destination"]) => scrubSnapshot({ ...DEFAULT_SNAPSHOT, destination }, nodes).destination;
    expect(scrub({ kind: "file", nodeId: "src/b.ts", symbol: "run" })).toEqual({ kind: "file", nodeId: "src/b.ts", symbol: "run" });
    expect(scrub({ kind: "file", nodeId: "gone.ts" })).toBeNull();
    expect(scrub({ kind: "directory", directory: "src" })).toEqual({ kind: "directory", directory: "src" });
    expect(scrub({ kind: "directory", directory: "" })).toEqual({ kind: "directory", directory: "" });
    expect(scrub({ kind: "directory", directory: "lib" })).toBeNull();
  });
});

describe("the Knowledge Center panel's start", () => {
  it("is omitted for the entry points, rides the payload apart from the path's destination, and is scrubbed like it", () => {
    expect(snapshotToPayload(DEFAULT_SNAPSHOT).a).toBeUndefined();
    const file = snapshotToPayload({ ...DEFAULT_SNAPSHOT, reachFrom: { kind: "file", nodeId: "src/cli.ts" }, destination: { kind: "directory", directory: "src" } });
    expect(file.a).toEqual({ n: "src/cli.ts" });
    expect(file.x).toEqual({ d: "src" });
    for (const reachFrom of [{ kind: "file", nodeId: "src/cli.ts" } as const, { kind: "directory", directory: "scripts" } as const]) {
      expect(decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, reachFrom })).reachFrom).toEqual(reachFrom);
    }
    expect(payloadToSnapshot({ v: 2 }).reachFrom).toBeNull();
    const nodes = new Map([["src/a.ts", {}]]);
    expect(scrubSnapshot({ ...DEFAULT_SNAPSHOT, reachFrom: { kind: "file", nodeId: "src/a.ts" } }, nodes).reachFrom).toEqual({ kind: "file", nodeId: "src/a.ts" });
    expect(scrubSnapshot({ ...DEFAULT_SNAPSHOT, reachFrom: { kind: "file", nodeId: "gone.ts" } }, nodes).reachFrom).toBeNull();
    expect(scrubSnapshot({ ...DEFAULT_SNAPSHOT, reachFrom: { kind: "directory", directory: "lib" } }, nodes).reachFrom).toBeNull();
  });
});

describe("the moment of the history (2026-10-18)", () => {
  it("rides the payload as the commit `h` and the authors toggle `b`, both left out for today without authors", () => {
    expect(snapshotToPayload(DEFAULT_SNAPSHOT).h).toBeUndefined();
    expect(snapshotToPayload(DEFAULT_SNAPSHOT).b).toBeUndefined();
    const payload = snapshotToPayload({ ...DEFAULT_SNAPSHOT, commit: "abc12345", authors: true });
    expect(payload.h).toBe("abc12345");
    expect(payload.b).toBe(true);
    expect(payloadToSnapshot({ v: 3 })).toMatchObject({ commit: null, authors: false });
    expect(payloadToSnapshot({ v: 3, h: " abc12345 ", b: true })).toMatchObject({ commit: "abc12345", authors: true });
    expect(payloadToSnapshot({ v: 3, h: "" }).commit).toBeNull();
    expect(payloadToSnapshot({ v: 3, h: 7 as unknown as string, b: "yes" as unknown as boolean })).toMatchObject({ commit: null, authors: false });
    // An older link names no moment.
    expect(payloadToSnapshot({ v: 1, w: "graph" })).toMatchObject({ commit: null, authors: false });
  });

  it("survives the scrub against the live nodes, since whether the commit is in the history is the sequence's to say", () => {
    const scrubbed = scrubSnapshot({ ...DEFAULT_SNAPSHOT, commit: "abc12345", authors: true }, new Map([["a.ts", {}]]));
    expect(scrubbed.commit).toBe("abc12345");
    expect(scrubbed.authors).toBe(true);
  });
});

describe("explicitly open reader evidence", () => {
  it("keeps discovered context in a closed-reader address and validates it independently of pins", () => {
    const nodes = new Map([["src/a.ts", { publicSymbols: [] }]]);
    const discovery = { kind: "file", nodeId: "src/a.ts" } as const;
    const snapshot = { ...DEFAULT_SNAPSHOT, discovery, inspection: null };
    const restored = scrubSnapshot(decompressSnapshot(compressSnapshot(snapshot)), nodes);
    expect(restored.discovery).toEqual(discovery);
    expect(restored.inspection).toBeNull();
    expect(restored.pinSet).toEqual(EMPTY_PIN_SET);
    expect(scrubSnapshot({ ...snapshot, discovery: { kind: "file", nodeId: "gone.ts" } }, nodes).discovery).toBeNull();
    expect(scrubSnapshot({ ...snapshot, discovery: { kind: "directory", directory: "old" } }, nodes, {}, directory => directory === "old").discovery)
      .toEqual({ kind: "directory", directory: "old" });
    // An older address leaves the field absent; the root derives its initial discovery from valid open evidence.
    expect(scrubSnapshot(payloadToSnapshot({ v: 3, i: { n: "src/a.ts" } }), nodes)).toMatchObject({ inspection: discovery });
  });

  it("round-trips a file symbol, a directory and a bundled document without changing the subject", () => {
    const subject = "src/a.ts";
    for (const inspection of [
      { kind: "file", nodeId: "src/b.ts", symbol: "run" } as const,
      { kind: "directory", directory: "" } as const,
      { kind: "directory", directory: "src" } as const,
      { kind: "bundled-doc", path: "docs/guide.md" } as const,
      { kind: "bundled-doc", path: "docs/guide.md", fragment: "turn-24" } as const
    ]) {
      const restored = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, selectedNodeId: subject, inspection }));
      expect(restored.selectedNodeId).toBe(subject);
      expect(restored.inspection).toEqual(inspection);
    }
    expect(payloadToSnapshot({ v: 3, n: subject }).inspection).toBeNull();
    expect(payloadToSnapshot({ v: 3, i: { n: 7 } as unknown as { n: string } }).inspection).toBeNull();
  });

  it("reads the declared wire targets without promoting evidence to the map subject", () => {
    expect(payloadToSnapshot({ v: 3, n: "src/a.ts", i: { n: "src/b.ts", s: "run" } })).toMatchObject({
      selectedNodeId: "src/a.ts", inspection: { kind: "file", nodeId: "src/b.ts", symbol: "run" }
    });
    expect(payloadToSnapshot({ v: 3, i: { m: "guide.notes", a: "a-section" } }).inspection).toEqual({
      kind: "bundled-doc", path: "guide.notes", fragment: "a-section"
    });
    expect(snapshotToPayload({ ...DEFAULT_SNAPSHOT, inspection: { kind: "bundled-doc", path: "guide.notes", fragment: "a-section" } }).i)
      .toEqual({ m: "guide.notes", a: "a-section" });
    for (const version of [1, 2, 3]) expect(payloadToSnapshot({ v: version, n: "src/a.ts" }).inspection).toBeNull();
  });

  it("leaves malformed or ambiguous evidence closed without discarding valid navigation", () => {
    for (const value of [null, [], "src/b.ts", 7, {}, { n: "" }, { m: "" }, { d: false }, { n: "src/b.ts", d: "src" }, { n: 7, m: "guide.md" }]) {
      const snapshot = payloadToSnapshot({ v: 3, n: "src/a.ts", i: value as CompressedPayload["i"] });
      expect(snapshot.selectedNodeId).toBe("src/a.ts");
      expect(snapshot.inspection).toBeNull();
    }
  });

  it("closes evidence by omitting only its target from the portable state", () => {
    const open: UrlStateSnapshot = {
      ...DEFAULT_SNAPSHOT,
      selectedNodeId: "src/a.ts",
      pinSet: addPin(EMPTY_PIN_SET, "src/b.ts", "run"),
      destination: { kind: "file", nodeId: "src/c.ts" },
      inspection: { kind: "file", nodeId: "src/b.ts", symbol: "run" }
    };
    const payload = snapshotToPayload({ ...open, inspection: null });
    expect(payload.i).toBeUndefined();
    expect(payload.n).toBe("src/a.ts");
    expect(payload.p).toEqual([{ n: "src/b.ts", s: "run" }]);
    expect(payload.x).toEqual({ n: "src/c.ts" });
    expect(payloadToSnapshot(payload).inspection).toBeNull();
    expect(open.inspection).toEqual({ kind: "file", nodeId: "src/b.ts", symbol: "run" });
  });

  it("scrubs deleted targets and stale symbols while preserving the subject and other exploration state", () => {
    const nodes = new Map<string, unknown>([
      ["src/a.ts", { publicSymbols: ["start"] }],
      ["src/b.ts", { publicSymbols: ["run"] }]
    ]);
    const base = { ...DEFAULT_SNAPSHOT, selectedNodeId: "src/a.ts", pinSet: addPin(EMPTY_PIN_SET, "src/b.ts", "*") };
    const scrub = (inspection: UrlStateSnapshot["inspection"]) => scrubSnapshot({ ...base, inspection }, nodes, { "docs/guide.md": "" });
    expect(scrub({ kind: "file", nodeId: "src/b.ts", symbol: "run" }).inspection).toEqual({ kind: "file", nodeId: "src/b.ts", symbol: "run" });
    expect(scrub({ kind: "file", nodeId: "src/b.ts", symbol: "gone" }).inspection).toEqual({ kind: "file", nodeId: "src/b.ts" });
    expect(scrub({ kind: "file", nodeId: "gone.ts" }).inspection).toBeNull();
    expect(scrub({ kind: "directory", directory: "src" }).inspection).toEqual({ kind: "directory", directory: "src" });
    expect(scrub({ kind: "directory", directory: "gone" }).inspection).toBeNull();
    expect(scrub({ kind: "bundled-doc", path: "docs/guide.md" }).inspection).toEqual({ kind: "bundled-doc", path: "docs/guide.md" });
    expect(scrub({ kind: "bundled-doc", path: "docs/guide.md", fragment: "turn-24" }).inspection)
      .toEqual({ kind: "bundled-doc", path: "docs/guide.md", fragment: "turn-24" });
    expect(scrub({ kind: "bundled-doc", path: "docs/missing.md" }).inspection).toBeNull();
    expect(scrub({ kind: "bundled-doc", path: "toString" }).inspection).toBeNull();
    expect(scrub({ kind: "file", nodeId: "gone.ts" }).selectedNodeId).toBe("src/a.ts");
    expect(scrub({ kind: "file", nodeId: "gone.ts" }).pinSet).toEqual(base.pinSet);
  });

  it("keeps the file's internal endpoint distinct from its public symbols and whole-file retention", () => {
    const nodes = new Map([["src/a.ts", { publicSymbols: ["start"] }], ["src/b.ts", { publicSymbols: ["run"] }]]);
    const snapshot: UrlStateSnapshot = {
      ...DEFAULT_SNAPSHOT,
      selectedNodeId: "src/a.ts",
      inspection: { kind: "file", nodeId: "src/b.ts", symbol: INTERNAL_SYMBOL },
      pinSet: addPin(EMPTY_PIN_SET, "src/b.ts", INTERNAL_SYMBOL)
    };
    const restored = scrubSnapshot(decompressSnapshot(compressSnapshot(snapshot)), nodes);
    expect(restored.inspection).toEqual({ kind: "file", nodeId: "src/b.ts", symbol: INTERNAL_SYMBOL });
    expect(restored.selectedNodeId).toBe("src/a.ts");
    expect(restored.pinSet.entries).toEqual([{ nodeId: "src/b.ts", symbol: INTERNAL_SYMBOL }]);
    expect(nodes.get("src/b.ts")?.publicSymbols).toEqual(["run"]);
  });
});

describe("independently shared reading", () => {
  it("keeps explicit full-text presentation through links and stale-symbol fallback", () => {
    const targets = [
      { kind: "file" as const, nodeId: "src/a.ts", symbol: "run", presentation: "reading" as const },
      { kind: "directory" as const, directory: "src", presentation: "reading" as const },
      { kind: "bundled-doc" as const, path: "guide.md", fragment: "details", presentation: "reading" as const }
    ] as const;
    const nodes = new Map([["src/a.ts", { publicSymbols: ["run"] }]]);
    for (const inspection of targets) {
      const roundTrip = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, inspection }));
      expect(scrubSnapshot(roundTrip, nodes, { "guide.md": "# Guide" }).inspection).toEqual(inspection);
    }
    expect(scrubSnapshot({ ...DEFAULT_SNAPSHOT, inspection: { ...targets[0], symbol: "gone" } }, nodes).inspection)
      .toEqual({ kind: "file", nodeId: "src/a.ts", presentation: "reading" });
  });

  it("restores open unpinned text and folded pinned text while dropping only stale reading targets", () => {
    const pins = addPin(EMPTY_PIN_SET, "src/caller.ts", "*");
    const reading = [
      { nodeId: "src/caller.ts", open: false },
      { nodeId: "src/provider.ts", open: true },
      { nodeId: "src/provider.ts", symbol: "Walk (interface)", open: false },
      { nodeId: "gone.ts", open: true },
      { nodeId: "src/provider.ts", symbol: "walk", open: true }
    ];
    const snapshot = { ...DEFAULT_SNAPSHOT, pinSet: pins, reading };
    const decoded = decompressSnapshot(compressSnapshot(snapshot));
    expect(decoded.reading).toEqual(reading);
    const restored = scrubSnapshot(decoded, new Map([
      ["src/caller.ts", { publicSymbols: [] }],
      ["src/provider.ts", { publicSymbols: ["Walk (interface)", "walk (function)"] }]
    ]));
    expect(restored.reading).toEqual(reading.slice(0, 3));
    expect(restored.pinSet).toEqual(pins);
    expect(restored.selectedNodeId).toBeNull();
    expect(snapshotToPayload(DEFAULT_SNAPSHOT).u).toBeUndefined();
    expect(payloadToSnapshot({ v: 3, u: [null, { nodeId: "a", open: "false" }] as never }).reading).toEqual([]);
  });
});

describe("shared link 2D Structure vs Flow layout preservation (2026-12-06)", () => {
  it("omits z for DEFAULT_SNAPSHOT and round-trips explicit structure or flow on pinned-file and open-directory links", () => {
    expect(snapshotToPayload(DEFAULT_SNAPSHOT).z).toBeUndefined();
    expect(decompressSnapshot(compressSnapshot(DEFAULT_SNAPSHOT)).localLayout).toBeUndefined();

    for (const localLayout of ["structure", "flow"] as const) {
      const pinnedFile: UrlStateSnapshot = {
        ...DEFAULT_SNAPSHOT,
        selectedNodeId: "src/a.ts",
        pinSet: addPin(EMPTY_PIN_SET, "src/a.ts", "*"),
        localLayout
      };
      const payload = snapshotToPayload(pinnedFile);
      expect(payload.z).toBe(localLayout);
      const restored = decompressSnapshot(compressSnapshot(pinnedFile));
      expect(restored.localLayout).toBe(localLayout);
      expect(restored.pinSet).toEqual(pinnedFile.pinSet);
    }

    // Legacy "grid" alias reads as "structure"; unknown strings are ignored.
    expect(payloadToSnapshot({ v: 3, z: "grid" as unknown as "structure" }).localLayout).toBe("structure");
    expect(payloadToSnapshot({ v: 3, z: "spiral" as unknown as "structure" }).localLayout).toBeUndefined();
  });

  it("respects the sharing user's Structure or Flow choice over the recipient's preference, and falls back on older links", () => {
    const structureLink = decompressSnapshot(compressSnapshot({
      ...DEFAULT_SNAPSHOT,
      selectedNodeId: "src/a.ts",
      pinSet: addPin(EMPTY_PIN_SET, "src/a.ts", "*"),
      localLayout: "structure"
    }));
    const flowLink = decompressSnapshot(compressSnapshot({
      ...DEFAULT_SNAPSHOT,
      selectedNodeId: "src/a.ts",
      pinSet: addPin(EMPTY_PIN_SET, "src/a.ts", "*"),
      localLayout: "flow"
    }));
    // Sharing user's choice wins regardless of recipient's enabled layout.
    expect(resolveSharedLocalLayout(structureLink, "flow")).toBe("structure");
    expect(resolveSharedLocalLayout(structureLink, undefined)).toBe("structure");
    expect(resolveSharedLocalLayout(flowLink, "structure")).toBe("flow");
    expect(resolveSharedLocalLayout(flowLink, undefined)).toBe("flow");

    // Older link carrying legacy layout.localMap.directoryLayout without z is still respected.
    const legacyFlow = payloadToSnapshot({ v: 3, n: "src/a.ts", l: { localMap: { directoryLayout: "flow" } } });
    expect(legacyFlow.localLayout).toBeUndefined();
    expect(resolveSharedLocalLayout(legacyFlow, "structure")).toBe("flow");

    // Older link specifying neither z nor directoryLayout falls back to the recipient's enabled preference (or null on cold start).
    const legacyUnset = payloadToSnapshot({ v: 3, n: "src/a.ts", p: [{ n: "src/a.ts", s: "*" }] });
    expect(resolveSharedLocalLayout(legacyUnset, "structure")).toBe("structure");
    expect(resolveSharedLocalLayout(legacyUnset, "flow")).toBe("flow");
    expect(resolveSharedLocalLayout(legacyUnset, undefined)).toBeNull();
  });
});

describe("World Map exploration state in ?s= links (2026-12-10, updated 2026-12-15)", () => {
  it("omits wm for DEFAULT_SNAPSHOT and older links without wm decode cleanly", () => {
    expect(snapshotToPayload(DEFAULT_SNAPSHOT).wm).toBeUndefined();
    expect(snapshotToPayload({ ...DEFAULT_SNAPSHOT, view: "world" }).wm).toBeUndefined();
    expect(snapshotToPayload({ ...DEFAULT_SNAPSHOT, view: "world", worldMap: { pinned: null, under: false, connections: true } }).wm).toBeUndefined();
    for (const version of [1, 2, 3]) {
      expect(payloadToSnapshot({ v: version, w: "world" }).worldMap).toBeUndefined();
    }
  });

  it("round-trips every World Map pin kind, multi-pin trail, built on toggle, and Show Connections compactly", () => {
    const pins = [
      { kind: "piece", id: "payments" },
      { kind: "region", id: "ON-PREM" },
      { kind: "road", id: "gateway>hub:net.tcp://hub.onprem.example:8731/PaymentHub:configuration" },
      { kind: "door", id: "offers:gateway:POST api/payments" },
      { kind: "crossing", id: "CLOUD>ON-PREM" },
      { kind: "token", id: "Newtonsoft.Json@13.0.3" }
    ] as const;
    for (const pinned of pins) {
      const snap: UrlStateSnapshot = {
        ...DEFAULT_SNAPSHOT,
        view: "world",
        worldMap: { pinned, under: true, connections: false }
      };
      const payload = snapshotToPayload(snap);
      expect(payload.wm).toEqual({ p: { k: pinned.kind, i: pinned.id }, u: true, c: false });
      const restored = decompressSnapshot(compressSnapshot(snap));
      expect(restored.view).toBe("world");
      expect(restored.worldMap).toEqual({ pinned, under: true, connections: false });
    }
    const trailSnap: UrlStateSnapshot = {
      ...DEFAULT_SNAPSHOT,
      view: "world",
      worldMap: {
        pinned: { kind: "piece", id: "gateway" },
        pins: [{ kind: "piece", id: "portal" }, { kind: "piece", id: "gateway" }],
        connections: false
      }
    };
    expect(snapshotToPayload(trailSnap).wm).toEqual({
      p: { k: "piece", i: "gateway" },
      ps: [{ k: "piece", i: "portal" }],
      c: false
    });
    expect(decompressSnapshot(compressSnapshot(trailSnap)).worldMap).toEqual(trailSnap.worldMap);
  });

  it("ignores malformed wm fields without losing valid navigation", () => {
    const bad = payloadToSnapshot({
      v: 3,
      w: "world",
      wm: { p: { k: "unknown" as never, i: "x" }, u: "yes" as never, c: "grid" as never }
    });
    expect(bad.view).toBe("world");
    expect(bad.worldMap).toBeUndefined();

    const partial = payloadToSnapshot({
      v: 3,
      w: "world",
      wm: { p: { k: "piece", i: "" }, u: true, c: false }
    });
    expect(partial.worldMap).toEqual({ under: true, connections: false });
  });

  it("preserves worldMap state across scrubSnapshot (board-level validation happens inside WorldMapController)", () => {
    const snap: UrlStateSnapshot = {
      ...DEFAULT_SNAPSHOT,
      view: "world",
      worldMap: { pinned: { kind: "piece", id: "payments" }, under: true, connections: false }
    };
    const scrubbed = scrubSnapshot(snap, new Map([["a.ts", {}]]));
    expect(scrubbed.worldMap).toEqual(snap.worldMap);
  });

  it("encodes Local Map showConnections (sc) only when it differs from the active surface default (2026-12-15)", () => {
    // 3D Flow defaults to Off (C): omitting sc or passing false stays omitted; true encodes sc: true.
    expect(snapshotToPayload({ ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "flow", showConnections: false }).sc).toBeUndefined();
    expect(snapshotToPayload({ ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "flow", showConnections: true }).sc).toBe(true);
    // 2D Flow (Isolate) defaults to On: true omits sc; false encodes sc: false (Quiet Isolate).
    expect(snapshotToPayload({ ...DEFAULT_SNAPSHOT, perspective: "2d", localLayout: "flow", showConnections: true }).sc).toBeUndefined();
    expect(snapshotToPayload({ ...DEFAULT_SNAPSHOT, perspective: "2d", localLayout: "flow", showConnections: false }).sc).toBe(false);
    // 2D Structure defaults to Off: false omits sc; true encodes sc: true.
    expect(snapshotToPayload({ ...DEFAULT_SNAPSHOT, perspective: "2d", localLayout: "structure", showConnections: false }).sc).toBeUndefined();
    expect(snapshotToPayload({ ...DEFAULT_SNAPSHOT, perspective: "2d", localLayout: "structure", showConnections: true }).sc).toBe(true);

    const quietIsolate: UrlStateSnapshot = { ...DEFAULT_SNAPSHOT, perspective: "2d", localLayout: "flow", showConnections: false };
    expect(decompressSnapshot(compressSnapshot(quietIsolate)).showConnections).toBe(false);
    const flow3dD: UrlStateSnapshot = { ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "flow", showConnections: true };
    expect(decompressSnapshot(compressSnapshot(flow3dD)).showConnections).toBe(true);
  });
});

describe("scene-wide Descriptions toggle in ?s= links (2026-12-10)", () => {
  it("omits D when shown by default and encodes D: false compactly when folded globally", () => {
    expect(snapshotToPayload(DEFAULT_SNAPSHOT).D).toBeUndefined();
    expect(snapshotToPayload({ ...DEFAULT_SNAPSHOT, descriptions: true }).D).toBeUndefined();
    expect(payloadToSnapshot({ v: 3 }).descriptions).toBeUndefined();
    for (const version of [1, 2, 3]) expect(payloadToSnapshot({ v: version }).descriptions).toBeUndefined();

    const folded: UrlStateSnapshot = {
      ...DEFAULT_SNAPSHOT,
      selectedNodeId: "src/a.ts",
      descriptions: false,
      reading: [{ nodeId: "src/a.ts", symbol: "run", open: true }, { nodeId: "gone.ts", open: true }]
    };
    const payload = snapshotToPayload(folded);
    expect(payload.D).toBe(false);
    const restored = decompressSnapshot(compressSnapshot(folded));
    expect(restored.descriptions).toBe(false);
    expect(restored.reading).toEqual(folded.reading);

    const scrubbed = scrubSnapshot(restored, new Map([["src/a.ts", { publicSymbols: ["run"] }]]));
    expect(scrubbed.descriptions).toBe(false);
    expect(scrubbed.reading).toEqual([{ nodeId: "src/a.ts", symbol: "run", open: true }]);
  });

  it("ignores malformed D values safely without losing valid navigation", () => {
    for (const bad of [true, 0, "false", null, {}]) {
      const snap = payloadToSnapshot({ v: 3, n: "src/a.ts", D: bad as never });
      expect(snap.selectedNodeId).toBe("src/a.ts");
      expect(snap.descriptions).toBeUndefined();
    }
  });
});

describe("URL read/write passive hash fallback and foreign query-param preservation (2026-12-10)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reads #s= passively when ?s= is absent while preferring ?s= when both are present", () => {
    const hashSnap: UrlStateSnapshot = { ...DEFAULT_SNAPSHOT, view: "world", worldMap: { under: true, connections: false } };
    const querySnap: UrlStateSnapshot = { ...DEFAULT_SNAPSHOT, selectedNodeId: "src/a.ts", descriptions: false };

    vi.stubGlobal("window", {
      location: {
        href: `https://example.test/explorer/?csf=1&web=1#s=${compressSnapshot(hashSnap)}`,
        search: "?csf=1&web=1",
        hash: `#s=${compressSnapshot(hashSnap)}`
      }
    });
    expect(readUrlState()).toEqual(hashSnap);

    vi.stubGlobal("window", {
      location: {
        href: `https://example.test/explorer/?csf=1&s=${compressSnapshot(querySnap)}#s=${compressSnapshot(hashSnap)}`,
        search: `?csf=1&s=${compressSnapshot(querySnap)}`,
        hash: `#s=${compressSnapshot(hashSnap)}`
      }
    });
    expect(readUrlState()).toEqual(querySnap);
  });

  it("preserves foreign query parameters (csf, web, e, data) in writeUrlState while replacing Explorer keys", () => {
    const replaceState = vi.fn();
    vi.stubGlobal("window", {
      location: {
        href: "https://tenant.sharepoint.com/sites/eng/explorer.html?csf=1&web=1&e=abc&data=./custom.json&view=local&node=old.ts#s=stale",
        pathname: "/sites/eng/explorer.html",
        search: "?csf=1&web=1&e=abc&data=./custom.json&view=local&node=old.ts",
        hash: "#s=stale"
      },
      history: { replaceState, pushState: vi.fn(), state: null }
    });

    const snap: UrlStateSnapshot = { ...DEFAULT_SNAPSHOT, selectedNodeId: "src/new.ts", descriptions: false };
    writeUrlState(snap);

    expect(replaceState).toHaveBeenCalledTimes(1);
    const written = replaceState.mock.calls[0][2] as string;
    const parsed = new URL(written, "https://tenant.sharepoint.com");
    expect(parsed.pathname).toBe("/sites/eng/explorer.html");
    expect(parsed.searchParams.get("csf")).toBe("1");
    expect(parsed.searchParams.get("web")).toBe("1");
    expect(parsed.searchParams.get("e")).toBe("abc");
    expect(parsed.searchParams.get("data")).toBe("./custom.json");
    expect(parsed.searchParams.get("view")).toBeNull();
    expect(parsed.searchParams.get("node")).toBeNull();
    expect(parsed.searchParams.get("s")).toBe(compressSnapshot(snap));
    expect(parsed.hash).toBe("");
  });
});
