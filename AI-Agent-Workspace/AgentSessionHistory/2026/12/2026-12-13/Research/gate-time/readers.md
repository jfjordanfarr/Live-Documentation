# Reading public projects after the Windows path changes

The Linux run of `npm run proof:real-repositories` began with the C# and Go changes in the working tree on top of `605daeb7a`. The [hosted Windows check](../../../../../../../docs/internal-tooling.md#proven-on-windows) still needs another run. The full local checks overlapped these scans from 03:56:51 UTC. Do not compare elapsed time with a run on an idle machine.

The [verdict on the written report](../../../../../../../scripts/windows-proof/real-verdict.ts) passed for all 20 corpora. I also ran [the same check as `--strict`](../../../../../../../scripts/real-repositories/expectations.ts) separately on the report’s `corpora`. No broken hand-checked procedures or lost lines. The known procedure misses remain 59 in BugNET, 38 in Appleseed and 60 in Subtext.

The scan mapped 114,400 files across the runs, with zero reported unread or unmapped files. Some runs cover parts of the same project. A file with no reader or with some unread lines can still have an entry. The following rows are from the generated report.

Run from 2026-12-13T03:44:18.938Z to 2026-12-13T04:22:11.199Z, by this repository at `605daeb7aa7f51581d726f3d494e632ac38d8e2f`, with 21 changed files not committed.
On linux x64, 20 processors, 64,238 MiB of memory, Node v26.13.1, git version 2.56.1.
Each scan was held to 8,192 MiB of resident memory, 2,048 MiB of heap and 1,800 seconds.

| Corpus | Ended | Seconds | Peak MiB | Kept | Left out | Mapped | Not mapped | Unsupported | Lines not read |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| dbatools | finished | 36.6 | 581 | 1,996 | 6 | 1,995 | 0 | 118 | 46 |
| azurestack-tools | finished | 9.7 | 574 | 314 | 0 | 313 | 0 | 73 | 9 |
| al-go | finished | 16.0 | 577 | 508 | 0 | 505 | 0 | 130 | 30 |
| tsqlt | finished | 4.2 | 567 | 471 | 0 | 469 | 0 | 109 | 3 |
| dnn-platform | finished | 84.0 | 838 | 10,914 | 26 | 10,854 | 0 | 1,632 | 20 |
| mojoportal | finished | 57.5 | 667 | 7,943 | 21 | 7,904 | 0 | 2,736 | 0 |
| utplsql | finished | 2.5 | 225 | 613 | 0 | 612 | 0 | 478 | 0 |
| bugnet | finished | 19.2 | 421 | 2,702 | 4 | 2,700 | 0 | 950 | 0 |
| appleseed | finished | 41.5 | 981 | 6,667 | 26 | 6,625 | 0 | 1,148 | 1 |
| subtext | finished | 15.9 | 322 | 2,739 | 155 | 2,717 | 0 | 210 | 0 |
| websitepanel-trunk | finished | 55.6 | 704 | 3,965 | 0 | 3,965 | 0 | 675 | 0 |
| websitepanel-svn | finished | 1025.8 | 1,936 | 45,252 | 0 | 45,247 | 0 | 7,766 | 0 |
| news-articles | finished | 7.8 | 229 | 774 | 0 | 774 | 0 | 512 | 0 |
| eshop-modernizing | finished | 30.1 | 634 | 1,299 | 0 | 1,298 | 0 | 266 | 3 |
| blogengine | finished | 33.0 | 410 | 2,256 | 0 | 2,248 | 0 | 199 | 0 |
| lazywinadmin-powershell | finished | 6.7 | 561 | 178 | 0 | 178 | 0 | 7 | 8 |
| bitwarden-sql | finished | 6.8 | 246 | 787 | 0 | 786 | 0 | 2 | 0 |
| bitwarden-whole | finished | 452.4 | 908 | 8,906 | 3 | 8,810 | 0 | 417 | 9 |
| wcf-samples | finished | 33.1 | 356 | 4,206 | 0 | 4,206 | 0 | 1,001 | 0 |
| websitepanel-branches | finished | 251.1 | 1,363 | 12,194 | 0 | 12,194 | 0 | 2,109 | 0 |

*Kept* and *left out* are the leave-out preview's counts. Of the kept files the scan gives no doc to documents (Markdown, a readme, a licence) and lock files, which it reads as documentation, so *mapped*, what the stored form holds, is smaller by those and by the files it could not map. *Not mapped* is what the tool named as not mapped or not read; *unsupported* is its own count of the files whose docs say no reader read them, pictures, fonts and recordings apart. *Lines not read* counts the files whose docs say their reader could not read some of their lines.
