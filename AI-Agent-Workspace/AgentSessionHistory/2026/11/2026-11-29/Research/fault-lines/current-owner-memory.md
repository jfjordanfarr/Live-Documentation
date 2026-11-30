# Fault lines inside the owner's memory document (`AI-Agent-Workspace/Memory/owner.md`), against the guide and the philosophy

A reader's report of the 2026-11-29 dev day, historical, made for the fault-lines map. It reads a current document for where it pulls against itself.

Every quotation of the owner here is as `owner.md` (or the guide, or the philosophy) gives it; none was checked against the day records. Where `owner.md` puts the root's reading beside the owner's words, the root's words are labelled as the root's. Lines cite `AI-Agent-Workspace/Memory/owner.md` unless another file is named; most entries are one long line, so the line is the entry's.

## Coverage

| Source | How read |
| --- | --- |
| `AGENTS.md` | Read whole (85 lines). |
| `.mdmd/layer-1/design-philosophy.mdmd.md` | Read whole (160 lines). |
| `AI-Agent-Workspace/Memory/owner.md` | Read whole, lines 1 to 465, in sixteen ranges, as the working copy stood on the night of 2026-11-29. |
| `AI-Agent-Workspace/Memory/direction.md` | Searched only: one `grep -n` for "leaves the machine", "every mess is", "shot in our own foot" (to place two quotations the philosophy gives). |

## A. Pairs of standing preferences that pull against each other

