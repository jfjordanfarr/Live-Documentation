import { describe, expect, it } from "vitest";

import { folderOf } from "./boardGraph";

/** The spelling's half of the rule that a board reads nothing outside its workspace; the disk's half is held in `graphFiles.test.ts`. */
describe("the folder a board's From names", () => {
  it("is found from the board's own folder, and stays inside the workspace", () => {
    expect(folderOf("Portal", "board.md")).toBe("Portal");
    expect(folderOf("./a/./b/", "board.md")).toBe("a/b");
    expect(folderOf("Portal", "boards/board.md")).toBe("boards/Portal");
    expect(folderOf("../Portal", "boards/board.md")).toBe("Portal");
    expect(folderOf(".", "board.md")).toBe("");
  });

  it("is none where the spelling climbs out, with dots or, as Windows reads them, with backslashes", () => {
    expect(folderOf("..", "board.md")).toBeUndefined();
    expect(folderOf("../x", "board.md")).toBeUndefined();
    expect(folderOf("a/../../x", "board.md")).toBeUndefined();
    expect(folderOf("../../x", "boards/board.md")).toBeUndefined();
    expect(folderOf("..\\..\\x", "board.md")).toBeUndefined();
    expect(folderOf("a\\..\\..\\x", "boards/board.md")).toBeUndefined();
    expect(folderOf("C:\\x", "board.md")).toBeUndefined();
    expect(folderOf("\\\\host\\share", "board.md")).toBeUndefined();
  });
});
