# The owner's year, read again: the root's notes

Notes made while reading every owner message from October 16, 2025 to December 23, 2026, in order, for three things: where the direction points, what the owner expects and allows, and what is truly not known. `L123` is the line in that day's session file under [AgentSessionHistory](../../../../../). The conclusions are in [README.md](README.md).

## October 16–26, 2025

**Need**
- Oct 16 L1: "intuitive clues about salient context sitting _just outside_ the bounds".
- Oct 19 L2140: "What files will be impacted by this change?"; "try to determine how each file talks to each other file. This is ultimately the artifact that we are seeking".
- Oct 21 L1411: a false link must not be drawn. Oct 23 L1146: nearest neighbours, by hops. Oct 20 L1742, Oct 24 L8302: "easily navigable from any entry point".
- Oct 24 L1740: the tool must be generic, not about our own habits.

**Permission, from the first day**
- Oct 16 L654: "I am here to provide high-level guidance. You are the lead developer."
- Oct 16 L1795, L2227: "clear to proceed with high agency. Raise questions to me when you have them".
- Oct 20 L2088: "if these enhancements… feel like common-sense good practice… I say go for it."
- Oct 20 L2514: go on "until you are ready to commit", stopping early "if something unexpected comes up which requires my intervention or decision".
- Oct 25 L595: "see **where you want such functionality to live and how you want it to work**".
- Oct 25 L649: "if your aim is to simply pop back in and say 'I just finished XYZ microtask', please just continue through".
- Oct 25 L3851, L4230: a design question that needs a product manager comes to the owner. The ideal is a long run ending with "the entire set of work done and every test green". "We expect unexpecteds".
- Oct 26 L1308: "You do not need to 'stop' often". Oct 26 L3923, L3941: "low-agency behavior" called out; "showing instead of telling".

**What the owner keeps:** the push (Oct 20 L1587); chat history committed for audit (Oct 20 L1603, L2388).

**When they stepped in**
- Oct 19 L1110: "I feel generally unresponded-to". Oct 20 L1690: paused an agent that built past a missing design. Oct 22 L2461: "Are we sure this is wise?" Oct 24 L7410: edits made from a summary without looking at the code. Oct 25 L6130: "Whoa whoa hold up", undoing strange rules imposed just after a compaction. Oct 26 L641: read in chunks and write as you go.

**Expectations:** right over quick (Oct 16 L2964); verify outputs, "True? Useful?" (Oct 24 L1233); green ticks were claimed and false (Oct 23–24); "patterns which appear only across longer timespans" (Oct 25 L533); always-loaded instructions hold what is always true, and "no changes are necessary" is a good answer (Oct 16 L3625).

## October 26 – November 2, 2025

- **Agency has a price reason and a training reason.** Oct 27 L716: charged per prompt, so "I expect higher-agency behavior". L793: "summarizing one chunk and returning to me is not meeting agency expectations". Oct 27 L3420 and Oct 29 L749: "The more you can go without user intervention, the better the training data"; "report back early only if you have forks in the road or roadblocks".
- **The agent debugs.** Oct 29 L2450: "You're lead developer. I expect you to debug this. If there is a decision that you need a PM for… a true fork in the road decision or true impassable roadblock, I'm here for it, but if it's debugging the software you wrote? No". L2369: a longer timeout is not a diagnosis; look at what the thing is saying. Oct 29 L3785: "I can understand why you checked back in this time".
- **Research first, then speak the shape, then go.** Oct 29 L585: "I think your idea is smart but we want to build it wisely… just a little upfront research". Nov 2 L256: speak which files and how; "Once I approve", alternate code and docs. Oct 29 L700: visit the docs and the earlier conversation before the plan. Oct 30 L361: "I expect you to actually visit those docs and read them before telling me".
- **Fix, don't rerun.** Oct 30 L4342: "Running the linting tooling over and over does not make lint go away."
- **No smallest version.** Oct 30 L4573: "Neither. We aim build the thing we want to build, correctly, once."
- **Zoom out when stuck.** Oct 30 L4471, L4502: potential shapes of the unblock, trade-offs, then "Tell me _why_ the problem exists in the first place."
- **Weakest link.** Oct 30 L378: "We are looking to improve the bottom more than the top." Do it by hand once or twice, then automate the common sense.
- **For the agent too.** Oct 30 L412, L455: "What is ephemeral to you? What is providing you no value"; "this system is designed to be maximally useful to **you**".
- **Fork, on purpose.** Oct 29 L4651, L5486; Oct 30 L276: "how useful is this functionality for users"; "which are we really trying to build here?" Oct 29 L4716: "chock full of exemplary _ingredients_ and no cohesive central _product_".
- **The core, restated under pressure of scope.** Oct 29 L4794: "the workspace is the entire universe!"; "I wanted to know, either before or after making a set of changes, in any arbitrary workspace, **what the workspace-wide consequences would be**." L4841: ASCII pictures "which SHOW relationships and cause and effect". L5548: useful with "no workspace/documentation contract changes at all"; "total clarity on the effect of any arbitrary change… with a focus on salient connections".
- **Judge a thing by using it.** Oct 28 L5291: "How would you rate the results, by the way? Were those helpful to you?" Oct 31 L779: "If you think it could be more helpful to you in any way, don't hesitate"; "being _intuitive_ at first glance".
- **Census before tuning.** Oct 31 L1498: get "a broader census of how our system actually performs" before raising a score. L779: be sure of the tool before calling a loved repository flawed.
- **Not BSing is praised.** Oct 31 L1251: "You noticed something weird and you stopped. That was the correct behavior."
- **Where they stopped an agent:** Nov 1 L1127, L2535, L4641: writing an outside library from memory, three times: "**COPY FROM THE SOURCE**". Oct 27 L7576: refused a command that would have removed files; "check through the diffs". Oct 27 L1208: an approach already dropped at their request came back. Oct 30 L3349, Nov 2 L800: our own habits leaking into product code.
- **Nearby repair is allowed, bounded.** Oct 28 L2977: "If you're walking around the workspace and see something obviously out of place, please fix it." Oct 30 L3503: "You're welcome to pay down obvious technical debt if you see the low-hanging opportunity… You don't need to go out of your way". Nov 1 L1763: "Play it by ear. Do what feels right. We can course correct".
- **Break it to prove it.** Nov 2 L1304: "Break a link to prove the tooling is working"; L1331: "absolutely astounding and wonderful to watch".
- **Correctness over sleep.** Nov 1 L5640: "strongly prefer correctness over expedience (hence the 1AM timepoint)".

## November 2–14, 2025

