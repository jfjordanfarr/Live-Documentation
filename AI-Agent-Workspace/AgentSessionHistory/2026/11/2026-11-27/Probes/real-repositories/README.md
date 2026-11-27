# The first table of the standing run over real repositories

Historical evidence, written on November 27, 2026 by a builder for the root, on the branch `worktree-agent-af044f4e85f9a2cb7` from `4dc44185d`. Nothing under `packages/` changed.

**What this is.** The first task of [proven on real repositories](../../../../../../Work/proven-on-real-repositories.md): one command, `npm run proof:real-repositories`, that scans a pinned list of public repositories shaped like the owner's work and writes a table a person can read. The owner's bar, 2026-11-19: "I wouldn't dare run anything on that machine until I'm really confident our software has been battle-tested against many others." Until today runs on real code were one-offs inside probes ([the cold run](../../../2026-11-19/Probes/cold-run/README.md)).

**The table** is [real-repositories.md](real-repositories.md), and the same facts as [real-repositories.json](real-repositories.json). The command wrote both at `79f52ee12`: the code is `b52a1334b`, and `79f52ee12` changes only two of its sentences. It holds paths, counts, reasons and messages, and no line of any corpus's source.

## In short

- **All seven scans finished.** None crashed, none named a file it could not map, and none wrote anything into its corpus: git found every checkout exactly as fetched afterwards.
- **Memory is far from the owner's 8 GB.** The largest corpus, DNN Platform, peaked between 1,095 and 1,453 MiB over five runs. Each of the four small corpora with any PowerShell peaked near 560 MiB, and utPLSQL, with none, near 200. That is the cost of the PowerShell reader itself: a folder of one `.ps1` file peaks at 482 to 483 MiB, and one of any other kind tried at 165 to 189 MiB.
- **Time.** From 1.3 s for utPLSQL to 36 to 42 s for DNN's 10,750 files. On November 19 DNN took 142 to 176 s and dbatools 37 s; dbatools now takes 12 to 14 s.
- **What the owner's colleagues would not see on the map,** in the tool's own count of what no reader reads:
  - **Oracle package and type files.** 411 of utPLSQL's 589 mapped files are `.pks`, `.pkb`, `.tps` and `.tpb`, and none is read. With `.syn`, `.trg`, `.pck` and `.pkg`, it is 434. The SQL reader reads `.sql` alone.
  - **SQL Server scripts under other names.** DNN's 299 `.SqlDataProvider` files are not read. mojoPortal keeps 1,780 database scripts as `.config` files (423 of them SQL Server's), and these *are* read, by the .NET configuration reader, which finds nothing in them. The table cannot show that last one: it counts them as read.
  - DNN's 87 `.vb` files, tSQLt's 9 `.sqlproj` and 4 `.ssmssqlproj` project files.

| Corpus | Ended | Seconds | Peak MiB | Kept | Left out | Mapped | Not mapped | No reader |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| dbatools | finished | 14.0 | 560 | 1,996 | 6 | 1,973 | 0 | 118 |
| azurestack-tools | finished | 2.0 | 572 | 314 | 0 | 274 | 0 | 208 |
| al-go | finished | 3.9 | 583 | 508 | 0 | 380 | 0 | 130 |
| tsqlt | finished | 1.9 | 561 | 471 | 0 | 465 | 0 | 119 |
| dnn-platform | finished | 36.5 | 1,373 | 10,914 | 26 | 10,750 | 0 | 1,631 |
| mojoportal | finished | 26.0 | 924 | 7,943 | 21 | 7,890 | 0 | 574 |
| utplsql | finished | 1.5 | 221 | 613 | 0 | 589 | 0 | 479 |

## What was run, on what

On this container: Linux x64, 20 processors, 62.7 GiB of memory, Node 26.13.1, git 2.56.1. Other builders shared the machine, but the load average stayed between 0.9 and 1.9 through every run recorded here.

