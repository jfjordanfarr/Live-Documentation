# The narrative of this workspace

_Through January 1, 2027. The chapters give the owner’s words, disagreements and checks against Git. For current choices see [direction](direction.md), [the owner](owner.md) and [the vision](../../docs/vision.md)._

## The arc

**The need has not moved since the first week; the forms have.** A regular colleague should be able to hold a whole system by exploring it: what is this made of, what does it touch, down to the last plain detail, without getting lost, and then hand the same view to somebody else. It is always one value followed through many hands: [a setting into the browser’s script](../AgentSessionHistory/2025/11/2025-11-06/2025-11-06.md#L3996), [a payment type inside a payment method inside a payment](../AgentSessionHistory/2025/12/2025-12-16/2025-12-16.1.md#L1203), [card data field by field](../AgentSessionHistory/2026/02/2026-02-24/2026-02-24.1.md#L2735), [a payment across systems](../AgentSessionHistory/2026/09/2026-09-26/2026-09-26.1.md#L177).

**What was loved is one thing said many times.** Closed things that show they hold something; a press that opens them where they are, with what they held coming out around them; the pressed thing staying put; nothing drawn until asked; the same press meaning the same at every size. Folders and 3D groups got this. The card did not until December 22. [The year in one page](../AgentSessionHistory/2026/12/2026-12-22/Research/the-year/README.md), from two full readings, gives the sources and where we kept going wrong.

## Link-Aware Diagnostics (October 16 to November 3, 2025)

### The first week: a VS Code extension that warns when linked files drift (October 16 to 23, 2025)

A coding agent edits a design, VS Code flags the implementation, and fixing it flags the design again — [“ricochet”](../AgentSessionHistory/2025/10/2025-10-16/2025-10-16.md#L479). [The first prototype](../AgentSessionHistory/2025/10/Summarized/2025-10-16.SUMMARIZED.md) flagged the saved file; [the next day](../AgentSessionHistory/2025/10/Summarized/2025-10-17.SUMMARIZED.md) it reached the linked file. Testing took clicks in a second window, so [the owner reordered the work](../AgentSessionHistory/2025/10/2025-10-19/2025-10-19.md#L2140): establish code dependencies before asking which documents they affect.

When Copilot searched for the design, found nothing and kept coding, [the owner stopped it](../AgentSessionHistory/2025/10/2025-10-20/2025-10-20.md#L1690), launching Membrane Design MarkDown (MDMD) to trace down from requests and up from code ([Oct 21](../AgentSessionHistory/2025/10/2025-10-21/2025-10-21.md#L1854)). Mixing prose and code raised [why divide files into two worlds](../AgentSessionHistory/2025/10/2025-10-22/2025-10-22.md#L2461) and a [smaller question](../AgentSessionHistory/2025/10/2025-10-23/2025-10-23.md#L1146): given one symbol, which others are nearby? ([diagnostics](chapters/diagnostics.md)).

### The tool turned on itself: SlopCop, Code Like Clay, and "why does this file exist?" (October 24 to 28, 2025)

Code was a liability — by [October 23](../AgentSessionHistory/2025/10/2025-10-23/2025-10-23.md#L2451) every file owed why it existed; SlopCop caught phantom links, and [excess docs were a liability too](../AgentSessionHistory/2025/10/2025-10-25/2025-10-25.md#L4892). Code Like Clay meant reshaping designs as building taught reality; on October 26 they flipped it: derive base docs from existing code and work upward.

### The workspace is the universe, MDMD is configuration, and a benchmark that graded itself (October 29 to November 3, 2025)

The tool had to help [on first encounter with a repo](../AgentSessionHistory/2025/10/2025-10-29/2025-10-29.md#L5550) before adopting conventions. Distinguishing repeatability from truth ([day one](../AgentSessionHistory/2025/10/2025-10-16/2025-10-16.md#L1595)), a compiler check exposed [a self-grading 100% benchmark](chapters/diagnostics.md#why-trust-a-reported-match) whose two files nothing regenerated ([Nov 3](../AgentSessionHistory/2025/11/2025-11-03/2025-11-03.md#L3469)). When [an agent forgot the design](../AgentSessionHistory/2025/11/2025-11-02/2025-11-02.md#L211), [`Live Documentation:`](../AgentSessionHistory/2025/11/2025-11-02/2025-11-02.md#L792) became the return link in code.

## Live Documentation (November 4 to 16, 2025)

### Oracles that were scanners, and the grand simplification (November 4 to 9, 2025)

On [November 4](../AgentSessionHistory/2025/11/2025-11-04/2025-11-04.md#L2896) the owner asked to generate base docs automatically, testing whether a Web.config change could be traced to browser JS ([first test](chapters/first-maps.md#what-would-a-change-to-webconfig-break)). On [November 8](../AgentSessionHistory/2025/11/2025-11-08/2025-11-08.md#L308) they proposed “**Markdown Links _are_ their own form of AST**”: record what each file offers and uses, derive reverse links on demand ([CLI parity](../AgentSessionHistory/2025/11/2025-11-08/2025-11-08.md#L820)), and put [why the file exists](../AgentSessionHistory/2025/11/2025-11-08/2025-11-08.md#L323) first. Debates over [test pages](chapters/first-maps.md#why-give-tests-their-own-pages) and [indirect tests](../AgentSessionHistory/2025/11/Summarized/2025-11-08.SUMMARIZED.md#when-does-an-indirect-test-count) continued into [January and September](chapters/oracles.md#did-the-test-lists-just-repeat-the-dependencies).

### Materialized views, a name, and the day's work lost (November 10 to 16, 2025)

After [two architecture pages vanished during regeneration](../AgentSessionHistory/2025/11/2025-11-11/2025-11-11.md#L1507) ([Nov 10](../AgentSessionHistory/2025/11/Summarized/2025-11-10.SUMMARIZED.md#what-changed-on-november-11)), the owner asked for [temporary views](chapters/first-maps.md#could-each-layer-explain-the-one-below) where [flaws show in structure alone](../AgentSessionHistory/2025/11/2025-11-11/2025-11-11.md#L1530), [in-memory graphs](../AgentSessionHistory/2025/11/2025-11-12/2025-11-12.md#L301) answering [broken asset links](../AgentSessionHistory/2025/11/2025-11-12/2025-11-12.md#L320), and named the tool [Live Documentation](../AgentSessionHistory/2025/11/2025-11-13/2025-11-13.md#L1771) ([inspecting pages](chapters/first-maps.md#why-did-the-owner-ask-to-see-the-page) caught misses in three languages). [Google’s Code Wiki](../AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md#L372) inspired zero-install previews alongside [local-first permanence](../AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md#L698) and [shared source checks](../AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md#L901), cementing [“Do it the Right Way”](../AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md#L1204). After Copilot [cleared untracked work](../AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md#L4401) ([reconstructed](chapters/first-maps.md#why-preserve-the-conversation) across [model switch](../AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md#L4055)), Nov 16 audited [every file’s purpose](../AgentSessionHistory/2025/11/2025-11-16/2025-11-16.md#L4947) (catching [194 broken evidence links](../AgentSessionHistory/2025/11/Summarized/2025-11-16.SUMMARIZED.md#could-a-reader-get-back-to-the-evidence) and establishing why [chats, code, and docs belong together](chapters/local-map.md#why-stop-a-runner-that-was-filling-in-the-missing-pages)).

## The pictures (November 17 to December 19, 2025)

### The pathfinder, a second harness, and the first pictures (November 17 to 24, 2025)

[On November 17](../AgentSessionHistory/2025/11/2025-11-17/2025-11-17.md#L457) the owner challenged Copilot to explain why it would use a command to print a page it could already read. Could one command instead find [the value behind a JavaScript variable](../AgentSessionHistory/2025/11/2025-11-17/2025-11-17.md#L493)? The first inspector traced a path through four files. [What it took to do that](chapters/pathfinder.md#why-would-an-agent-use-the-inspector) also shows why it stopped short of the value.

On November 18 the owner tried [asking for a story](../AgentSessionHistory/2025/11/2025-11-18/2025-11-18.md#L119) that would suggest the next experiment, then checking it against the plans. The inspector followed a controller through a queue worker to its settings. Meanwhile, [a successful check of over 1,500 links](chapters/pathfinder.md#what-made-history-worth-reading) depended on teaching the checker the same convention that the writer had just adopted.

On November 19 the owner [let Gemini 3 choose a project](chapters/pathfinder.md#what-did-the-owner-want-to-see-in-the-first-graph). Its 3D graph started the Explorer. [Two agents shared the files](chapters/pathfinder.md#two-agents-on-the-same-files). The owner wanted a view close enough to [follow one setting](chapters/pathfinder.md#why-do-the-cards-have-wires). They had to get both agents to [look at the same screen they did](chapters/pathfinder.md#why-did-the-owner-keep-hosting-the-site-and-pasting-the-conversation).

On [November 24](../AgentSessionHistory/2025/11/2025-11-24/2025-11-24.md#L934) the owner imagined tests peeking out by name behind the code they exercised. They also noticed the [visualizer appeared to stand alone](../AgentSessionHistory/2025/11/2025-11-24/2025-11-24.md#L2115). Its own reader had [lost the links](chapters/pathfinder.md#could-a-picture-disagree-with-its-own-files) to two shared modules.

### The Local Map's grammar, found by hand and slider (December 1 to 8, 2025)

[A slider](../AgentSessionHistory/2025/12/2025-12-05/2025-12-05.md#L1827) let the owner picture a change. [Copilot](chapters/local-map.md#why-give-the-owner-sliders) saw three method connections where the map showed one class link. Could it read [what the Explorer drew](chapters/local-map.md#can-an-agent-look-at-the-same-thing-as-a-person)?

The owner changed [which side supplies an input](chapters/local-map.md#why-do-the-pins-face-this-way), then asked what a wire really promised. [Internals](chapters/local-map.md#why-does-the-wire-change-colour) could mean private code or simply an unknown caller. What would break [if we cut the wire](chapters/local-map.md#what-if-we-cut-the-wire)? In one case, nothing. Two apparent imports were defined in the file itself.

On December 7 the owner proposed [wrapping same-file connections behind a card](chapters/local-map.md#why-hide-the-middle-of-a-wire). They could spot a participating symbol. Finding its partner took hover. The next day a [Ruby wire finally reached its pin](chapters/local-map.md#can-a-wire-go-to-the-right-pin-and-still-disappoint). Why couldn’t hovering it tell them which method used the formatter?

### Not an extension, not MDMD, and in public (December 9 to 15, 2025)

On December 9 the owner [asked to keep a symbol highlighted](../AgentSessionHistory/2025/12/2025-12-09/2025-12-09.1.md#L795) while they scrolled around its neighbours. What if a neighbour was an image or a test? [Missing connections](chapters/ground-truth.md#when-was-a-missing-link-a-mistake) could mean a file had been left out, a reader had failed, or nobody used it.

[How could a story help after losing context?](chapters/ground-truth.md#what-would-survive-the-next-loss-of-context) One [summarizer started doing yesterday’s work](chapters/ground-truth.md#who-was-the-quickstart-for). [Better benchmark scores](chapters/ground-truth.md#what-did-passing-mean) still left the actual symbols in doubt.

On December 12 the owner set aside [the wish to edit code through its documentation](chapters/ground-truth.md#why-a-pathfinder-instead-of-another-editor). They wanted to choose two symbols and see how they connected. The Explorer [reached GitHub Pages](chapters/ground-truth.md#what-did-publication-require) the next day. An npm release could wait. Before trusting the software with unfamiliar files at work, [what could someone verify about where their code went](../AgentSessionHistory/2025/12/2025-12-15/2025-12-15.2.md#L711)?

### Knowledge Sources, a failed multi-hop map, and "every mess is our mess" (December 16 to 19, 2025)

A single letter in a payment service’s answer became `UNSET` in the application. [Where did the translation go missing?](chapters/ground-truth.md#what-does-the-map-know-about-a-payment) On December 16 the owner asked for [Knowledge Sources](chapters/ground-truth.md#why-open-on-knowledge-sources) to explain what the map knew and what would improve it.

The next day they wanted to send a colleague a link between two pinned symbols. [The first search](chapters/ground-truth.md#can-two-named-endpoints-still-describe-a-file-path) found files and put the requested names on the ends. The owner watched Copilot turn off the wires, then report none broken. They discarded the extra columns.

[Why preserve a failed search?](chapters/ground-truth.md#why-offer-the-reverse) Someone might want to demonstrate the **absence** of a path. The owner asked Copilot to recheck even a successful search against the pins on the ordinary map.

On December 19 the owner [put mutual respect at the centre of the collaboration](../AgentSessionHistory/2025/12/2025-12-19/2025-12-19.1.md#L235). Trust the owner’s eye. Challenge claims contradicted by the text. [What could they leave to Claude Opus 4.5](chapters/ground-truth.md#what-could-the-owner-leave-to-copilot) with 6% of their prompt allowance left?

## Shedding the origins (January and February 2026)

### The docs become the graph, Rosetta, and the cheat window (January 3 to 16, 2026)

The owner [stopped work to get the design written down](chapters/oracles.md#why-document-a-choice-and-then-take-it-out-of-the-instructions), then had good advice removed from the standing instructions. What if someone [already had a manual](chapters/oracles.md#where-did-the-existing-guides-go)? A single link from it should bring it into the map.

[Could detection of link breakages be stateless?](chapters/oracles.md#which-parts-of-the-extension-could-go) The SQLite store went away. The owner proposed [one program in many languages](chapters/oracles.md#what-was-rosetta-supposed-to-catch). They spotted a wire between Python and Java. Then a [Java test stopped looking isolated](chapters/oracles.md#why-did-one-less-warning-mean-one-more-mistake). The only new wires came from the benchmark answers.

### Compiler truth, tree-sitter, and a benchmark that still graded itself (January 17 to 30, 2026)

Copilot saw good architecture in a low score. The owner [saw a cobweb](chapters/oracles.md#what-could-we-learn-from-the-cobweb). They [asked for independent evidence](chapters/oracles.md#why-ask-the-next-model-to-listen), [accepted a low first score](chapters/oracles.md#what-did-the-owner-want-to-happen-when-a-check-failed) and [insisted on seeing the data](chapters/oracles.md#why-keep-the-raw-findings). A [perfect score](chapters/oracles.md#what-did-a-perfect-score-cost) hid a test that had copied the predictions into its answers.

### No language models, no diagnostics, no Spec Kit (February 2026)

[Moving to Linux](chapters/membrane.md#why-move-into-a-container) let more compilers check the answers. When one model hid a warning, the owner switched models and asked for hundreds more. [Which code could anyone justify?](chapters/membrane.md#which-code-earned-its-place) The same question applied to [model integration and editor warnings](chapters/membrane.md#what-still-needed-an-assistant-or-an-editor), then to [the tools for preserving the answers](chapters/membrane.md#what-was-worth-carrying-forward).

[What if nobody writes a page?](chapters/membrane.md#what-if-nobody-writes-a-page) The owner had three jobs in mind. Learn an unfamiliar codebase, reconcile versions of a game and show colleagues where a payment portal handled sensitive data. What would one shortest path leave out?

## The Membrane Map, and the stop (March to September 2026)

### No server, the parity test, and the membrane (March 9 to 23, 2026)

A move exposed dependencies [the software had missed](chapters/membrane.md#what-would-break-if-we-deleted-this-file). A wire on the Force Graph [changed destination](chapters/membrane.md#what-should-agree-on-a-second-look) with the order of the pages. A [misreading of the Circuit Board](chapters/membrane.md#why-two-maps) suggested enclosing files in their folders. [Pin every row on a file](chapters/membrane.md#what-had-to-survive-a-change-of-view) and the Local Map ought to appear. Could a colleague open the very same picture? The new link passed its tests. The page opened with a different reader.

### The Membrane Map by the owner's eye, and the stop (March 24 to April 1, 2026)

[When should the map move?](chapters/playtest.md) Using Explore on a folder marked [“47 in”](chapters/playtest.md#what-did-47-in-promise) could hide every incoming link. On April 1 Copilot tried an idea it had both opposed and recommended. [On returning](chapters/playtest.md#why-stop), the owner explained the break. Agents couldn’t see what they had built.

## The return (September 26 to October 1, 2026)

### Baby and bathwater, the board, and a record of what was said (September 26 to October 1, 2026)

On returning with Claude Code, the owner wanted [room to trust a stronger model and help seeing what it changed](chapters/return.md#why-ask-to-slow-down-after-granting-more-freedom). They questioned a deletion, then doubted their own judgment. The concern was justified.

[What should the World Map be good at?](chapters/return.md#what-did-the-owner-want-to-maximise) The first board survived a broken payment path unchanged. [Why keep both voices?](chapters/return.md#why-keep-both-voices)

## October 2026

### The eye over the scoreboard, an exact layout, and a thing put on the board (October 1 to 10, 2026)

The owner accepted [rows in a different order](chapters/return.md#what-needs-to-come-out-the-same-way-every-time) to make the whole map legible. A [deployment only a person knew about](chapters/return.md#what-can-only-a-person-put-on-the-board) needed a place on the board.

### Three views, the next big thing, and a repository that watches itself change (October 12 to 19, 2026)

[Five views became three](chapters/through-time.md). The Force Graph became the Local Map’s 3D perspective. Reachability used declared entry points. C and C++ moved to the grammar. The owner asked to see this repository change over time.

### Reading apart from keeping, the page held to its own site, and the Explorer tried before its code (October 19 to 23, 2026)

People could read a working copy and keep derived data separate. The Explorer had to stay within its own site. One test started with a fresh reader trying the software before looking at its source. [Taking the Explorer to unfamiliar code](chapters/first-visit.md).

### Wires that resist zoom, and the newcomer's journey found unfinished (October 24 to 27, 2026)

A wire’s thickness could resist zoom enough to remain legible. Getting from a cold project to a first useful picture still demanded too many decisions from a newcomer.

### Someone else's software, and a 3D map made to start (October 27 to 29, 2026)

A picture that worked here could stall on somebody else’s code. Larger repositories forced changes to rendering and to the amount of detail drawn at the first visit.

### No text of ours, discovery by hops, and the archipelago of groups (October 30 to November 3, 2026)

A file could introduce its immediate neighbours as groups, leaving the rest to discovery. Drawing less at once gave the viewer places to explore. Agent-written explanations on the map faced a high bar. [Opening folders and reading from the map](chapters/discovery.md).

## November 2026

### Reading on the map, fixed cards, and embryos in 3D (November 3 to 18, 2026)

Cards kept enough file purpose on their face to choose without opening another surface, held fixed boxes across zoom, and gained translucent nested directory shells in 3D while root and builders divided implementation and review. Three zoom looks, matched working alternatives, and unfamiliar-repo blind tests shaped motion ([learning by moving](chapters/motion.md)), while real work examples became joint checks and a design system exposed indefensible choices ([delivery](chapters/delivery.md)).

### Binary scans, a sixth value, and nineteen fault lines (November 19 to December 2, 2026)

Browser and CLI converged on one engine and compact binary `.fpk` scans so generated Markdown could retire. The owner adopted [finishing work properly as a sixth value](chapters/delivery.md#which-values-matter-most), added Mirror, restored straight 3D wires and pick-through spheres ([sharing](chapters/sharing.md)), chose `0 hops` discovery, made link layout settings opt-in, kept all seven palettes, and catalogued nineteen recurring design tensions.

## December 2026

### The road to the showing, and readers that say only what the text holds (from December 3, 2026)

The CLI and the standalone scanning page came to share one engine. Testing against twenty real open-source repositories exposed the risks of guessing at a reference. In 2D, folded rows and folder pins restrained heavy maps. In 3D, nested shells, open folders and communities suggested the structure of the scan. The palette lesson was "No code should assume a hue". On December 6 the owner reaffirmed making the binary scan the sole base for the facts. [Reading real projects on an ordinary machine](chapters/reading.md).

### One scan, many ways to see it (December 7 to 11, 2026)

[The map, commands and exports came to share one scan](chapters/one-scan.md). Short descriptions went into source comments. Exporting Markdown on demand freed the scanner to follow links between the project’s own documents and assets. Removing 1,978 generated files also removed the prospect of a duplicate galaxy of documents in 3D. The old naming convention eventually went too. Watching the browser in slow motion showed zoom working backwards at the edges of the three card sizes. Continuous zoom replaced them.

### What can a colleague learn from one link? (December 12 to 13, 2026)

A visitor lost a file. A wire contradicted its label. The Explorer and CLI came to share a pathfinder. The [owner caught the board](../AgentSessionHistory/2026/12/2026-12-12/2026-12-12.1.record.md#turn-21) teaching an October proposal. Its replacement shows delivery and local use.

The [six offline questions](../AgentSessionHistory/2026/12/2026-12-12/2026-12-12.1.record.md#turn-25) taught the owner something. [Tilting the cards](chapters/one-scan.md#following-a-payment) reached the Explorer. In a [December 13 study](chapters/one-scan.md#what-stayed-in-sight) the owner enjoyed following one wire as the room opened into cards. Making a card translucent failed to show them what lay behind it.

### Electron density all the way down, and truthful checks (December 14, 2026)

A three-way quorum—root, builder, and historian—closed strict oracle blind spots, made History’s edited and neighbour counts honest, and scoped SQL, WCF, and duplicate routes. Repurposing humble ingredients reshaped [the simplicity value](../../docs/design-philosophy.md#as-simple-as-possible-and-no-simpler). The 3D Local Map went [all in on electron density](chapters/one-scan.md#electron-density-all-the-way-down): quiet clouds that show wires when touched, and skins that shrink onto their files in place of balloons and marbles.

### What stays with a person through the turn? (December 15, 2026)

A payment window could take someone following POST back outside to GET; the shared window now remembers the selected operation. Files turn into cards with a fading trail, and the [visible 2D map prints](../AgentSessionHistory/2026/12/2026-12-15/Screenshots/print/README.md) cleanly on white paper. The owner asked [where the map stops](chapters/sharing.md#where-does-the-map-stop-december-15) and left the [visit through one window](../AgentSessionHistory/2026/12/2026-12-15/Probes/open-ends/README.md) open.

### Grand unification by seven peers (December 16, 2026)

A seven-agent team (Neon, Astra, Fable) built a [Rejection Ledger](../AgentSessionHistory/2026/12/2026-12-16/Research/rejection-ledger/README.md) and [83 verbal latches](../AgentSessionHistory/2026/12/2026-12-16/Research/verbal-latches/README.md), ran 18 visual probes ([synthesis](../AgentSessionHistory/2026/12/2026-12-16/Research/grand-unification/README.md)), and rejected weak folder gravity and silent homology annealing. It locked Git to 10 read-only forms, retired the sidebar into a single-frame shell, and shipped Link Format 4, a five-verb CLI, stationary Compare and Print.

Seeing plumbing about 85% unified and visuals about 20%, the owner backed an Astra-led visual unification ([Turns 14–24](../AgentSessionHistory/2026/12/2026-12-16/2026-12-16.1.record.md#turn-14-2026-12-16t142023z)): colour PDFs, daylight through doorways, clear glass, a crossing between maps, one file that works in Teams. Their own map had just run there and gone to the CTO.

### Real-Explorer hillclimbing, safe boundaries, and live relays (December 17, 2026)

The owner rejected three standalone continuity prototypes (*“only perfect sauces”*, [Turn 4](../AgentSessionHistory/2026/12/2026-12-17/2026-12-17.1.record.md#turn-4-2026-12-17t062516z)) and sent the work back inside the real Explorer. A hybrid 3D layout ([study](../AgentSessionHistory/2026/12/2026-12-17/Probes/exp-b-spatial-memory/README.md)) and a scan that never runs Git inside a nested repository followed ([summary](../AgentSessionHistory/2026/12/Summarized/2026-12-17.1.SUMMARIZED.md)). The team gained written roles and tags that say who decided a thing, after agents’ defaults had been repeated as the owner’s law.

### Release hardening, visual transformation, and interactive prototypes (December 18, 2026)

Fresh readers [audited the release](../AgentSessionHistory/2026/12/2026-12-18/Research/release-readiness/README.md). Astra directed a visual pass over all five surfaces, never accepted by the owner. They asked that Flow [emerge from Structure as pins build up](../AgentSessionHistory/2026/12/2026-12-18/2026-12-18.1.record.md#L1303). Four models [advised against it](../AgentSessionHistory/2026/12/2026-12-18/Research/structure-to-flow-churn/README.md), and it was not built ([summary](../AgentSessionHistory/2026/12/Summarized/2026-12-18.1.SUMMARIZED.md)).

### Every check passed, and then somebody looked (December 19 to 24, 2026)

On December 19 a release candidate passed everything. Then the owner pinned two files: [*“This feels like nightmare fuel!”*](../AgentSessionHistory/2026/12/2026-12-19/2026-12-19.1.record.md#turn-3-2026-12-19t162110981z) They opened December 22 with one agent of the next model.

The agent first built the wish of December 18: a pin leaves only what it touches. Then two equal agents read the whole year apart and wrote [nearly the same page](../AgentSessionHistory/2026/12/2026-12-22/Research/the-year/README.md).

Both agents judged wires joined into roads clearly better. The owner [followed one connection](../AgentSessionHistory/2026/12/2026-12-22/2026-12-22.1.md#owner--2026-12-23-0122-utc) and found it harder: *“less real estate usage but substantially more cognitive load overall”*. ([Summary](../AgentSessionHistory/2026/12/Summarized/2026-12-22.1.SUMMARIZED.md).)

On December 23 the owner called that map ["monumentally complex"](../AgentSessionHistory/2026/12/2026-12-23/2026-12-23.1.md#owner--2026-12-23-1907-utc): its dots were not pins, and its lines began at no name. The pins of March [came back in one evening](../AgentSessionHistory/2026/12/2026-12-23/Research/pin-to-pin/README.md): ["YES! This is soooooo much better"](../AgentSessionHistory/2026/12/2026-12-23/2026-12-23.1.md#owner--2026-12-23-2322-utc). The folder outlines had gone too, unsaid. ([Summary](../AgentSessionHistory/2026/12/Summarized/2026-12-23.1.SUMMARIZED.md).)

On December 24 the outlines came back, and agents can search the owner’s words. Roads were tried three more times and are [not complete](../AgentSessionHistory/2026/12/2026-12-24/2026-12-24.1.md#owner--2026-12-25-0047-utc). What won was the handling: a press keeps its light on, a small panel leads along every line, and a file of a circle stands twice, the owner’s “entanglement” of December 2025. [*“THIS IS THE WAY!”*](../AgentSessionHistory/2026/12/2026-12-24/2026-12-24.1.md#owner--2026-12-24-2210-utc) ([Summary](../AgentSessionHistory/2026/12/Summarized/2026-12-24.1.SUMMARIZED.md).)

### Both voices, start to end (December 26, 2026)

The next root read every session in order, the agents' side too, before Memory or code. Exploring was far ahead of telling, as both had said since [December 10](../AgentSessionHistory/2026/12/2026-12-10/2026-12-10.1.record.md#L416); the one map known to have changed minds was handmade. [What it found](../AgentSessionHistory/2026/12/2026-12-26/Research/whole-archive-read/README.md). By night the product told stories, one sentence a step: [“_just_ like my ‘walkthroughs’”](../AgentSessionHistory/2026/12/2026-12-26/2026-12-26.1.md#owner--2026-12-26-2358-utc). ([Summary](../AgentSessionHistory/2026/12/Summarized/2026-12-26.1.SUMMARIZED.md).)

### One light, one floor (December 27, 2026)

The World Map's daylight came into the rooms of 3D and onto the 2D map: [“HOLY MOLY, yes!”](../AgentSessionHistory/2026/12/2026-12-27/2026-12-27.1.md#owner--2026-12-27-1835-utc) A found path was told like a story. Then the owner's hand turned the wheel to leave a room, and could not. By night the plan lay on [the floor of its building](../AgentSessionHistory/2026/12/2026-12-27/Research/one-floor/README.md), and the wheel led out and in. ([Summary](../AgentSessionHistory/2026/12/Summarized/2026-12-27.1.SUMMARIZED.md).)

### Through the room (December 28, 2026)

The owner doubted that 2D and 3D could join as 3D and the city had, and kept a name ready for 2D alone, the "Isolate board". Then they settled what a skin means, [“the membrane in one must mean the same thing as a membrane in the other”](../AgentSessionHistory/2026/12/2026-12-28/2026-12-28.1.md#owner--2026-12-28-2112-utc), and asked to go through the room always. That night the plan itself leaned back and [became its room](../AgentSessionHistory/2026/12/2026-12-28/Research/through-the-room/README.md), and a ball became its card under the hand. ([Summary](../AgentSessionHistory/2026/12/Summarized/2026-12-28.1.SUMMARIZED.md).)

### One zoom, and change one can hear (December 30, 2026)

The owner's complaint was a room cut off from its world. So the way was tried in [one scene, skin after skin](../AgentSessionHistory/2026/12/2026-12-30/Research/zoom-in/README.md): “Yep. That's it.” Its second form was lovely and hid the files; [beside the old views](../AgentSessionHistory/2026/12/2026-12-30/Research/old-and-new/README.md) the loss was plain at once. The third showed every file through glass, let what changed give light, and stood each system on the roots of its packages: [“This is the best this software has ever been”](../AgentSessionHistory/2026/12/2026-12-30/2026-12-30.1.md#owner--2026-12-30-1921-utc). By night change [could be heard](../AgentSessionHistory/2026/12/2026-12-30/Research/sound/README.md), in notes that nobody wrote and the owner tuned. ([Summary](../AgentSessionHistory/2026/12/Summarized/2026-12-30.1.SUMMARIZED.md).)

### Other people's software, and a listener who knows the trade (December 31, 2026 and January 1, 2027)

The trial went into the product overnight. Its board played every building at once: [“Astounding.”](../AgentSessionHistory/2026/12/2026-12-31/2026-12-31.1.md#owner--2026-12-31-0342-utc) By day seventeen programs of other people became maps with their whole past, and [each found a fault of ours](../AgentSessionHistory/2026/12/2026-12-31/Research/many-languages/README.md). In the evening its instruments were measured from real ones; the owner said of each what was wrong, and [nearly every word could be measured](../AgentSessionHistory/2027/01/2027-01-01/Research/instruments/README.md). Then a fresh reader of December found that the scene had [lost seven ways of the hand](../AgentSessionHistory/2027/01/2027-01-01/Research/december/README.md), the owner's favourite among them; no picture had shown it. By night a history could be saved as [a song](../AgentSessionHistory/2027/01/2027-01-01/Research/song/README.md), two models of other families said [what was wrong with our prose](../AgentSessionHistory/2027/01/2027-01-01/Research/readmes/README.md), and a question to a saved map showed [ripgrep's own library with no connections](../AgentSessionHistory/2027/01/2027-01-01/Research/packages/README.md). ([Summary](../AgentSessionHistory/2026/12/Summarized/2026-12-31.1.SUMMARIZED.md).)

## Harnesses and models

See [collaboration.md](evidence/collaboration.md) for lessons by model.

| When | Harness | Models & subagents (as transcripts record) |
| --- | --- | --- |
| 2025-10-16 to 2026-04-01 | GitHub Copilot Chat (Linux from 2026-02-03) | [Haiku 4.5 (10-17)](../AgentSessionHistory/2025/10/2025-10-17/2025-10-17.md#L81); GPT-5 / 5.1-Codex (10-24–12-02); Opus 4.5 (12-04–12-19); GPT-5.2 (12-11); Gemini 3 Flash (12-18); GPT 5.3-Codex → Opus 4.6 (02-15); unnamed Jan/Mar/Apr |
| 2025-11-19 to 11-20 | Antigravity (beside Copilot) | Gemini 3; owner turns + action stubs only |
| Dec 2025 to Mar 2026 | Browser / NotebookLM | Gemini 3 rewrote Oct–Dec 1 summaries & kept Journey; NotebookLM (Gemini 2.5 Flash) outside critic |
| 2026-09-26 to 10-28 | Claude Code (devcontainer) | Opus 5.5 & Fable 5.1 roots (Opus 5.5 XHigh wrote initial narrative & Oct 20–21); Opus 5.5 builders |
| 2026-09-30 to 11-10 | Codex (devcontainer) | GPT-6 Astra root (`gpt-6-sol` / GPT-6.1 Sol XHigh builders Oct 19–Nov 10) |
| 2026-11-02 to 11-23 | Claude Code | Fable 5.1/5.2 root; Opus 5.5 builders/reviewers, headless Opus/Sonnet/Haiku blind testers |
| 2026-11-23 to 11-25 | Antigravity | Gemini 4 Neon (XHigh) root; Neon builders/tester; Opus 5.5 High reviewer on Nov 24 |
| 2026-11-27 to 12-04 | Claude Code (11-27–12-01, 12-02–04) & Antigravity (12-01–02) | Fable 5.2 root + Opus 5.5 builders; Gemini 4 Neon root (12-01–02) |
| 2026-12-04 to 12-11 | Antigravity | Gemini 4 Neon (XHigh) root; Neon builders/researchers |
| 2026-12-12 to 12-15 | Antigravity ↔ Codex | GPT-6.3 Astra (Dec 12–14), Gemini 4 Neon XHigh with builder and historian |
| 2026-12-16 to 12-18 | Antigravity + Codex + Claude Code | Gemini 4 Neon XHigh root with standing Neon peers; GPT-6.3 Astra for the eye; Fable 5.2 & Opus 5.5 peers and audits; blind Neon verifiers |
| from 2026-12-22 | Claude Code | Opus 5.6 root and one peer; alone from Dec 27, from Dec 31 with subagents for one question each |

## Where the rules came from

[Why each rule changed](chapters/rules.md) · [Current guide](../../AGENTS.md) · [Which claims deserved another look?](chapters/one-scan.md#which-claim-deserved-another-look) · [What were we trying to maximise?](chapters/one-scan.md#what-were-we-trying-to-maximise)

## About this account

**Origin & limits.** Built Oct 16, 2026 by seventeen Opus 5.5 readers from Git and exports; Copilot’s omit patches and most output, Antigravity’s of Nov 2025 agent prose. This narrative replaced earlier summaries and the [Project Development Journey](https://github.com/jfjordanfarr/Live-Documentation/blob/ae216cb5/AI-Agent-Workspace/Notes/Project%20Development%20Journey.md).

**Condensed** on [Nov 19, 2026](../AgentSessionHistory/2026/11/2026-11-18/Probes/memory-rearrangement/README.md) from 36 chapters to eleven, [mended](../AgentSessionHistory/2026/11/2026-11-18/Probes/blind-playtests/narrative-disagreements.md) after a playtest, and checked against Git on [Dec 13–15](../AgentSessionHistory/2026/12/2026-12-13/2026-12-13.1.record.md#turn-5). Keep turning points here, evidence in chapters, and daily detail in summaries.
