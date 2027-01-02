# Two sides of the same code

_January 1, 2027. The question: are there two descriptions of one codebase that are provably the same thing, so that what is hard to see in one is plain in the other? And what shape does the ground between our lines have? A subagent thought, measured and built this; nothing in the product was changed._

**Short answer.** Three hold up. Each is drawn on real data in [two-sides.html](two-sides.html), one side dark on light, the other light on dark; what you point at lights up on both.

| | One side | The other | What it showed that map and music do not |
| --- | --- | --- | --- |
| 1 | **A file** | **The place it stands in:** who uses it and whom it uses | ripgrep, Nov 21, 2023: `args.rs` goes, seven files come, and one of them, `hiargs.rs`, fits the gap: 31 of its 37 neighbours. git does not call it a rename. |
| 2 | **Ways** between two buildings that share no file | **Doors:** the fewest files that hold every wire | Prometheus, Jan 8, 2026: 86 wires before, 86 after. Doors: 2, then 25. |
| 3 | **An order** in which each file stands on what it uses | **A circle** of files that all need each other | Commons Lang, May 9, 2018: a missing quotation mark is escaped. One new wire, and 12 files fall into a circle of 35. |

**And one thing to mend.** The empty places showed that our own SAMtools map leaves out its main fact. 70 of samtools' files include htslib, in 198 lines; the map draws no wire from one to the other. `inspect --stops` on `bam_sort.c`, which has nine such lines, says "No reading stops reported".

_Mended the same evening: an `#include` with a folder in it, such as `<htslib/sam.h>`, is read as the one place in the scan that fits it._

![ripgrep: the file and its place](hole.jpg)

## 1. A file is what stands round it

