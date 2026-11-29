# The Memory documents measured before they are condensed

This is a record of 2026-11-29. It is historical, not a current document. The owner asked that day that the Memory documents over the file tool's limit be condensed by the root, losslessly ([Turn 2 of the day's record](../../2026-11-29.1.record.md#turn-2)). These are the measurements taken before any file was touched, each by a script kept here and run from the repository's root. The method the condensing follows is [the rearrangement of November 18](../../../2026-11-18/Probes/memory-rearrangement/README.md).

## The limits, as the file tool stated them that day

A file asked for whole is refused above 256 KB. Any one read, whole or by lines, hands back at most 25,000 tokens. `owner.md` is 254,715 bytes and 88,534 tokens by the tool's own count, 2.9 bytes a token, so one read is about 70 KB of these documents. The four files took twenty-three reads.

## Sizes

| File | Bytes on 2026-11-29 | Bytes after the pass of 2026-11-19 | Lines |
| --- | --- | --- | --- |
| `direction.md` | 457,748 | 240,217 | 517 |
| `narrative.md` | 293,444 | 238,500 | 476 |
| `owner.md` | 254,715 | 167,214 | 462 |
| `ideas.md` | 114,536 | 92,451 | 200 |
| All four | 1,120,443 | 738,382 | |

The largest sections: in `direction.md`, Next 122,155 bytes, The 2D Local Map 88,853, The 3D Local Map 57,297, Open with the owner 37,866; in `owner.md`, How they work with an agent 139,786; in `narrative.md`, November 2026 88,037 and October 2026 57,088.

## What is the owner's words, and what stands in two files

`node quoted-and-shared.mjs`: quotations of 40 characters or more, paired within a line, code spans set aside.

| File | Quotations | Bytes quoted | Share of the file | Also word for word in another Memory file |
| --- | --- | --- | --- | --- |
| `owner.md` | 532 | 104,499 | 41.0% | 10,381 bytes in direction, 2,327 in the narrative, 1,020 in ideas |
| `direction.md` | 707 | 114,202 | 24.9% | 18,279 bytes in owner, 4,317 in the narrative, 2,166 in ideas |
| `narrative.md` | 649 | 70,087 | 23.9% | 12,185 bytes in owner, 8,324 in direction |
| `ideas.md` | 144 | 25,663 | 22.4% | 3,169 bytes in direction, 1,778 in owner |

Link targets take 53,456 bytes of `direction.md`, 35,136 of the narrative, 24,013 of `owner.md` and 10,045 of `ideas.md`.

**What this refutes.** Root expected that holding each quotation in one file only would be the large saving. It is not: about 18 KB of `direction.md` and 12 KB of the narrative. The quotations are not what grew.

## Where direction.md grew

`node next-and-open-quotations.mjs`: quotations of 12 characters or more in two sections, and where else each stands.

| Section | Bytes | Quotations | Bytes quoted | Found nowhere else in Memory |
| --- | --- | --- | --- | --- |
| Next | 122,154 | 130 | 16,089 | 72 quotations, 11,572 bytes |
| Open with the owner | 37,865 | 52 | 4,172 | 21 quotations, 2,176 bytes |

So about 106 KB of Next is root's own telling of work that has landed, day by day, under headings that say "kept for provenance until the next subject-rearrangement pass". The file's own rule, in its first paragraph, is that a finished item leaves Next with its lasting facts filed under its subject and that a day's telling is never appended. The 72 quotations that stand nowhere else sit mostly in three blocks (the showing at the owner's work, the owner's asks of November 18, their answers of November 21 on the road), each of which belongs under a subject and is moved there whole.

## The first pass: direction.md's Next section, in place on 2026-11-29

`direction.md` went from 457,748 bytes to 416,901, and its Next section from 122,155 to about 13,200. The text before is `git show aedf39f4c:AI-Agent-Workspace/Memory/direction.md`.

**How.** [build-direction.mjs](build-direction.mjs) takes the committed file and two pieces root wrote, [the new Next](direction-pieces/new-next.md) and [the passages set under their subjects](direction-pieces/inserts.md). Wherever a piece wants the owner's words, or a whole old entry, it names the old line and the script copies it, so nothing of theirs was retyped. Twenty-three passages were placed. Two edits were made to the built file by hand afterwards: the date in its first line, and the note there on this pass with a check for whoever closes a day.

**What moved whole, and where:** the owner's answers of 2026-11-21 (old lines 54 to 68) to The first visit, delivery and sharing, and two of them (60, 62) to The product and its horizon; what strangers stumbled on, the playtest instrument and the design system's state (70, 88 to 90) to How design questions reach the owner; Unpin others, and open against pinned (95, 96) to Pins, clicks, search and paths; the camera that frames what is pinned (98) to The zoom; the history's two knobs (93) to The history; Tuning's reset and the stranger's journey (94, 109) to The first visit; the archive's next effort (100) to The workspace and its records.

**What root wrote anew, shorter,** each from an entry that was mostly a day's telling: old lines 40, 42, 43, 44, 50, 74 to 82, 84, 92 and 97, as eighteen entries under their subjects. Their days' tellings are in the summaries the new Next links in one line.

**What left, and why.** Old lines 9 to 13, 24 to 38, 41, 46, 47, 72, 86, 91, 99 and 102: landings told day by day, ranked lists since done, and headings of those lists. Each lasting fact in them was looked for under its subject and added where it was missing (the stored form's sink and the command line's twin; the defaults of 2026-11-24 and 25; lines between files in the 3D tree).

**The mechanical check** ([qc.mjs](../../../2026-11-18/Probes/memory-rearrangement/qc.mjs), then [dropped-quotations-elsewhere.mjs](dropped-quotations-elsewhere.mjs)): of the old file's 986 quotations of twelve characters or more, 975 stand in the new; ten more stand word for word in `owner.md` or `ideas.md` (the owner's words on reaching `main`, on the showing, on the estate sample, on the Memory pass; one of the page as a texture); one stands in neither, "Documents linked", a label of the page inside a telling of 2026-11-19. No quotation in the new file is absent from the old. Links: 1,770 checked over the four Memory files, none broken. Of the old file's 597 link targets, 23 are no longer cited: the records and landing probes of 2026-11-23 to 25, work notes of 2026-11-18 and 19, two probes of 2026-11-19 (the whole stage on `main`, the Playwright upgrade), two work items linked elsewhere by their sections, and two anchors of this file's own.

