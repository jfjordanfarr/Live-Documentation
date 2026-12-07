# `packages/explorer/src/client/views/localView/branches.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/views/localView/branches.test.ts`
- File Bytes: 98575
- Generated At: 2026-12-07T05:04:54.211Z

## Authored
### Purpose

Checks independent branch disclosure, induced cross-connections and dependency ranking against small graphs with known answers.

### Notes

Exercises a diamond with a cross-edge, disconnected pins, category filters, a two-file cycle with a self-reference and a three-file cycle with an outside consumer. A cycle must be broken at exactly one reference, every other reference must rank forward, and no edge may be lost. It checks preserved edges as well as retained files, so a prettier but incomplete graph fails. Three tests pin the span-minimal ranking's rules on a chain of five with extra files (2026-10-06): a file that uses only the root and serves nothing stands beside the root rather than at the far right; a pair weighs its references, and a file that costs the same in several columns takes the one with the fewest cards, the rightmost among equals; and every unconnected group ends at the last column, where a file nothing uses stands.
- A cycle's orders (2026-11-16, [Turn 5 of the November 15 record](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-5)): the ranking stands two files that use each other in the greedy order and offers the order returning the lighter direction, which stands when given, a pair line counting its links; a ring of three is offered the orders between the greedy one and the one returning its lightest reference; an order of other files stands the greedy order; a tie offers only the greedy order and one more reference makes the other order the fewest-returns one; the offer and the standing order are the same whatever order files and references arrive in, and references inside no cycle leave a cycle's key and offer as they were. Which order stands is the continuing search's to judge ([cycle-trials.test.ts](cycle-trials.test.ts.mdmd.md)).
- The membrane depth (2026-10-07): the common directory of a set of directories, a directory cut to the levels below the root at each depth, and the exploration's directories at depth null, 1 and 0 on four files in three nested directories.
- The center's disclosure (2026-10-15, [Turn 10](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-14/2026-10-14.1.record.md#turn-10)): with a pin elsewhere and none of its own, the center's dependents stay in the picture; narrowed to a symbol nothing references, they go, while a file whose reference to the center names no symbol stays, the file-level rule.
- Directories (2026-10-08): the directory index; members, boxes and counts around pinned files; a subdirectory opened in place; entry by directory with a null center; and `placeMembers`' grid rule with its anchors and appended columns.
- A symbol pin's partners in its own file (2026-11-03, [the owner's question](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-02/2026-11-02.1.record.md#turn-14)): a file whose symbols name one another only by unresolved type names, so that the references are self-loops and never links. Pinning the middle symbol discloses what it uses and what uses it; pinning the user or the used discloses that one partner and not the second hop; a row disclosed by a link from another file discloses none of its file's partners; and the subject's own symbol pin names its partners as relevant, which is what keeps them from being muted on its card. The disclosures fail without the rule, and the two negative tests fail when partners are taken from every relevant row rather than from the pinned ones.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`document.LiveDoc`](../../../../../engine/src/live-docs/document.ts.mdmd.md#symbol-livedoc) (type-only)
- [`document.parseLiveDoc`](../../../../../engine/src/live-docs/document.ts.mdmd.md#symbol-parselivedoc)
- [`document.renderLiveDoc`](../../../../../engine/src/live-docs/document.ts.mdmd.md#symbol-renderlivedoc)
- [`graph.deriveLiveDocGraph`](../../../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-derivelivedocgraph)
- [`graph-helpers.withRelatedDocuments`](../../graph-helpers.ts.mdmd.md#symbol-withrelateddocuments)
- [`types.fileAllowedByFilters`](../../types.ts.mdmd.md#symbol-fileallowedbyfilters)
- [`branches.UNSUPPORTED_KIND`](./branches.ts.mdmd.md#symbol-unsupported_kind)
- [`branches.arrangeExploration`](./branches.ts.mdmd.md#symbol-arrangeexploration)
- [`branches.buildBranches`](./branches.ts.mdmd.md#symbol-buildbranches)
- [`branches.commonDirectory`](./branches.ts.mdmd.md#symbol-commondirectory)
- [`branches.directoryIndex`](./branches.ts.mdmd.md#symbol-directoryindex)
- [`branches.edgeKey`](./branches.ts.mdmd.md#symbol-edgekey)
- [`branches.exploreBranches`](./branches.ts.mdmd.md#symbol-explorebranches)
- [`branches.isClosedDirectory`](./branches.ts.mdmd.md#symbol-iscloseddirectory)
- [`branches.isRootUnsupported`](./branches.ts.mdmd.md#symbol-isrootunsupported)
- [`branches.membraneDirectory`](./branches.ts.mdmd.md#symbol-membranedirectory)
- [`branches.orderExploration`](./branches.ts.mdmd.md#symbol-orderexploration)
- [`branches.placeMembers`](./branches.ts.mdmd.md#symbol-placemembers)
- [`branches.rankBranches`](./branches.ts.mdmd.md#symbol-rankbranches)
- [`types.LocalEdge`](./types.ts.mdmd.md#symbol-localedge) (type-only)
- [`pin-state.EMPTY_PIN_SET`](../pin-state.ts.mdmd.md#symbol-empty_pin_set)
- [`pin-state.addPin`](../pin-state.ts.mdmd.md#symbol-addpin)
- [`pin-state.getVisibleConnections`](../pin-state.ts.mdmd.md#symbol-getvisibleconnections)
- [`pin-state.removePin`](../pin-state.ts.mdmd.md#symbol-removepin)
- [`pin-state.retainFile`](../pin-state.ts.mdmd.md#symbol-retainfile)
- [`graph.explorerGraphOf`](../../../shared/graph.ts.mdmd.md#symbol-explorergraphof)
- [`types.ExplorerGraphPayload`](../../../shared/types.ts.mdmd.md#symbol-explorergraphpayload) (type-only)
- [`types.ExplorerNodePayload`](../../../shared/types.ts.mdmd.md#symbol-explorernodepayload) (type-only)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
