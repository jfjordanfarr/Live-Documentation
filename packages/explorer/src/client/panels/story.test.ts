/** The words of a story's step as the card says them. */
import { describe, expect, it } from "vitest";

import { saidParts } from "./story";

describe("the words of a story's step", () => {
  it("sets apart what its author wrote as code, and leaves a lone mark as it stands", () => {
    expect(saidParts("Somebody types `rg word`. Here it begins.")).toEqual([{ text: "Somebody types ", code: false }, { text: "rg word", code: true }, { text: ". Here it begins.", code: false }]);
    expect(saidParts("`main.rs`")).toEqual([{ text: "main.rs", code: true }]);
    expect(saidParts("A ` alone")).toEqual([{ text: "A ` alone", code: false }]);
  });
});
