/** What was in a folder that was moved whole is followed to where that folder is in the end. */
import { describe, expect, it } from "vitest";

import { pathInTheEnd, type FolderMove } from "./lineage";

const MOVES: FolderMove[] = [
  { step: 3, from: "benches", to: "globset/benches" },
  { step: 7, from: "globset/benches", to: "crates/globset/speed" },
  { step: 7, from: "globset", to: "crates/globset" },
  { step: 9, from: "crates", to: "parts" }
];

describe("pathInTheEnd", () => {
  it("follows a file through every move after the moment it is asked for", () => {
    expect(pathInTheEnd(MOVES, "globset/src/lib.rs", 0)).toBe("parts/globset/src/lib.rs");
    expect(pathInTheEnd(MOVES, "crates/globset/src/lib.rs", 7)).toBe("parts/globset/src/lib.rs");
    expect(pathInTheEnd(MOVES, "parts/globset/src/lib.rs", 9)).toBe("parts/globset/src/lib.rs");
  });
  it("moves a file once in a step, by the innermost folder that went", () => {
    expect(pathInTheEnd(MOVES, "benches/bench.rs", 0)).toBe("parts/globset/speed/bench.rs");
    expect(pathInTheEnd(MOVES, "globset/benches/bench.rs", 6)).toBe("parts/globset/speed/bench.rs");
  });
  it("leaves alone what no folder took with it, and a folder that only begins with the same letters", () => {
    expect(pathInTheEnd(MOVES, "README.md", 0)).toBe("README.md");
    expect(pathInTheEnd(MOVES, "globset-old/lib.rs", 0)).toBe("globset-old/lib.rs");
  });
  it("does not take what came into a folder of the old name after it was moved", () => {
    expect(pathInTheEnd(MOVES, "globset/src/new.rs", 8)).toBe("globset/src/new.rs");
  });
});
