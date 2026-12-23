# Sample Programs

_Current as of 2026-12-07._

## Purpose

Describe the committed sample programs under `tests/integration/programs/`: what each program tests, which suite reads it, and which real-world patterns it encodes. Hand-authored scenario workspaces under `tests/integration/fixtures/` (WebForms, Razor, Blazor, queue worker, reflection, PowerShell, C# XML-doc stress, SlopCop dogfood workspaces, Tidepool HTML/CSS) are covered in [Integration Testing](testing-integration-architecture.md).

## What is here

Every directory below holds committed source. Seven vendored third-party clones (ky, libuv, Newtonsoft.Json, mux, OkHttp, Requests, log) were retired on 2026-09-27; see [Architectural Decisions](architectural-decisions.md).

| Language | Fixtures | Read by |
| --- | --- | --- |
| TypeScript | `basic`, `layered`, `rosetta` | all: oracle; `rosetta`: Rosetta parity |
| C | `basics`, `modular`, `rosetta` | all: oracle (`scip-clang`, since 2026-10-16); `rosetta`: Rosetta parity |
| C++ | `rosetta` | all: oracle (`scip-clang`); `rosetta`: Rosetta parity (ninth language, 2026-10-16) |
| C# | `basic`, `webforms`, `estate`, `rosetta`, `names` | all: oracle & Roslyn compiler binding (since 2026-11-21); `rosetta`: Rosetta parity |
| Go | `rosetta`, `depot` | all: oracle; `rosetta`: Rosetta parity |
| Java | `basic`, `service`, `rosetta`, `warehouse` | all: oracle; `basic`: polyglot fixtures; `rosetta`: Rosetta parity |
| PowerShell | `rollout` | oracle (PowerShell's own parser, since 2026-10-16); served PowerShell Explorer sample |
| Python | `basics`, `pipeline`, `rosetta`, `ledger` | all: oracle; `basics`: polyglot fixtures; `rosetta`: Rosetta parity |
| Ruby | `basic`, `cli`, `rosetta` | `rosetta`: Rosetta parity (no Ruby indexer installed; `scip-ruby` requires a Sorbet project) |
| Rust | `basics`, `analytics`, `rosetta`, `stockroom` | all: oracle; `rosetta`: Rosetta parity |

`rosetta-manifest.json` describes the canonical program shared across all nine Rosetta implementations: nodes, ten edges, and symbols. Every program whose language has an installed indexer carries oracle expectations — 26 of the 29 programs (all except Ruby's `basic`, `cli`, and `rosetta`, because `scip-ruby` requires Sorbet).

This repository declares `tests/integration/programs` in `sampleRoots` in `.live-documentation.config.json` so files inside samples keep their implementation/test/asset roles rather than inheriting `tests/` as a blanket test archetype.

### Served Explorer samples and known gaps

Dedicated standalone served Explorer bundles (`npm run e2e:bundles`) cover this repository, `csharp/estate`, `powershell/rollout`, `fixtures/tidepool` (HTML/CSS), and the scripted history fixture.

- **Known sample gap (migrated from the retired Work trial):** No served sample bundle yet contains an `.ascx`, `.razor`, or `.slnx` file.
- **Blind-stranger playtest baseline (2026-12-03):** Six look-alike visitor tasks (`AI-Agent-Workspace/scripts/playtest/tasks.json`) ran 12 blind tests across DNN Platform, dbatools, and AL-Go ([probe record](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/strangers-on-code-like-theirs/README.md)): 9 of 12 arrived at every file held in the facts and 3 arrived partially; 5 used all 40 actions. Every chain stopped at the C# → stored-procedure boundary (measured the same day in [csharp-to-procedures](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md)), directly motivating the Dec 3–4 C# → stored-procedure reader rules.

## Expected edges

Each measured fixture carries an `expected/` directory:

- `compiler-edges.json` (`npm run oracle:index -- <fixture>`): every file-to-file edge resolved by the language's compiler indexer, untrimmed, plus `outside` documents for generated external artifacts. Indexers: `scip-dotnet` (`.sln`/`.csproj`), `scip-go` (`go.mod`), `rust-analyzer` (`Cargo.toml`, resolving `crate::` per Cargo crate root), `scip-java` (`pom.xml`), `scip-typescript` (`tsconfig.json`), `scip-clang` (hand-authored `compile_commands.json` with `"directory": "."`), `scip-python` (`.py` folders), and `scripts/oracle/powershell-ast.ps1` via `pwsh` for PowerShell.
- `csharp-compiler.json` (`npm run oracle:csharp -- <fixture> --write`, since 2026-11-21): Roslyn's direct binding of every simple name per project compilation with MSBuild references, distinguishing generic arity and outer namespaces that `scip-dotnet` collapses. Verified without `dotnet` present by `csharp-oracle.test.ts`.
- `hand-verified-edges.json`: authored hops no compiler sees (routes, configs, DOM, SQL), with evidence and `remote: true` where crossing deployments.
- `powershell-ast.json`: untrimmed `pwsh` AST record (parse errors, functions, parameters, `GetHelpContent`, exports, imports, dot-sources, `using`, `#requires`, `.psd1` manifests). Verified without `pwsh` present by `powershell-oracle.test.ts`.

All paths in expectation files are relative to the JSON file itself and translated to fixture-relative coordinates by the reader/writer. `npm run oracle:compare -- <fixture>` runs the generator over a temporary copy and reports disagreements; edges resting solely on a symbol marked ambiguous by the indexer count neither missing nor extra (since 2026-11-21).

## The estate fixture

`csharp/estate` models a five-project .NET Framework 4.8 payment chain (`Portal → Gateway → Hub → PaymentService → SQL Server → Oracle`) plus its board (`board.md`). See its [README](../../tests/integration/programs/csharp/estate/README.md).

## The names program

`csharp/names` (2026-11-21, expanded 2026-11-22) encodes C# simple-name resolution edge cases from an independent review: inherited nested `Options` over `using`, expression-context property `Gadget` over a `using` class (still a tracked miss), non-generic alias `Helper` beside `Helper<T>`, XML-comment isolation, and `Documented` `cref` references across types, members, nested types, generics, partial overloads, namespaces, missing names, and out-of-scope types ([authors-word probe](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Probes/authors-word/README.md)).

## Language-depth programs

- **`python/ledger`:** Packaged double-entry ledger exercising complex Python import shapes ([README](../../tests/integration/programs/python/ledger/README.md)).
- **`java/warehouse`:** Maven layout splitting one package across `src/main/java` and `src/test/java` ([README](../../tests/integration/programs/java/warehouse/README.md)).
- **`go/depot`:** Multi-file Go package with sibling declaration references and local shadowing ([README](../../tests/integration/programs/go/depot/README.md)).
- **`rust/stockroom`:** Combined library and binary crate verifying per-crate `crate::` resolution ([README](../../tests/integration/programs/rust/stockroom/README.md)).
- **`powershell/rollout`:** Deployment tool with scripts, manifest, `using module` classes, variable exports, and versioned required modules ([README](../../tests/integration/programs/powershell/rollout/README.md)). Paired with `tests/integration/fixtures/powershell-compendium` and `powershell-wires` ([README](../../tests/integration/fixtures/powershell-wires/README.md)).

## The WebForms fixture

`csharp/webforms` exercises the chain `Web.config → Globals.cs → Default.aspx.cs → Default.aspx → appConfig.js`, covering constant-key `ConfigurationManager.AppSettings[key]`, designer partial controls, and a script that reads its hidden fields through a function of its own, `readHidden('ClientConfigHidden')` ([how a script's page is found](polyglot-adapters.md#which-page-does-a-script-read), since 2026-12-23). It is the test the owner set for the tool on [November 6](../../AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-06/2025-11-06.md#L3996) and [17](../../AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-17/2025-11-17.md#L493), 2025, held in [cli-answers.test.ts](../../tests/integration/live-docs/cli-answers.test.ts). A literal-key variant lives in `tests/integration/fixtures/webforms-appsettings`.

## Rules

- Analysis and compilation always run over temporary copies; `oracle:index` explicitly writes expectations into `expected/`.
- No third-party vendored source lives in fixtures; real open-source repositories are verified locally through `real-repositories.test.ts` and cached corpora (see [Internal Tooling](../internal-tooling.md#proven-on-real-repositories)).
- Compiler expectations are ground truth and are never trimmed to fit an analyzer.
