import { describe, expect, it } from "vitest";

import { fitParentPath, HANDLE_AIR, HANDLE_LINE, HANDLE_MAX_SCALE, HANDLE_STRIP, handleParts, handleReach, stripColumns, type StripBox } from "./directory-handle";

/** Every character ten units wide, so a width says a count of characters. */
const measure = (text: string): number => text.length * 10;

describe("the strip above an opened directory's cards", () => {
  it("keeps a fixed 60-unit strip tall enough for a scaled handle", () => {
    expect(HANDLE_STRIP).toBe(60);
    expect(HANDLE_LINE * HANDLE_MAX_SCALE).toBeLessThanOrEqual(HANDLE_STRIP);
    expect(HANDLE_AIR).toBe(6);
  });
});

describe("a directory's path as its handle draws it", () => {
  it("parts the directory's own name from its parent's path", () => {
    expect(handleParts("packages/explorer/src/client")).toEqual({ parent: "packages/explorer/src/", leaf: "client" });
    expect(handleParts("scripts")).toEqual({ parent: "", leaf: "scripts" });
  });

  it("truncates parent paths on whole path segments and never chops mid-word", () => {
    const parent = "packages/explorer/src/";
    expect(fitParentPath(parent, 220, measure)).toBe("packages/explorer/src/");
    expect(fitParentPath(parent, 160, measure)).toBe("\u2026/explorer/src/");
    expect(fitParentPath(parent, 80, measure)).toBe("\u2026/src/");
    expect(fitParentPath(parent, 45, measure)).toBe("");
    expect(fitParentPath(parent, 25, measure)).toBe("");
    expect(fitParentPath("", 200, measure)).toBe("");
  });
});

describe("the handle's room across", () => {
  const segments = [{ left: 0, right: 300, top: 40 }, { left: 400, right: 700, top: 40 }, { left: 800, right: 1100, top: 10 }, { left: 1200, right: 1500, top: 40 }];

  it("is the leading run of the strip's segments level with the leftmost", () => {
    expect(handleReach(segments, 4, 72, [])).toBe(700);
    expect(handleReach(segments, 1, 72, [{ left: 400, right: 700, top: 52 }])).toBe(300);
    expect(handleReach([], 1, 72, [])).toBe(0);
  });

  it("runs on past the strip's own columns over level columns that hold nothing under it, as placed", () => {
    const standing = [{ left: 12, right: 288, top: 112 }, { left: 412, right: 688, top: 150 }, { left: 800, right: 1100, top: 210 }];
    const level = segments.map((segment, index) => ({ ...segment, top: index === 3 ? 10 : 40 }));
    expect(handleReach(level, 1, 72, standing)).toBe(1100);
    expect(handleReach(level, 1, 72, [...standing, { left: 412, right: 688, top: 100 }])).toBe(300);
    expect(handleReach(level, 1, 72, [...standing, { left: 812, right: 1088, top: 111 }])).toBe(700);
    expect(handleReach(level, 1, 72, [...standing, { left: 812, right: 1088, top: 112 }])).toBe(1100);
    expect(handleReach(level.slice(0, 2), 2, 72, [...standing, { left: 412, right: 688, top: 52 }])).toBe(700);
    expect(handleReach(level.slice(0, 2), 1, 72, [...standing, { left: 412, right: 688, top: 52 }])).toBe(300);
  });
});

describe("the columns that keep a directory's strip", () => {
  const box = (key: string, kind: string, columns: [number, number], row: number, parent: StripBox | null): StripBox & { children: StripBox[] } => {
    const made = { key, kind, minColumn: columns[0], maxColumn: columns[1], row, parent, children: [] as StripBox[] };
    (parent?.children as StripBox[] | undefined)?.push(made);
    return made;
  };

  it("are all of them for a directory alone under the picture's root", () => {
    const root = box("root", "root", [0, 6], 0, null);
    expect(stripColumns(box("client", "directory", [0, 6], 0, root))).toBe(7);
  });

  it("end where a nested directory rises beside its parent's own first row", () => {
    const root = box("root", "root", [0, 6], 0, null);
    const src = box("src", "directory", [0, 6], 0, root);
    box("src boxes", "files", [0, 2], 0, src);
    const live = box("live-docs", "directory", [0, 6], 1, src);
    src.stripColumns = stripColumns(src);
    expect(src.stripColumns).toBe(7);
    expect(stripColumns(live)).toBe(3);
  });

  it("end where the parent's own strip ends", () => {
    const root = box("root", "root", [0, 3], 0, null);
    const outer = box("outer", "directory", [0, 3], 0, root);
    outer.stripColumns = 2;
    expect(stripColumns(box("inner", "directory", [0, 3], 0, outer))).toBe(2);
  });
});
