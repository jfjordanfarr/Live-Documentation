# The standing run on the merged state of 2026-12-04, before the gate

Historical: one run of `npm run proof:real-repositories`, made by the root (Claude Fable 5.2) from 09:02 to 09:25 UTC on 2026-12-04 at `8dcad909b`, the day's branch with seventeen builders' handbacks merged and none gated. Each builder had run the corpora its own rule touched on its own branch; this is the first run of all seventeen corpora on the rules together.

- [The table as the run wrote it](table-at-8dcad909b.md), whole.

## What it shows

- **Every line read by hand holds on every corpus:** no false line drawn, no true line lost (dbatools, tSQLt, mojoPortal, WebsitePanel's trunk, eShop, BlogEngine, Bitwarden's database project and the rest; the figures are in the table under each corpus, "Held to N lines read by hand").
- **Appleseed's procedures: 17 joined where 47 were, 30 broken, 8 known misses.** Each broken row wants a C# call joined to two or three scripts of `Setup/Scripts/`, the portal's install and upgrade scripts named by version, each of which creates the procedure again. The cause is the rule merged an hour earlier that every reader joins a SQL name to the one script that creates it and to none when several do (`soleCreator`): it treats one database's history, where each line is true, as it treats another engine's or another solution's copy, where each is false. The builder of that rule had run mojoPortal, tSQLt, Bitwarden and BlogEngine, not Appleseed.
- **WebsitePanel's whole export still runs out of heap** (45,252 files, 2,468 MiB after 697 s), the row kept failing since the morning.
- **Peak memory** on the three largest that finish: DNN Platform 1,395 MiB, Appleseed 1,023, mojoPortal 977.
- **The run's exit code was 0** with 30 rows broken.

## What was done

Sent back to the rule's builder at 09:27 UTC with the hand reading's verdict and root's reading of the cause: measure a sequence (one database's install and upgrades) against alternatives (engines, solutions, copies) on every corpus that has a hand reading, build the rule that tells them apart if one draws no false line, and otherwise hand back the numbers for a ruling between "none" and "every creator". The thirty rows are not to be made expected misses to bring the run level.

## The second run, strict, after the ruling and the mended grammar

`npm run proof:real-repositories -- --strict` from 10:46 to 11:04 UTC at `b45f5264e` (twenty-three handbacks merged, the rule on a name several scripts create ruled and said, the C# grammar mended): **exit 0, no place broken and no true line lost on any corpus.**

- [The table as the run wrote it](table-at-b45f5264e-strict.md), whole, now with a column of lines no reader could read.
- Appleseed's procedures: 17 joined, 17 rightly joined to nothing, 38 known misses (the 8 of the morning and the 30 the ruling leaves undrawn, each with its reason), none broken.
- Every line read by hand as in the first run, and BlogEngine's 17 false lines of the morning still not drawn.
- WebsitePanel's whole export still runs out of heap (2,476 MiB after 631 s). The strict mode judges the oracles, not a scan that did not finish; that row stays the table's one failure.
- Lines no reader could read: dbatools 46, AL-Go 30, DNN Platform 29, AzureStack-Tools 9, lazywinadmin 8, tSQLt 3, eShop 3, mojoPortal 1, Appleseed 1; none on the other eight.
- Faster than the first run on every corpus (DNN 92 s against 137, Appleseed 43 against 90): the first ran beside eight builders.
