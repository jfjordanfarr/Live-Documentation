# Live Documentation, in its own words and in somebody else's

## 1. What is this project?

The most consequential change in the history is who is supposed to be surprised by what the software finds.

In October 2025 it was a coding agent that had overlooked something. By late 2026 it could be the person who had commissioned the software, the person who had written it, or somebody receiving a link from either of them. The last of those people might never have occasion to run a scan.

The present README scarcely addresses that last person. The examples README has practically nothing else to do.

### Eighteen passages

All conversation references below are relative to `AI-Agent-Workspace/AgentSessionHistory/`. For instance, `2026-09-26.1.md:187` means `2026/09/2026-09-26/2026-09-26.1.md`, line 187. Dates identify the session files. Some sessions ran into the following day.

These are the owner's messages, including their accounts of explanations given to other people and their descriptions of prospective users. Those accounts are different kinds of evidence from testimony by the prospective users themselves.

**October 16, 2025. The first request to Copilot.**

1. “My desire is for Github Copilot, while working in agent mode, to be given intuitive clues about salient context sitting _just outside_ the bounds of its current windowed knowledge, _based on the changes it is making_.”

   `2025-10-16.md:5`

**November 8, 2025. Designing the contents of a document about one file.**

2. “What does this file do?”

   “Why does this file exist? What happens if this file gets modified or deleted?”

   `2025-11-08.md:322–323`

   These were questions for *different sections* of the document. That distinction has been lost in today's README.

**November 17, 2025. Explaining to Copilot what might actually make the command line useful to Copilot.**

3. “What if you needed to know who depends on or who references a given code file?”

   `2025-11-17.md:487`

4. “allowing us to check an entire chain of functionality in _one_ terminal command.”

   `2025-11-17.md:491`

**December 8, 2025. Discussing interconnected files in several languages.**

5. “Frankly, our tool is capable of just picking up a file folder, traversing it, figuring out how the parts connect, and showing it to you.”

   `2025-12-08.2.md:292`

**December 19, 2025. Explaining the ambition to bridge the gap between people accustomed to working visually and people accustomed to reading code.**

6. “a common visual language with which they can communicate about their software”

   `2025-12-19.1.md:1226`

   The same message goes considerably further, including a claim to have closed the communication gap entirely. I would keep the ambition and discard the declaration of victory.

**February 24, 2026. Questioning the project's own premise.**

7. “but is the production of documentation the primary use case?”

   `2026-02-24.1.md:1800`

**March 23, 2026. Explaining why the state of the picture belongs in the URL.**

8. “I want to send a colleague a URL and have their screen show my version of this free-exploration local-map-like display”

   `2026-03-23.1.md:1691`

**September 26, 2026. Returning to the project after several months away.**

9. “By now it feels to me more like tooling to actually, as a human, understand one's own programs.”

   `2026-09-26.1.md:177`

10. “I want to see the wires cross. I want to see things which talk to each other cluster together more closely.”

    `2026-09-26.1.md:183`

11. “I just want to be able to show non-software people what I do and they can _see it_ the way I understand it. I don't want to keep drawing bespoke diagrams for XYZ questions from the business at work.”

    `2026-09-26.1.md:187`

**September 30, 2026. Describing to Codex what happens after the first person has arranged a picture of several systems.**

12. “Even better if a colleague can take my version, mess with it, and send it back to me with their own ideas.”

    `2026-09-30.2.record.md:1338`

**November 3, 2026. Explaining what the two perspectives are for.**

13. “I imagine the 2D Local Map as a place where a person learns by zooming out.

    I imagine the 3D Local Map as a place where a person learns by zooming in.

    And I imagine shareable links which could traverse both.”

    `2026-11-03.1.record.md:1011–1015`

**November 12, 2026. Disputing what somebody opening the application ought to see first.**

14. “My hope is that the majority of user interactions are link sharing to see the same thing on two different screens. But I do very much want a brand new user to feel the excitement of exploration and discovery.”

    `2026-11-12.1.record.md:381`

**November 21, 2026. Deciding what the browser and command line should have in common.**

15. “The primary user of the browser form is human users”

    “The primary user of the CLI form is AI agents”

    “Both need everything we give. They just enjoy it in different formats.”

    `2026-11-21.1.record.md:3005–3008`

**December 6, 2026. After an explanation from Gemini of something the software could already do.**

16. “The LLM continues to act as the pedagogical bridge between myself and the software's internals, but I continue to want the software to tell me about itself.”

    `2026-12-06.1.record.md:558`

**December 30, 2026. After spending time adjusting the music.**

17. “I absolutely recognize a change when I hear it again.”

    `2026-12-30.1.md:1391`

**December 31, 2026. Reporting how the owner introduces the program to somebody who doesn't write software.**

18. “I can finally show you what computer files actually look like, and what they actually do, and how they change.”

    `2026-12-31.1.md:541`

### Which should carry a README?

**5, 11, 14 and 16.** In that order.

- **5** supplies an explanation in one sentence. You can give the program a folder. It finds connections. It shows them to you. A reader can already decide whether this is of interest.
- **11** supplies the circumstance in which that ability is worth having. Somebody needs an explanation of particular software. Drawing a fresh diagram for every question is expensive, and the diagram will soon be wrong.
- **14** supplies a test of the page. Can the visitor show somebody else the interesting thing they just found? Currently the README fails to teach this.
- **16** supplies the editorial method. Make the first explanation something the stranger can substantiate by following the links on the page.

**17** deserves an experiment a visitor can try. It is a report of an experience. There is no good reason to convert it into a guarantee about everybody's hearing.

**18** is the most seductive passage in the collection. It supplied almost the entire organization of the current README. There is a difficulty with taking it literally. The owner was *showing somebody the software* while saying this. The other person could see the files, hear the sound, ask a question, interrupt and change the subject. A page repeating the words in the absence of that interaction has considerably more explaining to do.

The earlier ambition in **1** has survived remarkably well. A person looking at a file can find out what lies just beyond the part of the program they know. That is a much more durable account of the project than its changing relationship to the capabilities of the latest coding agents.

For the examples, two further instructions matter. The owner wanted real programs in languages outside the usual JavaScript and TypeScript collection because scanning unfamiliar software keeps exposing shortcomings in the tool (`2026-12-31.1.md:341–343`). They singled out the history of T3 Code as a particularly useful example of many systems doing things at once (`2026-12-31.1.md:851`). There is a reason for the selection of those maps. The gallery should let the visitor in on it.

## 2. How the owner explains things, and how they react to our explanations

