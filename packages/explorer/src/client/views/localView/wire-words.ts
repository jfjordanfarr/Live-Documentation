/**
 * What a 2D wire says when it is asked (the Wire Answers trial, 2026-11-21, after strangers' top-ranked stumble, which
 * way a line runs): one sentence with the file that uses as its subject, "`PaymentService.cs` uses
 * `PaymentsContext.cs`", then what is used, a few of the symbols' names and a count of the rest, and how many references
 * the wire carries. A bundle's shared run, the wires of one offering pin that pass a column together, says the offering
 * and who uses it: "`PaymentsContext.cs` is used by `PaymentService.cs`, `Refunds.cs` +2". The only words of ours are
 * "uses", "is used by" and "references"; the rest are the scan's own names, as the cards show them. Pure: wires in,
 * words out; the page draws them (wire-answers.ts) and speaks the same sentence as the wire's name.
 *
 * @module wire-words
 */

import type { WireLine } from "@live-documentation/engine/live-docs/boardGraph";

import { referenceKey } from "../../reference";
import { disambiguateHopContexts } from "../../search/path-hops";
import type { LocalEdge, LocalViewOptions } from "./types";
import { NODE_HUB, referencesOf } from "./wire-gathering";

/** How many names a list shows before it counts the rest. */
export const NAMES_SHOWN = 3;

type FileNames = readonly { id: string; name: string }[];
const namesByPicture = new WeakMap<FileNames, ReadonlyMap<string, string>>();

/** Distinguish colliding filenames as the path strip does, once for the cards of this picture. */
export function wireNames(cards: FileNames): ReadonlyMap<string, string> {
  const known = namesByPicture.get(cards);
  if (known) return known;
  const contexts = disambiguateHopContexts(cards.map(card => card.id));
  const names = new Map<string, string>();
  for (const { id, name } of cards) {
    const path = contexts.get(id);
    names.set(id, path && path !== "/" ? `${path}/${name}` : name);
  }
  namesByPicture.set(cards, names);
  return names;
}

/** A list of names, the first few shown and the rest counted. */
export interface NameList {
  shown: string[];
  more: number;
}

/** What a wire says: its head, the files at its two ends joined by a verb, then what is used and its references. */
export interface WireWords {
  /** The file at the head of the sentence: the using file, or the offering file of a bundle's shared run. */
  subject: string;
  /** A named consuming row distinguishes a signature reference from a file import of the same target. */
  fromRow?: string;
  verb: "uses" | "is used by" | "cites";
  /** The file or files at the far end: the offering file, or the using files of a bundle's run. */
  objects: NameList;
  /** Only the named rows on the offering end. Internals can use something, never offer it. */
  used: NameList;
  /** How many references the wire carries. */
  references: number;
}

/** A missing row or a drawing's placeholder identifies no public symbol. */
function named(symbol?: string): string | undefined {
  return symbol === "__internals__" || symbol === NODE_HUB ? undefined : symbol;
}

/** The first few distinct names, in their order, and how many others there are. */
export function nameList(names: readonly string[], shown = NAMES_SHOWN): NameList {
  const distinct = [...new Set(names)];
  return { shown: distinct.slice(0, shown), more: Math.max(0, distinct.length - shown) };
}

export { referencesOf } from "./wire-gathering";

/**
 * Resolve every link under a pressed wire, including the members of a directory's pair line. Incomplete
 * evidence leaves the wire with its summary. A citation never becomes a dependency to follow.
 */
export function wireReferences(edges: readonly LocalEdge[], lookup: NonNullable<LocalViewOptions["referencesFor"]>): (readonly WireLine[])[] {
  const pairs: (readonly WireLine[])[] = [];
  const seen = new Set<string>();
  for (const edge of edges) {
    if (edge.kind === "related-doc" || edge.kind === "cited-by") return [];
    const { sourceId, targetId } = edge;
    let count = 0;
    for (const ends of edge.standsFor ?? [edge]) {
      if (ends.kind === "related-doc" || ends.kind === "cited-by") return [];
      const sourceSymbol = named(ends.sourceSymbol);
      const targetSymbol = named(ends.targetSymbol);
      if (ends.sourceSymbol === NODE_HUB || ends.targetSymbol === NODE_HUB) return [];
      const found = lookup({ sourceId, targetId, sourceSymbol, targetSymbol });
      if (!found.length || found.length !== (ends.referenceCount ?? 1)) return [];
      for (const line of found) {
        const key = referenceKey(line);
        if (line.from !== sourceId || line.to !== targetId || seen.has(key)) return [];
        seen.add(key);
      }
      count += found.length;
      pairs.push(found);
    }
    if (count !== referencesOf(edge)) return [];
  }
  return pairs;
}

/** A pair line stands for all its row pairs. The same rule applies to dependencies and citations. */
function offeringSymbols(edge: LocalEdge): string[] {
  return (edge.standsFor ?? [edge]).flatMap(link => named(link.targetSymbol) ?? []);
}

/**
 * What a wire between two files says: an ordinary reference, a pair line of an opened directory, or the overview band's
 * gathered wire, whose members are given. Every member joins the same two files, the using one `sourceId`.
 */
export function wireWords(members: readonly LocalEdge[], nameOf: (nodeId: string) => string): WireWords {
  const first = members[0];
  const isDocWire = members.every(member => member.kind === "related-doc" || member.kind === "cited-by");
  return {
    subject: nameOf(first.sourceId),
    fromRow: !isDocWire && members.length === 1 ? named(first.sourceSymbol) : undefined,
    verb: isDocWire ? "cites" : "uses",
    objects: { shown: [nameOf(first.targetId)], more: 0 },
    used: nameList(members.flatMap(offeringSymbols)),
    references: members.reduce((sum, member) => sum + referencesOf(member), 0)
  };
}

/** What a bundle's shared run says: the offering file, who uses it, and the symbols its wires carry. */
export function runWords(members: readonly LocalEdge[], nameOf: (nodeId: string) => string): WireWords {
  const first = members[0];
  return {
    subject: nameOf(first.targetId),
    verb: "is used by",
    objects: nameList(members.map(member => nameOf(member.sourceId))),
    used: nameList(members.flatMap(offeringSymbols)),
    references: members.reduce((sum, member) => sum + referencesOf(member), 0)
  };
}

/** A list as it reads: its names joined by commas, the rest counted after them. */
export function listText(list: NameList): string {
  return list.shown.join(", ") + (list.more ? ` +${list.more}` : "");
}

/** The count of references, in the one plural the product uses. */
export function referencesText(count: number): string {
  return `${count} ${count === 1 ? "reference" : "references"}`;
}

/** The using file and, where known, the particular row. */
export function subjectText(words: WireWords): string {
  return words.fromRow ? `${words.subject} · ${words.fromRow}` : words.subject;
}

/** The sentence's head: "`PaymentService.cs` uses `PaymentsContext.cs`". */
export function headText(words: WireWords): string {
  return `${subjectText(words)} ${words.verb} ${listText(words.objects)}`;
}

/** The whole sentence as one line, the wire's spoken name: the head, what is used, and the references. */
export function sentence(words: WireWords): string {
  const used = listText(words.used);
  return `${headText(words)}${used ? `: ${used}` : ""}, ${referencesText(words.references)}`;
}
