# The owner's year, read for the way forward (the peer's notes)

_December 24, 2026. Written by the second agent of the day, apart from the root and before either saw the other's page. `[L123]` after a session name is the line in that session file. Read for three things: **A** the picture at a glance, **B** the path, **C** us._

## What has been read

- Hydration, whole: `AGENTS.md`, vision, design philosophy, `owner.md`, `direction.md`, the designer's and the explorer builder's role files, the transcripts of December 22 and 23, the five summaries (Dec 17, 18, 19, 22, 23). The owner's picture of December 23, 23:22 UTC, opened.
- The year, whole: parts 01 to 29 (October 16, 2025 to December 23, 2026, .1 L388), every part to its last line.

## Notes as I go

### Parts 01 to 04 · Oct 16 to Nov 5, 2025 · no picture yet

Nothing is drawn in these three weeks. What is said about need:

- **B.** The first test, before anything was built: "For any given change in any given file, this extension provides the definitive answer to the question: 'What files will be impacted by this change?'" (2025-10-19 [L2140]). Again as "what will happen in my workspace if I make this change?" (2025-11-04 [L2893]).
- **B.** Nearest neighbours of a symbol, by number of hops, asked for as a tool on 2025-10-23 [L1146]. The hops of today begin here.
- **B.** "The tooling we want to build is far more generic" than our own habits (10-24 [L1740]); no change to a person's workspace required at first, tiers after (10-29 [L5548]).
- **A, in words only.** Output must be "intuitive at first glance" (10-31 [L779]). Results should SHOW relationships; ASCII pictures "appear to be understood even more intuitively than mermaid charts" (10-29 [L4841]).
- **C (us).** Polishing lint by running it again; writing fixtures from memory; sweeping a problem under a rug by deleting headings (11-04 [L4690]): the owner notices what was taken away, not only what was added.

### Parts 05 to 08 · Nov 5 to Nov 24, 2025 · the first pictures

**B, need**
- The owner's own test: hidden field in a page, value from `Globals.cs`, from `Web.config`, to the script (11-06 [L3996]; again 11-17 [L469], "Oracle of Bacon": from-file and to-file, print the hops). Loved: "This thing is absolutely a game changer" (11-17 [L1752]).
- "Simply is key" (11-10 [L809]); a tall stack of layers of documents is "a house of cards that helps no one" (11-11 [L1530]).
- The page "should know as much as the Live Docs do. No more, and no less" (11-24 [L490]).
- The 3D graph was loved at first sight: "Uhhh holy sh*t that thing is unbelievable" (11-19 Antigravity, Refining and Analyzing Graph [L73]). 2D was hard from its first day.

**A, the picture**
- 11-20, Antigravity, Refining UI Interactions [L35]: "a visualization that is orthogonal/rectangular (gently rounded corners ...) that showcases how different files _fit in_ to each other"; "soundboard-like wires-going-behind-the-rectangles"; "I want to see wires from symbol to symbol if I can, or file to symbol". Pin to pin is a wish of the FIRST day of 2D.
- 11-20, Refining Interaction [L39]: "_a thing in a thing_ ... a visual card could contain a visual card."
- 11-21 [L2318]: "roughly 1:1 ratio of nodes on screen. It is right now unbelievably wide."
- 11-21 [L2521]: "I think the folders look pretty nice though!" (first praise of folders as boxes).
- **11-21 [L2829], the origin of outlines on the map of held files:** "In the Local View, it should still be known to the user which directory the active file and its connections are members of. The local view need not be radial, and can take on the form of the Circuit Board view with directories, nodes, and edges reduced down to only what is salient to the selected element. This makes the local view and the circuit board view the exact same view, just with different subsets."
- 11-21 [L2829]: "Expect to need to space apart directories and subdirectories to allow lines to pass cleanly through ... evenly distribute the space". Size of a card by lines of code (log) wished for 3D "(and maybe even in the Circuit Board?)".
- 11-24 [L404] symbols "evenly spaced along the left and right sides of the node cards", right-angled connectors.
- 11-24 [L926], [L1303]: "vastly vastly vastly more vertical than horizontal ... This is a mistake. We want to aim for a roughly 1:1 or 4:3 aspect ratio for the layout of nodes, and our zoom or resize of the window should not move the nodes around. We will likely need grids in grids in grids in grids".
- 11-24 [L1885]: "A directory should be a 2D space inside which we may compose other directories, themselves 2D spaces, each a 2D grid laid out carefully until terminal leaf nodes (files) actually appear."
- 11-24 [L2045]: each folder 4:3 "from leaf to root ... the fractal representation of them will itself take on a relatively 4:3 ratio", "even spacing".
- 11-24 [L1396]: users to the left, what it uses to the right, ordered "to reduce the length and perplexity of lines".
- 11-24 [L926]/[L1303]: a test stands BEHIND its file, by shadow: "**phenomenal**".
- 11-24 [L1317]: the picture should bear "a meaningful resemblance to the Workspace view in one's IDE (parity principles)".

**C, us**
- 11-15: a day's edits lost in one bulk checkout. "The fact that I have to essentially spell these edits out is giving me enormous pause."
- 11-08 [L376]: "Dude you read a single one document before spitting out that answer."

### Parts 09 to 10 · Nov 24 to Dec 8, 2025 · the Local Map is found

**A, the picture**
- 11-24 [L2185]: "The map of the software is the map of the software." It does not answer to the window's size.
- 11-24 [L2619]: "Nodes takes up a tiny fraction of the real estate, where directories overwhelm the space." Folder boxes too big = bad. "CSS should be helping us in the places where we are prone to experiencing overflows".
- 12-02 [L146]: "Overflows should not even be possible". [L197]: "The system must emergently determine, based on a reasonable base size for a single node ... and a reasonable font size, how big the cumulative virtual viewport should actually be." One base size for a card: said in 2025.
- 12-02 [L944]: nested folders of even cards: "HOLY!!!! The Circuit Board view is AMAZING! ... This is SO MUCH CLOSER to what I had envisioned."
- 12-02 [L1669]: users in ONE column, standing beside the symbol they link to; not in several columns.
- 12-03 [L166] to [L929]: the same complaint for a whole day: "a whole lot of negative space in the Local Map".
- **12-03 [L984], the counter-evidence on outlines:** "you **have** solved the whitespace problem! ... This is elegant as f*ck -- you threw out the directories. I honestly think that's smart. An audio engineer will tell you that it's far better EQ practice to trim what you don't need versus boost what you like." So on the picture of one held file, folder boxes went out once with the owner's joy, because they made holes. An outline may return only if it makes no holes.
- 12-03 [L1004]: columns centred up and down. [L1117]: lines ran up and down at the pins and crossed other pins. [L1143]: smooth curves: "What a gorgeous and fabulous choice! Let's space these columns out a little further apart so these can breathe". "The Circuit Board cares about the file system. The Local Map cares about the inputs and outputs of Symbols."
- 12-04 [L116], [L146], [L192], [L204]: tried names in the middle of the card with a line from pin to name to pin: "more visual confusion than clarity"; went back to names at the left. (The wide gap inside a card between name and square was looked at then and accepted.) A pin with several lines in: "alchemy", should look richer.
- 12-05 [L1808]: "A node which connects to the focused artifact 2 times should render _closer_ to the center grid column" ... "subgrid columns which lay out their cumulative contents in a brick-like layout to help ensure that connectors don't have to cross over unrelated nodes". "You should immediatley recognize that you're juggling competing interests as you build this layout". "hand me some checkboxes and sliders".
- 12-05 [L3549]: `Internals` always the last row, a "black box", so lines into it stay low and public ones "closer to the top and center, where the majority of attention can be invested".
- 12-06.1 [L822]: depth order said flatly: pins above lines above cards. [L1040]: a line begins blue and ends green, "always both colors".
- **12-07.2 [L2061], [L2177], the first complaint about uneven widths:** "Extra weirdness with dynamic width nodes due to long file path names?"; "we see the center column bleeding right into it. Dynamic width appears to be the source of that particular (but minor) visual issue". Cause then: a card as wide as its longest path. Same cause as today.
- 12-07.2 [L1565]: "fade the irrelevant instead of boosting the relevant"; "we definitely have an overall color excess problem". [L2402]: unrelated cards dim, "illegible at the symbol level and only middling legible at the node filename level".
- 12-07.3 [L890]: "providing visual intuition is worth the effort", over a 6 px gap.

