/** What the keys of a JSON document are said to hold: kinds and keys, never a value. */
import { describe, expect, it } from "vitest";

import type { SymbolPart } from "../coreTypes";
import { partsOfKey, shapeOfJson } from "./json.parts";

function lines(parts: readonly SymbolPart[] | undefined, indent = ""): string[] {
  return (parts ?? []).flatMap((part) => [
    `${indent}${part.name}${part.optional ? "?" : ""}${part.type === undefined ? "" : `: ${part.type}`}${part.many ? " many" : ""}${part.symbol ? ` # ${part.symbol.name}` : ""}`,
    ...lines(part.parts, `${indent}  `)
  ]);
}

describe("what a JSON key holds", () => {
  it("names the keys of an object, each its own symbol, with the kind of value it holds and none of the value", () => {
    const value = { password: "hunter2", port: 8080, on: true, none: null, list: ["a", "b"], deep: { x: 1 }, empty: {}, nothing: [] };
    expect(lines(partsOfKey(value, "db", true))).toEqual([
      "password: string # db:password", "port: number # db:port", "on: boolean # db:on", "none? # db:none", "list: string[] many # db:list", "deep: {} # db:deep", "empty: {} # db:empty", "nothing many # db:nothing"
    ]);
    expect(JSON.stringify(partsOfKey(value, "db", true))).not.toMatch(/hunter2|8080/u);
  });

  it("says the kind of a key that holds a plain value only at the document's top, where nothing else says it", () => {
    expect(partsOfKey("x", "name", true)).toEqual([{ name: "", type: "string" }]);
    expect(partsOfKey("x", "a:name", false)).toBeUndefined();
  });

  it("gives a list of objects the keys any of them has, marks the ones some lack or hold empty, and names each kind where they differ", () => {
    const { parts, type, many } = shapeOfJson([
      { id: 1, name: "a", tags: ["x"], at: { lat: 1 }, when: null, odd: 1 },
      { id: 2, tags: null, at: { lat: 2, long: 3 }, when: "now", odd: "one" },
      { id: 3, name: "c", tags: [], at: { lat: 3 }, when: "then", odd: true }
    ]);
    expect({ type, many }).toEqual({ type: "{}[]", many: true });
    expect(lines(parts)).toEqual(["id: number", "name?: string", "tags?: string[] many", "at: {}", "  lat: number", "  long?: number", "when?: string", "odd: number|string|boolean"]);
  });

  it("follows lists in lists", () => {
    expect(shapeOfJson([[1, 2], [3]])).toEqual({ type: "number[][]", many: true });
    expect(shapeOfJson([1, "two", null])).toEqual({ type: "(number|string)[]", many: true });
  });
});
