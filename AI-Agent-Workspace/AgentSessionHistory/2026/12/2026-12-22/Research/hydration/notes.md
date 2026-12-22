# Working notes while getting my bearings (Opus 5.6, one agent; one helper from 02:59 UTC)

Working notes for my own use across compactions. Not a summary of the project. Delete or fold into the day's record once the questions have been put to the owner.

## Standing instructions for today (owner, 2026-12-22)

- No subagents unless I make the case and the owner agrees. Internalise the roles, Historian and Visual Historian first. Use judgment about which role work is worth doing.
- See the past first, work up to the present. Then bring back questions on many things.
- What happened the last times the frontier moved? What assumptions and work patterns changed?
- What does the owner need, what are the raw ingredients, how have we shown things, how do we, how could we?
- 3D stays electron-density-centric: a trained eye should tell many inbound dependencies (dense) from sheer size (a big binary used by 1-2 files).
- 2D: expanding symbols all the way down (compact JSON, a payment model whose symbols are other models) to the last hard type. Depth behind a card as "array of". A colleague who runs a few saved SQL queries should get it.
- Take the by-hand transcript upkeep off root: small harness-specific programs that show what the user saw.
- Opus 5.6 expected to see more like a person than Astra 6.3 or Gemini 4 Neon. Test that, don't assume it.

## Housekeeping facts

- Last session was 2026-12-19 (Codex, GPT-6.3 Astra), ended 17:51 UTC. No 12/20 session exists; the owner confirmed they had lost count.
- Its closing reply (17:51:26Z, 10,290 chars) is not in the record. `historian-tools.mts sync <log> <record> --codex-root 01a28bd7-d2b2-7f40-878b-1447f4deee36` adds it. No Dec 19 daily summary exists.
- Branch `day/2026-12-22` made from `day/2026-12-19` (`6a9c21103`), which is 2 commits ahead of `main` (`416fc7da2`).
- Owner's own words, every month, extracted to the scratchpad `own/*.md`: 2.8 MB whole, about 1.0 MB since the September return.

## Read so far

vision, philosophy, all role files, owner, direction, narrative, ideas, archive README, Dec 19 record (first 400 lines and from 950), Dec 19 perception study, monthly summaries Oct 2025 to Sept 2026.

## Frontier moves, as I find them

| When | What moved | What the owner changed |
| --- | --- | --- |
| Nov 19 2025 | Gemini 3 (Antigravity) beside Copilot | Let it choose a project; it made the first 3D graph, the seed of the Explorer |
| Dec 4 2025 | Opus 4.5 | Long refactors across compactions; "mutual respect" replaces deference |
| Feb 15 2026 | GPT 5.3-Codex to Opus 4.6 | Codex hid a warning, owner switched, "Can I justify this code?" removed 4 subsystems |
| Apr 1 2026 | (did not move) | Stopped 177 days: agents could not see the UI. "That was the wall for sure" |
| Sep 26 2026 | Opus 5.5 / Fable 5.1 | "what's the baby and what's the bathwater?" 92,398 lines cut, instructions rewritten, micro-coaching dropped |

Each move so far was followed by subtraction: of code, of instructions, or of ceremony.

## Dec 19, where it stands

- Owner on the two-pin Structure view of `client/`: "This feels like nightmare fuel!" Astra withdrew its visual release judgment.
- Measured: 27 names readable, one pin 22, two pins 4, Flow 2. The clicked card holds still while 8 of 9 landmarks leave the screen.
- Loved: Dec 15 five-file Flow handout ("ABSOLUTELY PHENOMENAL").
- Owner: "I'm nervous that we're starting to go off the rails a bit relative to the earnest user vision". "it's all just text!" ... "and that the text *DOES THINGS*!"
- Offline reader study made (`dist/VisualUnification/Follow-a-file-study.html`), no human has taken it.

## Things to raise with the owner