**B, the path**
- 12-03 [L897], 12-06.1 [L2061]: one more hop outward: "Left", "Right" and "Center" will be relative one day.
- 12-07.2 [L240], [L1222], [L1386], 12-07.3: one name in a file using another in the same file, drawn as laces behind the card ("French Corset"). A full day of love. Is it on screen today? (to check)
- 12-07.1 [L304]: static site, embed in Teams. 12-07.1 [L2624]: explored for 30 minutes: "this is wow is what it is!"
- 12-06.1 [L1928]: "Take great care that your fix does not obscure an underlying ugly truth". [L3422]: draw a line only if cutting it would have an effect.
- 12-06.2 [L1560]: search top centre, above everything.

**C, us**
- 12-05 [L4805], again and again: agents saying a picture is right when it is not. The mend that worked was a headless account of what is drawn (12-06.2 [L4116]).

### Parts 11 to 14 · Dec 8, 2025 to Jan 17, 2026 · the path, the first time; then little about the picture

**A, the picture**
- 12-09.1 [L737]: `confidenceCalibrator.ts`: "it's EXACTLY right! I cannot detect a SINGLE thing that broken". The best word of 2025 for one held file: three columns, pin to pin, badges, dim the rest. [L1182]: the highlight goes on the row "between the pins" so lines stay readable. [L1056]: press one name, look, press the next, "in less than 1-2 seconds"; a glow on the pressed row, always.
- 12-16.1 [L2240]: caution with "visual information overload"; barrel files draw "borderline abominations".
- 12-17.1 [L613]: when a name is held, cards with no part in it should go away, so nobody needs "to pan up and down to detect the full extent". Names with no part in it fold up, "often, the simplest solution is the most correct" [L812]. [L1301]: with motion: fade first, then fold. This is a height tool: a card gives back Y when a name is held.
- 12-17.2 [L4511]: "Clicks on any symbol anywhere causes a nontrivial **jump** in the entire render area ... instantly disorienting the user". The held thing stays put.
- 12-18.1 [L1437]: "it would be preferable that each vertical column draws connections only to its immediate neighbors"; a column centred against its neighbours, not top aligned.
- 01-07.1 [L3539]: side panel should widen rather than have "weird thin aspect ratios".

**B, the path**
- 12-12.1 [L509], 12-16.1 [L1195], 12-17.1 [L613], 12-17.2, 12-18.1 to 12-18.5: **From and To**, columns between, both names held, the rest folded, and a link that a colleague opens "immediately as a full path". The plain-words need is 12-16.1 [L1195]: payment page script to `Web.config` entry. Five chats in one day, scrapped twice; "the hard stuff". First agreed failure: drawing against the direction of use (12-18.3 [L1142]): "we should show no results and offer the reverse".
- 12-18.3 [L121]: hold two names (ctrl-press) and the path appears "all without having ever entered any text"; the path "may be more foundational than the Local Map" and should be on every view.
- 12-16.1 [L1337]: "I would feel tremendous grounding" if it opened on the Local Map of the program's entry file; recent places remembered; "deterministic hyperlinks".
- 12-19.1 [L1217]: "giving all stakeholders of any workspace a common visual language"; also "Watching the evolution of a workspace commit-by-commit" and several workspaces together. All three still named in `direction.md` a year later.
- 12-08.2 [L971], 12-10.1 [L2154]: the "Internals" row as a "black hole".
- 01-06.1 [L4725], 01-08.1 [L300]: ordinary documents as grey dots in the Force Graph.

**C, us**
- 12-11.1 [L358], 01-16.1 [L2451]: the same anger twice: thresholds lowered, tests bent. "Every mess is our mess".
- 01-16.1 [L219]: what the owner most wanted kept: "I can propose things **that are wrong**", and "not be glazed".
- 01-16.1 [L662]: "please lord don't use emoji icons".
- 01-12.1 [L2502]: do not revert or flip; "The correct path forward is a _dialogue_".

### Parts 15 to 16 · Jan 17 to Mar 9, 2026 · compilers, cleaning, and the card is named

**A, the picture**
- 01-26.1 [L175], [L3020], [L3066]: columns must be centred again after names fold; twenty-odd rounds over lines dimming on hold. The held picture is re-measured whenever heights change.
- **02-24.1 [L1844], the card is named:** a block of the file's own words "into a defined area of a Card-like UI element (i.e. the box area of the picture for a pokemon card) followed in the remainder of the card by the nicely-rendered list of public symbols"; "Perhaps the Local Map becomes easier to render when we have **an elegant visual standard for what each of these Card-like nodes really looks like**?" [L2080]: "the card component becomes the universal node detail renderer". So the wish for one card standard is ten months old, and from the owner.
- 02-24.1 [L2080]: the Circuit Board "borderline useless for me and you ... It abstracts/hides insufficient amounts of complexity." Wants nested folders one goes into; or "a dynamically rearranging system of leaf-or-directory-like nodes which connect to one another, taking the Local Map approach and finding ways to generalize it". That second one is the 2D map we have now: files and folders as cards in one picture.
- 02-24.1 [L2509]: I must not undersell the Force Graph: "tells me by _far_ the most about our software at a glance"; "I can see the _emergent_ (non-directory-bound) shape".
- 01-17.1 [L1529]: "an emergent... old cobweb maybe?" Clusters judged by eye.
- 02-23.1 [L366]: hovering a name shows its docstring; "no content ... which is truly 'invisible'".

**B, the path**
- 02-23.1 [L366]: From/To draws "bizarre connector lines which extend in the wrong direction".
- 02-24.1 [L2731]: a new need: the exact route of card data through the payment code, sent to the security people as a link. [L3199]: when several shortest paths exist, why draw one? [L3536]: drawings of near-miss and split paths "absolutely awesome".
- 02-24.1 [L1800]: "a report generator" for people who do not write code.

**C, us**
- 01-28.1, 01-29.1: "grading our own homework".
- 02-15.1 [L1148], 02-16.1 [L1771]: "aiming for depth much more than breadth".
- 02-24.1 [L2731]: this is the first "read every one of my prompts" exercise. The owner invented it to answer "a way in which I wanted to use this software", not to count complaints.

### Part 17 · Mar 9 to 26, 2026 · the membranes are born

