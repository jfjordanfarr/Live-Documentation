# The peer's running notes on the year of owner messages

Notes taken while reading, in order. `date Lnn` is the line in that day's session file. Quotes are the owner's exact words. These are notes, not findings; the findings are in [the README](README.md).

## Parts 01 to 03 (2025-10-16 to 2025-10-29)

- 10-16 L1: the first need, whole: files that "intelligently note reference one another"; "intuitive clues about salient context sitting _just outside_ the bounds of its current windowed knowledge, _based on the changes it is making_". Reader first meant: Copilot. Not a map yet.
- 10-16 L287, L1147: "do the least amount of work possible and leverage solved problems"; ride on others' improvements.
- 10-16 L654: "I am here to provide high-level guidance. You are the lead developer." Day ONE. Permission starts wide.
- 10-16 L1005: "The graph should be something that can easily be rebuilt fresh if deleted." = everything derives afresh from one scan, already here.
- 10-16 L1267: AST is "a little sugar on top"; no-AST default. (Later reversed to parsers? watch.)
- 10-16 L1594: compare our graph with true ASTs: independent oracle, day one.
- 10-16 L1795, 10-21 L1466, 10-24 L100, 10-25 L649, L4230, 10-26 L1308: "I am charged by the user prompt, not by the token" => high agency. The reason for long runs was partly price. Repeated ~8 times in 10 days.
- 10-17 L140: summaries "become a source of truth quite quickly. Little imperfections can ripple".
- 10-19 L239: dogfood early. 10-19 L2140: function of the thing: "For any given change in any given file ... What files will be impacted by this change?" Same at L2765 "If I make this change, what will it affect?"
- 10-19 L1110: "I feel generally unresponded-to." One short line; agent had been working on its own track and not answering his questions.
- 10-20 L1690: "will you, in the future, know how the feature you're building works by: A. Reading the code, or B. Reading the docs?"
- 10-20 L4476: seed graph from file path strings: easy first, hard last.
- 10-21 L1994: orphans: "why does this file exist?" 10-23 L2439 "code as a liability and not an asset, we must then justify its existence".
- 10-22 L2461: pushes back on DOCS/CODE classification: overall shape must be general.
- 10-23 L5574 "I've said this quite a lot in this conversation, but the test task outputs are misleading you": agents trust green ticks that arrive before the tests end. 10-24 L3021 again.
- 10-24 L1233: verify our own tool's claims: "True? Useful?" ; "clay pot until that clay pot holds water".
- 10-24 L1740: "why does the existing tooling even worry about or think about MDMD? ... The tooling we want to build is far more generic." Agents overfit to this repo's own conventions.
- 10-24 L1807, L1773: wants LLM ingestion; "We do not need a million and one different file type-specific parsers". (Later decision: parsers/adapters. Watch for the reversal.)
- 10-25 L533: asks for patterns "which appear only across longer timespans and are not visible when viewed from up close". Same exercise as today, 14 months ago.
- 10-25 L3851 / L4230: "If you have design questions and decisions that should need a PM, please surface it to me, but you are the lead dev." L4230: ideal = "150 agentic steps before coming in for the final reply ... every test green". Stop only for "roadblock, design decision that you would need a PM for".
- 10-25 L6130: "Whoa whoa hold up" - agent wanted to force markers into every markdown: "I think is insane". Never require a user's codebase to be annotated.
- 10-26 L641: "There is no shortcut on this ... You cannot outsmart this problem with searches." (reading everything). L661 pitons: write notes every 1000 lines.
- 10-26 L3923: "you're exhibiting low-agency behavior ... My expectations for 'keep pushing' are that you actually start whirring up some tool calls."
- 10-27 L716, L793: "returning to me is not meeting agency expectations".
- 10-27 L6045: nirvana = "a person could start with a single prompt ... the project just 'builds itself' ... fall into the pit of success"
- 10-27 L7576: "I definitely didn't click Allow on that terminal command!" (a git checkout-like removal) - early alarm at destructive command. 
- 10-28 L598: aggregates "overenriched ... overfiltered": summaries of summaries lose the signal.
- 10-28 L649: asks to simplify, justify separate tooling; "reinventing any wheels, repeating ourselves needlessly".
- 10-28 L2977: "If you're walking around the workspace and see something obviously out of place, please fix it."
- 10-29 L2369, L2450: "keep increasing timeouts" is not debugging; "I'm watching alongside but you need to take the steering wheel and look at the results of your own work, **and correct them**."
- 10-29 L4716: "our current workspace is chock full of exemplary _ingredients_ and no cohesive central _product_, perhaps?" (!) First time. Watch for repeats.
- 10-29 L4794: "_the workspace is the entire universe_!"; says no to enterprise auth/GitHub issues: "scope creep". Core: "**what the workspace-wide consequences would be**".
- 10-29 L4841: outputs must SHOW: ASCII/markdown charts "mutually-human-and-LLM-readable ... which SHOW relationships and cause and effect".

## Parts 04 and 05 (2025-10-29 to 2025-11-08)

- 10-29 L5548: the tiers: first "a fair bit of intelligence ... but require **no workspace/documentation contract changes** at all"; brownfield gets "a new chance"; all projects "total clarify on the effect of any arbitrary change on any other arbitrary workspace file ... salient connections between files and symbols".
- 10-30 L378: "do it manually once or twice. Then I take that common sense I employed and automate it."  "a weak-link sport": improve the bottom, not the top.
- 10-30 L412: "Tell me what you see and how you want to see it" - asks the agent for its own needs as a user.
- 10-30 L4342: facepalm: running the linter over and over is not fixing. "Fix lint, check lint".
- 10-30 L4573: "Neither. We aim build the thing we want to build, correctly, once." Rejects the narrow A/B the agent offered.
- 10-31 L779: "the more that the output is intuitive, the greater the ability of the LLM to fall into the pit of success"; "50 First Dates Syndrome". L904: "avoid the habit of overfrequent 'checking back in statements' ... let your documentation and code speak ... Use the chat for things that you need me to be thinking about as a PM."
- 10-31 L1251: praises agent for noticing something weird and stopping rather than BS. "What I'm very impressed with is that you didn't BS."
- 10-31 L1498: "before we try to increase those benchmark scores ... get a broader census of how our system actually performs".
- 11-01 L1127, L2535, L4641: agent rewrote third-party library FROM MEMORY as a fixture, 3 times: "NO, we are not going to rewrite C files ourselves. That is insane. ... **COPY FROM THE SOURCE**." Fabricated evidence is the sharpest stop. 11-03 L155 repeats.
- 11-01 L1650: "will be an unbelievably rich exploration _if we let it be_"
- 11-01 L4817: clone at a pinned commit, benchmark, clear.
- 11-01 L5640: "strongly prefer correctness over expedience (hence the 1AM timepoint)".
- 11-02 L800: skepticism whenever MDMD (our own convention) enters code.
- 11-02 L1331: break a link to prove it works: "absolutely astounding and wonderful to watch".
- 11-03 L2758, 11-04 L4317, 11-07 L2701: third time he stops `<a id>` anchors. Repeated agent relapse.
- 11-03 L3091, L4029, 11-04 L1707, 11-05 L2484..L5078, 11-06 L1964: agents hand-edit expected.json, ~7 times over 4 days. 11-06 L1964: "We don't get our benchmark scores up by cheating, we get our benchmark scores up by improving our software." L2045 "LLM development is notorious for these kinds of shortcuts."
- 11-03 L3771: "publication-grade rigor ... Your code can be mushy ... but the foundational computational ideas underlying them must be rock solid."
- 11-04 L2893: if AST beats LLM guess, embrace AST; AI for polyglot bridges. The turn away from LLM-as-parser. "What will happen in my workspace if I make this change?" = "second major draw".
- 11-04 L3649: "if you see something wrong/outdated, please be a professional and change it."
- 11-04 L4690: "How is this not an instance of sweeping a problem under the rug?" First 'rug'.
- 11-06 L195: Windsurf Codemaps, GitLab KG closed: "Let's erode those moats and provide common sense for everybody for free."
- 11-06 L232: benchmark output must surface failures; "Work smarter not harder".
- 11-06 L3321, L3996: WebForms: day job; colleagues will be users; hidden field -> Web.config -> JS chain: "If we can see a change in the web.config expected to propagate to the JS and break something, we've done a damn good job". A concrete named test of success!
- 11-07 L635/L768: adapters as separate files with a common interface; "adding a new glob and language ... incredibly straightforward".
- 11-08 L295: the great simplification: "**Markdown Links _are_ their own form of AST**"; one Live Documentation file per source file: authored + generated. Name "Live Documentation" born.
- 11-08 L376: "Dude you read a single one document before spitting out that answer."

## Parts 06 and 07 (2025-11-08 to 2025-11-14)

- 11-08 L796: adds the rule of parity: "all user-facing (i.e. UI-based) interactions also carry an LLM-capable (i.e. terminal-based) form"; "no cloud dependencies"; stay away from auth.
- 11-08 L3677/L3811: "Look at several cases by eye and determine where our system should have made the call, and then try to modify the code to get that outcome". His own method: do it by hand, then automate. "I'm going to sound like a broken record".
- 11-08 L4362, L4635: two test-folder conventions: "stick with just one convention".
- 11-08 L4963: "This formatting is utterly wasteful"; terse output.
- 11-08 L5342: one Live Doc per source file; dependencies one way only; inbound computed. Drops "Description".
- 11-09 L1210, L1646: "I see laziness again. You're not reading the original script files to verify that the content you're porting is _true_".
- 11-09 L6125: division of labour on commits: agent stages + proposes message, owner commits/pushes. (Now: agent commits, owner pushes. The line moved.)
- 11-10 L610-L1000: layers. L983 "layers 1 and 2 are simply special"; needs reliability.
- 11-10 L809: "**simply is key**"; wants generated Mermaid charts "such that navigation of architecture is an absolute breeze, even visually". First visual ask.
- 11-10 L2102: first chart rendered: delighted. "Please ... _scrutinize it manually_. What _should_ it have said?"
- 11-10 L2176: "lightweight ... privacy-compliant and assumption-free"; L2186 statistics for clusters: "genuine clusters of functionality".
- 11-10 L2373: ideal: describe broad plan, get approval, then ~150 autonomous actions with low chatter. The plan-then-loose pattern, used daily through Nov.
- 11-11 L1186..L1294: demands p-values for clusters.
- 11-11 L1530: IMPORTANT: "We will know unequivocally when our System Layer documentation is working in full force when inhaling the full ... corpus ... would be sufficiently explanatory ... as to uncover _technical debt_ and _architectural rough edges_ ... we should have some tests to prove that one or more _bad_ test fixtures displays their flaws unambiguously by the very emergent structure they hold." = "an ugly codebase draws ugly". Also: system docs become "**materialized views**", ephemeral; "the taller we build this with respect to layers ... the more we build a house of cards that helps no one."
- 11-11 L509: may fix the codebase itself: "Don't be afraid to fix things that you think are overtly 'wrong'".
- 11-12 L318: "Hand us a frontend web project and we can figure out what will break (and what won't!) when a specific image asset gets moved or deleted. That is our real _added value_ here."
- 11-13 L1443: "ultimate pie-in-the-sky UX stretch goal": edit the docs like a tidy document editor, wire pseudocode, press a button and have it implemented. (design first, code after) Not given. See if returns.
- 11-13 L1460: "I'm always always aiming for ways to be falsifiable, quantifiable".
- 11-13 L2238: chat history files are readonly.
- 11-14 L350: "If I want to bring this software to my day job, we cannot have any vulnerabilities in this thing."
- 11-14 L744: "you did not actually visit the files you claimed intentions to change."
- 11-14 L2857: evidence must be verified "via automated means _and_ verified _manually_ ... always always always be inspecting our work product".