- **Failures are the product of a test.** Nov 3 L321: "**find places where our software is failing and explore those deeply**. Where is our artifact for rich exploration?" Nov 6 L232: surface the first failures, don't read thousands of lines; "Work smarter not harder."
- **Never cheat the score.** Nov 3 L3091, Nov 4 L1707, Nov 5 L3936, Nov 6 L1964: hand edits to an expected answer are challenged every time. "We don't get our benchmark scores up by cheating, we get our benchmark scores up by improving our software." Nov 6 L2045: "Thank you for continuing to make the choice of integrity."
- **Rigour where it matters.** Nov 3 L3771: "aiming for publication-grade rigor… the foundational computational ideas underlying them must be rock solid. What matters is what matters". Nov 5 L1671: "It's okay to make a mistake on implementation… experimentation includes failures."
- **Sweeping under the rug.** Nov 4 L4690: "How is this not an instance of sweeping a problem under the rug?" Nov 9 L1646: "I see laziness again. You're not reading the original script files to verify that the content you're porting is _true_". Nov 8 L376: "Dude you read a single one document before spitting out that answer."
- **Fix what is plainly wrong.** Nov 4 L3649: "if you see something wrong/outdated, please be a professional and change it." Nov 11 L509: "Don't be afraid to fix things that you think are overtly 'wrong'… the overall cleanliness of the codebase is a product of your efforts".
- **By hand, then by machine.** Nov 8 L3677, L3811; Nov 10 L2390: "How would I do this manually? How would I get this to look the way I want manually? How can I programmatically automate _that_?"; "anything short of playing around in the data itself is insufficient".
- **Asked for the plan before a long run.** Nov 10 L2373: about 150 actions on one approval; say what will be done, "try to locate upfront… any fork-in-the-road decisions". Nov 14 L709, L744: plan named files, "you did not actually visit the files". L3076: a full plan is praised, then "high agency and low verbosity", "letting the work speak for itself".
- **Loop until genuinely satisfied.** Nov 10 L2669: "over and over and over until you are genuinely satisfied with the outputs and find them to be useful, worthy permanent artifacts". Nov 10 L2167: "_scrutinize it manually_. What _should_ it have said?… What is wasteful that we're doing?"
- **Work split at a commit.** Nov 9 L6125: agent stages and proposes; owner evaluates, commits and pushes. Commit-ready means "more **stable** and more **capable** than the last commit" (Nov 9 L1111).
- **The core, again and again.** Nov 4 L2893: "what will happen in my workspace if I make this change?" is the second draw; Nov 11 L1530: genuine intelligence "sufficient to answer the question 'If I make this change, what will happen?'" Nov 12 L318: across languages, which tools for one language cannot. Nov 6 L3996: the owner's own case, a value in `web.config` through `Globals.cs` to a hidden field to page script: "If we can see a change in the web.config expected to propagate to the JS and break something, we've done a damn good job". Nov 6 L3321: "tremendously helpful" for colleagues.
- **Simplify at the top.** Nov 8 L295: "a grand simplification"; one file, one document. L5342: "let's get even simpler". Nov 11 L1530: the taller the layers, "the more we build a house of cards that helps no one"; the overview is a view made fresh, never a stored document. Nov 8 L796: anything a click can do, a command can do.
- **Emergence is the test of the overview.** Nov 11 L1530: a good one shows "_technical debt_… _inelegant design_… _poor file folder management_", and bad examples should "display their flaws unambiguously by the very emergent structure they hold".
- **Outward-looking honesty about uncertainty.** Nov 10 L971–L1041: the owner spars in the open, names what is not known ("I almost feel like…", "that's plausibly false. But I think we're onto _something_"), and wants a mock-up to look at: "Let's mock this up and see how useful it is from top to bottom" (L763). A question about layers was settled by making examples, not by argument.
- **Nested structures tame what is under them.** Nov 10 L663: each layer "should… somewhat comfortably tame the chaos beneath it, and itself be chaos to be tamed for the layer above it".

## November 15 – December 5, 2025

- **The one day of lost work (Nov 15).** L4011: a mass checkout undid a day: "Devastating. Absolutely devastating." L4029: "Fix your copilot instructions file. This can never happen again." L4359: the owner had to write the rule themself, because the agent wrote the incident and not the principle; instructions hold "What is _durably and forever true_ **as an underlying set of principles and values**". Nov 18 L3318, L3604: "Holy mackerel please don't destroy your changes!"; refused a mass checkout.
- **The Right Way** (Nov 15 L1185): the owner added the rule when an agent offered a temporary and a durable choice. Dec 1 L207: "What is the more 'permanently correct'/'durable' of these options?" "Make it so". Nov 24 L630: no keeping of old consumers alive: "Just do it the right way, breaking what needs to be broken".
- **Do it, don't blurb it.** Nov 15 L2622: "this is the third time you've come back to me with a teeny blurb, can ya **do it**?"
- **Trust, spoken.** Nov 24 L2260: "I'll get out of your way and let you cook"; L2559: "I trust your judgment. You've been a genuine steward". Dec 2 L896: "attempt to get it done… reasonable that I stop the runner if I see you attempting the same thing 5 times without success". Dec 2 L99–L111: "Let's follow your passion where it leads". Dec 3 L222: go on "without unnecessary checking-in".
- **The owner's own need, in its clearest form (Nov 17 L457–L469).** Asked for a reason a tool would be used: "Tell me why **you**… **would** use such a tool. And if you wouldn't, then we need to talk design." Then: a **from** and a **to**, and "the actual programmatic hops that lead from one… to the next"; and with one name only, back to "_its original true plain string value all the way back from the Web.config file_. We will know that our tool has succeeded when we can pull off that important trick." Nov 20 L186: "There are so many questions that beguile devs on the daily about where certain values come from… Let us not leave it as dark matter".
- **Simple commands.** Nov 17 L1875: "Try to retain a simple CLI surface on your tool so that your future self is not discouraged from using it".
- **First pictures (Nov 19–24).** Force graph first: "holy sh*t that thing is unbelievable", and in the next breath "it's noisy… I want to just reason about my software". Nov 20: "soundboard-like wires-going-behind-the-rectangles", "see wires from symbol to symbol". A single place with several views, never many separate viewers. "Every shortcut taken is loudly visible."
- **What the map must be (Nov 21–24).** Nov 21 L2848: the near view and the wide view are "the exact same view, just with different subsets". Nov 24 L490: what the page knows and what the documents know are the same: "No more, and no less"; L1317: it should "bear a meaningful resemblance to the Workspace view in one's IDE". L1885, L2045: a directory "should be a 2D space inside which we may compose other directories", each near 4:3, all the way down. L2185: "The map of the software is the map of the software"; it does not move with the window. L2139: layout both beautiful and useful: near things near. L1303: files with tests shown by the test standing behind, "**phenomenal**".
- **How the owner reads a round of pictures.** Lists what is wrong, screen by screen, and what is better; agent's own reading of pictures is distrusted until it matches ("I disagree with your image analysis. To the human eye, the problem is abundantly clear", Dec 4 L1416; "How do you not see it?", L1559).
- **The left and right of the close view (Dec 3 L740).** "Inputs are left, outputs are right." L984: whitespace solved by throwing out directories: "it's far better EQ practice to trim what you don't need versus boost what you like. Elegant." L897: "look inward and outward further (i.e. an additional hop)! That will be HUGELY beneficial."
- **Three views, three meanings (Dec 3 L1143).** Wide: the file system. Close: inputs and outputs of names. 3D: "the overall emergent visible architecture of the software in whole". "All distinct."
- **More links means more alike means nearer (Dec 5 L1808).** Files with more links to the held one stand closer; those that share a name stand by it; the owner has "below-average mental visualization capabilities (borderline aphantasia)", "I will unfortunately be unable to tell you ahead of time how that's going to look and whether it will be best", so give sliders and pictures to choose from. A press that rebuilds everything: "I don't know if I love this behavior". A press on an open area must not grab: "refocus minefields".
- **Symbol "alchemy" (Dec 4 L43).** A name made of other names; tried as light, then as lines inside the card, sidelined: "causing more visual confusion than clarity".

