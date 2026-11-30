# The third pass's fresh reader: its list as handed back

_A record of 2026-11-30 (the dev day of 2026-11-29): historical. The report of one read-only reader (Opus 5.5), given the old `direction.md` and `owner.md`, the new ones as they then stood at scratch, the day's record and the search of the record on sharing, and none of root's notes. Copied from the session's log, not retyped. Its line numbers are those of the draft it read, which root amended afterwards; what root did with each finding is in [the ledger](README.md#the-third-pass-sharing-gathered-into-one-subject-and-the-work-items-first-used-on-2026-11-29)._

I checked the edit and found no misquotation. Every quotation is word for word with its source, both moved entries are exact, and every new link resolves. The faults are a few claims made stronger or different than their sources, one inaccurate sentence about the code, and one item missing from the code paragraph. Line numbers below are in the new file, `direction.sharing.md`. I read the record's Turns 2 and 4 to 8 whole, and the research list whole. Quotations were checked at the eight named source lines and the code was read directly.

**Findings**

1. **CHANGED** — "**Now**" (line 434): "rewritten in place at every act". The code does something else. `commitUrl` in `persistence/history.ts:136-163` makes a new Back entry (`pushState`) when the address names another place, and rewrites the current entry (`replaceState`) only when it does not. This matters, because Back is one of the subsection's own open questions.

2. **LOST** — "**Now**" (line 434), the list of what the address does not carry. It leaves out the bubbles popped open in 3D. `UrlStateSnapshot` has no such field, the record's Turn 5 notes name them (`poppedGroups`), and research item 25 lists "3D pops". Every other field listed as carried matches `UrlStateSnapshot` and `snapshotToPayload`.

3. **STRONGER** — line 441, "The sharer's open and pin state is respected", then "the bubbles popped open in 3D are added that night". That work is only with a builder. No commit on any branch carries it (`git log --all` since 2026-11-29).

4. **STRONGER** — line 441 files "Can we respect the open/pin state of the link sharer?" under "Decided by the owner".
 - The research list classes it as OPEN in their words (its "OPEN" list: "(11-30)").
 - The owner put it as a question. The owner's Turn 7 "Both correct" covers only the two Turn 6 readings.
 - "So a plain `node=` address … pins nothing (root's question of that morning, closed)" is root's inference. On that inference the old Open line "Whether a plain `node=` address should pin what it names" left the list, without the owner ruling on `node=`.

5. **STRONGER** — line 440 (the Tuning bullet): "Nothing is built on Tuning's present shape that such a change would throw away." The record's Turn 4 work note gives this as root's conclusion. Here it stands unmarked inside a "Decided by the owner" bullet.

6. **CHANGED** — line 447, "Open, the owner's …": "a control that copies a link". The owner never spoke of one. It was root's proposal of 2026-11-29 (record line 819; research item 28: "No share button was discussed anywhere earlier"), plus the blind testers' remark. Likewise "the zoom or a camera (open since 2026-10-03)": the "open" of 10-03 was root's wording (research item 13, and its agent list "the camera is 'open' (10-03)"). The owner's own words on it are those of 11-03, which the line does quote.

7. **FINE-BUT** — line 445, "Ruled by an agent … the whole state compressed as one token (March 2026)". The research list agrees that the lz choice was the agent's. But the owner raised lz-string themselves on 2026-03-23, line 1691 ("We talked a little bit about the possibility of using `lz-string` if we wanted to JSON-ify and max out on what could be shared via query params"). At line 1941 they asked that it "always uses lz-string or always doesn't". Calling it "never confirmed" is fair; the owner's own part is not told.

8. **FINE-BUT** — some items the research list classes as DECIDED or OPEN are not in the subsection. Each is still findable through the linked list.
 - OPEN: "What a shared bundle may take in live (10-09)" ("it can't take in new... live... stuff?"), and the same day "the person who is performing the static site generation/making the exports/sharing is sufficiently knowledgeable to know which things to choose".
 - DECIDED: "The detail panel is not forced open on load (2026-03-28)". It is the first half of the quote the subsection uses; the sentence was not found elsewhere in the file.
 - Wishes: the path links of 2025-12-17 and 18, and 2026-09-26 line 364 ("export it to something just as interactable").
 - The Turn 6 sentence that states the contention ("It puzzles me … versus what one could export as a shareable link.") is paraphrased, not quoted.

9. **STRONGER** — line 521, the new entry "The Memory documents condensed by the root …": "the long read at a chat's start stays whole, with no short core and subjects read on demand". What the owner agreed to was root's "I recommend no for now" (Turn 4, line 720); "for now" is dropped. Its quotations from Turn 2 and Turn 4 are word for word.

10. **FINE-BUT** — same entry: "1.08 MB and about 370,000 tokens" are not in the linked ledger. The ledger gives 1,120,443 bytes for the four files before the pass. The numbers come from root's own line quoted in Turn 4 (record line 713). The other numbers are in the ledger: the 256 KB refusal and 25,000 tokens a read at line 7, and "cannot come under 256 KB" at line 96. The rule matches the new step 8 of the handoff routine (working copy of the archive's README), and that heading exists.