### They start with something the other person knows how to do

At `2026-12-31.1.md:541`, the two small phrases about writing and describing something precisely enough that it exists are chosen for a particular listener's familiarity with writing. The owner explains *why that comparison occurred to them*. That is material evidence about how they teach.

The README has extracted the comparison and installed it as the nature of software.

There are other demonstrations of the same practice.

- To a coding agent, the owner asks what the agent could accomplish in one terminal command that it could not readily accomplish by reading a file. `2025-11-17.md:457–491`.
- To an agent trying to understand the range of experiences the product ought to offer, the owner recalls a game in which picking an apple is exciting at the outset, and much later the player can fly away from the starting region. The very next paragraph starts from the smallest useful interaction with a single class and admits uncertainty about how far out the picture might ultimately extend. `2026-09-26.1.md:431–435`.
- To an agent arguing that the existing storage design was sound, the owner imagines a colleague opening their editor after a scan and discovering “3K+ UNCOMMITTED FILES!” Then comes “How do we stop _that_, I wonder? Can we? Should we?” `2026-10-03.2.record.md:407–409`.

That last exchange is a better introduction to the eventual change in how Live Documentation stores its results than any description of the merits of a binary format.

The owner is willing to abandon the analogy after it has served its purpose. The agents have a marked tendency to move in and furnish it.

### They put themselves in the recipient's chair

The explanation at `2026-11-03.1.record.md:1005–1015` is unusually instructive. The owner has actually tried a zoom comparison, admits that they may have explained the requirement badly, and starts again with “Look, imagine that I wanted to share with a colleague a view of everything that interacted with _one_ Csharp class.”

They describe what should fill the screen first, what can be cut off, what the recipient will do next and what the recipient will have learned by doing it.

The December account of an independently adapted map gives an equally concrete example. The owner describes the different appearance of links that would take somebody to another place on the map and links that would open another browser tab. Even pieces of the map whose internals were unavailable could have useful destinations. `2026-12-16.1.record.md:841`.

The practical concern is whether a person will understand the consequence of clicking something *before clicking it*.

This is missing from many of the links in both current pages. “Go in,” “Follow it yourself,” “There's more” and “as here” offer very little of that information.

### They like an explanation that survives an objection

Several exchanges are especially revealing when read on both sides.

**Copilot's case for a command-line inspector, November 17, 2025.**

Copilot offers “Zero-hunt lookup,” “Focused slices,” “Prompt fuel,” “Consistency guard” and “Day-to-day dogfooding.” `2025-11-17.md:459–465`.

The owner takes the claims apart. The directories already mirror one another. The documents are short. An AI agent can read Markdown. What would actually save it work? Finding a chain of dependencies. The owner introduces the Oracle of Bacon analogy and proposes the two endpoints. Copilot returns with a materially different design. `2025-11-17.md:467–507`.

The Kevin Bacon reference on the current page has a genuine history. Its original purpose was to explain an interface to somebody designing that interface. A general audience has no particular need to know where the idea came from.

**Copilot's description of the product as a linter, December 15, 2025.**

The passage under objection says that the linter gently nudges the person into updating a document. The owner objects that the program does much of the work itself. Copilot changes the explanation. The owner replies “Better!” `2025-12-15.1.md:623–640`.

There is an uncomfortable detail. The replacement also claims automatic 100% correctness. The owner had used that language too. Approval of the correction is evidence about the importance of explaining automatic generation. It is very poor evidence of 100% correctness.

**Claude's account of how a map of whole systems might work, September 26, 2026.**

The reply shows the same relationship at several scales, draws the proposed chain of systems, separates evidence found in contracts from configuration and human declarations, and names the weakness of the then-current C# reader. `2026-09-26.1.md:378–415`.

The owner replies:

> I finally saw my vision repeated back to me with clarity (including clarity about its ramifications and expected difficulties).

`2026-09-26.1.md:427`

That parenthesis is doing important work. The reply has made it possible to disagree about a particular part of the design. It gives the owner somewhere to put the next thought.

**The explanation of a proposed storage format, November 21, 2026.**

This is the most useful writing sample I found in an agent response. Read `2026-11-21.1.record.md:3464–3533` in full.

It opens six lines of inquiry, including a colleague sending a saved page, hostile input, two people planning together and the map leaving the organization. The first case begins “An HTML file is a program.” The fifth identifies a staging address already present in a sample map. It ends with things the agent does not know.

The owner calls it “a killer response,” asks about an unresolved case, and suggests that this is the rare sort of prose from the makers of the application that would be worth putting on screen while the application works. Then they explicitly caution against taking that request as an instruction to reproduce the words. `2026-11-21.1.record.md:3602–3623`.

There is a better editorial standard in that exchange than in any instruction to imitate the owner's style.

**The explanation of what lies under a building, December 30, 2026.**

An agent writes “what a system is built from comes up through the floor, and what it talks to goes through the walls.” Elsewhere it admits “The bends are still decoration.” It explains why it recommends roots over the other visual treatments and lists what the picture cannot yet establish. `2026-12-30.1.md:1091–1114`.

The owner has been trying the result and replies that they have never known the dependencies like this, chooses roots, then reports a problem seeing the glow in daylight. `2026-12-30.1.md:1144–1154`.

The enthusiasm here is predominantly about the experience. The sentence about the floor and walls is worth studying because a person can look at the picture and use it immediately.

### They reject having the cost of a bad explanation passed to them

An agent has blurred the distinction between the World Map in the software and a map of the work involved in designing it. The agent writes “Rather than describe it a third time” and directs the owner to a scratchpad. `2026-10-08.1.record.md:696–704`.

The owner replies:

> if I, the user, really am reading your responses and don't understand, the onus really does fall back to you.

`2026-10-08.1.record.md:724`

The rest of that paragraph explicitly implicates both Fable and Astra. Brevity can increase the time required to achieve understanding.

On December 5, the owner objects to accumulated work jargon such as “Finish `scale` m3,” explains how little of a complicated picture somebody attends to at any one moment, and later objects to the introduction of a release “train” into an otherwise interesting explanation. `2026-12-05.1.record.md:78–80,480–482`.

On December 6, they describe the model tendency to add, repeat and reaffirm whatever has already been said. `2026-12-06.1.record.md:531`.

### They want moving pictures that teach something

On November 22:

> The best READMEs on GitHub look like Steam storefront pages. Not a lotta text, but lotsa movin' pictures showing off what it does.

`2026-11-22.1.record.md:2446`

