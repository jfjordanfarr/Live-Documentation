import { describe, expect, it } from "vitest";

import { formatHeld, isReference, type Address, type AddressGround, type Held } from "@live-documentation/engine/live-docs/address";
import type { GraphSymbol } from "@live-documentation/stored-form";

import {
  describeHeld,
  drawnFrom,
  heldOfPress,
  hold,
  holdFile,
  isBoardHeld,
  newestOf,
  NOTHING_HELD,
  openFolder,
  othersReleasedWords,
  pressRow,
  promote,
  release,
  releaseFile,
  releaseFolder,
  releaseOthers,
  subjectAfterRelease,
  type HeldList
} from "./held-list";
import { INTERNAL_SYMBOL } from "./pin-state";

function sym(
  name: string,
  kind = "method",
  more: Partial<Pick<GraphSymbol, "owner" | "reducedParameters" | "openings" | "slug">> = {}
): GraphSymbol {
  return { name, kind, flags: [], references: [], sections: [], ...more };
}

const fileAddr = (path: string): Extract<Address, { kind: "file" }> => ({ kind: "file", path });
const folderAddr = (path: string): Extract<Address, { kind: "folder" }> => ({ kind: "folder", path });
const rowAddr = (path: string, row: string): Extract<Address, { kind: "row" }> => ({ kind: "row", path, row });
const internalsAddr = (path: string): Extract<Address, { kind: "internals" }> => ({ kind: "internals", path });
const sysAddr = (name: string): Address => ({ kind: "system", name });
const doorAddr = (name: string): Address => ({ kind: "door", name });
const roadRef = (from: string, to: string, kind = "contract"): Held => ({
  from: { kind: "system", name: from },
  to: { kind: "system", name: to },
  kind
});

const texts = (list: HeldList): string[] => list.things.map(formatHeld);