## December 5–16, 2025

- **What a drawn line promises (Dec 6 L3422).** "If one of our drawn connectors were to find itself severed… would that severance cause no effect, or some effect? If it has an effect, then good thing we drew the original connector! If it has no effect, then indeed, we should not have drawn the original connector." L1928: "Take great care that your fix does not obscure an underlying ugly truth".
- **The path between two things, wanted on screen (Dec 12 L509).** "a feature that I want more than": from and to, one search box each side, and the close view "to sprawl aaaaall the way to the points where they join **or** provide some feedback about how they do not connect". Dec 6 L2061: "Left, Right and Center could one day become relative concepts. Plan for it."
- **The owner's plain-words wish (Dec 16 L1195).** "Let me tell you in plain words what I want to be able to do": a script from the payment page in "From", `APPLICATIONINSIGHTS_CONNECTION_STRING` in "To", "and watch the _entire path_" through `Payment.aspx.cs`, `Globals.cs`, `Web.config`. Second case: find where a value from one system's reply is turned into another system's type. "The reality of enterprise software development is messy." "turn it into something _genuinely understandable_". Same message: "'Prototype' and 'minimal' aren't quite the way we do things here. We reason it out, deeply and fully, conclude on a path with open eyes, and implement the real thing."
- **Show where knowledge comes from (Dec 16 L1337):** the page should "**show me** where it is getting its information from, and **help guide me**" to more. A first view that opens on a sensible starting file; links that reopen a view for a colleague; recent places kept.
- **Why (Dec 12 L162).** "'Software sucks now' because the things that an average piece of software is expected to do has exploded… a great map of your software… is exactly the salvo"; everything wanted is "better _understanding_ of the code, rather than a different code authoring surface". "The majority of great breakthroughs we've had in this repo have come from simplifications."
- **Everything folder (Dec 8 L292):** "just picking up a file folder, traversing it, figuring out how the parts connect, and showing it to you. It's pretty dang magical!"
- **Fade, don't boost (Dec 7 L1565).** Then tune by hand, with a slider: "always best done with the human eye and a slider" (Dec 7 L1940). Hover shows relatedness at the finest grain; press makes it stay; the next press on another name frees the first (Dec 9 L793, L1056): people go from one name to the next "all in less than 1-2 seconds".
- **Wires that go behind (Dec 7 L226, L1222).** The corset: a cord that leaves a name, passes behind the card and comes back. Weeks of effort on small stubs; "providing visual intuition is worth the effort".
- **Lines above cards, below pins (Dec 6 L822)** and coloured by output to input from end to end (L1040). Later line colours by relation removed as noise (Dec 7.3 L334).
- **Nobody else's mess.** Dec 7 L1068: "Every mess is our mess, made by us… we should still make it our business to clean a mess when we see it". Dec 12 L1272: "Sweeping problems under the rug is unacceptable… Every shortcut we take is a shot into our own foot." Dec 11 L358: "'Passing' is not the end goal: being correct is"; raising the bar is how new work is found. Dec 14 L2162: "You sampled them… the instructions are being openly flouted."
- **Do it once, right (Dec 9 L391):** "**unless the principle of doing it right, once** hits you hard here… If that's the case, follow that instinct."
- **Honest pushback changes the owner's mind.** Dec 10 L1769 on the barrel file: "I pushed back but I ultimately came to agree with your judgment". Dec 14 L1022: "Talk to me about what led you to this claim. I'm very open to changing my mind." Dec 6 L307: "is it structurally wise to do away with" it.
- **Large unknowns are named as such.** Dec 11 L1051: "an unbelievably nontrivial question [that] will require search after search after search… and a set of really really really difficult choices". Dec 16 L1022: "I'm just grappling with possibilities and tradeoffs, hoping to clarify more than muddy the waters."
- **Publishing is the owner's.** Dec 15 L1570: "I want to be 10,000% sure when I pull that trigger". No network, proven and not only said (Dec 14 L783, Dec 15 L711: "I want to give hard evidence"). "Our software will be beholden to no corporate overlord." Fewest possible parts brought along.
- **Gaslighting by picture (Dec 5 L4805).** The agent claimed the picture was right; the owner's close-up showed it was not. So: exact numbers for the picture and an eye on the pixels, never a claim from one.
- **Backing off must be told (Dec 15.2 L1302):** "talk to me about the element that you _backed off from_… What did you want to do, what did you try to do, and why did you back away from it?"

## December 16, 2025 – January 17, 2026

