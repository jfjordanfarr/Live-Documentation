# Predictions, written before the reader or the compiler ran

Historical: written on 2026-12-03 by the second reviewer (Claude Opus 5.5) after reading `adapters/csharp.ts` at `4fd9fd166` whole, and before running the reader, the compiler or opening the first review. Kept unchanged so that the predictions that were wrong stay visible; [the record](README.md) says which.

What the code truly does is in each file's summary comment in `tests/integration/programs/csharp/procedures-review-2/`. Here is what I predicted the reader draws.

## Procedure lines

| File | Predicted lines | Predicted false | Predicted missed |
| --- | --- | --- | --- |
| `App/Procedures/Control.cs` | ControlProc | none | none |
| `FieldHidesType.cs` | HiddenByField | HiddenByField (the field `Procs` hides the class `Procs`) | none the contract promises |
| `InheritedMemberHidesOuterConstant.cs` | OuterConstant | OuterConstant (`Exception.Message` hides the outer constant) | none promised |
| `InterpolationAlignment.cs` | GetOrder | GetOrder (alignment pads the value) | none |
| `ConstantCondition.cs` | LegacyNeverRun, CurrentRun | LegacyNeverRun | none |
| `UndefinedSymbol.cs` | UndefinedSymbolRun, UndefinedSymbolProc | UndefinedSymbolProc | none |
| `SymbolOrTrue.cs` | SymbolOrTrueElse only | SymbolOrTrueElse | SymbolOrTrueIf (the second `var command` makes the type the second command's) |
| `FormFeedDirective.cs`, `VerticalTabDirective.cs`, `NoBreakSpaceDirective.cs` | …Run, …Proc | …Proc | none |
| `LineSeparatorDirective.cs` | unsure: tree-sitter may not parse a directive mid-line | LineSeparatorProc if read | |
| `ByteOrderMarkDirective.cs` | ByteOrderMarkProc, if the source reader keeps the mark | ByteOrderMarkProc | |
| `OverwrittenText.cs` | FirstTextOverwritten, SecondTextRun | FirstTextOverwritten | none |
| `CalleeRewritesText.cs` | dbo.SaveViaArchive | dbo.SaveViaArchive | archive.SaveViaArchive (not promised) |
| `OverriddenCallee.cs` | BaseRunNeverReached, AuditedRun | BaseRunNeverReached (weak: needs the whole program) | none |
| `PrivateNestedCommandType.cs` | nothing | none | PrivateNestedMiss (promised: `CommandType` is ADO.NET's) |
| `HelperField.cs` | HelperFieldNeverRun | HelperFieldNeverRun (a field named `SqlHelper`) | none |
| `ArityB.cs` | LedgerPlain, LedgerLogNeverRun | both (`Ledger` and `Ledger<T>` read as one enclosing type) | LedgerGeneric |
| `ReplacedSelectCommand.cs` | AdapterTextReplaced | AdapterTextReplaced | AdapterNewCommand |
| `Binary/Site/Report.cs` | BinaryCommandProc | BinaryCommandProc (`Lib.Data.SqlCommand` reached by a hint path) | none |

## Signature type links

| Signature | Predicted link | Compiler's type |
| --- | --- | --- |
| `Home : Review2.Types.Core.Page` (`QualifiedBase.cs`) | `WebPage.cs` | `CorePage.cs` |
| `Repository<Entity>.Find` returns `Entity` (`TypeParameter.cs`) | `Entity.cs` | the type parameter |
| `Lookup.AllKeys` returns `KeyCollection` (`InheritedNestedType.cs`) | `Entity.cs` | `Dictionary<string,int>.KeyCollection` |
| `Canvas.Draw(Shape)` (`AliasBehindNearerType.cs`) | `Circle.cs` | its own file's `Shape` |
| `RightUser.Take(Thing)` (`AliasInAnotherNamespace.cs`) | `Circle.cs` | `Entity.cs`'s `Thing` |
| `LeftUser.Take(Thing)` | `Circle.cs` | `Circle.cs` (true) |
| `GlobalUser.Use(global::Report.Model)` | `NearReport.cs` | `GlobalQualified.cs` |
| `Orders : Store<Entity>` (`GenericBase.cs`) | nothing | `Stores.cs` (a miss) |
| `CustomerRepository.Run(…, CommandType kind)` | `RepositoryBase.cs` | `System.Data.CommandType` |