On December 7 they propose linking directly into the application to avoid maintaining screenshots. `2026-12-07.1.record.md:114`.

On December 10 they specify an exercise in which somebody has to use the tool to teach a competent adult about a real program, with explanations that can be checked against its source. They want to see how much of the explanation can eventually be conveyed by a useful hyperlink. `2026-12-10.1.record.md:51–53`.

After seeing the resulting videos:

> I did not learn jack diddly from any of them at all. I don't have the slightest clue what any of those webms was trying to tell me. I am a confused colleague.

`2026-12-10.1.record.md:163`

A camera travelling through an impressive quantity of information does not settle the matter. What does the viewer know at the end that they didn't know at the beginning?

### The request to capture their voice has a history of its own

On November 19, 2025, the owner did ask an agent to study their style and write in their voice. They subsequently objected to “golden gate,” then to “ope” and “hot damn,” and explained that what they needed was for the agent to have an idea of how they think.

`2025/11/2025-11-19/Antigravity/0e8d4bb2-6c35-4c7d-9e9d-18bb07d5a3f7/Incorporating Future Vision.md:141,163,177`

On December 31, 2026, the owner asks for a study of their writing style at line 487. Claude launches an assignment called “READMEs in the owner's own voice” at line 491. Two minutes later the owner writes:

> Wow I shouldn't have said "writing style". My writing style to agents is a terrifying mess of dense nested parentheticals.

They specifically recommend examining their pushback on agent writing. `2026-12-31.1.md:495–499`.

The objection to the payment example and the distinctly Claude-like writing comes at line 533. The encouraging words at lines 623–627 precede receipt of the writer's report and the commit of the replacement at line 631. They cannot reasonably be cited as approval of that replacement.

The January 1 objection is explicit about authorship. `2027-01-01.1.md:514`.

There are two separate mistakes here. One was assuming that the owner's conversational manner was desirable as the project's public register. The other was placing an account of somebody's life and perceptions in their mouth. Fixing the pronouns addresses only part of the second mistake.

## 3. The pages as they stand

Line numbers in this section refer to the two supplied files in `material/`.

### `README.now.md`

#### The opening, lines 3–11

**“A file explorer that shows what the files do.”**

This is short, memorable and too broad. It invites the expectation that somebody can give the program a folder of arbitrary files, open one and see what it does. Much of the interesting work here is specific to software, and much of what software does cannot be recovered from a static reading of its files.

There is also a perfectly good object missing from the sentence. A *map* is what somebody gets. It is the word the owner and the application use all the time.

**The opening film.** Keep it. This is the most economical explanation of the continuous change of scale. The text should give the stranger the means to reproduce it. The examples page remembers to mention the mouse wheel. The main page doesn't.

**“Software is writing: somebody describes a thing so precisely that it exists.”**

An attractive line adapted from a particular conversation. As a general account of software it becomes a little canny piece of advertising copy. Plenty of precise descriptions fail to produce the things they describe. More importantly, the sentence gives no help reading the remarkable picture just above it.

**“Above, it is looking at itself”** is useful. Put that information closer to the film. The scale is credible. The local Explorer data I inspected contained 2,312 files. That includes tests, documentation and other material. The scan has exclusions. “The more than 2,000 files it is made of” encourages an unnecessarily literal reading of that count.

**“There's nothing to install”** and the local reading claim are worth keeping, scoped to the browser scanner. They answer two immediate questions. Add that scanning the source doesn't involve running the program being scanned. See `SECURITY.md:7–13`.

#### The file card, lines 13–17

The film and the account of the two sides of a card deserve their space.

“From outside, a file is a small glowing ball among the others in its folder” describes a drawing choice. It does little to explain what people make of the drawing.

“Left of it stand the files it needs, and right of it the ones that need it” sounds like somebody was asked to make ordinary technical English sound timeless. The earlier account of left and right was better. Also, the display can be mirrored, and the path display can reverse it temporarily. `docs/guides/visualizing-codebase.md:66–71`.

“With a few words from whoever wrote it” is a useful aspiration. A file may have no suitable comment. Some have technical descriptions written by agents. The reader should know where those words came from and why they might be missing.

There is a much better demonstration sitting in these very films. The first arrives at `dependencies.ts`. The second shows `sameName.ts`. **Both of them use the same function, `compareText`.** The second film even highlights it.

- `packages/engine/src/live-docs/dependencies.ts:14,157`
- `packages/engine/src/live-docs/sameName.ts:16,77`
- `packages/engine/src/tooling/compareText.ts:2–17`

The last file explains a real problem. Different machines could put the same names in a different order, producing differences in the documentation and history. Here the visitor can learn what a connection means and why the connected file exists, starting from the films already on the page.

#### The path, lines 19–25

**“Mostly, they use each other.”** Hollow. The reader has just been told that twice.

The Kevin Bacon comparison is expendable. The heading “What files do” is poorly matched to a demonstration of finding a path between files.

The password paragraph is the most serious defect on either page.

I ran the query in the README against the existing scan. It returns six files and five links.

| From | To | One of the names connecting them |
|---|---|---|
| `scanner-entry.ts` | `scanner-ui.ts` | `createScannerController` |
| `scanner-ui.ts` | `generatorCore.ts` | `ScanProgressEvent` |
| `generatorCore.ts` | `adapters/index.ts` | `WorkspaceFileIndex` |
| `adapters/index.ts` | `json.ts` | `jsonAdapter` |
| `json.ts` | `json.parts.ts` | `shapeOfJson` |

The second and third links are `import type` declarations. They let the author of the code refer to the definition of a kind of object. They do not pass the contents of a JSON file from one running function to the next.

See `packages/explorer/src/client/scanner-ui.ts:43` and `packages/generator/src/generatorCore.ts:24`.

The final file really does describe the shape of JSON values without saving the values in that description. `packages/engine/src/live-docs/adapters/json.parts.ts:15–23`. Another reader uses some strings in JSON to find references to files. `packages/engine/src/live-docs/adapters/json.ts:5–23`. Other parts of a scan can contain sensitive text.

The path found a relevant piece of the implementation. It did not establish the fate of a password. That distinction is central to understanding what sort of evidence the product provides. The example actively teaches the wrong lesson.

There is a separate production error. The `path.webp` film shows five cards, from `generate.ts` to `graph.ts`. Its present link opens the six-file query above. I decoded the links in the repository's README and checked frames of the film. The previous December 31 revision contains the correct link for the film. Its query still works.

#### The history and sound, lines 27–33

**The choice to tell this project's history using the project is sound.** The choice of history is poor.