For each corpus, the command runs, in a child process, the two command lines a stranger finds in the generator's and the leave-out's `--help` for a scan that leaves nothing in the folder:

```
npm run live-docs:leave-out -- --workspace <corpus> --use-gitignore --write <run>/leave-out.txt --json
npm run live-docs:generate -- --workspace <corpus> --leave-out <run>/leave-out.txt --stored-form <run>/scan.fpk --stored-form-only
```

`<run>` is a folder of the cache, never the corpus. Every Node process of the two commands has a 2,048 MiB heap, npm's among them. That is what V8 gives itself on a machine of 8 GB: a quarter of the memory, doubled on a 64-bit build, at most 2 GiB below 16 GiB of memory and 4 GiB above it. Here, with 62 GiB, Node's own limit reads 4,192 MiB, which fits the 4 GiB branch of that rule. The 2 GiB of an 8 GB machine is reasoned from the same rule and not observed. The run also stops a scan whose processes together hold more than 8,192 MiB, or that runs past 1,800 s. Neither limit was reached.

| Corpus | Address | Commit | Licence | Commit first used by |
| --- | --- | --- | --- | --- |
| dbatools | https://github.com/dataplat/dbatools | `067b215bf843` | MIT | [the cold run](../../../2026-11-19/Probes/cold-run/README.md), [the extract](../../../2026-11-22/Probes/powershell-extract/README.md) |
| azurestack-tools | https://github.com/Azure/AzureStack-Tools | `0e4a9f32c467` | MIT | [the extract](../../../2026-11-22/Probes/powershell-extract/README.md) |
| al-go | https://github.com/microsoft/AL-Go | `403f36ab5632` | MIT | [the extract](../../../2026-11-22/Probes/powershell-extract/README.md) |
| tsqlt | https://github.com/tSQLt-org/tSQLt | `4a921d0dacfb` | Apache 2.0 | [the cold run](../../../2026-11-19/Probes/cold-run/README.md) |
| dnn-platform | https://github.com/dnnsoftware/Dnn.Platform | `9bc6b06f4f15` | MIT | [the cold run](../../../2026-11-19/Probes/cold-run/README.md) |
| mojoportal | https://github.com/i7MEDIA/mojoportal | `ecbaf7f406ad` | Eclipse Public License 1.0 | [the .NET probe](../../../2026-11-19/Probes/dotnet-gaps/README.md) |
| utplsql | https://github.com/utPLSQL/utPLSQL | `01a89eae1b35` | Apache 2.0 | [the readers' grading](../../../2026-11-21/Probes/readers-gathering/README.md) |

The full commits are in `scripts/real-repositories/corpora.json`. Each licence was read from the checkout, since no record named mojoPortal's. AL-Go and AzureStack-Tools were not named in the brief; they are the other two PowerShell corpora the hand reading of 222 wires was judged on, and AzureStack-Tools is Windows PowerShell 5.1 operators' code, near the owner's own.

**The fetch.** Each corpus is an anonymous, shallow fetch of exactly its commit into `~/.cache/live-documentation/real-repositories`, outside this checkout. The seven took 25 s the first time, from 0.7 s for AL-Go to 7.4 s for AzureStack-Tools, and together the cache holds 871 MB. This machine's own git configuration has a credential helper, a user name and an e-mail address. The fetcher runs git with none of that: no global or system configuration, no prompt, an environment cut to what a fetch needs, and, since the root's review the same day, a home of its own in the cache that holds nothing. The cache was used from the second run on, each checkout checked against its commit with nothing changed or added.

