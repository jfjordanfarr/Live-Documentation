/** Holds the browser tests' link helper to today's stored form: what it writes is what a hand-built link wrote, and what it reads it writes back. */
import { describe, expect, it } from "vitest";

import { compressSnapshot, DEFAULT_SNAPSHOT, type UrlStateSnapshot } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { encodeViewCode } from "../../packages/explorer/src/client/persistence/view-code";
import type { PinEntry } from "../../packages/explorer/src/client/views/pin-state";
import { retainedKey, type RetainedItem } from "../../packages/explorer/src/client/views/retained-state";
import {
  askOf, boardAddress, codeIn, documentTarget, fileAddress, fileIn, folderAddress, inDialog, internalsAddress, linkAt, linkCode, linkIn,
  newestHeld, pathLink, readLink, rowAddress, rowIn, snapshotOf, type LinkAsk
} from "./link-state";

const A = "src/a.ts";
const B = "src/lib/b.ts";
const DIR = "src/lib";
const pin = (nodeId: string, symbol = "*"): PinEntry => ({ nodeId, symbol });
const built = (changes: Partial<UrlStateSnapshot>): UrlStateSnapshot => ({ ...DEFAULT_SNAPSHOT, ...changes });

describe("addresses", () => {
  it("spell a file by its path, a row after a hash and a folder with a slash, and read each back", () => {
    expect(fileAddress(A)).toBe(A);
    expect(rowAddress(A, "run")).toBe("src/a.ts#run");
    expect(folderAddress(DIR)).toBe("src/lib/");
    expect(folderAddress("")).toBe(".");
    expect(internalsAddress(A)).toBe("src/a.ts#__internals__");
    expect([fileIn(A), rowIn(A)]).toEqual([A, undefined]);
    expect([fileIn("src/a.ts#run"), rowIn("src/a.ts#run")]).toEqual([A, "run"]);
    expect([fileIn("src/lib/"), rowIn("src/lib/")]).toEqual([undefined, undefined]);
  });

  it("keep a hash, a percent sign and an apostrophe that belong to a name", () => {
    const odd = "C#/100%/it's.cs";
    expect(fileAddress(odd)).toBe("C%23/100%25/it%27s.cs");
    expect(fileIn(fileAddress(odd))).toBe(odd);
    expect(readLink(linkCode({ held: [folderAddress(odd), folderAddress("")] })).openFolders).toEqual([".", "C%23/100%25/it%27s.cs/"]);
    const named = rowAddress(odd, "Get<T>(string) #1");
    expect([fileIn(named), rowIn(named)]).toEqual([odd, "Get<T>(string) #1"]);
    expect(readLink(linkCode({ subject: fileAddress(odd), held: [named, folderAddress(odd)] }))).toMatchObject({
      subject: fileAddress(odd), pins: [named], openFolders: [folderAddress(odd)]
    });
  });

  it("refuse what names nothing, and a kind of thing a place cannot take", () => {
    expect(() => linkCode({ held: [""] })).toThrow("Not an address");
    expect(() => linkCode({ held: ["#run"] })).toThrow("A row belongs to a file");
    expect(() => linkCode({ subject: rowAddress(A, "run") })).toThrow("The subject is a file");
    expect(() => linkCode({ subject: folderAddress(DIR) })).toThrow("The subject is a file");
    expect(() => linkCode({ popped: [A] })).toThrow("is a folder");
    expect(() => linkCode({ found: rowAddress(A, "run") })).toThrow("What was found is a file or a folder");
    expect(() => linkCode({ at: { step: 0, address: folderAddress(DIR) } })).toThrow("A step of a path is a file or a row");
    expect(() => linkCode({ board: { pinned: "gateway" } })).toThrow("Not something on the board");
  });
});

