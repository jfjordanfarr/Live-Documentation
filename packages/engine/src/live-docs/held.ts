/**
 * What joins the things a person holds: given files, folders, rows and files' internals, every scanned reference
 * among them, and every reference that joins one of them to a file outside. It is the headless answer to what the
 * maps draw for a set of pins and an opened folder, so that a command and a page give one answer from one rule.
 *
 * A reference runs from the file that uses to the file it uses, and each end is a file and, where the reference
 * names one, a row of it. Whether a held thing holds an end:
 *
 * | Held | Holds |
 * | --- | --- |
 * | a file | every end in that file |
 * | a folder | every end in a file under it |
 * | a row | that row's ends, and every end of its file that names no row |
 * | a file's internals | only the ends of that file that name no row |
 *
 * The third line is the maps' rule (a reference that names no row is drawn at every pin of its file), and it carries
 * most of the answer: on this repository, 11,641 of 12,742 references between files start at no named row
 * (2026-12-16). Such an end is never moved onto the held row. It stays an end with no row, and is printed as its file.
 *
 * @module held
 */
import type { AddressedThing } from "./address";
import { fileAt, type EdgeBasis, type EdgeKind, type GraphSymbol, type LiveDocGraph } from "./graph";
import { notReadOn, type NotRead } from "./pathfind";

/** A thing that can be held and asked about: a file, a folder with its files, a row, or a file's internals. */
export type HeldThing = Extract<AddressedThing, { kind: "file" | "folder" | "row" | "internals" }>;

/**
 * One end of a reference: a file, and the row of it the reference names, when it names one this scan holds. `anchor`
 * is there only for an end that names a row the scan does not hold: it names something, so it is not what the file's
 * internals or another row of it stand for, and only the file whole holds it.
 */
export interface HeldEnd {
  path: string;
  row?: GraphSymbol;
  anchor?: string;
}

/** One scanned reference between two files, from the file that uses to the file it uses. */
export interface HeldReference {
  from: HeldEnd;
  to: HeldEnd;
  kind: EdgeKind;
  /** The name as the using file writes it. */
  label: string;
  /** The parameter that carries a `parameter` reference: what tells two references between the same rows apart. */
  parameter?: string;
  basis?: EdgeBasis;
  typeOnly?: true;
}

/** A reference with one end held, and which: the using end, or the used one. */
export interface BeyondReference extends HeldReference {
  held: "from" | "to";
}

/** The answer for a set of held things. */
export interface HeldAnswer {
  /** The things as given, in the order held. */
  things: readonly HeldThing[];
  /** Every file a held thing stands for, each once, sorted. */
  files: string[];
  /** The references with both ends held, sorted by their ends. */
  among: HeldReference[];
  /** The references with exactly one end held, sorted the same way. */
  beyond: BeyondReference[];
  /** What the scan did not read on the held files: a reference a reader could not read is in neither list. */
  notRead: NotRead;
}

/** Whether a held thing holds an end, given that the thing stands on the end's file. */
function holdsHere(thing: HeldThing, end: HeldEnd): boolean {
  switch (thing.kind) {
    case "file":
    case "folder": return true;
    case "row": return end.row === thing.row || (end.row === undefined && end.anchor === undefined);
    case "internals": return end.row === undefined && end.anchor === undefined;
  }
}

