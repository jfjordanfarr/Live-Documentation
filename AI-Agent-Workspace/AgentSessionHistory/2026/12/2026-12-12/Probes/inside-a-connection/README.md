# Finding a reference inside a connection

[Open the frozen experiment](index.html) or run `node AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/inside-a-connection/portable.mjs` from the repository root and open `dist/inside-a-connection.html`. These are file references in one snapshot. The repository example uses the October proposed package boundaries. The 342 references are internal to Live Documentation. Their count says nothing about runtime activity.

At 1060 × 800 two independent readers started on the Explorer → Engine example, one in [Wires](wires.jsonl), the other in [Grid](grid.jsonl). Each had the picture, pointer and address with search disabled.

> I’m working on Explorer history. Which part of Engine do those files use the most, and how many references is that? Can you give me a concrete use of a type there including a parameter name? Is there anything outside Engine history those files depend on as well?

Both found 90 of the 98 references in Engine history and gave `historicalOrigin(sequence: TimelineInput, …)`. Wires took seven clicks and a hover including a mistaken visit to worldMap. Grid took six clicks and a scroll and the visitor accounted for the other eight references. Each log includes the opening look. No one was asked for a preference. One trip per view cannot rank them.

[The owner's experience](../../2026-12-12.1.record.md#turn-14) was disorientation with Grid as existing elements disappeared on each change. None of these arrangements shipped. The live map keeps the files in place when a wire is inspected and allows a particular use on the wire to be followed. See also [the September problem](../../../../09/2026-09-30/2026-09-30.2.record.md#L1919) and [the October comparison](../../../../10/2026-10-01/2026-10-01.1.record.md#L694).

`cases.js` holds the observations used here. `cases.cjs` is the original extractor for a static build at `8f71b3acb`. Running it against the new repository board would remove the package examples.
