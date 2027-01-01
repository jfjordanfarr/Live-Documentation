# Ledger: loose ends of December 2026 (reader's working notes)
Method: slices/<day>.full = owner turns + closing replies + Resumption with source line numbers (read in full); slices/<day>.rest = everything else, skimmed by skim.py (sentence filter) plus spot reading.
Path prefix H = AI-Agent-Workspace/AgentSessionHistory/2026/12/<day>/<day>.1.record.md#L<n>
Marks: [C]=candidate to check against product; [x]=closed/known closed; [Q]=question unanswered; [D]=already in direction/ideas

## 2026-12-01  (598 lines; 162 lines slice read full; rest 34KB skimmed by filter)
- [C] Min click size: "Anything which can be interacted with should not be so small or thin that it cannot be reasonably clicked or tapped" (T1 L54ish). Check 2D pins/rows/wires, 3D, World Map, one scene today.
- [C] Accidental select-all of text on screen that ESC can't undo (T1). Check.
- [C] docked bottom-left pinned inspector of World Map "is awesome!" (T2) -> still there? 3D zero-hop popped shell w/ rewrap "so far nicer" -> still there?
- [C] 3D earthquake when UNchecking a Display box (T2) -> mended Dec 2; check still calm.
- [x] palette candidates A/B/C; replaced Dec 2.
## 2026-12-02 (819 lines; 423 slice full; + first reply L65-165, L380-410 read)
- [C] "copypaste heaven": "It really should be easier than that. The best softwares are the ones which are just copypaste heaven." (T2). Built: Ctrl+C on hovered card/row/dir/World Map thing + "Copied" sign, More > Copy path/name; 3D sphere Ctrl+C owed ("I'll make after merge"). Check alive after Dec 22 rewrite & in 3D & one scene.
- [C] Palettes all "cool/cyber/synthwave"; "I don't even feel like a single color palette really gives a consistent feel all the way through the three different major views"; wish for "hierarchy of color and layout and meaning" (T3). Root: "one decision per rung that holds in all three views" second trial (2D card wearing kind colour) never started. ideas.md has it loosely.
- [C] Paper owed: 3D wires, faded names, browser controls color-scheme (T6 reply).
- [C] Tuning panel 89 levers: "happy to reduce the complexity ... removing certain complex tuning options" (T6); root promised "ranked a lever-by-lever weighing, and will bring candidates with evidence". direction.md: only when one wins by a mile.
- [C] Docs: "We already can't see them in 2D, which I think is a tiny bit crazy" -> built Dec 5/6.
- [C] documents-only bubble pops -> built Dec 3?
- [C] Hand: where it points to evolve.
- [C] picture budget 20MiB/day rule followed? (workspace guide)
- Move Clock: keep On Time; Every Frame on GPU-less machine "where it might earn it".
## 2026-12-03 (3952 lines; 1999 slice read full)
- [C] "how detection works": owner T13 L2386 "As long as we have pretty clear and obvious mechanisms that a user can easily intuit for _how detection works_, they should be able to clean up their code _to make it more legible_"; root promised L2422 "Each reader's rule needs stating in plain words where a colleague can find it [in the product], not only in our design docs". ideas.md has only the near-miss half. Check product/Knowledge Center/docs.
- [C] T3 L1166 option 4 glide on Display switch "If path 4 nets us really interesting and useful lerping for _scrubbing through history in 3D_ ... big win" root: "After the showing: measure that per-step cost ... matched trial of the scrub (today's vs lerp)" L1225. direction: "Display-filter jump remains open"; ideas: "time controls could move smoothly between 3D arrangements". Was it measured?
- [C] 75px deferred contraction after Display switch: known-fault test. still?
- [C] popping every bubble (Whole) 21-44 s to rest: mended? 
- [C] .SqlDataProvider [D]. "uses" vs "reads or writes?"; script's load vs calls indistinct; big file's panel lists hundreds of symbols before its dependencies (L546).
- [C] scan runs on main thread; 2.3MB minified file holds page 5-8 s slowed; "only a worker removes that" (L640). check.
- [C] Choose Folder vs Pick Folder freeze (browser) - inherent.
- [C] CI clone without pictures: link check must ask git (L195) "after main moves".
- [C] stored form: links as numbers not paths (L564) -> layout v6? check.
- [C] Windows dry run of scanner on real solution; edge://gpu on VM (Q, L3931-32) -> see later days/showing.
- [Q] After fix to a single test rerun whole gate? (L3933)
- [x] Unsupported word, left-out never named, rename Today->Classic (now Legacy), Receding.
- [C] BIG: bare stored-procedure names (`new SqlCommand("usp_X")`/CommandType.StoredProcedure) draw NO line: by-name design scored 47/174 < bar 90, not built (L2566, L2907). Owner L2030: "work spaghetti code includes a bunch of SP names just by string name". 476 of ~617 real places use that form vs 2 with EXEC (L586-595). Check today's C# reader + whether mentioned as gap in docs/direction.
- [C] near miss said / per-line count on leave-out list (L1793) never built.
## 2026-12-04 (3027 lines; 555 slice read full, messages recovered; rest 315KB skimmed by filter)
- [C] T1 L53 owner: ask the user "is this connection correct?" in World Map ("intellisense-like") for plausible-but-uncertain connections. Root L2264-2273 recommended asking at boundary ("do these callers use this database project?" settles 185 lines). T3 L2498 owner "not totally sold on that design... confused on what '1 of these' means"; attention items should live in Knowledge Center. Status? (map-ideas 'confirmations')
- [C] T3 L2507 large-folder banner Option B -> decisions says built (check: on leave-out screen "large-folder banner").
- [C] amber 3D button in 2D (L2511) - later gone with 2D Flow? 
- [C] T3 L2519 [ServiceContract] as doors side by side, user option -> [D] ideas 17(6).
- [C] partly read/unread card forms: stills mocked Probes/unread-files/stills, for owner's eye, no answer (L41 (2)). Does a card say "partly read" now?
- [C] names several scripts create "said where": trial kept on branches.
- [C] L1791/L2441 opening folder in Flow w hops>=1 explodes; moot w/ Flow retiring.
- [C] DNN SqlDataProvider [D].
- Owner L61: prefers wild software over testing w/ own work code. Owner L53 "strongly strongly suggest we find open source (incl legacy) projects demonstrating patterns and see what proportion we can pick up".
## 2026-12-05 (1691 lines; slice 363 read full; rest skimmed)
- [C] T5 L189 "**Every copy of Live Documentation should be capable of producing a blank copy of Live Documentation, ready to accept its first scan.**" check today's page (Save a blank page?). T4 L157: how from hosted page to new-scan area.
- [C] T6/T7 L237,283,295 Hops: "something we should stop displaying"; "if there is a configuration vastly better ... shouldn't be surfaced". Is Hops still on 3D toolbar?
- [C] T9 L355 endpoints on a card: "Definitely not subtle... An external route/contract is **where the light actually shines in from the world map**"; T10 L393 moonlight on 2D local map symbols which are routes in dark mode. Check 2D cards today (after Dec 22 rewrite) show doors/light.
- [C] T9 L363 "Are we already as accurate as Swagger? If not, why not?" 4 gaps (Web API 2). Which closed?
- [C] T6 L237 Unity [D].
- [C] Scanning page: "Connecting Files..." phase, recent-folder cache, Enter focus drop, late banner shifts columns (L650,817). check
- [x] Flow icon cand 3; Show Code toggle; nested cell bags; hip pins.
- [Q] partly-read mark on card (L631) never answered.
## 2026-12-06 (1823 lines; slice 527 read full; rest skimmed)
- [C] T2 L112 partly-read files: "Should be some kind of warn or (safely caught-and-reported) error at scan time in my opinion. But yes, I guess they become some special archetype, don't they?" -> exists?
- [C] T2 L122-124 Show Assets vs Show Unsupported hide differently: "Make those consistent." -> after Dec 22?
- [C] T9 L368 sun/moon light on doorway symbols in 2D follows World Map's sky. alive?
- [C] T14/15 L558 "Why don't I have a walkthrough in the Knowledge Center teaching me about this [fpk security]? ... I continue to want the software to tell me about itself." [D partly: ideas 17(3)]; T7 L252 walk user "through _exactly_ what our software is going to do if you let it scan a directory" [D].
- [C] T22 L712 World Map: isolate build-time dependency vs runtime talk; "I don't want the 3D world map of Live Documentation to give the impression that it: Carries no dependencies / Talks to any other host at runtime". Check map-ideas + current own World Map.
- [C] T13/T2: "only Knowledge Center and the Map", no World/Local buttons [D-ish]. Left sidebar gone; right Detail Panel stays [D].
- [C] T24 L762 "easy-to-copy warnings/errors/uncertain connections to confirm/reject" [D ideas: Bidirectional loop].
- [C] T18 black-hole big binaries in 3D: fileBytes/envelope built Dec 7.
- [C] T20 L668 Paper 3D "burns my eyes" (nodes not lit) -> Paper still offered? [D: Paper print only?]
- [C] T12 agent-made ephemeral change review link [D].
- [x] Show Docs unify; 5 defaults on; Knowledge Center rename; Legacy.
## 2026-12-07 (1281 lines; slice 562 read full; rest skimmed)
- [C] T2 L94 partly-read file: owner: "Unsuspported, possibly even with error reported in whatever picks up the info of the detail panel (and the 2D card)?" queued #5 "Partly-read → Unsupported with parse error", carried. Built?
- [C] T2 L102 doorway light tied to World Map sky: "Let me sit with it a little longer" - never returned?
- [C] T10 L644 door node gets light + god ray in 3D but "I can't see any public symbol styling to indicate sunlight/moonlight" in 2D (lib.ts). Fixed Dec 8?
- [C] T10 rotate+scroll zoom pivot odd. Fixed Dec 8?
- [C] T10 "bubbling-up the inner bags containing door symbols"; god ray/shadow/wall updates slow.
- [C] T9 L543 wall doors lead back outside to World Map: built. Still works today?
- [C] T3 L114 README with live links to static site. Check README now & GH pages state.
- [C] npm audit red; Windows proof: Edge 5 dropped scans + 3 tests deferred. Resolved?
## 2026-12-08 (1441 lines; slice 411 read full; rest skimmed)
- [C] partly-read = Unsupported + "Parse error · line 12" on 2D card/detail/3D hollow (built aecaeb940). Survive Dec 22 2D rewrite?
- [C] doorway light in 2D: .symbol-doorway, .card-doorway beam + badge "CLI · ..." built Dec 8. Survive Dec 22 rewrite?
- [C] Explorer small cleanup: old repo URL/alert() in download.ts, stale #circuit-viewport selector, duplicated PIN_ICON (L1209).
- [x] Door pull 4; hyphae; wheel pivot; fpk substrate; markdown as files w/ headings; docstrings as card subtitle.
## 2026-12-10 (2247 lines; slice 812 read full; rest skimmed)
- [C] T16 L571 "no way besides markdown export to ever see the full description on public symbols" -> Reader Public Symbols built (30c913d3b). Still reachable after Dec 22-31?
- [C] T19 L684 "Or markdown is not the substrate for boards." parseBoard's retired headers (Metadata/Layer/Authored) -> retired?
- [C] T19 L688 + T20 history should show the markdown-mirror era ("I hope I would") -> excludes removed; was the history ever rebuilt so the owner can see it? check config & bundle.
- [C] T22 L850/T23 rename: Live Docs -> Live Documentation everywhere; leftovers?
- [C] T11 L416 "temporal destinations as a means of sharing _change_ over time" [D dir Q6].
- [C] T4 L154 archetype permutations; default of Show Unsupported kept on.
- [C] T17 L608 "still feel unsettled on the whole business of resizing cards on zoom" -> Dec 11 GPU zoom/Dec 22.
- [C] Share popover View code (ld:), paste in search -> still there?
- [x] Descriptions dock toggle; Save Copy dual; Add Folder; mdmd retired.
## 2026-12-11 (2137 lines; slice 1178 read full; rest skimmed)
- [C] **BUSY SIGNS** T5 L434-436 "landmine" folders: "make clear to the user that there is work being done (spinners, etc.)? Can the user still navigate while this work is done or must the user wait? If they must wait, how do we make that wait understandable?" Built same day: chevron -> ring spinner aria-busy past ~100ms; "Refining layout… click to stop" on Flow button. Owner asks for the same again Jan 1 2027. LOST in Dec 22 2D rewrite? Check aria-busy/spinner in code & by eye.
- [C] T3 L329 work-made world map: connections hidden; click pins, panel lower-left, camera zooms out until all its interactors are in the shot; pill->pill hop, other connectors dimmed; click pinned w/ active panel = unpin; links to docs/repos as anchors; 3D primitives/icons for job schedulers, webpages, replicated systems; granular control of labels. How many of these today?
- [C] T2 L197 connection types as checkboxes (maybe raised from the Flow button); T17 L939 build-time vs run-time connectivity as layers on our own World Map. Unbuilt? in map-ideas/direction?
- [C] T10 L679 pinning a Markdown heading pulls in all file-level links; root offered narrowing, unanswered.
- [C] T16/17 L879 own board "very strange": one primitive absorbs scan; where our code lives/estate to teach. board.md now?
- [C] T18 L974 used vs unused windows, count of windows over time on World Map.
- [D] T5 L436 before/after link (direction Q6); T18 two HTML tabs (direction 7).
- [x] GPU zoom; worker; folding; history.fpk; 30 min gate.
## 2026-12-12 (3685 lines; slice 1727 read full [first 30KB read next]; rest skimmed)
- [C] T31 L2203 "On the file" detail: "I suspect that we'll want to be able to *not* show some of those details"; file-type toggles should not be on top bar; hierarchical checkbox / bottom dock button.
- [C] T31 L2207 links in a brief: modal over the world map; hover over a link -> modal fades & camera pans to first subject; click -> closes & semantic zoom down to first step; **Next does the semantic zooms between systems: out of 2D into 3D, out through door to world map, pan, in through the door, down to symbol; and back**. "messages going from payment site to API gateway down to on-prem, *and back*!" Status? Trial dist/Journeys; product Walkthroughs/paths. Now: one scene + step-by-step stories. Check.
- [C] T31 L2209 2D "isolate" spanning multiple systems in one screenshottable view. [D ideas 'guided trip ... on one still 2D map'].
- [C] T32/33 frame ALL one-hop neighbours when a panel opens on World Map ("necessarily must") -> today?
- [C] T36-38 one-way doors & window shape; reply unknown [D dir 3].
- [C] T39 L2445 "fewer inputs/outputs should have a darker interior necessarily; more doors → more ambient light" -> Dec 27 daylight did? check.
- [C] T40 non-spherical bags "shrink wrapping hips" ("Cells was a BLAST", Linked) -> 3D group skins; where now? Dec 28 skins = folders. ideas.
- [C] T44-50 tilt 52° approved -> later; see-through terrarium.
- [C] T22 L1257 CLI single file --board silently leaves board out (fixed same day?).
- [C] T23 L1271 no needless text; World Map region colours.
- [C] T25/26 share briefs: "phenomenal ... learned a lot"; "still less than what I hope for" -> stories since Dec 26.
- [C] T14/15 measure clicks.
- (Dec 12 first 30KB read from line 135; Turn 1-3 owner msgs (lines 36-134) to read via owner-prompts) 
- [x] shape □ offers / ○ uses; path truthfulness.
## 2026-12-13 (3909 lines; slice 1333 read full; rest skimmed)
- [C] T3 L241 reduce camera motion from mere hover on brief pages (done in studies).
- [C] T10 L723 zoom max in/out w/ friction -> [x] Dec 27/28/30.
- [C] T15 L1578 World Map shapes opaque except through windows; fewer openings = darker inside. Dec 27 daylight -> check done.
- [C] T15 L1586 self-referential file visibly looks self-constrained; extend Mirror to "rotate/look behind" [D dir ranked1].
- [C] T17/18 L1836/2171 many windows, floating buildings; world shapes sizing by openings [x settled], "each [of six shapes] how should grow".
- [C] T21 L2736 more primitives for third-party systems (scheduler, cloud resources) -> only six fixed shapes. 
- [C] T22/23 IntelliSense for authoring connections ("the system itself a valid answer") - unbuilt? 
- [C] History: panel vs map vs git counts of "what changed" differ (57/45/70), change of size+wire reports only wire (L3727-3743) "first recommended repair". Repaired Dec 14?
- [C] .svc-inline C# service not recognised as opening (L3763).
- [C] T25 L3014 our words must do something [D]. "Existing static captions still need individual review" (L3813).
- [C] T30 flaky tests must annoy root.
## 2026-12-14 (1411 lines; slice 739 read full; rest skimmed)
- [C] Electron-density membranes in 3D: T2 L127 "SO FREAKING COOL", T19 L941 "Oh effing yes. C as the default. D connections being revealed on interactions." -> still in 3D room today? in one scene?
- [C] T11 L508 "if we got good lerping between two history states on that, it would be SO SATISFYING to watch the little organism of a scan evolve!" -> continuous morph between commits built?
- [C] T17 L807 "if a person who opens a shared link always starts at the maximum semantic zoom-out and is automatically zoomed _in_ to where the sender put them (esp 2D)" -> built?
- [Q] L112 World Map: attaching a source folder (From:) hides uncalled declared routes from the wall: "Do you want uncalled openings to stay visible on the wall?" carried "optional prompt" twice -> ever answered?
- [D] T10 L453 two versions compare; T19 flow along membrane on hover.
- [x] History counts fixed (Wave 2 v3); inline .svc; duplicate routes (Wave 3).
## 2026-12-15 (3761 lines; slice 1913 read full; rest skimmed)
- [C] T24 L968 "Nested electron clouds still strike me as a little odd... unfinished" ; density excess for excess of incoming (subtle).
- [C] **Printing** T28-32 "ABSOLUTELY PHENOMENAL... Printing from the Isolate Board/2D Local Map" T27 L1304 "print it out to mark up and share with colleagues". Built (Ctrl+P). Still works after Dec 22 2D rewrite? in new 2D & one scene?
- [C] T37 L1944 "Fluorescent + Reach + POST line was my very favorite configuration"; T39 L1994 line out the window appears on hover/click of glowing file. In product today (after Dec 27)?
- [C] T38 L1979 from 2D wire panel go out to World Map; clicking text in the panel navigates. Today (one small panel)?
- [C] T40 L2134 "I hope that even in the 2D local map I am able to actually *see* that connector extending out towards the window" T42 prefers separate branch; T53 L3130 OK for connectors to systems outside. Built?
- [C] T34 L1690 offers/uses shape should have meaning at many scales; [D].
- [D] T42 L2398 being vs calling mark; T46-49 internals; IDE handoff; homology.
- [C] T25/27 Paper glare, light local map likely impossible → Paper print only? [D open].
- [C] builder lead: equal Go & Rust callback declarations get different relation class (L3322).
- [C] scanner_recent folders etc. fixed [x].
- [C] playtest.mjs --runner agy unsafe (parked).
## 2026-12-16 (3570 lines; slice 938 read full; rest skimmed)
- [C] T15 L751 PDF: colour + alternative dimensions (poster) built; T23 "Export to PDF". Still present after Dec 22? T16 L801 lighting continuity "hover over membrane ... only after a few moments see a node actually hit by sunlight".
- [C] T17 L815 glowing nodes light neighbours -> bounce [x?].
- [C] T18 L825 world-map slices/subsets ("each separate world map is a subset of the first"), shareable: `ask.slice` built. UI to make one? Presets/tabs? one scene?
- [C] T18 L827 wrap by host; replicated stack [D ideas].
- [C] T19 L841 links per piece (repo, primary branch, docs) `- Links:` built; "custom annotations blurbs". CICD question "How do we get this happening in CICD?".
- [C] T22 L903 walkthroughs through samples in Knowledge Center on the static site; "4-entry hosted sample card".
- [C] T26 L1015 wording "a ghost"; rotation pivot in World Map feels far away -> fixed?
- [C] depth-of-field retired.
## 2026-12-17 (3965 lines; slice 1164: T1-6 first 30KB being read next; rest read full)
- [C] T12/15 Visual historian: reels of each major view; "updated automatically at each close?" -> 6 history reels in dist/VisualUnification (gitignored). Exist still? kept up? Q L2801 unanswered whether to update each dev-day close.
- [C] T9-11 nested repo mark (double rule, ─○─) shipped; after Dec 22 2D rewrite alive?
- [C] T9 repo-less parent folder (C:\work with 4 repos) -> auto board: deferred "until we want them".
- [C] T11 L2241 ask user clarifying questions in Knowledge Center non-blocking -> none exist? 
- [Q] closing open decisions L3935-3939: (1) 3D left-drag pan/orbit (owner T1 answered left click most frequent...) [D okay], (2) double-click in 3D Flow overview collapses 292->2 (moot?), (3) subject indicator (search vs breadcrumb) consolidation, (4) 'Internals' vs '+N symbols' wording, (5) print-only Paper [D].
- (added after T1-6 were read) [Q] L23 quotas etc. moot. [C] T4 L676: if pan is the default drag, "practical design consequences in how we lay out our screens". L680 "3D local map remains unsolved in terms of laying out nodes so we can find what we look for if accustomed". L674 blobby floor objects: removed.
- [C] L658 Explorer round 3: route search indexing + ranking exact paths ahead of fixtures; 3D symbol pin persistence/explicit unpin; 390x844 44px touch targets.
COVERAGE 12-17: slice 1164/1164 read in full; rest 2801 skimmed by filter.

