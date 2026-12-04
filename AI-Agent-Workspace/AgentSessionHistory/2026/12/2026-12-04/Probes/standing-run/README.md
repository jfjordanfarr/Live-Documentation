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