[`anonymous-check.mjs`](anonymous-check.mjs) traces requests made with the fetcher's own environment (`gitEnvironment` in `fetch.ts`):
- **What a request carries.** `Host`, `User-Agent` (`git/2.56.1`), `Accept`, `Accept-Encoding`, `Pragma`, `Git-Protocol`, `Content-Type` and `Content-Length`; no `Authorization`, `Cookie` or `Accept-Language`.
- **The machine's language** (corrected 2026-11-27, at the root's word: "a request should not say what language this machine is set to"). The first trace, with an environment written by hand, showed no `Accept-Language`, but the fetcher's own environment kept `LANG` and `LC_ALL`, and its requests sent `Accept-Language: C, *;q=0.9` here (`LANG=C.UTF-8`). A machine set to English or German would have been named.
  - **The mend.** The fetcher now gives git `LC_ALL=C` and passes none of the machine's locale variables.
  - **What can reach the header.** [`locale-check.mjs`](locale-check.mjs) asked git against a host of this machine's own. Git takes the language from `LANGUAGE` as written, else from the locale of its messages (`LC_ALL`, then `LC_MESSAGES`, then `LANG`). Under `LC_ALL=C` it sends **no `Accept-Language` at all**, not a neutral one, whatever `LANG`, `LC_MESSAGES` or `LC_CTYPE` say. `LANGUAGE` alone gets past it: `LANGUAGE=de_DE:de` with `LC_ALL=C` sent `de-DE, de;q=0.9, *;q=0.8`. The fetcher has never passed `LANGUAGE`, and a test now fails if it or any other locale variable does.
  - **Held by `fetch.test.ts`.** Its environment case gives the machine German in every locale variable and fails if any reaches git. Its fetch case sets this process to `LANGUAGE=de_DE:de` and `LC_ALL=en_US.UTF-8` (a locale installed here, since an uninstalled one falls back to C and would prove nothing), and fails if the local host receives any `Accept-Language`. Against the fetcher before this mend it received `en-US, *;q=0.9`; now it receives none.
  - Git's messages, and so the table's reasons, are in English on every machine as a result.
