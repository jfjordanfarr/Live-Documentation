# Two unsound tests: measurements, 2026-11-27

Historical record of a builder's measurements, made on `day/2026-11-27` for the root. Two cases failed or passed by
what lay around them rather than by what they test. The scripts here are the probes; their numbers are below.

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

## The stored form's window case counted what was let go

`packages/stored-form/test/storedForm.blind.test.ts`, "inflates at most READ_AHEAD past the section it checks". It
reads a file of 24 incompressible 2 MiB records sections whose first is refused, sampling
`process.memoryUsage().arrayBuffers + external` every millisecond, and bounds the peak by `READ_AHEAD + 8 MiB`
(16 MiB).

[`window.mjs`](window.mjs) runs the same case outside vitest and takes three measures in one run: the case's own sum;
the same sampler with the collector forced twice before each sample (what is live); and, independent of both and of
the reader's own count of bytes in flight, every byte that comes out of a `DecompressionStream`, counted by a wrapper
around the platform's class. [`loaded.mjs`](loaded.mjs) runs a command again and again, starting child processes that
spin on the processors before each run and killing them after it: at most 12, for at most three minutes at a time (the
20-burner runs below were made by an earlier form of it that kept them for a whole set). [`accounting.mjs`](accounting.mjs) shows what
`process.memoryUsage()` counts for one buffer; [`copies.mjs`](copies.mjs) what inflating one section allocates.

**The window is held, whatever the timing.** Every run, idle (load 5) or under twenty burners (load 33): the read
inflates 10.07 MiB in all (the strings, the refused section and the four after it: `READ_AHEAD` is 8 MiB, four
sections), never more than four streams open at once, and when the refusal arrives 8.05 MiB has come out. The count
of sections started is fixed by the loop: it tops the window up only when a section is handed over, so a late refusal
cannot let it run on.

**The case's figure is not what is held.**

- The sum counts every ArrayBuffer twice: Node's `external` already includes `arrayBuffers`. One 64 MiB buffer held
  reads 129.9 MiB in the sum (`accounting.mjs`).
- Inflating one 2 MiB section allocates 6 MiB of ArrayBuffers: zlib's 16 KiB chunks, the web stream's copy of each, and
  the joined section (`copies.mjs`, three runs alike). Two thirds of it is garbage at once.
- Whether a collection came to that garbage during the read decided the case. Outside vitest the sum read 40.2 to
  56.8 MiB in ten runs of ten, five idle and five at a load of 33; inside vitest, run alone at a load of 5, 41.5 to 44.7 MiB in eight of
  ten and under the bound in two.
- With the collector forced twice before each sample, the same read holds 8.0 MiB of ArrayBuffers (16.0 to 16.1 in
  the doubled sum), idle and at a load of 33. One forced collection is not enough: 14 MiB remained, because V8 frees
  a dead buffer's memory on a thread of its own after the collection that finds it, and the next collection waits
  for that.

**The mend: the case measures what is held.** Each sample is `external` after two forced collections. The bound
stays `READ_AHEAD + 8 MiB`. Broken on purpose in a copy of the reader (`window.mjs`):

| The loop's allowance | Inflated in all | Held, forced sampler | The case's old sum |
| --- | --- | --- | --- |
| `READ_AHEAD` (as built) | 8.1 to 10.1 MiB | 8.0 MiB | 40.2 to 56.8 MiB |
| 2 × `READ_AHEAD` | 16.2 MiB | 16.1 to 16.2 MiB: fails | |
| 8 × `READ_AHEAD` | 48.1 MiB | 48.3 MiB: fails | 148.7 to 195.1 MiB |

The same breaks in vitest, against the mended case: twice `READ_AHEAD` fails at 16.0 MiB (16,826,568 bytes against
16,777,216), eight times at 48.3 MiB; restored, it passes. The bound catches a window of twice `READ_AHEAD` by a hair,
and a wider one plainly; it was set so on 2026-11-22 and is kept.

**The case in vitest, the whole `packages/stored-form/test` folder each time.** "Loaded" is child processes spinning
from `loaded.mjs`; the load averages are the one-minute figure as each run began, which lags the burners.

| | Runs | The window case passed | Its figure when it failed |
| --- | --- | --- | --- |
| Before, 20 burners (load 24 to 50) | 13 | 8 | 42.4 to 54.1 MiB (four of five shown) |
| Before, no burners (load 16 to 7) | 3 | 0 | 41.7, 41.7, 41.8 MiB |
| Before, the blind file alone (load 2) | 3 | 1 | 43.4, 41.6 MiB |
| Before, the blind file or the case alone (load 5) | 10 | 2 | 41.5 to 44.7 MiB |
| After, 12 burners, stopped between runs (load 3 to 16) | 3 | 3 | |
| After, no burners (load 2) | 3 | 3 | |

So the old case failed most often on a quiet machine and passed more often under load, not the other way round;
plausibly a longer read gives the collector time to come to the garbage. The reader's count of what it inflated did
not move with the load. The 20-burner runs went on for twenty minutes, past what the machine's other
users could bear; on the root's word the later loaded runs were bounded to 12 burners, three minutes at a time, and
three repetitions. In the 20-burner runs `storedForm.test.ts`'s "goes on from a stopped write" failed four times (its
message was not kept); it passed in every run at 12 burners and idle.

Lines of `window.mjs`'s output are JSON; `sampledSum` is the case's old figure, `sampledBuffers` and `sampledExternal`
its parts, `inflated` the wrapper's count.