/** Whether a held thing holds an end, by the table above. */
export function holdsEnd(thing: HeldThing, end: HeldEnd): boolean {
  const stands = thing.kind === "folder" ? thing.files.includes(end.path) : thing.path === end.path;
  return stands && holdsHere(thing, end);
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

const spelled = (end: HeldEnd): string => end.row?.name ?? end.anchor ?? "";

function byEnds(a: HeldReference, b: HeldReference): number {
  return compare(a.from.path, b.from.path) || compare(spelled(a.from), spelled(b.from))
    || compare(a.to.path, b.to.path) || compare(spelled(a.to), spelled(b.to))
    || compare(a.kind, b.kind) || compare(a.label, b.label) || compare(a.parameter ?? "", b.parameter ?? "");
}

/**
 * The references among held things and beyond them.
 *
 * Reads the references of each held file and of each file that uses one, once. A reference of a file to itself is
 * none, as on the maps. A thing whose file the scan does not hold stands for nothing.
 */
export function heldAnswer(graph: LiveDocGraph, things: readonly HeldThing[]): HeldAnswer {
  const standing = new Map<string, HeldThing[]>();
  for (const thing of things) {
    for (const path of thing.kind === "folder" ? thing.files : [thing.path]) {
      if (!fileAt(graph.files, path)) continue;
      standing.set(path, [...(standing.get(path) ?? []), thing]);
    }
  }
  const holds = (end: HeldEnd): boolean => (standing.get(end.path) ?? []).some((thing) => holdsHere(thing, end));

  const rowsOf = new Map<string, Map<string, GraphSymbol>>();
  const endOf = (path: string, anchor: string | undefined): HeldEnd => {
    if (anchor === undefined) return { path };
    let rows = rowsOf.get(path);
    if (!rows) {
      rows = new Map((fileAt(graph.files, path)?.symbols ?? []).flatMap((row) => (row.slug ? [[row.slug, row] as const] : [])));
      rowsOf.set(path, rows);
    }
    const row = rows.get(anchor);
    return row ? { path, row } : { path, anchor };
  };

  // Every file whose references can touch a held one: the held files, and the files that use them.
  const users = new Set<string>(standing.keys());
  for (const path of standing.keys()) for (const user of fileAt(graph.files, path)!.inbound) users.add(user);

  const among: HeldReference[] = [];
  const beyond: BeyondReference[] = [];
  for (const user of users) {
    const file = fileAt(graph.files, user);
    if (!file) continue;
    for (const edge of file.edges) {
      if (!edge.to || edge.to === user || !fileAt(graph.files, edge.to)) continue;
      const from = endOf(user, edge.from);
      const to = endOf(edge.to, edge.toSymbol);
      const heldFrom = holds(from);
      const heldTo = holds(to);
      if (!heldFrom && !heldTo) continue;
      const reference: HeldReference = {
        from, to, kind: edge.kind, label: edge.label,
        ...(edge.parameter !== undefined ? { parameter: edge.parameter } : {}),
        ...(edge.basis ? { basis: edge.basis } : {}),
        ...(edge.typeOnly ? { typeOnly: true as const } : {})
      };
      if (heldFrom && heldTo) among.push(reference);
      else beyond.push({ ...reference, held: heldFrom ? "from" : "to" });
    }
  }
  const files = [...standing.keys()].sort(compare);
  return { things, files, among: among.sort(byEnds), beyond: beyond.sort(byEnds), notRead: notReadOn(graph, files) };
}

/** What joins one held thing to files outside the held set: the files it uses and the files that use it, each with its references. */
export interface Beyond {
  uses: Map<string, number>;
  usedBy: Map<string, number>;
}

/** For each held thing, in the order held, the outside files its references reach and the outside files that reach it. */
export function beyondByThing(answer: HeldAnswer): Beyond[] {
  return answer.things.map((thing) => {
    const uses = new Map<string, number>();
    const usedBy = new Map<string, number>();
    const under = thing.kind === "folder" ? new Set(thing.files) : undefined;
    const holds = (end: HeldEnd): boolean => (under ? under.has(end.path) : thing.path === end.path) && holdsHere(thing, end);
    for (const reference of answer.beyond) {
      if (reference.held === "from" && holds(reference.from)) uses.set(reference.to.path, (uses.get(reference.to.path) ?? 0) + 1);
      if (reference.held === "to" && holds(reference.to)) usedBy.set(reference.from.path, (usedBy.get(reference.from.path) ?? 0) + 1);
    }
    return { uses, usedBy };
  });
}