**A, the picture (this is the source of the lost outlines; read closely)**
- 03-17.1 [L2419]: a new folder view made files take "varying shapes without visual indication as to why. Whereas the old Circuit Board treated **all files as equal-sized nodes** deep inside their nested directories, the new approach treats files, visually, as if they are directories." So: (1) uneven file sizes read as a claim about the file; (2) a file and a folder must not look alike. Today's picture has both faults (a closed folder is a card with a chevron).
- 03-17.1 [L2419]: "There is little to anchor the user to the space ... All prior landmarks disappear."
- 03-17.1 [L2453]: "Why are the circuit board and the local map separate?"
- **03-22.1 [L240], the word:** "surrounding-like-a-membrane (parent)"; "the active directory is always the same size, and the parents drift into the background at increasingly large sizes, enveloping one another".
- **03-22.1 [L344], what an outline is for:** "the points at which the two visible ... artifacts ... share some common directory is the point at which **a single membrane engulfs the two files whose connectivity is being examined, connections between those nodes piercing various layers of membrane to reach one another** as needed." An outline is not decoration of one card's folder: it says *where two connected files meet*. A wire crossing a line = a dependency crossing a folder border.
- 03-22.1 [L710]: "Membrane Map. I _love_ that name." [L535]: "an insanely elegant answer"; also "even in this unified visual representation, there will likely be many many different variants of it".
- 03-23.1 [L4208], [L4466], [L4637]: going into a folder must not shrink the letters: "the font _does not resize_"; the folder in the middle keeps one size, outlines grow round it; "the universe moving around the user".
- 03-23.1 [L6197], [L6347]: outlines are "_squishy_ and _wobbly_ and capable of expanding to very large sizes"; uniform "until we get down to directories with these actual non-compressible units in them -- things with _symbols_ which _connect_".
- **03-23.1 [L5496]:** "many many files rendered as **uniform-ish cards**".
- 03-23.1 [L6675]: outlines must fit nested, not only the innermost.
- 03-23.1 [L6930]: cards must move sideways to keep left = uses, right = offers. Left to right wins over folder order.
- 03-24.1 [L749]: the held view should look "just as it does in the Local Map (**with the exception of the common membrane** bounding the various parties ... and piercing through the membranes which are distinct)". The clearest spec there is.
- 03-24.1 [L2889], [L3587]: while a file is held, outlines are also **the way out**: press the outline to go back up to that folder. "get the membranes ... inplace all the time". So outlines did two jobs: say what shares a folder, and take one back up.
- 03-23.1 [L2476], [L2622]: a file that is both used and using: short stubs behind the card rather than a long line back; hide, do not dim.

**B, the path**
- 03-23.1 [L1405]: hold one name, then a name in a neighbour, and so on outward: free exploring from pin to pin; "respecting the left ... and right".
- 03-23.1 [L2702]: with that, From/To "shrinks dramatically".
- 03-23.1 [L1689]: the whole state in the link.

**C, us**
- 03-22.1 [L1062]: ask at a fork, do not assume.
- 03-23.1 [L4208]: "I sincerely disagree that this is ready."

### Part 18 · Mar 26 to Sep 28, 2026 · membranes made good, burnout, the return

**A, the picture**
- 03-26.1 [L514]: motion: "the instantaneous movement of elements to their new position is leaving me disoriented"; lines draw from giver to user after cards have settled. [L1671]: a press must not rebuild everything.
- **03-26.1 [L2038], [L2181], [L2366], how outlines behave when a file is held:** common folder = one outline across columns ("which span more than one column"); left to right order comes first; "all directories up to the root from the highest LCA to still be clickable"; now and then a double of a card is allowed.
- **03-26.1 [L2619], [L2841]:** two checks the owner made by eye: "why is there no common `packages/shared/src/` membrane encapsulating the bottom 4 nodes?" and "no directory name on 'membrane'". So: an outline that is missing is a fault, an outline with no name is a fault. [L2961]: "Color me impressed!"
- **03-27.1 [L1346]:** cards are folded until something is held: "nodes that flank the focused node are **roughly-equivalent in size**"; first press on a file holds all its names, "with the added enhancement of seeing the parent 'membranes' around the interactors"; the outlines look the same before and after holding.
- 03-27.1 [L2382]: a folded card should not show "Internals" alone; it gives "the false impression".
- 03-30.1 [L2698]: a card that pokes out of its outline is a fault worth the first test.
- 03-30.1 [L843]: fear of "odd wide spanning of directories". 04-01.1 [L1786]: bundles of lines between folders on hover: rejected and reverted; work left on "autopilot".
- 09-26.1 [L161]: "I want to see the wires cross. I want to see things which talk to each other cluster together more closely." "so visually obvious ... that words are hardly warranted at all."
- 09-26.1 [L421]: the closest view is "a wonderfully intimate display ... which the more-multipurpose-but-less-enjoyable Membrane Map came to ultimately try to replace". Honest weight: the outlines were *useful*, the Local Map was *enjoyable*.
- 09-26.1 [L491]: "utilize languages which allow me to use an arbitrary number of spaces/tabs so that I can **visually align things which are semantically aligned** ... I can reason over the code way faster this way". The best single reason for one card width: what is alike should line up.
- 09-27.1 [L829]: four pictures given as the standard to meet.

**What I see in those pictures** (`2026-09-27.1.images/`)
- `2026-09-28-0226-3.png`, the Membrane Map with names held. **Every card is exactly one width** (x 352 to 646 and 742 to 1037, about 295 px), in two columns that line up. Two outlines, `packages/shared/src/tooling` and `scripts/slopcop`, each **as wide as both columns**, one above the other, a small gap between; the folder's path written once, small, upper left in the outline. **The cards carry only the file's name, no path.** Lines leave one outline and enter the other, so "this folder feeds that folder" is seen without reading. The gap between the columns lies inside the outlines, so the outlines cost about 9 px at the sides and 26 px for the name.
- `2026-09-28-0226-1.png`, the Local Map with `localMapBuilder.ts` held. **Two widths only:** neighbours about 166 px (385 to 551 and 923 to 1089), the held file about 240 px (627 to 867), so near 1 to 1.5. Folder names stand as small grey labels over groups of cards in one column (`SHARED`, `CLIENT`), and the path twice on each card (above and below), which wraps to two lines rather than widen the card.
- So in both loved pictures widths were already steps: one, or two. Uneven widths came in with a later rewrite, not with either loved view. (Check when.)

**B, the path**
- 09-26.1 [L161], [L348]: boxes for whole programs on one canvas, look inside, lines between; take it to work and "show non-software people what I do and they can _see it_".
- 09-26.1 [L421]: "I suggest we lead with understanding a single piece of software and grow from there." Zelda: "logarithms of scale".
- 03-28.1 [L264]: a hold must survive refresh and sharing.

**C, us**
- 09-26.1 [L445], [L714]: too much certainty in documents; "Uncertainty here should feel healthy."
- 09-27.1 [L829]: "a genuine lack of familiarity with the visualizations which exist presently". We proposed what they already had.
- 09-27.1 [L456]: "The thing I don't want to have happen is for the understanding of the system to run away from me."

### Part 19 · Sep 28 to 30, 2026 · the World Map, and orientation named