/** Each line: what a test now says, and the stored form a test used to build by hand for the same link. */
const SAME: ReadonlyArray<readonly [string, LinkAsk, UrlStateSnapshot]> = [
  ["nothing asked", {}, DEFAULT_SNAPSHOT],
  ["the cards, said or unsaid", { start: "cards" }, built({ view: "map", perspective: "2d" })],
  ["the cards about one file", { subject: A }, built({ selectedNodeId: A })],
  ["no subject", { subject: null, held: [A, B] }, built({ selectedNodeId: null, pinSet: { entries: [pin(A), pin(B)] } })],
  ["a held file", { subject: A, held: [A] }, built({ selectedNodeId: A, pinSet: { entries: [pin(A)] } })],
  ["a held row and the file's Internals", { held: [rowAddress(A, "run"), internalsAddress(A)] },
    built({ pinSet: { entries: [pin(A, "run"), pin(A, "__internals__")] } })],
  ["opened folders, the scanned folder among them", { held: [folderAddress(""), folderAddress(DIR)] }, built({ openDirectories: new Set(["", DIR]) })],
  ["files and folders with no order stated", { held: [A, folderAddress(DIR)] },
    built({ pinSet: { entries: [pin(A)] }, openDirectories: new Set([DIR]) })],
  ["files and folders in a stated order", { held: [folderAddress(DIR), A, rowAddress(B, "run")], orderStated: true }, built({
    pinSet: { entries: [pin(A), pin(B, "run")] }, openDirectories: new Set([DIR]),
    retentionOrder: [retainedKey({ kind: "directory", directory: DIR }), retainedKey({ kind: "pin", pin: pin(A) }), retainedKey({ kind: "pin", pin: pin(B, "run") })]
  })],
  ["an order the page does not recognise, which states files first and folders after", { held: [A, folderAddress(DIR)], orderStated: true },
    built({ pinSet: { entries: [pin(A)] }, openDirectories: new Set([DIR]), retentionOrder: [`${DIR}/`, A] })],
  ["a path to a file", { subject: A, held: [A], orderStated: true, to: B },
    built({ selectedNodeId: A, pinSet: { entries: [pin(A)] }, retentionOrder: [retainedKey({ kind: "pin", pin: pin(A) })], destination: { kind: "file", nodeId: B } })],
  ["a path to a row, one reference of it and a step stood on",
    { held: [A], to: rowAddress(B, "run"), via: "[\"key\"]", at: { step: 1, address: rowAddress(B, "run") } },
    built({ pinSet: { entries: [pin(A)] }, destination: { kind: "file", nodeId: B, symbol: "run" }, reference: "[\"key\"]", pathStep: { index: 1, nodeId: B, symbol: "run" } })],
  ["a path to a folder", { held: [A], to: folderAddress(DIR) }, built({ pinSet: { entries: [pin(A)] }, destination: { kind: "directory", directory: DIR } })],
  ["a file open to read", { subject: A, read: A }, built({ selectedNodeId: A, inspection: { kind: "file", nodeId: A } })],
  ["a row open in the reading dialog", { read: inDialog(rowAddress(A, "run")) },
    built({ inspection: { kind: "file", nodeId: A, symbol: "run", presentation: "reading" } })],
  ["a folder open to read", { read: folderAddress(DIR) }, built({ inspection: { kind: "directory", directory: DIR } })],
  ["a carried document open in the Knowledge Center", { start: "sources", read: documentTarget("docs/decisions.md", "why") },
    built({ view: "sources", inspection: { kind: "bundled-doc", path: "docs/decisions.md", fragment: "why" } })],
  ["the World Map with a file open", { start: "world", read: A }, built({ view: "world", inspection: { kind: "file", nodeId: A } })],
  ["the World Map with the room kept for later", { start: "world", picture: "room" }, built({ view: "world", perspective: "3d" })],
  ["the room", { start: "room" }, built({ perspective: "3d" })],
  ["the room in Flow, said or unsaid", { start: "room", room: "flow" }, built({ perspective: "3d", spatialLayout: "flow" })],
  ["the room in Structure", { start: "room", room: "structure", subject: A }, built({ perspective: "3d", spatialLayout: "structure", selectedNodeId: A })],
  ["the cards, with the room's arrangement carried for a later visit", { room: "structure", held: [folderAddress("Portal")] },
    built({ spatialLayout: "structure", openDirectories: new Set(["Portal"]) })],
  ["the cards in Flow", { cards: "flow", held: [folderAddress(DIR)] }, built({ localLayout: "flow", openDirectories: new Set([DIR]) })],
  ["file kinds hidden", { display: { assets: false, docs: false } },
    built({ filters: { showCode: true, showTests: true, showAssets: false, showDocs: false, showUnsupported: true } })],
  ["file kinds named one by one", { display: { code: true, tests: false, assets: false, unsupported: false } },
    built({ filters: { showCode: true, showTests: false, showAssets: false, showUnsupported: false } })],
  ["a past moment", { start: "room", when: "abc123" }, built({ perspective: "3d", commit: "abc123" })],
  ["today, said", { when: null }, built({ commit: null })],
  ["settings carried", { settings: { forceGraph: { groupWrappers: "off" }, localMap: { directoryLayout: "flow" } } },
    built({ layout: { forceGraph: { groupWrappers: "off" }, localMap: { directoryLayout: "flow" } } })],
  ["rows revealed on cards", { rowsShown: { [A]: "all", [B]: "connected" } }, built({ expandedCards: new Map([[A, "all"], [B, "connected"]]) })],
  ["shells popped and folders unfolded", { start: "room", popped: [folderAddress(DIR)], unfolded: [folderAddress("src")] },
    built({ perspective: "3d", poppedDirectories: new Set([DIR]), openConnected: new Set(["src"]) })],
  ["descriptions folded, and two chosen one by one", { descriptions: false, described: [{ of: A, open: true }, { of: rowAddress(B, "run"), open: false }] },
    built({ descriptions: false, reading: [{ nodeId: A, open: true }, { nodeId: B, symbol: "run", open: false }] })],
  ["connections hidden, authors named", { start: "room", connections: false, authors: true }, built({ perspective: "3d", showConnections: false, authors: true })],
  ["everything connected, and a walk from one file", { start: "room", group: true, reachFrom: A }, built({ perspective: "3d", connectedGroup: true, reachFrom: { kind: "file", nodeId: A } })],
  ["something found and left marked", { found: folderAddress(DIR) }, built({ discovery: { kind: "directory", directory: DIR } })],
  ["the board with a pin in hand, one before it and the Built on layer",
    { start: "world", board: { pinned: boardAddress("door", "gateway.POST api/payments"), trail: [boardAddress("piece", "gateway")], builtOn: true, connections: false } },
    built({ view: "world", worldMap: { pinned: { kind: "door", id: "gateway.POST api/payments" }, pins: [{ kind: "piece", id: "gateway" }], under: true, connections: false } })]
];