- See the questions in the Turn 1 reply, in the transcript beside the day's record.

## The owner's December words, read start to finish (added after the first compaction)

Read: every December turn, 1 through 19. Turn numbers are in the day's record.

**How the world map at work behaves (Dec 7 T7, Dec 11 T3, Dec 16 T18-20, Dec 18 T9-T10). The strongest human evidence in the archive: colleagues, a boss and a CTO read it at once.**
- No connector lines at all by default. Hover previews one system's lines. A click pins, opens a panel and frames every one-hop neighbour, so the last thing you touched is always still in frame. A second click on it unpins.
- With a panel open, everything unrelated to it dims. With no panel open, everything pinned is undimmed. "Just pops right out of the rules on its own."
- "Making this exploratory/discovery-based by default has had the absolute biggest impact on the time it takes a colleague to understand and the probability that a colleague will bounce off the map."
- One line between two systems unless a different caller goes to a meaningfully different place.
- Labels: large areas always, sub-areas nearer, single systems only close up or when hovered or one hop from hover. One common rule, none special to pins.
- Many maps in one file, each a subset of the whole. Replicated systems drawn as "duplicates of the 3D shape partially intersecting tastefully as a stack" (the ancestor of today's "array of" stacks).
- Hand-authored; "~19-23 steps, pedagogically ordered, perfected for understanding for well-deserved rejection, and perfected once again for acceptance."
- Dec 18 T10 asked whether the same rules could dissolve Structure/Flow: start from Structure and let Flow "emerge automatically as a result of pinning interactions built up one at a time."

**Liked (visual)**: Cells "a BLAST", Linked and Loose (12 T41); 3D group skins (12 T44); rotating cards 2D/3D "WHAT A JOY" (12 T49); Frost (13 T3); electron membranes "SO FREAKING COOL" (14 T2); C default with connections on interaction (14 T19); five-file Flow PDF "ABSOLUTELY PHENOMENAL" (15 T32); Fluorescent + Reach + POST line (15 T37); "Separate branch" (15 T42); Clear Glass + Bounce (16 T23); Dec 11 Flow after the layout change (11 T13).

**Disliked (visual)**: standalone comparison "Quite lame", Grid "ruthlessly disorienting", no persistence of the last elements (12 T14); tilted cards v2 (13 T14); opacity slider on cards "Mostly a bust" (13 T34); Paper scheme "eye exhaustion" (15 T25); Linen looks like a failed backlight (15 T27); offers/uses shape trial "underwhelmed" (15 T34); painted-on god-ray colour "phony" (15 T35); matrix views "really really un-fun", "probably extremely pleasant to the LLMs!" (15 T49); expanding internals as drawn (15 T49); Diorama/Continuous/Membrane lens none better (17 T4); closed-folder A to D "major regressions" (19 T1); two-pin Structure "nightmare fuel" (19 T3).

**Standing judgments that bear on today's ideas**
- 3D local map is "a blast" and "by far the hardest to navigate in or know what you're looking at" (16 T21); "remains unsolved in terms of generally laying out nodes" (17 T4). Also "by far the most unique offering" (18 T14).
- Density: is it inbound count, or strength of the connection between two nodes? "I want to see how much electron density could ultimately replace wires." Not settled (14 T14). "I couldn't see much difference in the different permutations" (14 T19).
- Being versus calling: connection-type badges have a history and are "not leveraged to its fullest" (15 T42).
- What lies past the public surface is where an IDE takes over; "what isn't our app?" (15 T47-48).
- Text of ours on screen must do something (13 T25). Backwards compatibility is "-50% our concern" (15 T50).
- Why does each view exist? "What pedagogical holes remain?" (18 T15). Unanswered to the owner's satisfaction.
- Agents asked "which do you like better?" prefer the simple page (12 T15). Asking a model to simulate a first impression adds bias (12 T6).

**On how to work**: overspecifying shrinks the other mind (10 T10-11); reject Option A/B about as often as the owner does (10 T19); collapse Historian into Root proposed by the owner on 17 T16; run a tool for the record instead of doing it by hand (17 T18-19); LLM hype is not the owner's standard (16 T6); Socratic questions work both ways (17 T11).

## The owner's September words (all read)

- Sep 28 02:26: a tool that draws what the old Local Map already drew means the agent never looked. The old Local Map: selected card centre, dependencies left column, dependents right column, every public symbol a row with two pins, hover a row and its wires light while the rest fades. "far and away the most polished visualization"; Membrane Map "most versatile"; Force Graph "most useful by far".
- Sep 29: "pixel-for-pixel, I know more from a single image of the preexisting Local Map versus the preexisting Membrane Map. Simultaneously ... I can learn more from the continuous interaction with the Membrane Map." **How do we measure that discontinuity?** Still open; it is the Dec 19 failure in one sentence.
- Sep 28 01:02 and Sep 30 T43: the Membrane Map "gets poppin' when you start doing many many hops of symbol pinning", and "once you pin enough symbols, you'll soon see the point at which 2 dimensions with explicit meaning in each direction eventually fails us."
- Sep 28 13:58: do not see inside the boxes until zoomed in. 3D exists because there is too little ordinal space in 2D; left-to-right has no meaning in 3D. "3D seems good when your universe is big and your nodes and connections are many. 2D seems good when you're trying to work with UI elements."
- Sep 28 15:01: World Map first build "HOLY SHIT THIS IS SO GOOD". Sep 29 01:02: every claim on screen: "why is that not a hyperlink?" At least two ways to do everything.
- Sep 28 20:56: "make the case to me that it should be any more complex than 'Thing' and 'Connection'."
- Sep 30 T16: "a foundational need for preserving orientation."
- Sep 30 T18: Claude's own cards prototype: "I get the same info that I would have gotten from the 3D force-directed graph". The wires across cards were no better than the graph.
- Sep 30 T19: "What is the difference between an exposed symbol on a file and an exposed API endpoint on a system? Nothing." The World Map fails to show its symbols neatly; the Local Map fails to arrange its nodes neatly.
- Sep 30 T25: "Keeping the legibility of the Local Map cards with the navigability of the World Map. Could this be a Force-Directed Graph whose nodes are legible cards? I don't know."
- Sep 30 T34-35: tests as board-game rules, quantized, falsifiable by thought before code: clicks from x to y, smallest target, crossings.
- Sep 30 T36: hubs are "the passive temperature of the atmosphere". A literal space must make the universal core look small from somewhere, even though it is everywhere. "In what way could a visualization help us distinguish between the two immediately at a glance?" (T37)
- Sep 30 T38-39: "no one perfect sauce", only a small set of views that each do a different job.
- Sep 30 T44: outside literal space, inside more abstract? Or one representation for any depth?
- Sep 30 T6, T40: record the user prompt and the preceding reply; Sep 29 and Sep 30: never extract reasoning. Codex had no export; Claude Code did.

## The owner's October words (all read)

- **Metrics went wrong once already.** Oct 1 T7: rings/columns scored well, yet "the existing Local Map is far more informative". Oct 1 T11: "waaaaaay harder to read to the human eye". Oct 2 T2: "I think I might regret having built those metrics at all ... a microcosm exercise in misalignment: chasing a concretized goal that is ... not quite the same as the abstract goal in the humans' minds." Oct 22 T2 repeats it. The Dec 19 T4 request for perception metrics is the same quest; only human answers can calibrate it.
- Oct 1 T7: 82 wires: "Is that the shape of the software?" Subset by pinning, never by hiding the truth.
- Oct 1 T8: inside is measured and exploratory, outside is authored and creative.
- Oct 2 T7: "if the user's eye is looking at a thing, that thing should stay relatively situated in place while the world moves around it."
- Oct 2 T12: what if wires flying backwards IS the trigger to become 3D? 3D reduces to "is there any connection between these two nodes?". Nobody has found a trigger they liked: Oct 8 T11, Oct 12 T3 automatic zoom switch "very very awful".
- Oct 2 T14: the 2D/3D card-to-sphere transition film: "ASTOUNDING". Imagined next: one straight wire splitting into many bezier wires.
- Oct 3 T1: click adds, X removes; nothing you were looking at disappears. Oct 8 T3: "improve the number of times that a second click performs the semantic reverse of the first click."
- Oct 3 T2: keep a card on screen but hide every symbol not relevant to the pin; it shrinks drastically.
- Oct 5 T10-14: total wire length on screen, "the true reward function of the Local Map". Oct 5 T14: "guitar strings". Oct 6 T21: "Every level, the default" was the human winner of the sweep; "we've found the wall with this set of rules".
- Oct 7 T7: first directory expansion "phenomenal", already "losing my bearings".
- Oct 8 T7: the strength is to "prevent your understanding of complex systems run away on you"; "understanding is the real bottleneck."
- Oct 9 T8: cross-system wires belong in one 2D view with two root membranes. Oct 9 T9: ghosts for what is named and not found.
- Oct 9 T14: too dense a world map means "we have likely mapped too far".
- Oct 13 T5: **3D: distance = coupling, size = exposed symbols (log/sqrt), one line per pair.** Oct 14 T4: "Size as exposed surface is a really fantastic invariant ... Pedagogical." (Later Dec 6-7 the owner asked for bytes instead, for the big WASM modules. Today's ask resolves the pair: density = inbound, size = bytes.)
- Oct 14 T3: a directory tree is a different fact from a dependency network and wants its own layout.
- Oct 19 T14, Oct 13 T11: the 1000-line rule damaged the code.
- Oct 20 T3: small pins and "..." card actions: "WOW! I am REALLY enjoying this interaction mode." "swing along the monkey bars" (Oct 19 T24).
- Oct 29: t3code shows "vast organic web ... It looks like a true computed structure. Now, can I understand any piece of it? No."
- Oct 31 T3-7: 3D is not "earning its keep"; show nothing but the pin, its neighbours and one dimmed hop: "In the 3D Local Map, the whole universe is shown -- always. What if that's the mistake?" Same discovery rule as the work world map, seven weeks earlier.
- Oct 30 T3: "a tutorial is a big big copout"; Teams as the bar; no text authored by us.
- Agent working: Oct 8 T5 writing a description of code finds the code you cannot defend; Oct 12 teaching the owner about the app through its own views found more than reviewing did; Oct 23 T1 "judge it before knowing the code".

## The owner's November words (all read). With this, every owner turn from Sep 26 to Dec 19 has been read whole.

- **The record.** Nov 18 T5: the owner proposed a scribe with hooks that "simply tries to create an efficient markdown record which better-and-better approximates *what the user actually saw*". Root talked them out of it. Nov 18 T7: what the agent says, what the UI shows and what the export holds "diverge hilariously". Nov 19 T22 mourns it: "we waste a lot of time and effort doing XYZ over and over". Dec 17 T18 again. Today is the fourth ask. Build it.
- **2D teaches by zooming out, 3D teaches by zooming in, a shared link may cross both** (Nov 3 T15). The single centred card, everything about one class, is the unit: "I cannot stress enough how 'Card' really does carry the semantics of trading/playing cards."
- Nov 3 T3-8, Nov 5: text in cards was tried on hover, on attention, on pin. Settled: click, not hover; card must not change size on zoom ("something with more symbols should be longer!!"); few, quantized zoom looks. Nov 8 T2: "clunky ... uglier than it was, say, a month ago" from too much change on zoom.
- Nov 5 T9: a priority order for what may disappear as space shrinks.
- 3D skins: idea Nov 3 T16; Nov 6 T8 "The archipelago with skins is F*CKING PHENOMENAL"; "cells in an embryo". No bubble with one cell (Nov 7 T2). Nov 15: Cells inside closed 2D folders, "tells me by far the most about what is interesting about each directory".
- **3D default: Nov 27 T5 "0 hops is SO MUCH BETTER!" "a quantum leap in legibility".** Nov 25 T5: taper made it worse; "occlusion and fading and dimming are the tools of the day over in 3D."
- Marbles/textures tried and dropped (Nov 18 T24-29): "if we do this, we have to do this all the way"; flat colour won.
- Nov 18 T10: rather than wrap what is far, hide it, and "scrub through" the topology.
- Nov 18 T23: "Despite the 3D indicator being orange, I cannot intuitively tell where the wires are which are causing an issue."
- Nov 22 T12: "I can dig into several directories without connectors appearing, but suddenly once I reach a directory where any file talks to another, the whole layout goes wild and things massively reshuffle ... too much surprise". The Dec 19 nightmare, four weeks early.
- Nov 22 T6-8: the mirror button, "AWESOME", flip through the third dimension.
- Nov 22 T16: change as a shareable thing for a colleague of any skill level. Gold for change.
- Nov 22 T20: README: "like Steam storefront pages. Not a lotta text, but lotsa movin' pictures."
- Nov 23 T5: a PowerShell module with too many symbols: hide or dim what connects to nothing.
- Nov 21 T1: the machine it must run on: 8 GB RAM, a few GB of disk, no known graphics card. Nov 21 T2: do not let my use case narrow it.
- Nov 21 T5: one image inspected thoroughly teaches only what one image can. People inspect with "almost no thoroughness at all, but they will navigate and move".
- Nov 21 T7: page for people, command line for agents; "Both need everything we give."
- Nov 29 T9: contradictions are "fault lines", where the remaining interesting design lives.
- Docs: Nov 18 T11-16: why does this file exist, who is it for, what goes in it; strip "Confirmed xx/xx" one-liners; for each standard, why.
- Agents: Nov 5 T20-26: root/builder existed to keep the root's window clean of tool noise at a lower price, not because one mind could not do it. Nov 12 T2: "You have a full million ... taking a bath in project context and *then* compacting produces a new context window that is *massively* empowered."

## Pictures, seen with my own eye (oldest first)

- **Sept 28 Local Map** (`2026-09-28-0226-1.png`): one card in the middle, what it uses on the left, what uses it on the right, column headings saying so. On hover, one path glows and everything else goes dark. About 6 cards, all at reading size; the rest run off screen and that costs nothing. Reads at once.
- **Sept 28 Membrane Map** (`-3.png`): pinned files left, dependents right, two folders as rows. Every pinned symbol is outlined in blue, so the outline stops meaning anything. Wires cross in a fan.
- **Oct 5 bundled wires** (`estate-chain-local-map-bundled.png`): 5 cards, folders as faint frames, wires leave together and part late. Lots of empty space. The names are the largest thing in the picture.
- **Dec 15 handout** (`gateway-dec15.png`): 5 cards again, black on white, focus card in a heavy frame. Same subject and arrangement as Oct 5. The most readable picture in the archive so far.
- **Dec 19 `client/` before pins** (`folder-fit.png`): 27 names, all readable, in alphabetical order. But every card is an empty box: names only, nothing about what each file does or how much it matters. Tidy and nearly uninformative.
- **Dec 19 `client/` after two pins** (`pins-fit.png`): every card moved and shrank, names cut to about four letters, pinned cards are tall strips of unreadable bars, labels float loose from their cards, wires share a few lanes and cannot be followed. Asking a question made the picture worse at answering it.
- **3D plate**: panel 5 (Nov 27, 0 hops: one folder in the middle, few neighbours, few thick links) is the clearest. Panels 7 and 8 (all wires, everything shown) are a pile of blue balls. Sphere colour is spent on file kind, so nearly everything is blue.
- **World Map plate**: barely changed shape from Sept 28 to Dec 16. It holds 7 to 15 things, and places never move. This is the view that works on colleagues.
- **Pattern**: every picture that was loved holds about 5 to 15 things at reading size and leaves the rest out or dark. Every picture that was disliked tries to fit everything on screen by shrinking it.

## Using the Explorer by mouse, December 19 build

- **Payments World Map**: seven named things in fixed places, no wires until asked. Clicking `gateway` shows who calls it, through which endpoint, and what it calls. Best screen in the product.
- **Opening `gateway` in 2D loses that answer.** The screen goes from white to near-black. The endpoints, the portal and the hub are gone. What shows is `Gateway.csproj`, `Web.config` and `GatewaySettings.cs`; `PaymentsController.cs`, which owns the endpoints, is inside a closed folder marked by one blue dot.
- **Closed cards spend their space on counts** ("Connected +1, All +5, +12 connections") and not on what the file is for. `PaymentRequest` has a one-line description in its source that the closed card does not use.
- **3D of the same folder** (Structure): names are shown after Fit. A frame taken three seconds after pressing 3D had none, on a slow software renderer with other pages running, so it may only have been arriving. The skins and orange lines follow folders. Nothing in the picture says which file is used most.
- Zooming with the pointer away from the board left an empty grey screen until Fit. Seen once, not studied.

## What the scan does not hold (checked in code and output)

- **Field types.** `coreTypes.ts` says simple types such as string and number are left out. `compose.ts` writes returns, parameters, extends, implements and constraints, but never the property types several language readers collect. In the payments scan every field is only "property".
- **Which class a field belongs to**, except where two names in one file collide.
- **What lies inside a JSON list, and the kind of any value.** Every key path outside a list is a row (`Billing:Currency`). An earlier version of this line said ordinary JSON keys were not read at all. That was wrong, and the owner was told it in the Turn 1 reply.
- **"List of"** is held for parameters and returns, from TypeScript `X[]` only: 244 in this repository. C# lists and tasks look the same as one of the thing. TypeScript promises lose their type altogether.
- **Which C# method is called.** 90% of connections between C# files in six codebases end at the class.
- Tested by prediction, with counts: [the public surface](../public-surface/README.md).
- No earlier decision on any of these was found in Memory.

## Size and use in 3D

- Sphere size blends bytes with public symbols (`forceGraphNodeScale.ts`). Nothing on a sphere shows how many files depend on it.
- In this repository, 7 of the 50 most-used files are also among the 50 largest. The two facts are nearly separate, so they deserve separate marks.
- The C# grammar (7 MB) counts as used by 0, because the code that loads it builds the path while running.

## The public surface, in the owner's words

- What it is: "every symbol which can be interacted with from outside that code file" ([November 8, 2025](../../../../../2025/11/2025-11-08/2025-11-08.md), line 327).
- How fine: "roughly the granularity of a C Header file" ([December 18, 2025](../../../../../2025/12/2025-12-18/2025-12-18.4.md), line 46). A C header states the types of its fields, so field types belong at this level. That last step is mine, not the owner's.
- What earns a line: "If a symbol does not cross file boundaries, we let it lie" ([January 28](../../../../01/2026-01-28/2026-01-28.1.md), line 2566).
- What is past it belongs to the IDE, and "Internals" absorbs what the scan cannot place (December 15 T46-49). Anything that proposes more detail must say what stays in the IDE and what travels with a shared scan.

## Settled by looking, so not to be asked again

- **Whose words on a field?** The code's own: "their own words, should do essentially all of the talking" ([November 15 T10](../../../../11/2026-11-15/2026-11-15.1.record.md), line 657; design rule 11.1).
- **May Memory be rewritten in plain words?** Yes: November 18 T11, December 6 T15.
- **May a pin rearrange cards?** Yes, to remove what does not take part: the owner asked for this on December 17, 2025, and March 23 and 27. What hurt was cards appearing and everything shrinking (November 22 T12, December 19). The owner said again on December 22 that they are open to it.
- **Colleague time and reading exercises.** Not available, and unwelcome. The owner looks at work themself, sooner and more often.

## The owner's first seven months (October 2025 to April 2026)

Read as a selection: 502 messages picked by words about needs, pictures and latitude, long ones shortened. December 2025 was cut again to 110 of its 204. Not read whole. Line numbers are in the day's file.

**The need, unchanged since the third day**
- October 19, 2025, line 2140: "What files will be impacted by this change?" The same day the owner fixed the artifact: "determine how each file talks to each other file".
- December 5, 2025, line 1808 on: "how do I, the user, know that I am looking at a public symbol which is an *alchemy* of other public symbols".
- December 16, 2025, line 1195: from the payment page's script to the connection string in `Web.config`. Turn software that is "bad-because-it's-too-complex" into "something _genuinely understandable_".
- November 24, 2025, line 490: the page "should know as much as the Live Docs do. No more, and no less."

**Today's ideas, asked for before**

| Idea | Earlier asks |
| --- | --- |
| A pin removes what does not take part | Dec 17 2025 (line 613, "MAJOR GOAL 1"); Mar 23 2026 (line 1343); Mar 27 (line 1442, "monumentally space-saving"); Oct 3 T2; Oct 31 T3-7; Nov 27 T5; Dec 7 T6; Dec 11 T4 |
| A symbol opens into the types it is made of | Dec 4 2025 (line 43, "alchemy" pins); Dec 5 2025 (line 256); Dec 6 2025 (.2, line 3303, each class its own node, perhaps inside the file's); Mar 22 2026 (line 983, "recursive card rendering"); Dec 22 |
| Depth behind a card carries meaning | Nov 24 2025 (line 926, a file's test "rests _behind_" it); Dec 7 2025 (wires round the back, "French Corset"); Dec 16 T18 (replicated systems as a stack); Dec 22 |
| Keep landmarks, move the world round the reader | Mar 17 2026 (line 2419, "All prior landmarks disappear"); Mar 23 (line 4637, "the universe moving around the user"); Mar 26 (line 514, movement you can follow); Oct 2 T7; Sep 30 T16; Nov 22 T12; Dec 19 |

**What the owner lets an agent do, and where it stops**
- *Do.* "You are the lead developer" (Oct 25 2025, line 4230). Shoot for the moon, stop only for "a roadblock, design decision that you would need a PM for". "Prototype" and "minimal" "aren't quite the way we do things here. We reason it out, deeply and fully, conclude on a path with open eyes, and implement the real thing" (Dec 16 2025, line 1195). "doing it right, once ... follow that instinct" (Dec 9 2025, .1, line 391). "code removal is a joy" (Feb 16, line 282). Phase out whole views once a better one is stable (Mar 22, line 1062). Drop a layout method that does not serve (Mar 30, line 990). Later: retire a setting its better choice has beaten (Dec 7 T2), "Write the correct thing and remove the incorrect" (Dec 8 T9), a wrecking ball to tests that guard a dead design (Dec 10).
- *Stop.* Quietly building something other than what was agreed: "Assumption. This is a no-go. You should have paused right there and discussed" (Mar 23, .1, line 6930). Hiding an ugly truth in the code (Dec 6 2025, .1, line 1928). Weakening a check. Pushing. Colleagues' time. Cost or data leaving the machine.
- *The test for "obvious".* Asked for more than once, months apart, in different words; nothing later withdrew it; it serves the need above; it can be undone. Then build it whole and show it early.
- *Not obvious, so ask or show.* Anything where only the owner's eye can choose, or where two of their own requests pull apart.

Before September the words were read as this selection. From September 26 on they were read whole.