**What is equal.** If two files have exactly the same neighbours, they can change places and no wire on the map changes. So a file can be known by its gap as well as by its name. That is exact for perfect twins and a matter of degree for the rest. (In mathematics this is the idea of the Yoneda lemma; in sociology, [structural equivalence, 1971](https://www.bibsonomy.org/bibtex/1678355adcb385e05c5de71e82b6c4f0d).)

**Through time: the place outlives the file.** When a file goes, does one of those that came fit its gap?

- Held against 650 files that only moved (same name, another folder), the gap alone finds the right one in 67%; by luck it would be 4 to 33%, depending on the project.
- Of 2,602 files that went and had five neighbours or more, 30% have an heir. Of files that did *not* go, 1.3% seem to have one. libuv is the exception with 7%, because it has many twins.
- git, which compares text, calls 612 of 773 such pairs a rename. **The other 161 were written anew or changed too much**, and nothing we show joins them.
- dbatools, Oct 21, 2024: 706 files stand round `tests/constants.ps1`, and all 706 round `Get-TestConfig.ps1` after it. On Aug 17, 2025 ("Remove redundant global variable") the place itself was given up.
- libuv, Mar 26, 2013: `ngx-queue.h` was borrowed from another project, `queue.h` is its own: 32 of 35.

**At one moment: twins.** 17 maps hold some 7,600 pairs of near twins with no wire between them; the same maps rewired hold 22. They are the parts of which one is taken: three ways to store labels in Prometheus (216 shared neighbours), `unix/tcp.c` and `win/tcp.c` in libuv, `help.rs` and `man.rs` in ripgrep.

**Not new as a method:** [origin analysis](https://swag.uwaterloo.ca/publications/using-origin-analysis-to-detect-merging-and-splitting-of-source-code-entities.html) (Godfrey and Zou, 2005) uses calls to follow functions that were split or renamed.

## 2. As many ways as doors

**What is equal.** Take the most wires between two buildings of which no two share a file. Take the fewest files that hold all wires. The two numbers are always the same ([Kőnig, 1931](https://en.wikipedia.org/wiki/K%C5%91nig%27s_theorem_(graph_theory))). Checked on every pair of buildings in all 17 maps. The first is what we draw; the second is the wall between, with its openings. Of everything tried, this comes closest to the AdS/CFT comparison in the owner's message, and by more than a likeness of words: one form of holography is the same kind of statement, [most threads equal smallest surface](https://arxiv.org/abs/1604.00354).

**Against chance.** Code has 0.18 doors for each wire, the same graph rewired 0.27 (mean of the 15 projects with such pairs). In Commons Lang, dbatools and Requests there is no difference.

- **Prometheus, Jan 8, 2026,** "Make service discoveries removable through build tags": one file named nearly all discoveries. Now 24 files name one each. Twenty-five doors means twenty-five things that can be taken away one by one, which is what the change was for.
- **libuv today:** 600 wires from its tests to its headers, 4 doors.
- **NVDA, July 2026:** `braille.py` had become a folder. Its display drivers go through 5 doors where there was 1.
- **0 = 0** is a wall without a door. It is either a rule nobody wrote down, or a place where we do not see. Json.NET kept `Linq` from using `Serialization` for 11.8 years, until one wire in March 2021 (`JToken.cs`), still the only one. In SAMtools the wall is our own blindness.

![Prometheus: ways and doors](ways.jpg)

## 3. An order, or a circle

**What is equal.** Files can be put in a row in which each uses only earlier ones exactly when no circle runs through them ([topological order](https://en.wikipedia.org/wiki/Topological_sorting)). So a file has a place in the order, or it is in a circle, never both. Time comes in by itself: adding files that use what is already there can never close a circle. **Somebody has to reach back.** So every circle has a day.

**Against chance.** Files in circles are far fewer than in the rewired graph in 16 of 17 maps (T3 Code: 400 against 5,430). People avoid circles, mostly.

- **Commons Lang, May 9, 2018** (LANG-1395): `ToStringStyle` uses `StringEscapeUtils`. Without that wire 10 of the 35 files have a place in the order again.
- **SAMtools, July 16, 2026,** "Add shared helper": 35 files now hang in one circle **by a single wire**, `sam_opts.c` → `bamtk.c`. Without it 27 of them stand in order. Somebody at work there could use that.
- **Grape, July 24, 2017:** one comparison with `Grape::API` put 11 files into a circle.
- **NVDA** has no such day. Its circle grew from nothing in 2006 to 351 of 1,185 files, year after year.

Such single wires are rare: eight that took six files or more, in 14 histories.

![Commons Lang: an order and a circle](order.jpg)

## All candidates

| | What equals what | Kind | What the test said |
| --- | --- | --- | --- |
| 1 | File = its neighbours | Exact for twins, else a degree | **Kept** |
| 2 | Separate ways = doors | Theorem | **Kept** |
| 3 | No order = a circle | Theorem | **Kept** |
| 4 | No way from A to B = some set holds A, not B, and needs nothing outside | Theorem | Kept as the "0" of the second. The best check of our own reading |
| 5 | Birth order = order of need | Exact until somebody reaches back | 53% of wires run from newer to older, 37% the other way (ten projects with few files born together). Too mixed to draw; its useful half is in the third |
| 6 | Changes together = wired | Correlation only | Changes alone tell a wired pair from another in 50% (dbatools, chance) to 93% (bedtools) of comparisons. **Two things, not one coin** |
| 7 | A place that moves as one = one rhythm (singular values) | Theorem | True and above chance in all 8 histories. Finds releases, updates of actions, a documentation round. The echoes and figures have those |
| 8 | The space of files and the space of changes have the same holes ([Dowker](https://arxiv.org/abs/1608.05432)) | Theorem | Checked: 16 pieces and 81 rings on both sides in bedtools; shuffled, 238 rings. **Beautiful, and a ring tells nobody anything** |
| 9 | Closed walks = eigenvalues ([Ihara's zeta function](https://en.wikipedia.org/wiki/Ihara_zeta_function), the nearest to Langlands) | Theorem | Not computed. With the direction of use, only circles have a tone, so it says what the third says, without names |
| 10 | Circles and cuts are complements | Theorem | Not tested: a basis of circles is a choice, so a picture of it would be ours and not the code's |
| 11 | Names used by the same files = files using the same names | Theorem | Not tested: the packed maps hold names for each file, not for each use |
| 12 | The longest chain = the fewest rounds | Theorem | Not tested; says how deep, and names little |

## Tried before

- **Matrices:** turned down on [December 15](../../../../../2026/12/2026-12-15/2026-12-15.1.record.md) ("really really un-fun to browse"). So there is none here, though five candidates are tables by nature.
- **Grouping files by what changes together:** retired September 27, 2026; the owner found it noisy. Candidate 6 says why.
- **A file seen to fly to where it goes:** in `ideas.md` since December 31. The place would also show it for files written anew.
- Doors in this sense, heirs and dated circles were not found. `decisions`, `ideas` and the docs were searched by words, not read whole.

## Doubts

- **Dates are as fine as the calendar in a map:** a month, in T3 Code a week. The change named is the one in that span that touched the files. For ripgrep, dbatools, libuv, Prometheus, SAMtools, Commons Lang and Grape I read it in git.
- **Heirs need neighbours.** A document or a script nobody names has no gap. A fit of 0.5 is a limit I chose; lower finds more and errs more. Show an heir as a likeness, never as a fact.
- **Which files are the doors is not always settled.** The number is. Where there are several smallest sets, the page shows one.
- **Everything rests on the wires we read.** A wire missed can open a circle or close a door.
- Nobody but me has looked at the page. Ten seconds is my guess, and for the third picture a hopeful one.

## Doing it again

`src/extract.mts` takes the histories out of the packed maps, `src/export.py` picks the examples, `src/build.py` writes the page. Tests: `t_hole`, `t_heirs`, `t_control`, `t_twins` (1), `t_doors`, `t_doorhist`, `t_walls` (2, 4), `t_order`, `t_closed`, `t_onewire` (3, 5), `t_time` (6), `t_svd` (7), `t_holes_topology` (8). `shots.mjs`, `point.mjs`, `more.mjs` look at the page. Seeds are fixed.

## The owner's answer, January 2, 02:14 UTC

[In their words](../../2027-01-01.1.md#owner--2027-01-02-0214-utc): "Interesting, but I will 100% readily admit that I don't know what the heck it's saying." The page is not for a person in this form, and none of the three goes on the map as it stands. What did speak: in the third picture, "samtools' representations were unambiguously the most aesthetically pleasing and coherent to the eye". Code whose files stand on one another in few, clean layers looks it, without a word. That picture is worth keeping in mind, and the words round it are not.

It led them back to an older wish, homology for code: "some transcriptome to align against for code such that we could detect true duplication events and rearrangements" and see changes that no version history records. The first of the three, a place that outlives its file, is a small piece of that: it finds 161 heirs among 773 that git does not call a rename. [Where the wish stands](../../../../../../Memory/ideas.md).
