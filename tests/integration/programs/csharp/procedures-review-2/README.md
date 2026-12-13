# The second review's fixture: C# that misleads the procedure rules and the type links

Historical: made on 2026-12-03 by the second adversarial reviewer of the C# reader's lines to stored procedures and its signature type links, against the reader at `4fd9fd166`. Nothing here is copied from a real repository.

Each C# file is one case, and its summary comment says what the code truly does. The truth was shown by the C# compiler: `compiler-truth.cs` beside [the review's record](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md) compiles this folder against the framework and ADO.NET, and its output is kept there as `compiler-truth.txt`.

- `App/Procedures/`: one file per attack on the procedure rules. `Control.cs` is the form the rules join.
- `App/Types/`: one file per attack on a signature's type link, with the types the cases name in files of their own, so that a link to the wrong file shows.
- `Binary/`: two classic projects. `Site` reaches `Lib`'s own `SqlCommand` through `Lib.dll`, named by a hint path, not a project reference.
- `Database/`: a script for every name a case could draw, so that a name read shows as a line to its script.
- `expected/review-cases.json` keeps each case's original expectations. Its `today` field says whether the current reader meets them. `tests/integration/live-docs/procedures-review-2.test.ts` makes each a test.

`App/Procedures/FormFeedDirective.cs`, `VerticalTabDirective.cs`, `NoBreakSpaceDirective.cs`, `LineSeparatorDirective.cs` and `ByteOrderMarkDirective.cs` hold characters an editor may not keep (a form feed, a vertical tab, a no-break space, a line separator, a byte-order mark). The record's `write-directives.mjs` writes them; edit them with care, or write them again with it.
