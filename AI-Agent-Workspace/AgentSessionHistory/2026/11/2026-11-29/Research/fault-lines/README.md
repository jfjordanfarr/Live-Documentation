# The design's fault lines, mapped on 2026-11-29

_This is a record of 2026-11-29 (the owner's dev day; written in the small hours of November 30, UTC). It is historical, not a current document: it says what the record held that night and decides nothing. It is written for the owner, and "you" below is the owner._

_**The root's note, added when this was filed.** The day's root read this document whole and followed its citations to their sources with [a script of its own](check-quotations.mjs): of 268 citations that give a line, 244 have their quoted words within three lines of the line cited, 20 cite a paraphrase, and the remaining nine were checked by hand and found at their lines. The seventy-two stale statements were not checked by the root; each is checked when it is mended. Nothing below was changed by the root._

**Who asked for it.** You did, in [Turn 9 of the day's record][r1129]: "One thing I sincerely hope you find among the docs you're working in, cumulatively (as in cross-doc), is **contradictions**", with the hope to "bubble out what was just me being dumb versus what can be discovered as actual genuine fault lines in design", and to find "the high-dimensional outer surface of what our software is designed to do, how it's designed to do it, and how the user is to experience it."

**How it was made.** A second agent (Fable 5.2, not the day's root) was briefed by the root and sent twenty-five read-only readers (Opus 5.5, high effort). Sixteen read your own messages period by period, from October 2025 to tonight. One paired the wishes of [the earlier mining of your scenarios][mined]. Eight cross-read the current documents: the four Memory documents, the vision, the philosophy, the decisions log, the Explorer design, the design system, the architecture documents, the work items and the guide. Each reader's report lies beside this file as it was handed back (one quoted link in one report was put into a code span afterwards, at the root's word, so that the audit of links passes). All were given one set of rules: change nothing; quote character for character with the file and line; take only words that were shown in the conversation, never an agent's private reasoning or a tool's output; rest every candidate on your own words and say where a document presents an agent's ruling as yours; say what was read; resolve nothing. The readers found; the judging here is the second agent's.

**What was checked.** Every quotation of yours that a fault line below rests on was searched for, character for character, in the record or transcript it comes from: about 300 searches. All were found; three stood in the neighbouring record to the one first searched, and are cited where they stand. The line given after each date is the line of that file where the words stand. Quotations in the two lists near the end (slips; stale statements) that were not checked this way are marked "as the reader gives it". Section [What was read](#what-was-read-and-what-was-not) says plainly what this agent read whole, what in part, and what only a reader read.

**How to read a citation.** `(2026-11-27:514)` with the date as a link means line 514 of the record or transcript of that dev day. A dev day keeps the date you opened it, so some words were typed after midnight UTC. Today's record was still being written, so its line numbers are as they stood at about 04:00 UTC on November 30 and may move by a few lines; the quoted words find the place. In the running text, "line 6" or "fault line 6" means the sixth fault line of the map below, never a line of a file.

**Nothing here is resolved and no side is recommended.** Where two readings of one thing looked to this agent like one fault line seen from two places, that is said and labelled as a reading.

## Three kinds of contradiction

- **A slip, or a change of mind since settled.** You said one thing, then another, and a later word of yours closed it. These no longer bind anyone. They are [a list](#slips-and-changes-of-mind-since-settled), one line each: forty-one of them.
- **Staleness.** Two current documents disagree because one was not brought level with the other. These are for the root to mend. [A list](#stale-statements-in-the-current-documents): seventy-two entries, some holding several places.
- **A genuine fault line.** Two or more things you have asked for that cannot all be had in full. The design is found between them, and each choice on one costs the other something. There are nineteen below: sixteen in the product and three in how the work is done. Each is marked **live** (still moving), **leaning** (a direction is visible but not closed) or **settled at a known cost**.

You said how to hold these yourself, on 2026-11-20 ([2026-11-19][r1119]:1127): "Reality will likely push back against us and force us to be unable to maximize all of our values simultaneously".

## The map

| # | Fault line | One pull | The other pull | When it surfaced | State |
| --- | --- | --- | --- | --- | --- |
| 1 | [The whole truth, or a picture a person can take in](#1-the-whole-truth-or-a-picture-a-person-can-take-in) | Never let a person believe their software is tidier than it is | Do not show everything; show what was asked | Dec 2025; Feb, Mar 2026; then about a dozen times from October 1 to November 27 | Live; moving toward less on screen, said honestly |
| 2 | [Almost no words of ours, or a stranger who is told](#2-almost-no-words-of-ours-or-a-stranger-who-is-told) | Our software "shuts up"; the scan's own words do the talking | A person cannot find what nothing names | Every month since September 2026 | Leaning: words wait. Live at hover, touch and the guarantees |
| 3 | [What a press does, and how it is taken back](#3-what-a-press-does-and-how-it-is-taken-back) | Swing quickly from thing to thing | Read one thing without losing the picture; undo anything | Dec 2025; four answers in five days in March 2026; about twelve turns since October 3 | Live; the proposal of November 20 is unread |
| 4 | [What a link carries](#4-what-a-link-carries) | Two people see the same thing | Opening a link changes nothing of yours; the address stays readable | Dec 2025 to tonight, 28 dated items | Live; two tie-breaks given tonight |
| 5 | [Where the facts live](#5-where-the-facts-live-markdown-or-data-with-markdown-exported) | Markdown is the one source: simple, readable by anyone | Facts kept as data, Markdown exported: small, fast, traceless | Oct, Dec 2025; Feb, Sep, Oct 2026; four times since November 19 | Leaning to data; the guide and vision say Markdown |
| 6 | [Only what is certain, or the fullest truth](#6-only-what-is-certain-or-the-fullest-truth) | Nothing run, nothing guessed, no model | The most accurate picture, in any language | Oct 2025 to Feb 2026; Nov 2026 | Settled at a known cost; live at its edge |
| 7 | [Yours and local, or shared, hosted and live](#7-yours-and-local-or-shared-hosted-and-live) | Nothing leaves the machine; a copy you hold | A team's map, a colleague's reply, docs that stay live | Oct, Nov, Dec 2025; Feb, Sep, Oct, Nov 2026 | Leaning: one file that copies itself. Live for teams |
| 8 | [A map the code makes, or a board a person draws](#8-a-map-the-code-makes-or-a-board-a-person-draws) | A computed picture you can trust | A place to declare things "by fiat" | 2025 in other words; Sep, Oct, Nov 2026 | Live; "unresolved" by your own word |
| 9 | [Ask the person, or work it out for them](#9-ask-the-person-or-work-it-out-for-them) | Nothing done that was not asked | Require less of the person | Oct, Dec 2025; Jan, Oct, Nov 2026 | Live; no trade in the philosophy names it |
| 10 | [One way of each thing, or a second way kept](#10-one-way-of-each-thing-or-a-second-way-kept) | One implementation, good defaults, few knobs | Two routes to anything; let people configure; keep the alternative to compare | Nov 2025 to tonight | Live |
| 11 | [2D and 3D: one map twice, or two instruments](#11-2d-and-3d-one-map-twice-or-two-instruments) | Equivalent views it is useful to switch between | Different places that teach in different ways | Feb, Sep, Oct, Nov 2026 | Live |
| 12 | [A picture that stays put, or one that keeps getting better](#12-a-picture-that-stays-put-or-one-that-keeps-getting-better) | Keep a person's bearings; no surprise | Let the best layout emerge | Nov 2025; Mar 2026; then about twelve times since October 5 | Live |
| 13 | [Reading size, or the far view](#13-reading-size-or-the-far-view) | Text that does not shrink; cards that do not change | A large system on one screen | Mar, Oct, Nov 2026 | Leaning: three looks |
| 14 | [Fixed meanings of colour and side, or colour that teaches and a picture that turns](#14-fixed-meanings-of-colour-and-side-or-colour-that-teaches-and-a-picture-that-turns) | "stick to it" | Colour for kinds, palettes, a mirror | Dec 2025; Sep, Oct, Nov 2026 | Side: settled at a cost. Colour: leaning |
| 15 | [A weak machine, or everything asked of the picture](#15-a-weak-machine-or-everything-asked-of-the-picture) | "run on absolute garbage" | The whole history, motion, a search that never stops | Oct, Nov 2026 | Live, case by case |
| 16 | [Who it is for](#16-who-it-is-for) | A person who is not a software person; any codebase | You, this repository, an agent at the command line | Oct 2025 to tonight | Live |
| 17 | [The agent decides, or you keep your grasp](#17-the-agent-decides-or-you-keep-your-grasp) | A lead developer who needs no approval | Every fork yours; every picture seen by your eye | From the first week | Live |
| 18 | [Whole and right, or on main tonight](#18-whole-and-right-or-on-main-tonight) | No shortcut, no minimum version, no date | A goal for the day; a showing in December | From the first week | Live |
| 19 | [Everything already said, or what can be read and kept](#19-everything-already-said-or-what-can-be-read-and-kept) | The long read; the whole record | A context, a repository and a day that have limits | Sep 2026 to tonight | Settled tonight at a known cost |

**The four that look deepest to this agent,** because the most other lines hang from them: 1 (it is the philosophy's own first trade, and the product has moved past what that trade says); 5 (the guide's first sentence rests on it); 3 together with 4 (one hinge: the address is the page's whole state); and 8 (you have said in so many words that what the product is, is not resolved).

## The product, as these lines bound it

**What it is designed to do.** Take a folder of code nobody has annotated and draw what each file offers and what uses it, so that a person's understanding of their own software does not run away from them. That purpose has held since 2026-09-26 ([2026-09-26][t260926]:187, "I just want to be able to show non-software people what I do") and nothing found in this mining pulls against it.

**How.** By reading code as text, one measured reader for each language, and keeping only what it can be certain of (line 6). The facts are kept in one place, which today is a Markdown file for each source file and which you lean toward replacing with a compact store (line 5). A page and a command line show those same facts (line 16). Layouts are not drawn by rule but found, by weighing costs against each other (line 12).

**How a person is to experience it.** As a map they explore by pressing: start from one thing, see its neighbours, go further (lines 1 and 3). In two dimensions for reading and three for shape (line 11). With almost none of our words (line 2), fixed meanings for blue and green (line 14), and nothing that happens behind their back (line 9). They can send someone exactly what they see (line 4).

**What it has firmly chosen not to be.** These have each been tested by an opposite wish and held:

- Not a tool that calls a model, or the network, or builds or runs your code (line 6). Three separate retreats led here between October 2025 and February 2026, and nothing since has reopened them.
- Not an editor extension, a server, an installed app tied to a site, or an account (line 7).
- Not a tutorial: no explainer text, no help control (line 2).
- Not a guesser of links between systems (lines 6 and 8).
- Not a specification: it records interface and wiring, not behaviour (the vision's words).

**Where its edge is still unknown.** In rough order of how much rests on each:

- Whether it is a map of what is, or also a board of what a person says is so (line 8).
- What is on screen before a person asks for anything, and how what is left off is said (line 1).
- What one press means, and whether the address is the whole state (lines 3 and 4).
- Where facts and authored words live (line 5), and so what a scan leaves in someone's folder (line 7).
- How a team shares a map when nothing may leave a machine (line 7).
- Who the first user is who is not you (line 16).

## Where the six values are the pulls, and where they are not

[The philosophy][philosophy] already says its values "pull against each other" and lists six trades. Set beside this map:

| The philosophy's trade | Here | What this mining adds |
| --- | --- | --- |
| A person can see it, and the map does not lie: "The wires stay, and the person narrows the picture by pinning." | Line 1 | The product has since moved the other way in 3D (discovery, then one hop, then zero). The row describes October. |
| A person can see it, and almost no words of ours: "Words wait for a hover" | Line 2 | The design system says a touch screen has no hover and a tooltip may carry no fact found nowhere else. You moved reading from hover to tap on November 5. |
| It is yours, and it meets you where you are: the installed app refused | Line 7 | Holds. The live part is the team and the saved page. |
| It meets you where you are, and simple: one engine, two hosts | Lines 10 and 16 | Holds for the engine. It does not cover settings and trials. |
| The map does not lie, and it meets you where you are: more languages, each measured | Line 6 | Holds. |
| A person can see it, and a weak machine: the arrival's zoom-out "stays a trial" | Line 15 | It became the default on November 22, by your choice by eye. The row is stale. |

**Pairs of values that pull and have no row:**

- **The map does not lie, against It is yours.** "Nothing is drawn that the code does not make" and "Your word is the truth". Lines 8 (a board drawn by a person) and 6 (an author's word in a comment).
- **It is yours, against It meets you where you are, a second time.** "nothing is applied or overridden in silence" and "A useful map from a cold scan". Line 9. The philosophy quotes your two sentences of 2026-11-02 under two different values and does not set them against each other.
- **It is yours, against itself.** In a shared link there are two people, and "your word honoured" belongs to both. Line 4.
- **As simple as possible, against It meets you where you are, a second time.** "one way of doing each thing" beside your "at least two ways to do anything". Line 10.
- **Do it the right way, against time.** The philosophy says this value "had never been the one to pay in a trade". The record shows it paying three times in November. Line 18.

**What no value covers.** Line 12 has "A person can see it" on one side (keep a person's bearings). On the other side is something the philosophy files as "the method" and not as a value: that a layout is found, not drawn. In your words of 2026-11-15 ([2026-11-15][r1115]:360): "maximizing competing concerns to produce a good layout _emergently_. That is what I believe is genuinely unique and interesting about our layout strategy". And of 2026-10-31 ([2026-10-31][r1031]:133): "Such things should emerge on their own." When the method itself pulls against a value, it is acting as a value. It may be a seventh, or it may be that the first value has to say which wins when they meet. That is yours to say.

## Lines that look like one line seen from two places

_This section is this agent's reading, not a finding of the record._

- **3 and 4 are one hinge.** Both turn on one sentence: the address is the page's whole state. If it is, every press changes the link, Back is undo, and a bookmark returns you exactly; and a link must then carry everything or say what it leaves out. If it is not, undo and sharing each need their own thing. Your words tonight ([2026-11-29][r1129]:1018) put the hinge itself in play: "I could be convinced to make tradeoffs so that the URL does _not_ change at every user interaction".
- **5 and 7 are one move.** A page that scans a folder has nowhere to keep the facts but in itself, so the page you want and the store you lean to arrive together. [The board][w-board] says so in its own words: "that change by another door".
- **1, 9 and 17 are one question at three sizes: your hand, or the tool's judgment.** In the picture: do you narrow it by pinning, or does the program decide what is salient? At the scan: do you say what to leave out, or does it work that out? In the workspace: do you decide the fork, or does the root? Your answers lean the same way in all three (you decide), and all three bend the same way under the same weight (too much to decide).
- **12 and 13 are both about a card that changes under you,** once in place and once in size.
- **2 and 3 meet at hover.** Whether hover may carry meaning is one answer to both.
- **8 holds 16.** "Who is it for" cannot settle while "what is it" is open.

## The fault lines

### 1. The whole truth, or a picture a person can take in

**The pulls, in your words.**

- Show it as it is. "Take great care that your fix does not obscure an underlying ugly truth" ([2025-12-06][t251206a]:1928). "I'm open to ways to reduce that mess which don't lie to the user, but I'm not open to having the user open the shape of their software and believe it's all fine and dandy when it's not." ([2026-10-01][r1001]:412). "if a system is doing something ugly, it's not the responsibility of the Explorer to hide that ugliness." (same record:495).
- Show less. Of the Circuit Board: "It abstracts/hides insufficient amounts of complexity." ([2026-02-24][t260224]:2084). "In the 3D Local Map, the whole universe is shown -- always. What if _that's_ the mistake?" ([2026-10-31][r1031]:162). "I think a lot more of our work in making 3D readable has to do with hiding things that are no longer salient -- I think occlusion and fading and dimming are the tools of the day over in 3D." ([2026-11-25][r1125]:535).
- Both in one breath. "I love being able to see everything, but I also recognize that not being able to see everything is plausibly quite important" ([2026-11-18][r1118]:1876). Of a wrapper that could either hide or delight: "The two may not be able to coexist. I'm not yet certain." ([2026-11-03][r1103]:1153).

**Your own bridges.** The person narrows it, not the tool: "Pin a symbol and only see its interactors!" ([2026-10-01][r1001]:410). The rule is about scans, not drawings a person made: results "which derive from _scans_ (not user-authored designs out in the world map or whatnot), it should strive to be an accurate picture." (same record:495). And a pair of words: "Our software must do its damndest to make it so the user sees what is _true_ and what is _salient_ as best as is programmatically possible." ([2026-11-25][r1125]:535).

**Every time it surfaced.**

- 2025-12-06, the ugly truth. 2025-12-17, when a symbol is pinned the unrelated nodes "should disappear from view" ([2025-12-17][t251217a]:618).
- 2026-02-23, "no content of Live Documentation files which is truly "invisible" to the Explorer view" ([2026-02-23][t260223]:369); the next day, too little is hidden.
- 2026-03-27, cards collapsed by default, and a partial list of symbols refused because it gives a false impression (as [the reader of March](period-2026-03-04.md) gives it).
- 2026-10-01, the three sentences above, said of a probe that drew only the wires it kept.
- 2026-10-28, you agreed that a path keeps the whole graph as faint context; three days later, "I think discovery should be the default mode of interaction." ([2026-10-31][r1031]:203).
- 2026-11-02, a step back: "I just want to make sure that it is _possible_ and at least somewhat easy to view the whole crystalline structure of a repository." ([2026-11-02][r1102]:140).
- 2026-11-03 to 11-07, bubbles round groups, with your ask that none appears to hold fewer files than it does; one hop shown by default: "Yep. 1 turns out to be the better default in its current form." ([2026-11-07][r1107]:104).
- 2026-11-18, seeing everything and not seeing everything. 2026-11-22, this repository's main body opening as one veiled bubble: "Oh man I know that annoys the heck out of me." ([2026-11-22][r1122]:262).
- 2026-11-23 and 11-24, symbols with no connections folded by default, at your ask.
- 2026-11-25, hiding as the tool of the day. 2026-11-27, "**0 hops is SO MUCH BETTER!**" and "No matter what, this should be the new default." ([2026-11-27][r1127]:514, 520); and the same day, of rings on files whose tests are switched off, "Those should be visible." (same record:904).

**What has been decided, and what it cost.** The philosophy records one trade: the wires stay and the person narrows by pinning; seeing paid "a little". Since then every decision in 3D has gone the other way: discovery, then two hops, one, zero; a budget beyond which whole groups are veiled; unconnected symbols folded. Each cost the first pull something, and the guide's answer to that cost is one clause: "what was unread, left out or hidden is said". So the trade that is really being made now is not "hide or show" but "hide, and say so". Where it is hidden and not yet said, [direction.md][m-direction] notes it itself: "nothing says that a name found no room".

**Two things under it that are not yet named.** Who chooses what is salient: you pinning (October 1) or the program "programmatically" (November 25). And whether the map may say that some files matter more: tested and documented files are "somehow "truer" than others, insofar as there are many "things" which vouch for their existence" ([2026-11-27][r1127]:904), against your own caution the same day about a mark that "doesn't imbue so much of my own opinions into the visuals" (same record:315).

**Open on it today.** Retiring "Beyond the Hops: Everything"; how strongly neighbours show at zero hops; marks on cells inside a bubble; what a kind switch does to the 3D arrangement (also line 12); what "Whole" means in 2D; the 3D wires between unpinned neighbours hidden at rest, a root's choice [direction.md][m-direction] lists as "not yet seen by them".

**Touches.** 9 (who narrows). 2 (a sign of what is hidden is usually a count or a word). 15 (the budget exists because of the machine). 4 (a trimmed share is a hidden part).

**What would move it.** The record's own instrument from October 1: for one subject, a count of the references each default leaves undrawn (the agent counted 66 that day, as [the reader](period-2026-09-26-to-10-03.md) gives it), set beside the picture at Everything, Next step and zero hops, on this repository and on a large one.

**Values.** A person can see it, against The map does not lie. The philosophy's first trade, and behind the product.

### 2. Almost no words of ours, or a stranger who is told

**The pulls.**

- "I just want the system to be so visually obvious, its features so easily understood by eye, that words are hardly warranted at all." ([2026-09-26][t260926]:187). "people _just won't read text_ that you display" and "We should strive heavily to avoid _text authored by us onscreen_." ([2026-10-30][r1030]:117); "an explainer or a tutorial is a big big copout." (same record:119). "I still strongly strongly strongly continue to urge to minimize visibile words that come from _us_" ([2026-11-15][r1115]:657). "Every little bit of text we don't have to write is a big big big big win." ([2026-11-24][r1124]:1119).
- Against it, you as the stranger: "the UI is unfortunately not instructive enough to tell even the main developer of the software what it means" ([2026-09-29, in the session opened 09-27][t260927]:2357). "why not just have a color legend?" ([2026-10-24][r1024]:964). "Even I, interacting with the software, cannot figure that out." ([2026-11-18][r1118]:3440). "It would be a travesty for the entire reader experience to need to be a discoverable feature." (same record:3302).

**Every time it surfaced.** 09-26 (words hardly warranted). 09-28 (the probe's tutorial text "is unwelcome"; a question mark is fine). 10-12 (helper text: "A human eye can easily make that choice." [2026-10-12][r1012]:176). 10-24 (a legend asked for). 10-30 (the help control struck). 11-02 (names held "until _the very last second_", [2026-11-02][r1102]:236). 11-03 (descriptions wanted on hover) and 11-05 (on tap only). 11-15 (a legend row called "so cringe", [2026-11-15][r1115]:655; and "strongly strongly strongly"). 11-18 (words on a long hover; the travesty sentence; "Even I"). 11-21 (our guarantees as the one exception). 11-24 (every word not written is a win).

**What has been decided, and what it cost.** Words wait. The philosophy names the price: "We leave things unexplained on screen that a paragraph would explain." You granted one exception, the security guarantees shown during long work: "_rare_ **RAAAAARE** onscreen text that is coming from _us_" ([2026-11-21][r1121]:3621), and by [owner.md][m-owner] four more places for them the next day.

**Where the words wait is said three ways.** The vision: "behind a help control" (the control you struck on 10-30). The philosophy: "behind a hover". The guide: "optional help behind contextual disclosure". And hover itself is in doubt from both sides:

- You, for it: "words are only warranted on a modestly long hover or something of the like" ([2026-11-18][r1118]:3314).
- You, against it, after trying it: "text expansion does not occur on hover but instead on tap/click" ([2026-11-05][r1105]:14), two days after "I still want to be able to have symbol descriptions appear on hover" ([2026-11-03][r1103]:530).
- The design system: a touch screen has no hover, so a tooltip may only repeat a name.
- The open-close-pin proposal lists "no meaning that exists only on hover" among the things that are yours. It is the root's addition; your words of two days earlier say the opposite.

**A second judge is in this line.** The testers who ask for more words are models, and you have said what to do with that: "Models live on text. It's natural for them to wish for there to be more. This is a bias we must account for." ([2026-11-18][r1118]:3314). The work items' evidence that strangers were right when they read words is evidence from those testers.

**Open on it today.** The design system's fork on our words and their case; the route strip's wording; the footer counts' words; the two words that name the roles in the key; Tuning's reset as a wordless arrow; what a touch screen gets where a mouse gets a hover.

**Touches.** 3 (hover is a gesture as well as a place for words). 16 (the stranger). 17 (who judges).

**What would move it.** Your own proposal of 2026-11-17: small models driven only by screenshots, mouse and keys, watched for where they get stuck. Or a person who is not you.

**Values.** Inside A person can see it: the philosophy sets the value against a part of itself.

### 3. What a press does, and how it is taken back

**The pulls.** The [open-close-pin proposal][ocp] of November 20 lists seven things you have asked for and says "no design gives all of them in full". In your own words:

- Move fast: "I still want to be able to "swing along the monkey bars" of the connections, without losing my bearings too much" ([2026-10-19][r1019]:2324).
- Do not lose what you were looking at: "Because clicking a node in the Local Map suddenly makes the thing you were looking at disappear." ([2026-10-03][r1003a]:28).
- A second press undoes the first: each rule aimed to "improve the number of times that a second click performs the semantic reverse of the first click" ([2026-10-08][r1008]:147).
- Everything can be taken back: "we need to ensure that our interactions are reversible. If they are not, then we need to be rethinking a bit." ([2026-11-18][r1118]:5951).
- One meaning everywhere: "ensure reasonable click semantic equivalence throughout the app" ([2026-11-03][r1103]:697).
- In 3D, a press keeps: "a single click out in the 3D local map should be a "pin" interaction on the clicked node automatically" ([2026-11-01][r1101]:530).

**Every time it surfaced.** You forecast it: "I bet that UX discussion will waffle many times and reappear many more." ([2026-10-03, in the record opened 10-02][r1002]:921).

- December 2025: whether a click should zoom, focus the sidebar or recentre.
- 2026-03-23 to 03-28, four answers in five days: open the detail panel; "The first click on a leaf node should pin _all_ of its symbols" ([2026-03-27][t260327]:1349); only open the card; then a "pin all symbols" button "present on all nodes at all times, period." ([2026-03-28][t260328]:2286).
- 2026-10-03: a click keeps, an X closes. 10-07 and 10-08: the second click as the reverse. 10-15: an agent's "one grammar for every input", accepted whole. 10-19: a click reads, Pin is its own button. 10-31: in 3D a click grows the picture. 11-01: in 3D a click pins. 11-03: the same meaning everywhere, asked and never answered as a whole. 11-05: a tap on a name reads its description. 11-15: a click opens a directory.
- 2026-11-19 and 11-20: reversibility; then "Probably not. We probably need to go back to the UX drawing board and be holistic with respect to" open, close and pin ([2026-11-19][r1119]:1387). The proposal was written that night.
- 2026-11-27: the press on a pinned sphere mended ahead of the design. 2026-11-29: "Oh darnit I'm sorry yes I haven't seen that yet." ([2026-11-29][r1129]:701).

**What has been decided, and what it cost.** Today one press on a file means "read it" in 2D, "keep it" in 3D, and "keep it" on the World Map. [The design system][ds-interaction] says of this: "This is recorded, not settled by a reason this document can give". Each settlement gave something up: reading first cost the monkey bars one press; pinning on a press in 3D cost reading without keeping; the rule of November 27 means a press never lets go of the subject. [The reversibility survey][reversibility] counted 73 acts: "38 can be taken back exactly by some route today; 23 partly; 12 not at all."

**Whose decision.** The design system gives "a 3D click pins" as your decision of 2026-11-02. The proposal says you asked for less (that a later click could release a node) and "Making the click a real pin was the agent's choice".

**Open on it today.** The proposal's two questions (three states for every thing in both maps; which of three things Back does). The design system's forks on the card's body and on what a click means across the maps. What "open" means for a thing that is not pinned: your thought of 2026-11-19 about an editor's tabs that close by themselves, "I would let it haunt me for quite some time" ([2026-11-18][r1118]:4268).

**Touches.** 4 (see the hinge above). 1 (in discovery, looking changes the picture). 2 (hover). 11 (the two maps answer differently).

**What would move it.** Reading the proposal. After that the record's own test: strangers given a first-press task (five of six lost their 3D picture to one press, by [the large-map work item][w-large]), and the survey's table run again.

**Values.** A person can see it (bearings), against It is yours (taken back), with As simple as possible (one grammar) across both.

### 4. What a link carries

Mined tonight already: [Sharing in the record](../sharing-in-the-record.md), 28 dated items. Its poles, checked here too:

- "link sharing to see the same thing on two different screens" ([2026-11-12][r1112]:381), against "Opening a sent link shouldn't cause your local settings to change." ([2026-11-16][r1116]:281).
- State "comprehensive" down to the tuning panel ([2026-03-23][t260323]:1941), against "No obfuscation." ([2026-10-03][r1003b]:312).
- The address as "the basic shareable unit" ([2026-11-19][r1119]:1383), against an address that need not change at every press ([2026-11-29][r1129]:1018).

**Decided tonight, by you.** The sharer chooses: "Should be up to the person who shares the link as to whether they want to share the same Tuning settings." ([2026-11-29][r1129]:711). Between a readable link and complete state: "this one I tend to rule in favor of "total shareable state"" (same record:1014). And a question you put: "Can we respect the open/pin state of the link sharer?" (same record:861).

**What the readers add to that report.**

- **Defaults move, so an old link changes its meaning.** A link records only what differed from the defaults of its day. The links of November 27 showed other pictures on November 29 (the root's finding, in today's record).
- **The sender is often an agent, and agents move defaults.** That is why you asked for a reset: "so that the links you send me are perceived by both of us in the same way" ([2026-11-18][r1118]:3812).
- **Every trial kept as a setting widens the gap.** A choice saved in one browser is a difference between two screens (line 10).
- **Two first visits.** You hope most people arrive by a link, and also want "a brand new user to feel the excitement of exploration and discovery" (both at [2026-11-12][r1112]:381). The second went quiet after "World Map default is fine." ([2026-11-15][r1115]:255).
- **"Never" is stronger than what you said.** The design system and direction.md say a palette is "never" carried by a link. Your words were "So: by default, no." ([2026-11-16][r1116]:281), with a wish for links that do enforce their look.

**Values.** It is yours, twice: the sharer's word and the receiver's settings.

### 5. Where the facts live: Markdown, or data with Markdown exported

**The pulls.**

- For Markdown as the one source: "I just really really like markdown's multipurpose nature." and "the _simplest_ correct form of a program is the _most_ correct form of a program." ([2026-09-26][t260926]:269, 271). "The only single consistent throughline through the entire development" is turning code into a common Markdown convention ([2026-02-24][t260224]:2739).
- Against: "A subtle little hint that perhaps MarkDown has drawbacks as the central source of truth." ([2026-11-19][r1119]:812). "I think it's time to try, eh?" (same record:911). Whether the repository keeps a committed Markdown copy: "Export on demand, I'd expect." (same record:1015). To a binary store with text exported: "Agreed. Yeah looks like this will have to be our lean." ([2026-11-21][r1121]:2212). Of the README's "Those markdown files are the product": "Is this true? Is this planned to continue to be true?" ([2026-11-22][r1122]:2244).

**Every time it surfaced.**

- 2025-10-25: "perhaps beginning at markdown was foolhardy on my part?" ([2025-10-25][t251025]:4896).
- 2025-12-05 and 12-06: "Markdown is our lightweight AST" ([2025-12-05][t251205]:1040), and a day later the JSON a command emits should "be the source of truth for _rendering_ the Local Map view" ([2025-12-06][t251206b]:4160).
- 2026-02-24: "I am curious where the line between JSON and MD should exist, and where?" ([2026-02-24][t260224]:1566), with a thought of writing the Markdown to a temporary folder. The agent answered; you did not rule.
- 2026-09-26: Markdown held against an agent's JSON.
- 2026-10-03: "JSON is authoritative and the downloadable Markdown is derived from the JSON?" ([2026-10-03][r1003b]:360), and the cost of the mirror seen in your own tree: "**HOLY CRAP I'VE GOT 3K+ UNCOMMITTED FILES!**" (same record:409).
- 2026-11-02: moving authored words out of the docs and into a comment at the top of each source file ([2026-11-02][r1102]:248).
- 2026-11-19, 11-21, 11-22: the four sentences above.

**What has been decided, and what it cost.** A trial, by your leave of November 19, with a lean of November 21. The stored form is on `main`; a scan can already write only it; the Explorer and the inspect command still read the Markdown. The guide's "Markdown is canonical" and the vision's first paragraph were left standing on purpose "until the trial is accepted" ([direction.md][m-direction]), and [the engine's document][engine] says of the choice: "the choice among them is the owner's and is not made". What each side gives up:

- Markdown gives up size and time (a file for every file, thousands in someone's repository, slow on an 8 GB machine) and cannot live inside a page.
- A store gives up being read without our tool, and, by the root's own account to you on November 19, turns "never a cache" into something that needs proof it is fresh.

**Open on it today.** The choice itself. Where a person's authored words live: in the docs, in the store, or in the source, which you called "a real careful decision to be made" ([2026-11-19][r1119]:700). Whether documents become nodes, and those that link nothing. Whether this repository commits an export. Whether the vision is brought level now or after.

**Touches.** 7 (one move, above). 8 (authored words). 15 (the machine is the reason). 6 (nothing derived may be guessed, whatever holds it).

**What would move it.** Your own bar: "Do a lot of research to choose a format" and prove it "by the efficiency gains that are reaped" ([2026-11-19][r1119]:1084). The engine's document says the measurement that matters is not yet taken: tens of thousands of files on your own work machine.

**Values.** As simple as possible (one source of facts), against It meets you where you are (a weak machine, a page) and It is yours (a scan that leaves no trace). The fifth value was first stated as Markdown; the question is whether the value is "Markdown" or "one source".

### 6. Only what is certain, or the fullest truth

**The pulls.**

- For certainty: "turning a compiler loose on someone else's codebase without their knowledge could be a disaster" ([2025-12-16][t251216]:1086). "_why do I need my software to concern itself even a little bit with LLMs_?" ([2026-02-17][t260217]:334). Of joining names across systems: "a hailstorm of false positive links" ([2026-11-19][r1119]:841).
- For the fullest truth: "We need a good set of prompts and an LLM who can extract symbols, files, and their relationships, into a structured format." ([2025-10-24][t251024]:1780). "wow it's so much better if we can infer" ([2026-10-08][r1008]:157). Of an author's reference in a comment: "we should honor their word." ([2026-11-21][r1121]:3147).

**Every time it surfaced.** October 2025: a model extracts the facts. 2025-11-15: "**Vastly less** LLM usage -- **vastly more** determinism" ([2025-11-15][t251115]:376). December 2025: compilers only inside our own workspace. January 2026: other tools' answers as truth for our benchmarks only ("dev dependency only", [2026-01-28][t260128]:4146). 2026-02-17: the model leaves the product; the agent advised dropping it and you answered "That sounds great." ([2026-02-17][t260217]:446). November 2026: the hailstorm; the author's word.

**What has been decided, and what it cost.** Settled, and firmly: no model, no network, nothing built or run. The philosophy names the cost: "Fewer lines on the map than a guess would give" and "Things shown as unlinked that we suspect are linked." There is a second cost it does not name. On 2025-10-24 you refused "a million and one different file type-specific parsers"; a reader for each language is the road taken, and the guide now says "Adapters are the product". And a third, said by you on 2026-02-16 ([2026-02-16][t260216]:3172): what ships is drawn by "**heuristics** (adapters) and tree-sitter" and graded against tools that do not ship.

**The live edge.** A few wires are still drawn on a presumption about names, each by a root's ruling on a measurement, as [the reader of the decisions log](current-decisions-log.md) lists: a PowerShell call that goes to "the only file of the workspace that defines the name"; "home and away" for a route served twice; type references resolved by bare name. An author's word is now honoured, as a relation of its own that reachability does not follow; whether it should instead be a plain dependency you punted ("Hahaha crap can I punt?", [2026-11-22][r1122]:270). A language no reader handles gets a doc that says only that the file is there.

**Open on it today.** The author's reference; which database a script belongs to; a C map drawing the use of definitions; an asset named from TypeScript.

**Touches.** 8 (a suggestion on the board). 9 (infer or ask). 16 (breadth).

**Values.** The map does not lie, against It meets you where you are. The philosophy's fifth trade; "Coverage claimed" paid.

### 7. Yours and local, or shared, hosted and live

**The pulls.**

- "Locally generated and locally hosted." ([2025-11-15][t251115]:373). Tests that it "cannot and will not ever access the internet" ([2025-12-14][t251214]:813). "Internet calls are things I really do want to do without if I can." ([2026-09-28, in the session opened 09-27][t260927]:1455). "Nothing leaves the machine" ([2026-11-21][r1121]:67).
- Six lines below the first of those: "We should plan for a future where we host a public-facing websitre on Cloudflare" that runs the tool on other people's repositories (same transcript:379). "Even better if a colleague can take my version, mess with it, and send it back to me with their own ideas." ([2026-09-30][r0930]:1338). "hosting, say, a team static site" ([2026-11-21][r1121]:3617). A button to rescan every folder still connected: "That would make the documentation very live indeed!" (same record:2982).

**Every time it surfaced.** 2025-10-29 (the web as trouble). 2025-11-15 (both, in one message). 2025-12-14 (no network, proven by tests). 2026-02-24 (no server, yet a page that regenerates). 2026-09-27 and 09-28 (precomputed indexes; a CDN refused). 2026-10-17 (what is lost when the page is detached from the folder). 2026-11-21 (the whole of it in one day, below).

**What has been decided, and what it cost.** A page that cannot use the network, held by a test. No door for agents. An installed app refused once you saw how it works: "I was definitely mistaken in my mental model of what was going on with those PWAs." ([2026-11-21][r1121]:3746). The aim: "Each copy of Live Documentation Explorer should be capable of writing a new fresh blank copy of Live Documentation Explorer" (same record:63); a first one was built on November 25 and you have not opened it yet. Even proof of the promise was refused as too much: a counter of bytes sent "feels weird and invasive" (same record:3717). The philosophy names the cost: "No account, no sync, no silent update, no telemetry to learn from."

**Where it is live.**

- **Program and data in one file.** The philosophy wants "the data kept apart from the program, so that a file from someone else is read and never run". Your lean for portability is the saved page that carries its own facts. Whoever opens a colleague's saved page runs it.
- **"Offline" and "must be served".** The vision says "offline, static" and "Not a server". [The command reference][cli] says today's page "must be served", since "a page opened as a file cannot load its data".
- **A team.** A hosted map is not a copy each reader holds. A reply from a colleague is something sent.
- **Live.** A page with no server cannot see a folder change. "Update all" needs a folder the browser remembers.
- **Trimming.** You have wished to trim a map for security before sharing it (2026-09-27), which line 1 would call hiding.
- **A frozen page.** The page's own safety rule allows one script, so no background worker, so a large scan holds the page still, where you allow slowness only "with reasonable progress indicators".

**Open on it today.** The one-list page and the scanning page, both unopened; the Edge probe; where the command line keeps a person's list; "update all"; the four states of a piece on the board.

**Touches.** 5 (one move). 4 (sharing a view presumes both hold the map). 15. 1.

**What would move it.** You opening the scanning page on a folder of your own, on Windows.

**Values.** It is yours, against It meets you where you are (the philosophy's third trade), and "yours" against "ours to share", which it does not name.

### 8. A map the code makes, or a board a person draws

**The pulls.**

- The product reads; it does not author. Its features "relate to better _understanding_ of the code, rather than a different code authoring surface" ([2025-12-12][t251212]:243). "My confidence in what the World Map _is_ is nowhere near my confidence in what the Local Map _is_." ([2026-10-09][r1009]:464). "estate views are heavily authored. That is much more an authored view than a computed view." ([2026-10-27][r1027]:109).
- A person declares. People should be able to "make things true by fiat from time to time" ([2026-09-28, in the session opened 09-27][t260927]:1652). The colleague who takes your version and sends it back (line 7).
- And you, on which it is: "whether I want a tricked-out hypervisual file explorer or a canvas authoring tool for describing systems from the top-down. I agree that this is unresolved." ([2026-10-28][r1028]:344).

**Every time it surfaced.** In 2025, as documentation that drives code, moved to a wishlist on 2025-12-12. 2026-02-20: editing from the Explorer taken out "at least for now" ([2026-02-20][t260220]:656). 2026-09-27 to 09-30: the board; "it is entirely possible that the true correct answer to the conundrum of unification is "don't"." ([2026-09-30][r0930]:1649). 2026-10-09: "that's where I'm kinda running in circles." ([2026-10-09][r1009]:624). 2026-10-27 and 10-28: authored, not computed; unresolved. 2026-11-12: the World Map "is a different product", perhaps ([2026-11-12][r1112]:385). 2026-11-18: it is "home for the least defined concepts in the whole app" ([2026-11-18][r1118]:3306).

**What has been decided, and what it cost.** A board exists; an imagined thing is drawn hollow so that a promise and a fact do not look alike; a suggestion never makes a thing; between systems a person wires and the tool helps. The World Map's further work was deferred on a root's recommendation of October 28, over your order of October 7 and 8 (as [direction.md][m-direction] says). The cost falls on the purpose you gave the showing: several repositories on one map.

**The same line inside every doc.** Each Live Doc has a part a person writes. This repository's linter demands it; you have asked whether to "prepare for a userbase which does not fill in any authored content at all" ([2026-02-24][t260224]:1844); here it has mostly been written by agents; and it may move into source comments (line 5).

**Open on it today.** What the product is ([direction.md][m-direction] keeps this open). How a board is authored. The first screen where no board exists. What one piece is: a scan, a solution, a deployment, a database. The way between the Local Map and the World Map, which the vision calls "unsolved".

**Touches.** 6, 9, 5, 16.

**What would move it.** Its first real use: your own mixed repositories on one board.

**Values.** The map does not lie ("Nothing is drawn that the code does not make"), against It is yours ("Your word is the truth"). Not in the philosophy's trades. Your sentence of 2026-10-01 scoping honesty to scans is the nearest thing to a ruling.

### 9. Ask the person, or work it out for them

**The pulls,** one turn apart on the same day:

- "are we confident that doing something the user didn't ask for, silently, should be our default?" ([2026-11-02][r1102]:216).
- "What if we required less of the end user than that? Can we? How?" (same record:298).

And on either side: "The list the user sees for ignore patterns is the source of truth for our software" and "The user will likely need to make that decision themselves." ([2026-11-21][r1121]:2196, 2220); against "having forced frontmatter or forced command line calls sounds absolutely terrible" ([2025-10-16][t251016]:1005), "Do it the right way by default and make it stupidly easy for the end user" ([2026-01-17][t260117]:663), and "wow it's so much better if we can infer" ([2026-10-08][r1008]:157).

**Every time it surfaced.** 2025-10-16 (no contract demanded of the user). 2025-12-16 (an entry point by heuristic, "configurable perhaps?", as [the reader](period-2025-12b.md) gives it). 2026-01-17. 2026-10-08 and 10-15 (infer the start, or let the person name it). 2026-11-02 (the declared entry defended, then dropped a turn later). 2026-11-21 (what a scan leaves out).

**What has been decided, and what it cost.** In 3D the start honours no declared entry. For what a scan leaves out, a person's own list rules and nothing is imposed; yet where no list is given, the folder's own ignore file is applied. A command line "asks nothing in the middle of a run", so it takes the default a page would have offered. Only changed settings are saved, so that a new default reaches a returning person: a quiet change to someone who had not chosen.

**Open on it today.** Where the command line keeps the list; what a default scan reads; the first screen.

**Touches.** 1 and 17 (one question at three sizes, above). 8.

**Values.** It is yours ("nothing is applied or overridden in silence"), against It meets you where you are ("authoring an addition and never a precondition"). No row in the philosophy's trades.

### 10. One way of each thing, or a second way kept

**The pulls.**

- "Better yet, only one pure implementation should underlie both." ([2026-10-14][r1014]:517). "Code duplication smells like architectural boundaries that were not drawn quite right." ([2025-12-07][t251207b]:844). "The Tuning Panel is definitely not a fun user experience." ([2026-11-16][r1116]:441). "There are SO MANY KNOBS AND DROPDOWNS TO PERMUTE!!!" ([2026-11-24][r1124]:1137). Tonight: the look's controls will change to hold "good defaults (fewer things to permute)" ([2026-11-29][r1129]:711).
- "expect there to almost always be _at least two_ ways to do anything in the program" ([2026-09-29, in the session opened 09-27][t260927]:2357). "multiple valid ways to accomplish something" ([2026-11-02][r1102]:148). "don't be scared to let folks customize/configure easily" ([2026-10-01][r1001]:503).
- You named it as a tension to be felt, not settled: "the opposing forces of" simplicity and unification on one side and purpose-built, right-sized things on the other (same record:505).

**Part of this is only wording.** "At least two ways" was said of a person's routes, most strictly of navigation. "One implementation" was said of code. The guide's short form, "one way of doing each thing", reads as if it forbade the first. That part is on the stale list.

**The part that is a fault line.**

- **Trials kept as settings.** A design you are asked to judge is built behind a Tuning choice, and "the one not chosen is deleted". They are mostly not deleted: grow and slot, the ladder and the three looks, grid and Flow, Rings. On 2026-11-05 a setting hid the very thing you were asked to judge.
- **One panel, two users.** Tuning is where a developer tunes by eye and also where a person's own look lives, "for now".
- **No default survives a change of scale.** "each repo we've looked at requires independent tuning in order to look appropriate." ([2026-10-29][r1029]:250), and "maybe our tuning parameters are along the wrong axes?" (same record:294).
- **Every setting is a difference between two screens** (line 4).

**What has been decided, and what it cost.** One engine with two hosts (the philosophy's fourth trade). The Compact and Relaxed presets retired as "surprisingly unuseful" ([2026-11-02][r1102]:294). Four palettes kept. Tuning stays until a pass you have said is coming.

**Open on it today.** Which trials are deleted; the design system's scales, still proposed; the pass on appearance.

**Touches.** 4, 11, 13, 17 (a trial behind a setting is also how a root's choice becomes a default).

**Values.** As simple as possible, against It meets you where you are, and against the person's own control under It is yours.

### 11. 2D and 3D: one map twice, or two instruments

**The pulls.**

- The same thing, twice: "we should still focus on making equivalence between the two views as best as is practicable, so that it is actually _useful_ to switch back and forth between 2D and 3D" ([2026-11-02][r1102]:144).
- Different things: "I imagine the 2D Local Map as a place where a person learns by zooming out." and the 3D map by zooming in ([2026-11-03][r1103]:1011). "Directories contain _true hierarchical relationships_, not the network-like relationships that their contents contain" ([2026-10-14][r1014]:195).
- And in between: "I'm just not certain what I want the semantic equivalence to be in 2D and 3D" ([2026-11-02][r1102]:294).

**Every time it surfaced.** 2026-02-24: an agent proposed retiring the 3D graph and you answered "I couldn't disagree more with this." ([2026-02-24][t260224]:2511). 2026-09-28: "stick to 2D inside the black box of a software system, and 3D outside of one" ([in the session opened 09-27][t260927]:1051), and hours later that the 3D pictures might have been better in 2D. 2026-10-03: two distinct views with a bump between them. 2026-10-05: your own idea of a nudge toward 3D, refused by you a week later. 2026-10-08: "Never once did I trip the 2D->3D transition on purpose." ([2026-10-08][r1008]:726); the switch on zoom was removed. 2026-10-13 and 10-14: directories tried as nodes among the connections, then given a layout of their own "instead of". 2026-10-31: "I just don't feel like 3D is kind of earning its keep relative to its informationality." ([2026-10-31][r1031]:125). 2026-11-22: one button for both maps; 2026-11-25: "we can split those back into being independent per-view-specific buttons" ([2026-11-25][r1125]:315). 2026-11-27: "it's still pretty monstrously difficult to truly stay oriented in the 2D-3D switch" ([2026-11-27][r1127]:795).

**What has been decided, and what it cost.** Two perspectives of one Local Map, changed only by a deliberate press. They now answer the same questions differently: in 2D the connections are laid out inside the folders' boxes, and in 3D folders and connections are two separate layouts; a press reads in one and keeps in the other (line 3); blue and green mean roles on a card and kinds on a sphere (line 14). Each difference was chosen for that map's own good and is paid for at the moment of switching.

**Open on it today.** The way between them; how direction is shown in 3D now that wire colour is gone; whether the two remember one choice; whether the World Map is a third.

**Touches.** 3, 10, 12, 14.

**Values.** A person can see it (bearings across a change), against As simple as possible (one map).

### 12. A picture that stays put, or one that keeps getting better

**The pulls.**

- Stay put: "there is a *foundational need for preserving orientation*" ([2026-09-30][r0930]:1006). "The map of the software is the map of the software." ([2025-11-24][t251124]:2185). Of Flow rearranging as folders open: "That is too much surprise" ([2026-11-22][r1122]:1283). Of where 3D clusters sit: by "minimizing the amount of surprise that would occur by toggling on and off other file types" ([2026-10-31][r1031]:133).
- Keep improving: "seeing the layout forces in action is itself pedagogical" ([2026-10-05][r1005]:878). "the optimal layout will emerge reliably and reproducibly, even if not deterministically implemented" ([2026-10-06][r1006]:1244). Of a picture that rearranged itself after arriving: "Totally worth it for a better layout!" ([2026-11-15][r1115]:1216). Of kinds switched on and off: "I would hope to see different structures depending on which permutation of file types I have active." ([2026-11-18][r1118]:1679).
- The cost, named by you: "my requests for so much in the way of functionality has been causative for much in the way of performance" ([2026-10-15][r1015]:739).

**Every time it surfaced.** 2025-11-24 (the map does not respond to the window). December 2025 (a click that makes everything jump). 2026-03-23 and 03-26 (a fixed area, then a squishy one; continuity against the best order). 2026-10-05 to 10-07 (a solved layout, or one seen settling; a search that goes on after the first picture). 10-15 (its cost). 10-17 to 10-31 (gravity three times; "Such things should emerge on their own."). 11-05 and 11-08 (line 13). 11-13 (blank room accepted as "the cost for less layout surprises", [2026-11-13][r1113]:472). 11-15 (worth it). 11-22 (too much surprise). 11-24 (a steadier Flow: "Let's roll with it.", [2026-11-24][r1124]:301). 11-25 (the folder grid as the 2D default, on "I think it depends on the surface you're coming from.", [2026-11-25][r1125]:152). 11-27 (a kind switch as "a bit of an earthquake in the scene", [2026-11-27][r1127]:1097).

**What has been decided, and what it cost.** The first picture is computed before it is shown; a search may then move it once to a better one. Flow became the 2D default on 2026-11-13 ("shows Flow as superior in basically every place I look", [2026-11-13][r1113]:194) and the folder grid replaced it on 11-25, which [direction.md][m-direction] marks "not yet judged by them". The tests run with the search switched off, so they hold the first picture and not the one a person is looking at a few seconds later (as [the reader of the decisions log](current-decisions-log.md) notes).

**Open on it today.** What a kind switch does: your sentence of 10-31 (least surprise) and your sentence of 11-18 (a different structure for each set of kinds) pull opposite ways, and the fork as put to you on 11-27 cites only the second. Whether 2D should stop rearranging under a reader. Settle Hold. The arrival's forms. Framing.

**Touches.** 13, 11, 15, 1.

**What would move it.** Numbers the lab can already take: how far cards move after the first picture, and how long until rest; and strangers asked to find a card again after a rearrangement.

**Values.** A person can see it on one side. On the other, nothing the philosophy calls a value: see [what no value covers](#where-the-six-values-are-the-pulls-and-where-they-are-not).

### 13. Reading size, or the far view

**The pulls.** "We will know that we're doing the "progressive zoom" correctly when the font _does not resize_ across zooms." ([2026-03-23][t260323]:4466). "But I really would prefer that the cards don't _themselves_ resize when we zoom out." ([2026-11-05][r1105]:270). Against a whole system on one screen, which needs something to give.

**The run.** 2026-11-05: constant text, then "breakpoint-driven logic" (same record:671), after the first attempt "was a perf nightmare" by your later account ([2026-11-15][r1115]:360). The agent built a step every fifth of zoom. 2026-11-08: "very very FEW breakpoints (2-3)" and "It feels a little uglier than it was, say, a month ago" ([2026-11-08][r1108]:941). 11-13: of the card's fixed box, "this case of adding or removing text is somewhere that this rule should be bent" ([2026-11-13][r1113]:300). 11-15: files only at the far view, "I think this is pretty solid." ([2026-11-15][r1115]:227).

**What has been decided, and what it cost.** Three looks; at the far view, files only. The cost is names of different sizes in one picture, and a card that changes after all at one point of the zoom. The many-stepped ladder is still one choice away, its deletion waiting on your eye; the two ways of composing a card (grow, slot) were to be judged and one deleted, and neither happened.

**Open on it today.** The ladder; grow or slot; the kept description line; the size at which a 3D name appears.

**Values.** Inside A person can see it: legible names against a view of the whole. The guide's "Never shrink text to make room" is stated without the floor the product uses.

### 14. Fixed meanings of colour and side, or colour that teaches and a picture that turns

**The pulls.**

- Fixed: "However you want to color code that ... is A-okay by me, but stick to it: Input = left, Output = Right." (the last clause at [2025-12-03][t251203]:794). "it's far better EQ practice to trim what you don't need versus boost what you like" (same transcript:984).
- Free: of left to right between systems, "This is a mistake in my opinion." ([2026-09-28, in the session opened 09-27][t260927]:1163). "So long as we keep the color coding consistent, it should be okay to run in reverse, no?" ([2026-11-22][r1122]:781). "color is a pedagogical tool that we should not be afraid to use to teach with" ([2026-11-16][r1116]:668).

**Every time it surfaced.** December 2025: sides fixed; a colour for each kind of relationship wanted, then removed as noise. 2026-09-28: no left to right outside a system. 10-30 and 10-31: wires coloured by direction, then not (see the slips). 11-15: "I think the only conflict we need to resolve with the color version is the overlap between the left-right" role colours and the colours of file kinds ([2026-11-15][r1115]:632). 11-16: of three ways out, you "still aesthetically lean towards "mild color meaning collision" as the better of the 3 options" ([2026-11-16][r1116]:757). 11-22: the mirror. 11-24 and 11-25: four palettes; tests purple, then green. 11-27: a mark that "doesn't imbue so much of my own opinions into the visuals" ([2026-11-27][r1127]:315).

**What has been decided, and what it cost.** The side was given up as a second sign and the colour kept: a reader may mirror the picture. Blue for what offers and green for what uses hold on a card. On spheres and cells, blue and green are also the colours of kinds of file, and tests have been green since November 25: this is the mild collision you leaned to. 3D wires carry no colour. Amber now means several things.

**Open on it today.** A less yellow green; which colour moves in one palette; the palettes' names; the design system's rule that no two meanings share a colour, which it says "is for the owner" to reword or keep; a neutral colour for selection, so that every hue is information (proposed, not built).

**One thing only the code can say.** The decisions log describes the board's doors as the caller's blue and the server's green, which is the guide's meaning turned round. Either the log is old or the World Map draws it so.

**Touches.** 11, 2 (colour is how a thing is told without words), 4 (a palette is a viewer's own).

**Values.** A person can see it: "One meaning for each colour and each side at every scale" is itself the thing that bends.

### 15. A weak machine, or everything asked of the picture

**The pulls.** "We want this to be able to run on absolute garbage" ([2026-11-21][r1121]:75); "my dev machine at work has a measly 8GB of RAM" ([2026-10-16][r1016]:114). Against: the whole history at all three depths, where told the cost you said "Then we should really do it." ([2026-11-18][r1118]:4635); a layout search that never stops (line 12); motion that explains a change of place.

**The clocks.** "I personally like that this keeps going red because it literally makes the perf a red-hot sticking point." ([2026-11-12][r1112]:363). Five days later the length of the tests was the problem, "It's a blocker now." ([2026-11-17][r1117]:243), and a graphics card was given to the tests. The red cases went green with no change in the product, as the agent had said they would. The machine that checks the product is now stronger than the one it is promised to.

**What has been decided, and what it cost.** Case by case: an approximation in the 3D forces; a budget of drawn files; 2D where a browser refuses 3D; the history's full depth kept as the aim. The philosophy's sixth trade (the arrival's motion "stays a trial" while it stalls on a slow machine) no longer describes the product: that arrival is the default, with its cost stated beside it.

**Open on it today.** [The engine's document][engine] says the measurement that matters is not taken: tens of thousands of files, on your own 8 GB machine, in Edge.

**Values.** It meets you where you are, against A person can see it.

### 16. Who it is for

**Three questions in one.**

- **A person or an agent.** "The primary consumer of the outputs of our tooling are LLMs!" ([2025-10-29][t251029]:4858). Then "this tool is truthfully not terribly useful for them." ([2026-09-26][t260926]:177). Then agents kept outside, "rather than leaving security doors open for agents to come take peeks" ([2026-10-03][r1003b]:261). Then "The primary user of the CLI form is AI agents" and "Both need everything we give." ([2026-11-21][r1121]:3006, 3008). The first of these is a change of mind long settled. What is live is the last: everything, in both forms, is not yet true in either direction.
- **A software person or not.** The purpose names "non-software people". The vision still says the tool "leads with" a developer and the author of a change. The design system is written for a desktop with a mouse. No message of yours in January 2026 mentions a non-software reader at all (as [that month's reader](period-2026-01.md) notes).
- **You or a stranger.** "It is not in my best interest to make only my use case look pristine" ([2026-11-21][r1121]:265), beside "Making our own software look aesthetically pleasing to itself will pay higher dividends" than refining the sample ([2026-11-18][r1118]:5943), and "Because it's our repo, and we know the shape of our repo" ([2026-10-15][r1015]:174). This repository is the product's main test subject, its tuning ground and a workspace that runs the product in a way no stranger gets by default.

**A recurring realization.** Shown five dates on which you had said the central journey was missing: "I've realized the same thing that many times?" ([2026-10-28][r1028]:340). And on 2026-11-22, your own question, not yet answered by you: "Why is what we're doing unique?" ([2026-11-22][r1122]:2253).

**Touches.** 8 (what it is), 2 (the stranger), 6 (breadth), 17.

**Values.** It meets you where you are ("Each gets everything"), against A person can see it ("someone who is not a software person").

### 17. The agent decides, or you keep your grasp

_A fault line in how the work is done. It decides how every other line gets closed._

**The pulls.**

- "You're lead developer. I expect you to debug this." ([2025-10-29][t251029]:2452). "you currently have a tad bit more of a designer's eye than I now do" ([2026-11-15][r1115]:35). Change defaults "when you find defaults which are demonstrably and unambiguously superior to the current defaults" ([2026-11-24][r1124]:1137). "I'm going to have to take your word for it on these" ([2026-11-25][r1125]:323).
- "The thing I don't want to have happen is for the understanding of the system to run away from me." ([2026-09-27][t260927]:464). "Assumption. This is a no-go. You should have paused right there and discussed." ([2026-03-23][t260323]:6932). "I've let this go on autopilot just a little too much." ([2026-04-01][t260401]:1922). "my lack of replies yesterday has left the trajectory steering a little bit askew" ([2026-11-21][r1121]:55).

**How an agent's choice becomes the product.** Three ways, each seen in the record:

- **Silence.** You: "I see that I tend to only comment on the things which are contentious." ([2026-10-14][r1014]:407). A root: "what you don't mention stands as recommended" ([2026-11-18][r1118]:3073, the root's words). The design system's fifteen forks were put twice and none was answered by name. [direction.md][m-direction] counts, of about 85 questions waiting on November 21, "50 where no answer came and root's choice stands".
- **A trial behind a setting, then a default.** Six defaults were promoted on 2026-11-24 under your leave of that day. The philosophy says "A trial is named a trial and is never the product by default."
- **Trust before sight.** You took five 3D devices on trust and they landed; having looked, the same day: "The tapered node connectors, in my opinion, haven't helped the spaghetti at all." ([2026-11-25][r1125]:535).

**Why it bends.** You can only judge a picture by seeing it built: "I am borderline aphantasic" ([2026-11-13][r1113]:300), so every fork costs a build. And the builders make more forks in a day than you can see: a question "lost to me in the shuffle of trying to keep up with questions" ([2026-11-22][r1122]:691). Your correction of the root's remedy: "But questions themselves are not problems." ([2026-11-24][r1124]:194). On the same two days you said "We are in the age of parallel builders." ([2026-11-18][r1118]:4627) and "Don't be afraid to slow down so you don't have to juggle too many builders at once." ([2026-11-19][r1119]:867).

**Whose eye.** The guide says yours decides a picture. You have also named the agent's eye as the better one, asked for strangers who are models, warned that models want more text, and regretted the measures ("I think I might regret having built those metrics at all.", [2026-10-02][r1002]:146). Four judges, in no order.

**Open on it today.** What counts as your decision. How a question reaches you so that it is seen.

**Touches.** 9 (the same question in the product). 10 (settings as the place trials hide). 19.

**Values.** It is yours, turned on the workspace: "The owner decides the forks".

### 18. Whole and right, or on main tonight

_A fault line in how the work is done._

**The pulls.**

- "aren't quite the way we do things here." (of "Prototype" and "minimal", [2025-12-16][t251216]:1197). "NO! Every mess is our mess!" ([2026-01-16][t260116]:2488). "It's okay if it's ready when it's ready." ([2026-09-26][t260926]:193). "But I don't want to compromise on quality in the slightest." ([2026-11-18][r1118]:4627). "This is worth doing right." ([2026-11-22][r1122]:2124).
- Nineteen minutes before the fourth of those: "let the builders do a little damage tonight" ([2026-11-18][r1118]:4499). A date: "by ~December 7th or 8th" ([2026-11-19][r1119]:5296). "We need to get to main. That was the goal of the day." and "If that means leaving the test, okay." ([2026-11-23][r1123]:443). Of cases that go red as this repository grows: other fixtures "for things which keep failing" ([2026-11-27][r1127]:1194).

**Older than it looks.** In November 2025 a strict gate kept a day's work uncommitted, a bulk checkout erased it, and afterwards you committed past the gate more than once (as [that period's reader](period-2025-11b.md) gives it). The guide's ban on bulk checkouts was born there.

**What has been decided, and what it cost.** "Do it the right way" became the sixth value on 2026-11-22: "It is true up and down the agent stack and true up and down what we ultimately present to users." ([2026-11-22][r1122]:553). The root had advised against, because the value "had never been the one to pay in a trade". It has paid: `main` moved with two named red cases on November 23 and with one on November 27. The philosophy's "No date buys a shortcut, the first showing included" stands beside a showing with a date, and beside your own bar for it: "I wouldn't dare run anything on that machine until I'm really confident our software has been battle-tested against many others." ([2026-11-19][r1119]:915).

**The gate's hour.** "if the prompt cache were hot longer than an hour, I'd have no problem with the gate taking an hour" ([2026-11-05][r1105]:302). The limit on thoroughness there is the harness's, not the design's.

**Open on it today.** Whether `main` may move with a red case (put on November 27). Whether a failing case moves to a fixture that does not grow. The bar for the showing.

**Values.** Do it the right way, against time.

### 19. Everything already said, or what can be read and kept

_A fault line in how the work is done._

**The pulls.** "You have a full million." and "a great many AI agent mistakes in the workspace can be chocked up to not checking if we'd already tried that before" ([2026-11-12][r1112]:159, 173). "these chats are not for distillation." ([2026-09-30][r0930]:253). Against: a pass on Memory that "might quickly bloat the context of the Root Agent unnecessarily" ([2026-11-18][r1118]:3244); "I think I'm beginning to lose track of the narrative of the dev day" ([2026-11-19][r1119]:5235); and, from April, the other danger of kept documents: "a leakage of stale ideas (or a failure to clean old ideas) from the stateful docs" ([2026-04-01][t260401]:1924).

**Decided tonight.** "Agreed on all three recommendations." ([2026-11-29][r1129]:726): go on condensing, hold each Memory file to a budget at each close, keep the long read whole. The cost is a root's time at every close, on work you called very hard to do "losslessly". This mining met the same limit from the other side: its judge could not read the four Memory documents whole and the twenty-five reports too.

**Two smaller forms of it.** The guide is to hold only what is always true, and holds a table of this season's models. Evidence is committed beside its record, and one day's pictures made most of a 107 MB push.

**Values.** As simple as possible, turned on the workspace ("a guide that holds only what is always true"), against the second value turned on the workspace ("Say what was read").

## Slips and changes of mind since settled

One line each: what you said, then the later word of yours that closed it. None of the earlier statements binds anyone now. Quotations were checked at the source unless the line says "as the reader gives it".

1. A model extracts the facts ([2025-10-24][t251024]:1780). Closed: "_why do I need my software to concern itself even a little bit with LLMs_?" ([2026-02-17][t260217]:334).
2. A model required before the tool does anything (2025-10-16, as [the reader](period-2025-10a.md) gives it). Closed by the same.
3. "The primary consumer of the outputs of our tooling are LLMs!" ([2025-10-29][t251029]:4858). Closed: a tool for people ([2026-09-26][t260926]:177), then two forms for two audiences ([2026-11-21][r1121]:3006).
4. A VS Code extension as the product. Closed: "It is VSCode functionality which is, in my mind, ephemeral." ([2025-12-14][t251214]:1048).
5. Diagnostics of drift between docs and code, the founding feature. Removed in February 2026 (as the narrative gives it). The want behind it, "what will this change affect", is alive.
6. Docs that drive code. Closed: a "wishlist item" ([2025-12-12][t251212]:241), then no editing "at least for now" ([2026-02-20][t260220]:656). (What a person authors is live under line 8.)
7. Git history kept out, for privacy and sameness between machines ([2025-11-10][t251110]:2176). Closed: "the rendering of change over time" ([2026-10-16][r1016]:114).
8. A hosted site that runs the tool on other people's repositories ([2025-11-15][t251115]:379). Never built. Closed: "Nothing leaves the machine" ([2026-11-21][r1121]:67).
9. Stub docs for images, for "total panopticon visibility" ([2025-11-08][t251108]:330). You favoured removing them the same evening (as [the reader](period-2025-11a.md) gives it).
10. "But yes, it is likely time to kill off the chat transcripts." ([2026-09-26][t260926]:173). Closed: "these chats are not for distillation." ([2026-09-30][r0930]:253).
11. An agent's line, "not by the tool grading itself", which you called "unnecessarily reactionary" ([2026-09-26][t260926]:362). It is now the heart of the second value, which you called "just great" on 2026-11-22.
12. The Membrane Map to become the inside view. Closed: "Why not improve the existing Local Map" ([2026-10-02][r1002]:487); "The unification is complete." ([2026-10-12][r1012]:315).
13. 2D inside a system and 3D outside ([09-28][t260927]:1051). 3D has been inside since October 2026. The decisions log never retires the earlier rule.
14. Left to right as a law everywhere. Closed outside a system on 09-28 and, inside, by the mirror ([2026-11-22][r1122]:781).
15. Measures to score a design. Closed: "I think I might regret having built those metrics at all." ([2026-10-02][r1002]:146).
16. A nudge toward 3D when 2D strains, your own idea of 2026-10-05. Closed: "A human eye can easily make that choice." ([2026-10-12][r1012]:176).
17. Views that change on zoom. Closed: "Never once did I trip the 2D->3D transition on purpose." ([2026-10-08][r1008]:726).
18. The thousand-line rule. Closed: "We should probably strike that "1000 line refactor" heuristic dead" ([2026-10-13][r1013]:1290).
19. "Encasing volumes would not be preferred in the 3D space, because they will overlap like crazy." ([2026-10-13][r1013]:1294). Closed: "Embryos in embryos in embryos actually is looking really great." ([2026-11-07][r1107]:100).
20. A folder's size by what it holds. Closed: "didn't we land on uniform size directory nodes" ([2026-10-28][r1028]:332).
21. "E2E playwright must be serialized." ([2026-10-19, in the record opened 10-17][r1017]:769). Closed: "Whatever the system reliably tolerates." ([2026-11-17][r1117]:316).
22. Wire colour for direction: "I'm glad you're exploring this through color first." ([2026-10-30][r1030]:113). Closed the next day: it "has unfortunately lessened the readability/interpretability of the graph" ([2026-10-31][r1031]:24).
23. The Compact and Relaxed presets. Closed: "surprisingly unuseful" ([2026-11-02][r1102]:294).
24. Agents told to avoid "checking back in statements" ([2025-10-31][t251031]:904). Closed: "This lack of explanation might be totally my fault!" ([2026-11-03][r1103]:905).
25. Descriptions on hover ([2026-11-03][r1103]:530). Closed: on tap ([2026-11-05][r1105]:14). (Hover as such is live under line 2.)
26. One builder as the usual number (2026-11-05, as [the reader](period-2026-11-01-to-11-08.md) gives it). Closed: "We are in the age of parallel builders." ([2026-11-18][r1118]:4627).
27. A ping every hour to keep the cache warm ([2026-11-07][r1107]:265). Closed: "let's go with their defaults" ([2026-11-22][r1122]:1474).
28. One theme for the whole app ([2026-11-16][r1116]:285). Closed four turns later: "I must clearly be wrong about the desire to unify theme selection across every view" (same record:362).
29. Rings: "really enjoying the ringed nodes" ([2026-11-03][r1103]:24). Then "I don't understand why we still have ringed nodes anywhere ever?" ([2026-11-16][r1116]:1429). A root narrowed them on 11-18; a ring came back for tests on 11-27.
30. Marbles: "I think they are a worthy new default" ([2026-11-17][r1117]:1360). Closed a day later: "Marbes Off is superior" ([2026-11-18][r1118]:4052).
31. A scribe agent to keep the record. Closed: "The alternative is not superior." ([2026-11-18][r1118]:843).
32. Git: "a single main branch is what we'll use." ([2026-09-26][t260926]:916); then a lean to "start having things like squashing and rebasing" ([2026-11-19][r1119]:5264). Closed the next day: "I like to do the most vanilla thing" ([2026-11-21][r1121]:80): a branch a day, plain merges.
33. A copy launched like an installed app. Closed: "I was definitely mistaken in my mental model of what was going on with those PWAs." ([2026-11-21][r1121]:3746).
34. A root's rule not to put a question twice. Closed by you: "But questions themselves are not problems." ([2026-11-24][r1124]:194).
35. Tests in purple, like an "Epic Item" ([2026-11-24][r1124]:1619). Closed a day later: "Dang, I probably should have let tests take on that green color" ([2026-11-25][r1125]:531).
36. Hops shown by default: two, then one ([2026-11-07][r1107]:104), then zero ([2026-11-27][r1127]:514). (The line it sits on, 1, is live.)
37. "I don't think we want to make a doc for a doc." ([2026-10-22, in the record opened 10-21][r1021]:501). Changed: documents as "a type of node that we map" ([2026-11-19][r1119]:1042). (Documents that link nothing: open, under line 5.)
38. The first screen: the entry point's Local Map, then Knowledge Sources, both on one day in December 2025 (as [the reader](period-2025-12b.md) gives it). Closed: "World Map default is fine." ([2026-11-15][r1115]:255). (Where no board exists: open.)
39. Tapered and bundled 3D wires, taken on trust ([2026-11-25][r1125]:323). Closed the same day by your eye (same record:535).
40. The delivery shape: "You almost certainly saw me waffling on what the right delivery shape of the software should be over and over throughout time." ([2026-10-08][r1008]:359). Closed as both a page and a command line: "Explore the possibility space that enables both if possible and elegant with great architecture." ([2026-11-21][r1121]:257).
41. One flattened Markdown file to download: doubted on 2026-01-07, made the default two days later (as [the reader](period-2026-01.md) gives it).

You named the habit yourself, more than once: "Thanks again for your efforts and putting up with my waffling. It will continue, alas." ([2026-11-02][r1102]:657), and of your scenarios, "some likely later invalidated" ([2026-10-08][r1008]:553). Most of the forty-one are not waffling. They are a thing tried, looked at and judged, which is the method the philosophy describes.

## Stale statements in the current documents

For the root to mend. Each line: the file and line, what it says, and what stands against it. Found by the eight readers of the current documents, whose reports give the full quotations. This agent checked the starred ones at the file (a search for the words; the line is as found on the night). Line numbers in direction.md without a star are the reader's, from the root's working copy; the committed file ran about two lines later.

**Held on purpose, and so not counted as stale:** the guide's "Markdown is canonical" and the vision's first paragraph, which wait on the store's trial (fault line 5).

**The guide (`AGENTS.md`)**

1. Line 19\*, "one way of doing each thing": your words are about implementations; of a person's routes you said "at least two" (fault line 10). The philosophy quotes both.
2. Line 67\*, "Never shrink text to make room.": stated without a floor. The Explorer design shrinks a name to a floor before cutting it (its lines 147 and 149); the design system holds sizes between 0.87 and 1.15 of reading size.
3. Line 67\*, "optional help behind contextual disclosure": the help control was struck on 2026-10-30 (Explorer design, line 61).
4. Line 68\*, "Keep these meanings across scales.": the side was dropped outside a system on 2026-09-28 and 3D wires carry no colour. The sentence does not say whether it means colours only.
5. Line 54\*, "`main` moves only by an ordinary merge of a state its checks have passed": it moved with named red cases on 2026-11-23 and 11-27 (fault line 18).
6. Line 66\*: open designs are said to be in the Explorer design; the design system's index (line 50) says they are in direction.md. Both hold some.

**The philosophy**

7. Line 22\*, "never the relevant boosted": owner.md (line 365) says this is stronger than anything you said; fading is a default, not a ban. The guide's "rather than" fits.
8. Line 81\*, "The wires stay": in 3D the default now draws no wires among a subject's neighbours (fault line 1).
9. Line 86\*, the arrival "stays a trial until the stall is cured": it is the default since 2026-11-22 (Explorer design, line 85).
10. Line 58\*, "Chosen and not yet built: one engine": the engine's steps are marked done from 2026-11-22 to 11-24, and its interface is larger than "three small functions".
11. Line 40\*, "Chosen and not yet built: one HTML file that scans a folder and saves a copy of itself": a first one was built on 2026-11-25 (narrative, line 381).
12. Line 67\*, "A trial is named a trial and is never the product by default.": Wire Answers and the mirror's turn are trials on by default; six more defaults were promoted on 2026-11-24.
13. Line 66\*, "It is only us in this repo. Every mess is our mess and every shortcut is a shot in our own foot.": undated and unsourced; owner.md (line 137) gives other words, dated 2025-12-07.
14. Line 127\*, the sixth value "had never been the one to pay in a trade": it paid three times in November (fault line 18).
15. Lines 92 to 97\*, the table of WCAG's principles promises what the design system records as failing (keyboard reach of the 3D camera, a pause for moving wires, dragging, status messages).

**The vision**

16. Line 125\*, "nothing of that is built": the stored form is on `main` and a scan can write only it.
17. Line 32\*, "The tool leads with the first two" (a developer; the author of a change), beside the purpose's non-software person.
18. Line 123\*, "Flow, the default since November 13": the folder grid since 2026-11-25.
19. Line 62, "Explanations live behind a help control": struck. Also "A hover peeks, a click pins" there, against line 111, "Clicking an entity reads it".
20. Line 80, "Snapshots are first-class": the boards document lists snapshots under "Not covered", and a stored scan carries no repository, commit or time.
21. Lines 21 and 89, "offline, static" and "Not a server": the command reference (line 196\*) says the page "must be served".

**The architecture documents**

22. `engine-and-hosts.mdmd.md` line 3\*, "Nothing here is built except the check that measures it.": its own line 192\* marks the last step done.
23. `stored-form.mdmd.md` line 3\*, "which nothing in the product uses yet": the readers' check derives from it and the generator writes it.
24. `internal-tooling.mdmd.md` line 80\*: describes the stand-ins as current; the engine's document says they are deleted.
25. `cli-reference.mdmd.md`: calls itself a complete catalogue and has no stored-form or leave-out option, which the generator prints.
26. `boards.mdmd.md` line 70\*, "to be changed when the World Map is built": it was built on 2026-09-28. Line 21 puts the legend in help, which the vision's reading of 2026-10-23 refuses.

**The decisions log**

27. Line 3\*, "reviewed 2026-10-23", with entries to 2026-11-20; line 19 says the entries are in order of time, and they are not.
28. Lines 114\* and 146\*: the caller's door blue, the server's green. The guide says the reverse (fault line 14).
29. Line 42\*, links "auto-inferred" from language providers and outside knowledge graphs: undated, unmarked, and contradicted by line 53.
30. Line 113, 2D inside and 3D outside: never retired.
31. Line 151, the Membrane Map to take the Local Map's name: never closed.
32. Lines 48\* and 88, the graph "never a cache", beside the history's cache and its key (lines 615 to 661).
33. Stale sentences inside entries: line 53 (tree-sitter "next"); line 177 (four rules) against 247 (five); line 258 ("summed exactly") against 551; line 494 against 458 and 487; line 525 (an editor panel "expected to return").

**The Explorer design**

34. Line 3\*, "Current as of 2026-11-24", with changes of 11-27 and 11-29.
35. Line 77\*, a 2D click "opens its evidence": against line 173 (2026-11-05, a name reads) and line 149 (a click opens a directory).
36. Lines 115 and 265, a directory's Open, Close and More: against line 149, one chevron.
37. Lines 209\* and 213, Group Wrappers "Off by default": Skin since 2026-11-08 (line 201).
38. Line 217, a budget of 1,024: 2,048 since 2026-11-22 (line 215).
39. Line 62\*, the history's step panel "as tall as what the step says": compact since 2026-11-11 (line 261).
40. Line 155, "Cards keep their size, the default": files only since 2026-11-15 (line 161).
41. Line 129, the three looks "under review": the default since 2026-11-13 (line 153). Lines 131 and 133 likewise against 135 and 137.
42. Line 261, the Changed Files default "remains the owner's choice", in the same line as its default since 2026-11-15.
43. Line 127, grow or slot: "the composition not chosen is to be deleted ... and this paragraph replaced by the decision". Neither happened.
44. Lines 227, 229 and 281 describe the retired presets in the present tense.

**The design system**

45. `visual-foundations.mdmd.md`: the palette change of 2026-11-25 (line 113\*, four palettes) was not carried through. Line 124\* and four more passages still speak of three palettes and of two that were retired; lines 183 and 194 call a button's contrast broken where lines 120 and 280 say all pass; line 266 calls the cue and the directory colour too close where line 280 says they hold; lines 296\* and three more say a changed file is white where line 293\* says gold.
46. `design-system.mdmd.md` line 56\*, "one palette".
47. `interaction-and-accessibility.mdmd.md` line 474\*, the two Back buttons "do different jobs": the reversibility survey found them one mechanism.
48. The same file, line 122\*, a 3D click pins "on purpose (the owner's decision of 2026-11-02)": the proposal of 2026-11-20 says the agent chose it (fault line 3).
49. Both halves say they were checked against the code on 2026-11-18 and carry statuses to 11-29.
50. The open-close-pin proposal appears in neither half; line 112 of the interaction half defers to it as still to come.

**Memory**

51. `direction.md` line 127\*: "`.nvmrc` still names 22" stands beside its own correction; "a single main branch is what we'll use" stands with no note that a branch a day replaced it.
52. `direction.md` line 321\*, gravity 0.025 "now": 0.015 since 2026-11-25, some lines above it.
53. `direction.md`, about line 285: "Beyond the Hops: Everything" as the default; Next step since 2026-11-24.
54. `direction.md`, about line 178: "Arrival is at reading size, never scaled down"; the arrival of 2026-11-22 pulls back.
55. `direction.md` line 501\*: the gate's counts (about 2,030 unit cases), against about 4,100 at its line 7.
56. `direction.md`, about line 107: opens with five values, closes with six.
57. `direction.md`, "Open with the owner": holds three answered items against its own rule (the grey ball under Glow; Settle Hold; one press on the pinned bubble); about ten open questions stand elsewhere in the file and not in the list; two "small questions" it refers to are not among the small questions.
58. `direction.md` line 347\*, a palette "never carried by a link": your words were "by default, no". Line 527\* calls your decision of 2026-11-16 the root's (known to the root tonight).
59. `direction.md`, about line 400: "The package comes first as the delivery shape" leads a paragraph that ends with both surfaces.
60. `owner.md` line 3\*, "Current as of 2026-11-27", with entries of 11-29.
61. `owner.md` line 197\*, "one builder as the norm, and never for throughput", and lines 136 to 137 (linear, no branches), 203 (subagents that start subagents), 289 (the browser gate outside the lane), 393 (save Opus for reviews), 232 (after a compaction, re-read the summaries): each overtaken and unmarked.
62. `owner.md` lines 26, 50, 52 and 100 say in four ways not to ask again, unmarked beside the correction at line 51.
63. `owner.md` line 361 says of both forms of a card's backing mark that it is the default.
64. `ideas.md` line 3\*, "Current as of 2026-11-24", with an entry of 11-29. Line 148\*, "A page cannot run git": a reader of git in plain JavaScript existed by that evening. Lines 67, 94, 98, 113 and 120 hold things since decided, refused, built or retired.
65. `narrative.md` line 347\*, the heading "a store decided against", over a body in which a store becomes your lean. Line 207\*, a ceiling of three subagents, in the present tense. Lines 433 to 447, a table of the guide's rules in October's wordings.

**The work items**

66. `Work/README.md` line 101\*: the store's change "Not on this road", while the stored form is on `main`.
67. `tool-arrives-on-windows.md` line 146\*: a PowerShell path "until a Windows run confirms"; your own run of 2026-11-21 settled it (`readers-on-main.md` line 137). Line 26\*: history "Not in a page whatever is built", against its line 48. Line 26 and the board's line 81 call the engine "an exploration".
68. `stranger-follows-a-request.md` line 162\*: three missing edges that a test "cannot fail on"; they are in a ledger (`readers-on-main.md` line 97). Lines 46 and 58 give defaults as waiting or off that line 17 gives as promoted.
69. `explorer-holds-a-large-map.md` lines 28\* and 67\*, and `readers-on-main.md` line 26: a budget of 1,024; 2,048 at its line 25.
70. `readers-on-main.md` lines 20 and 200: three statements overtaken by its own later lines.
71. `showing-rehearsed.md` line 33\* assumes the package; you would rather open a page. `several-repositories-one-map.md` line 16 still turns on which comes first.
72. Three items say "Waiting on the owner. Nothing." and hold a question for you further down.

**Words that mean several things** (not stale, but worth one pass): "ghost" is used for four things, and strangers read it as a fault; amber means a returning connection, a directory hub, and connections not drawn; "Structure" and "Connections" each name things in both maps.

## Where an agent's ruling stands as, or was written as, your decision

The brief for this mining asked for these to be said plainly. [The reader of direction.md](current-direction.md) lists twenty-six rulings by a root that carry weight and that you are not shown to have confirmed; direction.md itself marks most of them "theirs to reverse". The ones that bear on a fault line:

- **The fifteen forks of the design system** stand by a root's rule that silence is consent (line 17).
- **"A 3D click pins"** is given as your decision in the design system; the proposal says the agent chose it (line 3).
- **"No meaning that exists only on hover"** is listed as yours in the proposal; it is the root's (line 2).
- **"One sign for one act"** was put to you as "Your own rule from the directory handle applies" when the rings' mend was proposed (the root's words, [2026-11-16][r1116]:1490); the phrase is first an agent's, of 2026-11-15 (as [the reader](period-2026-11-10-to-11-17.md) gives it).
- **"Strictly read-only"** in the documents of February 2026 was an agent's hardening of your "at least for now" (line 8).
- **A palette "never" carried by a link** is stronger than your "by default, no" (line 4).
- **Your decision of 2026-11-16 on links** was filed in direction.md as the root's ruling.
- **Six defaults promoted on 2026-11-24**, the 3D force values, wires hidden between unpinned neighbours, the ring's narrowing, the grid as the 2D default: built, standing, and by direction.md's own words not yet judged by you.
- **The World Map's deferral** rests on a root's recommendation of 2026-10-28 over your order of 2026-10-07 and 08.
- **The PowerShell rule and "home and away"** decide which wires one language draws; they rest on measurement and a root's ruling (line 6).
- **The clean-workspace rule** in the guide is an agent's amendment of your proposal of 2026-09-30; no answer of yours to the amendment was found (as [the reader](period-2026-09-26-to-10-03.md) gives it).

## What was read, and what was not

**Read whole by this agent:** the guide (as given in its brief); [the design philosophy][philosophy]; [Sharing in the record](../sharing-in-the-record.md); the archive's README; today's record to line 100; and fifteen of the readers' reports: the eight on the current documents and the seven on September 26 to November 29, 2026.

**Read in part by this agent:** the other ten reports. [The paired scenarios](scenarios-paired.md), all sections. The reports on January, February, and March and April 2026, and on December 10 to 19, 2025, from their first finding to their last. The reports on December 1 to 9 and on November 2025 (two), their pairs, returning questions and unlisted tensions, not their lists of single statements. The two reports on October 2025, their pairs only. For those last five, what the reader handed back in summary was also read.

**Not read by this agent, against its brief:** the four Memory documents whole. The brief asked for that. The context went to the twenty-five reports and to checking quotations at the source, and the four documents with the reports do not fit together. Each Memory document was read whole by a reader ([owner.md](current-owner-memory.md), [direction.md](current-direction.md), [the narrative and ideas.md](current-ideas-and-narrative.md)), and this agent searched them for particular lines. The same is true of the vision, the decisions log, the Explorer design, the design system, the architecture documents and the work items: read whole by a reader, searched by this agent.

**Searched only:** the records and transcripts, for the quotations used here (about 300 exact searches; the three that failed at first were found in the neighbouring record the reader had meant, and are cited there).

**What the readers read** is in the coverage table at the top of each report. In short: every message of yours in the maintained records from 2026-09-30 to tonight was read whole by a reader. In the raw transcripts of October 2025 to April 2026 the readers read your own sentences and skimmed pasted logs; messages that looked operational from their first line were often not read further. The agents' work notes were mostly not read.

**Not covered by anyone:**

- The Antigravity captures of November 2025, where the first visual explorer began.
- The harness exports beside the records, and every picture attached to a message.
- The session summaries, used only to find the way.
- The code. Where two documents disagree about what the product does today (the board's door colours; whether a contrast failure is mended), only the code can say.
- Whether each stale statement was already known to the root.
- The fault lines themselves were judged by one agent in one night. A line that surfaced twenty times was easy to see; one that surfaced twice in words this agent did not recognise as a pair may be missing.

**The readers' reports,** beside this file: [2025-10a](period-2025-10a.md), [2025-10b](period-2025-10b.md), [2025-11a](period-2025-11a.md), [2025-11b](period-2025-11b.md), [2025-12a](period-2025-12a.md), [2025-12b](period-2025-12b.md), [2026-01](period-2026-01.md), [2026-02](period-2026-02.md), [2026-03 and 04](period-2026-03-04.md), [2026-09-26 to 10-03](period-2026-09-26-to-10-03.md), [2026-10-05 to 10-15](period-2026-10-05-to-10-15.md), [2026-10-16 to 10-31](period-2026-10-16-to-10-31.md), [2026-11-01 to 11-08](period-2026-11-01-to-11-08.md), [2026-11-10 to 11-17](period-2026-11-10-to-11-17.md), [2026-11-18 to 11-19](period-2026-11-18-to-11-19.md), [2026-11-21 to 11-29](period-2026-11-21-to-11-29.md), [the paired scenarios](scenarios-paired.md), [the design system](current-design-system.md), [the Explorer design](current-explorer-design.md), [the decisions log](current-decisions-log.md), [the vision and architecture](current-vision-and-architecture.md), [the work items](current-work-items.md), [owner.md](current-owner-memory.md), [direction.md](current-direction.md), [ideas.md and the narrative](current-ideas-and-narrative.md).

[mined]: ../../../../10/2026-10-09/Research/owner-scenarios-mined.md
[philosophy]: ../../../../../../../.mdmd/layer-1/design-philosophy.mdmd.md
[engine]: ../../../../../../../.mdmd/layer-3/engine-and-hosts.mdmd.md
[cli]: ../../../../../../../.mdmd/layer-1/guides/cli-reference.mdmd.md
[ds-interaction]: ../../../../../../../.mdmd/layer-2/design-system/interaction-and-accessibility.mdmd.md
[m-direction]: ../../../../../../Memory/direction.md
[m-owner]: ../../../../../../Memory/owner.md
[w-board]: ../../../../../../Work/README.md
[w-large]: ../../../../../../Work/explorer-holds-a-large-map.md
[ocp]: ../../../2026-11-19/Probes/open-close-pin/README.md
[reversibility]: ../../../2026-11-19/Probes/reversibility/README.md
[t251016]: ../../../../../2025/10/2025-10-16/2025-10-16.md
[t251024]: ../../../../../2025/10/2025-10-24/2025-10-24.md
[t251025]: ../../../../../2025/10/2025-10-25/2025-10-25.md
[t251029]: ../../../../../2025/10/2025-10-29/2025-10-29.md
[t251031]: ../../../../../2025/10/2025-10-31/2025-10-31.md
[t251108]: ../../../../../2025/11/2025-11-08/2025-11-08.md
[t251110]: ../../../../../2025/11/2025-11-10/2025-11-10.md
[t251115]: ../../../../../2025/11/2025-11-15/2025-11-15.md
[t251124]: ../../../../../2025/11/2025-11-24/2025-11-24.md
[t251203]: ../../../../../2025/12/2025-12-03/2025-12-03.md
[t251205]: ../../../../../2025/12/2025-12-05/2025-12-05.md
[t251206a]: ../../../../../2025/12/2025-12-06/2025-12-06.1.md
[t251206b]: ../../../../../2025/12/2025-12-06/2025-12-06.2.md
[t251207b]: ../../../../../2025/12/2025-12-07/2025-12-07.2.md
[t251212]: ../../../../../2025/12/2025-12-12/2025-12-12.1.md
[t251214]: ../../../../../2025/12/2025-12-14/2025-12-14.1.md
[t251216]: ../../../../../2025/12/2025-12-16/2025-12-16.1.md
[t251217a]: ../../../../../2025/12/2025-12-17/2025-12-17.1.md
[t260116]: ../../../../01/2026-01-16/2026-01-16.1.md
[t260117]: ../../../../01/2026-01-17/2026-01-17.1.md
[t260128]: ../../../../01/2026-01-28/2026-01-28.1.md
[t260216]: ../../../../02/2026-02-16/2026-02-16.1.md
[t260217]: ../../../../02/2026-02-17/2026-02-17.1.md
[t260220]: ../../../../02/2026-02-20/2026-02-20.1.md
[t260223]: ../../../../02/2026-02-23/2026-02-23.1.md
[t260224]: ../../../../02/2026-02-24/2026-02-24.1.md
[t260323]: ../../../../03/2026-03-23/2026-03-23.1.md
[t260327]: ../../../../03/2026-03-27/2026-03-27.1.md
[t260328]: ../../../../03/2026-03-28/2026-03-28.1.md
[t260401]: ../../../../04/2026-04-01/2026-04-01.1.md
[t260926]: ../../../../09/2026-09-26/2026-09-26.1.md
[t260927]: ../../../../09/2026-09-27/2026-09-27.1.md
[r0930]: ../../../../09/2026-09-30/2026-09-30.2.record.md
[r1001]: ../../../../10/2026-10-01/2026-10-01.1.record.md
[r1002]: ../../../../10/2026-10-02/2026-10-02.1.record.md
[r1003a]: ../../../../10/2026-10-03/2026-10-03.1.record.md
[r1003b]: ../../../../10/2026-10-03/2026-10-03.2.record.md
[r1005]: ../../../../10/2026-10-05/2026-10-05.1.record.md
[r1006]: ../../../../10/2026-10-06/2026-10-06.1.record.md
[r1008]: ../../../../10/2026-10-08/2026-10-08.1.record.md
[r1009]: ../../../../10/2026-10-09/2026-10-09.1.record.md
[r1012]: ../../../../10/2026-10-12/2026-10-12.1.record.md
[r1013]: ../../../../10/2026-10-13/2026-10-13.1.record.md
[r1014]: ../../../../10/2026-10-14/2026-10-14.1.record.md
[r1015]: ../../../../10/2026-10-15/2026-10-15.1.record.md
[r1016]: ../../../../10/2026-10-16/2026-10-16.1.record.md
[r1017]: ../../../../10/2026-10-17/2026-10-17.1.record.md
[r1019]: ../../../../10/2026-10-19/2026-10-19.1.record.md
[r1021]: ../../../../10/2026-10-21/2026-10-21.1.record.md
[r1024]: ../../../../10/2026-10-24/2026-10-24.1.record.md
[r1027]: ../../../../10/2026-10-27/2026-10-27.1.record.md
[r1028]: ../../../../10/2026-10-28/2026-10-28.1.record.md
[r1029]: ../../../../10/2026-10-29/2026-10-29.1.record.md
[r1030]: ../../../../10/2026-10-30/2026-10-30.1.record.md
[r1031]: ../../../../10/2026-10-31/2026-10-31.1.record.md
[r1101]: ../../../2026-11-01/2026-11-01.1.record.md
[r1102]: ../../../2026-11-02/2026-11-02.1.record.md
[r1103]: ../../../2026-11-03/2026-11-03.1.record.md
[r1105]: ../../../2026-11-05/2026-11-05.1.record.md
[r1107]: ../../../2026-11-07/2026-11-07.1.record.md
[r1108]: ../../../2026-11-08/2026-11-08.1.record.md
[r1112]: ../../../2026-11-12/2026-11-12.1.record.md
[r1113]: ../../../2026-11-13/2026-11-13.1.record.md
[r1115]: ../../../2026-11-15/2026-11-15.1.record.md
[r1116]: ../../../2026-11-16/2026-11-16.1.record.md
[r1117]: ../../../2026-11-17/2026-11-17.1.record.md
[r1118]: ../../../2026-11-18/2026-11-18.1.record.md
[r1119]: ../../../2026-11-19/2026-11-19.1.record.md
[r1121]: ../../../2026-11-21/2026-11-21.1.record.md
[r1122]: ../../../2026-11-22/2026-11-22.1.record.md
[r1123]: ../../../2026-11-23/2026-11-23.1.record.md
[r1124]: ../../../2026-11-24/2026-11-24.1.record.md
[r1125]: ../../../2026-11-25/2026-11-25.1.record.md
[r1127]: ../../../2026-11-27/2026-11-27.1.record.md
[r1129]: ../../2026-11-29.1.record.md