The thirty files on the first mapped day are a reasonable account of that day's picture. The first Git tree has 31 entries, including tooling. I would avoid making a claim about the exact contents of the entire folder from a count of the files on the map.

The 146 removed paths are real. Of those, 73 were under `.mdmd`, 72 under `packages` and one under `scripts`. A reader can easily come away believing that 146 useless pieces of the program were discovered by some faculty of the program. The deletion involved architectural decisions, including removing the editor integration and language-model code.

“Whatever can't say why it exists is thrown out” is a moral attached to the count.

“Then it lies still for half a year, because the agents that were building it couldn't see what they had built” is the storyteller speaking with retrospective certainty. The owner gives a more particular reason involving the difficulty of the Membrane Map and waiting for more capable models. `2026-09-27.1.md:2467`. The pause in the Git history is visible. Its cause is testimony.

Much better material is already step nine of `board.md:115–117`. **Why would a project called Live Documentation delete nearly two thousand pages of documentation?**

The answer explains the name, the old method, a real inconvenience reported by the owner, the current scan and the continuing ability to make a document on request. There is a deletion the visitor can see and a surviving facility they can try.

There is one qualification even the ten-step story misses. I compared the old page for `dependencies.ts` with the output of `export --file` today. The latter still contains a description, names and links, including the link to `compareText`. Its authored Purpose and Notes sections are pending. The old page contained substantial written notes. “All they said fits into one small file” is too strong.

The sound deserves more than a single sentence. “Every file has its own note, so files that change together again sound the same again” muddles assignment of pitch, composition and perception. There are settings for these things. The system can even use the size of an individual change to determine pitch. The owner specifically asked for flexibility about the exact note. `2026-12-31.1.md:1251–1254`.

Tell the visitor what to listen for and let them decide whether they recognize anything.

Finally, history has to be prepared. A normal folder scan does not conjure the past out of the present files. Even the publishing workflow can deliberately deploy a version without history. `.github/workflows/pages.yml:61–65,95–103`.

#### “Ask it why,” lines 35–46

This is the section I most wanted to keep and would most thoroughly rewrite.

“Every file of the program has to say at its top why it exists” is a project instruction (`AGENTS.md:72`). It is no guarantee that every file complies, that every comment answers *why*, or that an arbitrary program brought to the scanner has such comments. `packages/explorer/src/client/scene/sound/tune.test.ts:1–5` supplies an immediate counterexample to universal coverage.

The four questions are promising. The answers illustrate the risks of treating the text of a source comment as the last word.

| Question | What the page should do |
|---|---|
| Why is a ball there? | Explain that connected files attract one another and folders constrain the result. `grow.ts:3–6` says both. The quotation leaves out the second part. |
| Can a stranger's folder do something to my computer? | Scope the answer to reading a folder. The quotation from `packages/engine/src/tooling/gitRunner.ts:2–8` even drops “while it answers.” The browser scanner doesn't need Git. Opening an HTML file obtained from somebody is a different question again. |
| Does no line mean no connection? | Keep this question. Answer it directly. The nested quotation marks are a mess. Give the visitor the link to the list of unsupported and partly read files. |
| Who wrote the music? | The quotation “what gives up least is what one hears” is impenetrable without context. The application has a chosen default scale and instruments. Show the visitor where file size and the extent of a change enter the music. |

The music files particularly repay following more than one link. Read `packages/explorer/src/client/scene/sound/tune.ts:3–9` beside `piece.ts:24–36,45–46,62–70`. The first description says nobody writes a scale. The second contains a specific scale, a choice of instruments and the settings for which measurements affect the notes. The implementation has outgrown the summary.

The link to the conversation archive is worth retaining. It is a place to investigate a decision when the source can only show what was decided.

#### The technical offering, lines 48–77

“Then you carry a picture like this in your head already, up to the size where it stops fitting.” A plausible experience asserted on behalf of every reader. The page has by now had ample opportunity to show why a picture helps.

“Here nobody has to draw it.” False as a description of the picture at the top of this very page. The repository is scanned. The other pieces on the board and the connections describing delivery of the scanner were supplied by hand. `board.md:8–15,55–61`. The product makes room for both kinds of knowledge. That is an advantage being concealed by an inflated claim.

The language list is useful to somebody deciding whether to try a scan. The individual working examples in `docs/guides/languages.md` are more useful still.

Putting two folders together makes it possible to find some connections between their programs. The result depends on the languages, contracts, configuration and evidence available. Merely placing two folders beside one another cannot guarantee that their relationship will be discovered.

The `plant.webp` film also still shows `PaymentsController.cs`. Removing the prose about processing a payment hasn't entirely changed the demonstration.

**“No language model has a say in that.”** Important information, awkwardly expressed. It takes the reader a moment to work out what “that” covers. Analysis runs without calling a language model. Models were heavily involved in writing the software, its comments, tests and examples.

The compiler comparison is worth keeping. It has a scope. The tests cover 27 sample programs in nine languages and maintain a register of differences for those comparisons. `tests/integration/live-docs/oracle.test.ts:21–28,53–63`. The companion guide gives a useful reality check. On the cited DNN Platform scan, 20,392 file relationships were common to the scanner's 20,971 and the compiler's 24,837. `docs/guides/what-you-can-rely-on.md:5`.

“Where the text doesn't settle a connection, none is drawn” is too absolute. Those figures alone should discourage such a formulation. The product takes considerable pains to withhold *some* uncertain answers and to distinguish kinds of evidence. Say that.

“Most of the newer tools that map code are there to save an AI agent some reading.” Delete. There is no substantiation for “most,” and the reader gains nothing from the generalization.

The build recipe and actual query output are useful. The sparse checkout also omits other directories, including the tests and documentation. A scan of that checkout will differ from the public demonstration. Say what the checkout is for.

#### Sharing and limitations, lines 79–89

The saved HTML file is one of the most compelling features of the product. The page leaves it until after two terminal sessions and never tells the person using the browser where to find the command.

More seriously, it omits **Share view** altogether.

There are three different things a person can give somebody else.

1. A link to a particular place on a published map.
2. A view code for somebody who already has a copy of the map.
3. An HTML file containing the scan, which the recipient can explore independently.

This is documented in `docs/guides/visualizing-codebase.md:125–129`. The full scan going along with a saved picture is consequential enough to explain at the point of saving. Hiding files on screen does not remove them. Paths, comments, documentation, addresses and history can travel too. `SECURITY.md:46–59`.

