import { describe, expect, it } from "vitest";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../persistence/compressed-url-state";
import { encodeViewCode } from "../persistence/view-code";
import { recognizeSharedViewInput } from "./search-bar";

const sampleCompressed = compressSnapshot({
  ...DEFAULT_SNAPSHOT,
  view: "world",
  worldMap: { pinned: { kind: "piece", id: "explorer" }, connections: false }
});

describe("recognizeSharedViewInput", () => {
  it("recognizes valid ld: view codes and Live Docs ?s= / #s= links", () => {
    expect(recognizeSharedViewInput(encodeViewCode(sampleCompressed))).toBe(sampleCompressed);
    expect(recognizeSharedViewInput(`  LD:${sampleCompressed}  `)).toBe(sampleCompressed);
    expect(recognizeSharedViewInput(`https://docs.example.com/explorer/?s=${sampleCompressed}`)).toBe(sampleCompressed);
    expect(recognizeSharedViewInput(`https://contoso.sharepoint.com/map.html?csf=1&web=1#s=${sampleCompressed}`)).toBe(sampleCompressed);
    expect(recognizeSharedViewInput(`map.html?web=1&s=${sampleCompressed}`)).toBe(sampleCompressed);
    expect(recognizeSharedViewInput(`#?s=${sampleCompressed}`)).toBe(sampleCompressed);
    expect(recognizeSharedViewInput(sampleCompressed)).toBe(sampleCompressed);
  });

  it("never triggers on ordinary file, directory, or symbol searches or invalid codes", () => {
    const ordinaryQueries = [
      "",
      "   ",
      "index",
      "index.ts",
      "search-bar",
      "packages/explorer/src/client/index.ts",
      "createSearchBar",
      "ld:",
      "ld:not-a-snapshot",
      "https://example.com/?s=not-a-snapshot",
      "https://example.com/docs#section-2"
    ];
    for (const query of ordinaryQueries) {
      expect(recognizeSharedViewInput(query), query).toBeNull();
    }
  });

  it("respects a custom validateSharedCode predicate", () => {
    const onlyKnown = (code: string): boolean => code === sampleCompressed;
    expect(recognizeSharedViewInput(`ld:${sampleCompressed}`, onlyKnown)).toBe(sampleCompressed);
    const other = compressSnapshot({ ...DEFAULT_SNAPSHOT, selectedNodeId: "other.ts" });
    expect(recognizeSharedViewInput(`ld:${other}`, onlyKnown)).toBeNull();
  });
});
