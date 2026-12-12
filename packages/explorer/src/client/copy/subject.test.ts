import { describe, expect, it } from "vitest";

import { INTERNAL_SYMBOL } from "../views/pin-state";
import { copyCommands, copyName, copyText, pieceSubject, subjectOfMarks, type Marks } from "./subject";

/** An element's marks, from a plain record of attributes and a list of classes. */
const marks = (attributes: Record<string, string>, classes: string[] = []): Marks => ({
  attribute: name => Object.hasOwn(attributes, name) ? attributes[name]! : null,
  hasClass: name => classes.includes(name)
});

describe("copyText, the command line's form of a thing", () => {
  it("is a file's workspace-relative path", () => {
    expect(copyText({ kind: "file", path: "packages/explorer/src/client/palette.ts" })).toBe("packages/explorer/src/client/palette.ts");
  });

  it("is path#Symbol for a symbol, as --pin takes it", () => {
    expect(copyText({ kind: "symbol", path: "packages/engine/src/live-docs/graph.ts", symbol: "GraphFile" })).toBe("packages/engine/src/live-docs/graph.ts#GraphFile");
  });

  it("is the file's path for its Internals, which no #Symbol names", () => {
    expect(copyText({ kind: "symbol", path: "src/a.ts", symbol: INTERNAL_SYMBOL })).toBe("src/a.ts");
  });

  it("is a directory's path, and . for the scan root, as --open takes it", () => {
    expect(copyText({ kind: "directory", path: "packages/explorer/src" })).toBe("packages/explorer/src");
    expect(copyText({ kind: "directory", path: "" })).toBe(".");
  });

  it("is a board thing's name when it has no folder", () => {
    expect(copyText({ kind: "named", name: "sqlserver" })).toBe("sqlserver");
  });
});

describe("copyName", () => {
  it("is the last segment of a file's or a directory's path, and a symbol's own name", () => {
    expect(copyName({ kind: "file", path: "src/client/palette.ts" })).toBe("palette.ts");
    expect(copyName({ kind: "file", path: "README.md" })).toBe("README.md");
    expect(copyName({ kind: "directory", path: "src/client" })).toBe("client");
    expect(copyName({ kind: "symbol", path: "src/a.ts", symbol: "run" })).toBe("run");
    expect(copyName({ kind: "symbol", path: "src/a.ts", symbol: INTERNAL_SYMBOL })).toBe("a.ts");
  });
});

describe("copyCommands, a menu's copy entries", () => {
  it("offers a file's path, then its name", () => {
    expect(copyCommands({ kind: "file", path: "src/a.ts" })).toEqual([{ label: "Copy path", text: "src/a.ts" }, { label: "Copy name", text: "a.ts" }]);
  });

  it("offers a symbol's reference, then its name", () => {
    expect(copyCommands({ kind: "symbol", path: "src/a.ts", symbol: "run" })).toEqual([{ label: "Copy reference", text: "src/a.ts#run" }, { label: "Copy name", text: "run" }]);
  });

  it("offers Internals as the file's path and name", () => {
    expect(copyCommands({ kind: "symbol", path: "src/a.ts", symbol: INTERNAL_SYMBOL })).toEqual([{ label: "Copy path", text: "src/a.ts" }, { label: "Copy name", text: "a.ts" }]);
  });

  it("offers no Copy name where the name is the same text as the path", () => {
    expect(copyCommands({ kind: "file", path: "README.md" })).toEqual([{ label: "Copy path", text: "README.md" }]);
    expect(copyCommands({ kind: "directory", path: "src" })).toEqual([{ label: "Copy path", text: "src" }]);
    expect(copyCommands({ kind: "directory", path: "" })).toEqual([{ label: "Copy path", text: "." }]);
    expect(copyCommands({ kind: "named", name: "hub" })).toEqual([{ label: "Copy name", text: "hub" }]);
  });

  it("copies by its first entry exactly what the keyboard copies", () => {
    for (const subject of [
      { kind: "file", path: "src/a.ts" },
      { kind: "symbol", path: "src/a.ts", symbol: "run" },
      { kind: "symbol", path: "src/a.ts", symbol: INTERNAL_SYMBOL },
      { kind: "directory", path: "src/client" },
      { kind: "directory", path: "" },
      { kind: "named", name: "hub" }
    ] as const) expect(copyCommands(subject)[0]!.text).toBe(copyText(subject));
  });
});