**A1. Almost no words of ours, against our guarantees on screen at every long wait.**
- Line 352 (2026-10-30): "We should strive heavily to avoid _text authored by us onscreen_." Said again 2026-11-16: "I still strongly strongly strongly continue to urge to minimize visibile words that come from _us_ (Live Documentation/the developer)."
- Line 31 (2026-11-21): "Whenever the user is doing something in their browser window with Live Documentation which would be expected to take a good amount of time to complete, the text shown as it's doing that work should be the text of our security guarantees." Line 35 (2026-11-22), of four more places (before the folder prompt, the blank first screen, before saving or sharing, on opening someone else's file): "The four additional places you described for security guarantee messages, I think, are wise."
- Why not both in full: the owner calls the guarantee text an exception ("_rare_ **RAAAAARE**", line 31), but every long wait plus four standing moments makes our own words a regular sight. How many exceptions the rule can hold is not settled.

**A2. Never hide the ugly shape, against hiding what is not salient.**
- Line 344 (2026-10-01): "I'm open to ways to reduce that mess which don't lie to the user, but I'm not open to having the user open the shape of their software and believe it's all fine and dandy when it's not." And of 82 wires: "maybe stuck with 82 wires eh?"
- Line 409 (2026-11-25): "I think a lot more of our work in making 3D readable has to do with hiding things that are no longer salient -- I think occlusion and fading and dimming are the tools of the day over in 3D." With: "Our software must do its damndest to make it so the user sees what is _true_ and what is _salient_ as best as is programmatically possible."
- Why not both: what counts as "no longer salient" is the product's judgment, and anything it lets fade is a piece of the shape the person does not see. The owner's own answer of 2026-10-01 (pinning: "It's called symbol pinning!") puts the subset in the person's hands. The 2026-11-25 wording leaves it to the program.

**A3. Discovery as the default, against a hidden main body that "annoys the heck out of me".**
- Line 414 (2026-10-31): the mistake may be that "the whole universe is shown -- always", and "discovery should be the default mode of interaction."
- Line 411 (2026-11-22), of this repository opening in 3D with its largest group as one veiled bubble: "Oh man I know that annoys the heck out of me." And of veiling the smallest groups instead: "Hey if we can remediate and make the picture even more truthful I am stoked!"
- Why not both: showing little at first means veiling something, and the 2026-11-22 words treat veiling the main body as less truthful. Which things stay hidden at the start is the open question, and the owner's two statements point different ways.

**A4. Let people configure, against software that a typical person uses as it comes.**
- Line 337 (2026-10-01): "don't be scared to let folks customize/configure easily..." Line 338 (2026-10-13): "some way to perform those little advanced slider/knob tweaks which actually _drive_ those presets". Line 392 (2026-11-24): "There are SO MANY KNOBS AND DROPDOWNS TO PERMUTE!!!"
- Line 352 (2026-10-30): "The software should be as intuitive to use as Microsoft Teams." Line 392 (2026-11-24, same entry as the knobs): "Every little bit of text we don't have to write is a big big big big win." Line 87 (2026-11-16), of a light or dark toggle: "Might not need to be overthought? I'm not sure."
- Why not both: every knob is a control and usually a label, and a non-software person facing a Tuning panel is the opposite of the Teams standard. The owner names this tension and wants it felt: line 337, "feel that difficult tension when you're designing -- the opposing forces of 'simplicity/elegance/unification' and 'purpose-built/right-sized/use-case-scoped/no-perfect-sauce-only-perfect-sauces'."

**A5. Breadth, so as not to make one's own case look pristine, against tuning the look on this repository.**
- Line 26 (2026-11-21): "It is not in my best interest to make only my use case look pristine and then look in disbelief at others who somehow can't get the same level of quality out of the software."
- Line 44 (2026-11-19): "Making our own software look aesthetically pleasing to itself will pay higher dividends than chasing refinements on the estate sample at the possible expense of good aesthetics on the non-sample codebases." Line 319 (2026-10-15): "One valid answer might be: 'Because it's our repo, and we know the shape of our repo' (meaning: subject of the oracle is own repo)."
- Why not both: effort spent on the look of one chosen repository is effort not spent on breadth. Doubt: line 44 gives a reason that softens this (the work estate is "similarly hairy to our software"), and line 26 is about readers more than looks.

**A6. Nothing leaves the machine, against a hosted copy and a hosted team map.**
- Line 453 (2025-12-14): "Tests proving that Live Documentation cannot and will not ever access the internet." Line 34 (2026-11-21): "I definitely don't like the idea that re-launching Live Documentation _like an app_ actually causes it to reach out to a URL."
- Line 24 (2026-11-21): "downloading an HTML file off of the Live Documentation hosted github pages site". Line 32 (2026-11-21): "the case of hosting, say, a team static site, where no interaction with the live directories is expected at all". Line 39 (2026-11-21), in a code span because it names a chatbot hand-off: `(P.S., we do have good AI-friendly downloadable bundles of markdown files from the browser page, though, for folks who want to paste or attach to their chatbot of choice; that remains a good thing)`
- Why not both: a team's hosted map is a copy the reader does not hold, served from a site, which the "It is yours" value ("a copy you hold") does not describe. Doubt: the downloaded file does run locally, and a hosted map may never touch the network beyond its own site. The pull is between "local-first" and "shared".

**A7. The owner picks to taste, against the root deciding as a designer.**
- Line 90 (2026-10-17), in a code span for its escaped quotes: `I 100% agree with \"pictures decide\" (or more generally, \"let the user decide to taste after presenting a few options\", where \"user\" is developer, me, in this case).` (The root's reading in that entry: "a recommendation alone does not close a question of taste.")
- Line 102 (2026-11-15): "you currently have a tad bit more of a designer's eye than I now do." And: "I want you to exercise a little more design freedom to ensure that the layout results are maximally understandable and aesthetically pleasing." Line 392 (2026-11-24): "I would hope that, as you go, you change certain settings defaults (i.e. defaults in the Tuning panel) when you find defaults which are demonstrably and unambiguously superior to the current defaults." Line 104 (2026-11-12): "Yeah I honestly need the eye and mind of a designer on this. I don't know the best answer here."
- Why not both: whether a default of taste is set by the owner choosing between pictures or by the root ("no longer hold an ordinary visual call for their yes", the root's reading at line 102) changes who decides. The guide's line, "In a disagreement about a picture the owner's eye decides" (`AGENTS.md:29`), stands beside the owner saying the root's eye is now better.

**A8. Ask me freely, against too many questions to keep up with.**
- Line 68 (2026-09-26): "I want you to always feel free to stop and ask me questions rather than make assumptions." Line 111 (2026-10-09): "I'm probably a little more chatty than your average user these days." Line 51 (2026-11-23 correction): "But questions themselves are not problems."
- Line 51 (2026-11-22): "The details of this precise ask have unfortunately been lost to me in the shuffle of trying to keep up with questions." Line 26 (2026-11-21): "And I keep not answering because it strikes me as beside-the-point." Line 61 (2026-11-21): "I suspect I've accumulated quite a few decisions/questions that were raised for me and have failed to answer them or allowed defaults (your educated choices) to take effect."
- Why not both: there is a limit to how many questions they can take in. The record shows it being passed, and their correction of 2026-11-23 blames the harness's interface, not the number of questions.

**A9. A default that took effect is not an answer, against "what they do not mention stands".**
- Line 61 (2026-11-21): "my lack of replies yesterday has left the trajectory steering a little bit askew."
- Line 62 (2026-10-16): the rule "a recommendation they pass over in such a reply stands, and the agent proceeds on it" is the root's reading of a reply quoting only "Agreed. One lens.", "Agreed 100%.", "Sounds reasonable. No big opinion from me on this.", "Sounds good".
- Why not both: the agent proceeds on silence (line 62), and the owner later finds that proceeding on silence steered things askew (line 61). The document reconciles the two in the root's words at line 61 ("it does not make silence over a long list an answer"), not in the owner's.

**A10. Parallel builders, against slowing down. Both said the same day.**
- Line 67 (2026-11-19): "We are in the age of parallel builders. You are smart enough to resolve some merge conflicts and manage a fleet of builders." Line 195 (2026-11-18): "You're free, if you feel it wise, to send off many many builders on tasks that you wish done."
- Line 194 (2026-11-19): "Don't be afraid to slow down so you don't have to juggle too many builders at once." Line 197 (2026-11-06): "Do the correct thing, even if it requires moving slowly."
- Why not both: a fleet and careful review of every handback compete for the same root. The guide settles it by "what the root can brief, review and merge well" (`AGENTS.md:44`), which is the root's wording.

**A11. Proving takes as long as it takes, against iteration speed.**
- Line 298 (2026-10-15): "It is 0% a problem if it takes a while to prove the correctness or improve our confidence in our commits." Line 289 (2026-09-30): "Locally, I would sincerely appreciate exercise of the fullest suite possible".
- Line 297 (2026-11-05): "Gate takes an hour now, huh? Hmm, that's actually a big increase." Line 291 (2026-11-17): "Whatever the system reliably tolerates. I'm just looking to get our iteration speed up."
- Why not both: the fullest suite and a gate that comes back inside the hour pull against each other once the suite passes the hour. The owner's own bridge is the prompt cache (line 297: "if the prompt cache were hot longer than an hour, I'd have no problem with the gate taking an hour").

**A12. A red test is welcome pressure and no date buys a shortcut, against reaching the day's goal with a test left red.**
- Line 296 (2026-11-12): "I personally like that this keeps going red because it literally makes the perf a red-hot sticking point." And: "I just don't want to see that urgency of bad perf going away". Line 67 (2026-11-19): "But I don't want to compromise on quality in the slightest."
- Line 322 (2026-11-23): "We need to get to main. That was the goal of the day. We need to get to main. If that means leaving the test, okay." Line 304 (2026-11-27): "if it harms us for a long time we could probably design our tests to be a little more resilient to these things and perhaps use alternative _fixt_ures for things which keep failing". Line 67 (2026-11-18, the night before): builders not held to browser cases that fail for time, "then we can clean up after".
- Why not both: a named goal for the day turned a known red into something to carry rather than to mend. Moving a case to a fixture takes away exactly the pressure line 296 values.

**A13. Build it when needed, against the durable whole (doubtful: scope against depth).** Line 150 (2026-10-09): "let's avoid building that feature until we need it." Line 155 (2026-10-16): "What is the right final shape? Build that, and then commit it." They place a feature's edge differently.

**A14. Who does design work: the root itself, or a focused subagent.**
- Line 202 (2026-09-28): "Rather than spinning up a subagent, can you maybe work on this yourself?" Their reason: "my only guess is that they lacked sufficient familiarity with my user intents and the overall vision."
- Line 99 (2026-11-25): "For B and C, I'd like to get your take please. (Or a subagent's take whose context window is highly focused on the software from a user experience perspective)". Line 193 (2026-11-18): builders, not the root, write the code.
- Why not both: the document flags this itself at line 202 ("In tension, not resolved here"). Design built from the owner's words, and design handed to a context that does not hold them, cannot both be the rule.

**A15. Opus trusted as builder, against Opus as bloat (doubtful: "Both" has no stated referent).** Line 193 (2026-11-18): "simple application code (and often, _tests_) from Opus 5.5 High are arguably more trustworthy". Line 393 (2026-11-24): "Both are relentlessly diligent to total completion of their task, but tend to cause overall bloat/increase in codebase size rather than shrinking it".

**A16. Require less of the user, against never doing what the user did not ask. These sit in one entry.**
- Line 458 (2026-11-02): "What if we required less of the end user than that? Can we? How?"
- Same line: "are we confident that doing something the user didn't ask for, silently, should be our default?" and "I'm not so cool with this." Line 28 (2026-11-21), of leaving out what git tracks: "The user will likely need to make that decision themselves."
- Why not both: a default worked out from the data is something the user did not ask for. The less the user is asked, the more the tool decides without being told.

**A17. Read everything into context, against bloating the root's context.**
- Line 230 (2026-11-12): "You have a full million." Line 311 (2026-09-29): "it is my sincere hope that our software is a reliable panopticon of itself."
- Line 260 (2026-11-18): "I'm not confident that will need to be something done all the time, and might quickly bloat the context of the Root Agent unnecessarily." Line 312 (2026-10-09): "I already feel like the Fable/Astra era is producing _waaaaaay_ more committed artifacts in the AI-Agent-Workspace directory than the preceding Github Copilot era."
- Why not both: a complete record and a lean context and repository are traded against each other. The document's own reconciliation for the second pair is the root's: "pictures are taken when a change needs looking at" (line 312).

**A18. Fixed sides, against a mirror pressed "all the time".**
- Line 430 (2025-12-03): "However you want to color code that... is A-okay by me, but stick to it".
- Line 427 (2026-11-22): "I could imagine swapping all the time." Line 407 (2026-11-27): "it's still pretty monstrously difficult to truly stay oriented in the 2D-3D switch in either direction for most reasonably complex scenes".
- Why not both: the document says the side was given up and the colour kept (line 427, the root's reading). But every switch that redraws the picture (mirror, 2D and 3D) costs bearings, which line 375 calls foundational.

**A19. The command line has no use for an agent, against "Both need everything we give".**
- Line 39 (2026-11-21): "Both need everything we give. They just enjoy it in different formats." The same entry keeps "Their words of 2026-10-03 stand beside it: an agent with the repository open had "no need for it whatsoever"".
- Why not both: the document keeps the two side by side without saying the earlier one is replaced. Its bridge is the root's sentence: "the command line earns its place by what reading files does not give cheaply."

## B. Superseded or corrected entries

**Marked in the document:**
- Line 51: "one that stands by root's recommendation is not put again" is struck through and corrected (2026-11-23).
- Line 74: "No grilling needed" (2026-09-27) is replaced by the 2026-10-01 qualification and the 2026-10-08 request.
- Line 89: the judgment of the root's eye (2026-11-08) is replaced by line 103 (2026-11-12).
- Line 121: the low-chatter constraint is retired (2026-11-03). Line 462 records the withdrawal.
- Line 160: "code like clay" gives way to "precise, careful, attentive to the overall structure that has emerged" (2026-10-19).
- Line 177: the thousand-line heuristic of 2026-10-08 is superseded (2026-10-14).
- Line 218 is superseded by line 217 (keep-warm timer to harness defaults, 2026-11-22).
- Line 260: the leave to improve the guide in idle time is narrowed the same night.
- Line 271: older mentions of port 8900 give way to line 273. Lines 86, 88 and 125 still name 8900 in the text, each with a parenthesis.
- Line 280 ("One `main` branch") is replaced by line 279 (a branch per dev day).
- Line 282: the owner's lean toward "squashing and rebasing" (2026-11-20) is answered the next day by line 279, "without squashing or rebasing".
- Line 292 (Playwright serialized, 2026-10-19) is replaced by line 291 (2026-11-17).
- Line 311 is qualified by line 312.
- Line 353 is replaced in part by line 352.
- Line 363's purple glow for tests (2026-11-24) is replaced by line 362 (2026-11-25), which is itself partly replaced by line 361 (2026-11-27).
- Line 371 revises their own choice of 2026-11-13 (Flow as the default) and their wish of October 14.
- Line 408 replaces line 412's "1 turns out to be the better default in its current form" (2026-11-07).
- Line 430: the left-to-right law is replaced at the outer scale by line 425.
- Line 454: "The delivery shape is undecided" is corrected, since they chose two days later.
- Line 455: out of date since 2026-10-12.

**Not marked, and looking superseded:**
- Lines 136 to 137 (2026-09-30, 2026-10-09): "I have been working this repo very linearly" and "(you'll see the only branching ever to occur in our git is due to dependabot merges)". Line 279 (2026-11-21) brings in a branch per dev day. Line 279 marks only line 280 as replaced.
- Line 197 (2026-11-06), heading "Roots and builders, one builder as the norm, and never for throughput", and line 195's root text "beside the standing norm of one builder at a time that follows". Line 67 (2026-11-19, "the age of parallel builders") and `AGENTS.md:44` move past them. Neither entry is marked.
- Line 203 (2026-09-29): "Naming none and letting the subagent get inspired to itself spawn subagents is better than anything I can offer." Line 198 (2026-11-08): "No further hierarchy of subagents is permitted at this time."
- Line 386 (2025-11-24, "a visual grammar fixed early"): "The map of the software is the map of the software" (the map is not responsive). Against it: line 118 (2026-11-15) "I had instructed that the semantic zoom system in the 2D local map be breakpoint-driven", and line 397's names taking freed room as the map zooms. Doubt: "responsive" may mean the screen size only, not zoom.
- Line 289 (2026-09-30, the root's how-to): "Use `npm run safe:commit -- --e2e` locally". The guide now sends the browser stage through the lane (`AGENTS.md:52`, `AGENTS.md:82`).
- Line 206 (2026-10-16): "Opus 5.5 on High or XHigh is a phenomenal workhorse". Line 393 (2026-11-24): "Save Opus for targeted high-leverage reviews or design checks rather than heavy build loops" (the root's reading, from a Gemini session under a quota).
- Line 184 (2026-11-20): "only one root agent at a time ever". Line 323 (2026-11-23): "There might be another agent today who picks up the record. Let's leave it open." Line 219 (2026-10-03) had two sessions at once.

## C. Preferences the owner hedged

- Line 19 (2026-11-12), of the World Map: "it maaaaaaaaybe is a different product".
- Line 25 (2026-11-21): "Maybe this is naive of me".
- Line 29 (2026-11-21), the binary stored form: "Yeah looks like this will have to be our lean." And: "I personally lean towards the \"copy of itself\" for portability purposes" (as given, with the escapes).
- Line 30 (2026-11-21): "That will be a while from now".
- Line 52 (2026-11-22): "I'm not confident I have a big opinion on this one just yet." And: "Hahaha crap can I punt?"
- Line 87 (2026-11-16): "Might not need to be overthought? I'm not sure."
- Line 104 (2026-11-12): "I don't know the best answer here."
- Line 150 (2026-10-09): "Let's decide whether we need 'trimming' when it becomes a problem for us."
- Line 178 (2026-10-22): "Skip for now"; of the docstring rule, "I do think it's plausible that leaving that judgment up to us may serve us better".
- Line 183 (2026-11-22): "But for now, I don't think I can do better than that." And from 2026-11-21: "If you think this request is silly ... please voice that too."
- Line 184 (2026-11-21), the work items: "It'll do for now. Not madly in love with it". And: "Whether or not it should be as simple as markdown files is not yet clear to me."
- Line 195 (2026-11-18): "If you've got wishlist items you want to hit, feel free to hit 'em."
- Line 282 (2026-11-20): "it is plausibly now in our best interest to start having things like squashing and rebasing" (reversed the next day).
- Line 304 (2026-11-27): "Not certain that's the case for today's tests".
- Line 329 (2026-11-15): "I don't want to wholly rule out the possibility".
- Line 361 (2026-11-27): "I'm not 100% sure I love the green-to-purple or purple-to-green card backing".
- Line 371 (2026-11-22): "I'm not 100% sure yet but I _feel_ like that toggle in 3D is somehow related to the disabling of Flow in 2D."
- Line 396 (2026-11-05): "I could be incorrect, but that's what I'm guessing will look nicer".
- Line 408 (2026-11-27): "That's my opinion at least. I could very well be wrong."
- Line 416 (2026-10-31): "I'm not 100% confident that it will perform well"; "That's just an idea on my part".
- Line 428 (2026-11-22): "_miiiiiight_ work as a transition? It's risky in terms of visual continuity".
- Line 433 (2026-09-28): "I'm open to pushback on that."
- Line 440 (2026-11-22): "when the weather is actually warm out in open-source-software-contribution-land, I'll be open to it".
- Line 446 (2026-10-03): "I don't know"; "concretizing terms hasn't _yet_ borne more value than cost".
- Line 447 (2026-10-01): "I don't feel fully settled on this."
- Line 454 (2026-10-08): "Man I am so uncertain as to what the right move would be on that."
- Line 455 (2026-10-09): "I feel like the transition semantics remain elusive."
- Line 456 (2026-10-22): "I personally wouldn't but I'm open to being convinced otherwise."
- Line 458 (2026-11-02), a special look for a declared entry: "maaaaybe ... a nice-to-have".

## D. Where `owner.md` and the guide or the philosophy disagree today

**D1. Markdown as canonical, against a binary stored form.** `AGENTS.md:7`: "Markdown is canonical; the Explorer and CLI are peers rendering the facts the Live Docs carry." `AGENTS.md:58`: "Everything the Explorer or CLI shows must be derivable from the Live Docs." In `owner.md`, line 29 (2026-11-21) has the owner on the stored form: "Agreed. Yeah looks like this will have to be our lean." Line 72 calls it, in the root's words, "the store that replaces Markdown". `AGENTS.md:78` already speaks of "the stored form". My guess: the guide's opening is stale, or describes a passing stage it does not name.

**D2. "One way of doing each thing", against "at least two ways to do anything".** `AGENTS.md:19` and `.mdmd/layer-1/design-philosophy.mdmd.md:55`: "One source of facts, one engine, one way of doing each thing". Line 380 (2026-09-29): "expect there to almost always be _at least two_ ways to do anything in the program". The philosophy quotes that sentence under its fourth value (`.mdmd/layer-1/design-philosophy.mdmd.md:48`) and so carries both. The owner's own simplicity quotation is about implementations (line 36: "wherever you see yourself reaching for two implementations to maintain for the same problem"). My guess: the guide's "one way of doing each thing" overstates the owner, and could be read as forbidding the second way they asked for.

**D3. "Never the relevant boosted".** `.mdmd/layer-1/design-philosophy.mdmd.md:22`: "The irrelevant faded, never the relevant boosted." `AGENTS.md:67`: "Fade the irrelevant rather than boosting the relevant." Line 365, the root's correction dated 2026-11-16: `"Never highlight the relevant" is stronger than anything they said: they have asked for a glow on pinned things and on a commit's changed files. The rule is a default, fade first, and not a ban on a glow they ask for.` Add line 364 (2026-11-17, "don't be afraid of quiet or loud") and line 394 ("a semantic visual indicator for change to attract the eye"). My guess: the philosophy's "never" is stale against `owner.md`'s own correction. The guide's "rather than" fits better.

**D4. Meanings kept across scales, against the side law dropped at the outer scale.** `AGENTS.md:68`: "Keep these meanings across scales." Line 425 (2026-09-28): "We're opening ourselves up to 3D specifically because we think that there is insufficient ordinal space to appropriately show dependency shapes honestly", with the root's "At the outer scale the left-to-right law is dropped", and line 430. My guess: the guide may mean the colours only. As written, it says the sides too.

**D5. Parallel builders as the rule, against one builder as the norm.** `AGENTS.md:44`: "Builders run in parallel wherever the work divides into pieces that own different files". `owner.md` line 197 heading: "one builder as the norm, and never for throughput". Line 195 (root's text): "beside the standing norm of one builder at a time that follows". My guess: `owner.md` is stale and unmarked.

**D6. After a compaction.** `AGENTS.md:38`: "Resume the same record from its resumption notes and the source turns the task needs." Line 232 (2026-10-14), the owner: "make sure to re-read the summary files from September and October (chat summary files) just so you get a better remembrance of the trajectory/narrative of this workspace". The root's rule there: "after a mid-session compaction, or whenever they ask, the whole run of September and October summaries, oldest to newest, restores the trajectory." My guess: the guide changed and the entry was not marked, or the entry still holds and the guide dropped it.

**D7. How the browser gate is run.** Line 289: "Use `npm run safe:commit -- --e2e` locally". `AGENTS.md:82`: the browser stage goes "through the lane", and `safe:commit -- --e2e` "runs the same suite outside the lane". My guess: `owner.md` is stale (it is the root's how-to, not the owner's words).

**D8. Opus as the builder.** `AGENTS.md:49` makes "Opus 5.5 High (or extra-high; never max)" the Anthropic builder. Line 393: "Save Opus for targeted high-leverage reviews or design checks rather than heavy build loops." My guess: line 393 belongs to one Gemini-rooted day's quota and is unmarked as such.

**D9. No date buys a shortcut, against the goal of the day.** `.mdmd/layer-1/design-philosophy.mdmd.md:67`: "No date buys a shortcut, the first showing included." `AGENTS.md:44`: "never by a date". Line 322 (2026-11-23): "We need to get to main. That was the goal of the day." My guess: neither is stale. This is a real fault line (see A12).

**D10. A guide of forever-true things, against a guide matched to the models of the day.** Line 261 (2026-10-03): "'forever-true, always-relevant'". Line 262 (2025-10-16): "things which will be forever true". Against these: `AGENTS.md:3`, "matched to the models in use", and its table of named model versions (`AGENTS.md:46` to `AGENTS.md:50`). Line 263 flags this itself ("In tension, not resolved here"). Line 120 says the teaching rule in the guide is written "naming no model", while the guide now names models elsewhere.

**D11. Screenshots after every change, against pictures only when needed.** `AGENTS.md:70`: "After an Explorer change, build it, use it, and judge screenshots and motion; save named evidence". Line 312 (the root's reading of 2026-10-09): "pictures are taken when a change needs looking at, not as a matter of course." My guess: a mild difference of emphasis. The guide reads as a matter of course.

**D12. Rules in the guide with no owner entry behind them in `owner.md`.** I read the whole file and saw none for:
- "no two names may differ by case alone" (`AGENTS.md:74`)
- "block only genuine framework or builtin names" (`AGENTS.md:62`)
- resolving a Live Doc merge conflict "conflict by conflict" (`AGENTS.md:59`)
- the browser lane's five-minute hold (`AGENTS.md:52`)

For "propose the close yourself" (`AGENTS.md:38`), line 142 says this is the root's reading, "not their words". These may rest on direction.md or the records, which I did not read.

## E. What the owner says about their own changes of mind, mistakes and waffling

- Line 454 (2026-10-08): "You almost certainly saw me waffling on what the right delivery shape of the software should be over and over throughout time. After enough waffling I can admit to myself that I am going to need additional information and advice to make that decision concretely. What has been constant are my hopes for maximum security, portability, shareability, etc. All of that stays. But how one maximizes these things has taken on rather radically different forms."
- Line 61 (2026-11-21): "I want you to see how much churn occurs in these questions, with new findings superseding old ones often." And: "Much remains to be done and much uncertainty still remains on the horizon. That uncertainty is not a bad thing -- it's just the possibility space remaining open to us."
- Line 75 (2026-10-09): "I have probably described an ungodly number of use case scenarios, some likely later invalidated."
- Line 73 (2026-10-01): "Yes, I'm imparting some human preference here but I'm also discovering just as much as dictating."
- Line 86 (2026-11-13): "I will unfortunately come up with many many bad visual design ideas." And: "I did indeed ask that zooming never changes a card's box, but as you say, this case of adding or removing text is somewhere that this rule should be bent."
- Line 361 (2026-11-27): "I know that my hope for what can be intuited at a glance is sometimes misguided".
- Line 362 (2026-11-25): "Dang, I probably should have let tests take on that green color" (the document records it as reversing their own colour within a day).
- Line 34 (2026-11-21): "I was definitely mistaken in my mental model of what was going on with those PWAs." And: "It's clear to me that I still have tradeoffs to reason about and grapple with."
- Line 41 (2026-11-21): "Very fair, and I shouldn't have phrased that so aggressively."
- Line 213 (2026-10-22): "Oh my gosh I think I just got totally carried away by that point 6, which gives the appearance of totally undermining point 2. Okay so sorry."
- Line 79 (2026-10-05, the document's paraphrase with the owner's words inside): "I could very well be put right in my place as plainly wrong". And: "So long as what you say proves out in practice, I have totally come around to your side of this argument."
- Line 82 (2026-09-27), of imported certainty: "So much certainty going in. Hmm..."
- Line 26 (2026-11-21), a refusal to answer as a method: "I feel that if I allow this to be too specified, I will allow for early victory celebration well before we've achieved what we've set out to do."
- Line 183 (2026-11-22): "Something will show itself later, and we'll deal with it when it happens."
- Line 407 (2026-11-27, the root's text): the owner's memory of the old 3D rings differs from the record ("the record has it otherwise"). The root treats "the confusion they remember" as real and as the thing to design against.

**How an agent is told to weigh old words against new.**
- Line 3 (header, the root's): "when a stance replaces an older one, put the new first and mark the old as replaced, never deleting it."
- Line 82: "Old material is dated history or an open question, never a current decision, unless they re-affirm it."
- Line 254: "a newer decision supersedes an older conflicting one, but competing exploratory suggestions are not automatically decisions."
- Line 86 (the root's): "take a visual proposal of theirs as a hypothesis to try, and a past sentence of theirs about a picture as evidence, weighed against what they say on seeing it."
- Line 462: Copilot-era items are "dated history" unless re-affirmed.
- `AGENTS.md:9`: "Newer owner instructions supersede older ones. Historical certainty is evidence of what was said, not automatically a current decision."

## F. Other things that do not cohere

1. **The header's date.** Line 3 says "Current as of 2026-11-27", but lines 256 and 442 hold entries of 2026-11-29.
2. **One quotation in two wordings.**
   - `.mdmd/layer-1/design-philosophy.mdmd.md:66` gives, undated: "It is only us in this repo. Every mess is our mess and every shortcut is a shot in our own foot."
   - `owner.md` line 137 gives, dated 2025-12-07: "It's only us in this repo. Every mess is our mess, made by us".

   Doubt: these may be two separate statements. The philosophy gives no source for its wording.
3. **"Epic item" moves between meanings.**
   - Line 363 (2026-11-24): "a card backed with a purple glow is reminiscent of video game visual cues for 'Epic Item' -- things which are test-backed are often of greater importance".
   - Line 361 (2026-11-27): "A file which has **two other files** backing it is very very justified to exist." It continues: `Such files are probably more like \"epic items\" in a video game.`
   - Line 407 (the root's) ties it to being vouched for: "the same thought as "epic items"".

   The sign moved from "test-backed" to "doubly backed".
4. **Line 361 contradicts itself about which form is the default.** It first says "So C is the look", with the two-ring form "beside it as a trial for their eye". It then says "so the two-ring choice is kept: the default for reading at a glance, the other for a palette they would sit in". It is not clear which form is the default (root's text throughout).
5. **Rules against asking twice still stand beside the correction.** Line 51's correction says to "bring unanswered prior questions back up freely rather than retiring them after one ask". These still stand unmarked beside it:
   - Line 26: "Never ask it again"
   - Line 50: "the question "spend freely or slower?" is not put to them again"
   - Line 52: "A punted question is asked again only when something new bears on it"
   - Line 100: "a list of small questions gone unanswered is a sign to look for the decision under them, not to ask again"

   All four are the root's words. They can be read as narrower cases, but none is marked against the correction.
6. **Old "visual grammar fixed early" entries stand as current rules without reaffirmation** (lines 386 to 388, 430, 445; 2025 to 2026-01), though line 82 says such material is "never a current decision, unless they re-affirm it".
7. **Two tensions the document names itself and leaves open:** line 202 (who builds design) and line 263 (a forever-true guide against cuts revisited per model).
8. **The root may write no code, against the root building visual work itself.** Line 102 (the root's reading): "design as a designer would, build it as the preview shows". Line 193: "the Root Agent should not typically be writing or debugging permanent project code". The document does not say which governs when the design is code.

## Not covered

- I did not check any quotation against its day record, as instructed. Dates and lines are as `owner.md` gives them.
- I did not read `direction.md`, `ideas.md` or the narrative; I searched direction.md once. Entries that defer their words to direction.md (lines 19, 24, 156, 350, 414) were read only as `owner.md` quotes them.
- I did not mine sharing by link again (lines 19 and 388 touch it).
