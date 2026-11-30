# Sharing in the record, mined on 2026-11-29

This is a record of 2026-11-29 (the owner's dev day; 02:10 to 02:17 UTC on November 30). It is historical, not a current document. The owner asked for it in [Turn 5 of the day's record](../2026-11-29.1.record.md#turn-5): "Let's mine our conversation history and docs to see if we've spun on this before and come to anything concrete." What stands of it for the product is under sharing in [direction.md](../../../../../Memory/direction.md).

**How it was made.** One read-only reader (Opus 5.5, high effort), briefed by the root with the question, the forty summaries that speak of sharing, the design documents, and the list of Memory entries the root had already read in full. It read summaries and followed them into the records and transcripts they cite; it says at each item whether it read the source or the summary only. Its report is below as it was handed back, nothing changed.

**What the root checked at the source afterwards, and found as quoted:** item 7 (both lines of 2026-03-23), item 9 (2026-03-30), item 12 (2026-09-30), item 22 (2026-11-13), item 23 (2026-11-16, Turn 3), item 24 (the owner's words of 02:51 UTC on November 19, and fork 12 of the design-system review), item 25 (Turn 16 of the November 19 record), and the design system's section 10.4. The root also read in the code what fork 12 describes: the page starts from the reader's saved Tuning overlaid with the link's layout settings (`packages/explorer/src/client/index.ts`, where the state is first made), and the next change to any filter or Tuning control saves everything on screen that differs from the defaults (`createPersistUiScheduler` in `persistence/local-storage.ts`), the link's values among them.

**Two places the root adds, which the list lacks.** On 2026-10-02 (`2026/10/2026-10-02/2026-10-02.1.record.md`, line 479) the owner: "So what I can see is that the forward/back buttons are absolutely essential for getting around." On 2026-11-19 UTC (`2026/11/2026-11-18/2026-11-18.1.record.md`, line 2976) the blind testers' finding, in root's words to the owner: "There is no way to copy a link except the address bar, where a readable address turns at once into a long `?s=…`."

**What the owner said on reading the root's digest of it** ([Turn 6](../2026-11-29.1.record.md#turn-6)): "It puzzles me that the chat miner never turned up a preexisting contention between what the hyperlink on the page should show versus what one could export as a shareable link." The reader had it, at items 12, 17 and 25 and as the third of its tensions; the root's digest gave it one line.

**Not covered,** by the reader's own account at the end: the items marked "summary only", and the raw transcripts of April to August 2026 beyond one search of the owner's lines.

## Sharing in the record: what has been said, decided and left open

**Ground rules for this report.**
- Quotations are copied from the sources. "Owner" means the owner; "agent" or "root" means an agent.
- Paths are under `AI-Agent-Workspace/AgentSessionHistory/` unless they start with `.mdmd/`.
- "Read" means I read that passage at the source. "Summary only" means I only saw the summary's line.
- I created no files, and the scratch folder was never made.

### 1. Chronological list

1. **2025-12-16**, `2025/12/2025-12-16/2025-12-16.1.md` line 1339 (read via the summary and two research notes that quote it).
   - Owner: "Hell, if we want to be _really really_ savvy, we could even make it so that you could produce deterministic hyperlinks which recreate a particular view at will when shared with another developer. Why _can't_ I point my colleagues to the static site in Github Pages and have it immediately navigate to the Local Map for `confidenceCalibrator.ts`?"
   - Built the same day as commit `2dce4c6e`: readable `?view=&node=`, written with `history.replaceState` (summary Turn 12).

2. **2025-12-17**, `2025/12/2025-12-17/2025-12-17.2.md:2577` (read).
   - Owner: "when I want to share the path between symbols between my work colleagues, I should be able to send them a link that shows the path between one pinned symbol and another."
   - Wish. Pathfinder URL parameters followed (`from/to/fromSymbol/toSymbol`, line 2634).

3. **2025-12-18**, `2025/12/2025-12-18/2025-12-18.3.md:162` (read).
   - Owner: updating the URL from the FROM/TO fields "will enable us to share links (i.e. from the Github Pages static site) that render to the end user _immediately_ as a full path with all irrelevant symbols collapsed and all relevant connectors highlighted. It should also give us a common semantic meaning (and, optimally, a common underlying mechanism)…"

4. **2025-12-19**, vision tagline "Shareable" and a "Shareable Understanding" section (summary only, `2025/12/Summarized/2025-12-19.1.SUMMARIZED.md:111-131`).

5. **2026-01-12**, `2026/01/2026-01-12/2026-01-12.1.md:478` (read).
   - To an agent's "How do I share this with my team?", the owner: "I encourage you to check out our URL building capabilities in the Explorer to see how much effort has already gone into making views inside the Explorer highly shareable by default."

6. **2026-02-24**, `2026/02/2026-02-24/2026-02-24.1.md:2737` (read).
   - Owner: "send one or more share-able URLs to the security folks that showcase how sensitive data is handled in application(s)".

7. **2026-03-23**, `2026/03/2026-03-23/2026-03-23.1.md:1691` and `:1941` (read).
   - Owner, line 1691: "I want to send a colleague a URL and have their screen show my version of this free-exploration local-map-like display, with a series of symbols pinned…".
   - Owner, line 1941: the agent's URL plan was "incomplete"; "Please ensure that the state preservation mechanism you plan is consistent (always uses lz-string or always doesn't) and comprehensive for state (which view is active, what settings are active on it; there is even a "tuning panel" whose settings you may wish to share in the URL state string)."
   - The agent then settled on always-lz-string with a comprehensive state (summary `2026/03/Summarized/2026-03-23.1.SUMMARIZED.md:189-199`). This is the origin of `?s=` and of Tuning being in the link. It was the owner's ask; the lz choice was the agent's.

8. **2026-03-28**, `2026/03/2026-03-28/2026-03-28.1.md:270` (read).
   - Owner: "While sharing linkable state is necessary and important, the detail panel should not default to open on load of the page. (Colleagues should still be able to share links with one another which pin the same symbols and thus show the same emergent patterns of connectivity of a workspace)."

9. **2026-03-30 and 03-31** (read):
   - `2026/03/2026-03-30/2026-03-30.1.md:2434`, owner: "I'd do a workspace/chat history search for what we've _wanted_ out of the URL-based state sharing to begin with." The summary says only code was searched (`2026/03/Summarized/2026-03-30.1.SUMMARIZED.md:559`).
   - `2026/03/2026-03-31/2026-03-31.1.md:1600`, owner: "how are we handling cases in which one or more mentioned paths or files that should be visualized no longer exist?"

10. **2026-09-26**, `2026/09/2026-09-26/2026-09-26.1.md` (read).
    - Line 364, owner: "To be able to take that canvas state -- that explorer state, and export it to something just as interactable -- would make it the ultimate tool for sharing the envisionings of software systems."
    - Line 716, owner: "There are nice-to-haves like shareable URLs, but if there is some other easier way to share, then we will approach that way. The point is to find ways to maximize many "nice-to-haves" simultaneously _and elegantly_."

11. **2026-09-27**, `2026/09/2026-09-27/2026-09-27.1.md:1539` (read; this adds the full words behind direction 394).
    - Owner: "…may want to be _trimmed or reduced for security purposes before sharing_ (disconnecting from the file sources which the system innards come from). I suspect we want the overall shared "thing" to be rather configurable in what is shared (i.e. "do you want to allow the shared party to zoom into the systems to the local map? Local map only and no world map? Avoid printing endpoints?")."

12. **2026-09-30**, `2026/09/2026-09-29/2026-09-29.2.md:1462` (read).
    - Owner: "Remember that we can split out the pinning history from the navigation history. We have the ability to store sooooomewhat complex data via URL, so URL transitions should be a good sign of navigation change (hah! Unless it's storing pin state…)".
    - Built as "Back skips pins". The 2026-11-19 reversibility probe says no separate pin history was built.

13. **2026-10-03**, `2026/10/2026-10-03/2026-10-03.2.record.md` Turn 4, lines 312-318 (read Turns 4 to 7 in full). Direction 428 covers the main words. What it adds:
    - Owner: "If the user _hosts_ that HTML file on a static site available to colleagues, _then_ they can have shareable paths/explorations/views to share with colleagues."
    - Agent's reply, line 344: "Whether the camera belongs in a readable link is open… A link without them would land on a fitted view of the same pins, which may be the better link."
    - The owner never answered the readable-link question in Turns 5 to 7. **Not built:** the page still writes the lz-compressed `?s=` (I checked `packages/explorer/src/client/persistence/compressed-url-state.ts:300`).

14. **2026-10-09**, `2026/10/2026-10-09/2026-10-09.1.record.md` (I read the matched lines only).
    - Line 213, owner: "hopefully the person who is performing the static site generation/making the exports/sharing is sufficiently knowledgeable to know which things to choose (easily) to ensure that the next person who consumes their export gets such an optimal default view."
    - Line 272, agent: an export's opening "is a saved exploration state, which is the same object a share link carries… One mechanism serves both the link and the export".
    - Line 317, owner: a bundle "setup to be shared" might be constrained so "it can't take in new... live... stuff?"
    - About line 696, owner: "I just  meant that the shape of what might be useful to share may take a variety of forms."

15. **2026-10-12**, `2026/10/2026-10-12/2026-10-12.1.record.md:315` (read).
    - Owner: the Local Map 2D/3D "in such a fashion that is remembered (including in shared links)."
    - Built. The 2026-11-13 record (line 841) says the camera left the address that day with the retired views.

16. **2026-10-17**, `2026/10/2026-10-17/2026-10-17.1.record.md:166` (read). This adds the owner's words behind direction 367.
    - Owner on authors: "that's almost certainly a toggle we'd need to provide to the end user (especially, or perhaps only, to the end user who wishes to generate the export? but all the better if we can just flip it on and off even in the static site and include that in share links!)"
    - Built. Gravity and other 3D levers were also made to ride share links: decisions log `.mdmd/layer-3/architectural-decisions.mdmd.md:297`; record lines 369 and 483.

17. **2026-10-19**, `2026/10/2026-10-19/2026-10-19.1.record.md`, Turn 19, about lines 1858-1866 (read). This adds the owner's words behind direction 239.
    - Owner: "That seems like cool UX to have the inspected item open on link share."
    - Owner, on Back: "Makes sense as an emergent outcome of the sharing of the panel via hyperlink. If link state stores it, back presses would necessarily restore it."
    - Built: decisions log line 220; Explorer doc line 111.

18. **2026-10-27** (summary only, `2026/10/Summarized/2026-10-27.1.SUMMARIZED.md:83`). Finding, with no design chosen: "the sidebar and camera not carried by a shared link".

19. **2026-11-03 and 11-04**, `2026/11/2026-11-03/2026-11-03.1.record.md` Turn 7 (line 636) and line 1009-1015 (read).
    - Owner, Turn 7: "is there ever a case where a user might wish to share with their colleagues a view in which a card is fully expanded without pinning it? Is ther ever a case where a user might wish to share a view with pinned nodes/symbols but hidden descriptions?" Root recommended pins and reading state be "independently shareable". The probe says "This is a recommendation, not an owner-selected contract".
    - Owner, line 1009: "it would not surprise me if one day I asked for shareable links which could perform a pre-timed zoom-out based on a pre-set centered viewport", and line 1015: "And I imagine shareable links which could traverse both."
    - Reading choices in a link were built later: decisions log line 579; Explorer doc line 129, which says the owner "reaffirmed" on 2026-11-08 that the choice "belongs in a shared link". I did not read the owner's 11-08 words.

20. **2026-11-05** (summary only, line 136). Root's plumbing: "a shared link carries the wrappers' look in its layout settings". The Explorer doc, line 201: "a shared link's explicit settings take precedence."

21. **2026-11-12**, `2026/11/2026-11-12/2026-11-12.1.record.md:381` (read). Direction has it. Line 633: root's brief has a Tuning trial switch that "travels in a shared link".

22. **2026-11-13**, `2026/11/2026-11-13/2026-11-13.1.record.md` (read).
    - Line 828, owner: "what does that tell us about the ability of our shareable links to convey the state that the user should view the content in?"
    - Root's work note, line 841: a short `view/node/dir` address takes pins, folds and opened directories from itself; Tuning comes from the browser "unless the address is the long form the app writes itself (`?s=`)".
    - Root's reply, lines 883-884: "No link carries the zoom… I recommend letting a link name the look (reading, connections or overview)." Also: "A short link leaves Tuning to your browser's memory… I'll send long ones from now on."
    - No owner answer. Not built.

23. **2026-11-16**, `2026/11/2026-11-16/2026-11-16.1.record.md` Turn 3, line 281 (read).
    - Owner: "So: by default, no. Opening a sent link shouldn't cause your local settings to change. I'm slightly amenable to the idea of "presentation mode"-like links which actually do enforce their style locally so everyone can be truly guaranteed to see the same exact thing. A wishlist item, but one I'm uncertain on whether its tradeoffs will merit its inclusion."
    - This is an **owner decision** on the palette, together with a general principle.
    - The design system turned it into a rule: `.mdmd/layer-2/design-system/interaction-and-accessibility.mdmd.md` §10.4, line 607, "a link carries the exploration (what is looked at and how it is laid out), never the viewer's look". The section says it "holds for the palette" and leaves an open question.

24. **2026-11-18 into 11-19**, `2026/11/2026-11-18/2026-11-18.1.record.md:3812` (read).
    - Owner: "can you give me a button in Live Documentation Explorer to reset my stylings to the defaults? I've noticed that sometimes we diverge… so that the links you send me are perceived by both of us in the same way."
    - Built as Tuning's "Reset to defaults" (Explorer doc line 225).
    - The same night, fork 12 of the design-system review (`2026/11/2026-11-18/Probes/design-system/README.md:59`) asked "Whether a shared link changes the receiver's settings". Its choices: layout and filters are "part of what a link shows, never saved", or "settings, never carried". No recommendation was written. It was later listed as standing unless objected to (11-19 record line 1372). I found no owner answer.

25. **2026-11-19 and 11-20**:
    - `2026/11/2026-11-19/Probes/reversibility/README.md` (I read its findings and its section "What the two back arrows cover today"). It is the factual inventory of what the address carries: a `?s=` snapshot of the view, perspective, subject, pins and their order, directories, filters, the `layoutSettingsOf` Tuning subset, path, commit, authors, reader target, reading choices and discovery.
    - The same probe on what is not carried: the palette and other Tuning, the cameras, 3D pops, `+N symbols`, World Map positions.
    - Finding 6 of that probe: Back reverts address-carried settings on screen but not in storage.
    - Owner, record `2026-11-19.1.record.md:1383`: "Cons: your current URL is no longer the basic shareable unit. Link generation becomes more independent of present URL. Bookmarking does not return a user to the state they bookmarked."
    - Root's proposal (`Probes/open-close-pin/README.md:35, 97`, unbuilt and undecided) counts "The address is the thing you share" among the owner's wants.

26. **2026-11-22**, `2026/11/2026-11-22/2026-11-22.1.record.md` (I read the matched lines only).
    - Line 1066, root: "a link doesn't carry the mirror, just as it doesn't carry a palette". No owner answer through 11-25.
    - Line 1810, root: "A share link carries only what you changed."
    - Lines 622-638, local-app probe: an app-mode window on the local file has "no tabs, no address bar". This bears on "the address bar as the shareable unit"; it was not discussed as such.
    - Line 1998: the owner's "Change as a First-Class Shareable" (in ideas.md).

27. **2026-11-27** (summary only, Turn 10). Owner: "Link loaded without the pin set though". Root owned the mistake ("the guide says links arrive pinned").

28. **2026-11-29 and 11-30**, `2026/11/2026-11-29/2026-11-29.1.record.md` (read Turns 4 and 5, and line 357). Your own session; listed for completeness.
    - Root's ruling (line 357): printed links name every layout setting, resting on the 11-12 and 11-19 words.
    - Owner, line 707: "Should be up to the person who shares the link as to whether they want to share the same Tuning settings." Same message: Tuning will "undergo radical changes".
    - Owner, line 857: "Can we respect the open/pin state of the link sharer?"
    - Root proposed splitting the place from the look, with a copy-link control and a "with my settings" option (line 819). No share button was discussed anywhere earlier; I found only a 2026-10-19 mention of "Copy link" as a long-press command (record line 2294).

### 2. Three lists

**DECIDED by the owner:**
- Links should recreate views for colleagues and land them on a subject (2025-12-16; 2026-03-23).
- Links share the same pins (2026-03-28).
- The detail panel is not forced open on load (2026-03-28).
- 2D/3D is carried in links (2026-10-12).
- The authors toggle rides share links (2026-10-17).
- The inspected item is open on link share, and Back restores it (2026-10-19).
- The sender's palette is not carried: "Opening a sent link shouldn't cause your local settings to change" (2026-11-16).
- A reset so links "are perceived by both of us in the same way" (2026-11-18/19).
- The sharer decides whether Tuning is shared (2026-11-29).
- What is shared should be configurable (2026-09-27; a wish, not a design).

**Proposed or ruled by an agent, never confirmed by the owner:**
- Always lz-string (March).
- That readable links "name an existing boundary" and that the camera is "open" (10-03).
- One mechanism for link and export opening (10-09).
- Reading state shared independently of pins (11-03; built anyway).
- The wrappers' look in links (11-05).
- A link naming the zoom look (11-13).
- Sending long links (11-13).
- Fork 12, settings leaking to the receiver (11-18).
- No mirror in links (11-22).
- "Carries only what you changed" (11-22).
- Printed links name every layout setting (11-29, reversed by the owner).
- The place/look split, the copy-link control, and plain `node=` arriving open, not pinned (11-29).

**OPEN in the owner's words:**
- "If there is some other easier way to share, then we will approach that way" (09-26).
- Readable, unobfuscated links: "No obfuscation" (10-03). Proposed, and the page still writes `?s=`.
- "Presentation mode"-like links: "uncertain" (11-16).
- Timed zoom-out and traversing links: "one day" (11-03).
- The URL as "the basic shareable unit", against undo (11-20).
- "Can we respect the open/pin state of the link sharer?" (11-30).
- "unresolved questions remain abound" (11-30).
- What a shared bundle may take in live (10-09).
- Trimming for security (09-27).

### 3. Tensions

- **Same picture against your own settings.** "link sharing to see the same thing on two different screens" (11-12) and "perceived by both of us in the same way" (11-18/19) pull against "Opening a sent link shouldn't cause your local settings to change" (11-16) and "up to the person who shares the link" (11-29). The owner's own bridge is "presentation mode" links (11-16).
- **Comprehensive address against readable address.** "comprehensive for state… even a 'tuning panel'" (03-23) pulls against "bounded by… uncompressed URL parameters… No obfuscation" (10-03).
- **The current URL as the shareable unit against a look carried only on request.** "your current URL is no longer the basic shareable unit… Bookmarking does not return…" (11-20) pulls against the 11-29 proposal that the page's address carry the place alone. That proposal leans on browser memory for bookmarks, which the 11-20 words value directly.
- **Direction 85 says the palette ruling was root's.** It was the owner's: 11-16 Turn 3. Also the design system §10.4 classes layout settings as "exploration" (carried), which is root's reading of that decision.
- **Agents disagree about what the page's address carries.**
  - 11-13: only the `?s=` long form carries the 2D settings.
  - 11-22: "carries only what you changed".
  - 11-29: "always carries every layout setting".
  - My reading of `layout-presets.ts:139-164`: it writes numbers and non-default choices, and a link that carries the layout block resets the choices it omits to defaults. In effect the link names the whole layout look.
- **Two different links.** Agent-sent links "arrive pinned" by the workspace guide (11-27), while a plain `node=` link only selects its file (11-29).

### 4. Coverage

**Read at the source:**
- Every item in section 1 not marked "summary only".
- The 10-03.2 record Turns 4 to 7, and the 11-16 Turn 3.
- The 11-19 Turn 16 and the list just before it (lines 1355-1414).
- The 11-29 Turns 4 and 5.
- The design system §10.3-10.4.

**Grep-matched lines only:**
- The decisions log (lines 220, 267, 297, 380, 579).
- The Explorer doc (lines 39, 111, 113, 129, 201, 207, 225, 307).
- The vision.
- The design philosophy, which says nothing on sharing.

`2026/10/2026-10-09/Research/owner-scenarios-mined.md` is an earlier mining of the same question. I used it for pointers, through grep only.

**Summary line only:** 2025-12-17.1, 2025-12-18 COMBINED, 2025-12-19.1, 2026-03-17, 2026-03-31 (line 149), 2026-09-27 (lines 290 and 300), 2026-09-30.2, 2026-10-13, 10-23, 10-26, 10-27, 11-05, 11-08 (the owner's Turn 3 words not read), 11-23, 11-24, 11-25, 11-27.

**Matches unrelated to sharing:** 2025-10-23, 2025-11-03, 2025-11-18, 2025-12-04, 2025-12-05, 2026-03-22, 10-06, 10-07, 10-08, 10-15, 10-16, 10-28, 11-21.

**Not read:** `2026/11/2026-11-29/Screenshots/links-seen-again/README.md`, and the 11-02 record (direction 281 already covers it). I did not search the raw 2026-04 to 2026-08 transcripts beyond one grep of "User:" lines, which found nothing new.