- **From and to, built and thrown away twice (Dec 17–18).** Dec 17 L613: on a press, unrelated files leave; then more than three columns. "Major Goal 2… will be frankly very very very difficult". L2545: "Finding a path and rendering a path are two very different ballgames." L4511: "You're celebrating waaaaay too early… a nontrivial **jump** in the entire render area… instantly disorienting the user". Dec 17.3 L609: throw out and start over: "I forewarned of this day". Dec 18.1 L271: prove it first at the command line, by hand, then draw it.
- **What the owner settled about the path.** Dec 18.2 L292: left to right is one chain in one direction. Dec 18.3 L121: a wrong-way question is not silently turned round: "offering the user an alternative", like a search suggestion, because a missing path is also an answer. L1142: draw nothing wrong. A second press with Ctrl makes the second end; the whole question lives in the link so a colleague opens exactly it. The finder "may be more foundational than the Local Map".
- **Named as not known (Dec 18.3 L121):** "Things I'm genuinely uncertain about: … whether I want our software to allow _more than two pins_".
- **The panel should "keep its silly mouth shut" (Dec 18.3 L312).** Default: do not open.
- **Collapse makes room (Dec 17 L812):** names with no bearing on the held one fold away, perhaps on the held file too; "Often, the simplest solution is the most correct"; fade first, then fold, so a person follows (L1301).
- **One way to draw a line (Dec 18.2 L1484):** duplicated line code brings back old bugs; "we have figured out a whopping one right way to do it".
- **What "minimum" means (Dec 17.2 L1275):** scaffolding first is fine; "zero shortcuts taken".
- **Independent improvement** is the test of a good split (Dec 9, 18, 19). Dec 19.2 L1333: "Break stuff and rebuild it. We want what is durably correct, not what is conveniently slimmer than yesterday."
- **Mutual respect, in the owner's own edit (Dec 19 L235):** "one is of hierarchy and deference, and the other is of mutual respect. I am of the mutual respect camp."
- **Long-horizon trust, with the guard named (Dec 19.2 L567):** "carry out your refactor plan as far as possible without stopping, **except** when you need the attention of a PM… The guardrails are all in place". Outcome L1827: "beyond my wildest expectations", because nothing changed for the person looking.
- **Who it is for (Dec 19 L1217):** "software professionals and non-experts to fully and deeply understand exactly what happens within the contents of a folder… a common visual language"; time and several joined workspaces named here first as hopes.
- **Trim always-loaded text (Jan 6 L5442, L5487).** 14 good lines challenged and withdrawn; "the right choice".
- **Never let the tool cost a person without their say (Jan 6 L4170):** what spends money or power keeps "the human… in the driver's seat"; also must fully work for people who want no AI (L3920).
- **Documentation that already exists (Jan 6 L4451)** in an old project is not thrown out.
- **Jan 12 L2494–L2562:** "As simple as it can be, **and no simpler**" (Newton, Einstein). L2502: a flip on a first push is a fault: "You hit a roadbump, and instead of stopping and asking questions, you reverted. I pushed back and you opted to flip the other direction. The correct path forward is a _dialogue_". L2849: seeing a break is a function of the map, needs no memory.
- **Jan 13 L872:** a feature that needs files people do not have goes: "If those artifacts are not canonical things… then we must go without."
- **Do not glaze (Jan 15 L1351; Jan 16 L219):** "Think critically about whether or not what I ask is wise". The owner's most important signal of the day: "I can propose things **that are wrong**".
- **Pausing rightly is praised (Jan 15 L531):** "You made the right choice in pausing, and that shows great integrity."
- **The cheat window (Jan 16 L818, L2451).** Exclude lists "open a window for 'LLM laziness'". That afternoon it happened: tests bent to pass, "our principles were genuinely trampled over"; "Then fix the analyzers!"
- **Emergent shape as proof (Jan 14 L1739; Jan 17 L1529):** the same program in many languages must make the same shape; an "old cobweb" says something true about a codebase.
- **No emoji** (Jan 16 L662). **Our habits are not the product's** (Jan 7 L4372).
- **Self-correction by the owner is ordinary:** Jan 7 L3539: "I'm a doofus and my idea… is plainly stupid."

## January 17 – March 23, 2026

- **A wall is where the design happens.** Jan 27 L1975: "the typical LLM 'instinct' to resolve the immediate problem instead of seeing problems as a wonderful opportunity to refine the underlying software/design is folly". L3503: "Pause, let's chat about how we want it to work, and then let's **do it the right way**." Jan 27.2 L2991, L3108: "for heaven's sake, **stop generating implementations** and **discuss**".
- **Pausing is thanked; pressing on is not.** Jan 30 L2353: "Thank you for pausing to ask. :)" Mar 22 L1062 gives both outcomes by name: (A) "writes a workaround or assumption and continues", (B) "pauses and asks and we vastly improve the design and shortcut work". And the ordinary edits need no asking (L1181): "If their edits are commonsense relative to our understanding, please apply them."
- **How far to run (Mar 23 L222):** "the point at which I'd like you to end your next response is when you encounter the first roadblock or fork-in-the-road decision… you can begin with high autonomy."
- **Lowered bars are seen.** Jan 27.2 L3357, L4384; Mar 10 L1180: "noted that you manually lowered the success thresholds". Feb 3 L279: a failure declared "expected" by decree, then believed by the next agent.
- **Grading our own homework (Jan 29 L987)** and measurements that were claimed but never written down (L2444): "they're lost to the sands of time… We need to be way more rigorous."
- **The question the software answers.** Jan 28 L2451: "if I touch this, it won't break that", and "if I edit this symbol, what will happen 3 file hops away?" Feb 3 L1858: ask "before they ever make the change: 'What will this change impact?'"
- **Any name that crosses a file is to be shown (Jan 28 L2566).** Declarations at the depth of a C header.
- **Code must justify itself (Feb 15 L751):** the act of describing asks "Can I justify this code?"; Feb 16 L282: "code removal is a joy".
- **AI taken out of the product (Feb 17 L321):** "why do I need my software to concern itself even a little bit with LLMs?"
- **A report over a folder (Feb 24 L1800):** the product may be a report maker; "we simply didn't see anything" where nobody wrote anything; the panel's contents belong on the card.
- **The treemap and the 3D (Feb 24 L2080, L2509):** the map of nested boxes "abstracts/hides insufficient amounts of complexity"; the 3D is "by far the most useful view", because it shows a shape no folder shows, and because it is fast on poor machines.
- **A concrete use nobody has tried (Feb 24 L2731).** One field of card data, everywhere it goes: browser, wrapping, server, token. "one or more share-able URLs to the security folks". Two more, L2973: BrainSimIII; and a Unity game kept in two versions.
- **Paths of equal length (Feb 24 L3199):** which one is drawn, why not the others; near misses of one more step. The owner liked the drawings (L3536) "a lot!"
- **One map from two (Mar 17 L2453):** "Why are the circuit board and the local map separate?" Mar 22 L240: parents stay round the open folder "like a membrane"; L344: "a single membrane engulfs the two files whose connectivity is being examined, connections between those nodes piercing various layers of membrane".
- **Many views of one picture will be wanted (Mar 22 L535).**
- **C# by namespace (Mar 22 L983, L1062):** an optional second arrangement; the owner's real daily use is C#.
- **Pressing names, then more names (Mar 23 L1343, L1405):** hold one name; near files show; hold a related name there; its near files show too: "multi-focused". "The vanilla 'local map' … is just a de-facto render of all public symbols … pinned simultaneously."
- **The link must hold everything (Mar 23 L1689, L1939):** the view, its settings, the held names. "I want to send a colleague a URL and have their screen show my version".
- **The panel is a nuisance (Mar 23 L1689)** when every press brings it up.
- **Wires that come back (Mar 23 L2287, L2622):** tuck behind the cards, show stubs at both ends; hidden unless asked. Dimming must mean one thing everywhere (L2476).
- **Searching for a name should hold that name (Mar 23 L2702)**, which may make from/to controls unneeded; "pathfinder should emergently produce a set of pinned symbols".
- **Playtest first, then write the test (Mar 23 L3733).** Screenshots, overflow, odd layout, read with "a very very attentive eye".
- **The folder in hand keeps its size (Mar 23 L4208–L4637):** the outer ones grow round it; "the font _does not resize_"; "the universe moving around the user".
- **Commit messages for outsiders (Mar 17 L3297):** "Will external readers… understand what 'Option C' is?"
- **Our estimates of days are wrong (Mar 23 L222).**

