/**
 * The documents a picture of the 3D Local Map draws at zero hops (2026-11-27). Pure, so that a unit test can read the rule.
 *
 * At zero hops in the connections layout with Group Wrappers on, what was asked about stands as itself and what is one
 * step away from it as a bubble for each directory, or as a lone file where a directory has only one (`shellPicture`).
 * A document is neither: a shell holds files and never a document. So until this rule a document one step from what was
 * asked about was not drawn at all, and with Show Related Docs or Show Citing Docs pressed the picture of a file drew no
 * document whatever its documentation (the owner, of `types.ts`, the same day: "no combination of 'Display' checkboxes
 * show me any document node"). Now each document one step from a sphere asked about that stands for itself is drawn as
 * itself one step away, as a lone file is, on the one wire from what it documents; nothing past it is reached through
 * it. The files a pinned directory's bubble holds are its cells, not spheres of their own, and reach no document: a
 * bubble's wires bundle references, never a document's citation.
 */

/** What stands of the picture: each shown sphere's hop, 0 for what was asked about, and how many of each one's connected spheres it leaves out. */
export interface StandingPicture {
  hops: ReadonlyMap<string, number>;
  beyond: ReadonlyMap<string, number>;
}

/**
 * The documents one step from what stands for itself at hop 0, in id order, and the counts beyond with those documents
 * no longer left out: each sphere standing beside one counted it once, and counts it no more.
 */
export function documentsBesideAsked(picture: StandingPicture, beside: ReadonlyMap<string, ReadonlySet<string>>,
  isDocument: (id: string) => boolean): { documents: string[]; beyond: Map<string, number> } {
  const documents = new Set<string>();
  for (const [id, hop] of picture.hops) {
    if (hop !== 0) continue;
    for (const neighbour of beside.get(id) ?? []) if (isDocument(neighbour) && !picture.hops.has(neighbour)) documents.add(neighbour);
  }
  const beyond = new Map(picture.beyond);
  for (const document of documents) for (const neighbour of beside.get(document) ?? []) {
    const count = beyond.get(neighbour);
    if (count === undefined) continue;
    if (count > 1) beyond.set(neighbour, count - 1); else beyond.delete(neighbour);
  }
  return { documents: [...documents].sort(), beyond };
}