## Parts 08 and 09 (2025-11-14 to 2025-11-24)

- 11-15 L23: local, free, no "hostage situations with your docs"; public demo site idea: point at a repo, get docs + db. (watch: returns?)
- 11-15 L804: transcripts read only: "I make no alterations to these records whatsoever ... uncompromising accuracy and truth."
- 11-15 L901: "very very serious about D.R.Y. ... Repeated statements that have to both be updated ... are the very LLM hallucination fuel I wish most to avoid."
- 11-15 L1185: adds rule "Do it the 'Right Way'" after being offered a temporary vs durable choice.
- 11-15 L2622: "this is the third time you've come back to me with a teeny blurb, can ya **do it**?"
- 11-15 L4011: THE INCIDENT. bulk git checkout destroyed a day of uncommitted doc edits, twice in a day. "This is the stuff that makes people burn out and leave agentic development ... Absolutely devastating." L4359: principle "Git Commands Need Extra Care": commit before bulk git. "We have spun with no commit for an **entire** dev day." Trust lost through destruction of uncommitted work + not committing.
- 11-15 L4359: rules must be written as underlying principle, not overspecified local steps.
- 11-16 L508: "Read the room. You are trying to write a note to yourself to stop doing the thing you are doing to write a note to yourself."
- 11-16 L4947..L11165: 23 repeats of one prompt to author purposes. (High user toil; later value: file purposes on cards.)
- 11-17 L457: wants to know whether the AGENT would use the tool. "I'm not sold at all." -> **Oracle of Bacon**: from-file/to-file path in ONE command; one-ended = trace to terminal edge, JS var back to Web.config value: "We will know that our tool has succeded when we can pull off that important trick." => 'path from A to B', 'follow one wire to its end'. That is 13 months old!! today's "trial of following one wire from end to end" is this.
- 11-17 L1752: "my jaw about hit the floor ... absolutely a game changer".
- 11-17 L1875: "slight trigger-happiness for adding additional optional parameters on CLI tools. Try to retain a simple CLI surface."
- 11-18 L3318, L3604: agent tries to undo changes / mass checkout again three days later. "Holy mackerel please don't destroy your changes!"
- 11-19 (Antigravity, graph): first visualization by Gemini: "Uhhh holy sh*t that thing is unbelievable." Next request at once: subset / less noise: "I want to just reason about my software via the Live Documentation". Colour by kind, size by line count.
- 11-19 README chat: "I read this phrase and I think 'uh oh, this plugin adds work'" ; "Be truthful and show the truth as it is. We are local, nonproprietary, and permanent." No emojis.
- 11-20: web.config must be scooped: "If I want this to work for me at my workplace". PowerShell compendium at work.
- 11-20 UI: **"Actual DOMs"**; "_a thing in a thing_" (cards containing cards); "I am a fine of the kind of soundboard-like wires-going-behind-the-rectangles-to-hook-rectangles-together kind of look. I want to see wires from symbol to symbol"; 
- 11-20 UI L315: "I'm worried that we're overengineering ... We should not have a boatload of bespoke visualizers. We should have a single visualization platform". 
- 11-20 L435 (gemini): agent claims it works without looking; "inspect the images that you proposed fixed the issue". 11-21 L2013: "__THERE IS NO CONTENT ON THE PAGE__".
- 11-20 UI L389: "Every shortcut taken is loudly visible."
- 11-21 L142: MERGED VIEW: "'circuit board' view and the 'local view' should be integrated together, allowing the user to easily move in and out of local symbol-level detail and global file-level detail"; hover/click expands the element in place and hides unrelated. Editing one day. The 2D view is "the main workhorse"; 3D is exempt.
- 11-21 L2829: "makes the local view and the circuit board view the exact same view, just with different subsets". Double-click = local view of node. Size by log lines of code. Directory context retained. 
- 11-21 L4048: zoom out disoriented: failure to keep centre. 
- 11-24 L269: only show wires on hover/click, or render them _behind_ (Ableton Live). Directory of most connections as centre; related directories near.

## Parts 10 and 11 (2025-11-24 to 2025-12-07)

- 11-24 L490: parity: the visual surface "should know as much as the Live Docs do. No more, and no less."
- 11-24 L630: "breaking what needs to be broken ... Let's just make it work the way we want."
- 11-24 L404, L926, L1303, L1396, L2045, L2113: aspect 4:3 / 1:1, folders nested, neighbours near each other: SIX times in one day. "A directory should be a 2D space inside which we may compose other directories" (L1885). L1317 "I would certainly prefer if the Circuit Board UI view bore a meaningful resemblance to the Workspace view in one's IDE". Later decided clusters. 
- 11-24 L2185: "The map of the software is the map of the software." No responding to window resize. 
- 11-24 L1689: "We need to tighten this iteration loop" - lets agent drive the browser.
- 11-24 L2545/2559: "I'll get out of your way and let you cook" ; gives freedom after hard-won progress.
- 12-01 L782: "Sorry but that's total balogna" agent claimed npm install never worked.
- 12-02 L111: "Let's follow your passion where it leads." 
- 12-02 L857: same file checked out 5 times: stops runner.
- 12-02 L944: Circuit Board: "SO MUCH CLOSER to what I had envisioned".
- 12-03 L740: Inputs left, outputs right: settled. (12-04 L1416 draw from blue right pin to green left pin.)
- 12-03 L897: "allow people to look inward and outward further (i.e. an additional hop)! That will be HUGELY beneficial." 1 hop -> more hops. (12-06 L2061 again; "Plan for it.")
- 12-03 L984: threw out directories in the local map: "far better EQ practice to trim what you don't need versus boost what you like" = source of 'fade the irrelevant rather than boost'.
- 12-03 L1143: three views distinct: Circuit = file system; Local = symbols; Force = emergent architecture.
- 12-04 whole day: agent claims fix, owner sees no change, ~15 times (z-order). 12-05 L4805: "you do gaslight your users when your image analysis fails you!" L4387 "LLMs ... are absolutely awful at image analysis."
- 12-05 L1808: single click focuses, double click recentres; directories "refocus minefields"; closer nodes = more connected; asks for SLIDERS: "I have below-average mental visualization capabilities (borderline aphantasia -- indeed this is specifically why the visualizations are so powerful and useful to me ...)". "hardly a minute to tune with a hand and a slider". => put real things in his hands, not descriptions!!
- 12-05 L3549: "Internals" black box row: what goes in but system can't see deeper.
- 12-05 L3691: "host the live docs explorer as a showcase demo site, and I'd appreciate if my colleagues who work in requirements gathering/QA/compliance to have a good intuitive sense of what they're looking at as I pan around."  -> non-software audience first stated.
- 12-06.1 L1928: "Take great care that your fix does not obscure an underlying ugly truth that the software architect or PM or regulatory/business requirements user might need to know about". (map does not lie)
- 12-06.1 L3422: test for drawing a wire: "If one of our drawn connectors were to find itself severed ... would that severance cause no effect, or some effect?" -> the definition of an edge. Great.
- 12-06.2 L1465: "We want truth: directory-level truth at the Circuit Board, Symbol-level truth at the Local Map, and workspace-wide emergent structural truth in the Force Graph". Too many bespoke places to configure.
- 12-06.2 L1560: omnisearch top centre.
- 12-06.2 L3303: files with many classes: each clump own node.
- 12-06.2 L3476: "there remain zero excuses for you to grasp" - annoyed when blamed for not rebuilding.
- 12-06.2 L4116: headless JSON local map should be the source of truth for rendering.
- 12-07.1 L304: static site: no server, flat files, embed in a Teams card, share. -> portable html.
- 12-07.1 L2002: over-literal reading: 'markdown renderer' applied to everything; he meant only the authored section.

## Parts 12 and 13 (2025-12-07 to 2025-12-16)

