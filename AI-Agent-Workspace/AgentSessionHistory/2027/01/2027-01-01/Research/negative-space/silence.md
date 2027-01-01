# Silence, measured (January 1, 2027)

Written with the product's own code from the prepared pages (`silence.mts`, `whose.mts`, `longest.mts`, `vary.mts`, `missed.mts`). Silent means: in the recording as saved to MP3, a stretch more than 40 dB under its loud places. Pauses of a second or more are sorted by what was done in the calendar that passes meanwhile.

| Song | Length | Silent | Nothing was done | Work in files without a voice | Work told with another stroke |
| --- | ---: | ---: | ---: | ---: | ---: |
| BugNET, years | 1.2 min | 31% | 21.7% | 0 | 7.6% |
| BugNET, months | 2.5 | 20% | 15.1% | 0 | 3.9% |
| BugNET, weeks | 8.9 | 34% | 29.9% | 2.1% | 1.1% |
| ripgrep, years | 1.9 | 13% | 8.1% | 0 | 1.1% |
| ripgrep, months | 5.0 | 20% | 16.6% | 0 | 0 |
| ripgrep, weeks | 18.8 | 41% | 32.1% | 5.2% | 0.6% |
| Requests, years | 2.7 | 9% | 3.5% | 3.7% | 0 |
| Requests, months | 7.6 | 21% | 8.2% | **10.6%** | 0 |
| Online Boutique, years | 1.5 | 10% | 2.7% | 2.0% | 2.1% |
| Online Boutique, months | 4.2 | 17% | 4.3% | **6.5%** | 2.5% |
| Online Boutique, weeks | 18.0 | 41% | 15.3% | **19.5%** | 2.3% |
| Grape, months | 8.0 | 6% | 4.2% | 0 | 0 |
| NVDA, years | 3.5 | 1% | 0.8% | 0 | 0 |
| NVDA, months | 9.8 | 1% | 0.5% | 0 | 0 |

The rest of each silence is shorter than a second. Pieces over 25 minutes were not recorded.

**How long a real pause sounds** (calendar.ts: "many such in a row are one"). BugNET at Years: 191 days 5.0 s, 216 days 5.9 s, **587 days 4.1 s**. At Months: 116 days 4.8 s, **587 days 3.3 s**. ripgrep at Weeks: pauses of 14 to 31 days 6.2 s in the middle, of 31 to 92 days 5.8 s, of 92 days and more 6.2 s.

| Bars with no work that the piece leaves out | Years | Months | Weeks |
| --- | ---: | ---: | ---: |
| BugNET | 21% of the calendar | 37% | 56% |
| ripgrep | 0 | 8% | 36% |
| Requests | 0 | 4% | 24% |
| Grape | 0 | 2% | 21% |

**Longest silences.** Requests, months: 13.0 s at 7:23, July 20 to December 26, 2026: 13 changes lie in it (workflows, `.pre-commit-config.yaml`). The next, 9.6 s, has one. BugNET, months: 4.0 s for 2017-02-25 to 2019-05-08.

**Changes that the piece does not contain at all** (git's own count without merges against `moments`):

| | In git | Told | Why the others are not |
| --- | ---: | ---: | --- |
| NVDA | 23,629 | 12,023 (51%) | 11,303 touch only what the map leaves out: translations (`source/locale`: 7,583 changes) and the user guide |
| Requests | 4,868 | 3,611 (74%) | 1,257 touch only `.rst` documents, LICENSE, AUTHORS and the like, or files between two samples |
| ripgrep | 2,316 | 2,138 (92%) | mostly `Cargo.lock` |
| BugNET, Online Boutique, Grape | 671, 2,663, 2,541 | 98%, 98%, 100% | |