**Two independent readers,** given a part of the old Next and the whole draft and none of root's notes ([A](direction-reader-A.md), old lines 5 to 82; [B](direction-reader-B.md), old lines 84 to 116):

| | Entries | Carried | Weaker | Changed | Missing, rightly left | Missing, a loss |
| --- | --- | --- | --- | --- | --- | --- |
| A | about 150 | about 111 | 2 | 2 | about 31 | 5 |
| B | 86 | 44 | 10 | 2 | 29 | 1 |

The six losses, each restored after root checked it against the old text or the code: that a documentation reference is a relation of its own on `main` (the draft had carried, word for word, two older sentences saying it was not); that the parity table is built; that each dev day cuts its branch from `main` after checking the last day's branch is not past it; that no mirrored table of the suite's ten maps is kept; the 2D map's own drawing cost among what is still owed; and that turning the optimizing tier off was measured slower on real PowerShell and ruled out, which a probe still lists as a way. The weakened entries were mended with the readers' sentences or root's own. Declined: none.

**What the readers found that the script could not,** and that the method keeps: passages moved whole carry their staleness with them. Seven statements that were already out of date in the old file were corrected in this pass with dated notes (Node; the 3D budget of drawn files; the description line kept when zoomed out; the playtest ladder "running"; the narrative task "not yet run"; "in flight, not landed" of two things on `main`; a browser that refuses WebGL), each against the code or the commits.

**Not done in this pass.** Open with the owner (37,866 bytes, eleven dated lists, many of them answered) is untouched. The owner's answers of 2026-11-21 stand whole under The first visit and want arranging by subject. The 2D Local Map (102,729 bytes) and the 3D Local Map (59,994) were added to and not condensed. `owner.md`, `narrative.md` and `ideas.md` are as they were, but for one stale entry of `ideas.md` brought level.