describe("held list core operations", () => {
  it("appends, releases, and promotes by formatted text while preserving order and identity on no-ops", () => {
    let list = hold(NOTHING_HELD, folderAddr("a"));
    list = hold(list, rowAddr("a/one.ts", "Thing"));
    list = hold(list, sysAddr("gateway"));
    list = hold(list, folderAddr("a/nested"));
    expect(texts(list)).toEqual(["a/", "a/one.ts#Thing", "system:gateway", "a/nested/"]);

    // Holding an already-held thing is a no-op returning the same list reference.
    expect(hold(list, rowAddr("a/one.ts", "Thing"))).toBe(list);

    // Promoting an earlier item moves it to newest; promoting the newest or an absent item is a no-op.
    const promoted = promote(list, folderAddr("a"));
    expect(texts(promoted)).toEqual(["a/one.ts#Thing", "system:gateway", "a/nested/", "a/"]);
    expect(promote(promoted, folderAddr("a"))).toBe(promoted);
    expect(promote(promoted, fileAddr("absent.ts"))).toBe(promoted);

    // Releasing an item removes only that exact entry; releasing an absent item is a no-op.
    const released = release(promoted, folderAddr("a"));
    expect(texts(released)).toEqual(["a/one.ts#Thing", "system:gateway", "a/nested/"]);
    expect(release(released, folderAddr("a"))).toBe(released);
  });

  it("interleaves map and board things cleanly and answers newestOf for each surface", () => {
    const list: HeldList = {
      things: [
        fileAddr("a.ts"),
        sysAddr("portal"),
        rowAddr("b.ts", "Get(int)"),
        roadRef("portal", "gateway"),
        folderAddr("src")
      ]
    };
    expect(isBoardHeld(sysAddr("portal"))).toBe(true);
    expect(isBoardHeld(roadRef("portal", "gateway"))).toBe(true);
    expect(isBoardHeld(fileAddr("a.ts"))).toBe(false);
    expect(newestOf(list, "map")).toEqual(folderAddr("src"));
    expect(newestOf(list, "board")).toEqual(roadRef("portal", "gateway"));
    expect(newestOf(NOTHING_HELD, "map")).toBeNull();
    expect(newestOf(NOTHING_HELD, "board")).toBeNull();
    expect(newestOf({ things: [sysAddr("portal")] }, "map")).toBeNull();
    expect(newestOf({ things: [internalsAddr("a.ts")] }, "map")).toEqual(internalsAddr("a.ts"));
    expect(newestOf({ things: [internalsAddr("a.ts")] }, "board")).toBeNull();
  });

  it("puts back, when a file's last row is let go, what stood before the first was pressed", () => {
    const beside: HeldList = { things: [{ kind: "file", path: "held.ts" }] };
    const pressed = pressRow(beside, rowAddr("a.ts", "Post"));
    expect(pressRow(pressed, rowAddr("a.ts", "Post"), true), "a file that a press on its row brought is let go").toEqual(beside);
    expect(pressRow(pressed, rowAddr("a.ts", "Post")).things, "any other is whole again").toContainEqual({ kind: "file", path: "a.ts" });
    const alone = pressRow(NOTHING_HELD, rowAddr("a.ts", "Post"));
    expect(pressRow(alone, rowAddr("a.ts", "Post"), true).things, "and so the map is as it was").toEqual([]);
  });

  it("holds a file whole in place of its rows and internals, and applies pressRow rules faithfully", () => {
    // Pressing a row on an unpinned file holds that row.
    let list = pressRow(NOTHING_HELD, rowAddr("a.ts", "Post"));
    expect(texts(list)).toEqual(["a.ts#Post"]);

    // Pressing another row or internals adds beside it.
    list = pressRow(list, internalsAddr("a.ts"));
    expect(texts(list)).toEqual(["a.ts#Post", "internals:a.ts"]);

    // Holding the file whole replaces all rows and internals of that file.
    list = hold(list, fileAddr("b.ts"));
    list = holdFile(list, "a.ts");
    expect(texts(list)).toEqual(["b.ts", "a.ts"]);
    // Repeating holdFile is a no-op and never releases it.
    expect(holdFile(list, "a.ts")).toBe(list);

    // Pressing a row on a whole-held file narrows to that row.
    list = pressRow(list, internalsAddr("a.ts"));
    expect(texts(list)).toEqual(["b.ts", "internals:a.ts"]);

    // Adding a second row then releasing one leaves the other.
    list = pressRow(list, rowAddr("a.ts", "Post"));
    expect(texts(list)).toEqual(["b.ts", "internals:a.ts", "a.ts#Post"]);
    list = pressRow(list, internalsAddr("a.ts"));
    expect(texts(list)).toEqual(["b.ts", "a.ts#Post"]);

    // The file was whole before its rows were pressed, so letting the last of them go makes it whole again.
    list = pressRow(list, rowAddr("a.ts", "Post"));
    expect(texts(list)).toEqual(["b.ts", "a.ts"]);

    // releaseFile removes whole files, rows, and internals of that path while keeping folders and board things.
    const mixed: HeldList = {
      things: [folderAddr("a"), rowAddr("a.ts", "Post"), internalsAddr("a.ts"), sysAddr("hub"), fileAddr("b.ts")]
    };
    expect(texts(releaseFile(mixed, "a.ts"))).toEqual(["a/", "system:hub", "b.ts"]);
    expect(releaseFile(mixed, "absent.ts")).toBe(mixed);
  });

  it("bulk-clears a folder and contained entries without removing outside selections or board things", () => {
    const list: HeldList = {
      things: [
        folderAddr(""),
        folderAddr("a"),
        folderAddr("a/nested"),
        folderAddr("ab"),
        rowAddr("a/one.ts", "Thing"),
        internalsAddr("a/two.ts"),
        fileAddr("a/nested/three.ts"),
        fileAddr("ab/consumer.ts"),
        sysAddr("gateway"),
        roadRef("portal", "gateway")
      ]
    };
    const cleared = releaseFolder(list, "a");
    expect(texts(cleared)).toEqual([".", "ab/", "ab/consumer.ts", "system:gateway", "system:portal -> system:gateway -> contract"]);

    // Clearing root removes all map entries while leaving board things untouched.
    const rootCleared = releaseFolder(list, "");
    expect(texts(rootCleared)).toEqual(["system:gateway", "system:portal -> system:gateway -> contract"]);

    // Custom pathOf allows clearing by displayed historical paths.
    const renamed = releaseFolder(
      { things: [fileAddr("today/moved.ts"), fileAddr("other.ts")] },
      "old",
      (thing) => (!isReference(thing) && thing.kind === "file" && thing.path === "today/moved.ts" ? "old/then.ts" : !isReference(thing) && thing.kind === "folder" ? thing.path : undefined)
    );
    expect(texts(renamed)).toEqual(["other.ts"]);
  });

  it("updates subjectAfterRelease only when the subject's own pin or explicit release removes it", () => {
    const previous: HeldList = { things: [fileAddr("a.ts"), rowAddr("b.ts", "run"), folderAddr("src")] };
    const next: HeldList = { things: [fileAddr("a.ts"), folderAddr("src")] };
    expect(subjectAfterRelease(previous, next, "b.ts")).toBe("a.ts");
    expect(subjectAfterRelease(previous, next, "a.ts")).toBe("a.ts");
    expect(subjectAfterRelease(NOTHING_HELD, NOTHING_HELD, "preview.ts")).toBe("preview.ts");
    expect(subjectAfterRelease(NOTHING_HELD, NOTHING_HELD, "preview.ts", true)).toBeNull();
    expect(subjectAfterRelease(previous, { things: [folderAddr("src"), sysAddr("gateway")] }, "b.ts")).toBeNull();
  });
});