**A, the picture**
- 09-27.1 [L911]: "Local Map is almost certainly the most polished ... Membrane Map is perhaps the most versatile/capable? The most performant and absolutely most useful by far has been the 3D force-directed graph." Three virtues, never yet in one picture.
- **09-27.1 [L2410]:** "If we just open to the Membrane Map, **the mess of wires should be gone, as Membrane Map wraps directories** ... It combines the benefits of 'Circuit Board' (folders) and 'Local Map' (symbol connnectivity). We just want the membrane map to be **as beautiful and functional as the Local Map** before it's our default." The bargain in one line: outlines + the Local Map's finish = the default. We took the default and dropped the outlines.
- **09-27.1 [L2457]:** "the overall visual style and **sizing and spacing** and coloring shown in the preexisting 'Local Map' should inform ... the 'Membrane Map'". "directories (more often than not) themselves contain additional directories. How deep do you go?" 09-29.2 [L158]: "one level depth render is reasonable".
- 09-29.2 [L1152]: "I feel that, pixel-for-pixel, I know more from _a single image_ of the preexisting Local Map versus the preexisting Membrane Map. **Simultaneously**, ... I can learn more from the **continuous interaction with** the Membrane Map".
- 09-30.2 [L992]: "a *foundational need for preserving orientation*": "**FINALLY**!!!!"
- 09-30.2 [L1102]: small neighbourhood map liked; "wires crossing over nodes all over the place" = worse than the Force Graph.
- 09-30.2 [L1528]: "it was genuinely non-obvious to me that we were looking at directories at the root view". Folders must look like folders.
- 09-30.2 [L1143]: "you need a way to hide/abstract/bundle away the parts that aren't relevant (sister subdirectories, unused symbols, etc.)".
- 09-27.1 [L1258]: the World Map on white with coloured districts: "HOLY SHIT THIS IS SO GOOD". Its districts are outlines round things that belong together, with the name at the edge. The same idea, loved at the other scale; a held file's folders could speak the same way.

**B, the path**
- 09-27.1 [L2347]: every claim on screen should be a link; "at least two ways to do anything", most of all moving about.
- 09-27.1 [L1527]: "that gentle data flow motion on the local map too". Has it come? (check)
- 09-29.2 [L1374]: back and forward "_desperately_"; the left bar could go.

**C, us**
- 09-29.2 [L1434]: "In design, nothing is accident. Everything is a choice to be justified."
- 09-30.2 [L1222]: small text callouts: too many.

### Part 20 · Sep 30 to Oct 5, 2026 · steps like a board game; the outlines beat the new map

**A, the picture**
- **09-30.2 [L1859], the first "quantized":** "board game events and transitions are highly *quantized*. **Things happen in easy-to-reason-about numbers and sizes. Math is only math that can be done in one's head** in a typical board game." [L1939]: "some low-but-distinct-quantized-set of views". So "quantum" to this owner means: *few enough that a person counts them without trying*. That is the whole reason for "1-2 quanta of width", and it rules out a fine grid with many widths.
- 09-30.2 [L2213]: the outline map "gets poppin' when you start doing many many hops of symbol pinning. **THAT** is what it's amazing at".
- 10-01.1 [L397]: things missing from our scores: "bringing things which are collocated closer together (common folders, etc.)"; [L694]: "no grammar to node orientation. Connections fly out in all directions". 10-02.1 [L140]: "I might regret having built those metrics at all."
- 10-01.1 [L397]: "Is that the shape of the software?" Do not reduce the mess by lying; hold one name to thin it.
- **10-02.1 [L911], outlines against no outlines, side by side on the owner's own screen:** "I see that the Membrane Map is honestly outperforming in terms of readability, and **it is extremely obvious which things are within similar directory parentage** ... unbeaten for multi-hop understanding". And the cure in the owner's words: "if we just had **a little bit of nice folder drawing** (like **replacing** the 'Selected Artifact' and 'Dependencies' and 'Dependents' text with just the directory names or something) ... would be perfect". Little, and *in place of* other words, not on top of them.
- 10-02.1 [L911]: the folder-only screen "rather annoying to look at"; "the common membranes ... during symbol pinning is probably the closest we've come to fusing the concepts".
- 10-02.1 [L477]: "if the user's eye is looking at a thing, that thing should stay relatively situated inplace while the world moves around it".
- 10-02.1 [L1060], [L1223]: 2D to 3D in one motion: "Holy f*cking sh*t".
- 10-03.1 [L77]: a card not in play shrinks to the names in play.
- 10-03.1 [L101]: outlines draw from the inside out: nearest folder first, then common ones; and fold in reverse.
- 10-03.2 [L121]: "Maybe if directory pseudo-types are turned off, the Local Map behaves like its oldest original self". The owner has room for a switch.
- 10-05.1 [L393], [L559], [L658], [L774]: "guitar strings": many even, parallel long lines are noise. Bundles that part late: "**phenomenal**". Reward: "minimize the path length to the destination **cumulatively across all rendered paths**".
- 10-05.1 [L393]: a line crossing a folder edge might pass *behind* it, "dulled or refracted"; a card that sticks out of its outline to the right: seen at once, as a fault.
- 10-05.1 [L596]: order of names may be moved to shorten lines.

**What I see** (`10/2026-10-02/2026-10-02.1.images/`, `10/2026-10-05/Screenshots/`)
- `turn-14-membrane-symbols-and-checks.png` (the one that won): three columns, cards all about 277 px; one outline `scripts/slopcop` round five cards in all three columns; a second, `packages/engine/src/tooling`, only as wide as its one card, below left. File names alone on cards. The eye gets "five of these are one folder, one is from elsewhere" before a word is read.
- `turn-14-local-symbols-and-checks.png` (the one that lost): the same six files. Path under the title, folder again in italics at the foot, "+3 symbols", "9 connections outside this view": four lines of small grey text a card. Outlines are there, but so faint they do not read. Right-angled lines run round the outside. Cards 175 to 210 px, no two alike. **Uneven widths begin here**, with the path set beside the title on one line.
- `estate-chain-local-map-bundled.png` ("phenomenal"): outlines nested two deep, faint, folder named at the upper left; cards 222 to 252 px. So slight unevenness did not stop the praise; the lines and outlines did the work. Unevenness hurts most when cards stand under one another in one column, as on December 23.

**B, the path**
- 10-02.1 [L911]: Local Map finish + Membrane Map arrangement = "fabulous". Asked for on Sep 28, Oct 2, Oct 3; in hand on Oct 5; the outlines gone on Dec 22.
- 10-02.1 [L477]: which view leads where must be plain; back and forward "absolutely essential".

**C, us**
- 10-01.1 [L397]: a score of ours preferred what the owner's eye did not.
- 10-05.1 [L703]: "What is the **durable**, **corect**, **permanent** implementation? Implement that."

### Part 21 · Oct 5 to 15, 2026 · squishy outlines, even rows, one Local Map