The limitations paragraph is useful, especially the admission that readers differ in quality. “The youngest part of it all” tells the reader very little about what can go wrong. The contribution policy, licence and brief account of how the project is built belong here.

**What a stranger still doesn't know after finishing the page**

- What the name *Live Documentation* refers to, or whether the picture updates itself when the code changes.
- Why somebody would give them a link to one of these maps.
- How to move through the picture, find a file or keep a useful view.
- Whether the words on a card were found in the program or invented by an AI.
- Whether a line is an observation about source code, a report of something that happened while the program ran, or information somebody supplied.
- How to get the past into a map, and what the sounds correspond to.
- What can be done with the software without a terminal.

Those are substantial omissions for a page with five films, four questions answered by the code and a working command-line demonstration.

---

### `README.examples.now.md`

#### Lines 1–9

The title does its job. The first paragraph has a worthwhile idea. It introduces software by the everyday things people do with it.

Then it makes the reader guess which software is which.

The film is of Live Documentation itself. Clicking it leads to the gallery. The most valuable assets of the examples project are the unfamiliar programs that a person can immediately investigate. The first picture and the first link should take them to one of those programs.

The gallery already has a picture and an interior view of ripgrep, for example. Both are tracked in the examples repository.

“They are unofficial” is appropriate. The blanket statement that the projects didn't make them and aren't connected with them becomes peculiar when the gallery also includes Live Documentation. Scope the disclaimer to the independent projects.

#### Lines 11–21

The explanation of the wheel, search and retreat is better than the corresponding explanation on the main page. Transfer it.

“Their maps know it” is a small example of a large problem. The software did considerable work to read the history of the programs, at particular intervals, as of particular versions. The sentence gives that work to an anthropomorphized map and throws away the interesting details.

The omission of **Stories** is baffling. The examples repository contains short guided explanations for exactly the audience this README is addressing.

- `ripgrep/board.md:123–131` follows a word from the command somebody types to the results on the screen.
- `nvda/board.md:156–165` follows the announcement of an unavailable Send button, including the decision about the words to speak and what goes to a braille display.
- `requests/board.md:87–95` explains what happens when a program requests a web page.
- `requests/board.md:107–117` shows a library being copied into the project and, years later, removed while remaining a dependency.
- `t3code/board.md:151–160` shows several clients sharing a server.

The stories are written by somebody who has investigated the programs. They make the difference between seeing a large picture of a project and having a reason to enter it.

**“Every map is a single HTML file.”** There is a concrete exception. `examples.json:258–266` describes Live Documentation using a `page` link. `build.mjs:58,85–90` skips building that entry and omits its download link. The exception also matters to the claim about exact versions at the bottom of the page.

“Keep the file” is good instruction for the entries that have it. Tell people that they will find it in the gallery. The separate scanner is worth a link, though “empty scanner” will mean little to a person unfamiliar with the project.

#### Lines 23–59

The Requests recipe makes sense. It is a substantial advantage that somebody can inspect how these particular pictures were made and reproduce one.

“After some minutes it lies in” is the same peculiar register as “Left of it stand.” Write “Open `site/requests.html`.”

The claims about downloading every project with its whole past are too broad. The build supports shallow fetches for entries without history, restricted paths for large sources, reuse of existing checkouts and assembly of several repositories into one history. `build.mjs:43–49,58–78`.

The important operational warning is missing. `work/` contains disposable checkouts. The script uses a forced checkout of the selected commit. People should not keep edits in there.

The example JSON is mostly a duplicate of `examples.json:193–203`. The sample even replaces a perfectly serviceable description with “One sentence on what the software does.” Link the actual entry and use the space to explain why somebody might supply a board. A small example of a *story* would be a better use of space than the full manifest entry.

The workflow publishes the available maps. Individual failures can leave maps out. `.github/workflows/pages.yml:124–155`.

#### Lines 61–65

The distinction between the licence of this repository and the licences of the subjects is worthwhile.

“None of it is copied into this repository” needs a more careful object. The gallery repository does not vendor the source trees. The build does fetch them into its working directory. The map can contain material from the source, including comments and whole documents. The comments and documents remain somebody's writing.

The exact-version claim works for the pinned sources, including those composed of several repositories. It fails for the external Live Documentation page.

**What a stranger still doesn't know**

Which example to try, why to try that one, how to start a guided explanation, why parts of a map are dark, which facts were supplied by the gallery's authors, and what the maps can reveal that a picture of the directory tree would not.

The gallery's README spends over half its length on building and maintaining the gallery before answering its most interesting question. What did anybody find in these programs?

## 4. What was better in the earlier READMEs?

References here are to `material/README.versions.md`. I would recover particular passages and decisions. I would not restore an entire previous README.

| Revision | Passage or decision worth recovering | Why |
|---|---|---|
| October 22, 2025, `d5a1accd1`, line 5313 | “What other files will this change impact?” | A question a person can have before encountering the product. The old editor architecture has gone. The question remains. |
| November 20, 2025, `732e6a987`, line 4564 | “What does this touch?” or “What touches this?” | The shortest intelligible account of the two directions on a file card in the whole collection. |
| December 19, 2025, `eb336e209`, line 4156 | The browser and the coding assistant can ask questions of the same underlying information. | This explains the point of having a command line alongside such a visual application. Drop the claims about every command and “ground truth.” |
| October 16, 2026, `dc60acba7`, line 2911 | “scroll down to line 247.” | One recognizable inconvenience is worth more than several paragraphs about collaboration. The claim that recipients see *exactly* the same thing was excessive. |
| November 12, 2026, `ffcddb257`, line 2468 | “With the same bundle, your colleagues reopen the shared exploration” | It restores an important condition for sharing. A bundle can be called a copy of the map. |
| November 12, 2026, `089667b86`, line 2220 | “Live Documentation turns a folder of source files into a map you can look at.” | Plain, accurate and immediately intelligible. The present slogan is more distinctive and less informative. |
| November 23, 2026, `843d7db08`, line 1546 | The comparison with the compiler on DNN Platform, including the actual disagreement. | A reader can judge what the claimed measurement is worth. This information still exists in a guide. |
| December 5, 2026, `571936cfe`, lines 893–895 | “This store is on trial.” The ensuing explanation of why thousands of generated files are a problem. | It identifies a real cost and a proposed remedy before the remedy was implemented. Now the history can show what happened. |
| December 22, 2026, `b3ffa8ec1`, lines 180–186 | “It reads your code as text, records what each file offers and what it uses, and shows where it could only read part of a file.” | The best compact technical introduction of the versions I examined. It tells the reader where the information comes from and admits a limit in the same breath. |
| Same revision, lines 199, 226, 240–248 | “Scan again when the code changes.” “A colleague can open your question on their copy of the map.” The instructions for **Share view**. | An extraordinary amount of the owner's actual use case disappeared in the subsequent shortening. |
| Same revision, lines 270–292 | A document produced from one particular file, followed by examples of the same program in different languages. | Answers what the name means. Gives a curious reader a controlled comparison to try. The language guide can carry the long list. |
| December 31, 2026, `6bbee7cd0`, lines 100–118, 159–165 | Two immediate destinations, short instructions for reading the card, the matching film and path, and the warning about what a saved file contains. | The earlier cut understood that a film can do work that the surrounding prose needn't repeat. |