describe("subjectOfMarks, what an element stands for", () => {
  it("reads a 2D card by its id, and a symbol's row by its file and symbol", () => {
    expect(subjectOfMarks(marks({ "data-id": "src/a.ts" }, ["node-card"]))).toEqual({ kind: "node", id: "src/a.ts" });
    expect(subjectOfMarks(marks({ "data-node-id": "src/a.ts", "data-symbol": "run" }, ["symbol-row"]))).toEqual({ kind: "node", id: "src/a.ts", symbol: "run" });
  });

  it("reads a data-id only on a card", () => {
    expect(subjectOfMarks(marks({ "data-id": "x" }))).toBeUndefined();
  });

  it("reads a panel's own marks first", () => {
    expect(subjectOfMarks(marks({ "data-copy-file": "src/a.ts", "data-copy-symbol": "run", "data-node-id": "other" }))).toEqual({ kind: "subject", subject: { kind: "symbol", path: "src/a.ts", symbol: "run" } });
    expect(subjectOfMarks(marks({ "data-copy-directory": "" }))).toEqual({ kind: "subject", subject: { kind: "directory", path: "" } });
  });

  it("reads a directory, the scan root's empty path included", () => {
    expect(subjectOfMarks(marks({ "data-directory": "src/client" }, ["local-directory-label"]))).toEqual({ kind: "subject", subject: { kind: "directory", path: "src/client" } });
    expect(subjectOfMarks(marks({ "data-directory": "" }))).toEqual({ kind: "subject", subject: { kind: "directory", path: "" } });
  });

  it("reads a hidden cell's item by its kind", () => {
    expect(subjectOfMarks(marks({ "data-kind": "file", "data-path": "src/a.ts" }, ["local-cells-picker__item"]))).toEqual({ kind: "subject", subject: { kind: "file", path: "src/a.ts" } });
    expect(subjectOfMarks(marks({ "data-kind": "directory", "data-path": "src" }, ["local-cells-picker__item"]))).toEqual({ kind: "subject", subject: { kind: "directory", path: "src" } });
  });

  it("reads the World Map's pieces, regions and file links, and stops at a door or a wire", () => {
    expect(subjectOfMarks(marks({ "data-focus": "payments" }))).toEqual({ kind: "piece", name: "payments" });
    expect(subjectOfMarks(marks({ "data-piece": "hub" }, ["w-piece"]))).toEqual({ kind: "piece", name: "hub" });
    expect(subjectOfMarks(marks({ "data-region": "On premises" }))).toEqual({ kind: "subject", subject: { kind: "named", name: "On premises" } });
    expect(subjectOfMarks(marks({ "data-pin-kind": "piece", "data-pin-id": "hub" }))).toEqual({ kind: "piece", name: "hub" });
    expect(subjectOfMarks(marks({ "data-file": "src/Hub.cs" }))).toEqual({ kind: "subject", subject: { kind: "file", path: "src/Hub.cs" } });
    expect(subjectOfMarks(marks({ "data-door": "offers:hub:x", "data-copy-name": "https://example.test/api", "data-piece": "hub" })))
      .toEqual({ kind: "subject", subject: { kind: "named", name: "https://example.test/api" } });
    expect(subjectOfMarks(marks({ "data-door": "offers:hub:x", "data-piece": "hub" }))).toEqual({ kind: "none" });
    expect(subjectOfMarks(marks({ "data-road": "hub>contracts::source" }))).toEqual({ kind: "none" });
    expect(subjectOfMarks(marks({ "data-piece": "hub" }, ["w-doorlabel"]))).toEqual({ kind: "none" });
  });

  it("reads a file named by its path, and a bundled document by its", () => {
    expect(subjectOfMarks(marks({ "data-file": "src/a.ts", "data-at": "3" }, ["history-file"]))).toEqual({ kind: "subject", subject: { kind: "file", path: "src/a.ts" } });
    expect(subjectOfMarks(marks({ "data-doc-path": "docs/guide.md" }, ["bundled-tree-file"]))).toEqual({ kind: "subject", subject: { kind: "file", path: "docs/guide.md" } });
  });

  it("is undefined for an element that is not a thing", () => {
    expect(subjectOfMarks(marks({ class: "x" }))).toBeUndefined();
  });
});

describe("pieceSubject", () => {
  it("is the piece's folder where it has one, else its name", () => {
    expect(pieceSubject("payments", "PaymentService")).toEqual({ kind: "directory", path: "PaymentService" });
    expect(pieceSubject("sqlserver", undefined)).toEqual({ kind: "named", name: "sqlserver" });
  });
});