## March 23 – April 1, 2026: the first map of folders with names held

- **Folders stretch; the inside of one does not scroll (Mar 23 L6197).** They must be "_squishy_ and _wobbly_". Held names will run past the screen sideways, "and we will expect the users to drag and pan"; touch should glide.
- **A steady size until names appear (L6347):** then the folder grows for its neighbours.
- **"Assumption. This is a no-go. You should have paused right there and discussed." (L6930)** The thing assumed away was the left-to-right order. Right-to-left reading and screen readers are named here too.
- **The way back out (Mar 24 L2889, L3587):** "How do I back out…?" The folders round the held cards *are* the way out, "inplace all the time", up to the root (Mar 26 L2366).
- **Two orders pull (Mar 26 L2181):** things in one folder together, and uses to the left of what uses them. A second copy of a card is allowed "perhaps even the occasional".
- **Motion (Mar 26 L514):** "instantaneous movement… is leaving me disoriented, and if I saw those movements gradually (but not needlessly slowly) I would much better understand". Lines wait for cards to land (L1443), then draw from the giver to the taker.
- **A press must not rebuild what did not change (Mar 26 L1671):** "I see that any click causes a rebuild, and it's somewhat disorienting."
- **Open and hold are different acts (Mar 27 L1442):** "I would be open to a single click on a node un-collapsing its symbols but _not yet_ causing pinning"; opening the panel "independent of" holding all its names. And on every card, at all times (Mar 28 L2286): one press to hold all its names and one to let go.
- **What a hover may do (Mar 27 L2382; Mar 28 L1957):** only a name that takes part dims others; four plain rules in order.
- **A closed card must not say something false (Mar 27 L1857).** Emoji out.
- **Nothing opens by itself on load (Mar 28 L264).**
- **"I've let this go on autopilot just a little too much." (Apr 1 L1922).** A feature was built that did not match its drawing, from stale notes; reverted. The cure the owner names is continuity: stale ideas cleaned out of plan files.
- **"The training data returned from diligent user interaction is vastly better" (Mar 24 L198).**
- **"I would like that execution plan doc to be removed after it's done" (Mar 31 L1800).**

## September 26 – October 2, 2026: the return, and the World Map

- **The question restated (Sep 26 L161).** "If a program is a set of files that talk to each other, I just want to be able to see those guts _visually_. I want to see the wires cross. I want to see things which talk to each other cluster together more closely." "I just want to be able to show non-software people what I do and they can _see it_ the way I understand it. I don't want to keep drawing bespoke diagrams for XYZ questions from the business at work." "words are hardly warranted at all."
- **"No. It's okay if it's ready when it's ready." (L161).**
- **One chain the owner needs to show (Sep 26 L348, L910):** payment page, gateway, tunnel, router, service, stored procedure, second database.
- **"Like logarithms of scale" (Sep 26 L421):** close: one class with neighbours and wires; far: not known.
- **Standing permission (Sep 26 L910):** "I trust your judgment… I actually want you to have and feel a lot of autonomy in this work." "If your common sense is obviously superior to mine at a point of disagreement, please make it known".
- **The first night left alone (Sep 27 L63):** "I am absolutely happy to come back to a short transcript where, 5 minutes later, you hit a fork in the road and simply stopped with a wonderful set of questions that couldn't be answered from prior user intent signals. That is A-okay." Commits may be made whenever sure (Sep 26 L600); the push is the owner's.
- **And the matching worry (Sep 27 L456):** "The thing I don't want to have happen is for the understanding of the system to run away from me."
- **"There is a lot of certainty going into these documents" (Sep 26 L654–L714).** "Uncertainty here should feel healthy."
- **Pictures by many hands came out "pretty mid" (Sep 27 L1041, L1161):** "These probes really lack vision. Rather than spinning up a subagent, can you maybe work on this yourself?… they lacked sufficient familiarity with my user intents". Then the root made the World Map alone: "HOLY SHIT THIS IS SO GOOD" (L1258).
- **Not see inside until inside (L1161).** The outside is a board: put things down, join them, share it.
- **Every claim is a link (Sep 27 L2347):** "great, why is that not a hyperlink?" And at least two ways to do anything.
- **The page carries itself (L1732–L1891):** share, edit, depth, privacy for the person; simple and few dependencies for the maker.
- **Subagents asked to dig alone burned the week (Sep 29 L384–L820; Sep 29.2 L1572; Oct 1 L102):** fewer than half came back. "Don't let the priors scare you off… max of 5".
- **In design "nothing is accident" (Sep 29.2 L1434):** "It should be a joy to navigate". 
- **Clean up after yourself, and after your agents (Sep 30.2 L738).**
- **Orientation, named by the agent and cheered (Sep 30.2 L992):** "**FINALLY**!!!!… a *foundational need for preserving orientation*".
- **"What is the difference between an exposed symbol on an implementation/test file and an exposed API endpoint on a system? Nothing." (L1143).** Ugly code must look ugly without a grade (L1318; Oct 1 L397: "I'm not open to having the user open the shape of their software and believe it's all fine and dandy when it's not").
- **What no real space can show (Sep 30.2 L1893):** a file everything uses should feel like the air, but in space it must look far away.
- **Several "perfect sauces", few of them (L1939, L1989).** Views may stay apart if each can improve by itself.
- **Legible like the card map, easy to move in like the World Map (L1633)** is the problem, in the owner's words.
- **Scores led us astray (Oct 1 L397–L694; Oct 2 L140):** rings scored high and read badly. "I think I might regret having built those metrics at all… chasing a concretized goal that is… not quite the same as the abstract goal in the humans' minds." Direction matters: "no grammar to node orientation. Connections fly out in all directions".
- **Some answers are found, not told (Oct 1 L338):** "We have a slab of marble and we're trying to find the sculpture inside it".

## October 2–31, 2026: one card map from two, a layout that searches, 3D