describe("what a test says is the link a test used to build", () => {
  it.each(SAME)("%s", (_name, ask, snapshot) => {
    expect(linkCode(ask)).toBe(compressSnapshot(snapshot));
    expect(linkCode(readLink(linkCode(ask))), "read and written again").toBe(compressSnapshot(snapshot));
  });

  it("makes an address from a base, and a path's address as the shared search-bar helper did", () => {
    expect(linkAt("/samples/estate/", { subject: A })).toBe(`/samples/estate/?s=${compressSnapshot(built({ selectedNodeId: A }))}`);
    const origin = pin(A);
    const asked = built({ view: "map", selectedNodeId: A, pinSet: { entries: [origin] }, retentionOrder: [retainedKey({ kind: "pin", pin: origin })], destination: { kind: "file", nodeId: B } });
    expect(pathLink("/", A, B)).toBe(`/?s=${compressSnapshot(asked)}`);
    expect(pathLink("/", A, rowAddress(B, "run"), { subject: null, start: "room" }))
      .toBe(`/?s=${compressSnapshot({ ...asked, selectedNodeId: null, perspective: "3d", destination: { kind: "file", nodeId: B, symbol: "run" } })}`);
  });
});

/** A small repeatable source of choices, so a failure can be run again. */
function chooser(seed: number) {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6D2B79F5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
  const chance = (odds = 0.5): boolean => next() < odds;
  const one = <T>(from: readonly T[]): T => from[Math.floor(next() * from.length)]!;
  const some = <T>(from: readonly T[]): T[] => from.filter(() => chance());
  const shuffled = <T>(from: readonly T[]): T[] => from.map(item => [next(), item] as const).sort(([a], [b]) => a - b).map(([, item]) => item);
  return { chance, one, some, shuffled };
}

const FILES = [A, B, "Gateway/Controllers/PaymentsController.cs", "C#/100%/it's.cs", "docs/How to build.md"];
const ROWS = ["*", "run", "__internals__", "Get<T>(string)", "Post #2"];
const FOLDERS = ["", "src", DIR, "C#/100%"];

