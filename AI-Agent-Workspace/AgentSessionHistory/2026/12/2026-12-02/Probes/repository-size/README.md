# Where the repository's weight sits, and what a rewrite of history could give back

Historical: a measurement of 2026-12-03, between 01:56 and 02:07 UTC by the clock, by root (Claude Code, Fable 5.2), on `day/2026-12-02` at `3c9ea3b5b`. It reads git and changes nothing.

## The question

The owner, in [Turn 6](../../2026-12-02.1.record.md#turn-6), on root's recommended rule for pictures: "is it crazy for us to shrink the size of the repo by doing some utterly terrifying history rewrites based on squashes of all the commits which made up each given "dev day"? I know _history_ ends up taking up a lot of space, but it's possible that what you're describing is the pure just-shallow-clone being too big".

## What ran

- [repo-anatomy.mjs](repo-anatomy.mjs), `node repo-anatomy.mjs HEAD`: every object reachable from any ref, with the size git stores it at (`%(objectsize:disk)`, after compression and after one version is stored as its difference from another), sorted into kinds, and into what the tip's tree still holds against what only history holds. Its output is [anatomy.txt](anatomy.txt).
- A clone without the pictures, made from this working copy and then removed: `git clone --filter=blob:none --no-checkout` (every commit and directory listing, no file contents), `git sparse-checkout set --no-cone '/*' '!/AI-Agent-Workspace/**/*.png'` and the same for `.jpg`, `.jpeg`, `.webp`, `.webm`, `.gif` and `.zip`, then `git checkout`.
- GitHub's two pages on size, read on 2026-12-03 through the harness's page reader: [About large files on GitHub](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github) and [Repository limits](https://docs.github.com/en/repositories/creating-and-managing-repositories/repository-limits).

## What it says

| | Stored, MiB | Share |
| --- | ---: | ---: |
| Everything reachable | 1,443.4 | 100% |
| Files in the tip's tree | 1,322.7 | 91.6% |
| Held by history alone | 120.7 | 8.4% |

Git stores each distinct file content once, however many commits name it. A picture committed and never changed costs its size once, whether its day has one commit or sixty. Squashing a day frees only what was added and then replaced or deleted inside that day, so every dev day squashed could give back at most the 120.7 MiB, and in fact less, since much of that was replaced on a later day.

Of the tip's 1,322.7 MiB:

| Kind | Stored, MiB | Files |
| --- | ---: | ---: |
| PNG pictures | 1,050.7 | 5,197 |
| Video (`.webm`) and other moving pictures | 163.9 | 75 |
| Browser traces and reports (`.zip`), with other files | 62.6 | 892 |
| The record's text | 19.6 | 3,102 |
| JPEG pictures | 18.7 | 130 |
| Code | 4.1 | 1,246 |
| Live Docs and design documents | 2.3 | 1,480 |

Pictures and video are 1,233 MiB, 85% of everything stored. Every word of the record, all of it, is under 20 MiB.

By the day folder a picture sits in: October's 28 dev days hold 230 MiB (8 a day), November's 25 hold 952 MiB (38 a day). December 2 holds 14.9 MiB, with 3.4 more that were replaced within the day, the one part a squash of that day would free.

The clone without the pictures: `.git` at 49 MiB against 1.4 GiB, holding all 2,799 commits of the branch; 159 MiB of files on disk. Not tested: that the gate passes in such a clone.

A rewrite of any kind gives every commit after its first change a new name. The record, Memory and the design documents cite a commit by its name in 1,946 places (`` `[0-9a-f]{9}` `` counted over their markdown).

GitHub, as its pages read on the date above: "We recommend repositories remain small, ideally less than 1 GB, and less than 5 GB is strongly recommended"; a recommended maximum of 10 GB for the `.git` folder; a file warned of at 50 MiB and blocked at 100 MiB; one push at most 2 GB. None of the repository figures is an enforced limit.

## What it asks for

- No squash: it cannot reach the weight, and it would cost the names the record cites.
- A rule for which pictures are committed from here on, since the weight is pictures in the present tree; it is in [the workspace guide](../../../../../../README.md#which-pictures-are-kept).
- The clone without the pictures offered to whoever wants the code and the words alone, and tried in CI, which today fetches everything at each run (`fetch-depth: 0` in `.github/workflows/ci.yml` and `pages.yml`).
- Held in reserve, and the only thing that would shrink what is already stored: the old pictures drawn again smaller through all of history, once. Root's sample of 2026-12-02 put JPEG at 46% of the PNG bytes, which would bring the repository to roughly 0.7 GiB. It costs every commit's name and exact pixels, and it reverses the owner's rule of 2026-11-21 against rewriting; root would not raise it again before the repository reaches 4 GiB.