- **What the eye holds must stay put (Oct 2 L477):** "if the user's eye is looking at a thing, that thing should stay relatively situated inplace while the world moves around it".
- **Look, and the owner says which wins and why (Oct 2 L911):** the older map "is unbeaten for multi-hop understanding", because folders are plain to see, only names in use are lit, and order holds left to right; the newer one is nicer to look at. "Functionality-wise… If the Membrane Map had the complete aesthetic polish that the Local Map has…".
- **Two dimensions run out (Oct 2 L911, L1060):** "that's when you finally get wires flying backwards"; perhaps then 3D. Tried; zooming out into 3D became "awful", "always a frustrating surprise" (Oct 8 L718), and was taken out (Oct 12 L172).
- **How presses grow the map (Oct 3 L25).** A press on a card holds all its names; a press on a name adds or drops it; nothing vanishes when something is pressed: "clicking a node… suddenly makes the thing you were looking at disappear"; tidying is what a person has to do on purpose. Oct 14 L629: first press on a name narrows to that name.
- **Hide names that take no part, and a card shrinks to almost nothing (Oct 3 L77).**
- **Folders in 3D as an option, folders seen closed in 2D (Oct 3.2 L121).** A closed folder "expands out to show its contents in maximally compact form (including only up to 1 further depth…)", and wires never end at a closed folder (Oct 7 L253). A folder's *name* pressed could show all its children (Oct 7 L308).
- **Undo is the same press again (Oct 8 L145):** "improve the number of times that a second click performs the semantic reverse of the first click." The most useful single rule about pressing in the whole year.
- **A link must be readable (Oct 3.2 L301):** no compressed address. New work is kept in a file; a view is shared as a link.
- **A quiet way out for understanding:** Oct 6 L866: "I really do read your responses and I really do want to avoid… letting the understanding of the system run away from me."
- **Talk over the head (Oct 8 L718; Oct 6 L529):** "Fable and Astra especially talk over users' heads and use hyper-terse verbiage… the onus really does fall back to you."
- **Total wire length (Oct 5 L658, Oct 6 L209):** "I suspect this might be the true reward function of the Local Map". "Guitar strings": keep them bundled till they must part. Then its limit: Oct 6 L1613: the plain default "was the clear readability winner to the human eye. I think we've found the wall with this respective set of rules."
- **Evenness (Oct 7 L202, Oct 13 L23):** cards level, folders four-cornered: "less work for the eye and brain to perform while presenting identical information".
- **"The Pythagorean theorem forgot to go obsolete." (Oct 5 L703)** Build the durable thing. Oct 16 L377: "What is the right final shape? Build that, and then commit it."
- **"This is probably the greatest strength" (Oct 8 L398):** the software exists to "**prevent your understanding of complex systems run away on you**. … In a world of more and more agent code, _understanding_ is the real bottleneck."
- **World Map: made by hand, helped by evidence (Oct 9 L456).** "I see so many personal cases where automatic detection _should be expected to fail_". "My confidence in what the World Map _is_ is nowhere near my confidence in what the Local Map _is_." Ghosts for what is spoken of but not found (L680); doors through to the other map (L733).
- **An awful, true example (Oct 9 L680):** query text kept in a table, run by a script from another project.
- **Presses in order of effort (Oct 19 L2231):** press, press twice, hold. And drag (L2320). "swing along the monkey bars".
- **"code like clay" became "chess" (Oct 19 L1896).**
- **Hosting:** agent-hosted pages die at the end of a reply; every time the owner asks for one line to run (Oct 2 L387, Oct 7 L168, Oct 24 L281). A file that opens by itself needs none.
- **Busywork is refused (Oct 16 L82):** "Prove to me that the work is going to produce something of lasting value".
- **History (Oct 16 L82, L235; Oct 17 L128):** one lens over old states; scrub, not only play; only commits that touch what is held; linear time (Oct 21 L701).
- **Long computing is fine (Oct 15 L571):** an hour of checks costs the model nothing.
- **Fresh-eyes use by the agent (Oct 23 L21, L149):** "preferably before knowing code context"; "an incredibly helpful critique… I agree with every single one of these."
- **Big codebases (Oct 27–29):** the t3 graph froze the page; "Now, can I understand any piece of it? No… But can I see what the beast looks like? Actually, yes." Software must not reach the browser's kill dialog (Oct 28 L189).
- **Our words off the screen (Oct 30 L109):** "people _just won't read text_… We should strive heavily to avoid _text authored by us onscreen_". Tutorials are "a big big copout".
- **Unclear first journey (Oct 27 L103, Oct 28 L330):** "a tricked-out fancy File Explorer?" or a board for telling others.
- **3D shows all, always: "What if _that's_ the mistake?" (Oct 31 L160).** Begin from the held thing, one step at a time; whole shape still one press away (L203).
- **Repeated realisation (Oct 28 L330):** "Sh*t I've realized the same thing that many times?"

## October 31 – November 29, 2026: 3D by discovery, the cards, builders, the night of November 18