## 2026-12-18 (slice read in full, 162 KB; rest skimmed by filter)
- [C] T4 L296/T5 L354/T10 L1317/T14 L1639 STEP WALKTHROUGH over the World Map: 19-23 steps, per-step blurb, subset, customised connections, scheduler time jumps; "making it easy to create such a walkthrough sounds very nice. Still not sure how though." -> in ideas? [D?]
- [C] T9 L1137 Moon fixed to viewport (removed, then back Dec 30/31 on toolbar) closed.
- [C] T9 L1138 Knowledge Center "what it should be for, how to get to it" -> visible label restored T10. Check today's button label.
- [C] T9 L1141 one connector line per pair of systems; windows with panes/facets. T14 L1627/1631: second line where caller + destination differ (HTTPS vs SFTP). Unsettled, 6 Socratic questions half answered.
- [C] T9 L1142 floor groups are first class: pinning a region pins all contained systems, panel text + hyperlinks; no per-thing/per-region blurb field in board (Thing has no description).
- [C] T9 L1143 labels: group labels always rendered on the periphery; subgroup labels at farther camera than systems; one common rule set, no extra for pins.
- [C] T10 L1313 Structure->Flow emerges from pinning; "see everything" quickly available with a loading spinner. (Dec 22 rewrite took this?)
- [C] T12 L1431 share link overrides visual prefs incl. dark mode + moonlight: look.worldTheme in link; T13 L1476 on-screen indicator that an override is applied and one click return ("There should be") -> Dec 19 built ("Made inherited display preferences visible and reversible"). Alive after Dec 22?
- [D] T11 L1408 schedule regimes; in ideas.
- [C] T15 L1756 pathfinding through closed-source systems must not fail; "honest middle": traverse and mark unverified. pathfind.ts walks only files. Check.
- [Q] T15 L1772 why does each view exist - answered. 
- [C] B finish "print-only trial of technical illustration" - agent's; no owner answer.
- [C] L817 default show connections Off on World Map. fine.
- [C] L1270 thresholds for labels agent-only.
- [Q] WCAG 2.2 AA hard 1.0 gate or bonus (L179).
- [C] Windows proof red; needs push.
COVERAGE 12-18: slice 1,2xx lines all; rest skimmed.

