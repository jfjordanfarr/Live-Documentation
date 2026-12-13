# Can a scan tell posting from lookup?

In the estate example, [Portal’s controller](../../../../../../../tests/integration/programs/csharp/estate/Portal/Controllers/PaymentsController.cs#L16) checks `Globals.PaymentsEnabled` in Post. Get has no such check. A [second reader](../../../../../../../tests/integration/programs/csharp/estate/Portal/Pages/Default.aspx.cs#L14) is Page_Load, where the page is initialised. A [visitor answering support](../../Probes/lookup/README.md#what-the-source-adds) saw the connection between files and could not establish which action used the switch. Neither static observation guarantees that a live service will fulfil a request.

## Move just the check

The [controlled pair](contrast.cjs) puts four blank lines in Get and exchanges them with the four-line condition in Post. The files are the same length. The methods, signatures, routes, declaration lines and class reference all stay put. The compiler locates the read first on line 18 in Post, then on line 30 in Get. The page still uses it. The [four reads in Gateway](payment.tsv) are unchanged.

**Both fresh scans produced the same 5,677 bytes.** SHA-256 in this run was `033c8945ffc76a910d6ac0c3c290761c1d0f25b502005f4935e62bb571e0cafb`. Compare the two outputs of one run. In an initial trial without the blank lines, the stored forms differed. The line number for Get moved from 28 to 24. The Explorer graphs still matched.

The [member access walk](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L2171) gives the [name collector](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L2059) a chain and its scope. That scope describes enclosing types and type parameters. It has no field for the calling method. The [resolver](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L3811) then groups type names by destination file. Here it connects the controller to Globals. The [Explorer projection](../../../../../../../packages/explorer/src/shared/graph.ts#L230) already accepts names at both ends of a link. No choice of highlighting can distinguish two questions that give it identical input.

## Does it happen elsewhere?

[Measured counts](counts.tsv) compare the compiler with the [existing scans](../gate-time/readers.md) of two public projects and a fresh estate scan. Each row counts occurrences, including repeated uses. The distinct count groups by method and property names, files and declaration lines. The other columns count occurrences with each kind of evidence, independently.

| Project | C# files in compiler run | Reads | Distinct pairs | Both names listed | Files linked | Link names class | Link names property |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Estate | 21 | 7 | 7 | 7 | 7 | 7 | 0 |
| eShop modernizing | 214 | 25 | 25 | 8 | 25 | 19 | 0 |
| Subtext | 871 | 447 | 378 | 276 | 447 | 218 | 0 |

For 188 of the 472 occurrences outside the estate at least one of the names was absent from the corresponding file’s public symbol list. The [owner’s early C# question](../../../../../2025/10/2025-10-27/2025-10-27.md#L6098) includes protected and internal members. Discovering a use, identifying its endpoints and deciding how to show a non-public member are separate problems. Matching a name alone can overcount when there are overloads. The file link may even be due to another reference. This is a sample of bound reads. It does not estimate accuracy across C#.

### What would be lost by keeping just the name?

In eShop at the revision below, `eShopModernizedMVCSolution/src/eShopModernizedMVC/Controllers/CatalogController.cs` reads `CatalogConfiguration.UseAzureStorage` on lines 58, 92, 115 and 141. The four methods start on 53, 71, 98 and 124. The first two are overloads of Create. The other two are overloads of Edit. In Gateway, Get and Post each read **both** Workload and Environment.

Across eShop and Subtext, the [same measurements grouped three ways](grouped.tsv) give 403 distinct method-to-property pairs, 391 if only the method name within a file is known and 317 if only the file is known. The property end keeps its identity throughout. Use the declaration that owns the occurrence as the starting point. A change to the later drawing or the last grouping alone would leave the caller unknown. The existing early grouping saves memory across large scans. Measure that cost before expanding what survives the first pass.

### What the compiler can judge

The [measurement](measure.cjs) adds [an observation](reads.cs.in) to a disposable copy of the [compiler walk](../../../../../../../scripts/oracle/csharp-compiler.cs) at Git blob `a2f50ce72`. Roslyn 4.12.0, .NET SDK 10.0.404. It reads source and project XML with no package or framework references. It neither builds nor executes the scanned projects. Keep only directly bound static properties with a getter on a type, in an ordinary method body, with a single source declaration in another file. Skip assignment targets and `nameof`. The [control](contrast.cjs) kept an expression-bodied getter use and excluded a write, a name, an unresolved type, a local function and a parameter shadowing the type. The probe has no answer about indirect calls, full application behaviour or all configurations. The separate news-articles folder yielded zero C# files and contributes no evidence.

## Repeat

Use this checkout with its normal build and the real-repository checkouts and stored forms from the same run. Revisions were `63bc9ec44` for eShop and `87a2d90da` for Subtext. Run from the checkout root. Keep the temporary output outside any source you scan.

```sh
export TSX_TSCONFIG_PATH=./tsconfig.base.json
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Research/csharp-members
out=$(mktemp -d AI-Agent-Workspace/tmp/property-XXXXXX)
repos="$HOME/.cache/live-documentation/real-repositories"
node --import tsx "$study/contrast.cjs" "$out"
cmp "$out/post.fpk" "$out/get.fpk"
node "$study/measure.cjs" "$out" "eshop-modernizing=$repos/eshop-modernizing" "subtext=$repos/subtext"
node --import tsx "$study/compare.cjs" "$out" "$repos/runs"
diff "$study/payment.tsv" "$out/payment.tsv"
diff "$study/counts.tsv" "$out/counts.tsv"
diff "$study/grouped.tsv" "$out/grouped.tsv"
```

The detailed occurrence list stays in `$out/references.tsv`. Revisit the pair when testing any reader change. It should then differ for the right reason, with no new edge attributed to the other method.
