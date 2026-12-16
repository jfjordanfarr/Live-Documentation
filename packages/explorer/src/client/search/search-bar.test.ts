import { describe, expect, it } from "vitest";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../persistence/compressed-url-state";
import { encodeViewCode } from "../persistence/view-code";
import { isSearchShortcut, recognizeSharedViewInput } from "./search-bar";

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

describe("isSearchShortcut", () => {
  const key = (overrides: Partial<{ key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; target: EventTarget | null }>) => ({
    key: "",
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    target: null,
    ...overrides
  });

  it("matches Ctrl+K, Meta+K (regardless of Caps Lock), and / outside editable fields", () => {
    expect(isSearchShortcut(key({ key: "k", ctrlKey: true }))).toBe(true);
    expect(isSearchShortcut(key({ key: "K", ctrlKey: true }))).toBe(true);
    expect(isSearchShortcut(key({ key: "k", metaKey: true }))).toBe(true);
    expect(isSearchShortcut(key({ key: "K", metaKey: true }))).toBe(true);
    expect(isSearchShortcut(key({ key: "/", target: { tagName: "BODY" } as unknown as EventTarget }))).toBe(true);
    expect(isSearchShortcut(key({ key: "/", target: { tagName: "BUTTON" } as unknown as EventTarget }))).toBe(true);
  });

  it("leaves Ctrl+P and Meta+P completely free for native browser Print", () => {
    expect(isSearchShortcut(key({ key: "p", ctrlKey: true }))).toBe(false);
    expect(isSearchShortcut(key({ key: "P", ctrlKey: true }))).toBe(false);
    expect(isSearchShortcut(key({ key: "p", metaKey: true }))).toBe(false);
    expect(isSearchShortcut(key({ key: "P", metaKey: true }))).toBe(false);
  });

  it("never steals / from inputs, textareas, selects, contenteditable elements, or modified chords", () => {
    expect(isSearchShortcut(key({ key: "/", target: { tagName: "INPUT" } as unknown as EventTarget }))).toBe(false);
    expect(isSearchShortcut(key({ key: "/", target: { tagName: "TEXTAREA" } as unknown as EventTarget }))).toBe(false);
    expect(isSearchShortcut(key({ key: "/", target: { tagName: "SELECT" } as unknown as EventTarget }))).toBe(false);
    expect(isSearchShortcut(key({ key: "/", target: { tagName: "DIV", isContentEditable: true } as unknown as EventTarget }))).toBe(false);
    expect(isSearchShortcut(key({ key: "/", ctrlKey: true }))).toBe(false);
    expect(isSearchShortcut(key({ key: "k", ctrlKey: true, altKey: true }))).toBe(false);
  });
});