## 2026-12-19 (slice read in full; rest skimmed by filter)
- [C] T3 L1068 nightmare fuel: 2D Structure w/ two pins, printing: 24 sheets; owner loved Dec 15 Flow PDFs. Design was replaced on Dec 22 -> does today's print of a selection work and read as well as Dec 15?
- [C] T4 L1216 metrics w/ which to judge visual layouts; "reading experiment" six forms, nobody took it ("We have no human results yet") - Q left; offered L1317 "Try the interactive reading experiment". Never answered? Still valid?
- [C] L1467 acceptance test "We're changing the information required to submit a payment ... show me why".
COVERAGE 12-19: slice all; rest skimmed.
## 2026-12-22 (transcript read in full 1,327 lines; record 87 in full)
- [C] L22 3D electron density by use: built (cloud). closed.
- [C] L23 expand symbols to the last types: built for types. JSON inside a list still "stops at a list"? 2D rows: "third dimension, stacks for array" built.
- [C] L292 C# connections end at class 90% of 76,000; GetConnectionString missed (L293) -> mended? check.
- [C] L773 "text disappearing entirely or becoming pseudo-suspense-elements at certain zoom levels" -> grey bars removed; names at far zoom?
- [C] L786 continuity of frame when pinning: "the universe shifts around me".
- [C] L788 three busy pins "still hella busy".
- [C] L1003 wires collapse/roads; L1261 "long way to go before better than the prior best"; roads in direction? [D]
- [C] L1003 "REALLY EASY to follow the connections of one symbol... pill-like elements in a panel, clicked and the camera frames" -> panel exists Dec 24?
- [C] L1040 ride a wire: built ("Feels good!") - alive in the one scene? gamepad arrow keys? Also "make narrativizing the flow when sharing with a colleague very very easy, especially up and down semantic zoom".
- [C] L1062 y quantum / baseline grid for pins on cards: not landed.
- [C] L1072 music/harmonics in 3D; Coupling 0 lever; unanswered "3D at one distance".
- [C] L1100 fly into the sphere (hide the loading): Dec 30 one scene made it? closed probably.
- [C] record L57 removed: folding rows; folder outlines; six tuning controls; layout lab 2D half.
- [C] Paper: one of six views too big to print (24 sheets).
- [C] three tall pins don't fit.
COVERAGE 12-22: .md read in full; record in full.
## 2026-12-23 (both files in full)
- [C] L269 reference badges; restored at night. Short descriptions under each symbol, which the older map had, "are not back" (L377) -> check today; who told? (Later?)
- [C] L394 uneven card widths → one width Dec 24. closed.
- [C] L394 small line of names lower left: built Dec 24. In one scene? check.
- [C] L398 membranes back Dec 24. closed. 
- [C] L255/263 pressed thing 150-550px from pointer in World Map and 3D [D]. In one scene now moot? check.
- [Q] L261 hidden-field ids rewritten by ASP.NET (ctl00_...)? asked Dec 23, never answered? check code for ctl00 handling.
- [C] L259/260 pressing empty part of a 2D card holds the file? asked; not answered?
- [C] L376 five busy files held: thick rope.
- [C] L36 3D distances in a few distinct steps (quantization) "deserve a fair trial" - done? 
- [C] L106(24th) small curl for a name that its own file uses, lost since Dec 22, "not brought back" [D in direction].
## 2026-12-24 (.md in full; record first half; rest next)
- [C] L426/698 roads; trunk roads off by default (Shared Roads). [D]
- [C] L754 hierarchical bezier answered.
- [C] L684 entanglement (twins) built. [Q] L876/1095 clearer than amber? unanswered?
- [Q] L412/1094 may a name open in its own place inside its card? unanswered; "pictures ready" -> later?
- [C] L704 small panel for any node, connector, symbol; killing big Detail panel [D].
- [C] L726 reward stillness: trial "a third less per pin" -> landed? 
- [C] L897 12 files startup insanely long (9-14 s) "not until we have layouts we love". [D?]
- [C] L1050 large maps rough; two road faults (road covers cards; roads side by side look like one).
- [C] L180 one picture at every size: cell/atom/skin with openings. "a ball in 3D shows none of its openings until pointed at; World Map doors and 2D cards mirror images".
- [C] L402-403 second and third test names, grey folder path: agreed implicitly.
- [C] L408 etc.
- [C] L454 finder; fine.
COVERAGE 12-23, 12-24: .md and record read in full.
## 2026-12-26 (.md and record in full)
- [C] L196ff table of what he found using it: Enter via building loses question -> mended; World Map can't show path -> told path Dec 27; `Amount` into the stored procedure "No path found" -> follow one value [list item 5]; page with three missing files: "The map says nothing. You asked for this in December 2025" -> item 6 Say what's missing ON the map; 2D outlines=folders vs 3D wraps=connected groups -> item 4 (Dec 28 folders?); Knowledge Center "Reading stops 100" moved; board dark not in link (L204, rec L49, Dec 27 rec L51).
- [C] L291-293 the six "I'd build": "This is awesome. I am thrilled". Done? 1 stories done; 2 done; 3 told path done; 4?; 5 ?; 6 ?.
- [C] L296/298 move the 3.2GB archive to its own repository before release: "Smart. I'm open to that." - direction? 
- [C] L329 black boxes: built.
- [C] L332 Knowledge Center: first visitor / you. "every finding there should lead to a place on the map".
- [C] L333/335 a day of removals "Absolutely!" -> plan; 7,500 lines older 2D renderer -> removed? menus of Tuning?
- [C] L460 twenty questions test for the same fact. L461 download built at every merge. 
- [C] L434 picture check fails 3 of 19 in 2D (known red), recurrent: Dec 26, 27 ... still failing?
- [Q] L466.. Q3 should a step pass 3D; "May a story show only what it names?"; "May it use a line that is on no board?" rec L48.
- [C] L480 wish: docstrings for connections; words in panel (settled: On default, easy Off reading mode + link, Dec 27 L240).
- [C] L237 three Dependabot PRs; L238 first release file + CLI.
## 2026-12-27 (.md and record in full)
- [C] L168 "knowing a bit about your world map neighborhood from inside by shadows, bounce lighting, colorations": done partly ("some colour from the ground outside").
- [C] L176/482/537 a room holds only its own system's files; others outside windows: asked 3 times - answered? Dec 28?
- [C] L240 Reading mode "Off" state "always keep it easy to reach": today? button/shortcut?
- [C] L244 share links which override viewing params like hide blurbs.
- [C] L388 precompute 3D layouts in the background while on World Map -> Dec 30/31? busy sign; speed handover to Neon: done?
- [C] rec L51: zoom buttons jump where the wheel glides; two fingers lead out of a plan and not back in; board dark not in a link; orange lines loud.
- [C] L474 leaning: 2D right-drag tilts (Dec 28/30 one scene).
COVERAGE 12-26, 27, 28: .md and record read in full.
## 2026-12-28
- [C] L398/rec70: Open and double-click on the World Map go straight to 2D when 2D used last; two-finger pinch in a room doesn't lead into a card. Slow machine skips the room.
- [Q] L407/522/532 groups by use in Flow: keep, with a look of their own? (Dec 30: retire Flow). moot with one scene? 
- [Q] L533/Dec 30 L1567 should the three stories go on this repository's own World Map, where every visitor finds them? unanswered.
- [C] rec L72 small: a missing file is not found by search and not seen in 3D; zoom buttons jump; light strip over 3D w/o graphics card with pin list; followed value told step by step?
- [C] L247 missing files: done. L241 follow a value: done. L252 night link done -> today in the one scene?
- [C] rec L63 two 3D tests time-limit reds (150 s).
## 2026-12-30 (.md in full)
- [C] L695/870: see whole organism; walls fixed to contain the full scan; user unable to drag nodes outside walls; not resize on subset. -> one scene yes? Files cannot be dragged at all (L859, [Q] L1564 "Must files be draggable in 3D?" unanswered).
- [C] L709 fix position of those near windows.
- [C] L886-889 World Map history: building grows over time ("always just been a dream"). [Q] L1565 Should the World Map have a history?
- [C] L890 what should be closest to the window: built in trial.
- [C] L716/1002/1109 circles for all pins: "circles when I next work on them, and none where an arrow reaches a building" -> done in 2D? check today's 2D pins (square still?).
- [C] L1000 "Navigating to the right place is tricky" -> "no fix yet, so stays open".
- [C] L1113 only npm lock files read; C# payments packages have none → roots fade out after first step. L1112 tools run from scripts/config not counted. L1114 known vulnerabilities not shown.
- [C] L1154 world map connectors first-class clickable, panel, follow → one scene done; the old/2D world map in product also?
- [C] L1154 roots glow in daylight; window too big: done in trial.
- [C] L1210 air whoosh w/ low-pass; suspended particulates/bubbles: done; L1471..1522 "A little sharp" - [Q] air or piece? 
- [C] L1306/1314 scales etc Desk.
- [C] L1389 his tuning is the start. 
- [Q] L1566 Who keeps the list of known weaknesses?
- [C] L401 retire Structure vs Flow: six steps; nothing goes until replaced. Status in product: old 3D w/ Structure/Flow still beside.
- [C] L711 "circle-versus-square".
- [C] L720 historically informed. old/new rule in AGENTS. done.
- [C] L1006 "arrow can slink right in through the window" done in trial.
- [C] L717 panes: one window per neighbour.
- [C] record 12-30 L73: a board file that ends right after its last thing is refused with "unexpected line undefined" (wants a Connections section) - "Seen on the way, not mended".
- [C] record L125: where a file stands in today's 3D room depends on whether the room was made ready ahead.
COVERAGE 12-30: .md and record in full.
## 2026-12-31 (.md and record in full)
- [C] L41 World Map history: built in scene. closed. L39 dragging: No. closed.
- [C] L23 README; rewritten; owner not yet said anything.
- [C] L148 2D as closest zoom point for stories: done.
- [C] L475 wind too continuous; big waits; low res; difficulty getting into 2D; demo-like UI; blank scanner from examples site. done mostly; Jan 1 continuing.
- [C] L533 README default example away from payments: done; L533 "panopticon".
- [C] L615/L637 landmarks done.
- [C] L739 roots history done. "every language": only npm-like.
- [C] L755 sound: Asset/unsupported voices, done.
- [C] L785 skill(s): zero; two short texts not built -> "Copy for agent" copies 2.5 M chars. Board opening in page comes first [Q L1106].
- [C] L883 musical scale settings not bundled with language; L883 localization/LTR.
- [C] L957 kinds checkboxes: done.
- [C] L1094 strings done late.
- [Q] L1105.. asked; partly answered. L1107 should scene replace? [D]
- [C] L1113-1118 done. L1132 dark mode done.
- [C] L1375 oscillators go? awaiting.
- [C] L1412 a failing test forceGraph press group: in root's hands.
- [Q] L1104 'Should each project get its own bar...' in progress Jan 1.
COVERAGE 12-31: .md and record in full. 2027-01-01 .md read to 02:12 UTC (busy signs already given to a fresh agent there, 02:01).
- 2026-12-12 L30-136 (owner turns 1-3) read on Jan 1, later than the rest of that day. Nothing new: heading pin scope again.

# THE CHECK is in verdicts.md
