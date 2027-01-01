# Settings, and the numbers nobody can set

**A person can set today:** 69 levers of Tuning for the older maps (`tuning-ids.txt`; palette included), hidden in the scene; in the scene Graphics (one level and seven things by themselves), what kinds are shown, 2D, night, speed; at the sound desk 28 kinds of slider, six scales and twelve keys, three ensembles, seven voices each with its bench, four forms of a figure; on the command line what the CLI reference lists; in the configuration file ten keys.

**Taken away since** (tuning.spec.ts:21 to 78, git): more than thirty levers. Chosen by the owner and then dropped: Drag (swings), Unread Files (receding), Scan Root's Files. Dropped with their machinery: Wire Routing, Text Resistance, Name Growth, Control Resistance, Frame, Structure Lines, Pin That Many Use. Retired twenty at once on December 6, as settled.

**Still there and, by the code, without effect on the map one holds files in** (only `branch-renderer`, `connections`, `connection-geometry` and `branch-routing` read them, which draw the grid of a folder and the picture of a path; `thing-renderer` does not). Not tried by hand: Stub Factor, Stub Min, Stub Max Offset, Vertical Offset, Direction Marks, Column Gap, Card Gap, Lace Reach, Lace Curl, Lace Width, Lace Taper, Search Starts, Search Patience, Least Gain. Fourteen.

## Twenty numbers that decide, and where they come from

"One value" means: the same in every commit in which the product had it.

| | Value | Where | Sign that it was chosen | Another value |
| --- | --- | --- | --- | --- |
| 1 | Which files never reach the map | engine discoveryCore.ts:384, 461 | Owner, October 21: documents come as linked documentation. Markdown left the list in December; `.rst` and the rest did not | Requests +20 files, libuv +46, bedtools +57 |
| 2 | 8 groups by use at most | engine communities.ts:32 | "target maximum", December 6, one value | Without it NVDA 9, Grape 12, BugNET 13, ours 13, each as well divided or better (Q 0.444 for 0.443, 0.558 for 0.555, 0.704 for 0.697, 0.689 for 0.680) |
| 3 | 12 files before a component is divided, Q of 0.15 | communities.ts:23, 26 | none found | not tried |
| 4 | One silent bar for any pause | calendar.ts, `layOut` | A sentence in the code, one value | see silence.md |
| 5 | Files of no known kind: loudness 0 | piece.ts, `ENSEMBLES` | Owner, December 31: "I suspect ... generally fine", with the option to turn it up | see silence.md |
| 6 | A song of about three minutes | written.ts, `USUAL` | none found | decides which speed anybody hears first |
| 7 | Three comings make a figure, five files at most | figures.ts:25 | Research/music, one value; another helper is on it | |
| 8 | Four places a second | form.ts, `FOLLOWS` | measured as a good, values tried not kept | |
| 9 | Quietest time 0.5, stillest bar 0.3 | form.ts | tried by `try.py`, values not kept | |
| 10 | Middle of all notes 560 Hz | piece.ts | measured on the owner's own tuning | |
| 11 | A skin opens from 0.46 to 0.64 of the window, **0.34 to 0.50 where the page has no history** | scene.ts:554 | none found; the same building opens at another nearness with a history and without | |
| 12 | Gap 9, coupling 0.6, apart 14 | grow.ts:14 | The owner's levers of the older map stand at 110 and 1.6. nearness.mts can take others; only one setting is reported. How much two files use one another follows distance by 0.22 only | |
| 13 | Haze 1.5 x log2(1 + users) | measures.ts:18 | none found | |
| 14 | A building 2 x 2 spots up to 40 files, one more for each fourfold | place.ts:27 | written down in one-scene.md | 2 files and 40 stand equally large; 2,500 are 2.5 times as long |
| 15 | 12 windows | place.ts, shaders.ts:129 | twelve can be told apart; also the shader's limit | |
| 16 | 120 stops for Tab | scene.ts, `layStops` | none found | |
| 17 | 10 largest changes, folder named from half of a day on | landmarks.ts:13, 15 | none for these two; the measure itself was held against 128 turning points | |
| 18 | A line counts 0.25 of a ball in how much a day moved | stir.ts | measured | |
| 19 | The rest dims to 0.28, earlier presses stay at 0.62 | trail.ts:18, 20 | none found | |
| 20 | Three held notes and three bows at once | piece.ts, ties.ts | "more are mud", by ear | |

**Worth varying, and why:** 2 (the picture says "emergent" of a number we chose, and nothing is lost without it), 4 and 5 (they decide whether silence is true), 11 (a history should not change how near one must go), 12 (with the question "can one see which two files use one another most", which today's distances do not answer). 1 is not to be varied but decided anew. None of them wants a control.
