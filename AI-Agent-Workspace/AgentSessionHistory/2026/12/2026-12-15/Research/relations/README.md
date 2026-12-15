# What survives if we cut this wire?

**After trying both experiments**, the owner found the Internals expansion too easy to confuse with the existing symbol pills and the comparison matrix hard to learn across systems. [Where the map stops](../boundary/README.md) supersedes the card proposal below. Keep the measurements for reasoning about connections and positioning files.

[Separate branch and the alternatives](../../Probes/threshold/README.md) · [Unification across the project](../unification/README.md) · [The owner's choice and questions](../../2026-12-15.1.record.md#L2381) · [Deployment settings](../../2026-12-15.1.record.md#L2438)

The owner preferred the separate branch. The earlier reservation was visual. In the [five-file picture](../../Probes/threshold/branch-crossing.jpg) two bright strokes leave the same square and one crosses a neighbouring wire. I could count two users by mistake. No user test showed that people actually did. The competing [pane on the wire](../../Probes/threshold/PostWire-flat.jpg) made one opening look like part of one user's wire. It has nowhere to sit after that wire goes away.

![In the earlier study the short branch ends in glass. Only the ordinary wire reaches a second file.](../../Probes/threshold/Post-flat.jpg)

The [December 6, 2025 test](../../../../../2025/12/2025-12-06/2025-12-06.1.md#L3424) was to imagine the edit that severs a connection and ask what it changes. We made those edits to temporary copies of the [payments example](../../../../../../../tests/integration/programs/csharp/estate/README.md). These are scan results, with no application or service running.

| Change | POST declarations in Gateway | Matched client files in Portal | Matched Gateway files | References on the POST road |
| --- | ---: | ---: | ---: | ---: |
| Original | 1 | 1 | 1 | 1 |
| Remove the POST use from the client | 1 | 0 | 0 | 0 |
| Add a second client file | 1 | 2 | 1 | 2 |
| Add a second controller serving the same operation | 2 | 1 | 2 | 2 |

The two rows with 2 references have **one named opening** apiece. One has two users. The other has two possible implementations. Neither count measures requests. The GET reference and Post's parameter reference still resolve in all four copies. The [board join](../../../../../../../packages/engine/src/live-docs/boardGraph.ts#L258) retains the uncalled declaration. The [wall](../../../../../../../packages/explorer/src/client/views/worldMap/controller.ts#L744-L783) can omit the square of an uncalled opening backed by a file. Drawing it remains [open for a World Map pass](../../2026-12-15.1.record.md#L162-L165).

## What the client knows without an address

[GatewayClient.cs](../../../../../../../tests/integration/programs/csharp/estate/Portal/Services/GatewayClient.cs#L19-L26) combines a base supplied at construction with a relative path. [Portal's controller](../../../../../../../tests/integration/programs/csharp/estate/Portal/Controllers/PaymentsController.cs#L12-L22) passes a [setting](../../../../../../../tests/integration/programs/csharp/estate/Portal/App_Code/Globals.cs#L11-L14) from [Web.config](../../../../../../../tests/integration/programs/csharp/estate/Portal/Web.config#L4). The [browser script](../../../../../../../tests/integration/programs/csharp/estate/Portal/Scripts/portal.js#L10-L23) also reads a Gateway value. Neither of its two fetches uses that value. Both are relative to the page. Proximity to a setting is insufficient.

The [C# reader](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L2355-L2363) takes just the second argument of `new Uri(baseUrl, relative)`. It [looks for the method and path](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L4358-L4376) and [prefers another project](../../../../../../../packages/engine/src/live-docs/openings.ts#L273-L288). We checked that distinction in [eleven fresh scans](sever.json) using the files tracked by Git. The original four [reference keys](../navigation/connections.json) work in the control.

| Change in the fixture | What the scan connects to the C# POST |
| --- | --- |
| Change the configuration host from `gateway.cloud.example` to `partner.cloud.example` | Gateway. All 7,455 bytes of the two scans are identical. |
| Omit the key, leaving the lookup in place | Gateway. The missing input is a control, with no assumption that this version can run. |
| Supply the value from an environment variable instead | Gateway. The reader never needs its value to extract the request. |
| Put an absolute partner URL in the request | Still Gateway. An absolute host excludes the home project here. It does not establish which outside project owns the host. |
| Move only Gateway's handler to `api/payments-v2` | The original request now links to Portal's own POST. The client still takes Gateway's base. The same fallback occurs with the environment lookup. |
| Move both matching handlers away | The unmatched request survives as a name, with the browser script and C# client both listed. |

The move reproduces the risk documented in the [October 9 two-scan study](../../../../10/2026-10-09/Probes/two-scans.md#L47-L48) by a different edit. The [owner's counterexample](../../../../10/2026-10-09/2026-10-09.1.record.md#L618-L620) matters. A client library really can ship beside its API. Banning local matches would sacrifice that case. The [presumption in the spec](../../../../../../../docs/architecture/openings.md#L50) and its [test](../../../../../../../packages/engine/src/live-docs/openings.test.ts#L74-L79) still apply. The code shows intended construction, with no evidence of the deployed destination or any proxy rules.

## What a person can contribute

In the environment example we added the following single line in memory under the existing board's Connections heading.

```markdown
- `portal` to `gateway.POST api/payments`
```

The [join](../../../../../../../packages/engine/src/live-docs/boardGraph.ts#L222-L238) returned two records. One is the scanned route match with a file reference. The other is the author's statement with zero file references. This is already enough to express intent without a URL. It neither picks a particular client inside Portal nor rules out a second implementation.

- [October 16, 2025](../../../../../2025/10/2025-10-16/2025-10-16.md#L1-L5) originally meant surfacing possibly relevant neighbouring files in the IDE. The early [override](../../../../../2025/10/2025-10-16/2025-10-16.md#L2799-L2805) stored a reason and defaulted confidence to one in `6bccf94be`. That store and diagnostics were retired in `0d89e8579` and `6348820ca`.
- [Tracing a WebForms value locally](../../../../../2025/11/2025-11-17/2025-11-17.md#L493-L495) and [limiting what a colleague receives](../../../../09/2026-09-27/2026-09-27.1.md#L1539-L1543) are compatible. A checked-in setting may differ from the deployed one.
- [October 9, 2026](../../../../10/2026-10-09/2026-10-09.1.record.md#L735-L739) already described following the symbol even when a vault supplies the value, naming the destination a level up and travelling through the newly identified door. [Disabled pipelines](../../../../10/2026-10-09/2026-10-09.1.record.md#L462-L474) explain why the author may know more.
- [November 21](../../../../11/2026-11-21/2026-11-21.1.record.md#L3151) asked for completion and suggestions where false matches are common. [December 4](../../../2026-12-04/2026-12-04.1.record.md#L53) considered confirmation. The [one-of-several trial](../../../2026-12-04/Screenshots/one-of-these/README.md) [confused the owner](../../../2026-12-04/2026-12-04.1.record.md#L2496-L2498), who suggested the Knowledge Center for attention items. [December 6](../../../2026-12-06/2026-12-06.1.record.md#L762) asked for copyable questions for an agent. [December 11](../../../2026-12-11/2026-12-11.1.record.md#L976) recalled how well a manually authored map worked. [December 13](../../../2026-12-13/2026-12-13.1.record.md#L2952-L2958) welcomed stopping at the system alone.

**Proposal.** Ask in the context of authoring a particular deployment. “Which system supplies this client's payment service here?” Offer the supporting evidence, a system, a more precise operation if known, another answer or leaving it open. A pin is exploration. Accepting an answer writes a reversible author statement. Rejecting a candidate should leave the local request intact. An author can name a system the scanner has never seen. A pasted summary for an agent can identify the client and route without a settings value. A generic reader mistake belongs in the reader.

A persistent choice needs to identify the use even when the destination changes. The current [reference key](../../../../../../../packages/explorer/src/client/reference.ts#L13-L16) includes the destination. The C# reader can [combine identical target names](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L4350-L4356). A future choice for one client would need the board, source, request and evidence about which client or symbolic input was used. A setting may vary by instance. Only apply an answer across several operations if they demonstrably share that input and the author meant that scope. Today's board has no such binding.

## A badge should explain the selected wire

| Date | What the record supports |
| --- | --- |
| [October 24, 2025](../../../../../2025/10/2025-10-24/2025-10-24.md#L621-L629) | A much earlier graph already named dependencies, implementations, documentation and references. Those were artifact relations. |
| [December 5](../../../../../2025/12/2025-12-05/2025-12-05.md#L260) | The idea was to follow a type to its defining document. The owner asked about [cross-language limits](../../../../../2025/12/2025-12-05/2025-12-05.md#L435) and [reading without rebuilding the map](../../../../../2025/12/2025-12-05/2025-12-05.md#L1813). Copilot [proposed a badge](../../../../../2025/12/2025-12-05/2025-12-05.md#L733-L744). The [Git replay](../../../../../2025/12/Summarized/2025-12-05.SUMMARIZED.md#L128-L138) found 122 good anchor destinations, zero target file IDs in Explorer. The owner [noticed](../../../../../2025/12/2025-12-06/2025-12-06.1.md#L1462). |
| [December 6](../../../../../2025/12/2025-12-06/2025-12-06.1.md#L2853) to [December 8](../../../../../2025/12/2025-12-08/2025-12-08.1.md#L862) | The owner wanted lines as well as badges, then kept relationship distinctions on badges after [coloured lines interfered with self-connections](../../../../../2025/12/2025-12-07/2025-12-07.3.md#L336). [Pinning and opening a type](../../../../../2025/12/2025-12-18/2025-12-18.2.md#L1921-L1927) are separate gestures. |
| [January 27, 2026](../../../../01/2026-01-27/2026-01-27.1.md#L3602) and [January 28](../../../../01/2026-01-28/2026-01-28.1.md#L2396) | Design to the detail the reader actually has. Some precise symbol links already existed. |
| [March 27](../../../../03/2026-03-27/2026-03-27.1.md#L2385) and [March 28](../../../../03/2026-03-28/2026-03-28.1.md#L273) | The checkbox was unnecessary. The badges were still wanted on the Membrane Map. |
| [October 31](../../../../10/2026-10-31/2026-10-31.1.record.md#L24) to [November 16](../../../../11/2026-11-16/Probes/colour-pass/inventory.md#L142-L151) | The owner withdrew directional colours on the mass of 3D lines. The inventory still records separate colours on inheritance and implementation badges. Both are now neutral. |

Git landmarks for rechecking are `9422867e4`, `b98739621` and `7db62b9f9` for extraction, links and presentation, `98dd3896e` for resolving them, `ddc280ba5` for removing the line colours, `da151a49b` for Membrane Map badges, `708f0cfa3` for reading apart from pinning and `1c1ab4f80` for Mirror.

The [current scan](../../../../../../../packages/stored-form/src/storedForm.ts#L1735-L1755) distinguishes import, re-export, parameter, return, extends, implements and constraint. Type-only imports and the basis in a contract or configuration are separate attributes. The [card](../../../../../../../packages/explorer/src/client/views/localView/card-factory.ts#L1808-L1876) groups four kinds by symbol. Its two tiny arrows on Post describe signature types. They say nothing about an HTTP response. The [panel](../../../../../../../packages/explorer/src/client/panels/reference-pair.ts#L19-L22) shows the basis if one is present. There is no general call kind.

![ServedDoor extends Door. The strip still says uses.](Extends.png)

[ServedDoor extends Door](../../../../../../../packages/engine/src/live-docs/boardGraph.ts#L99). In that same file [one function is passed to flatMap](../../../../../../../packages/engine/src/live-docs/boardGraph.ts#L314) and [another is invoked](../../../../../../../packages/engine/src/live-docs/boardGraph.ts#L325). Both functions come from the same provider and both edges say import. A single file pair cannot wear one exclusive verb.

![A path explicitly ends at WorkspaceTestIndex in coreTypes.ts](Parameters.png)

![The parameter badge opens liveDocumentationConfig.ts while the selected path still names WorkspaceTestIndex](Parameters-opened.png)

[Browser result](checked.json) for [resolveArchetype](../../../../../../../packages/engine/src/live-docs/archetype.ts#L232-L238). The tooltip lists both parameter types. The accessible name and click select the first resolved file, even while following the other one. This is a choice between known references. No author confirmation is needed.

| Saved input | Badge groups with a resolved file | Groups with several resolved files | Mixed kinds among links carrying several references |
| --- | ---: | ---: | ---: |
| Repository, 2,016 files | 856 | 104 | 36 of 59 |
| DNN Platform, 10,854 | 9,127 | 1,256 | 114 of 178 |
| WebsitePanel Trunk, 3,965 | 5,545 | 82 | 37 of 39 |

[Measured before filters and folding](findings.json), once per symbol and role. These counts describe possible choices in the payload. They cannot measure user confusion or scanner accuracy. A single group can also have multiple targets in the same file.

Two reasons to test before amplifying a verb. DNN's `PortalAliasInfo` appears as an implemented interface even though it is an argument of `IDictionary`. WebsitePanel's `IIs60` is a base class. Its initial letters [trigger an interface guess](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L1782-L1790). Both reproduced with the current adapter on just the source pair. TypeScript [reads the keyword](../../../../../../../packages/engine/src/live-docs/symbolExtraction.ts#L697-L705). [Go](../../../../../../../packages/engine/src/live-docs/adapters/go.ts#L202-L227), [Rust](../../../../../../../packages/engine/src/live-docs/adapters/rust.ts#L294-L296) and [Ruby](../../../../../../../packages/engine/src/live-docs/adapters/ruby.ts#L197-L206) further complicate a universal translation of these labels into an English sentence.

## Why the boundary is a useful first view

The [October 2025 aim](../../../../../2025/10/2025-10-16/2025-10-16.md#L1-L11) was to discover what else a change might disturb. [October 26](../../../../../2025/10/2025-10-26/2025-10-26.md#L4522) restricted documentation coverage to the public interface. [November 8](../../../../../2025/11/2025-11-08/2025-11-08.md#L326-L330) deliberately kept two lists. One listed everything another file could use. The other listed direct interactions, including inheritance and function calls. The [January 28 clarification](../../../../01/2026-01-28/2026-01-28.1.md#L2566-L2568) counts a name accessible only to neighbouring files in the same Go package. The file boundary matters more than a language's spelling of public.

That solves two problems with the alternatives. A file alone loses which operation changed. A list of everything inside makes each helper refactor part of the interface a neighbour must understand. The public view still shows an offering when the consumer is outside the scan. The owner also [wanted field-level payment traces](../../../../02/2026-02-24/2026-02-24.1.md#L2735-L2739). A rule for what to publish on a card leaves room for deeper analysis.

- [December 5, 2025](../../../../../2025/12/2025-12-05/2025-12-05.md#L3553-L3555) proposed a special slot for private uses. The [name](../../../../../2025/12/2025-12-05/2025-12-05.md#L3691) avoided promising a security boundary. The owner wanted [connections rerouted there](../../../../../2025/12/2025-12-05/2025-12-05.md#L3744). [December 16](../../../../../2025/12/2025-12-16/2025-12-16.1.md#L2244-L2246) rejected measuring private consumption from that slot. Missing public links also land there.
- [December 3, 2026](../../../2026-12-03/2026-12-03.1.record.md#L2373-L2386) accepted a narrower rule after many ways to break guesses through helpers in SQL use. The [December 6 IDE idea](../../../2026-12-06/2026-12-06.1.record.md#L783-L805) left the precise gesture open. [December 10](../../../2026-12-10/2026-12-10.1.record.md#L606-L608) rejected unbounded inline expansion even for public detail. On [December 13](../../../2026-12-13/2026-12-13.1.record.md#L1586) lifting the [cover](../../../2026-12-13/Probes/reverse/README.md) made self-links legible at the cost of the distinctive wrap around the card. Those pictures showed type references, with no private method extraction.

On a fresh repository scan [1,104 TS and TSX files](scale.json) including tests had 4,185 published rows, 56,976 variable declarations, 25,591 arrow functions and 172,347 call expressions. These syntax categories can overlap. They are neither a symbol total nor distinct neighbours. One file, forceGraphView.ts, had eight published rows and 2,343 call expressions. That is the cost in things to sift through if every occurrence gets equal prominence. No performance or memory claim follows from these counts.

The C# reader [already walks method bodies](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L2148-L2175). It conditions the named caller on publication. In the [December 13 measurement](../../../2026-12-13/Research/csharp-members/README.md#L31-L68), Roslyn found 403 distinct directly bound method-to-static-property pairs across eShop and Subtext. The scan kept 263 exactly. All 140 missing callers were private, accounting for 159 individual reads. The file neighbourhood did not change. This is a narrow, independently checkable place to start.

### What we can see inside

[Tree-sitter through the current C# WASM grammar](internals.json) found 38 invocation expressions and 21 method declarations, two explicitly private, in 21 sample files verified against the compiler fixture hashes. [PostPaymentAsync](../../../../../../../tests/integration/programs/csharp/estate/Portal/Services/GatewayClient.cs#L24-L28) already has a public row. Its body contains the POST. The scan retained no calling row for that reference. In contrast, [PaymentHub.Forward](../../../../../../../tests/integration/programs/csharp/estate/Hub/PaymentHub.cs#L16-L29) is private and chooses the endpoint through ServiceRouting.EndpointNameFor. Roslyn and SCIP identify the latter member, the scan names its class. The callback inside a method may run later, or never. Containment tells us where to look. Resolving a name and knowing what executed are different questions.

For TypeScript the [reader uses the TypeScript parser](../../../../../../../packages/engine/src/live-docs/tsFileFacts.ts#L54-L63). We kept the import, base class, names and file lengths fixed while changing one expression between calling a method, reading it as a value and doing neither. [All three entire scans](call.json) were identical, 527 bytes each. A click in Explorer cannot recover that distinction. A [separate check](deep.json) added two harder cases and resolved the declarations with TypeScript. The compiler is an [independent check here](../../../../09/2026-09-26/2026-09-26.1.md#L848-L852). It would be a separate decision to require it in a shipped reader.

![A method reaches an external declaration through a private helper](inside3.png)

![The same spelling resolves to a local object. Only the import and inheritance cross the gap.](inside4.png)

These are purpose-drawn study cards. The small verbs are selectable probes of the evidence. The checker works on the synthetic specimens only. The HTML carries structured facts, no source bodies. This is not a new general extractor. A wide view works best, as the two cards scroll horizontally on a phone.

**Earlier proposal, since set aside.** Let a selected reference reveal its nearest supported owner without recentering the board. If an existing public row owns it, land there. If a private helper explains the crossing, expose that short chain inside the card while leaving its self-connection visible. Leave a truly file-level use at file scope. Sharing a name for an internal helper is a separate disclosure choice even without a source body. Keep the same facts available to the CLI. Recheck against direct reads, shadowing, callbacks, folded rows and print before any general rule.

## Resemblance and a connection answer different questions

The [December 14 idea](../../../2026-12-14/2026-12-14.1.record.md#L453-L508) was to compare diverged versions without Git and reuse the motion of a history step. The team proposed identifiers, text fingerprints and corresponding neighbours. This test measures a smaller question using only the ordered public surface.

![Two matrices showing ordered matches and hand-checked remote links on the same seven pieces](Alignment1366.png)

[Method](align.mts) and [all pairs](alignment.json). For every pair of files the [History list comparison](../../../../../../../packages/engine/src/live-docs/history/rows.ts#L216-L246) keeps the longest sequence of equal symbol kinds and names in order, allowing gaps. For each pair of systems we take the highest total where each file has at most one partner. Ties can have several equally valid explanations. The left shading uses twice the matches divided by the combined list sizes. This tiny exhaustive assignment is for this example only. Paths group the pieces but never score a pair. No edges, hand labels or file names went into the score. The right table uses only the [independent remote pairs](../../../../../../../tests/integration/programs/csharp/estate/expected/hand-verified-edges.json#L10-L23). An empty cell cannot rule out a connection.

- Portal and PaymentService align seven names across three pairs of files, including account, amount and result fields. Portal and its immediate neighbour Gateway align three, all from the two controllers. This is a clue to the larger payment story. It cannot establish that the same value travelled between the fields.
- Two of the five listed system hops have zero matches. PaymentService to SQL Server has three direct file pairs. SQL Server to Oracle has one. A mandatory resemblance threshold would lose both.
- A synthetic copy keeps all 16 Gateway symbols under different file names. In the real WebsitePanel branches, three copies of PackagesProxy.cs have the same bytes and the three esPackages.asmx.cs files share a second hash. [Hand-checked pairs](../../../../../../../scripts/real-repositories/expectations/websitepanel-branches.lines.json#L6-L38) include two explicit wrong-branch negatives. [Shared solution membership](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L4448-L4465) can distinguish them. Compare the [nine disconnected implementations](../../../2026-12-12/Probes/seeing-families/README.md#L5-L7) and [duplicate folder detector](../../../2026-12-05/Probes/large-folder-banner/README.md#L37-L41).

Use like-for-like matches to suggest counterparts across scans and preserve the positions of accepted counterparts. Give ties, splits and copies their own choices. Compare the full scan's operation names before handing changes to [History](../../../../../../../packages/engine/src/live-docs/history/summary.ts#L211-L258). Its row projection can lose an opening-only change. For layout, test resemblance among otherwise free positions in the same authored region, with crossings and obstruction measured against actual roads. Preserve authored positions. This experiment did not measure an improvement in layout.

For connection suggestions start at a specific use, find compatible offers, and use independently aligned neighbours or repeated shapes to decide which question is worth asking. Downweight [ubiquitous patterns](../../../../01/2026-01-17/2026-01-17.1.md#L202). Exclude the proposed link and any neighbours inferred from it while measuring agreement. If another copy is just as good, asking which deployment the author means may resolve an entire family of questions. Keep suggestions out of counts, lighting, paths and layout until resolved.

## Repeat locally

These studies use the repository build and offline copies only. The first [three-scan inventory](measure.mts) and the badge visits use the saved 2,016-file snapshot from earlier today. The [syntax inventory](scale.mts) uses a separate fresh scan because five browser tests changed since that snapshot. [Same-branch checks and hashes](copies.json) use WebsitePanel's branch export. The real-project checks need the local repository cache, including DNN Platform at `9bc6b06f4` and WebsitePanel at `eccd6a10b`. Other inputs can change counts or make the evidence checks fail. From the repository root, with the [estate scan](../../Screenshots/print/README.md#repeat-locally) already available, run the following commands. The HTML templates require the build steps below.

```bash
d=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-15/Research/relations
cache="$HOME/.cache/live-documentation/real-repositories"
repo=.live-documentation/scan.fpk
estate=dist/Print/Estate.fpk
mkdir -p dist/Relations
npx tsx "$d"/sever.mts
npx tsx "$d"/call.mts
npx tsx "$d"/deep.mts
npx tsx "$d"/internals.mts "$estate" > dist/Relations/internals.json
npx tsx "$d"/measure.mts "$repo" "$cache" > dist/Relations/findings.json
npx tsx "$d"/copies.mts "$cache"
npm run -s live-documentation:generate -- --stored-form "$PWD/dist/Relations/Now.fpk"
npx tsx "$d"/scale.mts dist/Relations/Now.fpk
npm run -s live-documentation:visualize -- --from-stored-form "$repo" --single-file dist/Relations/Explorer.html --read-only --history none
npx tsx "$d"/align.mts "$estate" --html
npx tsx "$d"/inside.mts
node scripts/browser-lane.mjs --label badges --max-seconds 120 -- npx tsx "$d"/inspect.mts "$repo"
node scripts/browser-lane.mjs --label matrices --max-seconds 80 -- npx tsx "$d"/check.mts
node scripts/browser-lane.mjs --label inspect --max-seconds 60 -- npx tsx "$d"/inside.mts --check
node scripts/browser-lane.mjs --label recording --max-seconds 90 -- npx tsx "$d"/walk.mts
```

The browser checks describe the current badge behaviour, including the wrong turn. They are observations to revisit when that behaviour changes. The film and the clickable pages are in dist/Relations. [Card recording](walk.mts) · [Card checks](inside.mts) · [Matrix checks](check.mts) · [Explorer visits](inspect.mts)