/** Any link a page can write, with held files and rows listed in the same order wherever they appear. */
function anySnapshot(seed: number): UrlStateSnapshot {
  const { chance, one, some, shuffled } = chooser(seed);
  const pins = some(FILES.flatMap(nodeId => ROWS.map(symbol => pin(nodeId, symbol)))).slice(0, 5);
  const folders = some(FOLDERS);
  const items: RetainedItem[] = shuffled([...pins.map(entry => ({ kind: "pin" as const, pin: entry })), ...folders.map(directory => ({ kind: "directory" as const, directory }))]);
  const ordered = chance();
  const entries = ordered ? items.flatMap(item => item.kind === "pin" ? [item.pin] : []) : pins;
  const end = (): UrlStateSnapshot["destination"] => one([
    null, { kind: "file", nodeId: one(FILES) }, { kind: "file", nodeId: one(FILES), symbol: one(ROWS.slice(1)) }, { kind: "directory", directory: one(FOLDERS) }
  ]);
  const read = one<UrlStateSnapshot["inspection"]>([
    null, { kind: "file", nodeId: one(FILES) }, { kind: "file", nodeId: one(FILES), symbol: one(ROWS.slice(1)), presentation: "reading" },
    { kind: "directory", directory: one(FOLDERS) }, { kind: "bundled-doc", path: "docs/How to build.md" },
    { kind: "bundled-doc", path: "docs/decisions.md", fragment: "why", presentation: "reading" }
  ]);
  return {
    view: one(["map", "sources", "world"]),
    perspective: one(["2d", "3d"]),
    spatialLayout: one(["structure", "flow"]),
    ...(chance() ? { localLayout: one(["structure", "flow"] as const) } : {}),
    ...(chance(0.3) ? { connectedGroup: true } : {}),
    selectedNodeId: chance() ? one(FILES) : null,
    inspection: read,
    ...(chance(0.3) ? { discovery: one<NonNullable<UrlStateSnapshot["discovery"]>>([{ kind: "file", nodeId: one(FILES) }, { kind: "directory", directory: one(FOLDERS) }]) } : {}),
    pinSet: { entries },
    openDirectories: new Set(folders),
    ...(ordered ? { retentionOrder: items.map(retainedKey) } : {}),
    filters: { showCode: chance(0.8), showTests: chance(0.8), showAssets: chance(0.8), showDocs: chance(0.8), showUnsupported: chance(0.8) },
    ...(chance(0.4) ? { layout: one([{ forceGraph: { groupWrappers: "off" as const, hops: 2 } }, { localMap: { directoryLayout: "flow" as const } }]) } : {}),
    destination: end(),
    ...(chance(0.3) ? { reference: JSON.stringify([one(FILES), one(FILES), "run"]) } : {}),
    ...(chance(0.3) ? { pathStep: { index: one([0, 1, 4]), nodeId: one(FILES), ...(chance() ? { symbol: one(ROWS.slice(1)) } : {}) } } : {}),
    reachFrom: end(),
    commit: chance(0.3) ? "0123abc" : null,
    authors: chance(0.3),
    ...(chance(0.3) ? { reading: [{ nodeId: one(FILES), open: chance() }, { nodeId: one(FILES), symbol: one(ROWS.slice(1)), open: chance() }] } : {}),
    ...(chance(0.3) ? { expandedCards: new Map(some(FILES).map(card => [card, one(["connected", "all"] as const)])) } : {}),
    ...(chance(0.3) ? { descriptions: chance() } : {}),
    ...(chance(0.3) ? { showConnections: chance() } : {}),
    ...(chance(0.3) ? { poppedDirectories: new Set(some(FOLDERS)) } : {}),
    ...(chance(0.3) ? { openConnected: new Set(some(FOLDERS)) } : {}),
    ...(chance(0.3) ? {
      worldMap: {
        ...(chance() ? { pinned: { kind: one(["piece", "road", "token", "door", "region", "crossing"] as const), id: "gateway.POST api/payments" } } : {}),
        ...(chance() ? { pins: [{ kind: "piece" as const, id: "portal" }, { kind: "region" as const, id: "edge" }] } : {}),
        ...(chance() ? { under: true } : {}),
        ...(chance() ? { connections: chance() } : {})
      }
    } : {})
  };
}

describe("any link a page can write", () => {
  const seeds = Array.from({ length: 400 }, (_, index) => index + 1);

  it("is said in addresses and written back as the same link", () => {
    for (const seed of seeds) {
      const snapshot = anySnapshot(seed);
      const code = compressSnapshot(snapshot);
      expect(compressSnapshot(snapshotOf(askOf(snapshot))), `seed ${seed}, from the stored form`).toBe(code);
      expect(linkCode(readLink(code)), `seed ${seed}, from the code`).toBe(code);
    }
  });

  it("reads the same whether the code stands alone, in an address or in a view code", () => {
    for (const seed of seeds.slice(0, 40)) {
      const code = compressSnapshot(anySnapshot(seed));
      const read = readLink(code);
      expect(linkIn(`http://localhost:4173/samples/estate/?data=x&s=${code}`)).toEqual(read);
      expect(linkIn(`/?s=${code}`)).toEqual(read);
      expect(readLink(encodeViewCode(code))).toEqual(read);
      expect(codeIn(`/?s=${code}`)).toBe(code);
    }
  });
});

