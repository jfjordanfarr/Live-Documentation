# Writing for the owner, and for the strangers they care about

[← The owner](../owner.md)

_December 31, 2026. How to write replies, guides and READMEs that this reader understands. It is not a guide to sounding like them: "My writing style to agents is a terrifying mess of dense nested parentheticals" (December 31)._

_What it rests on: a search of all 4,335 of their messages for words such as "I don't understand" or "phrasing" gave some 430, which were read beside the text they answer. In 83 of them, on 60 days, the wording itself was the trouble. The search misses some; one reader sorted them._

## How they read

- **Line by line.** In about 2,000 places they quote one line of a reply and answer under it, so a sentence has to make sense by itself.
- **They check.** "My immediate instinct is to attempt to verify", and of a number on the screen: "great, why is that not a hyperlink?" ([Sep 27](../../AgentSessionHistory/2026/09/2026-09-27/2026-09-27.1.md#L2347))
- **They ask of a claim whether it is so.** "Is this true? Is this planned to continue to be true?" ([Nov 22](../../AgentSessionHistory/2026/11/2026-11-22/2026-11-22.1.record.md#L2238), of the README)
- **Pictures come before words.** "People _just won't read text_" ([Oct 30](../../AgentSessionHistory/2026/10/2026-10-30/2026-10-30.1.record.md#L109)). A film must answer a question too: "I don't have the slightest clue what any of those webms was trying to tell me. I am a confused colleague." ([Dec 10](../../AgentSessionHistory/2026/12/2026-12-10/2026-12-10.1.record.md#L142))
- **The one wrong thing stands out.** "Everything in your last response was sensible except one big glaring item" ([Dec 10](../../AgentSessionHistory/2026/12/2026-12-10/2026-12-10.1.record.md#L971)).
- **They want the reasoning, not more words:** "actual engagement with what I, the user, do and do not know" ([Nov 3](../../AgentSessionHistory/2026/11/2026-11-03/2026-11-03.1.record.md#L852)).

## What makes them stumble

### 1. A name nobody explained: 26 of 83

| An agent wrote | They said |
| --- | --- |
| "both picked m5-fold-back-c-line-grown.png as the cleanest header" | "I literally read what you said and looked at all of them and didn't know what […] any of them did" ([Dec 6](../../AgentSessionHistory/2026/12/2026-12-06/2026-12-06.1.record.md#L237)) |
| "Finish `scale` m3" | "increasingly difficult for me, the user, to understand" ([Dec 5](../../AgentSessionHistory/2026/12/2026-12-05/2026-12-05.1.record.md#L76)) |
| "Follow", "Next" and "Gather" on a panel | they did not know what these meant, "and I'm literally here watching it get built" ([Dec 16](../../AgentSessionHistory/2026/12/2026-12-16/2026-12-16.1.record.md#L923)) |
| "Option C" in a commit message | "Will external readers who are not starting from the position of this chat understand what "Option C" is?" ([Mar 17](../../AgentSessionHistory/2026/03/2026-03-17/2026-03-17.1.md#L3297)) |

Say what the thing is or does. Give its name after that, or leave the name out.

### 2. A conclusion without its steps: 20

"Built to learn which facts the picture needs that the docs cannot carry" got "Huh?", and then: "I feel like I'm not able to picture much from the words you're giving me" ([Sep 27](../../AgentSessionHistory/2026/09/2026-09-27/2026-09-27.1.md#L747)). Start with one real file or one real press. Then say what follows from it.

### 3. Tone: 14

- **Drama and borrowed poetry.** Files "born" and "died": "weirdly poetic for a program which maps out directories" ([Oct 26](../../AgentSessionHistory/2026/10/2026-10-26/2026-10-26.1.record.md#L10)). A key that read "very dramatically": "so cringe" ([Nov 15](../../AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#L653)).
- **Praise.** "Don't just "glaze" (overpraise) it because it came from the end user" ([Jan 15](../../AgentSessionHistory/2026/01/2026-01-15/2026-01-15.1.md#L1351)).
- **The voice kept for the public.** The same model that explains well in a chat "comes out as nasty AI slop" when it writes for everybody ([Nov 29](../../AgentSessionHistory/2026/11/2026-11-29/2026-11-29.1.record.md#L649)). Emoji are "a telltale indicator" ([Jan 16](../../AgentSessionHistory/2026/01/2026-01-16/2026-01-16.1.md#L662)).
- **Their own chat voice in a README:** "Try to be a little more professional than "ope" and "hot damn"" ([Nov 19](../../AgentSessionHistory/2025/11/2025-11-19/Antigravity/0e8d4bb2-6c35-4c7d-9e9d-18bb07d5a3f7/Incorporating%20Future%20Vision.md#L177)).

### 4. A question that needs an earlier message: 8

"Does Open slide or jump in your own browser?" got: "even clicking the link I feel like I'm losing track of what this originally meant" ([Dec 2](../../AgentSessionHistory/2026/12/2026-12-02/2026-12-02.1.record.md#L252)). Say again what to press, what they will see, and what depends on the answer.

### 5. More said than is so: 8

A README said: "If the code changes, the docs must change, or the build fails." They asked: "Is this true? True top to bottom? Always true? Sometimes true? I read this phrase and I think "uh oh, this plugin adds work"" ([Nov 19](../../AgentSessionHistory/2025/11/2025-11-19/Antigravity/0e8d4bb2-6c35-4c7d-9e9d-18bb07d5a3f7/Incorporating%20Future%20Vision.md#L207)).

### 6. More words on a screen than it needs: 7

"If there is text on the screen, you can click it and it _does something_" ([Dec 12](../../AgentSessionHistory/2026/12/2026-12-12/2026-12-12.1.record.md#L1271)).

## Said twice

| First | Then | What came back |
| --- | --- | --- |
| "finalize/rename the regeneration CLI in this pass" | "The CLI now orchestrates TypeScript, Python, and C […], so the `regenerate-ts-benchmarks.ts` suffix misleads readers" | "Ohhhh, it's just an out-of-date name!" ([Nov 4](../../AgentSessionHistory/2025/11/2025-11-04/2025-11-04.md#L3649)) |
| "The temporal emphasis still fades within each step, which can make dimmed nodes appear to brighten" | "it starts unaffected nodes at 20% of their normal opacity, then raises them back to 100% before the next commit" | "Ohhh I see." ([Nov 1](../../AgentSessionHistory/2026/11/2026-11-01/2026-11-01.1.record.md#L387)) |
| "the graph's changes as the ticks the step key jumps between, git's content-only changes as fainter ticks beneath" | They said it themselves: big events are "major ticks", small updates "minor ticks" | "Wish you'd described it that way" ([Oct 17](../../AgentSessionHistory/2026/10/2026-10-17/2026-10-17.1.record.md#L128)) |

One that no words could mend: an agent described a planned picture at length, and the owner answered that it already existed ([Sep 27](../../AgentSessionHistory/2026/09/2026-09-27/2026-09-27.1.md#L829)). Look first, then show it.

## What they took up at once

- "The many-file form is the database; the single file is an index over it." "Bah that makes so much sense!" ([Sep 26](../../AgentSessionHistory/2026/09/2026-09-26/2026-09-26.1.md#L348))
- "The history throws your words away. To rebuild a past commit, it deletes the docs […]" "AHHHH OF COURSE." ([Oct 20](../../AgentSessionHistory/2026/10/2026-10-20/2026-10-20.1.record.md#L692))
- "You open a folder, peek inside, and actually see how the files connect to one another." "That appears to have clicked better with you. […] innervate the documentation with that kind of phrasing" ([Dec 10](../../AgentSessionHistory/2026/12/2026-12-10/2026-12-10.1.record.md#L866))
- A known name, given beside its meaning: "local-first software: your data lives in files you own, and the app works with no server." "There's a known term for it! Great!" ([Nov 21](../../AgentSessionHistory/2026/11/2026-11-21/2026-11-21.1.record.md#L3711))

Each has a thing in it that does something, an everyday verb, and one idea.

## What reads like a Claude answer

Of a README written by this guide the same morning, the owner said the style was "INCREDIBLY Claude-response-like" ([Dec 31](../../AgentSessionHistory/2026/12/2026-12-31/2026-12-31.1.md#L533)). Every sentence in it was plain and true, so what gave it away was how they stood together.

There was hardly a reason in it: 1.1 words such as "because", "so" or "which" in a hundred, where the owner explaining something has 3.0 and ripgrep's README 2.1. The sentences went in even steps, ten words each, and half of them began with "The", "It", "Each" or "This": "Each building is a program or a database. Each ball inside it is a file. Each dashed line is a call". In ripgrep's README 8 in 100 begin so. Things came in threes, paragraphs closed on a neat line, headings were questions, points had a bold word in front, and captions told what the film beside them showed. And nobody seemed to be speaking, since nothing was compared with anything outside and no opinion was given.

**What two other model families heard in the README of that evening** ([GPT-6.3 Astra](../../AgentSessionHistory/2027/01/2027-01-01/Research/readmes/gpt-6.3-astra.md#6-what-to-distrust-in-the-writing-of-these-models-including-mine), [Gemini 4 Neon](../../AgentSessionHistory/2027/01/2027-01-01/Research/readmes/gemini-4-neon.md#6-cross-family-prose-diagnosis-claudes-habits-vs-my-own), January 1, each alone):

- **Artificial simplicity.** "The vocabulary is small, the syntax often elaborate, the quantities spelled out and ordinary technical nouns replaced with relative clauses." Examples: "Left of it stand the files it needs", "After some minutes it lies in", "the past" for the git history, "somebody" and "whoever" nine times on one page. Use the ordinary word: search, path, history, repository, export, function. Use ordinary word order.
- **A conspicuous narrator** in an application that is meant to be quiet. Cut sentences in which the project passes its own verdict. "Let the software supply the nouns and the reader supply the question."
- **Quoting ourselves.** The page quoted four file headers as evidence, and the same model had written all four that month. Link to the implementation instead.
- **Neat endings that leave something out.** A path between files was told as the fate of a password; two of its five links were only types. A pause of half a year got one cause.

This applies to guides, comments, records and replies as well as to READMEs.

Counting only shows where to look. Say it to one person, keep the reason in the same sentence, and compare it with something they know. [How others do it](../../AgentSessionHistory/2026/12/2026-12-31/Research/readmes/README.md)

## Before you send it

1. Could a stranger point at what each noun names? If not, say what it is first.
2. Does each sentence hold when it is quoted alone?
3. Does the example come before the rule?
4. Is it true today, everywhere, and will it be true next month? If only mostly, say where it is not.
5. Does a question say where to look and what hangs on it?
6. Is there praise, drama, or a figure of speech that does not explain anything? Take it out.
7. Does each picture answer a question, and do the words beside it say what the shapes are?

## For a README

- "The best READMEs on GitHub look like Steam storefront pages. Not a lotta text, but lotsa movin' pictures showing off what it does." ([Nov 22](../../AgentSessionHistory/2026/11/2026-11-22/2026-11-22.1.record.md#L2446)) Let the links open the live map ([Dec 7](../../AgentSessionHistory/2026/12/2026-12-07/2026-12-07.1.record.md#L114)).
- It has to say why this one: "Every vibecoder and their dog has attempted to create something similar to this project. Why is what we're doing unique?" ([Nov 22](../../AgentSessionHistory/2026/11/2026-11-22/2026-11-22.1.record.md#L2238)) Their answer: other tools make agents faster; this one is for "_knowledge of your own systems_" ([Oct 8](../../AgentSessionHistory/2026/10/2026-10-08/2026-10-08.1.record.md#L398)).
- Leave out what only we know: "Nobody cares about MDMD except for us!" ([Dec 14, 2025](../../AgentSessionHistory/2025/12/2025-12-14/2025-12-14.1.md#L783))
- Show how to check a promise. They would rather not "have folks simply take my word for it based on the readme" ([Dec 15, 2025](../../AgentSessionHistory/2025/12/2025-12-15/2025-12-15.2.md#L711)).

**Nobody writes "I" for them.** Until January 1, 2027 this guide allowed it where there was a source, and the README said "I've told people" and "I'm making it". The owner: "The README.md has been written in the first person even though I didn't write it. Iiiiii don't love that; that doesn't align with my values as a human being personally; I did not write those lines" ([Jan 1](../../AgentSessionHistory/2027/01/2027-01-01/2027-01-01.1.md)). So nothing that is published speaks as them: no "I", no "my", no "we" that means them. Their own words may stand there as a quotation with its date.

**Where the thoughts in the READMEs come from:**

| In the README | They said |
| --- | --- |
| Software is just writing; what files look like, do, and how they change | December 31: "It's just writing", "Describing something so precisely it exists", and "I can finally show you what computer files actually look like, and what they actually do, and how they change". Before that: "it's all just text!", and "the text *DOES THINGS*" ([Dec 19](../../AgentSessionHistory/2026/12/2026-12-19/2026-12-19.1.record.md#L1216)) |
| A file explorer | "It puts the _explorer_ in file explorer" ([Dec 10](../../AgentSessionHistory/2026/12/2026-12-10/2026-12-10.1.record.md#L850)) |
| From any actor to Kevin Bacon | "I suggest that we take a page from this gag website" ([Nov 17, 2025](../../AgentSessionHistory/2025/11/2025-11-17/2025-11-17.md#L491)) |
| Somebody who would never scan a folder | "a consumer who never authors these but sometimes receives them" ([Sep 26](../../AgentSessionHistory/2026/09/2026-09-26/2026-09-26.1.md#L431)) |
| Knowing a change again by its sound | "I absolutely recognize a change when I hear it again" ([Dec 30](../../AgentSessionHistory/2026/12/2026-12-30/2026-12-30.1.md#L1389)) |
| No contributions yet; for whoever has to understand | November 22 and October 8, both linked just above |
