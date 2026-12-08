# `packages/explorer/src/client/views/forceGraphDocuments.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/forceGraphDocuments.ts`
- File Bytes: 2461
- Generated At: 2026-12-08T20:42:23.350Z

## Authored
### Purpose
Decides which documents a picture of the 3D Local Map draws at zero hops: each document one step from a sphere asked about that stands for itself, drawn as itself one step away as a lone file is, with the counts of what each standing sphere leaves out no longer counting it (`documentsBesideAsked`). Pure, so that the rule has a unit test; `forceGraphView.ts` asks it while it builds the picture's shells.

### Notes
- Written 2026-11-27 after the owner, of `types.ts` wearing its Documented rim: "no combination of 'Display' checkboxes show me any document node when I'm on that link. No idea why." ([Turn 10 of the day's record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/2026-11-27.1.record.md#turn-10); [the root's probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/documents-in-3d/README.md)). At one hop the documents were drawn and could not be seen, which the size and strength rules mend elsewhere; at zero hops, the default since that morning, none was drawn at all, since a shell holds files and never a document and nothing else stood for one ([the pictures](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Screenshots/rough-edges-3d/README.md)).
- The view names each document so drawn at rest, by the rule that names a lone file one step away at zero hops (the root's ruling the same evening, on [the builder's matched pair](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Screenshots/rough-edges-3d/README.md#the-documents-names-named-at-rest-at-zero-hops)).
- Nothing is reached through a document: the files a document cites stand two steps from what was asked about and wait for a press, as the files past a lone file do. The cells of a directory's bubble are not spheres and reach no document, since a bubble's wires bundle references and never a citation; whether a bubble asked about should carry its files' documents is left open.
- Shells of documents by directory, wired to the files they cite, were named on 2026-11-18 and are not built unless the owner asks.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The documents a picture of the 3D Local Map draws at zero hops (2026-11-27). Pure, so that a unit test can read the rule.

At zero hops in the connections layout with Group Wrappers on, what was asked about stands as itself and what is one
step away from it as a bubble for each directory, or as a lone file where a directory has only one (`shellPicture`).
A document is neither: a shell holds files and never a document. So until this rule a document one step from what was
asked about was not drawn at all, and with Show Related Docs or Show Citing Docs pressed the picture of a file drew no
document whatever its documentation (the owner, of `types.ts`, the same day: "no combination of 'Display' checkboxes
show me any document node"). Now each document one step from a sphere asked about that stands for itself is drawn as
itself one step away, as a lone file is, on the one wire from what it documents; nothing past it is reached through
it. The files a pinned directory's bubble holds are its cells, not spheres of their own, and reach no document: a
bubble's wires bundle references, never a document's citation.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `StandingPicture` {#symbol-standingpicture}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphDocuments.ts#L16)

##### `StandingPicture` — Summary
What stands of the picture: each shown sphere's hop, 0 for what was asked about, and how many of each one's connected spheres it leaves out.

#### `documentsBesideAsked` {#symbol-documentsbesideasked}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphDocuments.ts#L25)
- Parameters: `picture`: [`StandingPicture`](#symbol-standingpicture); `beside`: `ReadonlyMap`

##### `documentsBesideAsked` — Summary
The documents one step from what stands for itself at hop 0, in id order, and the counts beyond with those documents
no longer left out: each sphere standing beside one counted it once, and counts it no more.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