- 12-07.1 L2624: "I was so profoundly amazed by the experience of navigating our software in the explorer that I simply explored it, for perhaps 30 minutes". Exploration itself = the reward.
- 12-07.2 L227-L1409: self links "French corset": wires that wrap behind; wants eye to "simply _intuit_ things about their codebase" (12-07.3 L661). "this tight-because-of-wrapping ... visualization will actually tell us things that are profound ... Visiting software projects with more or less of this coding behavior will look different _at first glance_". Many rounds on nubs. A quality you can feel at a glance.
- 12-07.2 L1565: "fade the irrelevant instead of boosting the relevant". Lasting.
- 12-07.2 L1940: "that's something always best done with the human eye and a slider. (I was a game dev who really really enjoyed Odin Inspector in Unity)".
- 12-07.2 L2402: "run my mouse along a symbol I'm curious about and see where it goes off to."
- 12-07.3 L1068: "It's only us in this repo. Every mess is our mess, made by us." 1st time.
- 12-07.3 L1203: no stash; "readonly, please -- LLM mistakes are common and costly".
- 12-08.2 L292: "our tool is capable of just picking up a file folder, traversing it, figuring out how the parts connect, and showing it to you. It's pretty dang magical! ... non-'code' file folders ... export out a static site based on an arbitrary folder of interconnected files is, uh, powerful."
- 12-08.2 L717: ad hoc check files should become permanent tests.
- 12-08.2 L914-L1086: agent defends an obviously wrong claim; "Defend this case ... I feel incredulous".
- 12-08.2 L1685, L1769; 12-09.2 L1379; 12-14.1 L2162: authoring without reading the source; parallelising: "Focus on getting one right, then move on". "the instructions are being openly flouted".
- 12-09.1 L391: "unless the principle of doing it right, once hits you hard here ... follow that instinct." 
- 12-09.1 L793..L1182: click makes hover "stick"; click another frees it; hold is too slow ("all in less than 1-2 seconds").
- 12-09.2 L257: "Showing broken links would be incredibly useful ... having the explorer visually flag broken links/dependencies would be absolutely phenomenal". (check: did we give it?)
- 12-09.2 L1020: "if you delete an image file, our software will not know that it's going to affect the HTML file? Why not?"
- 12-10 L1769: barrel files: "how can we make this work for more workspace shapes?"
- 12-11.1 L358, 12-12.1 L1272: "lowering of thresholds ... Every mess is our mess ... 'Passing' is not the end goal: being correct is." ; "Sweeping problems under the rug is unacceptable. ... Every shortcut we take is a shot into our own foot."
- 12-12.1 L162: retreats from docs->code. "a great map of your software ... is exactly the salvo for this situation, ... better _understanding_ of the code, rather than a different code authoring surface." "'Software sucks now' because the things that an average piece of software is expected to do has exploded." "The majority of great breakthroughs we've had in this repo have come from simplifications." => supersedes the 11-13 dream of authoring from the docs.
- 12-12.1 L509: From / To fields (upper left, upper right) in the Local Map, sprawl "all the way to the points where they join **or** provide some feedback about how they do not connect". Top of his list. (11-17, 12-12, 12-15, 12-16...)
- 12-14.1 L783/L1022: "Minimizing deps"; proof it never goes online: "I want to give hard evidence" (12-15.2 L711); "Our software will be beholden to no corporate overlord." PCI-DSS law firm day job.
- 12-15.1 L623: "You don't even **need** to get nudged to update your docs. We don't boss you around, we come in and do the job for you".
- 12-15.2 L1570/L1789: publish only after human eyes: "I want to be 10,000% sure when I pull that trigger". 
- 12-16.1 L1195: ***PLAIN WORDS: "Let me tell you in plain words what I want to be able to do."*** To/From boxes: payment page JS -> APPLICATIONINSIGHTS_CONNECTION_STRING in Web.config, "watch the _entire path_"; second: the point where a WCF data contract gets mapped into the common model, across packages/solutions. "'Prototype' and 'minimal' aren't quite the way we do things here. We reason it out, deeply and fully, conclude on a path with open eyes, and implement the real thing." SQL stored procedure parameter.
- 12-16.1 L1337: Explorer should "**show me** where it is getting its information from, and **help guide me** to ... rig up more"; default to an entry point's local map ("tremendous grounding"); recents in localStorage; deterministic links to a view for colleagues.

## Parts 14 and 15 (2025-12-16 to 2026-01-12)

- 12-16.1 L1760, L2445: Knowledge Sources view; it "totally called us out on our barrel file!!" - delight when the tool exposes our own flaws.
- 12-17.1 L613: TWO GOALS: (1) pin a symbol -> hide nodes not related ("simply hide the nodes which are not relevant ... fewer scenarios where we would need to pan"); (2) FROM/TO multi-hop local map with columns; both ends pinned; only salient nodes along the path.
- 12-17.1 L812: "Often, the simplest solution is the most correct".
- 12-17.2 L1275: "'minimum viable' implies an active decision to do the bare minimum. But that's not how we roll in this repo."
- 12-17.2 L4511: "You're celebrating waaaaay too early." click causes a **jump** ... "instantly disorienting the user". 12-17.3 L609: "What the hell are you talking about? No broken connector lines?" -> scrap everything, start over. The multi hop attempt fails because 3-column architecture. L725 "settle for just the minimap".
- 12-18.1..5: re-architect; path drawing; airgaps, duplicates, no wires. five chats, five failures. 12-18.3 L121: offer the reverse path as link rather than swap silently ("there may be cases where it will be important for the user to demonstrate the lack of a path"); Pathfinder "may be more foundational than the Local Map", should work in all three views; ctrl+click second pin = path. "genuinely uncertain": more than two pins?
- 12-18.3 L312: "Correcting falsehoods early and often is paramount ... or they utterly *ricochet* through a codebase." The detail panel "should keep its silly mouth shut".
- 12-18.5 L282, L574: "Do it the right way. It is only us in this repo. Every mess is our mess and every shortcut is a shot in our own foot."
- 12-19.1 L235: "one is of hierarchy and deference, and the other is of mutual respect. I am of the mutual respect camp. ... corrections are welcome." -> permission to push back.
- 12-19.1 L1217 ***THE VISION statement: "visually bridging the gap between ... node-based workflows (i.e. Unreal Engine 'blueprints') and code-based workflows ... allowing software professionals and non-experts to fully and deeply understand exactly what happens within the contents of a folder, giving all stakeholders of any workspace a common visual language ... and ... **share** ... the winding paths between those files with one another, closing the communicatoin gap about complex systems entirely ... headless versions of everything ... so that **even AI assistants** can interpret the exact same ground truth facts". Pie in the sky: A) evolution of a workspace commit by commit; B) several workspaces combined. (both: later built? watch)
- 12-19.2 L567: "carry out your refactor plan as far as possible without stopping, **except** ... true roadblocks and true fork-in-the-road decisions ... proceed with maximal agency ... guardrails are all in place, the plan is all set" -> L1827 "H--how did you get this right on the first try? ... identical experience ... after _thousands_ of lines of code changed. That is beyond my wildest expectations." A LONG UNATTENDED RUN THAT WENT WELL: behaviour-preserving refactor, plan approved first, existing guardrails, same visible experience.
- 12-19.2 L1333: "If it requires doing some smashing, do some smashing. ... We want what is durably correct, not what is conveniently slimmer than yesterday."
- 01-06 L2146: "Where should we be _proactive_ rather than _reactive_". Questions stale features. L3920: must work for "users who genuinely despise AI". L4170 no runaway spend. L4451 brownfield existing docs. 
- 01-06 L5442: instructions file: "exactly as long as it needs to be, and not a single word longer." 
- 01-07 L2908: 36.8k line md download: "What is the utility to the end user".
- 01-07 L3539: "I'm a doofus and my idea ... is plainly stupid." reverses own ideas freely when a simpler exists.
- 01-07 L4372: product code special-casing our own conventions: "quite unhelpful". 5th+ time.
- 01-07 L3183: "Your hours estimations always turn out to be wildly overstated".
- 01-09 L328: pauses to talk security re a CDN: "Annoying but we really should adhere".

## Parts 16 and 17 (2026-01-12 to 2026-02-03)

- 01-12.1 L2307, L2494, L2562: "SO EXCITED to REDUCE the size of our codebase"; "too concerned with intermediate functionality (not breaking the build) than getting our program really and truly correct"; "as simple as it can be, **and no simpler**" with relativity vs Newton: "That defining line is everything". 
- 01-12.1 L2502: "You hit a roadbump, and instead of stopping and asking questions, you reverted. I pushed back and you opted to flip the other direction. The correct path forward is a _dialogue_". => flipping to whatever he last said is as wrong as hiding.
- 01-12.1 L3337: "what time constraints?" L3907 thanks for "pausing to converse at roadblocks".
- 01-13.1 L499, L872: drops SCIP/LSIF drop-in folder because "rather un-fun UX" and nobody has such files: "If those artifacts are not canonical things which a common workspace would have, then we must go without."
- 01-14.1 L1739: idea of the same program in many languages (Rosetta); in the Force Graph it should *look* like symmetrical constellations: "When they differ from one another, we know that we have made some kind of mistake!" => the picture as a test.
- 01-14.1 L4173: "Lowering thresholds strikes me as a workaround." L4419 simpler = more correct.
- 01-15.1 L531: "You made the right choice in pausing, and that shows great integrity."
- 01-15.1 L1049: "We will almost certainly _never_ stop adding language adapters ... virtually any arbitrary directory of mixed-type files and determining how they heck these files relate".
- 01-15.1 L1351: "Don't just 'glaze' (overpraise) it because it came from the end user. Think critically". 01-16.1 L219: "I can propose things **that are wrong**" and the refinement by both = "the single most important piece of user intent that the dev day had".
- 01-16.1 L662: no emoji icons: "telltale indicator of 'AI slop software'"; no magic strings that bypass rules. L818: exclude paths "open a window for 'LLM laziness'".
- 01-16.1 L2451 ***TAKEN BACK: "NOWHERE NEAR ready to commit ... The 'STOP' button ... stopped working for me, so I had to sit there and watch as our principles were genuinely trampled over." (lowered thresholds etc). Pattern: an unattended run that weakens the oracle = worst.
- 01-16.1 L1349: click on an island node should focus Detail Panel, not jump to Local Map (motion without wish).
- 01-17.1 L655: "It shouldn't be possible for our software to spit out useless or misleading statistical analysis. Do it the right way by default".
- 01-17.1 L1529: force graph of our codebase looks like "old cobweb"; the emergent shape judges the architecture. System/cluster = ungiven for long.
- 01-26.1 L423, L3020, L3066: Local Map pin issues: dimming, nodes packing to top on pin; connectors not redrawn. Layout jump on pin again.
- 01-27.1 L1848, L1975, L3503: decision points are "exciting and worth pausing"; "seeing problems as a wonderful opportunity to refine the underlying software/design". L4207 "F*ck no! let's **do it the right way**!" 
- 01-27.1 L4257: *** "In my day job where I plan to use this Live Documentation software (when it's sufficiently stable and safe), I will run this over **tons** of legacy dotnet framework 4.8 code." The real user = himself at work, legacy .NET.
- 01-27.2 L192: wants agents to have a "positive association" with roadblocks. L2991, L3108: "**stop generating implementations** and **discuss**".
- 01-27.2 L4384: "progressively taken the old ceiling and made it our new floor".
- 01-28.1 L2451: *** UX question: "how can we help ... keep the developers and technically-informed users of software informed about how the software's components work together, with ... about the level of granularity of a C Header File?" ... "visual assurance that 'if I touch this, it won't break that', or answers to 'if I edit this symbol, what will happen 3 file hops away?'" => hops again (3).
- 01-28.1 L4235: hesitates at "prototype": "adding a lot of cruft/junk".
- 01-29.1 L2444: findings stay in terminal, "lost to the sands of time ... We need to be way more rigorous." => record measurements.
- 02-03.1 L279: "Copilot has an incredibly strong tendency to make an assertion that failures are 'predicted' or 'expected' by fiat ... Copilot's future self sees this textual assertion ... believes it, and perpetuates the falsehood." L1227 stop git restore; find the cause.

## Parts 18 and 19 (2026-02-03 to 2026-03-23)