describe("what a link is found to carry", () => {
  it("reads an address with no code, and a code that cannot be read, as a fresh page", () => {
    const fresh = readLink(compressSnapshot(DEFAULT_SNAPSHOT));
    expect(fresh).toMatchObject({
      subject: null, held: [], pins: [], openFolders: [], orderStated: false, to: null, read: null, reachFrom: null, when: null,
      readTarget: null, fileRead: null, documentRead: null,
      start: "cards", picture: "cards", place: "map", room: "flow", authors: false,
      display: { code: true, tests: true, assets: true, docs: true, unsupported: true }
    });
    expect(fresh.order).toBeUndefined();
    expect(fresh.cards).toBeUndefined();
    expect(linkIn("http://localhost:4173/")).toEqual(fresh);
    expect(codeIn("http://localhost:4173/")).toBeNull();
    expect(readLink("")).toEqual(fresh);
    expect(readLink("not a code")).toEqual(fresh);
    expect(readLink(null as unknown as string)).toEqual(fresh);
  });

  it("lists what is held oldest first, and the files and the folders each alone", () => {
    const stated = readLink(linkCode({ held: [folderAddress(DIR), A, folderAddress(""), rowAddress(B, "run")], orderStated: true }));
    expect(stated.held).toEqual(["src/lib/", A, ".", "src/lib/b.ts#run"]);
    expect(stated.order).toEqual(stated.held);
    expect(newestHeld(stated)).toBe("src/lib/b.ts#run");
    expect(stated.pins).toEqual([A, "src/lib/b.ts#run"]);
    expect(stated.openFolders).toEqual([".", "src/lib/"]);

    const unstated = readLink(linkCode({ held: [folderAddress(DIR), A] }));
    expect(unstated.held, "the page's own order when the link states none: files, then folders").toEqual([A, "src/lib/"]);
    expect(unstated.orderStated).toBe(false);
    expect(newestHeld(unstated)).toBeNull();
  });

  it("keeps the link's own listing of files apart from the stated order when a page wrote the two differently", () => {
    const first = pin(A);
    const second = pin(B);
    const written = compressSnapshot(built({ pinSet: { entries: [first, second] }, retentionOrder: [retainedKey({ kind: "pin", pin: second }), retainedKey({ kind: "pin", pin: first })] }));
    const read = readLink(written);
    expect(read.pins).toEqual([A, B]);
    expect(read.held).toEqual([B, A]);
    expect(linkCode(read), "written back, the listing follows the stated order").not.toBe(written);
  });

  it("says where a link starts three ways: the place, the Local Map picture, and the two as one word", () => {
    expect(readLink(linkCode({ start: "room" }))).toMatchObject({ start: "room", place: "map", picture: "room" });
    expect(readLink(linkCode({ start: "world", picture: "room" }))).toMatchObject({ start: "world", place: "world", picture: "room" });
    expect(readLink(linkCode({ start: "sources" }))).toMatchObject({ start: "sources", place: "sources", picture: "cards" });
    expect(readLink(linkCode({ ...readLink(linkCode({ start: "world", picture: "room" })), start: "cards" }))).toMatchObject({ start: "cards", place: "map", picture: "cards" });
  });

  it("tells a reading dialog from the reader beside the map, and a carried document from a file's card", () => {
    expect(readLink(linkCode({ read: A })).read).toBe(A);
    expect(readLink(linkCode({ read: inDialog(A) })).read).toEqual({ dialog: A });
    expect(readLink(linkCode({ read: documentTarget("docs/decisions.md") })).read).toEqual({ doc: "docs/decisions.md" });
    expect(readLink(linkCode({ read: null })).read).toBeNull();
  });

  it("says what is open without how it is shown, and which file or document without its row or section", () => {
    expect(readLink(linkCode({ read: inDialog(rowAddress(A, "run")) }))).toMatchObject({ readTarget: "src/a.ts#run", fileRead: A, documentRead: null });
    expect(readLink(linkCode({ read: A }))).toMatchObject({ readTarget: A, fileRead: A, documentRead: null });
    expect(readLink(linkCode({ read: inDialog(folderAddress(DIR)) }))).toMatchObject({ readTarget: "src/lib/", fileRead: null, documentRead: null });
    expect(readLink(linkCode({ read: inDialog(documentTarget("docs/decisions.md", "why")) })))
      .toMatchObject({ readTarget: { doc: "docs/decisions.md", section: "why" }, fileRead: null, documentRead: "docs/decisions.md" });
    expect(readLink(linkCode({}))).toMatchObject({ readTarget: null, fileRead: null, documentRead: null });
  });
});
