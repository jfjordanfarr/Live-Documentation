---
name: owner-history
description: Finds what the owner has already said, wished for, tried or turned down, in a year of their messages. Use before proposing or building a choice about how the product looks, behaves or what it is for; before removing or replacing something a person uses; before asking the owner a question; before writing down what the owner wants or what is settled; and whenever they say “do you remember”, “we talked about this” or “history search”, or use a name you do not know. Not for routine code, for a bug whose cause is plain, or for what the code itself answers.
---

# What the owner has already said

"There is soooooooo much that can be answered ahead of time with a simple ask of 'have we talked about this before?'" ([the owner, December 12](../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/2026-12-12.1.record.md#turn-12))

```sh
npx tsx AI-Agent-Workspace/scripts/owner-prompts.mts look layout force --about screen
npx tsx AI-Agent-Workspace/scripts/owner-prompts.mts show 2d0a0c03
```

`look` lists every message about the project that holds any of the words: the newest whole, each older one in a line. `show` gives one whole, with what an agent had told the owner, what came back, and where it stands in the record. Run alone, the program explains the rest.

## Ask at least twice

Things here change their names. The "roads" of December were "guitar strings" in October. "Membrane" has meant the outline round a folder's files, a whole map, and a skin round a group in 3D. [Some old names](../../../AI-Agent-Workspace/Memory/chapters/rules.md#historical-aliases-reversals-and-disambiguation) are written down, not all.

1. Ask with two or three plain words for the thing and for what it does. Leave today's name for the second try.
2. Ask again with the owner's other words, which stand in the answer.
3. Read whole what bears on the matter: the newest message, the one it corrected, and the first. A long message often asks for several things, and the half nobody wrote down is the half they have to say again.

How we work together is kept apart from the product: add `--about session` for it.

## Look, too, where it is a picture

Words find what you already have in mind. On December 30 two searches for light and windows went well, and the room drawn from them hid the files, which nobody had written down because it had always been so. Before you draw anew what has been drawn before:

1. Read [what the owner loved in 3D and what they turned down](../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-30/Research/old-and-new/README.md#what-the-owner-loved-and-what-they-turned-down), with eighty days of pictures beside it.
2. Look at the old view itself, on the same data as yours. `node AI-Agent-Workspace/scripts/as-it-was.mjs` builds and photographs the Explorer of any past day; about a minute a day.
3. Ask both the same questions, those for which people used the old one. What only the old one answers is a loss: mend it, or name it when you hand the new one over, with the two pictures side by side.

## What an answer is worth

- **A message is what the owner said that day.** It may be a wish, a guess or a question. Newer words replace older ones, and a thing seen and judged outweighs a thing imagined. Quote it with its date, and use your own judgement.
- **Finding nothing is not "never said".** Say which words you tried and which dates were looked through. Where being wrong would cost something, read the subject itself: `look --about screen --since 2026-12 --whole`, sent to a file outside the repository.
- **Only the owner's side is searched.** What was built, measured or decided on the way stands in the replies, in git, in [the settled choices](../../../AI-Agent-Workspace/Memory/evidence/decisions.md) and in the histories by subject under `AI-Agent-Workspace/Memory/chapters/`.

If this changed what you were about to do, tell the owner in one line, with the date. If you still have to ask, ask with what you found.

## At the close of a day

`unjudged` prints the messages no agent has yet judged, and how to judge them; send the lines to `judge`. Until then they are shown in every answer.
