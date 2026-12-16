/** Ensure reading measurements survive the JSON transfer from the browser and stored captures. */
import { describe, expect, it } from "vitest";

import { readingHeight, type ReadingFlow } from "./reading-model";

describe("serialized rich inline prose", () => {
  it("preserves the space between two runs when the whitespace run was serialized as null", () => {
    // Two unbreakable runs. Pretext left the middle slot undefined and assigned the gap to the next run.
    const run = { establishesLine: true, break: "never", naturalWidth: 10, extraWidth: 0, gapBefore: 0 };
    const flow: ReadingFlow = {
      inline: JSON.parse(JSON.stringify({ items: [run, undefined, { ...run, gapBefore: 4, breakBefore: true }] })),
      children: [], lineHeight: 17, inset: { horizontal: 0, vertical: 0 }, margin: { top: 0, bottom: 0 }, maxHeight: null
    };
    expect(readingHeight(flow, 24)).toBe(17);
    expect(readingHeight(flow, 23)).toBe(34);
  });
});