11. **STRONGER** (mild) — line 188, "The camera frames what is pinned": "both turn Fit into a press that changes nothing visible". The old text and the task (`stranger-follows-a-request.md` line 47) both say "pressed on one subject, changes nothing". Everything else from the old passage is in the task:
  - "sixteen runs";
  - "neither following value changes the first picture a stranger meets";
  - "Six of eight testers pressed it and found the picture unchanged";
  - "'By Hand' stays the default";
  - "twenty runs";
  - "all eight testers answered … rightly in five to seven actions";
  - "the card's own words, which are no longer drawn";
  - "The folder task is untouched by either setting … a step and not an arrival".

  The task says nothing the old passage contradicts. The link resolves to "### The view frames what was asked for".

12. **CHANGED** (mild) — owner.md, "Where the product stands, in their eyes": "after an evening in the 2D map". The record gives no evening. The words stand under the quoted printed link to `snapshotOf` ("This one took a little while to settle"). The quotation itself is exact, the typo "hoving" kept.

13. **DANGLING** until the swap — owner.md, the new entry "What was said before …", links to `direction.md#sharing-a-view-what-a-link-carries`. The working-copy `direction.md` is still HEAD's and has no such heading. It resolves only once the scratchpad `direction.sharing.md` replaces it, so the two files must land in one commit.

14. **FINE-BUT** — owner.md, "Interrogate the obvious unit …": the cut quotation ends at "temporal step". It drops "such that the user … only commits salient to the pinned items", and the interjection "-- the 3D galaxy … --". The sense is not changed, and the whole is at line 363 under "The history: change over time". "The point is that Live Documentation …" is also at 363.

15. **FINE-BUT** — owner.md, "How people arrive": the pointer does not name the README quote. "Feel free to completely reimagine that readme." is at line 423, under the linked section. The full arrival quote and "frickin' Knowledge Sources …" are at line 422, with what was decided (2026-11-15).

16. **FINE-BUT** — line 400 of the section's own Now was not changed by this edit: "A link shares an exploration; the palette and other viewer's settings are never carried." It now sits beside a new "Now" saying the address carries Tuning's layout settings, and beside the owner's decision that the sharer decides.

17. **FINE-BUT** — line 84 (Open with the owner): "the page's own address against a person exports" is missing "what".

18. **FINE-BUT** — line 434: a short address also reads `mode` and `layout` (`url-state.ts:33-34`). "Names a place" covers it, and "nothing of Tuning or of pins" holds.

**Checked and sound**
- **The five shortened owner.md entries.** Every quotation that left owner.md is whole and word for word at its target:
- VM, showing, HTML-file and "nobody has ever had the time" quotes: lines 400 and 402;
- arrival quotes: 422 and 423;
- the MS Teams quote: 333;
- the two discovery quotes: 277;
- the history quotes: 363.

Each fragment matches its heading: `#the-first-visit-delivery-and-sharing`, `#names-wires-and-identity-in-3d`, `#what-it-shows-discovery-groups-and-hops`, `#the-history-change-over-time`. The paraphrases (8 GB, a few GB of disk, screen sharing) are faithful.
- **owner.md's first new entry.** The Turn 5 quotes and the 2026-03-30 line 2434 quote are exact. "Searched the code alone" is supported by research item 9.
- **The two moved entries.** "A link does not carry its sender's palette" and "Share by readable link …" are each byte-identical to the old lines (checked with `grep -Fx`).
- **The other new-subsection quotations**, all word for word: 2025-12-16 L1339; 03-23 L1691 and L1941; 03-28 L270; 09-26 L716; 11-03 ~L1009; 11-13 Turn 7; 11-18 ~L3812; Turns 4, 5 and 6, including the long Turn 6 passages. The 2026-11-08 "descriptions shown" is backed by the owner's words at that record's line 971.
- **Open with the owner.** The removed budget line is answered by the new entry at 521. The mirror and palette rulings are carried into the subsection. The link line's fragment resolves.
- **Next item 4.** It matches the reply to Turn 4, which gave the link and one sentence.
- **All new links.** Each target exists, and each fragment matches a heading: `#turn-2/4/5/6`, `#104-what-a-shared-link-carries`, `#the-world-map-and-boards`, `#pins-clicks-search-and-paths`, `#reading-on-the-map-and-the-detail-panel-made-unnecessary`, `#session-handoff-routine`, the condensing ledger, the research list, `ideas.md`. The Neon remark left out of the Memory entry stands in `ideas.md`.

**Counts:** about 45 entries or claims checked. LOST 1, CHANGED 3, STRONGER 5, WEAKER 0, DANGLING 1 (until the swap), QUOTE 0, FINE-BUT 8.