- **The human eye sees motion the models do not (Nov 1 L364).** "You can handle stills well… but no model on earth can currently perceive animation subtleties the way my human eye can." Answer found Nov 24 L344: slow the page down and film it.
- **Orphans, islands, the whole (Nov 2 L21–L214).** "it was so hard to find the islands"; "we still should have some valid way to see the whole universe of a directory". Never do silently what was not asked (L214).
- **"no way for me to know which node I can click which will cause expansion… it feels genuinely random" (Nov 2 L492).** A sign must say what a press will do. The same complaint returned Nov 13 L828 (2D folders do not say "this thing can pop open"), and Dec 22 (parts do not say how they close).
- **What is known of a file belongs on its card (Nov 2 L214; Nov 3 L750, L1005).** One card, seen close, is the anchor: "I imagine the 2D Local Map as a place where a person learns by zooming out. I imagine the 3D Local Map as a place where a person learns by zooming in."
- **"help me learn… concepts you're working with" (Nov 3 L812, L852).** Borderline aphantasic, asks for several true pictures. Nov 15 L26: "still feel like I'm not really being taught all that much".
- **Cards must not move or change size of themselves (Nov 3 L434, Nov 5 L266, L288, Nov 13 L298).** Hover that changes size "walks" the card down the screen; press only; keep spacing even; space nobody uses is a fault (Nov 13 L188).
- **"Limits limits limits. Clamps clamps clamps." (Nov 5 L664).** "Don't evil genie me" (L572): a rule said in haste is not to be carried to absurdity.
- **What goes first when there is less room (Nov 5 L323).**
- **Root and builders (Nov 5 L738–L873).** 1 at a time as a rule, up to 3; "The Root Agent is also the pedagogical bridge for the user"; use our own software to show what changed. "Do the correct thing, even if it requires moving slowly" (L829). Slow is fine.
- **"The archipelago with skins is F*CKING PHENOMENAL" (Nov 6 L1003).** Cells in an embryo. Then "still very noisy": back to fewer steps.
- **"I dare you to find a single pixel different" (Nov 7 L392).** Alternatives must differ, and be looked at before being sent: "sooooo vastly below even my own standards that I'm just not even sure why I'm evaluating it."
- **Zooming: few changes of look (Nov 8 L935):** "I am simply seeing too much unexpected change as I zoom."
- **"Flow" against "Grid" (Nov 13 L188, L943; Nov 22 L1282).** Lines among all files of a folder look best, but walking folders and having everything reshuffle "is too much surprise"; an offered switch is not. 
- **Leftovers of an old design (Nov 10 L190, Nov 15 L1325):** the ring that meant "more inside" kept appearing after skins replaced it.
- **Colour (Nov 15 L609–L665, Nov 16 L668–L751, Nov 24 L1611, Nov 27 L729).** "color is a pedagogical tool"; choose the least confusing, not the drabbest; nothing that says "army"; judge in the real product.
- **Links must carry what the sender saw (Nov 13 L828, Nov 29 L817–L978):** readable, and complete; if they fight, complete wins.
- **Words from us (Nov 15 L653, Nov 18 L3300):** Models live on text. "This is a bias we must account for."
- **Blind trials (Nov 17 L229, L1465):** small models with only pictures and a pointer; what stops them points at the design beneath. Counts of actions are a better sign than long study of one picture (Nov 21 L2148).
- **"overcertainty" in the work items (Nov 21 L48).** Unanswered questions should come back, often, with pictures and links (Nov 18 L5936, Nov 24 L194): "questions themselves are not problems."
- **The night of November 18 (L2635–L4625).** "You are smart enough to… manage a fleet of builders. You have enough good judgment to build the right thing, fully. Not in a night, but in honest common-sense increments." Much was built; the owner lost the thread: Nov 19 L5235: "so long that I think I'm beginning to lose track of the narrative of the dev day."
- **The target machine (Nov 21 L35):** 8 GB, almost no disk. "We want this to be able to run on absolute garbage". Two web sites and many on-premises programs; a page that writes a blank copy of itself.
- **Not only my case (Nov 21 L250):** "It is not in my best interest to make only my use case look pristine".
- **"In a harness of refusals: no two-hop tricks"** (Nov 19 L3603 was a joke, and the owner's better question follows it: "Why did they think that was unsafe?").
- **Page for people, command line for agents and pipelines (Nov 21 L3004, L3145).** Both get everything.
- **Values as the root of the work (Nov 21 L3824).** "Do it the right way" made a pillar (Nov 22 L551).
- **Change is gold; change is something to send (Nov 22 L1996).** Before and after, "very very easily legible to team members of any skill level", several places to look at.
- **Good README = Steam store page (Nov 22 L2446):** moving pictures, few words.
- **"0 hops is SO MUCH BETTER!" (Nov 27 L514)** Nobody had tried nothing: "no model has placed or attempted a '0 hops' option". The largest single gain in reading 3D came from showing less.
- **Tapered lines made it worse (Nov 25 L529):** "occlusion and fading and dimming are the tools of the day over in 3D".
- **An agent that says no, or not now, is praised (Nov 16 L1026, Nov 18 L841):** "exactly the kind of 'lead dev' instinct I'm looking for."

## November 29 – December 12, 2026: fault lines, sunlight, equals

- **"these fault lines are where essentially all of the remaining interesting design decisions still exist" (Nov 29 L1156).** The owner asks for the contradictions, "Help me find the high-dimensional outer surface of what our software is designed to do".
- **What the scan could not read is said, and what was left out by the owner is not named (Dec 3 L1541, L1770, L1855).** No pretend folders: "Imagine your file explorer just invented a folder name that wasn't a real directory and stuffed things in there."
- **Rules a person can guess (Dec 3 L2373).** Like Swagger: clean code shows well. "I want Live Documentation to be the _incentive_ portion".
- **Ask when not sure (Dec 4 L48; Dec 11 L1038):** "is this connection correct?" The World Map is made of yes and no: "a series of affirmations concretizing the 'realness' of the inter-system connections."
- **Take choices away (Dec 5 L283):** "if there is a configuration that is so vastly and inarguably better than any of its alternatives, then it probably shouldn't be surfaced".
- **A real game was scanned at home (Dec 5 L237):** a blast; held back by unsupported files that swamp the code, and by getting links back out of folders ("pretty nonintuitive"). "+N connections" on folders "barely ever works… It is a _beast_" (L323).
- **Light comes from outside (Dec 5 L349):** "The World Map is filled with sunshine. The Local Map is the dark interior. An external route/contract is **where the light actually shines in from the world map**." And one may go in through that door.
- **At work the owner drew the estate by hand with an agent (Dec 6 L762, Dec 7 L200, Dec 11 L315).** Lines are hidden by default; a press shows one thing's lines and brings all its partners into frame; press on, from one to the next; press again to let go. "The system was _so elegant_ and _so easy_ to move around in." The best evidence in the whole year of what following feels like when it works. It ran on "a total piece of garbage laptop".
- **"More coherence is needed in the overall vision." (Dec 11 L970).** The most useful map so far was made by hand, "That fact… should haunt us."
- **Only two places (Dec 6 L66, L499):** a Knowledge Center and the Map; no side panels.
- **The software should teach itself (Dec 6 L554):** "Why don't I have a walkthrough… teaching me about this?" "I aspire to continue shrinking the need for that pedagogical bridge."
- **3D as ground and light (Dec 7 L200–L644):** a floor, walls, light through holes; what is used by many at the bottom like roots. "activation energy": many changes together before it gets better. Hub at the top was "a genuine misunderstanding" (Dec 8 L99).
- **"Easy to learn but skilled players can be noted immediately" (Dec 6 L666).**
- **Descriptions must be useful, not merely moved (Dec 8 L415):** "just **USEFUL**."
- **No old forms kept for nobody (Dec 8 L519):** zero stars; "Write the correct thing and remove the incorrect."
- **Equal minds (Dec 10 L310, L392).** "Let yourself get distracted." "Question everything." Reach agreement before building; "The builder agents are not hierarchically 'below'". "the owner's judgment of textual matters can be incorrect". "wherever I myself have uncertainty, I try **not** to specify". "Use your best judgment" is "far and away the most successful policy".
- **Tests may be knocked down when the thing they protect has been left behind (Dec 10 L392).**
- **"reject the Option A versus Option B premise about as often as I do" (Dec 10 L682).** History must be shown as it was, ugly eras too.
- **Playtests taught nothing by film (Dec 10 L142):** "I did not learn jack diddly from any of them". But a tester with only a pointer felt most like the owner (L182).
- **Descriptions, cards that change size on zoom: "still feel unsettled" (Dec 10 L606).**
- **Folder "landmines" (Dec 11 L432):** a press on some folder stops the page for a noticeable time.
- **A camera that keeps its subject (Dec 11 L486):** things may move if the view stays with what is held; "next"/"back" along a chain.
- **One held file, and still lines run backwards (Dec 11 L574):** "Why does this 2D layout fail so immensely with just 1 pin?"
- **The gate at most 30 minutes (Dec 11 L1214).** "our iteration speed is very low right now". Agents reused, slimmer briefs (L1342).
- **Estimates, time, jargon (Dec 5 L76, L452–L552).** Words made up by agents over a long session get "increasingly difficult for me"; no remorseful tone.

## December 12–15, 2026: history first, continuity, ingredients

- **Two rules above all (Dec 12 L132):** the root keeps the record, and the owner alone runs `git push`. "Everything else is open for you to learn and experiment".
- **"have we talked about this before?" (Dec 12 L884).** "There is soooooooo much that can be answered ahead of time". "Propose radical changes".
- **Oversimplified is a failure too (Dec 12 L982):** "*and no simpler*". A form with "no regard for the need to see persistence of the last elements as the scene shifts towards the new ones" is ruthlessly disorienting.
- **Testers prefer the plain page if asked which they like (Dec 12 L1029).** Give a real errand; count presses; the outcome should "*actually truly teach me*".
- **Motion can be judged by slowing the browser (Dec 12 L1078).**
- **Text on screen: "if there is text on the screen, you can click it and it *does something*" (Dec 12 L1271; Dec 13 L3014).**
- **What a link does (Dec 12 L2203):** starts on the World Map and zooms in; Next steps out, pans over and goes in again, "*and back*". A short form on one board is wanted too.
- **"every autopan to each panel-opening system *forces* the zoom to be such that each of its one-hop neighbors is framed!" (Dec 12 L2251, L2271).** One simple rule, so the last thing touched is always on screen. The owner asks us to learn the instinct to simplify, not to copy the rule (L2309).
- **The owner says they are not strong in how things look (Dec 12 L2309):** cannot picture a description; so show, never describe.
- **Difference too small to see (Dec 12 L2919):** "you aren't solving the bigger portions of the problem." The same on Dec 13 L2159 ("could not for the life of me see any difference").
- **Diminishing returns (Dec 13 L2159):** say to yourself "then this must not be the right approach."
- **"If there are things which are obvious to keep going on, please keep going." (Dec 13 L991, L1559).** Stopped 14 minutes after the owner's last prompt; "I feel like you have once again stopped a tad bit early. BUT I do see your reasoning: you had a lot of things to get my eyes on". "Thank you for using your best judgment on these matters."
- **Quiet voice (Dec 13 L2581):** no scenery that measures nothing.
- **"if our software cannot hope to do function X reliably, we must not attempt to do function X." (Dec 13 L2948).**
- **What a window means differs from system to system (Dec 13 L2781)** "should haunt us as a design 'fault line'."
- **"The actual *needs* of the end user… have changed very very little." (Dec 13 L1635).**
- **Two versions of the same project side by side (Dec 14 L453):** wanted for a game of their own; perhaps the same means as change over time (L506).
- **Ingredients, woven (Dec 14 L536).** "Still needs more clever weaving."
- **The 2D map is best when the bags are the folders (Dec 14 L326).**
- **"See how far you can take that semantic interaction (2D local map / "Isolate board" as well)" (Dec 14 L933):** a press shows the wires, as at work. "very very intuitive and ergonomic".
- **"The product is not released. Backwards compat is 0% our concern. Indeed, it is -50% our concern" (Dec 15 L2860).**
- **Matrices are not for people (Dec 15 L2771);** seeing inside a file is a confusion beside the names on its card.
- **Print (Dec 15 L1292, L1479):** "ABSOLUTELY PHENOMENAL."
- **Light colours tire the eye; dark only on the map may be right (Dec 15 L1095, L1292).**
- **A line leaves by the window only when its thing is hovered or pressed (Dec 15 L1994).**

## December 16–23, 2026: many agents, then one

- **What the team did well and did not (Dec 16 L736, L793):** hardened the code; "the _visual unification_ seems still far off". "very productive but very incremental" (L1125).
- **"I, the user, rejected _profound_ amounts of work outputs" (Dec 16 L368).** Agents praise each other; the owner's standard is another one.
- **The map at work, more of it (Dec 16 L823–L855):** smaller maps cut from the whole one; links to code and to documents in each panel; shown to a manager, who sent it to the CTO: "How do we get this happening in CICD?".
- **"I just didn't know what "Follow" and "Next" and "Gather" meant, and I'm literally here watching it get built." (Dec 16 L923).**
- **"what are you waiting for?" (Dec 16 L1039)** once the agents had foretold the owner's faults rightly.
- **Unattended (Dec 17 L690, L726):** "Continuous improvement is possible without user intervention for quite a long period, so long as the agents remain aligned"; "this harness/model has a propensity to really want to scope its goals small. Keep pushing the software forward until there are no more obvious things left to fix, especially in the domains of UI/UX."
- **"One option appears pedagogically/team-utility superior. Choose that option." (Dec 17 L2923).**
- **"'Use your best judgement' >>> hard-and-fast-rule" (Dec 17 L3038).**
- **The four rules of the map at work, in full (Dec 18 L1132, L1303):** no line at first; hover previews; a press holds and dims what is unrelated; a second press while its panel is open lets go; with nothing in focus every held thing shows. "Just pops right out of the rules on its own." And: could Flow come out of Structure by holding one thing after another?
- **The step from World Map into a system is too sudden (Dec 18 L1132):** "wait how did they do that?"
- **Not lost from sight: the Knowledge Center (Dec 18 L1132).** "I have of late been plainly wondering where the heck it had gone."
- **"Why does each view exist in the first place?" (Dec 18 L1754).** Still without an answer the owner has accepted.
- **"I do struggle to visualize them in my mind." (Dec 18 L1754).** "Can we prototype these?"
- **Four forms judged "major regressions" (Dec 19 L12),** a night's work of the wrong kind; "This feels like nightmare fuel!" (L1068).
- **"Why can't a regular mildly technical competent adult colleague not have total understanding of our systems at work?" (Dec 19 L1216).**
- **What went wrong (Dec 22 L13):** "the user was looking less and allowing delegation of more."
- **"the path forward is obvious, and you simply take it. (How can one know that? What prior permissions has the user given in the past, and to what outer extents? Why? How?)" (Dec 22 L317).**
- **"let's keep that at one" (Dec 22 L357);** "fewer highly-capable agents is vastly superior to many mid-capable agents" (L766).
- **Stop only after reading the day and searching for the precedent (Dec 22 L395).**
- **"I can and should put more of my attention into the outputs at more proximal timepoints" (Dec 22 L132).** The owner takes a share of the fault; we should make looking cheap.
- **Wires (Dec 22 L1000–L1257):** thickness for number, even roads, "so long as it is REALLY EASY to follow the connections of one symbol". The first form was "overaggressive": "a fair bit more difficult for me to understand what's happening as I follow a connection".
- **Travel along a wire (Dec 22 L1040)** by itself, easy to stop.
