# `.mdmd/layer-3/sample-programs.mdmd.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `.mdmd/layer-3/sample-programs.mdmd.md`
- File Bytes: 8188
- Generated At: 2026-12-08T22:05:34.893Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
_Current as of 2026-12-07._
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Sample Programs` {#symbol-sample-programs}
- Type: heading
- Source: [source](../../../layer-3/sample-programs.mdmd.md#L1)

##### `Sample Programs` — Summary
_Current as of 2026-12-07._

#### `Purpose (heading)` {#symbol-purpose}
- Type: heading
- Source: [source](../../../layer-3/sample-programs.mdmd.md#L5)

##### `Purpose (heading)` — Summary
Describe the committed sample programs under `tests/integration/programs/`: what each program tests, which suite reads it, and which real-world patterns it encodes. Hand-authored scenario workspaces under `tests/integration/fixtures/` (WebForms, Razor, Blazor, queue worker, reflection, PowerShell, C# XML-doc stress, SlopCop dogfood workspaces, Tidepool HTML/CSS) are covered in Integration Testing.

#### `What is here` {#symbol-what-is-here}
- Type: heading
- Source: [source](../../../layer-3/sample-programs.mdmd.md#L9)

##### `What is here` — Summary
Every directory below holds committed source. Seven vendored third-party clones (ky, libuv, Newtonsoft.Json, mux, OkHttp, Requests, log) were retired on 2026-09-27; see Architectural Decisions.

#### `Served Explorer samples and known gaps` {#symbol-served-explorer-samples-and-known-gaps}
- Type: heading
- Source: [source](../../../layer-3/sample-programs.mdmd.md#L30)

##### `Served Explorer samples and known gaps` — Summary
Dedicated standalone served Explorer bundles (`npm run e2e:bundles`) cover this repository, `csharp/estate`, `powershell/rollout`, `fixtures/tidepool` (HTML/CSS), and the scripted history fixture.

#### `Expected edges` {#symbol-expected-edges}
- Type: heading
- Source: [source](../../../layer-3/sample-programs.mdmd.md#L37)

##### `Expected edges` — Summary
Each measured fixture carries an `expected/` directory:

#### `The estate fixture` {#symbol-the-estate-fixture}
- Type: heading
- Source: [source](../../../layer-3/sample-programs.mdmd.md#L48)

##### `The estate fixture` — Summary
`csharp/estate` models a five-project .NET Framework 4.8 payment chain (`Portal → Gateway → Hub → PaymentService → SQL Server → Oracle`) plus its board (`board.md`). See its README.

#### `The names program` {#symbol-the-names-program}
- Type: heading
- Source: [source](../../../layer-3/sample-programs.mdmd.md#L52)

##### `The names program` — Summary
`csharp/names` (2026-11-21, expanded 2026-11-22) encodes C# simple-name resolution edge cases from an independent review: inherited nested `Options` over `using`, expression-context property `Gadget` over a `using` class (still a tracked miss), non-generic alias `Helper` beside `Helper<T>`, XML-comment isolation, and `Documented` `cref` references across types, members, nested types, generics, partial overloads, namespaces, missing names, and out-of-scope types (authors-word probe).

#### `Language-depth programs` {#symbol-language-depth-programs}
- Type: heading
- Source: [source](../../../layer-3/sample-programs.mdmd.md#L56)

#### `The WebForms fixture` {#symbol-the-webforms-fixture}
- Type: heading
- Source: [source](../../../layer-3/sample-programs.mdmd.md#L64)

##### `The WebForms fixture` — Summary
`csharp/webforms` exercises the chain `Web.config → Globals.cs → Default.aspx.cs → Default.aspx → appConfig.js`, covering constant-key `ConfigurationManager.AppSettings[key]` and designer partial controls; helper-wrapped DOM element id lookup in JS remains unlinked by design (only literal `getElementById` / `querySelector('#…')` match). A literal-key variant lives in `tests/integration/fixtures/webforms-appsettings`.

#### `Rules` {#symbol-rules}
- Type: heading
- Source: [source](../../../layer-3/sample-programs.mdmd.md#L68)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`internal-tooling.mdmd.Proven on real repositories`](../layer-2/internal-tooling.mdmd.md.mdmd.md#symbol-proven-on-real-repositories)
- [`architectural-decisions.mdmd`](./architectural-decisions.mdmd.md.mdmd.md)
- [`testing-integration-architecture.mdmd`](./testing-integration-architecture.mdmd.md.mdmd.md)
- [`README`](../../tests/integration/fixtures/powershell-wires/README.md.mdmd.md)
- [`README`](../../tests/integration/programs/csharp/estate/README.md.mdmd.md)
- [`README`](../../tests/integration/programs/go/depot/README.md.mdmd.md)
- [`README`](../../tests/integration/programs/java/warehouse/README.md.mdmd.md)
- [`README`](../../tests/integration/programs/powershell/rollout/README.md.mdmd.md)
- [`README`](../../tests/integration/programs/python/ledger/README.md.mdmd.md)
- [`README`](../../tests/integration/programs/rust/stockroom/README.md.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