- **A `.netrc` in the home folder** (corrected 2026-11-27, after the root's review). The fetcher first kept this machine's `HOME` and `USERPROFILE`, and curl, which git's HTTP transport uses, reads a `.netrc` there and sends its credentials for the host. The trace "carried no `Authorization`" held only because this machine has no `.netrc`. A decoy home with an invented login for `github.com`, traced both ways:

  | Request | Before the mend: this machine's home kept | After: the cache's empty home |
  | --- | --- | --- |
  | the public repository | no `Authorization` (the host asks for none) | no `Authorization` |
  | a repository the host does not hold, which it answers by asking for credentials | **`Authorization` sent**, the decoy's login | no `Authorization` |

  The fetcher now gives git `HOME`, `USERPROFILE` and `XDG_CONFIG_HOME` pointing at `<cache>/git-home`, emptied before every command, and keeps none of the machine's. `fetch.test.ts` holds it with no network: a host on this machine asks for credentials on every request, and the fetch runs with this process's home set to a decoy holding a `.netrc` and a `.gitconfig` for it. Against the fetcher before the mend the case failed, the decoy's login arriving as `Basic ZGVjb3ktbG9naW46ZGVjb3ktcGFzc3dvcmQ=`; after it, nothing arrives.

## How time and memory were measured, and how far to trust them

- **Wall time** runs from the spawn of `npm run live-docs:generate` to its exit. It includes npm's and tsx's start, about half a second.
- **Peak memory** is the kernel's own high-water mark of resident memory (`VmHWM`) for each process the command started, read every 100 ms. The table gives the largest, which is always the generator's. npm and tsx's launcher take 70 and 54 MiB beside it. A high-water mark misses no peak between readings; only growth in the last 100 ms before exit goes unseen.
- **Checked against the operating system's accounting.** [`cross-check.mts`](cross-check.mts) ran each corpus's scan again with [`peak-report.mjs`](peak-report.mjs) preloaded into every Node process, which writes the process's own `getrusage` peak as it exits. The two measures agreed within 1 MiB on every corpus:

  | Corpus | Sampled MiB | getrusage MiB |
  | --- | ---: | ---: |
  | dbatools | 561.9 | 561.4 |
  | azurestack-tools | 562.8 | 562.8 |
  | al-go | 583.9 | 583.2 |
  | tsqlt | 556.6 | 556.6 |
  | dnn-platform | 1,262.6 | 1,262.6 |
  | mojoportal | 906.9 | 906.9 |
  | utplsql | 216.9 | 216.9 |

  An earlier cross-check over four of them, made while building, agreed as closely; there utPLSQL's sampled peak was 1 MiB under its own, the one case of growth in the last interval.

- **From run to run** a peak moves, presumably with the garbage collector's timing. DNN peaked at 1,328, 1,453, 1,095, 1,373 and 1,263 MiB in five runs, and took 36 to 42 s; utPLSQL peaked between 185 and 223 MiB; the four PowerShell corpora moved by under 3 %. So one run's peak is good to about a quarter, which is ample against 8 GB, and is not an exact figure.
- **Not measured:** processor time; anything on Windows; the owner's machine itself. Off Linux the run says it did not measure memory and does not hold the cap, rather than guess a figure.

## Every surprise, and what is known of it

No scan crashed, so there is no crash to cut to its smallest input. These are what the run showed that a reader of the table should know. Nothing was mended.

1. **The kinds of the owner's code that no reader reads, or that the wrong reader reads.** Listed in "In short".
   - **Smallest input:** any file whose name ends in `.pks`, such as one holding `CREATE OR REPLACE PACKAGE p AS PROCEDURE x; END;`. No reader takes the extension (the list in `packages/engine/src/config/liveDocumentationConfig.ts`), so the tool names it among what no reader reads, as utPLSQL's section shows, and its facts are empty.
   - The PL/SQL grading of November 19 got round this by renaming each file to `.sql`, so its figures do not say what a stranger sees.
   - mojoPortal's scripts-as-`.config` were named by [the .NET probe](../../../2026-11-19/Probes/dotnet-gaps/README.md) ("defines them in `.config` files under `Setup/applications/*/SchemaInstallScripts/mssql/`, which no SQL reader reads today"). Counted here: 1,780 under the install and upgrade folders, by database: 423 SQL Server, 392 MySQL, 391 PostgreSQL, 375 SQLite, 155 Firebird, 44 SQL CE.
2. **Committed files that the folder's own ignore file names are left out.** dbatools loses 6: `.vscode/` (3 files), `.devcontainer/docker-compose.yml` and `docs/` (2). DNN loses 26, among them `Build/Tools/` (13), and mojoPortal 21. Git keeps every one, since git never ignores a file it tracks.
   - **Smallest input:** [`tracked-ignored.mjs`](tracked-ignored.mjs) commits `docs/Build.ps1` under a `.gitignore` that names `docs/`. Git calls the file not ignored; the preview leaves it out.
   - **Known since 2026-11-21:** [the leave-out record](../../../2026-11-21/Probes/leave-out/README.md#gitignore-held-to-git-rule-for-rule) counted the same 26 in DNN and said the Node host could still ask git for them. The owner's ruling of that day stands: "The list the user sees for ignore patterns is the source of truth for our software." On the command line, a list given still loses them.
3. **The preview's "kept" counts files the scan never maps.** The table's *kept* exceeds *mapped* by 6 (tSQLt) to 164 (DNN). [`kept-vs-mapped.cjs`](kept-vs-mapped.cjs) walked each corpus with its leave-out list applied by the `ignore` package, and counted the documents and lock files by discovery's own rules. On every corpus the walk's kept equals the preview's, and kept less documents and lock files equals mapped exactly. So nothing is lost there, but a person reading the preview is told the scan keeps files it gives no doc. The table's note says so.
4. **In this mode no doc is read back.** With `--stored-form-only`, the generator does not parse each doc with the grammar's reader before keeping it. That is the check that turned November 19's SQL crash into one named file, in `packages/generator/src/generatorCore.ts`: the read-back sits in the Markdown branch alone. So a doc the reader would refuse goes into the stored form unremarked. This was read in the code, not met in a run. The stored form's own reader read all seven back whole.
5. **The PowerShell reader costs about 300 MiB before its first file.** By [`floor.mts`](floor.mts), over a folder of one small file each, in two runs: `.ps1` 482 to 483 MiB, and every other kind tried (`.cs`, `.ts`, `.py`, `.sql`, `.txt`) 165 to 189 MiB. It is affordable on 8 GB. It is also why azurestack-tools' 274 files cost as much as dbatools' 1,973. Its cause was not looked for; the PowerShell grammar's WebAssembly is the first suspect.
6. **Text read by a rule, and said.** The table names every such file:
   - dbatools: 8 read as UTF-16 and 13 as Windows-1252.
   - mojoPortal: 2 as UTF-16 and 29 as Windows-1252, and one file not read as text, `Web/Data/sqlitedb/mojo-seed.db.config`, which is a SQLite database named `.config`.
   - AzureStack-Tools: 3 as UTF-16.
   - DNN: 3 as Windows-1252.
7. **Binaries count as "no reader".** AzureStack-Tools' 133 `.dll` and mojoPortal's 230 `.dll` are counted among the files no reader reads, while pictures are not. This was noted on 2026-11-19 ([Windows and the command line](../../../2026-11-19/Probes/windows-and-cli/README.md#7-kinds-of-file-no-reader-reads-reproduced-mended-7472cf09)) and is unchanged.

## What a stranger running the command would stumble on

- The first run needs git on the path and the network. After that the cache serves.
- On Windows and macOS the memory column is empty and the cap is not held. The table says so in its head. Stopping a run on Windows uses `taskkill /T`, which has never been run.
- The table goes to `dist/real-repositories` in this checkout unless `--output` names a place. The scans' own output (each corpus's two streams, its leave-out list, its stored form) stays in the cache under `runs/`, since a stored form holds a corpus's names and comments.
- `--only` takes a corpus's name exactly as the list writes it. A name not in the list is refused with the list's names.

## Forks decided here, each reversible

- **The stranger's route is the one that writes nothing into the folder:** the leave-out preview, then `--stored-form-only`. It is not the README's quick start, which writes `.live-documentation/` into the folder. This route also skips the doc read-back (surprise 4). The work item's "nothing leaves the machine" and the scanning page both point at the stored form.
- **`--use-gitignore` without `--propose`.** The preview's proposals are a person's to accept. On DNN its one proposal, `/Packages/`, would leave out a committed folder.
- **The heap at 2,048 MiB as well as the resident cap at 8,192 MiB,** because on the owner's machine the heap is the first limit a growing scan would meet.
- **Checkouts as stored:** no line-ending conversion, symbolic links as plain files, no hooks, so that Linux and Windows read the same bytes. Whether the Windows job should also scan a CRLF checkout, as Git for Windows makes one by default, is that job's question.
- **Two more PowerShell corpora** (AL-Go, AzureStack-Tools), at the commits already judged.
- **Counts by kind of file,** read from the stored form the scan wrote, by extension. Not by language name, since the tool's own count of what no reader reads uses extensions.
- **Every message cut to its first line and 240 characters,** marked when cut. A reason's later lines stay with it and are never shown apart, since they may quote what was read.

## Commands refused, and one mistake

- The harness refused two commands as naming git in a form it could not verify stayed inside the worktree: a chain of `cat`, `git --version` and `grep`, and a loop over the corpora whose only mention of git was the option `--use-gitignore`. The first was split into plain commands; the second became a script in scratch.
- **A mistake of mine:** to read an environment variable I ran `npx node -e …`. npx fetched the registry's `node` package into its own cache and ran it, preinstall script included. Nothing in this repository changed. I removed that cache entry (`~/.npm/_npx/1838e33cf768caf6`).

## Not in this milestone

The Windows job, agreement with each language's own parser, a crash become a test (there was none), and anything in the Explorer.
