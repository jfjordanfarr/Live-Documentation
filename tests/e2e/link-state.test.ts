/** Holds the browser tests' link helper to Format 4: what it writes is the canonical Format 4 payload, and what it reads it writes back identically. */
import { describe, expect, it } from "vitest";

import {
  packLink,
  type Format4Payload
} from "../../packages/explorer/src/client/persistence/link-format";
import { encodeViewCode } from "../../packages/explorer/src/client/persistence/view-code";
import {
  askOf, boardAddress, codeIn, documentTarget, fileAddress, fileIn, folderAddress, heldKey, heldWords, inDialog, internalsAddress, linkAt, linkCode, linkIn,
  newestHeld, pathLink, payloadOf, readLink, rowAddress, rowIn, type LinkAsk
} from "./link-state";

const A = "src/a.ts";
const B = "src/lib/b.ts";
const DIR = "src/lib";
const built = (changes: Partial<Omit<Format4Payload, "v">> = {}): Omit<Format4Payload, "v"> => ({
  ask: {},
  start: { picture: "cards" },
  ...changes
});

describe("addresses", () => {
  it("spell a file by its path, a row after a hash, Internals with its prefix and a folder with a slash, and read each back", () => {
    expect(fileAddress(A)).toBe(A);
    expect(rowAddress(A, "run")).toBe("src/a.ts#run");
    expect(folderAddress(DIR)).toBe("src/lib/");
    expect(folderAddress("")).toBe(".");
    expect(internalsAddress(A)).toBe("internals:src/a.ts");
    expect([fileIn(A), rowIn(A)]).toEqual([A, undefined]);
    expect([fileIn("src/a.ts#run"), rowIn("src/a.ts#run")]).toEqual([A, "run"]);
    expect([fileIn("internals:src/a.ts"), rowIn("internals:src/a.ts")]).toEqual([A, undefined]);
    expect([fileIn("src/lib/"), rowIn("src/lib/")]).toEqual([undefined, undefined]);
  });

  it("keep a hash, a percent sign and an apostrophe that belong to a name", () => {
    const odd = "C#/100%/it's.cs";
    expect(fileAddress(odd)).toBe("C%23/100%25/it%27s.cs");
    expect(fileIn(fileAddress(odd))).toBe(odd);
    expect(readLink(linkCode({ held: [folderAddress(odd), folderAddress("")] })).openFolders).toEqual(["C%23/100%25/it%27s.cs/", "."]);
    const named = rowAddress(odd, "Get<T>(string) #1");
    expect([fileIn(named), rowIn(named)]).toEqual([odd, "Get<T>(string) #1"]);
    expect(readLink(linkCode({ subject: fileAddress(odd), held: [named, folderAddress(odd)] }))).toMatchObject({
      subject: fileAddress(odd), pins: [named], openFolders: [folderAddress(odd)]
    });
  });

  it("format board addresses and held keys and words through the shared Format 4 helpers", () => {
    expect(boardAddress("piece", "gateway")).toBe("system:gateway");
    expect(boardAddress("door", "offers:gateway:POST api/payments")).toBe("door:gateway.POST api/payments");
    expect(boardAddress("road", "portal>gateway:POST api/payments:contract")).toBe("system:portal -> door:gateway.POST api/payments -> contract");
    expect(heldKey(A)).toBe(A);
    expect(heldKey(internalsAddress(A))).toBe("internals:src/a.ts");
    expect(heldKey(folderAddress(DIR))).toBe("src/lib/");
    expect(heldWords(A, p => p.split("/").pop())).toBe("a.ts");
    expect(heldWords(rowAddress(A, "run"), p => p.split("/").pop())).toBe("run");
    expect(heldWords(internalsAddress(A), p => p.split("/").pop())).toBe("Internals");
    expect(heldWords(folderAddress(DIR), p => p.split("/").pop())).toBe("lib");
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

const VIA_REF = `${rowAddress(A, "run")} -> ${rowAddress(B, "run")} -> parameter request`;

/** Each line: what a test says, and the exact Format 4 payload packed for the same link. */
const SAME: ReadonlyArray<readonly [string, LinkAsk, Omit<Format4Payload, "v">]> = [
  ["nothing asked", {}, built()],
  ["the cards, said or unsaid", { start: "cards" }, built({ start: { picture: "cards" } })],
  ["the cards about one file", { subject: A }, built({ ask: { subject: A } })],
  ["no subject", { subject: null, held: [A, B] }, built({ ask: { held: [A, B] } })],
  ["a held file", { subject: A, held: [A] }, built({ ask: { subject: A, held: [A] } })],
  ["a held row and the file's Internals", { held: [rowAddress(A, "run"), internalsAddress(A)] },
    built({ ask: { held: ["src/a.ts#run", "internals:src/a.ts"] } })],
  ["opened folders, the scanned folder among them", { held: [folderAddress(""), folderAddress(DIR)] },
    built({ ask: { held: [".", "src/lib/"] } })],
  ["files and folders with order preserved as written", { held: [A, folderAddress(DIR)] },
    built({ ask: { held: [A, "src/lib/"] } })],
  ["files and folders in a stated order", { held: [folderAddress(DIR), A, rowAddress(B, "run")], orderStated: true },
    built({ ask: { held: ["src/lib/", A, "src/lib/b.ts#run"] } })],
  ["files first and folders after in stated order", { held: [A, folderAddress(DIR)], orderStated: true },
    built({ ask: { held: [A, "src/lib/"] } })],
  ["a path to a file", { subject: A, held: [A], orderStated: true, to: B },
    built({ ask: { subject: A, held: [A], to: B } })],
  ["a path to a row, one reference of it and a step stood on",
    { held: [A], to: rowAddress(B, "run"), via: VIA_REF, at: { step: 1, address: rowAddress(B, "run") } },
    built({ ask: { held: [A], to: "src/lib/b.ts#run", via: VIA_REF, at: { step: 1, address: "src/lib/b.ts#run" } } })],
  ["a path to a folder", { held: [A], to: folderAddress(DIR) },
    built({ ask: { held: [A], to: "src/lib/" } })],
  ["a file open to read", { subject: A, read: A },
    built({ ask: { subject: A, read: { of: A } } })],
  ["a row open in the reading dialog", { read: inDialog(rowAddress(A, "run")) },
    built({ ask: { read: { of: "src/a.ts#run" } }, look: { dialog: true } })],
  ["a folder open to read", { read: folderAddress(DIR) },
    built({ ask: { read: { of: "src/lib/" } } })],
  ["a carried document open in the Knowledge Center", { start: "sources", read: documentTarget("docs/decisions.md", "why") },
    built({ ask: { read: { of: "docs/decisions.md", as: "document", section: "why" } }, start: { picture: "center" }, look: { picture: "cards" } })],
  ["the World Map with a file open", { start: "world", read: A },
    built({ ask: { read: { of: A } }, start: { picture: "world" }, look: { picture: "cards" } })],
  ["the World Map with the room kept for later", { start: "world", picture: "room" },
    built({ start: { picture: "world" }, look: { picture: "room" } })],
  ["the room", { start: "room" },
    built({ start: { picture: "room", arranged: "flow" } })],
  ["the room in Flow, said or unsaid", { start: "room", room: "flow" },
    built({ start: { picture: "room", arranged: "flow" } })],
  ["the room in Structure", { start: "room", room: "structure", subject: A },
    built({ ask: { subject: A }, start: { picture: "room", arranged: "structure" } })],
  ["the cards, with the room's arrangement carried for a later visit", { room: "structure", held: [folderAddress("Portal")] },
    built({ ask: { held: ["Portal/"] }, start: { picture: "cards" }, look: { room: "structure" } })],
  ["the cards in Flow", { cards: "flow", held: [folderAddress(DIR)] },
    built({ ask: { held: ["src/lib/"] }, start: { picture: "cards", arranged: "flow" } })],
  ["file kinds hidden", { display: { assets: false, docs: false } },
    built({ ask: { hidden: ["assets", "docs"] } })],
  ["file kinds named one by one", { display: { code: true, tests: false, assets: false, unsupported: false } },
    built({ ask: { hidden: ["tests", "assets", "unsupported"] } })],
  ["a past moment", { start: "room", when: "0123abc" },
    built({ ask: { when: "0123abc" }, start: { picture: "room", arranged: "flow" } })],
  ["today, said", { when: null }, built()],
  ["settings carried", { settings: { forceGraph: { groupWrappers: "off" }, localMap: { directoryLayout: "flow" } } },
    built({ look: { settings: { forceGraph: { groupWrappers: "off" }, localMap: { directoryLayout: "flow" } } } })],
  ["rows revealed on cards", { rowsShown: { [A]: "all", [B]: "connected" } },
    built({ look: { rows: [{ of: A, show: "all" }, { of: B, show: "connected" }] } })],
  ["shells popped and folders unfolded", { start: "room", popped: [folderAddress(DIR)], unfolded: [folderAddress("src")] },
    built({ start: { picture: "room", arranged: "flow" }, look: { popped: ["src/lib/"], unfolded: ["src/"] } })],
  ["descriptions folded, and two chosen one by one", { descriptions: false, described: [{ of: A, open: true }, { of: rowAddress(B, "run"), open: false }] },
    built({ look: { descriptions: false, described: [{ of: A, open: true }, { of: "src/lib/b.ts#run", open: false }] } })],
  ["connections hidden, authors named", { start: "room", connections: false, authors: true },
    built({ start: { picture: "room", arranged: "flow" }, look: { connections: { map: false }, authors: true } })],
  ["everything connected, and a walk from one file", { start: "room", group: true, reachFrom: A },
    built({ ask: { group: true, reachFrom: A }, start: { picture: "room", arranged: "flow" } })],
  ["something found and left marked", { found: folderAddress(DIR) },
    built({ ask: { found: "src/lib/" } })],
  ["the board with a pin in hand, one before it and the Built on layer",
    { start: "world", board: { pinned: boardAddress("door", "offers:gateway:POST api/payments"), trail: [boardAddress("piece", "gateway")], builtOn: true, connections: false } },
    built({
      ask: { held: ["system:gateway", "door:gateway.POST api/payments"], builtOn: true },
      start: { picture: "world" },
      look: { picture: "cards", connections: { world: false } }
    })]
];

describe("what a test says is the Format 4 link", () => {
  it.each(SAME)("%s", (_name, ask, expected) => {
    expect(linkCode(ask)).toBe(packLink(expected));
    expect(linkCode(readLink(linkCode(ask))), "read and written again").toBe(packLink(expected));
  });

  it("carries a row comparison and optional scan tag cleanly", () => {
    const row0 = rowAddress(A, "Post");
    const row1 = rowAddress(B, "Get");
    const ask: LinkAsk = {
      scan: "0123abcd",
      held: [row0, row1, folderAddress(DIR)],
      compare: { rows: [row0, row1], with: folderAddress(DIR), front: 1 }
    };
    const code = linkCode(ask);
    expect(readLink(code)).toMatchObject({
      scan: "0123abcd",
      held: [row0, row1, "src/lib/"],
      compare: { rows: [row0, row1], with: "src/lib/", front: 1 }
    });
    expect(linkCode(readLink(code))).toBe(code);
  });

  it("makes an address from a base, and a path's address as the shared search-bar helper did", () => {
    expect(linkAt("/samples/estate/", { subject: A })).toBe(`/samples/estate/?s=${packLink(built({ ask: { subject: A } }))}`);
    const asked = built({ ask: { subject: A, held: [A], to: B }, start: { picture: "cards" } });
    expect(pathLink("/", A, B)).toBe(`/?s=${packLink(asked)}`);
    expect(pathLink("/", A, rowAddress(B, "run"), { subject: null, start: "room" }))
      .toBe(`/?s=${packLink({ ask: { held: [A], to: "src/lib/b.ts#run" }, start: { picture: "room", arranged: "flow" } })}`);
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

const FILES = [A, B, "Gateway/Controllers/PaymentsController.cs", "C#/100%/it's.cs", "docs/How to build.md"].map(fileAddress);
const ROWS = ["run", "Get<T>(string)", "Post #2"];
const FOLDERS = ["", "src", DIR, "C#/100%"].map(folderAddress);
const BOARD_ITEMS = [
  boardAddress("piece", "portal"),
  boardAddress("region", "edge"),
  boardAddress("door", "offers:gateway:POST api/payments"),
  boardAddress("road", "portal>gateway:POST api/payments:contract"),
  boardAddress("token", "Stripe.net@45.0")
];

/** Any Format 4 link matching the helper's contract (map held items followed by board held items). */
function anyPayload(seed: number): Format4Payload {
  const { chance, one, some, shuffled } = chooser(seed);
  const mapCandidates = [
    ...FILES,
    ...FILES.map(f => internalsAddress(fileIn(f)!)),
    ...FILES.flatMap(f => ROWS.map(r => rowAddress(fileIn(f)!, r))),
    ...FOLDERS
  ];
  const mapHeld = shuffled(some(mapCandidates)).slice(0, 5);
  const boardHeld = chance(0.3) ? shuffled(some(BOARD_ITEMS)).slice(0, 3) : [];
  const held = [...mapHeld, ...boardHeld];

  const hasPathStart = mapHeld.some(entry => !entry.startsWith("internals:"));
  const pathEnds = [...FILES, ...FILES.map(f => rowAddress(fileIn(f)!, one(ROWS))), ...FOLDERS];
  const to = hasPathStart && chance(0.4) ? one(pathEnds) : undefined;
  const via = to !== undefined && chance(0.4) ? `${one(FILES)} -> ${one(FILES)} -> import` : undefined;
  const at = to !== undefined && chance(0.4)
    ? { step: one([0, 1, 4]), address: chance() ? one(FILES) : rowAddress(fileIn(one(FILES))!, one(ROWS)) }
    : undefined;

  const readKind = one(["none", "file", "row", "internals", "folder", "doc", "doc-section"] as const);
  const read = readKind === "none" ? undefined
    : readKind === "file" ? { of: one(FILES) }
      : readKind === "row" ? { of: rowAddress(fileIn(one(FILES))!, one(ROWS)) }
        : readKind === "internals" ? { of: internalsAddress(fileIn(one(FILES))!) }
          : readKind === "folder" ? { of: one(FOLDERS) }
            : readKind === "doc" ? { of: fileAddress("docs/How to build.md"), as: "document" as const }
              : { of: fileAddress("docs/decisions.md"), as: "document" as const, section: "why" };

  const hidden = (["code", "tests", "assets", "docs", "unsupported"] as const).filter(() => chance(0.2));
  const picture = one(["cards", "room", "world", "center"] as const);
  const start: Format4Payload["start"] = picture === "room"
    ? { picture: "room", arranged: one(["structure", "flow"] as const) }
    : picture === "cards"
      ? { picture: "cards", ...(chance() ? { arranged: one(["structure", "flow"] as const) } : {}) }
      : { picture };

  const look: NonNullable<Format4Payload["look"]> = {};
  if (picture === "world" || picture === "center") look.picture = one(["cards", "room"] as const);
  if (picture !== "room" && chance(0.3)) look.room = one(["structure", "flow"] as const);
  if (picture !== "cards" && chance(0.3)) look.cards = one(["structure", "flow"] as const);
  if (read !== undefined && chance(0.4)) look.dialog = true;
  if (chance(0.3)) {
    const rows = some(FILES).map(of => ({ of, show: one(["connected", "all"] as const) }));
    if (rows.length > 0) look.rows = rows;
  }
  if (chance(0.3)) {
    const popped = some(FOLDERS);
    if (popped.length > 0) look.popped = popped;
  }
  if (chance(0.3)) {
    const unfolded = some(FOLDERS);
    if (unfolded.length > 0) look.unfolded = unfolded;
  }
  if (chance(0.3)) look.descriptions = false;
  if (chance(0.3)) {
    look.described = [
      { of: one(FILES), open: chance() },
      { of: rowAddress(fileIn(one(FILES))!, one(ROWS)), open: chance() }
    ];
  }
  if (chance(0.3)) {
    const worldConn = chance() ? chance() : undefined;
    const mapConn = chance() ? chance() : undefined;
    if (worldConn !== undefined || mapConn !== undefined) {
      look.connections = {
        ...(worldConn !== undefined ? { world: worldConn } : {}),
        ...(mapConn !== undefined ? { map: mapConn } : {})
      };
    }
  }
  if (chance(0.3)) look.authors = true;
  if (chance(0.4)) {
    look.settings = one([
      { forceGraph: { groupWrappers: "off" as const } },
      { localMap: { directoryLayout: "flow" as const } }
    ]);
  }

  return {
    v: 4,
    ...(chance(0.3) ? { scan: "a1b2c3d4" } : {}),
    ask: {
      ...(chance() ? { subject: one(FILES) } : {}),
      ...(held.length > 0 ? { held } : {}),
      ...(to !== undefined ? { to } : {}),
      ...(via !== undefined ? { via } : {}),
      ...(at !== undefined ? { at } : {}),
      ...(read !== undefined ? { read } : {}),
      ...(chance(0.3) ? { found: chance() ? one(FILES) : one(FOLDERS) } : {}),
      ...(chance(0.3) ? { reachFrom: one(pathEnds) } : {}),
      ...(chance(0.3) ? { group: true as const } : {}),
      ...(chance(0.3) ? { when: "0123abc" } : {}),
      ...(hidden.length > 0 ? { hidden } : {}),
      ...(chance(0.3) ? { builtOn: true as const } : {})
    },
    start,
    ...(Object.keys(look).length > 0 ? { look } : {})
  };
}

describe("any Format 4 link", () => {
  const seeds = Array.from({ length: 400 }, (_, index) => index + 1);

  it("is said in addresses and written back as the same link", () => {
    for (const seed of seeds) {
      const payload = anyPayload(seed);
      const code = packLink(payload);
      expect(packLink(payloadOf(askOf(payload))), `seed ${seed}, from the stored form`).toBe(code);
      expect(linkCode(readLink(code)), `seed ${seed}, from the code`).toBe(code);
    }
  });

  it("reads the same whether the code stands alone, in an address or in a view code", () => {
    for (const seed of seeds.slice(0, 40)) {
      const code = packLink(anyPayload(seed));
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
    const fresh = readLink(packLink(built()));
    expect(fresh).toMatchObject({
      subject: null, held: [], pins: [], openFolders: [], orderStated: false, to: null, read: null, reachFrom: null, when: null,
      readTarget: null, fileRead: null, documentRead: null,
      start: "cards", picture: "cards", place: "map", authors: false,
      display: { code: true, tests: true, assets: true, docs: true, unsupported: true }
    });
    expect(fresh.order).toBeUndefined();
    expect(fresh.cards).toBeUndefined();
    expect(fresh.room).toBeUndefined();
    expect(linkIn("http://localhost:4173/")).toEqual(fresh);
    expect(codeIn("http://localhost:4173/")).toBeNull();
    expect(readLink("")).toEqual(fresh);
    expect(readLink("not a code")).toEqual(fresh);
    expect(readLink(null as unknown as string)).toEqual(fresh);
  });

  it("reads bare room and world payloads with sensible defaults when arrangement or picture is omitted", () => {
    expect(readLink(packLink({ ask: {}, start: { picture: "room" } }))).toMatchObject({ start: "room", place: "map", picture: "room", room: "flow" });
    expect(readLink(packLink({ ask: {}, start: { picture: "world" } }))).toMatchObject({ start: "world", place: "world", picture: "cards" });
  });

  it("lists what is held oldest first, and the files and the folders each alone", () => {
    const stated = readLink(linkCode({ held: [folderAddress(DIR), A, folderAddress(""), rowAddress(B, "run")], orderStated: true }));
    expect(stated.held).toEqual(["src/lib/", A, ".", "src/lib/b.ts#run"]);
    expect(stated.order).toEqual(stated.held);
    expect(newestHeld(stated)).toBe("src/lib/b.ts#run");
    expect(stated.pins).toEqual([A, "src/lib/b.ts#run"]);
    expect(stated.openFolders).toEqual(["src/lib/", "."]);
  });

  it("says where a link starts three ways: the place, the Local Map picture, and the two as one word", () => {
    expect(readLink(linkCode({ start: "room" }))).toMatchObject({ start: "room", place: "map", picture: "room", room: "flow" });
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
    expect(readLink(linkCode({ read: internalsAddress(A) }))).toMatchObject({ readTarget: "internals:src/a.ts", fileRead: A, documentRead: null });
    expect(readLink(linkCode({ read: A }))).toMatchObject({ readTarget: A, fileRead: A, documentRead: null });
    expect(readLink(linkCode({ read: inDialog(folderAddress(DIR)) }))).toMatchObject({ readTarget: "src/lib/", fileRead: null, documentRead: null });
    expect(readLink(linkCode({ read: inDialog(documentTarget("docs/decisions.md", "why")) })))
      .toMatchObject({ readTarget: { doc: "docs/decisions.md", section: "why" }, fileRead: null, documentRead: "docs/decisions.md" });
    expect(readLink(linkCode({}))).toMatchObject({ readTarget: null, fileRead: null, documentRead: null });
  });
});
