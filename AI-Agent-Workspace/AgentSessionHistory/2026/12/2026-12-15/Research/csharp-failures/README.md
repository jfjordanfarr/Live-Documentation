# What did “42 expected failures” mean?

[The question](../../2026-12-15.1.record.md#turn-26-2026-12-15t155622z) arose during verification of the Local Map on December 15. Vitest counted 5,822 passes and 42 expected failures across 395 files. Each expected failure ran. A test marked `it.fails` requires the body to fail. A correct result can therefore stop the run until somebody checks what happened and makes it an ordinary test. A different error can also satisfy the marker.

The C# reviews started on [December 3](../../../2026-12-03/2026-12-03.1.record.md#L2067). The owner [accepted a rule based on literal text](../../../2026-12-03/2026-12-03.1.record.md#L2379) after inferring what code runs had repeatedly produced false links. There is a difference between a command receiving a string and that command running with that string. The review kept examples of both. The agreement covered the reading rule. It left individual errors open to challenge.

By [December 8](../../../2026-12-08/2026-12-08.1.record.md#L579) the count was 44, nine unit and 35 integration cases. The [second Take signature](../../../2026-12-13/2026-12-13.1.record.md#L1761) found the right type in `b4ee713d6` on December 13 at 22:10 UTC. The [nearer Shape in Draw](../../../2026-12-13/2026-12-13.1.record.md#L2339) followed in `d781a7c68` on December 14 at 00:13 UTC, still the December 13 session. [That left 42](../../../2026-12-13/2026-12-13.1.record.md#L2402). These dates refer to the count and case labels in Git.

## A plain run

I loaded the five files through Vitest with a temporary Vite transform replacing `it.fails` with `it` in memory. The generator, reader, inputs and assertions were unchanged. The [test names and first failing assertions](known.json) came from the JSON report. The diagnostic exited 1 as intended. All 42 reached an assertion. This is a count of tests, not independent causes. In [OrderReader](../../../../../../../tests/integration/programs/csharp/procedures/expected/procedure-edges.json) the two branches of one conditional account for two tests.

| Suite | Ordinary passes | Assertion failures |
| --- | ---: | ---: |
| [C# adapter](../../../../../../../packages/engine/src/live-docs/adapters/csharp.test.ts) | 111 | 8 |
| [Service contracts](../../../../../../../packages/engine/src/live-docs/adapters/csharp.serviceContracts.test.ts) | 28 | 1 |
| [Procedures](../../../../../../../tests/integration/live-docs/procedures.test.ts) | 4 | 3 |
| [First review](../../../../../../../tests/integration/live-docs/procedures-review.test.ts) | 30 | 11 |
| [Second review](../../../../../../../tests/integration/live-docs/procedures-review-2.test.ts) | 16 | 19 |
| **Total** | **189** | **42** |

35 involved SQL or procedures, five involved type resolution, one a route held in a constant and one a conditional ASMX attribute. A logger's message can produce a false procedure link. A command can also be reassigned before it runs. The former is misleading even from the source. The latter tests the gap between what a file names and what will happen when the code runs.

## Two assertions rejected correct results

1. [CompilerFolded.cs](../../../../../../../tests/integration/programs/csharp/procedures-review/App/Folding/CompilerFolded.cs#L45) declares the constant `Imported = "RvUsingStatic"` and passes it to a stored-procedure command in that same file. The [script](../../../../../../../tests/integration/programs/csharp/procedures-review/Database/dbo.RvUsingStatic.sql) declares exactly that procedure. The first review at `0ab09b971` required the edge. The assertion was reversed to document an [older limit on constant folding](../../../2026-12-03/Probes/csharp-to-procedures/README.md#L266). The [new rule](../../../../../../../docs/architecture/openings.md#L38) reads the declaration itself. The old negative assertion survived in `9e5f9be14`. An edge from this file cannot establish whether the reader followed an import.
2. In `SELECT EXTRACT(YEAR FROM placed_at) FROM orders`, the only table is `orders`. The [original review](../../../2026-12-04/Probes/sql-naming-census/README.md#L221) caught the column being read as a table. The [shared reader regression](../../../../../../../packages/engine/src/live-docs/openings.test.ts#L148) already guards that distinction. The C# test demanded an empty list and failed on the one correct link. The stronger check puts both names in the index and requires exactly the table.

### Independent checks

For the first example I gave the [archived Roslyn program](../../../2026-12-03/Probes/csharp-to-procedures-review-2/compiler-truth.cs) the unchanged file alone under `App/Folding`, empty `Binary/Lib` and `Binary/Site` directories and a declaration for the unrelated `SqlHelper.ExecuteNonQuery(string, System.Data.CommandType, string)` in `Microsoft.ApplicationBlocks.Data`. Roslyn 4.12 with System.Data.SqlClient 4.9 reported zero errors both without a symbol and with DEBUG. Both runs reported line 45 as `new System.Data.SqlClient.SqlCommand [metadata: System.Data.SqlClient] text constant "RvUsingStatic"`. No fixture was executed.

For the second example I created one in-memory DuckDB table, `orders(placed_at DATE)`, and inserted `DATE '2026-12-15'`. The exact SELECT returned 2026. EXPLAIN showed one sequential scan of `memory.main.orders` projecting `placed_at`. This independently checks the distinction between the value and the table in this dialect.

### One open disagreement

The [binding case](../../../../../../../tests/integration/programs/csharp/procedures-review/App/Binding/Binding.cs#L21) calls `RvSameName` as a procedure. The scan has a table of that name in dbo and a procedure in another schema. The reader correctly joins neither. Should the map retain the unserved procedure name for matching another system? The review requires that name while [the current rule](../../../../../../../packages/engine/src/live-docs/openings.test.ts#L749) suppresses a name already bound to a table. This is a question about what the map should claim. I kept the disagreement visible.

## What changed on December 15

The stored-procedure case now requires the link. The SQL case now requires exactly `Database/dbo.orders.sql` with both names indexed. The Login case described two databases even though its input contains only one script. Its title now matches that input and its failing assertion is unchanged. Neither reader changed.

Running [the same diagnostic](plain.mts) on the revised suites gave **191 ordinary passes and 40 failures**. Comparing the names with [the original report](known.json) accounted for exactly the two corrected assertions and the one retitled Login case. This verifies the count. It does not establish that every remaining expectation is correct. Including the shared openings suite in the normal marked run gave 246 passes and 40 expected failures.

To inspect them from the repository root, run the following diagnostic. Expect exit 1 with these outstanding cases. A failing assertion and an unrelated exception can both satisfy an expected failure, so inspect the individual errors.

```sh
npx vitest run --config AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-15/Research/csharp-failures/plain.mts
```
