/**
 * What the keys of a JSON document hold: each key's kind of value and the keys under it, so that a reader can open a
 * settings file or a data file down to its last plain entry. A value itself is never kept: it may be a secret, and a
 * scan travels.
 */
import type { SymbolPart } from "../coreTypes";
import { listOfType, unionOfParts, type PartShape } from "../symbolParts";

/** The address of a key in its document, joined the way `IConfiguration` addresses a nested setting (`Hangfire:Queue`). Beneath an empty key the path still names it: `{"": {"a": 1}}` has the paths "" and ":a", apart from a key "a". */
export function keyPathOf(prefix: string | undefined, key: string): string {
  return prefix === undefined ? key : `${prefix}:${key}`;
}

/** What a value says of the key that has it. The keys of an object in it are listed whole. */
export function shapeOfJson(value: unknown): PartShape {
  if (value === null) return { optional: true };
  if (Array.isArray(value)) return shapeOfList(value);
  if (typeof value === "object") {
    const parts = Object.entries(value as Record<string, unknown>).map(([key, child]): SymbolPart => ({ name: key, ...shapeOfJson(child) }));
    return { type: "{}", ...(parts.length > 0 ? { parts } : {}) };
  }
  return { type: typeof value };
}

/** A list: the kinds its entries are; for a list of objects, the keys any of them has. */
function shapeOfList(list: readonly unknown[]): PartShape {
  const each = unionOfParts(list.map((entry) => [{ name: "", ...shapeOfJson(entry) }]))[0];
  return { ...(each?.type !== undefined ? { type: listOfType(each.type) } : {}), many: true, ...(each?.parts ? { parts: each.parts } : {}) };
}

/**
 * The parts of the symbol a key is. An object's keys are symbols themselves, so each is named here with its kind and
 * its own symbol says what is under it; a key at the document's top, which nothing holds, says its own kind.
 */
export function partsOfKey(value: unknown, keyPath: string, top: boolean): SymbolPart[] | undefined {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const parts = Object.entries(value as Record<string, unknown>).map(([key, child]): SymbolPart => {
      const { parts: inner, ...shape } = shapeOfJson(child);
      return { name: key, ...shape, ...(inner && shape.many ? { parts: inner } : {}), symbol: { name: keyPathOf(keyPath, key) } };
    });
    if (parts.length > 0) return parts;
  }
  return top ? [{ name: "", ...shapeOfJson(value) }] : undefined;
}
