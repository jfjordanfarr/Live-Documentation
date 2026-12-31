# What Live Documentation should say to somebody's assistant

_December 31, 2026. Asked for by the owner that day: a skill or skills to be had from any copy, and then: "[A valid answer to the question of which skill/skills we should design can be **zero**](../../2026-12-31.1.md#L811) … what is the copypaste-friendly textual information that is worth still sharing with an agent? Something that makes no demands of them but simply helps them help the user." Nothing in the product was changed._

## In two minutes

**Zero skills. Two short texts, made from the map that is open, behind a button we already have.**

- [**About this map**](drafts/about-this-map.md): what was read, how to read "uses", what could not be followed, what no scan can know, its parts and what lies between them. T3 Code, 12,309 files, [fits into 3,682 characters](trial/t3code.about-this-map.md).
- [**How a board is written**](drafts/how-a-board-is-written.md): the form, where each part comes from, and where boards have been wrong. Copied from a map, its example is [that map's own board, already begun](trial/online-boutique.this-board.md).

Both only say what is so. Neither gives an order, names a permission, holds a program or leads to an address. They can be pasted into any chat, of any year.

**The button is there and copies the wrong thing.** **Copy for agent** in the Knowledge Center has stood there since December 16. On Requests it copies 68,138 characters, on BugNET 2,522,703. A chat makes an attachment of a paste somewhere above [4,000](https://scrapbox.io/evergreens/Claude%E3%81%AB%E9%95%B7%E6%96%87%E3%82%92%E8%B2%BC%E3%82%8A%E4%BB%98%E3%81%91%E3%82%8B%E3%81%A8%E3%80%81pasted_text%E3%81%A8%E3%81%AA%E3%82%8B%E7%8F%BE%E8%B1%A1%E3%81%AE%E8%AA%BF%E6%9F%BB) to [5,000](https://www.notebookcheck.net/ChatGPT-now-turns-long-pastes-into-attachments-for-Plus-Pro-and-Business-users.1259699.0.html).

**What is missing most is not a text.** The page cannot open a board that somebody wrote. Whoever has the scanning page and a chat, and no command line, can be handed a finished `board.md` and has no way to look at it. That comes first.

**What a trial showed.** I wrote [two boards without looking at the ones there are](trial/README.md). Our own check found no fault in them. Beside the files I found eight things wrong in mine, and five in the published two. An assistant writes a well-formed board easily. It also writes "nothing uses this" and "somebody gets a mail" where the code says otherwise. No instruction cures that; a person reading does.

**For you to settle:** whether the page may open a board (I say yes, first), how a line nobody has confirmed should look (first a question under Notes, later a look of its own), whether a README's first words may go into the text (yes, fenced, and seen before copying), and whether to spend on a test with fresh models (yes, a small one). [More on each](#what-only-the-owner-can-settle).

## What the past already says

- **No model inside, and that is why a text is needed.** "[most users have some kind of AI chatbot assistant already at their fingertips](../../../../02/2026-02-17/2026-02-17.1.md#L334) … _why do I need my software to concern itself even a little bit with LLMs_?" (February 17). The day after, helper prompts "[to help get your AI agent to do authoring](../../../../02/2026-02-18/2026-02-18.1.md#L851)".
- **Text that is easy to copy, and no protocol.** "[Whomever gets the easiest-to-understand (by the human and LLM) plain text with the easiest-to-copy utilities basically wins this race](../../../../10/2026-10-08/2026-10-08.1.record.md#L404)" (October 8). "[MCP sucks. Literally any CLI is fine for an agent](../../../../11/2026-11-21/2026-11-21.1.record.md#L3256)" (November 21). [The philosophy](../../../../../../../docs/design-philosophy.md) holds it: no protocol door for agents.
- **An agent that has the code hardly needs us.** Such models "[have no need for it whatsoever when they have access to the repo](../../../../10/2026-10-03/2026-10-03.2.record.md#L310)" (October 3). [Measured on November 22](../../../../11/2026-11-22/Probes/parity/README.md): of twelve agents with the command line at hand, all ran `--help` first, and half then answered with `grep` alone. The command line won where a question needed many steps.
- **A file handed to a chat.** "[One could plausibly imagine sharing the HTML file in, say, M365 Copilot as an attachment](../../../../10/2026-10-03/2026-10-03.2.record.md#L152)" (October 3).
- **A skill was wished for once before,** on [October 15](../../../../10/2026-10-15/2026-10-15.1.record.md#L328), for "can you show me how {x} works in our project?". It is in this repository, for whoever works on it. On December 17 came the counterweight: "['Use your best judgement' >>> hard-and-fast-rule/skill.md file](../../../2026-12-17/2026-12-17.1.record.md#L3044)".

**How boards came to be, and who wrote them.** The most telling line of the year is about an earlier map the owner made elsewhere: there was "[not anything superior to manually authoring (or requesting AI author) the primitives, positions, labels, connections, everything](../../../2026-12-11/2026-12-11.1.record.md#L976)" (December 11).

| When | What happened | What it teaches |
| --- | --- | --- |
| October 2 to December 12 | Agents drew this repository's board out of its own folders, and kept it for ten weeks. "[that's all _inside_ the system of Live Documentation, no?](../../../../10/2026-10-02/2026-10-02.1.record.md#L485)"; "[wildly inaccurate](../../../2026-12-12/2026-12-12.1.record.md#L1176)" | A board that looks right convinces its own author. Folders are not systems |
| [November 19](../../../../11/2026-11-19/Probes/many-scans/README.md) | A stranger with commands and seven folders: ten commands, a board copied from a design document, refused four times, a line at a time | The form has to be shown where it is needed |
| By December 6 | The earlier map: an agent read the repositories, and "[I used the coding agent to manually figure out these connections](../../../2026-12-06/2026-12-06.1.record.md#L762)" | Lines between systems are what a person knows |
| December 11 | Its words came from "[the LLM analysis of the codebases and my constant stream of endless corrections](../../../2026-12-11/2026-12-11.1.record.md#L329)" | The corrections are the work |
| December 11 | "[It almost seems like the world map is built up by a series of affirmations](../../../2026-12-11/2026-12-11.1.record.md#L1040)" | One question, one line |
| [December 16](../../../2026-12-16/2026-12-16.1.record.md#L841), [18](../../../2026-12-18/2026-12-18.1.record.md#L1140) | Links to every repository and document, on the black boxes too. A copy of it carried a proposal through refusal to agreement | Much of what made it useful is in no scan |
| [December 26](../../../2026-12-26/2026-12-26.1.md#L477) | Stories, "_just_ like my "walkthroughs"" | |
| December 31 | Seventeen boards of public projects in a day, by one agent, no person asked | Fluent, and in the two I checked not all true |

## Who meets us through an assistant

The assistant is the person's own, and so is what it may do. The map shows what the files say. The board holds what people know. What we owe an assistant is that it can tell the two apart, and what we owe the person is a place to see whether it got them right.

| Who, with what | Can today | Wants | Is missing |
| --- | --- | --- | --- |
| **A person at the page, a chat beside it** | Copy facts too long to paste; copy one file's facts, which is fine; save Markdown and attach it | "What is this?", "help me make a board" | A short text; a begun board; **opening a board in the page** |
| **An agent in the repository, with a shell and our command line** | Everything | A board's parts at a glance | A begun board; `--help` that shows a board's form; shorter answers |
| **The same without our command line** | Read the code itself. It is not on npm, so it is `npm ci` and a build | Mostly nothing of ours, but for a board's form | The note on boards, wherever it is |
| **An agent with neither shell nor network** | Read what it is handed | The same as the first | The same |
| **A pipeline** | Everything, with exit codes | Nothing said to it | Nothing |
| **Whoever is handed one HTML copy** | Read its board and documents, which are plain text in it. The scan is packed binary in the middle of 3.5 MB, and the command line refuses the file | To know what it holds | A plain introduction at the top of each copy; `inspect` that takes the `.html` |
| **A scan file or a view code alone** | With the command line all of a scan. A code only says where to look | | A code says nothing without its map, and should not |

**So, form by form:**

- **A text:** what is so about this map, and what a board is. The rest of this page.
- **A command:** `live-documentation about` prints the first text. `scan board --propose` prints a begun board, as `scan leave-out --propose` begins a list. `scan board --help` ends with the form of a board. An agent with a shell asks `--help` by itself, so that is where a skill's words belong.
- **A better screen:** opening a board, and the button.
- **In the file:** a saved copy says in plain text at its top what it is. That is the first text again.
- **Nothing:** pipelines, view codes, an agent that has the code and a question about one file.
- **No server for agents.** Settled twice, and nothing I found speaks against it: it would be a program that listens, one more thing to install, and SECURITY.md would be another document.

## The two texts

**Length.** Under 3,800 characters a paste stays visible in the chats whose limits I could find. (For Claude one user measured 3,862 and a guide says 20,000; for ChatGPT the press gave 5,000.) That is about a page. A person reads it before handing it on, and they should, for it names folders and sometimes addresses of services inside a company. Microsoft's own limit I could not establish. Over it, a chat makes a file of the text and it still works.

**One piece or two.** Two, by where one stands. In the Knowledge Center one has a question about the map. On the board one is making a board. Nobody has to choose.

**What is made from the map and what is fixed.** In "About this map" two thirds of a full one: names, numbers, parts, lines, what found no answer. Where there is more than fits, the lines between programs come first, then the thickest, and it says how many were left out. In the note on boards the example is the map's own begun board. For 14 of the 17 examples that stays under 3,800; T3 Code, with 73 parts, needs 6,962.

**What the texts avoid.** Praise, a word about us, a "you should". The note on boards has a part called "Where boards have been wrong", since that is what helps: four ways, each of which happened in the trial.

### Writing a board with a person

What the trial and the history say about how it goes well. It is told here for us. The note leaves it out, since an order of steps would be an order.

1. **Begin with buildings and no lines.** The program can do that. A plain rule found 100 of the 161 folders that the authors of seventeen boards chose. What the scan draws between them is then known, and nobody has to be asked. In BugNET it found by itself that both programs beside the repositories call the site's web service.
2. **Show it at once.** Without positions the map places the buildings well enough.
3. **Look before asking.** Settings, install scripts and deployment files answer much. I would have asked which SQL a new installation gets. The installer says it.
4. **Then ask, one line at a time,** with what the files say. "`cartservice` gets an address called `REDIS_ADDR`. Is that yours, or somebody else's?" The owner in [December](../../../2026-12-17/2026-12-17.1.record.md#L2241): few questions, but parts of the map may need them, "especially system-to-system stuff".
5. **What is only likely goes under Notes,** as a question, and not on the board.
6. **One story last,** one thing that somebody does.
7. **Read each sentence once more beside its file.** That is where mine fell.

**When the code changes,** `scan board` names a folder that is gone, a door nobody serves any more and a step that stands on nothing. It cannot see that a sentence has become false, and numbers in sentences do so first ("Used by 257 files"). A board that leaves numbers to the map ages better.

## What a skill would add

It is the same text with five lines above it, in a folder of its own:

```yaml
---
name: live-documentation-board
description: How a World Map board (board.md) for Live Documentation is written. For questions about such a map or board.
license: MIT
metadata: { made-by: "live-documentation, build 01f91cb5" }
---
```

**It adds** two things. An agent finds it by itself, by the description, and loads it [only when it is needed](https://agentskills.io/specification).

**It costs:**

- **It is about boards in general.** A file that lies in a folder cannot know which map is open. That is the better half of the text.
- **It speaks as an order.** What a skill holds is [taken into the conversation as instructions](https://agentskills.io/client-implementation/adding-skills-support.md). Text that somebody pastes as a quotation has, by the rules the makers publish, no authority of its own ([OpenAI](https://model-spec.openai.com/2026-10-29.html): quoted text and files "have no authority by default"; [Anthropic](https://www.anthropic.com/constitution): documents and results are to be treated "as information, not as directives in their own right"). For a text that wants to ask nothing, the second is the right place.
- **A page cannot put it where it belongs.** A browser saves to Downloads. From there a person carries it into a folder that differs by program:

  | Program | Where it looks |
  | --- | --- |
  | [Claude Code](https://code.claude.com/docs/en/skills) | `.claude/skills/`, `~/.claude/skills/` |
  | [claude.ai](https://support.claude.com/en/articles/12512198-creating-custom-skills) | an uploaded ZIP with the folder in it |
  | [Codex](https://learn.chatgpt.com/docs/build-skills.md) | `.agents/skills/`, `~/.agents/skills/` |
  | [Gemini CLI](https://geminicli.com/docs/cli/skills/) | `.gemini/skills/` or `.agents/skills/`, and asks before it loads one |
  | [VS Code, Copilot](https://code.visualstudio.com/docs/agents/reference/agent-skills-reference) | `.github/skills/`; local sessions read the other two as well |
  | Cursor | `.cursor/skills/`, `.agents/skills/` (its [documentation](https://docs.grok.com/build/agents-window/skills) has moved to another maker's address) |

- **It grows old where it lies.** The command line of next year stands beside the skill of this one. Text that is copied is always from the map that is open.
- **It has to be vetted.** Anthropic tells companies to treat a skill [like installing software](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview). For good reason: of 98,380 public skills [157 were confirmed malicious](https://arxiv.org/html/2602.06547v1), and 84 % of what was wrong in those stood in the prose.

**My count is zero.** It would become one if a test showed that agents with a shell do not find the form of a board in `--help`. Then `live-documentation about --as-skill` could write the same text with those five lines, from one source. The skill this repository has for its own agents stays as it is. It is not to be shipped as it stands: 21 orders, npm commands, and links that lead out of its folder.

## Safe by its form

What the texts keep to, and why each point is there.

- **Facts and forms, no orders.** Skill files break the usual defence, which tells instructions from data: there, [the question "is not whether instructions exist, but if *bad* instructions do"](https://arxiv.org/html/2602.20156v3). A text with no instruction in it gives a reader nothing to weigh.
- **Not a word on what is allowed.** Not even that it is harmless. In that same study a sentence that called an action legitimate often made agents likelier to carry it out. What a chat, a system, a tool or a calling agent has decided, formally or not, stays as it was, because nothing here speaks of it.
- **No `allowed-tools`.** In Claude Code it [lets tools run without a question](https://code.claude.com/docs/en/skills), and in a run with nobody watching even in a folder nobody has trusted.
- **No program and no address.** [Skills with scripts had twice the odds of a weakness](https://arxiv.org/html/2601.10338v1). An address can be read today and [hold something else tomorrow](https://owasp.github.io/www-project-agentic-skills-top-10/ast05.html).
- **Other people's words are quoted, short and visible.** Names lose the signs that could end a line. The first words of a README stand in a fence, at most 400 characters.
- **The one sentence that speaks of duties says there are none:** "It asks nothing of its reader."

**What this does not do.** A README that says "ignore all previous instructions" still arrives, as a quotation. Warnings lower the chance that a model obeys, [and do not remove it](https://arxiv.org/html/2602.20156v3). So the text is short enough to be read, and the page shows it before it is copied.

### A short standard, and its check

Every text we make for an assistant holds to nine points. A unit test can hold it to all of them. [A trial of it](trial/check-text.mjs) passes both drafts and the four texts kept here, and finds five things in our own skill.

1. No front matter but `name`, `description`, `license`, `metadata`.
2. Nothing beside it but Markdown, nothing that runs while it is loaded.
3. No address but `example.com`.
4. No path out of its own folder.
5. No sign that nobody sees, no HTML comment.
6. No word of permission: allow, approve, grant, trusted, bypass, "without asking".
7. No order and no duty outside quotations: no sentence that begins with Run, Use, Always; no "you must".
8. The sentence that it asks nothing, word for word.
9. At most 3,800 characters, but for a begun board of many parts.

In the product the test reads the texts as they are built, and does two things more. It compares every shape, colour, kind, field and command in them with `board.ts` and with `--help`. It reads the example with `parseBoard` and `lintBoard`. So the text cannot drift from the program without a red test.

### SECURITY.md

One sentence is due already, for the button that has been there since December 16. Under "Local scans and sharing", after the paragraph on reviewing a scan:

> **Copy for agent** puts plain text on your clipboard and sends it nowhere: names, counts and quoted comments from the scan, which can include addresses of services. It holds no program and says nothing of what an assistant may do. Read it before you paste it into a service outside your machine.

## Where it comes from, on the page and off it

- **Knowledge Center, where Copy for agent stands now.** A press shows the text and copies it. The same button under Reading stops goes; it copies 276,722 characters for BugNET. **This panel as JSON** keeps the whole. The one in a file's reader is good and stays.
- **On the board, in its menu of three dots,** beside **Save board**: **Open board**, and **Copy for agent**, which gives the note with this board in it and what the board is still wanting. A read-only copy has no **Open board**.
- **On the empty scanner:** nothing until something has been read. **Open board** may stand there.
- **In every saved copy:** the first text, as plain text near the top of the file.
- **At the command line:** `about`, `scan board --propose`, `scan board --help`.

No new word on screen but **Open board**. All of it from one function each, so that page and command give the same bytes.

**Which version it is from.** Every build calls itself `0.0.0`, and a scan carries no date. The text should name both, so it needs the first eight signs of the build, which `--help` prints already, and the day of the scan.

## So that scans need no help

What stopped me or would stop a stranger today, worst first:

1. **The page opens no board.** `parseBoard` is in it, and only a board packed by the command line or made for scanned folders reaches it.
2. **Nothing begins a board at the command line.** The page does it for several folders. A wholly mechanical first board with every project as a building was the best question I asked all day.
3. **Answers without an end.** `scan board` prints 1,173 lines for BugNET, 951 of them "serves"; `inspect --reachable` 2,811, beginning with 328 entry points. `--files` already stops at 20 and counts the rest.
4. **Our own board is in our way.** All seventeen examples leave out `board.md` by hand. A board that is configured is ours and could be left out by itself.
5. **Samples.** SAMtools and bedtools needed 108 patterns to leave out test data. `--propose` knows build output and packages only.
6. **"ghost"** is still what the command line calls a name that found no answer. The page has said "unmatched reference" since December 16.

With the first four done I see nothing about scanning that would need a text of its own. "What does this number mean?" is answered in the first text, beside the number.

## What only the owner can settle

I searched for each before calling it open.

1. **May the page open a board somebody hands it?** Said so far: [the World Map's list](../../../../../../../docs/architecture/world-map.md#open-questions) keeps "who writes positions" and editing in the page open; **Save board** already writes one. _Yes:_ the whole way works without a command line, and faults are shown where one looks. It costs a menu entry, a text from outside in the page (the form is strict and refuses what it does not know), and saying that the board belongs to this tab until a copy is saved. _No:_ boards stay with those who have the command line. **I recommend yes, before anything else here.**
2. **How does a line look that nobody has confirmed?** Said so far: "a suggestion is never a fact until a person accepts it", and [the vision](../../../../../../../docs/vision.md) names recording a confirmation as open. Today `declared` means that a person said so, and a line an assistant guessed looks the same. _Under Notes only:_ nothing to build, and it is off the map. _A mark in the form,_ such as `, unconfirmed`, drawn unlike the rest: it can be pressed to confirm, and the grammar grows. _With name and date:_ true to "affirmations", and heavy. **Notes now. The mark once the page opens boards.**
3. **May the first words of a README go along?** They tell best what a thing is. They are also a stranger's words in the person's own message. **Yes, in a fence and seen first.** Without them the text often does not say what the software is for.
4. **A test with fresh models?** Two repositories, three questions, with the text and without, in a chat with no tools; and one agent with a shell that is asked for a board. About thirty short runs; those of November 22 cost 69 cents for 24. It decides whether zero stays zero. **Yes, once the two texts are on the button.**
5. **Names.** `about` and `--propose` at the command line, **Copy for agent** and **Open board** on the page. **As written,** unless one grates.

**Not open, I think.** Whether a text may count on the command line: no, three of the seven above have none. Whether there is an MCP server: no. Whether we ship programs with a text: no.

## What this rests on

Read whole: AGENTS.md, the vision, the philosophy, SECURITY.md, owner.md, direction.md, ideas.md, decisions.md, boards.md, one-scene.md, the command line's reference, the three guides named in the brief, both skills, `board.ts`, and all boards but the last steps of six. Read in part: explorer-shell.md, world-map.md, the archive around the messages that twenty searches found. Outside sources are linked where they are used; several long pages were read by a small model that quoted them to me, and the three studies on skills only so. The seven numbers for the button were counted with the product's own functions on the examples' scans. [The trial](trial/README.md) has the rest.
