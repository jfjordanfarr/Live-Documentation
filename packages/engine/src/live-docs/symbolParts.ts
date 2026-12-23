/**
 * What every reader shares when it says what a symbol is made of ({@link SymbolPart}): what a type says of the thing
 * that has it, the keys a list of alike things has between them, and an author's words cut to one paragraph.
 */
import { UNSPELLED_TYPE } from "./address";
import type { SymbolPart, TypeReference } from "./coreTypes";

/** What a type says of the thing that has it. */
export type PartShape = Pick<SymbolPart, "type" | "many" | "optional" | "references" | "parts">;

/** A type to show, or nothing where a reader had to write {@link UNSPELLED_TYPE} for some of it: a mark is not a name. */
export function spelled(type: string): Pick<PartShape, "type"> {
  return type.split(/[^\p{ID_Continue}$]+/u).includes(UNSPELLED_TYPE) ? {} : { type };
}

/** A shape, marked as one the source lets be left out where it does. */
export function optionally(optional: boolean, shape: PartShape): PartShape {
  return optional ? { ...shape, optional: true } : shape;
}

/**
 * What a list of alike things has between them: each name any of the lists has, in the order first met. One that some
 * lack may be left out, as may one that some hold empty (`null`); one they hold in different kinds has each kind.
 */
export function unionOfParts(lists: readonly SymbolPart[][]): SymbolPart[] {
  const met = new Map<string, SymbolPart[]>();
  for (const list of lists) {
    for (const part of list) {
      const known = met.get(part.name);
      if (known) known.push(part);
      else met.set(part.name, [part]);
    }
  }
  return [...met.values()].map((parts) => {
    const { type: _type, many: _many, optional: _optional, parts: _parts, ...first } = parts[0];
    // One that says nothing of its kind held `null`: only that it may be empty is learned from it.
    const speaking = parts.filter((part) => part.type !== undefined || part.many || part.parts);
    // An empty list says that there can be many and not of what.
    const typed = speaking.filter((part) => part.type !== undefined);
    // An object with nothing in it lacks every key the others have.
    const inner = speaking.flatMap((part) => (part.parts ? [part.parts] : part.type === "{}" ? [[]] : []));
    const held = unionOfParts(inner);
    return {
      ...first,
      ...(typed.length > 0 ? { type: unionOfTypes(typed.map((part) => part.type!)) } : {}),
      ...(speaking.length > 0 && speaking.every((part) => part.many) ? { many: true } : {}),
      ...(parts.length < lists.length || parts.some((part) => part.optional) ? { optional: true } : {}),
      ...(held.length > 0 ? { parts: held } : {})
    };
  });
}

/** Several kinds as one: each once, in the order first met (`number|string`). */
export function unionOfTypes(types: readonly string[]): string {
  return [...new Set(types)].join("|");
}

/** The kind of a list whose entries are of this kind. */
export function listOfType(type: string): string {
  return type.includes("|") ? `(${type})[]` : `${type}[]`;
}

/** The first paragraph of an author's words, on one line. */
export function paragraph(words: string | undefined): Pick<SymbolPart, "summary"> {
  const first = words?.trim().split(/\n\s*\n/u)[0]?.replace(/\{@link(?:code|plain)?\s+([^}|\s]+)(?:[\s|]+([^}]+))?\}/gu, (_, target: string, label?: string) => label?.trim() || target).replace(/\s+/gu, " ").trim();
  return first ? { summary: first } : {};
}

/** Parts with the names in their types resolved by `bind`, all the way down. */
export function withReferences(parts: readonly SymbolPart[], bind: (references: TypeReference[]) => TypeReference[] | undefined): SymbolPart[] {
  return parts.map(({ references, parts: inner, ...part }) => {
    const bound = references && bind(references);
    return { ...part, ...(bound ? { references: bound } : {}), ...(inner ? { parts: withReferences(inner, bind) } : {}) };
  });
}
