# Lines to what the caller's solution holds: the third form, beside "none" and "one of these"

_Historical evidence, 2026-12-04, builder `sql` for that day's root. The `lines-*` pictures are of a **trial that is not in the product**. It stands on the branch `sql-trial-project-members` at `98c56bbce`, and is not merged without the owner's word. The `none-*` pictures are the product as it stands on the builder's branch after `8253afdb5`. The record, numbers and made cases are in [the sixth milestone's section](../../Probes/sql-database-bounds/README.md#a-projects-own-list-of-its-files-as-the-tie-measured-sixth-milestone). It is not kept current._

## The question the pictures put

A file calls a stored procedure by name, and two or three scripts of the scan create a procedure of that name: an install script and the upgrades after it. The day has three answers to compare:
- **None** (the product): no line to any of them; the run says how many names were left so.
- **"One of these"** (the census's trial, [its pictures](../one-of-these/README.md)): the name kept on the file with the scripts that may create it, and no line.
- **Lines to what the caller's solution holds** (this trial): a line to every creator that shares a solution with the caller, when all are written for one engine.

## The pictures

All are of `DAL/Modules/DiscussionDB.cs` in Appleseed's real scan, pinned on the Local Map with its reader panel open, as the census's are: the same file, palettes and framing, taken by [lines-stills.mts](../../Probes/sql-database-bounds/lines-stills.mts). `graphiteVivid` is the default palette and `paper` the light one. The reader pictures are scrolled to the dependencies.

| Files | What they show |
| --- | --- |
| `none-*-page.jpg`, `none-*-reader.jpg` | **None.** Two dependencies: `Config.cs`, and `1.2.8.1727.sql` for `rb_DiscussionIncrementViewCount`, the one procedure only one script creates. The six others are not on the page. |
| `lines-*-page.jpg` | **Lines.** The map draws 17 lines into the file's card from three scripts, `1.2.8.1630.sql` (4), `1.2.8.1706.sql` (6) and `1.2.8.1727.sql` (7). |
| `lines-*-reader.jpg` | The dependencies: one row for each procedure in each script, the same procedure three times over. |

## What the builder saw

- **The lines are true and say the wrong thing loudest.** Each line says "a procedure of this name was created here". All seven procedures are last created by `1.2.8.1727.sql`, which is the definition the code runs, since Appleseed's installer runs the scripts in `History.xml`'s order. Nothing on the map or in the panel tells that script from the two before it. A person following the trail arrives at three places and is not told which one is the answer.
- The panel grows from two rows to eighteen, and the rows differ only in their version number. The first screen holds four procedures of `1.2.8.1630.sql`, the oldest.
- On the map the three scripts stack into one column and their lines merge into a single bundle at the card. The bundle reads as "this file depends heavily on the Scripts folder", which is fair, but not which script holds what.
- "None" is clean and quiet, and it hides six of seven procedures. Nothing on the card says they were left out, the same fault root saw in "one of these".

What would answer the question is a line to the last script in the installer's order, and the history behind it on request. The measurement says that order is written in the corpus. The product does not yet read it.