describe("fold others away and unpin others on a held list", () => {
  const working = (): HeldList => ({
    things: [
      fileAddr("a.ts"),
      rowAddr("b.ts", "run"),
      rowAddr("b.ts", "stop"),
      fileAddr("c.ts"),
      folderAddr("lib"),
      folderAddr("lib/nested"),
      sysAddr("gateway")
    ]
  });

  it("at unpin strength keeps the kept file, narrowed file, exact row, or whole-file pin while preserving board things", () => {
    const whole = releaseOthers(working(), fileAddr("a.ts"), "unpin");
    expect(texts(whole.list)).toEqual(["a.ts", "system:gateway"]);
    expect([whole.pins, whole.directories]).toEqual([3, 2]);

    const narrowed = releaseOthers(working(), fileAddr("b.ts"), "unpin");
    expect(texts(narrowed.list)).toEqual(["b.ts#run", "b.ts#stop", "system:gateway"]);
    expect([narrowed.pins, narrowed.directories]).toEqual([2, 2]);

    const singleRow = releaseOthers(working(), rowAddr("b.ts", "stop"), "unpin");
    expect(texts(singleRow.list)).toEqual(["b.ts#stop", "system:gateway"]);
    expect(singleRow.pins).toBe(3);

    // Keeping a row of a file already held whole keeps the whole file.
    const rowOfWhole = releaseOthers(working(), rowAddr("a.ts", "Thing"), "unpin");
    expect(texts(rowOfWhole.list)).toEqual(["a.ts", "system:gateway"]);
    expect(rowOfWhole.pins).toBe(3);

    // Keeping an unpinned neighbour pins it as the sole pin and closes all folders.
    const neighbour = releaseOthers(working(), fileAddr("lib/neighbour.ts"), "unpin");
    expect(texts(neighbour.list)).toEqual(["system:gateway", "lib/neighbour.ts"]);
    expect([neighbour.pins, neighbour.directories]).toEqual([4, 2]);

    // Keeping an unpinned sibling row of a narrowed file replaces its sibling pins with that row.
    const sibling = releaseOthers(working(), rowAddr("b.ts", "reset"), "unpin");
    expect(texts(sibling.list)).toEqual(["system:gateway", "b.ts#reset"]);
    expect(sibling.pins).toBe(4);

    // Unpinned subject or discovery stands alone without adding a new pin.
    const subject = releaseOthers(working(), fileAddr("subject.ts"), "unpin", { subject: "subject.ts" });
    expect(texts(subject.list)).toEqual(["system:gateway"]);
    expect([subject.pins, subject.directories]).toEqual([4, 2]);

    const discovered = releaseOthers(working(), rowAddr("found.ts", "run"), "unpin", {
      discovery: { kind: "file", nodeId: "found.ts" }
    });
    expect(texts(discovered.list)).toEqual(["system:gateway"]);
    expect(discovered.discovery).toEqual({ kind: "file", nodeId: "found.ts" });
    expect(discovered.discoveryReleased).toBe(false);

    // Keeping an opened folder releases all pins and descendant folders.
    const folder = releaseOthers(hold(working(), fileAddr("lib/inside.ts")), folderAddr("lib"), "unpin");
    expect(texts(folder.list)).toEqual(["lib/", "system:gateway"]);
    expect([folder.pins, folder.directories]).toEqual([5, 1]);
  });

  it("at fold strength keeps every pin and folds away unrelated opened folders, pops, and discovery", () => {
    const folded = releaseOthers(working(), fileAddr("a.ts"), "fold", {
      discovery: { kind: "directory", directory: "lib" },
      popped: new Set(["src", "src/deep"])
    });
    expect(texts(folded.list)).toEqual(["a.ts", "b.ts#run", "b.ts#stop", "c.ts", "system:gateway"]);
    expect([...folded.popped]).toEqual([]);
    expect(folded.discovery).toBeNull();
    expect([folded.pins, folded.directories, folded.discoveryReleased]).toEqual([0, 4, true]);

    // Ancestor folders holding an unpinned file stay open on fold (using displayed paths when supplied).
    const nested: HeldList = {
      things: [fileAddr("a.ts"), folderAddr(""), folderAddr("lib"), folderAddr("lib/nested"), folderAddr("other")]
    };
    const keptAncestors = releaseOthers(nested, fileAddr("lib/nested/inside.ts"), "fold", { popped: new Set(["lib", "src"]) });
    expect(texts(keptAncestors.list)).toEqual(["a.ts", ".", "lib/", "lib/nested/"]);
    expect([...keptAncestors.popped]).toEqual(["lib"]);
    expect(keptAncestors.directories).toBe(2);

    const moved = releaseOthers(nested, fileAddr("today.ts"), "fold", { pathOf: () => "other/then.ts" });
    expect(texts(moved.list)).toEqual(["a.ts", ".", "other/"]);
  });

  it("returns the same list unchanged when nothing else can be released, and formats release words", () => {
    const alone: HeldList = { things: [rowAddr("b.ts", "run"), rowAddr("b.ts", "stop"), sysAddr("gateway")] };
    for (const strength of ["fold", "unpin"] as const) {
      const result = releaseOthers(alone, fileAddr("b.ts"), strength);
      expect(result.list).toBe(alone);
      expect([result.pins, result.directories, result.discoveryReleased]).toEqual([0, 0, false]);
    }
    const boardOnly: HeldList = { things: [sysAddr("gateway")] };
    expect(releaseOthers(boardOnly, fileAddr("neighbour.ts"), "unpin").list).toBe(boardOnly);

    expect(othersReleasedWords({ pins: 4, directories: 2, discoveryReleased: false })).toBe("Unpinned 4 others, folded 2 directories away");
    expect(othersReleasedWords({ pins: 1, directories: 0, discoveryReleased: false })).toBe("Unpinned 1 other");
    expect(othersReleasedWords({ pins: 0, directories: 1, discoveryReleased: true })).toBe("Folded 1 directory and the discovery away");
  });
});