If I had to work from only two revisions I would take **December 22 for the explanation and the first December 31 revision for the use of space**.

There are also things in the older versions worth resisting.

- The December 15, 2025 claim of fully automatic correctness (`4357`) was indefensible.
- The quotations at `2230–2232` and again at `195–197` give a much better account of purpose than most of the surrounding copy. But the sentence about drawing bespoke diagrams ends early and acquires a period. Compare the owner's actual sentence at `2026-09-26.1.md:187`. This is a small editorial liberty with somebody else's marked words. The date and source are missing too.
- The first December 31 revision uses an unattributed first-person block quote (`106`). The quotation is genuine. Its presentation leaves the reader to guess who is speaking.
- The second December 31 revision, `621cb003b`, goes further. Lines 11, 37, 60 and 93 take over the first person altogether. The most revealing is line 37. Compare the owner's report at `2026-12-30.1.md:1391`, the agent's version and the present line 33. A particular experience became an unattributed first-person endorsement, then became a general account of the behavior of the software. The most recent edit fixed who was speaking by changing what was being claimed.

The long versions also had a recurring problem of trying to house a reference manual, a development plan and a sales pitch on the same page. The present project has guides good enough to relieve the README of most of that burden.

## 5. Two proposed READMEs

These are new drafts written by me, a GPT-family model. Neither contains a quotation from the owner or claims that the owner wrote the page.

I have used the requested `?s=VIEW` convention. In the main draft, the saved views in order are the existing `sameName.ts` view, the `generate.ts` to `graph.ts` view **from `6bbee7cd0`**, the current `scanner-entry.ts` to `json.parts.ts` view, the ten-step history, and the current `tune.ts` view. Repeated links to the same subject use the same saved view. The proposed ordinary `?scene=` links identify their destinations directly.

### `Live-Documentation/README.md`

````markdown
# Live Documentation

Live Documentation turns a folder of code into a map you can explore in a browser.