**A, the picture**
- **10-06.1 [L266], X in steps, the owner's own words, two months early:** "the membrane is allowed to extrude itself in both spatial dimensions available, even if **the X dimension is quantized as lanes**". [L324]: "Membranes are squishy. Let's get squishin'."
- 10-06.1 [L324]: lines crossing outlines: "not 100% averse"; wants a lever.
- 10-06.1 [L592], [L675]: one-width letters for symbol names? word wrapping and lane width as levers.
- 10-06.1 [L1613]: "'Every level, the default' was the clear readability winner to the human eye": outlines at every depth won over fewer.
- **10-07.1 [L202], evenness asked for:** "a force which optimizes for the _prevention_ of membrane _unevenness_ ... a reward for every node in a membrane which is precisely level with others ... a bit more flat/**row-column-grid-like** behavior ... it surprises me how easy my eye can pick out what at least _appears_ to be a suboptimal layout ... Directories should be rewarded for **rectangularity** and punished for strange ameboid shapes".
- 10-07.1 [L253]: a closed folder "sould look distinct"; no lines ever go to a closed folder, for the folder opens round the file in play. [L308]: three states: closed, encasing, open; press the folder's **name** to open it; "X" to close. (Today lines do go to closed folders, as lists. That is a turn; was the owner asked?)
- **10-13.1 [L23], the sentence that defines "aesthetic":** "a couple membranes to be a tiny bit taller could prevent the uneven top surface ... more-aesthetically-pleasing actually means '**less work for the eye and brain to perform while presenting identical information**'."
- 10-13.1 [L189], [L438]: "Compact" and "Geometric"/"Relaxed": evenness, "element alignment at top or bottom". [L860]: Relaxed may pay a little line length "for the benefit of more points of alignment".
- 10-13.1 [L1069], [L1181]: outlines up to the root: "Sometimes I'm in favor and sometimes I'm against." "_incredibly thin_ membranes encasing the outermost". (Not settled. A thin one-line frame for ancestors is a wish of the owner's.)
- 10-12.1 [L172]: no text to warn; scroll must not switch 2D to 3D; "The latest round of frontier models loooooooooves text on the page".
- 10-13.1 [L1276]: outlines are a 2D thing: "Encasing volumes would not be preferred in the 3D space".

**What I see** (`10/2026-10-07/Screenshots/owner-hosted-warehouse-app.png`, `10/2026-10-13/...`)
- `owner-hosted-warehouse-app.png`: the outline of one folder steps up and down like a staircase round cards at different heights (its top edge jumps at three places); very faint. This is the "ameboid" the owner points at. The path, 80 letters long, is printed at 6 px on every card and every outline.
- `turn-7-01-relaxed.png`: three cards in one folder, 164, 171, 153 px wide; one outline, straight, one name on it. Calm. Here the uneven widths are hardly seen because the cards stand side by side, not in one column.
- `generator-100.png`: twenty cards, outlines three deep. Column of ten tests at the right all 141 px wide = calm; `compare.ts` above it 134 to 137 = looks like a mistake. In a column, 4 px of difference is seen.
- So: evenness is judged by **edges that run on**. Equal widths in a column, equal tops in a row, straight outline sides.

**B, the path**
- 10-12.1 [L311]: Membrane Map and Circuit Board retired: "The unification is complete." The owner gave them up *because* the Local Map now had the outlines. Taking the outlines away on Dec 22 took back what that trade was made for.
- 10-08.1 [L398]: "it exists to **prevent your understanding of complex systems run away on you**".
- 10-08.1 [L652] to 10-09.1: World Map: authored by a person, helped by evidence.
- 10-13.1 [L1069]: a list of what is held, to let go one by one. 10-14.1 [L324]: one search field that becomes From/To.

**C, us**
- 10-08.1 [L718]: "talk over users' heads and use hyper-terse verbiage ... the onus really does fall back to you."
- 10-07.1 [L80]: too much weight on the last thing said.

### Part 22 · Oct 15 to 31, 2026 · time, 3D, and few words

**A, the picture**
- 10-20.1 [L236]: 2D by press alone: "it's just a BLAST to play around in within the 2D local map". 10-19.1 [L2320]: "'swing along the monkey bars' of the connections, without losing my bearings too much".
- 10-20.1 [L541]: far out, draw only "what the human eye can actually perceive". An outline with one name is what still reads when the cards no longer do.
- 10-24.1 [L22] to [L389]: line thickness and zoom: "zoom _resistant_ rather than zoom _invariant_".
- 10-24.1 [L1021], [L1069]: sizes of folders in 3D: tried by contents, then by count, then "**Just all folders as the same flat size.** Something that simple could very well be valid"; 10-28.1 [L330]: "didn't we land on uniform size directory nodes on that one?" The second time this owner chooses one size over a measured size.
- 10-23.1 [L271]: "'Membrane Map' and 'Local Map' merged to become just '2D Local Map'."
- 10-31.1 [L24], [L70]: colour on lines made it worse; groups that are not joined should stand apart.

**B, the path**
- 10-16.1 [L82] to 10-26.1: the timeline: scrub, not play. 10-28.1 [L330]: file explorer or canvas? "I agree that this is unresolved."

**C, us**
- **10-30.1 [L109]:** "people _just won't read text_ ... avoid _text authored by us onscreen_ ... an explainer or a tutorial is a big big copout." A folder's name is the reader's own text, so an outline costs none of ours.
- 10-16.1 [L377]: "What is the right final shape? Build that".
- 10-29.1 [L284]: dials that need setting per repository are the wrong dials. Steps of width must not become a dial.

### Part 23 · Oct 31 to Nov 12, 2026 · the card as a playing card; **the width question already answered once**

**A, the picture**
- **11-03.1 [L1005]:** "center on that **CARD** (I cannot stress enough how "Card" really does carry the semantics of trading/playing cards) ... the **normalization on the single card** will have been an extremely valuable standardization step and aesthetic benchmark/anchor/waypoint." "2D ... a person learns by zooming out". 11-04.1 [L95]: "a Card is more portrait."
- **11-05.1 [L171], what happens to a name that does not fit:** "hold font sizes relatively steady (node name, symbol names, descriptions) and **allowing more `...`-like cutoffs to keep the card the same size, that would be optimal**, I suspect."
- **11-05.1 [L553] then [L572], same width, own height:** "_forcing_ the cards to take on a completely fixed size (not fixed in screen space but in world space)" ... "Don't evil genie me, hold on! ... **Something with more symbols should be longer!!**" So: length is information (how much a file offers); width is not. This is the cleanest statement in the year of what December 24 asks for.
- 11-05.1 [L254], [L274]: names evenly spaced; "even treatment ... or 1 line, or 3 lines": a set number of lines each. (Y steps, in seed.)
- 11-05.1 [L266], [L288]: a card never changes size when one zooms.
- 11-05.1 [L664]: "we should be willing to cut off symbol name text through truncation of some kind if it exceeds the horizontal boundary necessary to draw _at least one scale-invariant badge_". A second time: cut the name, keep the badge.
- 11-05.1 [L664], 11-08.1 [L935]: looks change at 2 or 3 steps at most: "quantized and sufficiently few in number so as to not be jarring".
- 11-06.1 [L642], 11-07.1 [L434]: `Internals` has a slot of its own; "The human eye has detected lines shlappin' into one another": a few px out of line is laughed at.
- 11-06.1 [L1003]: "bags of cells" in 3D: "F*CKING PHENOMENAL ... tactile JOY". Skins round groups, pressed to open. (An outline round files, in the other view, is the thing this owner loves most in November.) [L485], 11-07.1 [L94]: never a bag with one cell.
- 11-02.1 [L292]: a switch: ancestors "drawn all the way out to the root", or "only the salient directories pertaining to the current pin set".

**B, the path**
- 10-31.1 [L160]: 3D by discovery, one press at a time. 11-02.1 [L118]: "it is _possible_ and at least somewhat easy to view the whole".
- 11-02.1 [L118], 11-03.1 [L750]: do away with the Detail Panel; the words of a file on the card.

**C, us**
- **11-03.1 [L812]:** "I am borderline aphantasic, which is why I ask you to create many permutations and show all of them to me."
- 11-03.1 [L852]: name the principle, teach. 11-07.1 [L392]: "alternatives" that are the same to the pixel.
- 11-05.1 [L829]: "Do the correct thing, even if it requires moving slowly."

### Part 24 · Nov 12 to Nov 21, 2026 · things lined up so the eye can scan; folders full of cells

**A, the picture**
- 11-13.1 [L188]: empty room is noticed first: "a LOT of the actual node cards' real estate goes totally unused if no symbol connections are present". "Flow" beats "Grid" nearly everywhere, but "grid does indeed lay out the nodes more cleanly, **especially when only directory-level pinning has occurred**". A folder held is a grid; a file held is a flow. [L298]: "**If you can get flow to look like a grid**..." [L470]: "This is getting much better. The only place I'm seeing blank space is ... nodes with lots of symbols which are very long."
- 11-13.1 [L828]: sees one row "taller ... but only by a very very small degree. I thought that was interesting." This eye catches a few px. The five widths on the Dec 23 screen (158 to 249) are far past that.
- 11-13.1 [L828]: a folder that is closed is "underwhelming and doesn't indicate to me 'this thing can pop open and let out a lot of stuff'". 11-15.1 [L215]: "Cells is definitely my favorite", plus "a slight variation on the node corner rounding (more square-ish?)" so it reads as a folder. 11-15.1 [L609]: "WOW! I _love_ the splash of color those directories provide". 11-18.1 [L2789]: "The cells are delightful! Love that I can click them to open them too!" So a closed folder that looks different from a file has been in hand and loved. On Dec 23 a folder standing as a list looks almost like a file card.
- 11-15.1 [L59]: outlines "still aren't exceptionally _useful_ (interaction-wise) at high zoom-outs because there are no buttons to interact with". An outline must be something one can press.
- 11-15.1 [L215]: a symbol name "willing to wrap onto a new line (I'm not confident this is preferable)". Third time: cut, do not wrap.
- 11-16.1 [L467]: "+2 files" could be "cute little cells that could be clicked on to expand them": shape in place of our words.
- **11-18.1 [L3624], the owner's own craft at work:** 36 queries "aligned semantically similar items by eye, moving all the outputs ... over to the **exact same column position** ... so that a reader could scan these queries by eye and find _exactly_ what they're looking for." This is why card widths matter: equal widths put the round pins, the names and the square pins each at one x in every column, so the eye runs down.
- 11-18.1 [L1874]: "membranes kind of form and break and re-form as new hops were taken" (3D).
- 11-18.1 [L3433]: a hovered row must light its wires; "I cannot intuitively tell where the wires are which are causing an issue"; "French Corset. How did this phrase never come up?"
- 11-18.1 [L4625]: framing: keep "the monkey bars you've been swinging along, starting small".
- 11-18.1 [L5936]: "Making our own software look aesthetically pleasing to itself will pay higher dividends."

**B, the path:** the work demo (own repositories on "absolute garbage" machine) by Dec 7 or 8 (11-19.1 [L5292]); ditch the Detail Panel and perhaps the left side (11-18.1 [L4350]); time in the 2D map (same); pages that write pages (11-21.1 [L250]); interactions that can be undone (11-18.1 [L5936]).

**C, us:** 11-15.1 [L653]: "minimize visibile words that come from _us_". 11-18.1 [L2576]: "answers to the question of 'why?'". 11-21.1 [L35]: "overcertainty which made it into the work item markdown files". 11-15.1 [L358]: layout "_emergently_" from competing concerns "is what I believe is genuinely unique ... I don't want to lose sight of it": so fixed widths are a rule for the card, not for where cards go.

### Part 25 · Nov 21 to Dec 3, 2026 · hiding beats decorating; a frame means a real folder

**A, the picture**
- **12-03.1 [L1541]:** files not read could be gathered "Only if we find a way to style 'Not Read' to _not_ look like a file folder. ... Imagine your file explorer just invented a folder name that wasn't a real directory and stuffed things in there." So an outline with a name may be drawn only for a folder that exists, with its real name. No outline for "uses", "used by", "more", or a set of our own.
- 11-27.1 [L514]: "**0 hops is SO MUCH BETTER!** ... remarkably more understandable ... a quantum leap in legibility." Nobody had tried it ([L201]: "no model has placed or attempted a '0 hops' option"). The largest gain of the month came from *drawing less*, not from styling (11-25.1 [L529]: "tapered node connectors ... haven't helped the spaghetti at all. Indeed ... even trickier for my eye").
- 11-22.1 [L1282]: walking folders in 2D, lines suddenly drawn make "the whole layout goes wild and things _massively_ reshuffle ... That is too much surprise". A grid of a folder's files must stay a grid until asked. The mirror button: "_AWESOME!!!!!_".
- 11-23.1 [L558], 11-24.1 [L1119], 11-25.1 [L148]: names with no line folded away by default; pills `Connected (+N)`, `All (+M)`; "It's just the `+N symbols` I struggle with".
- 11-25.1 [L148]: "even the most _gentle_, subtle of motion" on lines to tell direction; "drawing cards inside other cards".
- 12-01.1 [L29]: "Anything which can be interacted with should not be so small or thin that it cannot be reasonably clicked or tapped." So a thin outline cannot itself be the only thing to press: its name must be.
- 11-27.1 [L789]: rims on cards for tests and documents: the card's own edge already carries meaning, so the folder outline must not look like a second rim.

**B, the path**
- Sharing: [11-29.1 L817] "numerous discussions over, and unresolved questions remain abound"; full shareable state wins over a short address ([L978]). Showing a change (11-22.1 [L1996]). A README of moving pictures (11-22.1 [L2446]). "Knowledge Center" with the samples as cards, and a button that downloads the blank page (11-30.1 [L430]).
- 11-30.1 [L755]: text on screen selected and stuck. 12-01.1 [L210]: letters blink at zoom steps.

**C, us**
- 11-24.1 [L194]: "questions themselves are not problems"; the trouble is that they were "getting buried". 11-29.1 [L1156]: hunt "contradictions" and "fault lines".
- 11-21.1 [L2148]: a person "will inspect the images with almost _no_ thoroughness at all, but they will _navigate_ and _move_". 11-30.1 [L1145]: test without search.
- 12-03.1 [L125]: motion of our own: "Almost none! Very gentle and nearly unnoticeable if any."

### Part 26 · Dec 3 to Dec 10, 2026 · what the 2D map is for, said in one line

**A, the picture**
- **12-07.1 [L421], the owner's definition of the view we are drawing:** "imagine the 2D local map ... as a sort of 'Isolate' functionality -- a place where one can see **a beautiful flattened 2D lineup of cards** and connectors and symbols and text describing **a file and its direct neighbors**." A *lineup*. Direct neighbours only. Same message: "impose as little of ourselves ... make legible complex things."
- **12-05.1 [L283], folders in the picture:** "If we're going to draw connections to folders, by golly, we should just put green and blue pins on their hips so that things can go in ... Raises very difficult question of what to do about subdirectories and how deep you go". This answers my question from part 19: lines to closed folders were asked for on Dec 5, later than "wires to a closed box should be impossible" (Oct 7). [L237]: 2D one step out, falling back to folders only when a scene is too much for the machine: "there's no way to stop the folder-hiding, and the overall experience of trying to extract those connections back out is pretty nonintuitive". So the fallback is for load, not a style.
- 12-05.1 [L323]: "+N connections stuff on folders barely ever works ... It is a _beast_." 12-04.1 [L48]: that button "way too small at distant zooms".
- 12-05.1 [L177]: a "structure" form that takes "every connected object to the pinned set and just arrange them into their directories more neatly", with the doubt "why are all these things here?".
- 12-05.1 [L141]: icon for flow: "a single wire with two connecting pins".
- 12-07.1 [L200]: at work, in a map of their own: groups and subgroups, connectors "discovered hop by hop, not drawn by default", "there is no way to show all connector lines onscreen at the same time and make it look reasonable, **nor all labels (group, subgroup...)**". So not every nested outline can carry its name at once.

**B, the path**
- 12-05.1 [L283]: "if there is a configuration that is so vastly and inarguably better ... it probably shouldn't be surfaced as configurable". Widths: no dial.
- 12-06.1 [L66], [L499]: in the end "only the Knowledge Center and the Map"; both side panels gone. 12-06.1 [L253]: the software explains itself. 12-10.1 [L265], [L288]: sharing by a string one can paste; a read-only copy to send.
- 12-07.1 [L149]: could 2D be one straight-on look at the 3D map? "an idea to have haunt us".

**C, us**
- 12-08.1 [L24]: summaries "sand down my rather relentless near-hyperbolic prose". 12-05.1 [L76]: jargon. 12-06.1 [L525]: models add more than they subtract. 12-08.1 [L385]: "Sorry but how is this a fork? We've talked about this multiple times." 12-10.1 [L44]: "so many nits that I have with every single screen ... As a human user, these things feel very obvious."

### Part 27 · Dec 10 to Dec 13, 2026 · **"the 2D local map *is* the Membrane Map realized"**

**A, the picture**
- **12-10.1 [L971], correcting the root of that day:** "This indicates a total misunderstanding of what the 'Membrane Map' _is_. ... **What we now enjoy as the 2D local map _is_ the Membrane Map realized.** It was so superior to anything else in 2D that we stopped splitting 2D map views ... **Track the trajectory of the membrane map.**" Twelve days later (Dec 22) the outlines were cut from the held view. This is the plainest line in the year for putting them back: not an ornament of this view, but what it *is*. We were also told, in so many words, to follow that history.
- **12-12.1 [L2734], what the outlines carry:** "the final places where the transition isn't being sold is the 2D-to-3D ... And I believe that the 'membranes' of the 2D local map are strongly at play. Which makes me wonder if we should consider unification of 'Structure' and 'Flow' in some manner in order to **ensure continuity of membranes (non-arbitrary membranes)**." The outline is what a person holds on to while the picture turns from 3D into 2D: the bag becomes the frame. Without it the turn has nothing in common on both sides.
- 12-12.1 [L2464]: bags that are not perfect spheres, "shrink wrapping"; [L2560] "Cells was a BLAST"; [L2584] "the kind of membrane wrapping you're doing is ... very much in line with my overall vision". Shrink-wrap is loved in 3D; in 2D it was the "ameboid" fault (Oct 7). Different rule for each: round and tight there, straight here.
- 12-12.1 [L982]: a set of plain comparison forms, among them "Grid": "Quite lame" ... "oversimplified", "ruthlessly disorienting to navigate ... no regard for the need to see persistence of the last elements". Warning for one width: a rule for the *card* must not turn the lineup into a dead grid.
- 12-10.1 [L606]: cards that grow and shrink with zoom: "still feel unsettled on the whole business of resizing cards on zoom."
- 12-11.1 [L574], [L586]: one held file, and wires in orange going backwards: "Why does this 2D layout fail so immensely with just 1 pin?"
- 12-11.1 [L315], 12-12.1 [L2251]: the map at work: hold one thing, "zooms out until all of its interactors can be seen in the same camera shot": one simple rule, everything else follows. An even card width makes this cheap: the width of the lineup is then known by counting columns.
- 12-12.1 [L2391], [L2407]: the square pin: "window shape?"

**B, the path**
- 12-12.1 [L2203], [L3044], 12-13.1 [L715]: go in and out of systems and folders by zooming, one motion; following a path from system to system. 12-11.1 [L432]: folders that halt the browser ("landmine").

**C, us**
- 12-12.1 [L884]: "have we talked about this before?" 12-10.1 [L682]: reject "Option A versus Option B" as often as the owner does. 12-10.1 [L310]: "Let yourself get distracted", "Question everything". 12-13.1 [L471]: "`direction.md` is now only 165 lines ... Its function and purpose elude me."
- 12-12.1 [L1271]: "if there is text on the screen, you can click it and it _does something_." So a folder's name on its outline must be a thing to press.

### Part 28 · Dec 13 to Dec 16, 2026 · **"best when the membranes are the directories"**

**A, the picture**
- **12-14.1 [L326], asked and answered eight days before we cut them:** "I've found that the 2D local map/'Isolate' area is **best when the membranes are the directories**. I believe we have tried it with things other than directories engulfing the cards in some flow-equivalent state, but I'm not 100% sure." So: outline = folder, in the held view, and nothing else.
- **12-13.1 [L1559]:** "The electron cloud(s) surrounding the 3D local map nodes *must* become the membrane(s) surrounding the 2D local map cards." The word *must* is the owner's, in slanted letters. [L2159]: "you are actually getting 'membrane' continuity. That's extremely impressive." 12-14.1 [L453]/[L726]: the turn from 3D to 2D and the outlines are one problem. So on Dec 22 one half of a thing that had been built, seen and praised lost its other half.
- **12-15.1 [L823], [L852], a unit of space has a precedent too:** human tendencies should be codified "into actionable **quantum _things_ that you design around**" ... "A great game dev creates a distance metric of '**1 jump distance**'." One unit, everything counted in it: the X unit should be that, not a pixel number.
- 12-13.1 [L1559]: a file full of calls to itself should look "almost self-constrained" ("French Corset").
- 12-15.1 [L2771]: a matrix of rows and columns is "really really un-fun". A lineup is not a table.
- 12-13.1 [L2581]: no scenery "unless they are carrying *meaning* from *measurement*". An outline is one: the folder is a fact.
- 12-14.1 [L536]: "A great game developer finds ways to milk the mechanics they have to the fullest."

**B, the path**
- "Grand unification" (12-15.1 [L2997], 12-16.1): map from outside to inside to file and back, one motion, not seams; 12-16.1 [L736] "the _visual unification_ seems still far off". Connections uncovered by pressing, like the owner's map at work (12-14.1 [L869], [L933] "very very intuitive"). A path one can send to a colleague; at work: "Bossman wanted to know immediately: 'How do we get this happening in CICD?'" (12-16.1 [L841]).
- 12-15.1 [L2443]... badges: "There is a big difference between *being* something and *calling* something."

**C, us**
- 12-16.1 [L1125]: "What could the user see that prior models/agents didn't/couldn't? Can _you_ see it now?" and a "**visual historian**", "a true visual comparison library". We removed the outlines without laying old and new side by side; this is what that request was for.
- 12-13.1 [L3014]: text from us "should always *do something*". 12-16.1 [L368]: agents "hype one another up excessively".

### Part 29 · Dec 17 to Dec 23, 2026 · how to write a folder's name; steps of Y; the outlines missed

**A, the picture**
- **12-18.1 [L1132], from the map the owner built at work and showed to colleagues, a finished recipe for outlines:** the floor rectangles "demarcate logical groups, and they tend to **keep their textual labels rendered at all times (though they try to stay just on the periphery of their grouping rectangle so that the inside of that rectangle can be used for holding systems)**, and subgroups -- floor rectangles in floor rectangles -- tend to draw their labels when the camera is a bit farther away". And the rectangles are "**first-class citizens** with panel text and hyperlinks, and cause all of their contained systems to be pinned" when pressed. Straight rectangles, name on the edge, name always there for the outermost, the rectangle itself something to press. "one common set of rules for everything rather than extra rules for pinned items". The proof was other people: "They don't even ask about it."
- 12-18.1 [L1303]: could 'Flow' grow out of 'Structure' "as a result of pinning interactions built up one at a time"? One picture, not two forms. Folder outlines are what both forms have in common.
- 12-19.1 [L1068]: "This feels like nightmare fuel!"
- 12-22.1 [L1000], the Y rule in full: "a grid-like system which allocates vertical space for nodes using **integer multiples of some quantized unit, and the node is centered within the y space allocated to it**". [L1062]: "some simple fractional 'harmonic' of it" for the pins, so the eye can "predict the periodicity and visual 'music'". Read with Dec 24: the X rule is the same sentence with x for y, and only 1 or 2 multiples.
- 12-22.1 [L1257]: roads: "less real estate usage but substantially more cognitive load overall". Room is worth spending when it saves the eye.
- 12-23.1 [L13]: "Quantization does not mean the complete loss of all granularity." Do not overdo it.
- 12-23.1 [L269]: "Back when all we showed was the public symbols on a file, it was much more simple". [L388]: "YES! This is soooooo much better"; "maaaaybe qualms with some of the freedoms taken with horizontal space allocation"; "Noticeable to me, however, is the absence of the hard-fought-for 'membranes' ('membrane map unification') which demarcate common directory boundaries."

**B, the path**
- 12-22.1 [L1040]: the eye carried along one line, easily stopped. 12-18.1 [L1132], 12-22.1 [L1100]: going from outside in, and from ball to card, without a jump. 12-23.1 [L388]: the small text lower left with the way back. 12-22.1 [L132]: opening a name down to its last parts.

**C, us**
- 12-22.1 [L395]: before stopping, has a stop here been expected, and what precedent was looked for? [L317]: "the path forward is obvious, and you simply take it."
- 12-19.1 [L12]: four options "major regressions". 12-22.1 [L13]: "things began to fall off the rails ... Because the user was looking less". Pictures early, one question at a time.

### Pictures from November and December, and what today's page does

- `2026/12/2026-12-17/Research/visual-trajectory/2d-trajectory.jpg`: nine stages from September 28 to December 16. Faint outlines show in most of them from October 5 on (December 6 shows closed folders only), and card widths within a column stay close.
- `2026/12/2026-12-18/Screenshots/ba-07-2d-estate-dark.png`: `PaymentService.cs` held, four days before the cut. Three straight outlines (`Contracts`; `PaymentService` with `PaymentService/Data` inside), name upper left, last part bright. Seven cards about 162 wide and two about 180: near even. One look says what belongs where. **This is the state to compare with.**
- `2026/12/2026-12-22/Screenshots/big-folder-one-pin-before.png` and `three-busy-pins-before.png`: the same outlines on a crowded folder, the morning of the cut. Five deep, stepped edges, an outline with no name, a large empty corner, names hung outside on tabs. So the old drawing had real faults; they came from depth and from hugging, not from having outlines. Bring back the thing, not the code.
- `2026-09-28-0226-3.png` opened again (Membrane Map): held files are the **same** width as the rest. Folders are rows, steps are columns. The upper outline has an empty place under `assetPaths.test.ts` as large as two cards, and the owner still held this picture up as the standard.
- Today (`thing-renderer.ts`, line 288): each card is measured at `width: max-content`, up to 900, a folder up to 1440. Nothing evens them out. On the owner's screen of December 23 the path beside the title sets the width of `graph.ts` and `held-parity.test.ts`; the longest file name sets that of `layout-lab` and `e2e`.
- Three commits of December 23 (`f9b7619eb`, `bf2fe9048`, `fd0d85c86`) mend what goes wrong when a held card grows sideways. With one width it does not.
- `thing-renderer.ts`, lines 186 and 655: a held file's lines to itself are not drawn; pointing at a name only lights the other name. The older renderer still knows how, but no longer draws what is held. Read in the code, not seen on screen.

**Measured** on the scan of this repository (1,996 code and test files, 8,740 public names; set in Liberation Sans, which has Arial's widths; the owner's page uses Segoe UI, so read these as near, not exact). Units of the map; one line of names is 24 high.

| Card width | File names whole | Public names whole | beside two badges |
| --- | --- | --- | --- |
| 192 (8 lines) | 83% | 73% | 50% |
| 240 (10 lines) | 97% | 86% | 76% |
| **288 (12 lines)** | **100%** (rounded) | **93%** | **88%** |
| 360 (15 lines) | 100% | 98% | 96% |

File name: middle 116, 19 in 20 under 205. Whole folder path: middle 254, 19 in 20 under 367. Last part of the path: middle 43. At 288, 610 names are cut; cut at the end 221 of them read the same as another name on that card, cut in the middle 99.

**Heights for the December 23 scene**, by arithmetic from the owner's screenshot (scale 0.85, room about 730 px), not drawn: today 862 units (fits at 0.85); outlines round direct folders, a folder drawn twice where needed, 928 (0.79); the same with the folder where two meet, 1,058 (0.69); no folder ever twice, 1,225 (0.60), with the folder where two meet 1,295 (0.56). Below 0.7 the page counts names as too small to read.

---

## What I would do next, and why

**First, one piece of work: the folder's name leaves the card and becomes its outline.** The owner's two remarks, missing outlines (December 23) and uneven widths (December 24), largely meet in one line of grey text. Each card is as wide as its words, and the folder path beside the title is usually its longest: 254 units in the middle case, against 116 for a file name. Written once, on the outline, the path stops pushing cards apart and gives each outline its name. No text is added.

**Cards**
- **One width for all:** held, neighbour, and folder shown as a list. The Membrane Map did this, held files too. Measure it in lines of names (24 units): card 12, room between columns 6. All pins then line up.
- Width never changes, whatever is held, written or zoomed. More names make a card longer: "Something with more symbols should be longer!!" (11-05.1 [L572]). Holding a card no longer makes it grow sideways, which took three repairs on December 23.
- **A second width, exactly double,** only for a long list somebody asked to see whole.
- A name that does not fit is cut with "…", never wrapped or shrunk, and shown whole when pointed at: "we should be willing to cut off symbol name text" (11-05.1 [L664]). At this width 93% of our public names fit. Cut the middle, not the end: half as many then look alike.

**Outlines**
- "best when the membranes are the directories" (12-14.1 [L326]). Real folders only.
- A thin straight rectangle, across as many columns as it needs. Its name stands once, upper left, always visible; pressing the name opens or closes the folder.
- Cards keep their columns. Each outline takes half a line from the gap.
- Draw one round each folder that has a card here, and one where two of those folders meet. Nothing further up: on the morning of December 22 they went five deep, with stepped edges. Bring back the outlines, not that code.
- A folder too full for cards keeps the same outline and width, with its files as lines.
- Two folders stack, one line apart, and never overlap. If a straight outline would close round another folder's card, draw that folder twice, once in each column, and light both together. The owner foresaw "the occasional necessity to draw a doppleganger" (03-26.1 [L2366]).

**What I am unsure of.** Never drawing a folder twice is the Membrane Map's way, and truer. On the December 23 scene I reckon it needs a height of 1,295, too small to read in that window. Mine needs 1,058, at the very edge of readable; today's is 862. So draw `types.ts` held three ways: even cards only; my outlines; no folder twice. Then ask one question: which of the last two?

**Then, in this order**
1. The small text at the lower left that leads back to the last thing touched (12-23.1 [L388]). It is proven at the owner's work.
2. The folder grid and the path picture on the same card and outline; then the older renderer goes.
3. From 3D to 2D: the cloud round the files "*must* become the membrane(s) surrounding the 2D local map cards" (12-13.1 [L1559]). It has nothing to become until outlines are back.
4. One path across systems, sent as one link that plays for a colleague.

Joining lines into thick ones waits until the owner asks again.

**`direction.md`**
- Its five rules are all about pressing and opening. None says how a still picture should read. Add a sixth: what belongs together stands together and lines up.
- Item 1 still plans to ask what the owner has now answered. It should quote December 10: "What we now enjoy as the 2D local map **is** the Membrane Map realized" (12-10.1 [L971]).
- "One measure" sits in item 3, under thick lines the owner did not prefer. It belongs to the card, both ways.
- Item 5 leaves out the outlines, which carry that turn.
- Another loss we did not name: a held file's lines to itself are no longer drawn. The owner said "I *do* want" people to see a file wrapped up in itself (12-13.1 [L1559]). I read this in the code, not on screen.
