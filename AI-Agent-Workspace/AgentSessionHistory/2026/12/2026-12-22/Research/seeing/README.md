# How a model sees our pictures, and what to do about it

Written December 22 by a Claude Opus 5.6 helper, for the owner's question about how models and people "perceive" pictures.

**Short answer.**

1. **What has the owner said?** For a year: models read a still picture unlike a person does, miss motion, want more text, and have let bad layouts win on scores.
2. **Does it hold up?** Mostly, but it needs splitting. *Finding a stated fact in a still* is now good in this model. *Counting at a glance, tightly packed wires, very faint tones, reduced side-by-side pictures* still fail, and can be repaired. *Knowing what a person will enjoy* fails, and I found no repair.
3. **How do we use it?** Correct the finding by changing what the model is shown and asked. Keep a few measurements as alarms. Leave the choice between views to the owner's eye.

## 1. What the owner has said

**Models misread pictures**

- Dec 4, 2025: "I disagree with your image analysis. To the human eye, the problem is abundantly clear" ([record](../../../../../2025/12/2025-12-04/2025-12-04.md#L1416)).
- Dec 5, 2025: "LLMs, even the really state-of-the-art ones, are absolutely awful at image analysis. What I lack in image imagination, the LLMs of today lack in image analysis." ([record](../../../../../2025/12/2025-12-05/2025-12-05.md#L4387)).
- Nov 7, 2026, on two pictures offered as alternatives: "literally identical. I dare you to find a single pixel different in them." ([record](../../../../11/2026-11-07/2026-11-07.1.record.md#L394)).
- Dec 10, 2026: getting agents to see the faults "with quite the amount of obviousness that I do remains elusive to me" ([record](../../../2026-12-10/2026-12-10.1.record.md#L44)).

**Models miss motion**

- Nov 1: "You can handle stills well and 3D space well, but no model on earth can currently perceive animation subtelties the way my human eye can." The code then proved the owner right ([record](../../../../11/2026-11-01/2026-11-01.1.record.md#L366)).
- Nov 24, the owner's own correction: "We can just programmatically slow the motion of the page itself" ([record](../../../../11/2026-11-24/2026-11-24.1.record.md#L346)).
- Dec 15: the two are "orders of magnitude apart in the perceptual similarity of the same set of pixels viewed over the same number of temporal slices" ([record](../../../2026-12-15/2026-12-15.1.record.md#L825)).

**Models look differently and want different things**

- Nov 18: "Models live on text. It's natural for them to wish for there to be more. This is a bias we must account for." ([record](../../../../11/2026-11-18/2026-11-18.1.record.md#L3314)).
- Nov 21: a person looks "with almost _no_ thoroughness at all, but they will _navigate_ and _move_ and _change_ and _integrate_ over many many pictures" ([record](../../../../11/2026-11-21/2026-11-21.1.record.md#L2200)).
- Dec 12: "simply asking them to simulate first impressions will not replicate the truth of humanlike first impressions" ([record](../../../2026-12-12/2026-12-12.1.record.md#L407)); asked which they like better, "they will lean towards the simple page" ([record](../../../2026-12-12/2026-12-12.1.record.md#L1033)).

**Where a good score disagreed with the owner's eye**

| When | The score said | The owner said |
| --- | --- | --- |
| Oct 1 | Of 15 facts, the Local Map showed 4 legibly; [Rings and Folder Columns](../../../../10/2026-10-01/Probes/folder-columns.md#L60-L74) showed 11 each | The two winners are "waaaaaay harder to read to the human eye" ([record](../../../../10/2026-10-01/2026-10-01.1.record.md#L694)) |
| Oct 5 | [Crossings got worse](../../../../10/2026-10-05/2026-10-05.1.record.md#L747-L776), 39 to 44 and 24 to 28, as wires got shorter | Both pictures look better |
| Oct 6 | [No folder levels](../../../../10/2026-10-07/Screenshots/README.md#L55-L63) saves 19% of vertical wire and 34% of crossings | "'Every level, the default' was the clear readability winner to the human eye" ([record](../../../../10/2026-10-06/2026-10-06.1.record.md#L1613)) |
| Dec 18 to 19 | A model critic's mean rose [from 5.55 to 8.40](../../../2026-12-18/Research/visual-direction/astra-final-signoff.md) | On Dec 19, of the view then on screen: "This feels like nightmare fuel!" ([record](../../../2026-12-19/2026-12-19.1.record.md#L1068)). Not the same pictures, so a warning rather than a matched test |

The owner's verdict on the exercise, Oct 2: "a microcosm exercise in misalignment: chasing a concretized goal that is, unknown to any party, not quite the same as the abstract goal in the humans' minds" ([record](../../../../10/2026-10-02/2026-10-02.1.record.md#L146)). They kept the measures "as a yardstick", to be viewed "with great suspicion". On Oct 6 they also foresaw how a crossing cost gets cheated: "never reaching your destination is much cheaper" ([record](../../../../10/2026-10-06/2026-10-06.1.record.md#L1509)).

**Words that point the other way**

- Dec 6, 2025: a model saw two copies of a node. "This should have been so obvious to me, but I missed it." ([record](../../../../../2025/12/2025-12-06/2025-12-06.1.md#L1967)).
- Oct 5, on a score: "The total wire length seems to be an awesome reward function" ([record](../../../../10/2026-10-05/2026-10-05.1.record.md#L776)).
- Nov 15, to Fable 5.2: "you currently have a tad bit more of a designer's eye than I now do" ([record](../../../../11/2026-11-15/2026-11-15.1.record.md#L35)). The owner's view moves as models change.
- Nov 18, persuaded by an agent: "you're right: for immediate understandability of the system, Marbes Off is superior" ([record](../../../../11/2026-11-18/2026-11-18.1.record.md#L4052)).

**Only an agent said it.** The Dec 15 table of [frame timings and human limits](../../../2026-12-15/2026-12-15.1.record.md#L831-L869) is an agent's answer to the owner's request to "codify" human perception, not the owner's claim. The rule "no two pictures that do not differ" is an agent's too, [written after the Nov 7 correction](../../../../11/2026-11-07/2026-11-07.1.record.md#L420).

## 2. Does it survive the research?

"In part" means I read the abstract and the sections that bear on the claim.

| Claim | Verdict | Evidence |
| --- | --- | --- |
| Models misread simple drawings | **True of older models; now depends on the task** | Models from 2024 averaged [58% on simple shapes](https://arxiv.org/abs/2407.06581) (in part; old). On [tracing wires](https://arxiv.org/abs/2605.15672) (2026, in part), newer ones ran from 12.5% to 76.7%, and 40 to 54% of errors jumped to a neighbouring wire. My own result below is better, except where wires are packed |
| They see it but do not say it | **Supported** | The same 2024 paper found the facts present inside the model. In [15 models used as judges](https://arxiv.org/abs/2612.03224) (Dec 2026, in part), most wrong verdicts came with the evidence seen, then outweighed by a liking for one answer |
| They miss fine motion | **Supported** | Best models under 60% on [fine motion](https://arxiv.org/abs/2501.02955) (2025, in part). More frames help but do not close the gap |
| "Which is better?" misleads | **Strongly supported** | Adding a losing third picture [changed the winner](https://arxiv.org/abs/2611.38264) 22 to 31 points more often than noise, and reordering changed the top pick in 62.5% of groups (in part). Judging [30 real interfaces](https://arxiv.org/abs/2510.08783), models matched people's choice 53 to 60% of the time, and on ease of use 47 to 52%, a coin toss (most read) |
| People take in little per glance and build up by moving | **Supported in outline** | [Clutter hides things](https://pmc.ncbi.nlm.nih.gov/articles/PMC3070834/) away from where the eye points (abstract and introduction). A change is [hard to see](https://www.cs.ubc.ca/~rensink/flicker/index.html) once a blank hides its motion (page read). Both are older, but about people, who have not changed |
| Models favour more text, or the simpler page | **Untested here** | I found no paper that tests it on screens like ours. It rests on the owner's observation |
| Simple equations miss what people value | **Supported** | Fewer crossings mattered most in [a 1997 study](https://link.springer.com/chapter/10.1007/3-540-63938-1_67) of small graphs (abstract; old). In [11,531 graphs judged by 27 people](https://arxiv.org/abs/2604.03417) (most read), it cites earlier work where people preferred fewer crossings only 65% of the time |
| A model's eye can beat equations | **Yes, slightly** | On [how alike two graphs look](https://arxiv.org/abs/2602.22416), the best model agreed with people 0.479 against 0.424 for the best of 16 equations (0 is chance, 1 is perfect; in part). This supports the owner's preference, but not by much |
| Pushing hard on a stand-in score ends badly | **Supported** | The true goal [first rises, then falls](https://arxiv.org/abs/2210.10760) (abstract only) |

**Two findings that limit everything below.** People disagree on beauty: two people chose the same best of eight graphs only 38% of the time (the 27-person study). Designers [agree weakly too](https://arxiv.org/abs/2511.20513), and one person's own labels taught a model more than twenty times as many from others. So the target is this owner's eye, not "people". But showing a model that person's past choices raised its agreement only from 57.7% to 58.9% (in part).

## 3. Testing my own eye

I drew pictures with sealed answers, wrote mine down, then compared. First looks were right on **82 of 87** questions: following one of 40 wires, a 1-pixel shift between two full-size pictures, clipped names, wires that stop short, and "list everything wrong" with no hint, including clean pictures with no false alarm. [Every answer](results.md) · [draw.mjs](draw.mjs) · [motion.mjs](motion.mjs) · [grade.mjs](grade.mjs)

Those 87 exclude seven crossing counts I also made at a glance; six were wrong.

| What I got wrong | What I changed | Did it repair my seeing? |
| --- | --- | --- |
| Counting crossings at a glance: 6 of 7 wrong (90 for a true 151) | Write down both ends of every wire, then work out the count | **Yes, 7 of 7.** Partly arithmetic rather than sight |
| Following one wire of 14 or 18 [squeezed together](wires-whole.png): 2 of 6 wrong | [Enlarge that part four times](wires-enlarged.png) | **Yes, 2 of 2** |
| The same | Draw that wire alone, or each wire in its own colour | **Yes, at once**, but the page must redraw |
| An 8-pixel move in [two half-size pictures side by side](moved-side-by-side.png): 1 of 8 wrong | Same pictures at full size, one after the other | **Yes, 1 of 1** |
| The same | [A picture of only what differs](moved-difference.png) | **Yes, at once.** It stayed empty on an unchanged pair |
| A card [3% dimmer](faint-plain.png): missed both times | [Stretch the contrast](faint-stretched.png) | **Yes, 2 of 2** |
| The same (tried on 1) | Enlarge twice | **No** |
| The same (tried on 1) | Blur | **No** |
| Nothing: 8 of 8 right on a jolt, stall or flicker in [24 numbered frames](motion-frames.png) | [One thin strip per frame, stacked](motion-strip.png) | **Nothing to repair.** The strip shows the fault at a glance; the frames had to be compared one by one |

Feeling sure was no guide: I believed I was guessing on three packed-wire pictures and got all three right.

**The November 7 pair, checked again.** Only 119 of 739,200 pixels differ by more than 3%. Not literally identical, but far too little to offer as two choices. A difference picture beforehand would have stopped it.

**Then the owner's own pictures.** I wrote faults for 14 of them before reading what the owner had said.

- **7 matched:** wires ending at nothing, a wire looping backwards, the star of lines, the muddy two-colour glow, among others.
- **2 matched in part.**
- **5 missed.** Three turned on moving or pressing, which no still shows. In the other two, the owner liked [the rings](../../../../11/2026-11-27/Screenshots/owner-turn-8/01-moonlit-ink-rings-trial.png) I called heavy, and was drawn to [the galaxy](../../../../10/2026-10-29/2026-10-29.1.images/turn-11-t3-direct-galaxy.png) I called fog.

I found fault with every picture, including at least four the owner enjoyed. **My eye finds trouble. It does not recognise delight.**

**Limits.** One model, one sitting, few pictures, five first-look misses. I wrote the script, so I knew the kinds of fault. I knew an answer was wrong when I looked again. I graded the 14 myself, with up to three guesses each. No person took the test, so I cannot say I see better than one. Live motion was not tested: numbered frames of one sliding card are far easier.

## 4. What to do with it

### A looking procedure for a model working here

1. **Say what is there before saying whether it is good.** List facts with their places; keep any verdict separate. *Counters:* a liking that outweighs what was seen. *Evidence:* the 15-judge paper; the step itself is my inference.
2. **Ask one named question at a time:** does each wire reach its end, is any name cut, does any wire run over a card it does not serve? *Counters:* the vague overall impression. *Evidence:* my test.
3. **Never estimate a number.** List the items, or ask the page. *Counters:* glance counting. *Evidence:* 1 of 7 became 7 of 7.
4. **Look at full size, one picture after another, no edge over 2,576 pixels.** Larger pictures are [shrunk before the model sees them](https://platform.claude.com/docs/en/build-with-claude/vision). *Counters:* lost detail. *Evidence:* my test and that page.
5. **Before offering alternatives, make the difference picture.** If almost nothing shows, they are not alternatives. *Counters:* "literally identical". *Evidence:* November 7 and my test.
6. **Enlarge packed wires; stretch contrast for faint tones.** One does not do the other's job. *Evidence:* my test.
7. **For motion, slow the page, stack the frames, and press everything that looks pressable, holding as a person does.** *Counters:* judging a journey from a still. *Evidence:* November 1; three of my five misses; [eight held presses that failed](../../../2026-12-19/2026-12-19.1.record.md#L214).
8. **If two must be compared, show only two, ask in both orders, and drop any answer that flips.** *Evidence:* the third-picture paper; not tested on myself.
9. **Report faults found, then stop.** Do not turn the list into "the owner will dislike this", or an empty list into "this is good". *Evidence:* the 14 pictures.

Telling a model to look harder is not on the list. In the 15-judge paper it moved accuracy by −1.2 to +3.8 points, and reasoning before scoring made it worse. I did not test this on myself.

### Measurements to keep as alarms

| Alarm | What it catches | What maximising it does |
| --- | --- | --- |
| Wires that do not reach their end | A false picture | Nothing bad, provided missing wires count as failures; it is a check of truth |
| Names complete and large enough to read | A map nobody can use | Rewards showing fewer files, or [adding cards while the original names vanish](../../../2026-12-19/Research/visual-perception/README.md) |
| Wire length | A layout that suddenly sprawls | Rewards dropping the folders, as on October 6 |
| Crossings, and wires over unrelated cards | Tangles | Rewards wires that never arrive; rose on October 5 while the picture improved |
| Backward steps, stalls and flickers in motion | Jolts a still hides | Rewards no motion, which loses the person's bearings |

An alarm says "look here". It never says "this one wins", and the alarms are never added into one number.

**One distinction the record suggests (my reading).** Shortening wires *inside a form the owner had already chosen* worked on October 5. Using scores to choose *between forms* failed on October 1 and October 6. So a layout engine may minimise wire length within settled rules; no score should pick the rules.

### Using the owner's past verdicts to check a model's eye

Both picture and verdict survive for these:

- **Pairs:** [no folder levels](../../../../10/2026-10-07/Screenshots/repository-five-membrane-depth-0.png) against [every level](../../../../10/2026-10-07/Screenshots/repository-five-membrane-depth-full.png), where the owner chose every level; [Rings](../../../../10/2026-10-01/Probes/rings/repository-rings-state.png) and [Folder Columns](../../../../10/2026-10-01/Probes/folder-columns/repository-folder-columns-state.png) against the [Local Map](../../../../10/2026-10-01/Probes/analysis-surface/03-local-map-graph.png), where the owner chose the Local Map; and the November 7 [first](../../../../11/2026-11-08/Screenshots/internals-held/card-factory-as-built-00-reading-0.png) and [second](../../../../11/2026-11-08/Screenshots/internals-held/card-factory-H-00-reading-0.png), where the right answer is "the same".
- **Single pictures:** the 14 above, each linked with the owner's words in [results.md](results.md#the-owners-own-pictures).

Give them, under neutral names, to a fresh model that has not read this archive. Ask for faults, then separately whether the owner was pleased, and score the two apart. About ten of the 14 carry a complaint, so a model that always says "displeased" already scores about 70%; only the pleased ones tell us anything about taste. There are too few of those today. Each time the owner reacts to a picture, keeping the picture beside the words adds one, at no extra work for them.

This can show that a model's eye is *not* to be trusted on something. With so few pictures it cannot show that it is.

### What I am unsure about

- Whether my results carry to real, crowded screens. Our real pictures have more kinds of clutter than my drawings.
- Whether they carry to another model or the next version. Rerun the test; do not inherit the table.
- Whether any prompt can teach a model this owner's taste. The one study I read of it found a very small gain.

**Only the owner's eye can settle** which of two correct views is easier to live in, whether a motion feels right, and what delights. A model can make sure that by then the pictures are true, different from each other, and free of faults it could have found itself.

## 5. Narrowed to the three models in use now

Added later on December 22, after the owner asked for "extra extra special care" in saying what this means for GPT-6.3 Astra, Opus 5.6 and Gemini 4 Neon.

**Three limits were being taken for one.** What a model can see, what the program around it lets it see, and what we asked of it. The owner is right that sections 1 to 3 run them together.

| | Moving pictures | What our numbers say about it |
| --- | --- | --- |
| **Claude Opus 5.6**, in Claude Code | Gets still pictures only. A film reaches it as frames that somebody picked | All of section 3 is this model, one sitting |
| **GPT-6.3 Astra** | [Reads video directly](https://developers.openai.com/api/docs/guides/tools-video-understanding). OpenAI says it catches movement too small to notice in stills, and goes back to a moment at a higher frame rate | Nothing |
| **Gemini 4 Neon** | [Reads video directly](https://ai.google.dev/gemini-api/docs/video-understanding), by default one frame a second. A pin's movement lasts 0.3 to 0.9 seconds, so it can fall between two frames unless the film is slowed or the rate is raised | Nothing |

These are the makers' own statements, read through search results rather than whole. I found no independent test that puts all three side by side; Opus 5.6 came out yesterday.

**So these sentences must be read more narrowly:**

- "They miss fine motion" was measured on models of early 2025. For Opus 5.6 here it is a limit of what it is handed. For the other two we do not know, and it is easy to find out.
- "It does not recognise delight" is about *judging a still picture*. It says nothing about what these models can *make*. All three are praised for making moving, three-dimensional worlds, and the owner has seen that repeatedly. Nothing here tested making, and nothing here explains why the work in this repository has looked so much plainer than that.

**My reading of that last gap,** which is an opinion: we have mostly asked models to adjust a layout by one step, defend it with a score, and look at a still. The work the owner admires starts from a whole scene, moving from the first minute. That is a difference in how we ask, and it can be changed today.

**What would settle it.** On the next day led by Astra or Neon: run [draw.mjs](draw.mjs) and [motion.mjs](motion.mjs) before reading this page, then give the model one real film of a pin and ask what moved. It takes one sitting each, and the answers are sealed in the scripts.

**One more case, December 23.** Two agents of this model looked at stills of [wires joined into roads](../roads/README.md) and called one form "clearly better". The owner followed a connection in the running page and found it harder than before. A still shows how calm a picture is. It does not show whether a line can be followed, so that has to be tried by following one.

### What I did not read

I searched the year's owner messages by words rather than reading them all. No sessions exist from late April to September 2026. I read no paper cover to cover, and found no study of a page like ours, with panning, pinning and wires. Older human studies cited elsewhere in this repository were not re-read.