**[Explore Live Documentation itself](https://jfjordanfarr.github.io/Live-Documentation/?scene)** · **[Scan your own folder](https://jfjordanfarr.github.io/Live-Documentation/live-documentation-scanner.html)** · **[Explore other programs](https://jfjordanfarr.github.io/live-documentation-examples/)**

<a href="https://jfjordanfarr.github.io/Live-Documentation/?scene"><img src="docs/films/enter.webp" width="100%" alt="The view moves into the white building, through the folders of Live Documentation and down to a file called dependencies.ts. Lines join names in that file to names in other files."></a>

The white building contains the files of this project. Turn the mouse wheel over it to go inside. Keep going over a folder, then over one of its files. Turn the wheel the other way to come back out.

The dark buildings show how the scanner gets from this repository to your computer. Somebody [added that explanation](board.md) to the map. The scanner worked out the connections inside the white building by reading the files.

## Where does a line on the map come from?

The film ends at [dependencies.ts](https://jfjordanfarr.github.io/Live-Documentation/?scene=packages/engine/src/live-docs/dependencies.ts). Part of its job is to look for lines of code like this one, which appears in its own file.

```ts
import { compareText } from "../tooling/compareText";
```

That line tells it where to find a function called `compareText`. The scanner finds the file that supplies the function and draws a line between the two.

Here's [another file that uses the very same function](https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW). Look for `compareText` on the left.

<a href="https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW"><img src="docs/films/touches.webp" width="100%" alt="In the middle is sameName.ts. Pointing to compareText highlights a connection to the file on the left that supplies it. Files on the right use sameName.ts."></a>

Why share a function for putting things in alphabetical order? The [comment in compareText.ts](packages/engine/src/tooling/compareText.ts) describes what used to happen when two computers put the same names in different orders. The documentation appeared to have changed.

To find out what else might be affected by a change to that function, [open its file](https://jfjordanfarr.github.io/Live-Documentation/?scene=packages/engine/src/tooling/compareText.ts) and look to the right.

## How are two files connected?

Search for a file and choose **Path to** a second one. [Try the path in this film](https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW), from the command that generates a scan to the file that knows how to write a link between two places in the code.

<a href="https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW"><img src="docs/films/path.webp" width="100%" alt="A search from generate.ts to graph.ts finds three files in between. The last connection is a function named codeRelativeLink."></a>

Each file along this path refers to something in the next. Point at a line to see what it found.

There's a limit to what that tells you. In [this path through the browser scanner](https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW), two files refer to definitions of the kinds of information they handle. Following those lines won't tell you where a particular piece of information went when the program ran.

A missing line can also mean the scanner couldn't read something. **Knowledge Center** lists the files it couldn't read or could read only in part.

## Why did a documentation project delete nearly 2,000 pages?

<a href="https://jfjordanfarr.github.io/Live-Documentation/?scene=live-documentation&day=2025-10-16"><img src="docs/films/grow.webp" width="100%" alt="The files of Live Documentation appear and gather into folders as the calendar advances. Files light up when they change."></a>

[Start in October 2025](https://jfjordanfarr.github.io/Live-Documentation/?scene=live-documentation&day=2025-10-16) and press play, or take the [ten-step tour](https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW).

Compare [December 8](https://jfjordanfarr.github.io/Live-Documentation/?scene=live-documentation&day=2026-12-08) with [December 9, 2026](https://jfjordanfarr.github.io/Live-Documentation/?scene=live-documentation&day=2026-12-09).

The program used to make a page for each file it scanned. Here's [the old page for dependencies.ts](https://github.com/jfjordanfarr/Live-Documentation/blob/2b258e2acabb09466892324f798b3ece24c94204/.mdmd/layer-4/packages/engine/src/live-docs/dependencies.ts.mdmd.md). A large project could acquire thousands of extra files that way.

On December 9 this repository [removed 1,978 of those pages](https://github.com/jfjordanfarr/Live-Documentation/commit/986bff6c93a7ae23ae27417d35a4ed2e4406f971). Today the scanner keeps its findings together in one file. You can still ask for a page of documentation about any file in the scan.

### Listen to the changes

Turn on **Sound** or press **M** during playback. A change to a file plays a note. With the starting settings, larger files tend to sound lower and larger changes sound louder. New connections play on strings.

Try playing a stretch of the history twice. Can you recognize a change by ear?

[How the notes are chosen](https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW) · [The instruments and starting settings](packages/explorer/src/client/scene/sound/piece.ts)

## Make a map and show somebody what you found

Open the [scanner](https://jfjordanfarr.github.io/Live-Documentation/live-documentation-scanner.html) in Chrome or Edge. Nothing to install. Choose a folder of source code, check what will be left out, and scan.

The browser reads the files on your computer. It doesn't upload them, build the program or run its code. No language model is involved in the scan.

Search for a file you know. Pin it to see what it uses and what uses it. Click its name to read its description, where the source supplies one.

- **To share a place on a published map**, choose **Share view** beside search and copy the link.
- **If you both have a copy of the map**, send the view code. The recipient can use **Open shared view**.
- **To give somebody the map itself**, choose **More → Save Copy → Lightweight Share**. They can open the HTML file offline and keep exploring.

The saved file contains the **whole scan**, including things you've hidden on screen. Check the paths, comments, documents, service addresses and any history before sending it. To leave something out, change the exclusions and scan again. [What a copy contains](SECURITY.md#local-scans-and-sharing).

Scan again when the code changes. To add a calendar and play the changes back, [prepare a history from Git](docs/guides/cli-reference.md).

## At the command line

People, scripts and coding agents can ask questions of the same scan.

With Git and Node.js 26, build the tool from a checkout that leaves out most of the project's archives and examples.

```bash
git clone --filter=blob:none --sparse https://github.com/jfjordanfarr/Live-Documentation.git
cd Live-Documentation
git sparse-checkout add packages scripts
npm ci --ignore-scripts
npm run build
```

Scan this checkout, find the path from the film and produce a page of documentation.

```bash
node dist/cli/live-documentation.cjs scan
node dist/cli/live-documentation.cjs inspect --from scripts/live-documentation/generate.ts --to packages/engine/src/live-docs/graph.ts
node dist/cli/live-documentation.cjs export --file packages/engine/src/live-docs/dependencies.ts
```

To make an offline map of another project, substitute its folder below.

```bash
node dist/cli/live-documentation.cjs scan --workspace ../my-project --stored-form ../project.fpk
node dist/cli/live-documentation.cjs pack --from-stored-form ../project.fpk --single-file ../map.html --read-only
```

## How much does it find?

[See an example in each supported language](docs/guides/languages.md). Coverage varies. The project compares its findings on 27 sample programs in nine languages with those of compilers, analysers and parsers, and records the differences. [Results on real programs and known limitations](docs/guides/what-you-can-rely-on.md).

[Getting started](docs/guides/getting-started.md) · [Using the map](docs/guides/visualizing-codebase.md) · [Investigating a change](docs/guides/tracing-impact.md) · [Commands](docs/guides/cli-reference.md) · [Plans](docs/vision.md)

One person develops Live Documentation with AI coding agents. The [conversations behind the project](AI-Agent-Workspace/AgentSessionHistory/README.md) are public. The project isn't open to contributions yet. MIT licensed.
````

### `live-documentation-examples/README.md`

````markdown
# Maps made with Live Documentation

**[Browse the maps](https://jfjordanfarr.github.io/live-documentation-examples/)**

Why does a program that searches for words have a file called `haystack.rs`?

[Open the map of ripgrep](https://jfjordanfarr.github.io/live-documentation-examples/ripgrep.html) and search for `haystack.rs`. A haystack is something the program might search. What makes it decide to skip a file altogether?

[![Inside ripgrep, the files of the search program and the connections between them.](ripgrep/inside.webp)](https://jfjordanfarr.github.io/live-documentation-examples/ripgrep.html)

Open **Stories** and choose **How a word is found**. The second stop takes you to the part that handles the rules for ignoring files. Keep going to see how a matching line ends up on your screen.

## Three more places to start

| Open a map | Choose a story | Look for |
|---|---|---|
| [NVDA](https://jfjordanfarr.github.io/live-documentation-examples/nvda.html), a screen reader | How a button is read aloud | Who decides the order of the words in “Send, button, unavailable”? |
| [Requests](https://jfjordanfarr.github.io/live-documentation-examples/requests.html), a Python library for fetching web pages | How it came to be | In May 2017 a whole library disappears from the project. Why does Requests still need it? |
| [T3 Code](https://jfjordanfarr.github.io/live-documentation-examples/t3code.html), a tool for working with coding agents | What stands where | What do the phone, desktop and browser versions share? |

## Explore on your own

Turn the mouse wheel over a building to go inside, through its folders and down to a file. Turn it back to come out. A dark building represents something whose files the map doesn't contain.

On a file card, look left for what the file uses and right for what uses it. Choose **Share view** to send somebody a link to the place you've found.

Where there's a calendar, press play to watch the program change. Turn on **Sound** to hear the changes.

In the [gallery](https://jfjordanfarr.github.io/live-documentation-examples/), **Keep the file** downloads a map you can open offline. To explore your own software, open the [scanner](https://jfjordanfarr.github.io/live-documentation-examples/live-documentation-scanner.html) in Chrome or Edge. Your files stay on your computer.

## Where the maps come from

[Live Documentation](https://github.com/jfjordanfarr/Live-Documentation) reads public source files without building or running the programs. The maps include names, comments and connections found in those files. The arrangements of buildings and the guided stories are supplied separately. [Read the ripgrep story and the instructions for its map](ripgrep/board.md).

The maps of other projects are unofficial. The gallery links to the source versions and licences for the maps built here. Live Documentation's own map opens on its project site.

## Rebuild a map

With Git, Node.js 26 and a Bash shell, this builds the map of Requests.

```bash
git clone --filter=blob:none --sparse https://github.com/jfjordanfarr/Live-Documentation.git
git clone https://github.com/jfjordanfarr/live-documentation-examples.git
cd Live-Documentation
git sparse-checkout add packages scripts
npm ci --ignore-scripts
npm run build
cd ../live-documentation-examples
LIVE_DOCUMENTATION=../Live-Documentation node build.mjs requests
```

Open `site/requests.html`. The script uses `work/` for disposable copies of the source. It can overwrite changes there.

## Add a map

Copy the Requests entry in [examples.json](examples.json). Give the new map a name, describe the program and supply its source, licence and exact Git commit. For playback, choose `day`, `week` or `month` for `history`. Omit `history` to scan just the selected version.

Optionally add a folder with the map's name. A [board.md](t3code/board.md) arranges the buildings and supplies stories. A [settings.json](t3code/settings.json) can name the board and exclude files.

Run the build command with the new name. Without a name it builds the whole collection, which can require several gigabytes of downloads.

The [publishing workflow](.github/workflows/pages.yml) assembles the gallery from the available maps.

This repository is MIT licensed. The projects it maps retain their own licences.
````

## 6. What to distrust in the writing of these models, including mine

### Claude

These are observations about the particular pages and replies I read. A reader could not reliably identify a model family from a single anonymous sentence.

**The current pages have developed an artificial simplicity.** The vocabulary is small, the syntax often elaborate, the quantities spelled out and ordinary technical nouns replaced with relative clauses. A person becomes “whoever has to understand the software.” A file “stands.” A result “lies.” A system decides, says, knows, grows, sleeps and tells. The examples page ends with “Under each map stand its licence and a link.”

This is recognizably a response to a request for plain language. It expends a surprising amount of effort avoiding the natural language of a person explaining a computer program.

There is nothing inherently difficult about the word *search*. There is something difficult about “what uses one another draws near, the nearer the more it is used.”

**It has taken the owner's request for a quiet application and turned it into a conspicuous narrator.** See the owner's discussion of getting out of the user's way at `2026-12-31.1.md:803`. The narrator in the current pages is almost never absent. It tells the reader where things stand, what to wonder, why the project rested and what the reader already carries in their head.

**It treats a found phrase as an asset to be reused.** The writing analogy, the three questions about files, Kevin Bacon, the formulation about files justifying their existence and the observation about recognizing music all had occasions, addressees and qualifications. A model can collect every one of those and still miss how the owner chose *which one to use on which occasion*.

**It seeks closure too eagerly.** The neat account of the six-month pause, the assurance that a path tells you what happens to a password and the claim that nobody has to draw the picture all make satisfying endings. Each leaves out information that would have complicated the sentence and improved the reader's understanding.

**It has been quoting itself.** The prose of the README, the story in `board.md` and several of the newer source comments share vocabulary, rhythm and conclusions. Having the README quote a comment which repeats an earlier agent's explanation can look like independent confirmation. Inspecting the implementation gives a different result in the cases of the chosen musical scale and the handwritten board. Following the link to the implementation is the useful part.

There is an important counterexample in the same family of responses. The November 21 explanation of the risks of saving a map is almost as organized and rhetorically deliberate as any other model response. It works because each section starts with a situation a person could actually get into, and because the examples cost the writer something. They expose weaknesses in the proposal.

The lesson I would draw from this material is quite specific. **Let the software supply the nouns and the reader supply the question. Be suspicious of sentences in which the project supplies its own verdict.**

### GPT, including these drafts

I would distrust five tendencies in my own replacements.

1. **Turning everything into a lesson.** I have given the visitor a sequence involving alphabetical order, dependency paths, a historical deletion and music. A person coming to play with the map might leave before the end of the first exercise. The most vulnerable passage is the explanation of the two type references. Its accuracy matters. Its position on the front page is debatable.

2. **Confusing a checkable detail with an interesting one.** `compareText` is there, the films support it and there is a real explanation for its existence. It is also a sorting function. I chose it because two existing films happen to meet there. The disappearing documentation and the sound may turn out to be much more compelling first encounters.

3. **Allowing qualifications to determine the rhythm of a page.** GPT often proceeds by stating something, identifying the exception, distinguishing three cases and supplying instructions for each. The sharing section in my draft is an example. Those distinctions protect the reader from actual mistakes, but the accumulated effect can be a manual. The owner's complaints about Astra's condensed explanations apply here too.

4. **Mistaking orderliness for understanding.** A table of three projects, three stories and three questions is convenient. It is not evidence that a visitor can find the Stories button. In the application the button can show only a number, with “Stories” as its title. `packages/explorer/src/client/index.ts:2181–2197`. I would want to see a first-time visitor try this without assistance.

5. **Trusting a reconstructed explanation of an experience.** I can establish that the code assigns pitches, that the owner recognized a change, and that several changes can be heard together. I cannot infer how moving or intelligible the result will be to somebody else. There is a risk that after correcting the old page's excesses I have made the experience sound less peculiar and less worth trying than it really is.

My strongest editorial decision was to replace the gallery's opening film with a picture from a program in the gallery. My least certain one was to lead the main demonstration with sorting. I would test those decisions independently.

### What I actually read and checked

- I read both supplied current READMEs in full.
- I examined all 35 supplied revision sections, using a comparison of distinct prose lines to get through the repeated material. I read the two December 31 versions in full and returned to individual passages and their surroundings in earlier versions. I did **not** read 35 complete READMEs consecutively. Several older sections in the supplied compilation end partway through their source text.
- I searched an extracted collection of 4,401 owner messages from the repository's conversation archive. I used searches of the owner's words, then went back to the conversations for attribution, chronology, surrounding objections and replies. I read selected exchanges and individual long replies in full, including the six-part November 21 reply. I did **not** read every day's conversation. Some records are maintained reconstructions of conversations, and the January 1 transcript was present in the working directory without yet being tracked in Git.
- I read the examples manifest and build script in full, and examined the boards, publishing arrangements, pictures and locally generated maps for selected examples. I checked the main project's board, relevant guides, implementation files, tests, publishing workflow and Git history. I did not audit the entire implementation or independently reproduce the published accuracy measurements.
- I ran the existing command-line tool's inspection and document-export operations against existing data. I checked both path queries, the old and new documentation for one file, the destinations encoded in README links, selected historical scan data and representative frames from all five current films. I did not rebuild or publish either project.
- I did not conduct a fresh playtest of the public sites, watch every frame in motion or listen to the history. The new ordinary scene links use the application's documented and implemented address format. The public deployment and the experience of a first-time visitor remain unverified.
- I worked alone and made no changes to the repository.

The thing I am most confident the pages have missed is already expressed in the owner's question of February 24, 2026. Is producing documentation the primary use case?

A great deal of the subsequent year's work has gone into making it possible for somebody to send another person a place to start looking, and for that person to continue looking on their own. That facility deserves to be demonstrated before the first terminal command.