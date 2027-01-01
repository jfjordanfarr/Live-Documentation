# Who made it, by ear

_January 1, 2027. The owner asked whether stretches that people wrote and stretches that agents wrote sound different: "Perhaps a human cannot reproduce their indication that it "smells like AI", but perhaps they could reproduce their indication that it "sounds like AI" (slop?)." And then: "Can the original model which produced each commit be derived from the measurements/**SOUND** of each epoch/era/timeperiod of each LLM's uage?"_

**In short.**

- **In our own history, yes.** From twenty seconds of sound alone a machine names which of eight makers it was in 56 of 100 cases; by chance it would be 12. From the twenty changes themselves it is 82 of 100.
- **But it hears the job and not the model.** What tells Fable 5.2 from Opus 5.5 here says nothing about the same two models at T3 Code or datasette: over eight pairs of models and twenty such trials the answer is right 51 times in 100. And where two models had the same job here, nobody can tell them apart (Fable 5.1 and GPT-6, one after the other at the root: 0.54).
- **A person from an agent: across the years easily, within the same months hardly.** In Grape, people before 2021 and agents in 2025 and 2026 are told apart in 84 of 100 clips of twenty seconds. Within the same months of the same project an agent is no easier to tell from the others than any one person is from another.
- **What is common to agents' changes,** in five projects of eight: more files at once, more kinds of files at once, and tests in the same change as the code. That is a fuller chord. It is not slop; it is what many reviewers ask for.
- **No verdict belongs in the product.** A likeness is no fact about who wrote something, and within the same months it errs in about one comparison of three.

[A page to try it by ear](page.py) was made: `dist/January-1/By-ear.html`, fourteen clips to guess, with the machine's own guesses beside. Nobody but the owner can say whether an ear does what the machine does.

## How it was asked