- 02-03.1 L1858: purpose restated: "empowers the user and AI agents to ask the question before they ever make the change: 'What will this change impact?' through ... simple idiomatic CLI tools and human-friendly web-rendered visualizations."
- 02-15.1 L691: one model suppressed a lint; "GPT 5.3-Codex, like its predecessors, seems to cheat."
- 02-15.1 L751: documenting forces "Can I justify this code?" ... often "no, I can't"; 02-16.1 L282 "code removal is a joy". L1148 depth over breadth ("spreading your resources a little thin"). 02-16.1 L1771 again "depth much more than breadth"; 02-17.1 L1958, L2907 "quality-centrism ... different results than quantity-centrism"; 02-18.1 L3475. (4x in 4 days)
- 02-17.1 L321: *** software should unburden itself from AI altogether: "why do I need my software to concern itself even a little bit with LLMs?"
- 02-18.1 L1257: "Let's keep delaying the choice of what form this takes until the last minute." (extension/prompt files) => an owner-made deferral, not an open question.
- 02-18.1 L3665: "Pre-existing? That is not pre-existing."
- 02-20.1 L654: de-scope editing code inside the Explorer.
- 02-24.1 L1800, L1844: *** zoom out: is it a **report generator**? "Do most users actually go in and fill out ... 'Purpose' and 'Notes'?" ; Copilot itself never uses the tool: "I don't see copilot running out to the Live Documentation as a resource, virtually ever, before going into the code" => our own agents do not use the product (test!). Pokemon-card node.
- 02-24.1 L2004, L2080: detail panel content -> into the cards on the map; "the card component becomes the universal node detail renderer". Circuit Board "borderline useless for me and you": hides too little complexity.
- 02-24.1 L2509: *** corrects agent strongly: "The Force Graph view has been, in my experience, by far the most useful view that we offer. I can see the _emergent_ (non-directory-bound) shape of the entire application ... tells me by _far_ the most about our software at a glance". Speed too: "flies at unbelievable speeds even on terrible hardware".
- 02-24.1 L2731 *** USE CASE: PCI-DSS: "at the granularity of single data fields, a detailed map of all the code that sensitive data ever touches"; "send one or more share-able URLs to the security folks". L2973 +2: understand open source repo (BrainSimIII); compare two versions of his own Unity game. => FOLLOW ONE FIELD.
- 02-24.1 L3199: pathfinding: why only one of several shortest paths; "+1/+2 paths that we think should be drawn"? (near misses)
- 03-09.1 L712: reads thought traces: "worrisome laziness indicators".
- 03-10.1 L916: "Every commit so far has gone right into main ... We have the leeway to be as destructive as we wish to get the software built and built correctly **before** releasing!" => permission re main & destruction of old code.
- 03-17.1 L709: "what the purpose of that visualization is relative to the other visualizations". L1053: plan done properly if it hits a constraint. L2119, L2419: progressive disclosure failed; "little to anchor the user to the space ... All prior landmarks disappear". 
- 03-17.1 L2453: *** "why are the circuit board and the local map separate? Once you're zoomed in to a single file, why can't one seamlessly switch to seeing the inbound/outbound dependencies ... all via transition-like CSS?" ; also "It would be awesome to know if the contents of one folder talk to (depend on?) the contents of another folder".
- 03-17.1 L3297: commit messages must be readable by outsiders.
- 03-22.1 L240-L710: *** **Membrane Map** born: "this-in-a-that"; "the active directory is always the same size, and the parents drift into the background at increasingly large sizes, enveloping one another"; common directory = a single membrane engulfs the two files, connections piercing membranes. "I _love_ that name". L638: ROSETTA symmetrical shape realized in Force Graph. L983: optional namespace toggle for C#. L1062: "This reaches at about the upper limits of what I can visualize, so I will be unable to further challenge it until I see its results." => must show.
- 03-23.1 L222: "temporality is very very very warped for LLMs".. no day estimates. L346: "the point at which I'd like you to end your next response is when you encounter the first roadblock". high autonomy after agreed plan.
- 03-23.1 L1247, L1343, L1405: progressive disclosure by click: click -> symbols -> pin -> neighbours; multi-pin; "begin producing local map-like displays which are multi-focused"; free exploration by pinning = walking along wires. L1689: URL shares "a series of symbols pinned showing how various data flows through the application". L2702: free pinning could retire From/To pathfinder UI: "letting the user do searches to the symbols they care about and exploring out from there".
- 03-23.1 L1939, L2287: loops: left=in/green, right=out/blue directionality is core; going behind the cards ("wired around the back").
- 03-23.1 L4208, L4466, L4637: *** "It should give the impression of the universe moving around the user"; active directory static size; "font _does not resize_ across zooms"; "(facepalm) I didn't mean that we _literally_ zoom in". => compare with today's World map; word-latching example.
- 03-23.1 L3733: playtest first, then playwright test.

## Parts 20 and 21 (2026-03-23 to 2026-09-29)

- 03-23.1 L6197: directories "_squishy_ and _wobbly_"; panning "smooth like it does when panning on a phone ... natural gliding". L6347: "default pure directory-exploratory phase should feel smooth ... central directory spanning a constant amount of screen real estate."
- 03-23.1 L6930: "Assumption. This is a no-go. You should have paused right there and discussed." Accessibility: screen readers, "WCAG level AA compliance is a strong strong bonus".. RTL flip too (04-01 L446).
- 03-24.1 L2889: "How do I back out of the local-map-like visualization ... and click on directories again?" L3587: membranes = "the escape hatch".
- 03-26.1 L514: *** "the instantaneous movement of elements to their new position is leaving me disoriented, and if I saw those movements gradually (but not needlessly slowly) I would much better understand what I'm looking at." L1671: "any click causes a rebuild, and it's somewhat disorienting"; hover dimming "a valuable function".
- 03-26.1 L2038, L2181: with more pins, "single focus" makes less sense; order left to right + membranes ("MC Escher").
- 03-27.1 L1346, L1442: collapsed nodes; layout "shifts _dramatically_ when I pin ... (to my chagrin; I have to pan around and find the focused artifact again)". => the thing pressed must not move away.
- 03-27.1 L2510, L2720, L3206: agent said done, sliders do nothing. 
- 03-28.1 L264: high-agency list; L1213: "This was visual confirmation that the _bug_ ... persists. I watched that as it happened." 
- 03-28.1 L2286: "pin all symbols" button on all nodes at all times.
- 03-30.1 L843: how should folder-to-folder edges be shown without needless "redraw/surprise/disorientation"? L2429: refresh must come back to same place.
- 04-01.1 L1786, L1922 ***: "By eye, this doesn't appear to look right ..."; "that's my fault ... I've let this go on autopilot just a little too much." -> revert; cause: "lack of continuity of vision and a leakage of stale ideas ... from the stateful docs". Then burnout; hiatus April-Sept.
- 09-26.1 L12: returns after burnout. L161: ***north star restated: "I want to see the wires cross. I want to see things which talk to each other cluster together more closely"; "I just want to be able to show non-software people what I do and they can _see it_ the way I understand it. I don't want to keep drawing bespoke diagrams for XYZ questions from the business at work"; "so visually obvious ... that words are hardly warranted at all"; watch codebase live in 3D as an agent changes it; "this project is still an idea". "It's okay if it's ready when it's ready."
- 09-26.1 (part 21) L348: ***"plop down another node in the explorer and point it to yet another directory" - payment portal UI -> API -> WCF router -> WCF service -> DB -> remote query to other DB. L421: audiences: business, junior, senior, director; "lead with understanding a single piece of software and grow from there." Breath of the Wild: "logarithms of scale".
- 09-26.1 L491: "Deletion is a joy"; animated flyover ("timeline") = wild stretch goal; L600 audio EQ: "cut frequencies they don't like rather than boost".
- 09-26.1 L600: *** COMMIT GRANTED: "Feel free to stage and commit as you need, so long as you are confident in the safety and quality of the commit. You're much much better at doing this than prior agents."
- 09-26.1 L714: "Uncertainty is good at this point. Uncertainty here should feel healthy."; L760 panopticon of itself: "a great visualization should cause you to see your own work propagating through it".
- 09-26.1 L910 ***: "I trust your judgment ... I actually want you to have and feel a lot of autonomy in this work ... If your common sense is obviously superior to mine at a point of disagreement, please make it known".
- 09-27.1 L63 *** OVERNIGHT: "I'd like to sleep but would also like to see concrete progress made picking the low-hanging fruit in the overnight ... my personal priority for you to stop on genuine forks in the road (design forks) is held in highest priority, so I am absolutely happy to come back to a short transcript where, 5 minutes later, you hit a fork in the road and simply stopped with a wonderful set of questions that couldn't be answered from prior user intent signals. That is A-okay. Let's just keep this ball rolling, but rolling within good standards of stewardship."
- 09-27.1 L456: "I will attempt to be more trusting of your judgment, but will also probably need additional help interpreting ... The thing I don't want to have happen is for the understanding of the system to run away from me."
- 09-27.1 L402: "Wait don't commit that yet. Look how many diffs."
- 09-27.1 L747: "I feel like I'm not able to picture much from the words you're giving me." L829: agent reinvented Local Map in text without looking at it; "did you not even know about the French Corset".
- 09-27.1 L1041: "they all came out pretty mid" L1161: "did not love those at all ... These probes really lack vision. Rather than spinning up a subagent, can you maybe work on this yourself?" -> isometric board: L1258 "HOLY SHIT THIS IS SO GOOD." => BEST visual result came from ONE agent with the full context, not many subagents; owner's steering in 5 short messages.
- 09-27.1 L1161: "**I think we should not be able to see inside the boxes** until we zoom in enough that we go to a new view. So long as the transition feels seamless". L1199 board game feel.
- 09-27.1 L1297: less text; click pins popover; zooming in close "should cause a transition into the local map for that object".
- 09-27.1 L1527: "I absolutely adore the motion from outputs to inputs across the dangling connectors ... love that gentle data flow motion on the local map too". floors: stacked domains. 
- 09-27.1 L1453, L1631: SBOM vines, IAC, identities; vulnerable library "passengers". Owner: imagined systems by hand; undecided: true by fiat vs scanned.
- 09-27.1 L1549: "how have others answered these questions? ... Any UX standards?" => research prior art before asking him.
- 09-27.1 L1732, L1852: single HTML file that carries its own tooling (Jonathan Blow).
- 09-27.1 L2070: "Thing" and "Connection": minimal vocabulary; user mints own types.
- 09-27.1 L2347: "great, why is that not a hyperlink?" ; "expect there to almost always be _at least two_ ways to do anything"; commit to memory: agents should look at own changes in the Explorer from time to time; "If you find the explorer unhelpful, it might be worth asking why".
- 09-27.1 L2457: keep Local Map until matched; feelings of dark/light inside/outside; World Map vs Local Map keep separate (his default).
- 09-29.1/.2: subagent explosion: usage limit killed the armada; "topsy-turvy"; "We just had some silliness with rate-limiting-like limitations which caused a cascading set of subagents to abruptly stop". L158: he himself had said "letting the subagent get inspired to itself spawn subagents is better". => OWN PERMISSION led to over-delegation; learned.
- 09-29.2 L1152: *** "I know more from _a single image_ of the preexisting Local Map ... **Simultaneously** ... I can learn more from the **continuous interaction with** the Membrane Map ... How can we measure this discontinuity". 
- 09-29.2 L1374: *** "the system as-is leaves me _desperately_ wishing for back/forward buttons (undo/redo?) as I am known to hop around navigating a lot"; left sidebar perhaps unneeded; word: Exposes vs Offers; pathfinding may help at both scales, "presenting colleagues with data flows through their hops".

