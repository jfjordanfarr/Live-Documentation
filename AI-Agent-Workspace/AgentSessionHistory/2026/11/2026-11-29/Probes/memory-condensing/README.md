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

**How.** [build-direction.mjs](build-direction.mjs) takes the committed file and two pieces root wrote, [the new Next](direction-pieces/new-next.txt) and [the passages set under their subjects](direction-pieces/inserts.txt). Wherever a piece wants the owner's words, or a whole old entry, it names the old line and the script copies it, so nothing of theirs was retyped. Twenty-three passages were placed. Two edits were made to the built file by hand afterwards: the date in its first line, and the note there on this pass with a check for whoever closes a day.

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

**Not done in this pass.** Open with the owner (37,866 bytes, eleven dated lists, many of them answered) is untouched (it was arranged in the second pass, below). The owner's answers of 2026-11-21 stand whole under The first visit and want arranging by subject. The 2D Local Map (102,729 bytes) and the 3D Local Map (59,994) were added to and not condensed. `owner.md`, `narrative.md` and `ideas.md` are as they were, but for one stale entry of `ideas.md` brought level.

## The second pass: Open with the owner arranged by subject, on 2026-11-29

**What it did, and what it did not.** The section went from 37,866 bytes in eleven dated lists to about 14,500 in one list by subject. The file did not shrink: 416,901 bytes before, 417,776 after. Nearly everything the old lists held beyond the questions themselves was the only place in `direction.md` that held it, so it moved under its subject instead of leaving. This pass bought a list a root can use and a person can read, and several stale statements corrected; it bought no bytes. The text before is `git show 066289c77:AI-Agent-Workspace/Memory/direction.md`.

**How.** [build-section.mjs](build-section.mjs), the first pass's script with the section named and a third directive that swaps one passage of an old line, over [the new section and the passages set under their subjects](open-pieces/). Twenty-one blocks were placed; the owner's words were copied from the old lines by the script.

**What moved, and where.** The survey of what can be taken back, the fork on Back, and the owner's two answers of 2026-11-20 on a pinned sphere's click and on undo: to Pins, clicks, search and paths, as one entry with two beneath it. The mirror's raising, decision and transition: to the same section, beside the route's entry. What strangers did with Framing and Arrival: to the camera's entry under The zoom. Their answers of 2026-11-20 on documents and assets, on every scanned file having an entry, and on SQL's catalog names; a submodule's files; what an `exclude` pattern means; reading that does not depend on nesting: to Engine and docs. The kept worker and the parent's summary reused, and the caches removed: to The history. The linked server's line: to the World Map's entry on scans as pieces, where a sentence had still said it was not answered. What their Chrome showed of a local page and its shortcut, and where the command line keeps its list: to The first visit. The two holds in the lane, the refused command reached another way, and the press's bound: to Verification and the gate. Why a branch for each dev day, with the proposal's counts; the exports and the digest: to The workspace and its records.

**What left the list as answered or overtaken,** each found under its subject first: the Step default (With Its Lines since 2026-11-24); Drag (every drag swings, 2026-11-23); the 3D start's veil (the budget of 2,048); Wire Answers; where the command line keeps its list; the linked server's line; the 3D settle's tail (green on 2026-11-27); the pull-back forms and Arrival Waits (their choice of 2026-11-22); Next Step beyond the hops (the default today); Flow as the default; which line was the "visual nightmare"; the two glows (their choice of 2026-11-27); the README's four pictures (retaken 2026-11-24); the design philosophy's wording and the work items' field (their answers of 2026-11-22, which the philosophy's own entry still called not answered).

**What joined the list:** today's two questions (whether a plain `node=` address pins; a budget for each Memory file) and root's ruling on what a printed link carries; and three things the November 24 summary's table holds that no dated list here had taken up (the footer counts' words, what a way down brings, the Edge probe).

