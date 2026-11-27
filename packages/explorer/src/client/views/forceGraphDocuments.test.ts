import { describe, expect, it } from "vitest";

import { documentsBesideAsked } from "./forceGraphDocuments";

const isDocument = (id: string): boolean => id.startsWith("related:");

/** Each node's neighbours, both ways, from pairs. */
const besideOf = (pairs: ReadonlyArray<readonly [string, string]>): Map<string, Set<string>> => {
  const beside = new Map<string, Set<string>>();
  for (const [a, b] of pairs) {
    if (!beside.has(a)) beside.set(a, new Set());
    if (!beside.has(b)) beside.set(b, new Set());
    beside.get(a)!.add(b);
    beside.get(b)!.add(a);
  }
  return beside;
};

describe("the documents drawn at zero hops", () => {
  // types.ts was asked about; lone.ts stands one step away as a lone file; the documents cite them or are cited by them.
  const beside = besideOf([
    ["types.ts", "related:decisions.md"], ["types.ts", "related:explorer.md"], ["types.ts", "lone.ts"],
    ["lone.ts", "related:lone-notes.md"], ["related:explorer.md", "lone.ts"], ["related:explorer.md", "far.ts"]
  ]);
  const hops = new Map([["types.ts", 0], ["lone.ts", 1]]);
  // What the shells left out of each: types.ts its two documents; lone.ts its own and explorer.md.
  const beyond = new Map([["types.ts", 2], ["lone.ts", 2]]);

  it("are the documents one step from what stands at hop 0, in id order, and none one step from what stands one step away", () => {
    expect(documentsBesideAsked({ hops, beyond }, beside, isDocument).documents).toEqual(["related:decisions.md", "related:explorer.md"]);
  });

  it("are no longer counted as left out by any sphere standing beside them, and a count that reaches nothing goes", () => {
    const { beyond: after } = documentsBesideAsked({ hops, beyond }, beside, isDocument);
    expect([...after]).toEqual([["lone.ts", 1]]);
    // The counts given are not changed.
    expect([...beyond]).toEqual([["types.ts", 2], ["lone.ts", 2]]);
  });

  it("never brings a file, nor a document that already stands, nor anything beside a cell of a directory's bubble, which stands at no hop", () => {
    const standing = new Map([["types.ts", 0], ["related:decisions.md", 1]]);
    expect(documentsBesideAsked({ hops: standing, beyond: new Map() }, beside, isDocument).documents).toEqual(["related:explorer.md"]);
    // A bubble's cells are taken out of the hops before the documents are reckoned: nothing is asked about as a sphere.
    expect(documentsBesideAsked({ hops: new Map([["lone.ts", 1]]), beyond: new Map() }, beside, isDocument).documents).toEqual([]);
  });

  it("brings none where what was asked about has no document", () => {
    expect(documentsBesideAsked({ hops: new Map([["far.ts", 0]]), beyond: new Map([["far.ts", 1]]) }, besideOf([["far.ts", "near.ts"]]), isDocument))
      .toEqual({ documents: [], beyond: new Map([["far.ts", 1]]) });
  });
});
