# Two unsound tests: measurements, 2026-11-27

Historical record of a builder's measurements, made on `day/2026-11-27` for the root. Two cases failed or passed by
what lay around them rather than by what they test.

## The CLI twin's `obj/` case leaned on ignored build output

`tests/integration/live-docs/cli-twin.test.ts` copied the estate sample whole and expected the rule `obj/` to leave
something out. A fresh checkout holds no `obj` there, and the case failed (`expected false to be true`); the main
checkout holds `obj` beside all five of the estate's projects, ignored by git (`**/obj/`), and it passed there.

**Where the folders come from.** Not from a build: the C# samples' `bin/Debug/<framework>` folders are empty and no
`obj` holds a `.dll`. Each `obj` holds a restore's record (`project.assets.json`, `*.nuget.g.props`) and a design-time
build's generated sources (`*.AssemblyInfo.cs`, `*.GeneratedMSBuildEditorConfig.editorconfig`), which is what the C#
extension installed in this devcontainer (`ms-dotnettools.csharp`) makes when it loads the projects of an opened
workspace. The estate's `obj` folders date from 2026-10-23 and the `bin` from 2026-09-29; the `names` sample's from
2026-11-23, two days after the sample was committed; and all eleven C# projects' `*.AssemblyInfo.cs` were rewritten
within two seconds of one another today, 14:10:32 to 14:10:34 UTC, as an editor loading the workspace rewrites them. The Java samples' `target/classes` hold real `.class` files of 2026-10-12, as the Java
extension's build does. No record or commit names a `dotnet build` in the samples; the oracles copy a sample before
building (`scripts/oracle/fixture.ts`), except `oracle:csharp`'s `dotnet msbuild -getItem`, which evaluates in place
and writes nothing.

**Who reads them.** The Explorer's sample builds (`scripts/live-docs/sample-build.ts`) copy through `copyFixture`,
which leaves build output out, so the main checkout's folders do not reach the estate sample's site. The parity, the
CLI-answers and the reverse-path cases copy the same way. The round-trip case filters the same names by a pattern of
its own. `history-tree-equivalence.test.ts` copies each sample whole and so reads them in the main checkout, but none
of its expectations depends on them; it passed in both worlds below.

**CI.** CI runs this case (`npm run ci-check`, then `verify`, then `test:integration`, on a fresh clone with no
`obj`), but has never run it: the case landed in `a970ddcbd` on 2026-11-25, and the remote's `main` is still
`56363c3df` of 2026-11-24, with no later day branch pushed (`git ls-remote`, 2026-11-27). It would have failed on the
first push.

**The mend.** The twin's copy leaves build output out (`BUILD_OUTPUT`, now named apart in `scripts/oracle/fixture.ts`
from `NOT_FIXTURE`, which also drops `expected/`, a folder these cases need) and writes `obj` beside two projects, a
generated `*.AssemblyInfo.cs` among it. The first case now holds that `obj/` takes exactly `Gateway/obj` and
`Hub/obj`; the second case's "no `/obj/` path kept" was true by default in a fresh checkout, and now fails when `obj/`
is taken from its list (seen).

**The two worlds.** The suites were run in a fresh worktree, and again with the main checkout's ignored output of the
samples (26 `bin`, `obj` and `target` folders, and ten empty folders) copied into it, then removed:

| | Unit | Integration |
| --- | --- | --- |
| Fresh, before the mend | 4,072 passed | 583 passed, 1 failed (the twin's first case) |
| Build output present, after the mend | 4,070 passed, 2 timed out | 584 passed |
| Fresh, after the mend (`npm run safe:commit`) | 4,072 passed | 584 passed |

The two timeouts with the output present were five-second deadlines at a load near 50 (this probe's own burners and
another builder's suites): the lens-key case of `generatorIdentity.test.ts` and the base64 case of
`stored-scan.test.ts`. Neither reads a sample.