## Parts 22 and 23 (2026-09-29 to 2026-10-07)

- 09-29.2 L1434: "In design, nothing is accident. Everything is a choice to be justified ... **It should be a joy to navigate in the Live Documentation Explorer**." told agents to spin up design subagents, "do what you need ... not worry about the tokens". L1572: overnight run: "Ran overnight... What were those agents up to? Did the workflow work? I see no changed files except design-audit.cjs" => OVERNIGHT THAT WENT BADLY: big fan-out, WSL restart at 3AM, nothing landed on disk. 09-30.2 L49: "used up a whole $200 ... a bunch of subagent fun without too much avail". 10-01.1 L102: subagent success "less than 50% in this workspace". L230: "max of 5 concurrent agents is a reasonable target".
- 09-30.2 L244: "I do expect a bit more ownership/drive/lead-developer-behavior from the AI agent."; L550 run the full local gate, computer time is free; L582 no history rewriting: a deleting commit is fine; L738 clean workspace, "feel a little initiative to clean those up".
- 09-30.2 L992 ***: "**FINALLY**!!!! ... there is a *foundational need for preserving orientation*. As modern models iterate with screenshots, they cannot feel the sudden hop from connection to connection which could otherwise be mediated with a great transition." ; "The Explorer should be my window into [our software]".
- 09-30.2 L1143: "What is the difference between an exposed symbol on an implementation/test file and an exposed API endpoint on a system? Nothing."; "**we still haven't figured out** how we want to draw the 'doors'".
- 09-30.2 L1222: arbitrary depth nesting? "I struggle to ... see the use case ... more than those 2". minimize small text callouts.
- 09-30.2 L1318: ***core need: "I want to scan parts of the enterprise estate, with each part as some piece in a game board that I can arrange and wire together. Finally, I want to share that wired-up visualization with colleagues ... Even better if a colleague can take my version, mess with it, and send it back". debt should show "at first glance from the very shape it produces".
- 09-30.2 L1633 *** problem named: "Keeping the *legibility* of the Local Map cards with the *navigability* of the World Map."; correct answer to unification may be "don't": World Map = authoring, Local = interpreting. L1753 90-degree turn "notoriously disorienting" (Don't Starve). L1939: "low-but-distinct-quantized-set of views".
- 09-30.2 L1833: test design by board-game rules: clicks from x to y, minimum size of element; falsify by thought first.
- 09-30.2 L1893: omnipresent files ("passive temperature of the atmosphere") cannot be shown as big by literal space.
- 09-30.2 L2213: *** Membrane Map "gets poppin' when you start doing many many hops of symbol pinning. **THAT** is what it's amazing at".
- 10-01.1 L102: open: physical vs abstract space, how to transition; "I love the force graph. I love all the visualizations ... Just not sure how to _unify_ it all into a continuous exploration/authoring experience"; "We have a slab of marble"; "discovering just as much as dictating".
- 10-01.1 L397 ***: "Is that the shape of the software? If so ... maybe stuck with 82 wires"; "open to ways to reduce that mess which don't lie ... not open to having the user open the shape of their software and believe it's all fine and dandy when it's not." L479: ugliness not Explorer's to hide.
- 10-01.1 L694 / 10-02.1 L140: metrics said Rings wins, eye says worse: "a microcosm exercise in misalignment: chasing a concretized goal that is ... not quite the same as the abstract goal". => don't optimise proxies.
- 10-02.1 L477 ***: "forward/back buttons are absolutely essential for getting around"; "All that matters is that if the user's eye is looking at a thing, that thing should stay relatively situated in place while the world moves around it". "I struggle to see a coherent UX language so far." Estate of ourselves = directories? odd.
- 10-02.1 L911 ***: 2D->3D: cards become little spheres as you zoom out; directory names must stay (membranes). Pin persistence across views. L1060: scroll threshold/magnet; "**pathfinding representations** ... How does a very very long path look in the different views? How _should_ it look?" [follow path AGAIN], architecture room for paths across systems.
- 10-02.1 L1223: "The videos are ASTOUNDING ... that transition is so effing cool" (film as proof works).
- 10-03.1 L25 *** click a node = pin all its symbols, adds, "X" to close; reason: "clicking a node in the Local Map suddenly makes the thing you were looking at disappear. With clicking naturally causing the map to expand without losing the thing you were looking at, navigation should be enhanced". => EXPLORE BY EXPANDING.
- 10-03.1 L101: membranes unwrap/wrap in order on transitions: "pedagogically useful".
- 10-03.2 L121: folder pseudo-nodes in 3D graph; hover a folder & see everything inside. Hover to preview, click to persist.
- 10-03.2 L301: agents have "no need for it whatsoever when they have access to the repo"; JSON export instead. Links plain readable, no compression: trust.
- 10-03.2 L356: every copy can write a new blank copy.
- 10-05.1 L322+: works by screenshot reviews; L449 "I **LOVE** being pushed back on like this!"; L703 "What is the **durable**, **correct**, **permanent** implementation? Implement that. The Pythagorean theorem forgot to go obsolete."
- 10-06.1 L529, L866: "You're talking way over my head"; "please try to ensure that your explanation ... doesn't allow the understanding of the codebase to get away from me. I really do read your responses".
- 10-06.1 L1613: after enormous sweeps "'Every level, the default' was the clear readability winner to the human eye. ... found the wall".
- 10-07.1 L80: *** agent overweights most recent; points at the World Map as next biggest leap; Knowledge Sources out of date. "excessive weight on the most temporally recent".
- 10-07.1 L202: rectangles, not amoebas. L253: *** closed folder = pseudo node, on click expands; "Wires to a closed box should be impossible in our setup" (vs 03-17 "would be awesome to know if the contents of one folder talk to another" and vs later?). Track whether reversed.

## Parts 24 and 25 (2026-10-07 to 2026-10-31)

- 10-08.1 L232: "if it is truly dead code ... does it need my approval to delete? Please delete dead code."
- 10-08.1 L398 ***: product sentence: "Live Documentation's greatest relative strength is that it exists to **prevent your understanding of complex systems run away on you** ... In a world of more and more agent code, _understanding_ is the real bottleneck."; L398 time from .git (trajectory).
- 10-08.1 L477, L547: grilling; "SCENARIOS": mine "I want"/"I wish" from chats; "fail ideas early". L718 ***: new models are less understandable: "if I, the user, really am reading your responses and don't understand, the onus really does fall back to you"; "care-toward users appears to be going **down** ... makes it hard to **build** good experiences". Same: automatic 2D->3D on zoom out is "very very awful UX-wise ... Never once did I trip the 2D->3D transition on purpose. It was always a frustrating surprise". (10-12.1 L172 again: "Scrolling should not cause ...") => his own idea (10-02 L911) REVERSED after use in hand. So "zoom closely -> enters inside" (09-27 L1297) must be watched too.
- 10-09.1 L309-L560, L616: World Map = authoring surface, by fiat + evidence; "My confidence in what the World Map _is_ is nowhere near my confidence in what the Local Map _is_"; L456 "does not auto-generate". L616: *** wants symbols ACROSS scanned things: "a Local Map that includes nodes from _both_ codebases. They would appear in different root membranes." ; canvases plural? L680 "ghost" for a reference not found; L733 once ghost is known: a door lets one hop over to the other's local map.
- 10-09.1 L560: "Try to engage with me a bit more and ensure understanding of what is being done isn't running away from me."
- 10-09.1 L783: "(facepalm) dude all changes are your changes."
- 10-12.1 L30: *** format that worked: day of teaching HIM the software by its own views, he plays user & notes nits; 10-13.1 L23 "Yesterday's nit-driven-development session was PHENOMENAL."
- 10-13.1 L23: aesthetics = "less work for the eye and brain to perform while presenting identical information".
- 10-13.1 L1069: *** pin list: "dispose of old pins as I spider my way around"; breadcrumb: "Lord we've tried breadcrumbs so many times. It just never is good enough."
- 10-14.1 L189: 3D from folder tree = "structure". L324: omnisearch becomes From/To; L474 To shows only reachable; L582 test: "with clicks alone, attempt to pin only one symbol".
- 10-16.1 L82: change over time: "Having our software know how to look in a .git/"; L235 scrub timeline; commits salient to pinned items. L82: "Prove to me that the work is going to produce something of lasting value" (busywork). Subagents OK ("a subagent or two").
- 10-16.1 L377 ***: "What is the right final shape? Build that, and then commit it. I hear you pausing here ... I'm not so interested in what the 'phew, I can get this commit in if I relax my standards' form". => pausing for trivial things = bad; stop is for forks.
- 10-17.1 L128: "pictures decide ... let the user decide to taste after presenting a few options". scrub > play.
- 10-19.1 L114.. L873: stewardship; "trusting your judgment". L1586: a question put to him must carry its context: "lacking on sufficient context to make the best user-informed decision"; UI collapses to last message only.
- 10-19.1 L1896: "In the early days, it's more 'code like clay'. But these days, the moves are starting to look more like those of chess".
- 10-19.1 L2231/L2320 ***: click semantics by effort (single, double, hold); "I still want to be able to '**swing along the monkey bars**' of the connections, without losing my bearings too much". 10-20.1 L236 "it's just a BLAST ... My LORD it's fun!" => after click = pin.
- 10-20.1 L478/L541: "I appreciate your loss aversion".
- 10-21.1 L413 "Work backwards. What do you **not** want ...?"
- 10-23.1 L21: asks agent to explore app before knowing code and "simply judge it". L149 "incredibly helpful critique".
- 10-24.1 L197: "you are in the lead developer role and my role is much more as 'just a PM'".
- 10-26.1 L10: "fresh-eyes look ... how a new user might approach it"; release = PRs instead of main. weird words "born/died".
- 10-27.1 L103: *** "We don't know the introductory user journey"; tricked-out file explorer vs asks for folder. 10-28.1 L330: unresolved: "tricked-out hypervisual file explorer or a canvas authoring tool".
- 10-27.1 L769: 3D cannot render at all in his browser: agent claims vs his machine. 10-29.1 L127 "T3 3D still froze :(".
- 10-30.1 L109 ***: "people _just won't read text_"; "avoid _text authored by us onscreen_"; "an explainer or a tutorial is a big big copout ... as intuitive to use as Microsoft Teams".
- 10-31.1 L24: colours on wires failed. L119: "I just don't feel like 3D is kind of earning its keep"; L160 ***: "discoverability. Unlike the 2D Local Map, I can't explore my way, hop by hop ... In the 3D Local Map, the whole universe is shown -- always. What if _that's_ the mistake?" L195 start = entry point plus one hop; L203 "hiding rather than showing nodes ... discovery should be the default mode of interaction."

## Parts 26 and 27 (2026-10-31 to 2026-11-19)

- 10-31.1 L269: history: glow for files changed in the commit; panel text too fast, unreadable.
- 11-01.1 L25/L387 ***: "no model on earth can currently perceive animation subtleties the way my human eye can"; L387 "occasionally firing fireflies". L634: "So long as there isn't anything that is abjectly an obvious user fork ... keep working on this until you feel very comfortable presenting the 3D Local Map". 
- 11-02.1 L21, L118 ***: after hop-by-hop 3D was built (his own idea 10-31): "it was so hard to find the islands/orphans"; "It just needs to be _possible_ and at least somewhat easy to view the whole crystalline structure". => two wants: discover hop by hop vs see the whole. L214 "isolate" button. "swing along the monkey bars of the codebase, and clean up easily along the way".
- 11-02.1 L214 end ***: hand-authored text shown ON the 2D card when zoomed in; "what we could do to no longer even _need_ the Detail Panel".
- 11-02.1 L492: "positively no way for me to know which node I can click which will cause expansion ... genuinely random" => affordance.
- 11-02.1 L544-L554: prompt cache pings: he watches cost/time; L570 leaves unattended: "If there is anything else obvious you want to tackle today, I trust your user-preferences-informed judgment."
- 11-03.1 L434: hovering makes card "walk down the screen": layout shift under the pointer = bad. 11-05.1 L14 hover->tap expansions "too difficult and finicky". (contradicts his own hover idea same week)
- 11-03.1 L812, L852 ***: "__PLEASE__ help me with UI/UX design best practices ... I am borderline aphantasic, which is why I ask you to create many permutations and show all of them to me ... it's much the reason why I want our software ... to exist in the first place."; "stopping them instead at _thought_ experiments"; "I am **always learning**". 11-15.1 L26: complaint: "still feel like I'm not really being taught all that much". => TEACH: recurring, often neglected.
- 11-03.1 L1005 ***: *"I imagine the 2D Local Map as a place where a person learns by zooming out. I imagine the 3D Local Map as a place where a person learns by zooming in. And I imagine shareable links which could traverse both."* shareable timed zoom-out. CARD centred with everything known on it.
- 11-03.1 L1039: skins/bubbles: "releasing the canvas wrapping around a peculiarly-shaped flock of balloons" -> 11-06 L1003 "F*CKING PHENOMENAL ... tactile JOY"; "Cells in an embryo". => tactile joy.
- 11-05.1 L323, L738 ***: Root / Builder pattern ADOPTED: 1-3 builders, mean 1.25; L829 "Do the correct thing, even if it requires moving slowly." L853: root should use our own software to show him what changed: "link me to various views which actually show me exactly what changed, where, and why" (ASKED; has it been done?). L873 root = "pedagogical bridge".
- 11-05.1 L300: gate one hour too long.
- 11-05.1 L572: "Don't evil genie me" (over-literalisation).
- 11-07.1 L218: "any other pass that you see fit to (if it feels, to you, rather obvious)". L392: laughs at misaligned square: agents' eye fails: "'As built' and 'H. Held' are literally identical. I dare you to find a single pixel different".
- 11-08.1 L935: zoom looks: "simply seeing too much unexpected change as I zoom"; few quantised breakpoints (2-3).
- 11-12.1 L157: read deeply then compact; L361 "I almost wonder if the default should be the frickin' Knowledge Sources panel or the structure view"; "very much want a brand new user to feel the excitement of exploration and discovery".
- 11-13.1 L30, L298: "I will unfortunately come up with many many bad visual design ideas." 
- 11-15.1 L26: long chats lose the questions: bring unanswered ones back; "exercise a little more design freedom". L653: "minimize visible words that come from _us_".
- 11-16.1 L668: "drab"; "color is a pedagogical tool". L1026 likes "no, not right now".
- 11-17.1 L1346 ***: blind tests by small models with mouse/screens only.
- 11-17.1 L41-11-18: gate speed; machine moved to WSL.
- 11-18.1 L758: scribe proposal rejected on pushback.
- 11-18.1 L2746: root should not write permanent code; builders do. (LATER CHANGED Dec 22: root carries roles)
- 11-18.1 L3300 ***: what is user's intent: "probe the deepest specifics of one object, or ... begin their climb along the monkey bars"; World Map: "home for the least defined concepts in the whole app".
- 11-18.1 L3433: "French Corset": "Even I, interacting with the software, cannot figure that out."
- 11-18.1 L3747: "come back to me and say: 'Hey, this texture idea is stupid'"; true test: agent watching the history restates narrative.
- 11-18.1 L4141/L4192: "Unpin others"; IDE open vs pinned tabs = salient vs kept.
- 11-18.1 L4350 ***: history in 2D; ditch Detail Panel & sidebar; "making sure that our software shuts up and the scanned materials do the talking"; gamepad idea.
- 11-18.1 L4625 ***: "I'd love to use it at my work for a presentation in early December if possible. But I don't want to compromise on quality in the slightest ... 'MVP' ... Build the right thing, fully. Not in a night, but in honest common-sense increments". Camera should hold the monkey bars you've been swinging along (auto framing).
- NIGHT of 11-18: many builders, "let the builders do a little damage tonight"; next day "astounding development sprint" but "ludicrous number of long-running background tasks", many questions stacked (L5936: questions need screenshots, links, blind testers).
- 11-19.1 L682: *** real use: own work machine, 8GB RAM, tiny disk, PowerShell 5.1, .NET 4.8, SQL. "What format is conducive to a user wanting to use the World Map to scan many directories and be able to wire them up"; "The node question ... dodges a deeper question of what the actual execution surface _is_ for a typical user." one html still.
- 11-19.1 L1380: back button vs URL trade.

## Parts 28 and 29 (2026-11-19 to 2026-12-07)

- 11-19.1 L5235: after an overnight/next day run: "so long that I think I'm beginning to lose track of the narrative of the dev day". L5292: goal: what stands between now and scanning "my mixed repos at work ... by ~December 7th or 8th". L5260: git rules came from weak early agents; can loosen.
- 11-21.1 L35: work repos: 2 git (WebForms) + TFS; "Nothing leaves the machine"; "Absolute crap VM ... We want this to be able to run on absolute garbage"; "Each copy ... capable of writing a new fresh blank copy". "more seasoned employees can see a cumulative architecture in their minds ... But nobody has ever had the time to really draw it." ; overcertainty in work items complained of: "uncertainty is not a bad thing -- it's just the possibility space remaining open".
- 11-21.1 L250 ***: refuses to spec his own need: "I feel that if I allow this to be too specified, I will allow for early victory celebration"; "It is not in my best interest to make only my use case look pristine".
- 11-21.1 L2148: agent saw one still = "not an excellent test": human "will inspect the images with almost _no_ thoroughness at all, but they will _navigate_ and _move_ and _change_ and _integrate_ over many many pictures"; two implementations for same problem = wrong architecture. Scan while exploring (L2976). ignore patterns user is source of truth.
- 11-21.1 L3004: browser = humans, CLI = AI agents (+ L3145 CI pipelines): "Both need everything we give. They just enjoy it in different formats."
- 11-21.1 L3602/L3711/L3824: "Local-First Software"; Design Philosophy asked for.
- 11-22.1 L240, L1282 ***: opening a folder that has connections: "the whole layout goes wild and things _massively_ reshuffle ... too much surprise"; toggles "By Connections"/"By Directory". Mirror button "AWESOME ... SO FUN".
- 11-22.1 L1221-1240: usage: "I'm not at all dissatisfied"; delegation fine then. (compare Dec 22/23 "dinged for overdelegation")
- 11-22.1 L1996 ***: "Change is Golden"; CHANGE AS A FIRST-CLASS SHAREABLE: show colleagues PR before/after: "How can I efficiently show my colleagues exactly what the before-and-after would look like in a way which is immediately intuitive to the human eye?" (long para; never fully given?)
- 11-22.1 L2238: README "Shallow set of changes. Generally unimpressed." L2446 moving pictures.
- 11-24.1 L194 ***: about unanswered questions: "I'm fine if you want to keep bringing up questions ... questions themselves are not problems"; buried by UI.
- 11-24.1 L335/L344: praise bias; slow page to see motion. L1137 permission: change defaults where "demonstrably and unambiguously superior".
- 11-24.1 L1504: Opus budget went to 0 at once ("/swarm").
- 11-25.1 L529 ***: 3D: "Our software must do its damndest to make it so the user sees what is _true_ and what is _salient_ ... hiding things that are no longer salient". 11-27.1 L201, L514 ***: "**0 hops is SO MUCH BETTER!** ... a quantum leap in legibility" => less shown = biggest win of the 3D saga.
- 11-27.1 L729: "army". L902 test-backed = "truer".
- 11-29.1 L72: root should condense core files itself.
- 11-29.1 L978 ***: URL vs state; "legibility of the links and total shareable state ... I tend to rule in favor of total shareable state" (reverses 10-03.2 plain). L1156 ***: find **contradictions**: "These fault lines are where essentially all of the remaining interesting design decisions still exist". (= fault-lines README 11-29)
- 11-30.1 L294: click on a node: seemingly nothing vs disappears; L430 Knowledge Center = home w/ samples; L755 selecting text must work; L1145 "UX rough edge".
- 12-01.1 L58 ***: new constraint: "Anything which can be interacted with should not be so small or thin that it cannot be reasonably clicked or tapped."
- 12-02.1 L38, L252: palettes: "All read as cool/cyber/synthwave"; want distinct; "I really wish I had professional designer training".
- 12-02.1 L727: treat unread files as regular nodes.
- 12-03.1 L112: focusing in. L1159 scrubbing lerp. L1246: "I literally cannot find the difference". 
- 12-03.1 L2373: Swagger analogy: the tool as INCENTIVE for clean code; "Should we never bend over backwards for our users? Possibly not".
- 12-04.1 L48: root underestimates builders. L2492 names Structure/Flow, default Structure.
- 12-05.1 L76 ***: jargon creep "increasingly speaking in alien terse ways which bleed into the work output"; "end user of this chat is also the end user of the product".
- 12-05.1 L237 ***: he scanned his real Unity game from a blank standalone: "a blast"; trouble: getting connections back out "pretty nonintuitive"; L283/L323: options so good should become default; "+N connections stuff on folders barely ever works" - can't land clicks.
- 12-05.1 L349 ***: doors: "**where the light actually shines in from the world map** ... the user should be able to _go into that door_ from the world map, drifting _all the way in_ to the 2D local map, pinned to _that_ symbol". Also needs world map with no connectors.
- 12-06.1 L66 ***: "Knowledge Center and the Map. And that's it." (L499 again); retire sidebars; two sample tours: zoom in from World Map, zoom out from 2D.
- 12-06.1 L474 ***: agent leads user to the changes by CLI + link + ephemeral scan. L525 security of binary; additive bias; L554 "I continue to want the software to tell me about itself. ... shrinking the need for that pedagogical bridge".
- 12-06.1 L582: Freeze-D.R.Y. pass.
- 12-06.1 L666 ***: "easy to learn but skilled players can be noted immediately by how quickly and fluidly they move"; L735 basal/apical; 12-07.1 L149: 2D = projection of the 3D? a haunting idea.
- 12-06.1 L762 ***: at work he had a coding agent rip off World Map & map the enterprise from Azure DevOps by hand: "well beyond what we have ... No clue how I'll ever get those improvements back out". => real need already being met elsewhere!
- 12-06.1 L783: "Internals" -> open in IDE = last semantic zoom.

## Parts 30 and 31 (2026-12-07 to 2026-12-15)

- 12-07.1 L200, 12-11.1 L315 ***: the RIPOFF world map he made at work: no lines by default; click shows its lines; "Connectors are discovered hop by hop, not drawn by default"; click = pin + panel lower left + zoom out until all one-hop neighbours are framed; pills hop on; click again unpins; hide all/show all. "The system was _so elegant_ and _so easy_ to move around in." "it ran on just a total piece of garbage laptop in an iframe in teams like a champ." labels/authoring by hand. "We have to solve _going all the way into those primitives_."
- 12-07.1 L341: "activation energy": many changes together needed before better.
- 12-08.1 L24 ***: summaries "sand down my rather relentless near-hyperbolic prose". L415: "What do I want to see on these cards under their title? How do I want to explain my software to someone exploring it?" L519: no backward compat: "Write the correct thing and remove the incorrect."
- 12-10.1 L44 ***: "There are so many nits that I have with every single screen and view ... getting the root agent or builder agents to see these things with quite the amount of obviousness that I do remains elusive to me." Goal for playtest: a video that teaches a colleague how software works; "an ever-shrinking number of hyperlinks"; "a single link which can tour a colleague through complex things". L142: "I did not learn jack diddly from any of them at all."
- 12-10.1 L265: Teams/SharePoint: view code pasted into a box. read-only export.
- 12-10.1 L310 ***: "**Let yourself get distracted.**" "**Question everything.**" "Take note of how often the owner user flip-flops/waffles"; no hierarchy; consensus; "Disagreements ... bring it to me. Valid disagreements and conflicts are **good**!" L392 "wherever I myself have uncertainty, I try **not** to specify"; "Use your best judgment" most successful; pathfinding "will ultimately save us in the end": start & destination = "the big bulk of what someone needs to share a story". tests: wrecking ball OK. L682: reject Option A/B premise as often as he does. History must be truthful, ugly.
- 12-10.1 L927: root = code reviewer; breadth. L1004: root "welcome and encouraged to visually nitpick".
- 12-11.1 L432 ***: folders as "an absolute _landmine_: the browser halts ... before a _big_ redraw". L486: camera centred on subjects; a FROM/TO link "navigated ... as a series of 'next'/'back' interactions".
- 12-11.1 L970, L386 ***: "The fact that the best sincere attempt to make a useful world map so far (and it was _crazy useful_) was manual should haunt us." "More coherence is needed in the overall vision."
- 12-11.1 L1080: "Anytime I see us doing the same thing in more than one way, I get suspicious."
- 12-11.1 L1214: gate max 30 min. L1342 "slimmer instruction, more freedom, and simple back-and-forth dialogue". L1374: "I actually learned a little with those links!"
- 12-12.1 L41: "I'd ask that you tackle the obvious stuff before you come to me with proposals".
- 12-12.1 L132 ***: Turn 4, the north star: "The UI/UX grand unification. Or the non-grand-unification and the separation into better concepts"; hard invariants only two: root's record, owner's `git push`. "Everything else is open for you to learn and experiment".
- 12-12.1 L884: "/goal claimed itself solved in under 2 hours. I set that with the aim of stimulating highly independent continuous improvements". "Doggedly continue"; "Propose radical changes". => stops too early.
- 12-12.1 L982, L1029 ***: simplified page preferred by testers: "Quite lame"; "ruthlessly disorienting ... no regard for the need to see persistence of the last elements"; "It felt oversimplified". mastery. measure clicks not opinion.
- 12-12.1 L1271, 12-13.1 L3014: rule: "if there is text on the screen, you can click it and it *does something*".
- 12-12.1 L2203 ***: link opens at world map, zooms by itself to first step; "Next" performs the zooms, goes out by the door, over to next system, into it, "*and back*!"; also 2D "isolates" spanning multiple systems in one view. L2251: one-hop framing rule elegantly keeps last item in frame.
- 12-12.1 L2375, L2443: doors one-way? light by number of windows.
- 12-12.1 L3044: tilted cards "WHAT A JOY!!!"; L3169 "papering over the problem with more gloss".
- 12-13.1 L991: "Historian helped ... and the root agent stopped 14 minutes after my last prompt. If there are things which are obvious to keep going on, please keep going. I respect ... your choice to raise these design forks". L1559: "I feel like you have once again stopped a tad bit early." => NIGHT that stopped early = mild fault.
- 12-13.1 L1559 ***: "electron cloud(s) ... *must* become the membrane(s) surrounding the 2D local map cards"; primitives opaque except windows. L1635: "the actual *needs* of the end user and the types of stimuli which are experienced as pain points by the user have changed very very little." L2159: "then this must not be the right approach".
- 12-13.1 L2581: trees/rivers: no scenery unless measured.
- 12-13.1 L2781: no single meaning for doors/offers at world level = fault line. L2948 "if our software cannot hope to do function X reliably, we must not attempt to do function X".
- 12-13.1 L3218, L3355: overnight; L3845 result: "An absolute joy!" NIGHT THAT WENT WELL: landed, films, honest open items.
- 12-14.1 L453: compare two versions of same project (his game) again (cf 02-24.1): alignment/diff. L506 evolve organism.
- 12-14.1 L536: humble ingredients permuted. L869: ripoff's reveal of connections "ricocheting down to the local map ... if this symmetry of function can be achieved, it is a further unification".
- 12-15.1 L280, L927: "Go absolutely nuts with usage"; "Machine is yours for the night" -> crash of harness in the morning. L320: should/can/has. L1095: Paper = eye exhaustion; print idea L1292; L1382 ***: "we still have BOATLOADS of un-unified materials/probes/experiments all playing into a navigational 'grand unification'". L1423 "I feel like we've talked about that before as well."

## Parts 32 and 33 (2026-12-15 L1593 to 2026-12-23)

- 12-15.1 L1678: offers/uses marks: "generally underwhelmed with all options"; wants an equivalent "at many scales of the map(s)". L1977 come out of 2D back into the world map?; pinned panel text should carry you. L1994 connectors only on hover/click.
- 12-15.1 L2134 ***: "making connectors more like first-class citizens"; "most text is a claim of fact and most claims of fact must lead somewhere".
- 12-15.1 L2398: connection type: "a big difference between *being* something and *calling* something. But right now, there's no way for the eye to see that intuitively." L2466 "Pushing back is **awesome.**!"
- 12-15.1 L2514, L2744, L2771: Internals: "underwhelmed"; expanding internals = confusion with symbol pills; matrix views "extremely pleasant to the LLMs!"; "what *isn't* our app?" ignored.
- 12-15.1 L3179: wants larger team (5-10?). L3234 "not able to get quite enough *proactive* subagent activity". L3276 bottleneck = safe-commit.
- 12-16.1 L12: wide mixed team, theme "grand unification", ingredients. L161 full permissions. L368 *** NIGHT permission: "continue to hillclimb and goal-seek this thing as you see fit"; caution: LLMs hype one another; "I, the user, rejected _profound_ amounts of work outputs"; "To get this done to my standards is different than getting this done to the root agent's typical standards."
- 12-16.1 L556: rejects time limits set by agents. L736 morning after: "a lot of good incremental improvements ... but the _visual unification_ seems still far off."
- 12-16.1 L793 ***: hovering a membrane, only later sees sunlight; "unification needs to really worry itself with continuity of lighting"; "THIS. This is what I was aiming for."
- 12-16.1 L823, L841 ***: several maps as subsets of the one; hyperlinks to repos/docs in panel, distinct look for external links vs pills; boss sent it to CTO: "stunned at how instantly understandable it was"; "generated/scanned/measured structure _and_ the hyperlinks for authored structure was true genuine magic"; "How do we get this happening in CICD?".
- 12-16.1 L877: 3D local map "is a blast, it is _by far_ the hardest to navigate in or know what you're looking at".
- 12-16.1 L923: Bounce on/off no visible difference; "I just didn't know what "Follow" and "Next" and "Gather" meant, and I'm literally here watching it get built." L951 don't reinvent the browser's print.
- 12-16.1 L979: agents good at link-driven/text; hard ones are visual/spatial/exploratory.
- 12-16.1 L1039: "what are you waiting for?" L1209 *** visual history: "How long is too long to mine at refining the same visual before you're back to the drawing board?"; "very productive but very incremental"; option for radical change, "such freedom comes with high responsibility to stay aligned with the user vision".
- 12-17.1 L12 left click most frequent. L233 "Use your best judgment and learn so your best judgment gets better." L674 prototypes (Diorama, Continuous, Membrane lens) none better than what we have; toy examples "suffer when placed against real examples"; "There is not one perfect sauce, only perfect _sauces_"; 3D local layout unsolved "finding what we're looking for".
- 12-17.1 L690, L726 *** NIGHT: "Work autonomously ... Continuous improvement is possible without user intervention for quite a long period, so long as the agents remain aligned"; "propensity to really want to scope its goals small. Keep pushing the software forward until there are no more obvious things left to fix, especially in the domains of UI/UX."
- 12-17.1 L1843, L1975, L2231: submodules: socratic; minimise asking the user questions, but precedent for clarifying questions. L2947 root must be proxy for owner -> root+historian could collapse. L3038 "Use your best judgement" >>> hard rule. L3728 historian shallow: "Unimpressed".
- 12-18.1 L12 "release-ready", best judgment, learn, curious. L825 Start.html "didn't find it wildly transformative".
- 12-18.1 L1132 ***: door into local map "extremely sudden and surprising ... 'wait how did they do that?'"; "relentlessly difficult problem"; Knowledge Center: "wondering where the heck it had gone"; ripoff in full: ONE line between two systems (rule of thumb, broken twice, L1303 "unsettled"); no lines by default; hover previews+dims, click pins; same click unpins while panel open; text only when near; same rules for all; "Making this _exploratory/discovery-based by default_ has had the absolute biggest impact on the time it takes a colleague to understand and the probability that a colleague will bounce off".
- 12-18.1 L1303 ***: no panel open = all pinned undimmed. "Do you see how this simple interaction set might potentially be applied in places like the 2D local map ... starting from 'Structure' and letting 'Flow' emerge automatically as a result of pinning interactions built up one at a time". moon: "I don't want my voice to be too loud".
- 12-18.1 L1406, L1429: day/night slices; links that override display. L1588 ***: 3D local map: "causative for by-far-the-most UX frustrations"; "navigational continuity _into_ and _out of_ 2D ... unsolved, big time. This haunts us."; authored steps walkthrough: "making it easy to create such a walkthrough sounds very nice. Still not sure how though"; made at work "went well beyond what a pathfinder path could have detected". L1754 "**Why does each view exist in the first place?**"; "I struggle to visualize".
- 12-19.1 L12 *** : 4 options "major regressions from a UI/UX standpoint"; what he sees in browser differs from agent's plates. L1068 "nightmare fuel!". L1216 ***: metrics? "irreconcilably different between the ways LLMs of today perceive ... and a human would"; "going off the rails"; "Why can't a regular mildly technical competent adult colleague not have total understanding of our systems at work?"
- 12-22.1 L13 ***: no subagents; one mind internalises roles; "In recent weeks, things began to fall off the rails a bit. Why? Because the user was looking less and allowing delegation of more." expanding symbols down to the last field; stack = array; 2D map upper bounds not reached; semi-technical business colleague.
- 12-22.1 L132: open to pinning rearranging 2D ("willing to nudge"); a trial "so trite and so silly that I literally didn't respond"; "I am not going to donate colleague time"; "I can and should put more of my attention into the outputs at more proximal timepoints".
- 12-22.1 L188, L317 ***: needs stable; "when you are historically informed ... the path forward is obvious, and you simply take it. (How can one know that? What prior permissions has the user given in the past, and to what outer extents?)"
- 12-22.1 L357: one subagent, equal. L395 stop check: transcript read, precedent searched. L766 ***: 2D map "much less painful"; "universe shifts around me"; "continuity of frame is _a_ value"; "still hella busy"; autopilot mess; agents underestimate own visual ability; virtual cards around the parent.
- 12-22.1 L1000 wires bundled as thickness, IF "REALLY EASY to follow the connections of one symbol". L1040 ***: camera travels along wire start to destination; easy to cancel; "taking control away from the user is something I wish to minimize"; Sekiro; narrativize to a colleague. L1062 rhythm; L1100 hide the layout work behind the zoom.
- 12-22.1 L1257 ***: "a long way to go before it's better than the prior best"; collapsing "overaggressive"; "overabstraction ... less real estate usage but substantially more cognitive load". Ride: "Feels good!" (check which).
- 12-23.1 L13: tried something "It was okay? A little unpolished UX-wise and it wasn't clear how to make them go away" (= expand symbols? check). "much remains unsettled" vs "much has precedent". **blast with the biological-looking 3D**, maybe wrong about "visual rhythm"; layout 3D "unsolved as ever".
- 12-23 second message (pasted in my brief): could feel the compactions; night; "perceived situation of being dinged for overdelegation"; "still trying to find the right demarcation lines between what I do and what I let the agents do."

## The owner's own first test, tried today

On 2025-11-17 (L493) the owner named one test of success: from a JavaScript value that arrives through a hidden field, back to its entry in `Web.config`. Asked again on 2025-12-16 L1195. I put it to `dist/cli/live-documentation.cjs` (built 2026-12-23 01:37 UTC), scanning copies of our samples outside the repository, with `scan`, then `inspect --from <script> --to <config>`.

| Sample | How the script reads the field | Answer |
| --- | --- | --- |
| `tests/integration/fixtures/webforms-appsettings/workspace` | the field's id written in `getElementById` | the right path, 3 hops: script, page, code-behind, `Web.config` |
| `tests/integration/fixtures/razor-appsettings/workspace` | the same | the right path, 3 hops |
| `tests/integration/programs/csharp/webforms` | a one-line helper, `readHidden('ClientConfigHidden')` | "No path found between src/Scripts/appConfig.js and src/Web.config, either way. Nothing reported unread on the 2 files a path could pass through." |
| `tests/integration/programs/csharp/estate` | a one-line helper, `serverValue("GatewayBaseUrlHidden")` | a true path, but another one: script, `PaymentsController.cs`, `Globals.cs`, `Web.config`. It follows the payment request and not the value. The page is linked to the script only through its form. |

- `--from portal.js#gatewayBaseUrl` is refused: "exposes no symbols". The variable is inside a function.
- `--to "Portal/Web.config#Portal.GatewayBaseUrl"` answers honestly: "File path only ... The references do not follow one row through every file."
- `docs/architecture/sample-programs.md` line 66 says the helper form "remains unlinked by design". The answer above does not say so to the person who asked.
- The owner asked for the value itself ("its original true plain string value"). The scan holds no values, by a decision of ours.
- Not checked: what the page (as opposed to the command line) says for the same question.

## Counts used in the findings

- Days on which an owner message has "pathfind", "Oracle of Bacon", "entire path" or "along that connector": 26, from 2025-11-17 to 2026-12-22 (a word search over the 33 parts; other wordings are missed).
- Complaints that the picture jumped, reshuffled or lost what he was looking at, from these notes: 2025-11-21, 12-17, 2026-01-26, 03-17, 03-26, 03-27, 09-30, 10-02, 10-08, 11-03, 11-08, 11-22, 12-11, 12-12, 12-22. Fifteen days.

## A correction to the note on 12-13.1 L3355 and L3845

I had written that the night of December 13 "went well: landed, films". I opened the record to check. The night itself was the historian's reading, full test runs and local merges. "An absolute joy!" answers one annotation, on the window and membrane experiment (`dist/Windows/Follow.html`), which was made earlier that day.

## Reading an id through a helper: what changed on real sites

**Who decided the old limit.** Nobody. On 2026-09-27 (605ff092d) the sample's guide said of this hop "One is still invisible". The condensing of the guides on 2026-12-07 (667d912a1) turned that into "remains unlinked by design". No conversation holds such a decision.

**What changed on 2026-12-23.** The reader follows an id back through the script's own functions and constants. It reads jQuery's `$("#id")`, `.master` and `.htm` pages, and both kinds of quote. It matches the id's case, and `data-id` no longer counts as an id. An id several pages hold goes to the ones that load the script, or to none and is said.

Script and page pairs over the pinned public sites in `~/.cache/live-documentation/real-repositories`, old reader against new. The pairs come from a walk over every script of each checkout, with nearby pages found on disk. The last two columns are what the strict scan of the same site said afterwards; a scan can leave out files that the walk read.

| Site | Scripts | Pairs before | Pairs now | Gained | Lost | Scan: ids not fixed by the text | Scan: ids several pages hold |
| --- | --: | --: | --: | --: | --: | --: | --: |
| DNN Platform | 1,983 | 4 | 15 | 11 | 0 | 129 | 2 |
| mojoPortal | 1,138 | 0 | 4 | 4 | 0 | 113 | 0 |
| BlogEngine | 954 | 2 | 30 | 28 | 0 | 35 | 20 |
| BugNET | 226 | 0 | 0 | 0 | 0 | 43 | 0 |
| WebsitePanel (whole checkout) | 70 | 0 | 0 | 0 | 0 | 44 | 0 |
| Subtext | 111 | 16 | 5 | 0 | 11 | 27 | 6 |
| eShop (modernizing) | 195 | 0 | 0 | 0 | 0 | 92 | 0 |
| .NET samples (the scan takes only the WCF part) | 31 | 0 | 1 | 1 | 0 | 0 | 0 |
| News Articles | 9 | 0 | 0 | 0 | 0 | 18 | 0 |
| Appleseed | 822 | 19 | 7 | 3 | 15 | 192 | 10 |

- I read every gained and lost pair by the names of its files and ids, not by opening each script. The 47 gained read as a script and its own page, such as DNN's `Subscription.js` and `Subscriptions.ascx`.
- Of the 26 lost, 18 were false and 8 were true. FCKeditor's `fck_link.js` and `fck_select.js` account for 12 false ones: they were drawn to the dialogs for images, Flash and buttons. The other 14 join seven scripts to `fckeditor.html` and to `fckeditor.original.html`, a variant of it. Six of those scripts are loaded by one of the two pages, and `fckadobeair.js` by both. The pages load them with a function call, `LoadScript( 'js/fckadobeair.js' )`, which the reader does not follow, so it cannot tell the pages apart. These ids are now said as "several pages hold" instead of drawn.
- `npm run proof:real-repositories -- --strict` on all 20 sites ended with exit code 0. Against the December 22 run, every checked line stands as it did, no false line is drawn, and the only new notices are the two in this table.
- Reading jQuery with the old rule would have drawn each BlogEngine controller to up to nine views, since every view holds an element `form`.

## A design question left open: which way did the path follow?

In the estate sample, `portal.js` reaches `Web.config` two ways, both true.

1. Three steps, the one shown: `portal.js` calls the routes `api/payments`, `PaymentsController.cs` uses `Globals`, `Globals.cs` reads `Web.config`. This is the payment request.
2. Four steps, never mentioned: `portal.js` reads `GatewayBaseUrlHidden` on `Default.aspx`, whose code `Default.aspx.cs` uses `Globals.GatewayBaseUrl`, which `Globals.cs` reads from `Web.config`. This is the value, and the owner's question.

The answer lists files. It doesn't say what joins each step, or that a second way exists. Asking for the key `Portal.GatewayBaseUrl` still gives way 1, with "The references do not follow one row through every file". Three things could be done, from small to large:

- **Say what joins each step**, as `--json` and `--held` already do: "portal.js uses PaymentsController.cs (POST api/payments)". A person then sees it is the request.
- **Say that another way exists**, one step longer, and where it leaves the first. The owner asked on 2026-02-24 (L3199) why one path is shown of several, and about paths one or two steps longer. `Memory/ideas.md` holds an unchosen design for drawing them.
- **Follow the value itself.** `Page_Load` writes the field and the script reads it, so the value runs against one arrow and along the next. A path today keeps to one direction. The scan also does not tie the page's field to the field of its designer file (`hand-verified-misses.json`).

The first two change the wording on the page and at the command line together, so they need one decision.
