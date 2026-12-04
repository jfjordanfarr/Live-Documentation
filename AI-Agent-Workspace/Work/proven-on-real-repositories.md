---
kind: issue
state: open
milestone: december-showing
order: 40
opened: 2026-11-20
value: The map does not lie
also: It meets you where you are
---
# Proven on real repositories, on Linux and on Windows

**For the owner.** Your bar, in your words: "I wouldn't dare run anything on that machine until I'm really confident our software has been battle-tested against many others." The runs on real public code so far were one-off, inside probes; nothing on `main` repeats them. This is the evidence you asked for, kept standing.

**Done when.** One command scans a pinned list of public repositories shaped like your work's and writes a table you can read: for each, whether it finished, how long it took, its peak memory under a cap the size of your work machine's, which files could not be mapped and why, and how far each reader agrees with its language's own parser. The same table comes from a Windows runner.

**Rests on.** Public repositories standing in for code nobody here may see. What they lack shows only at the first scan at work, and by the owner's word of 2026-11-21 nothing of that scan can be carried back.

**Waiting on the owner.** Nothing blocks it. Public repositories that resemble your work's, which you offered to look for, join the list as they come.

## Tasks

### The run, as one command over a pinned list
- state: active
- holds: the command and its first table are on the day branch of 2026-11-27 (`55d071480`), on Linux; not yet scheduled in CI, not yet run on Windows, and with no column for agreement with each language's own parser
- evidence: `npm run proof:real-repositories` and [its first table and notes](../AgentSessionHistory/2026/11/2026-11-27/Probes/real-repositories/README.md), reviewed by root on 2026-11-27 ([the day's record](../AgentSessionHistory/2026/11/2026-11-27/2026-11-27.1.record.md#work-notes-turn-4)); since 2026-12-04, written and not yet run, `.github/workflows/windows.yml` runs it daily and on demand on Windows and Linux, each corpus held to finish with every file mapped and its stored form held byte for byte across the two ([the builder's account](../AgentSessionHistory/2026/12/2026-12-04/Probes/windows-proof/README.md))

Begin with the corpora already used: dbatools (1,790 PowerShell scripts), tSQLt, DNN Platform (.NET Framework, 10,776 docs), the second Web Forms application of the .NET record, and utPLSQL. Anonymous shallow clones at pinned commits, nothing of this project in any request. Scheduled in CI and run before a landing of reader code, never on every push.

**The first table (2026-11-27).** Seven public repositories, AL-Go and AzureStack-Tools added to the five above. Every scan finished, named no file it could not map and wrote nothing into the folder it read, under a 2 GiB heap and an 8 GiB cap. The largest, DNN Platform's 10,750 files, took 36.5 s and peaked near 1,370 MiB; a peak moves by about a quarter from run to run. The fetch carries no credentials, no stored configuration and no language of the machine: root's review found that git was still given the machine's home folder, a test then showed a decoy `.netrc` reaching a host, and both that and the locale's `Accept-Language` header were mended before the merge.

**What the table showed that a colleague would not see on the map**, each a matter for [the readers](readers-on-main.md) and none mended here:
- Oracle package and type files are read by no reader: 411 of utPLSQL's 589 files (`.pks`, `.pkb`, `.tps`, `.tpb`). The earlier PL/SQL grading renamed them to `.sql`, so its figures did not show this.
- SQL Server scripts under other names: DNN's 299 `.SqlDataProvider` files are not read, and mojoPortal's 1,780 scripts kept as `.config` are read by the .NET configuration reader, which finds nothing in them; the table counts those as read.
- DNN's 87 `.vb` files are not read.
- The PowerShell reader costs about 300 MiB before its first file.

### A crash becomes a test
- state: open
- holds: not begun
- evidence:

Every failure the run meets is cut to its smallest input and added to the reader's cases, the rule the owner keeps at work: "anything which hurts us sufficiently badly becomes another test case".

**A hazard found on 2026-11-27, read in the code and not met in a run:** the run scans with `--stored-form-only`, and in that mode the generator does not read each doc back before keeping it. That read-back is the check that turned November 19's crash into one named file. So the run as it stands could pass over the kind of failure this task exists to catch.

### A scan's report that holds no source text
- state: open
- holds: not begun
- evidence:

Counts by language, files not mapped with their reasons, time and memory. **Changed 2026-11-21:** it was to be pasted back from work, and the owner's answer is "Nothing leaves the machine". So it is a report for their own eyes on that machine, shown by the tool where the scan ends, plain enough that they can say in their own words what it found.