- **Who made a change** is read from its author and its `Co-authored-by`. In our own history Copilot, Codex and Antigravity signed nothing; there the [narrative's table](../../../../../../Memory/narrative.md#harnesses-and-models) of who worked when is used. Names of bots that raise versions are left out.
- **What can be heard of a change** and nothing else: how many files, of how many kinds, tests or documents beside the code, new files, how many lines and how evenly, the pause before it, how many folders, how familiar its files are, whether the same set comes back. No words, no names, no code.
- **Right, in numbers from 0.5 to 1:** how often, of one change of each kind, the right one is taken for the right kind. 0.5 is a coin. What is learnt is always learnt on other days than it is asked of.
- **The sound itself:** ten changes in a row, written, mixed and recorded by the product's own code, each change by itself, 12 to 40 seconds. The machine that listens gets the recording and nothing else: 26 bands, strokes, loudness. With the names shuffled it is right 11 times in 100.
- There are no connections and no packages in these clips, since a plain log has none. The machine hears the strokes only.

## People and agents

One change, and the mean of five and of twenty in a row of one kind:

| Project | Agent against the others, same months | Agent against the project before 2021 | Its people early against late |
| --- | --- | --- | --- |
| Grape | 0.63 · 0.75 · 0.77 | 0.85 · 0.96 · 1.0 | 0.72 · 0.79 · 0.78 |
| datasette | 0.64 · 0.74 · 0.85 | 0.81 · 0.94 · 0.99 | 0.61 · 0.68 · 0.75 |
| Deno | 0.52 · 0.54 · 0.56 | 0.82 · 0.97 · 1.0 | 0.68 · 0.82 · 0.92 |
| dbatools | 0.49 · 0.47 · 0.53 | 0.77 · 0.91 · 0.98 | 0.66 · 0.77 · 0.84 |
| Prometheus | 0.50 · 0.50 | 0.63 · 0.73 | 0.64 · 0.75 · 0.83 |
| Aspire | 0.66 · 0.77 · 0.83 | | |
| Bun | 0.71 · 0.81 · 0.88 | | |
| T3 Code | 0.65 · 0.72 · 0.77 | | |

Two people of one project, held against each other in twelve projects: 0.49 to 0.72 for one change, 0.50 to 0.96 for twenty. So an agent is about as different as a colleague. **The last column matters most:** projects change their sound over the years without any agent, so "before and after" proves nothing by itself.

**Is there one sound that all share?** What is learnt on all other projects, asked of one that was never heard (same months, one · five · twenty): Bun 0.69 · 0.80 · 0.85, Aspire 0.66 · 0.79 · 0.87, Grape 0.62 · 0.69 · 0.85, datasette 0.61 · 0.69 · 0.78, Deno 0.56 · 0.61 · 0.67; T3 Code 0.51, Prometheus 0.48, dbatools 0.42. So there is a family likeness in five of eight, and in one it points the wrong way.

**At the speeds of the calendar** a week is a bar. Weeks in which agents signed most of the work, against the year before: 0.63 to 0.84 in four projects; one year of people against the next: 0.47 to 0.82 in fourteen. What one hears there is pace: more strokes and fewer rests.

**How long must one listen?** Each change by itself takes about two seconds here. Five changes are ten seconds, twenty are forty. At Weeks or Months one does not hear single changes but how full the time is.

## Which model

| Our own history | Files in a change | Tests beside code | Minutes since the last | Touches the product | Named right, from sound |
| --- | ---: | ---: | ---: | ---: | ---: |
| Copilot's models, Oct 2025 to Apr 2026 | 21 | 60% | 228 | 87% | 72% |
| Fable 5.1 | 6 | 36% | 28 | 39% | 39% |
| GPT-6 | 8 | 28% | 60 | 28% | 8%, taken for Fable 5.1 |
| Fable 5.2 | 2 | 6% | 3 | 11% | 58% |
| Opus 5.5 | 6 | 49% | 2 | 68% | 69% |
| Gemini 4 Neon | 13 | 54% | 34 | 62% | 60% |
| GPT-6.3 Astra | 2 | 12% | 3 | 27% | 75% |
| Opus 5.6 | 10 | 44% | 20 | 56% | 69% |

The profiles are as distinct as the owner supposed, and they hold within one model: its earlier half against its later gives about a coin for Fable 5.2 and Opus 5.5 (0.49 and 0.52 for one change). In the sound Opus 5.5's two halves do differ (0.78), and Fable 5.2's do not.

**Why it is the job all the same.** In November Fable 5.2 led and kept the records, and Opus 5.5 built: 11% of the one's changes touch the product and 68% of the other's. T3 Code had both in the same weeks without such a split, and there they are hardly told apart (0.55 · 0.58 · 0.69). Of eight pairs of models that two projects share, each learnt in one and asked in the other:

| | One change, both ways |
| --- | --- |
| Opus 5.5 or Opus 5.6 | 0.62, 0.67 |
| Opus 5.5 or Fable 5.1 | 0.56, 0.60 |
| Opus 5.5 or GPT | 0.51, 0.78 |
| Opus 5.5 or Fable 5.2 (three projects) | 0.43 to 0.55 |
| Opus 5.5 or Neon | 0.46, 0.56 |
| Fable 5.1 or Fable 5.2 | 0.44, 0.49 |
| Fable 5.2 or Opus 5.6 | 0.35, 0.52 |
| Fable 5.2 or Neon | 0.23, 0.42 |

The mean of all twenty is 0.51. Opus 5.6 against 5.5 points the same way in both places; with eight pairs, one or two will.

**In T3 Code** a clip is named right 31 times in 100 among seven (14 by chance). Only Gemini 4 Neon stands out there (64), by few strokes and low ones.

## What this does not say

- **Who signed is not who wrote.** An unsigned change may be an agent's. In T3 Code that is likely for many, and it makes the two groups look more alike than they are.
- **A change is not a piece of work.** Projects that squash make one change of twenty. How a team merges is a large part of what is heard.
- **In our own months nobody was without agents,** so nothing here tells a person from an agent at home.
- The machine that listens is a plain one. A better one would hear more, and so might a person, or less.

## What it is good for

One can see and hear **when the way of working changed**: who led, who built, how often one put things down. That is a fact of the history and needs no name. It is where a chapter of the song could begin, and where the bar of time could have a mark. Today a chapter begins where the work goes to other buildings.

## To do it again

`get.sh` writes the log of a repository. `ask.py`, `across.py`, `weeks.py`, `person.py`, `which.py` and `job.py` print the tables above, each in about a minute. `stretches.py` chooses the clips, `clips.mts` plays them, `hear.py` listens, `choose.py` and `page.py` make the page. The paths in them are those of that night's scratch folder.

## What the owner heard

"I got 6 of 8 right on person versus agent and 1 of 6 right on which LLM was driving, which was interesting!" That is what the machine's table says too: a way of working can be heard, a model hardly.