describe("describing held things, drawing card pins, and translating card presses", () => {
  const getInt = sym("Get (method overload 1)", "method", { owner: "Store", reducedParameters: "(int)", slug: "symbol-get-1" });
  const getStr = sym("Get (method overload 2)", "method", { owner: "Store", reducedParameters: "(string)", slug: "symbol-get-2" });
  const dup1 = sym("dbo.Make (procedure overload 1)", "procedure", { slug: "symbol-make-1" });
  const dup2 = sym("dbo.Make (procedure overload 2)", "procedure", { slug: "symbol-make-2" });
  const sectionConflict = sym("Order.Get", "section", { slug: "symbol-order-get-section" });
  const ownedGet = sym("Get", "method", { owner: "Order", slug: "symbol-order-get-method" });
  const otherGet = sym("Get", "method", { owner: "Line", slug: "symbol-line-get-method" });

  const ground: AddressGround = {
    files: {
      "src/Orders.cs": { codePath: "src/Orders.cs", symbols: [getInt, getStr] },
      "db/setup.sql": { codePath: "db/setup.sql", symbols: [dup1, dup2] },
      "src/Conflict.ts": { codePath: "src/Conflict.ts", symbols: [sectionConflict, ownedGet, otherGet] }
    },
    documents: new Set(["board.md"])
  };

  it("describes files, folders, rows, internals, board items, and references cleanly", () => {
    const names = (path: string): string | undefined => (path === "src/Orders.cs" ? "Orders.cs" : undefined);
    expect(describeHeld(fileAddr("src/Orders.cs"), names, "Repo")).toEqual({
      name: "Orders.cs", context: "src/Orders.cs", description: "src/Orders.cs", symbol: null, path: "src/Orders.cs"
    });
    expect(describeHeld(folderAddr(""), names, "Repo")).toEqual({
      name: "Repo", context: "Directory", description: "directory Repo", symbol: null, path: ""
    });
    expect(describeHeld(folderAddr("src/api"), names, "Repo")).toEqual({
      name: "api", context: "src/api", description: "directory src/api", symbol: null, path: "src/api"
    });
    expect(describeHeld(rowAddr("src/Orders.cs", "Get(string)"), names, "Repo")).toEqual({
      name: "Get(string)", context: "src/Orders.cs", description: "Get(string) in src/Orders.cs", symbol: "Get(string)", path: "src/Orders.cs"
    });
    expect(describeHeld(internalsAddr("src/Orders.cs"), names, "Repo")).toEqual({
      name: "Internals", context: "src/Orders.cs", description: "Internals in src/Orders.cs", symbol: "Internals", path: "src/Orders.cs"
    });
    expect(describeHeld(sysAddr("gateway"), names, "Repo")).toMatchObject({
      name: "gateway", context: "System", description: "system gateway", symbol: null, path: "system:gateway"
    });
    expect(describeHeld(doorAddr("gateway.POST api/payments"), names, "Repo")).toMatchObject({
      name: "POST api/payments", context: "gateway", description: "POST api/payments on gateway", symbol: null
    });
    expect(describeHeld(doorAddr("portal>gateway"), names, "Repo")).toMatchObject({
      name: "to gateway", context: "portal", description: "to gateway on portal", symbol: null
    });
    expect(describeHeld(doorAddr("gateway?configuration.net.tcp://hub:8731"), names, "Repo")).toMatchObject({
      name: "net.tcp://hub:8731", context: "gateway", description: "net.tcp://hub:8731 on gateway", symbol: null
    });
    expect(describeHeld(roadRef("portal", "gateway", "contract"), names, "Repo")).toMatchObject({
      name: "portal → gateway", context: "contract", description: "portal → gateway (contract)", symbol: null
    });
  });

  it("sets back the folders opened before anything was pinned until nothing is, and keeps those opened beside a pin as more is pinned", () => {
    const pin = fileAddr("src/Orders.cs"), src = folderAddr("src"), db = folderAddr("db");
    const standing = (...things: Held[]) => [...drawnFrom({ things }, ground).standingDirectories];
    expect(standing(src, db)).toEqual(["src", "db"]);
    expect(standing(src, pin)).toEqual([]);
    expect(standing(src, pin, db)).toEqual(["db"]);
    expect(standing(src, pin, db, fileAddr("db/setup.sql"))).toEqual(["db"]);
    expect([...drawnFrom({ things: [src, pin] }, ground).openDirectories]).toEqual(["src"]);
    expect(standing(...release({ things: [src, pin] }, pin).things)).toEqual(["src"]);
    expect(standing(...openFolder({ things: [src, pin] }, "src").things)).toEqual(["src"]);
    // A pin the ground does not hold draws nothing, so it sets nothing back.
    expect(standing(src, fileAddr("src/Gone.cs"))).toEqual(["src"]);
  });

  it("draws distinct pins for whole files, internals, exact rows, row groups, and folders while ignoring board items", () => {
    const list: HeldList = {
      things: [
        fileAddr("src/Orders.cs"),
        internalsAddr("src/Orders.cs"),
        rowAddr("src/Orders.cs", "Get(string)"),
        rowAddr("db/setup.sql", "dbo.Make"),
        folderAddr("src"),
        sysAddr("gateway"),
        roadRef("portal", "gateway")
      ]
    };
    const drawn = drawnFrom(list, ground);
    expect(drawn.pins.entries).toEqual([
      { nodeId: "src/Orders.cs", symbol: "*" },
      { nodeId: "src/Orders.cs", symbol: INTERNAL_SYMBOL },
      { nodeId: "src/Orders.cs", symbol: "Get (method overload 2)" },
      { nodeId: "db/setup.sql", symbol: "dbo.Make (procedure overload 1)" },
      { nodeId: "db/setup.sql", symbol: "dbo.Make (procedure overload 2)" }
    ]);
    expect([...drawn.openDirectories]).toEqual(["src"]);
    expect(drawn.missing).toEqual([]);

    // `internals:a` and `a` never draw the same pins.
    expect(drawnFrom({ things: [internalsAddr("src/Orders.cs")] }, ground).pins.entries).toEqual([
      { nodeId: "src/Orders.cs", symbol: INTERNAL_SYMBOL }
    ]);
    expect(drawnFrom({ things: [fileAddr("src/Orders.cs")] }, ground).pins.entries).toEqual([
      { nodeId: "src/Orders.cs", symbol: "*" }
    ]);

    // Strict link resolution refuses headings and anchors, and carried non-scan documents are not map pins.
    const strictCheck = drawnFrom({
      things: [
        rowAddr("src/Orders.cs", "Get (method overload 2)"),
        rowAddr("src/Orders.cs", "symbol-get-2"),
        fileAddr("board.md"),
        internalsAddr("board.md"),
        fileAddr("src/Gone.cs"),
        folderAddr("missing")
      ]
    }, ground);
    expect(strictCheck.pins.entries).toEqual([]);
    expect([...strictCheck.openDirectories]).toEqual([]);
    expect(strictCheck.missing.map(formatHeld)).toEqual([
      "src/Orders.cs#Get (method overload 2)",
      "src/Orders.cs#symbol-get-2",
      "board.md",
      "internals:board.md",
      "src/Gone.cs",
      "missing/"
    ]);
  });

  it("falls back to whole-file pins on a files-only past moment ground for rows and internals", () => {
    const pastGround: AddressGround = { paths: new Set(["src/Orders.cs"]) };
    const drawn = drawnFrom({
      things: [
        rowAddr("src/Orders.cs", "Get(string)"),
        internalsAddr("src/Orders.cs"),
        rowAddr("src/Gone.cs", "Run"),
        folderAddr("src")
      ]
    }, pastGround);
    expect(drawn.pins.entries).toEqual([{ nodeId: "src/Orders.cs", symbol: "*" }]);
    expect([...drawn.openDirectories]).toEqual(["src"]);
    expect(drawn.missing).toEqual([rowAddr("src/Gone.cs", "Run")]);
  });

  it("translates card presses to canonical addresses, using group bare names when a row has no address of its own", () => {
    expect(heldOfPress(ground, "src/Orders.cs", "*")).toEqual(fileAddr("src/Orders.cs"));
    expect(heldOfPress(ground, "src/Orders.cs", INTERNAL_SYMBOL)).toEqual(internalsAddr("src/Orders.cs"));
    expect(heldOfPress(ground, "src/Orders.cs", "Get (method overload 2)")).toEqual(rowAddr("src/Orders.cs", "Get(string)"));
    // Indistinguishable rows have no address of their own and hold the group's bare name.
    const groupHeld = heldOfPress(ground, "db/setup.sql", "dbo.Make (procedure overload 1)");
    expect(groupHeld).toEqual(rowAddr("db/setup.sql", "dbo.Make"));
    expect(drawnFrom({ things: [groupHeld] }, ground).pins.entries).toEqual([
      { nodeId: "db/setup.sql", symbol: "dbo.Make (procedure overload 1)" },
      { nodeId: "db/setup.sql", symbol: "dbo.Make (procedure overload 2)" }
    ]);
    // A row whose heading collides with another row's qualified spelling resolves to its own unambiguous address.
    expect(heldOfPress(ground, "src/Conflict.ts", "Order.Get")).toEqual(rowAddr("src/Conflict.ts", "Order.Get~section"));
  });
});