**The mechanical check:** the old file holds 972 quotations of twelve characters or more and the new 958, words that stood twice now standing once; six of the old no longer stand in `direction.md`, and each stands word for word in `owner.md` (four on how questions reach them, one on a branch for each dev day, one on the work items' form). No quotation in the new file is absent from the old. Links: 1,796 checked over the four Memory files, none broken.

**One independent reader** ([its list](open-reader.md)), given the old section, the old file and the new file and none of root's notes: 176 entries; 156 carried, 5 weaker, 2 changed, 13 rightly left, none lost. Applied, each checked by root first:

- *Changed, corrected.* The draft listed "the two glows" as still for the owner's eye; they answered it on 2026-11-27. The draft said of Mirror Turn that which form they prefer is not recorded; they chose the turn by eye on 2026-11-22, and the code's own comment says so.
- *Weaker, mended.* The forces of 2026-11-25, unseen by them in motion, were off the list. The Edge half of the local page's probe was off the list. The owner's taking of root's recommendation on a route's telling stood only in `owner.md`. Two moved entries had lost their dates.
- *Dangling, mended.* "That night", "the last reviewer", "the landing", each given its date or its name.
- *Stale beside what moved, given a dated note.* Settle Hold "0 by default" in the entry of 2026-11-19; the pull-back forms "in Tuning for their eye"; the single file "not answered".
- *Every statement marked "read 2026-11-29" held* against the code, the harness settings and the commit named.

**What this pass shows about the limit.** Of `direction.md`'s 417 KB, the owner's quoted words are 112 KB and link targets 53 KB; root's prose and the links' own text are about 250 KB. To come under 256 KB with every quotation and link kept, that prose would have to fall to about 90 KB. The first pass found its 41 KB in tellings of landed work; this one found none to take. Nineteen single entries are over 3 KB and hold 76 KB between them, the largest 12 KB (the evening of 2026-11-19 on the stored form, told in order). Condensing those is the next real saving, and by root's estimate it does not reach the limit either.

## A fault of these passes, found by the gate on 2026-11-29 and mended

The pieces were first committed as Markdown files. A link in a piece is written as it will stand in `direction.md`, so it does not resolve from where the piece lies, and the repository's markdown audit, which reads every Markdown file under a day's `Probes`, counted 137 broken links: 132 in the four pieces and five in the two first readers' lists, where a reader had quoted a link of `direction.md` whole; the symbol audit, run after it, counted three more of the same kind in one list, links to headings of `direction.md`. Root had committed both passes without running the gate, on the reasoning that only documents had changed; the audit is part of the gate for exactly such changes. The gate run on the merged state after the link command's merge is what found it.

Mended at its cause: the pieces are a script's input and not documents, so they are text files now (`direction-pieces/new-next.txt`, `direction-pieces/inserts.txt`, `open-pieces/new-section.txt`, `open-pieces/inserts.txt`), the two scripts read them by those names, and both were run again and give the committed `direction.md` byte for byte (the first pass but for its first paragraph, which was edited by hand). The eight quoted links in the readers' lists are shown as text, nothing else of the readers' words changed; where a reader names a piece by its old `.md` name, that is the name it had when read. The built `direction.md` was never at fault: its links were checked at each pass and are checked by the same audit.

## The third pass: sharing gathered into one subject, and the work items first used, on 2026-11-29

**Why this pass, and what it bought.** The owner's reproach of that night ([Turn 5](../../2026-11-29.1.record.md#turn-5)): what was said of sharing "should be intuitive to you based on the typical core/memory docs you read. I feel like it is not, and that it should be." It was not, because it lay in eight sections of `direction.md`, and their decision of 2026-11-16 on links lay under Colour as a rule about the palette, where root did not look and ruled against it. This pass files everything on links under one heading, `### Sharing a view: what a link carries`, with what is decided in their words, what an agent ruled and they never confirmed, what is open, and where their wishes pull against each other. It bought no bytes: `direction.md` went from 417,776 to 430,383, since their answers of the night are quoted whole. The text before is `git show 6ddf91f81:AI-Agent-Workspace/Memory/direction.md`.

**How.** [build-section.mjs](build-section.mjs) over [the pieces](sharing-pieces/), with a fourth directive, `@@replace`, that puts a block in the place of a whole old line, or removes the line when the block is empty; a line that moves is copied by the script (`{{L n}}`) and never retyped. To build it again: `node build-section.mjs 6ddf91f81 sharing-pieces <out> "## Open with the owner" "## The product and its horizon"`, from this folder's path. Seven blocks were placed.

**What moved or changed.** The decision of 2026-11-16 and the entry on a readable link and authoring into a file moved whole into the new subject; a pointer stands under Colour. Two lines of the Open list became one that points at the subject, the question of a budget left the list as answered, and a new entry tells the budget and the owner's three answers. A sentence in the first visit's Now, "A link shares an exploration; the palette and other viewer's settings are never carried", was stale beside the code and is a pointer now.

**The work items, used for the first time** (the owner's word of [Turn 8](../../2026-11-29.1.record.md#turn-8)). [work-items-overlap.mjs](work-items-overlap.mjs) lists, for each work item, the entries of `direction.md` over 600 bytes that share two or more of its quotations or evidence links: 26 such pairings over the ten files of the board when run, 59 KB of entries with an entry counted once for each item it meets, the heaviest with the item on arriving on Windows (nine entries, 18 KB) and the item on a stranger following a request (six, 14 KB). One case was worked: the camera entry's telling of the trial on strangers, 892 bytes, became two sentences and a link to the task that tells it in full. The reader found everything of the old passage in the task. The rest is owed a pass that reads the work items whole first.

**owner.md.** Two entries added (that what was said before is known from Memory and searched before a design is put to them; where the product stands in their eyes), and five shortened to a piece of their words and a pointer, each of the 13 quotations that left standing whole in `direction.md` at the heading pointed to. 254,715 bytes when the day's branch was cut, 255,235 now. `ideas.md` gained one idea, 114,536 to 115,681.

**One independent reader,** given the old and new files and none of root's notes; [its list as handed back](sharing-reader.md). About 45 claims checked: no quotation wrong, both moved entries byte for byte, every new link resolving; one thing lost, three changed, five made stronger than their source, eight lesser notes. Applied, each checked by root at its source first:

- *Changed.* The address is not "rewritten in place at every act": the page makes a new entry for Back when the place changes and rewrites in place otherwise. A control that copies a link was listed among the owner's open questions and is root's proposal. An evening in the 2D map, in `owner.md`, was not in the record.
- *Lost.* The bubbles popped open in 3D were missing from what an address does not carry.
- *Stronger than the source, each now marked for whose it is.* Their question on the sharer's open and pin state, filed as a decision; root's inference from it on a plain `node=` address; root's conclusion on Tuning's present shape; "no short core", agreed as root's "no for now"; a press that "changes nothing visible", which the task says of one subject.
- *The owner's own part in the compression,* which a list of agents' rulings had hidden: on 2026-03-23 they raised `lz-string` themselves and asked that the mechanism be "consistent (always uses lz-string or always doesn't)".
- *Not sound, one:* a word the reader thought missing from the Open list's line stands there.

**The mechanical check:** 32 quotations in the lines the new file adds, each found word for word in the old file or in its named source.

**Sizes against the budget** (bytes; the day's branch was cut from `30b424faa`):

| File | When the branch was cut | After this pass |
| --- | ---: | ---: |
| `direction.md` | 457,748 | 430,383 |
| `owner.md` | 254,715 | 255,235 |
| `ideas.md` | 114,536 | 115,681 |
| `narrative.md` | 293,444 | 293,444 |
| The four | 1,120,443 | 1,094,743 |

After the first pass the four stood at 1,080,471, the "1.08 MB" root gave the owner; by root's estimate that is about 370,000 tokens at every start.
