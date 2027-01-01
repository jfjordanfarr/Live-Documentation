# Which inside of a folder would somebody rather go into?

The owner asked on January 1 for somebody whose whole attention is on the shape of the 3D map: one more value for the layout to weigh, which makes it searchable and worth exploring, starting from the draw that caves have. A subagent did the reading, the measuring and a page to compare shapes on. Nothing in the product was changed for it.

**Short answer.** Today's inside lacks calm, and a closed cave does not bring it. When somebody has gone into a folder, 0.40 of what is drawn in the window belongs to that folder. If each folder is a wall around a clearing, open to where one comes from (a bowl), it is 0.95. Finding a file does not get better with any of the shapes tried. Most of the gain in seeing and reading needs no file to move: turn the view by up to 30 degrees on arrival, and let a name stand on any side of its ball.

![T3 Code's provider folder: today on the left, a bowl on the right](in-3.jpg)

The page for the owner is `dist/January-1/Cave/which-would-you-rather.html`: ripgrep and T3 Code's server, four shapes, twelve pairs in mixed order, "Which would you rather go into?" and then "Where would you look for X?". It names the shapes at the end; until then their names stay out of anything the owner reads. [weigh.mjs](lab/weigh.mjs) ranks them. In simulation, a dozen answers name the best of four in 77% of the cases (24% without them).

## What the sources support

| Finding | Evidence | Strength |
| --- | --- | --- |
| An open view draws people; shelter and mystery hardly do | [34 studies, 82 findings](https://link.springer.com/article/10.1186/s40410-016-0033-1): prospect confirmed in 53%, refuge in 22%, mystery neutral or negative in 75% | Mixed, in the authors' own words |
| Mystery pleases only where one already sees well | [Herzog and Bryce 2007](https://doi.org/10.1177/0013916506298796), 70 forest scenes (abstract only) | Weak: photographs of forests |
| Curves please but do not make people enter | [18 people](https://pmc.ncbi.nlm.nih.gov/articles/PMC3690611), P = 0.21 for entering | Small |
| In a game, landmarks drew more visitors than caves | [184 players](https://liacs.leidenuniv.nl/~plaata1/papers/_CHIPlay21__Shinobi_Valley.pdf): mountains 31 to 48%, two caves 29 and 25%. Caves were remembered; their entrances were perhaps too hidden | The closest test found |
| Being surrounded hurts memory for places | [36 people in VR](https://barrettens.github.io/files/Liu_2022_SpatialMemory.pdf): error 0.55 in a full circle, 0.37 flat; a half circle was no worse than flat, and was preferred | Good, but VR |
| Crowding slows finding | [Cockburn and McKenzie](https://www.cs.kent.edu/~jmaletic/cs63903/papers/Cockburn01.pdf): 4.1 s sparse, 8.4 s dense | Good |
| Gentle guidance beats free flight on a desktop | [35 people](https://www.cse.chalmers.se/~tsigas/papers/MotionConstraints-CHI08.pdf) | Fair |

For loops against dead ends only the craft of level designers turned up, and no controlled test. No statement by the makers of Subnautica about its caves could be verified.

## The shapes, measured (mean of six buildings)

Calm is the share of what is drawn in the window that belongs to the folder one is in. Seen and Named are the shares of its own things that stand in plain view, or whose name can be read, on arrival. Find is the fewest possible moves divided by the moves needed, for somebody who knows the path. Room is the largest empty ball inside, against the folder.

| | Calm | Seen | Named | Find | Room | Building, times as wide | A file, px |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| As today | 0.40 | 0.82 | 0.70 | 0.72 | 0.31 | 1.00 | 8.6 |
| Names on any side | 0.40 | 0.82 | 0.77 | 0.78 | 0.31 | 1.00 | 8.6 |
| Also turned up to 30° on arrival | 0.46 | 0.93 | 0.86 | 0.81 | 0.31 | 1.00 | 8.6 |
| A clearing, as one more force | 0.48 | 0.87 | 0.79 | 0.73 | 0.44 | 1.29 | 6.5 |
| Bowls where a folder holds 16 or more | 0.95 | 0.95 | 0.82 | 0.75 | 0.45 | 1.87 | 4.3 |
| Galleries with loops | 0.79 | 0.85 | 0.73 | 0.71 | 0.32 | 1.45 | 5.8 |
| Closed balls | 0.96 | 0.92 | 0.80 | 0.73 | 0.45 | 2.50 | 3.5 |

Every row after the first also has names on any side. Small folders are fine as they are; seeing and reading drop from about 20 things on. The product fades neighbours already, which the model does not count: with it, calm is about 0.6 today against 0.97 in a bowl.

- The measures were chosen by the same agent that made the shapes, and the turned row picks its view by the measure that scores it.
- The turn alone was tried in the product: eight folders showed 154 of their own names where they had shown 135 (the model said 15% more, it was 14%). Three folders of T3 Code showed almost none either way, for a reason nobody has found yet.
- Persistent homology finds a void in the closed ball (0.23) and none in the bowl (0.00). The shape that scores best is no cave to a topologist. What counts is what one sees.

## What bowls would cost

- Each file looks half as large from outside, so a changed file is harder to spot.
- With 2% new files, laid out from nothing, a file moves 0.20 of the radius, against 0.13 for today's layout laid out the same way. Today's product grows from the day before and moves 0.06; bowls cannot do that yet.
- They take two to four times as long to lay out.

Every part of a bowl would mean something: the wall is what the folder holds, the width of the clearing is how much, the mouth leads to its holder, and straight ahead stands what is used most. A gallery's passage is a use, but only two extra passages for each folder can be drawn and the rest would have to be announced. That a closed ball is closed says nothing about the code.

## The owner's answers, January 1, 16:04 UTC

Twelve pairs, of which seven were decided. Wins, ties and losses of each shape:

| | Chosen | Neither | Not chosen |
| --- | ---: | ---: | ---: |
| Bowls | 3 | 3 | 0 |
| Closed balls | 2 | 3 | 1 |
| Galleries | 2 | 2 | 2 |
| As today | 0 | 2 | 4 |

`weigh.mjs` puts bowls first in both projects. In their words, before they knew which was which: a bowl was the "nicely-resolved layout", today's heap "excessively bunched up" and "so globbed up and amalgomous that it's broderline incoherent", a closed ball "excessively loose/diffuse with small nodes drifting away", and in a gallery they saw "lots of stray hollow tubes of membrane/electron density that I don't know what to make of, going nowhere". They found six of the twelve files they were asked for; names of folders misled them more than shapes ("I had no effing idea 'cliproxyApi.ts' would be inside **Usage**!").

## Bowls in the product

[`arrange/bowl.ts`](../../../../../../../packages/explorer/src/client/scene/arrange/bowl.ts), since that evening. Three things differ from the trial:

- **Each day begins where the day before stood.** So a file moves about as little as in the heaps: on a day on which something moved, 0.032 of the building's radius in ripgrep (0.035 before), 0.014 in Requests (0.023), 0.011 in NVDA (0.016), 0.025 in SAMtools (0.014) ([`still.mts`](lab/still.mts)).
- **A folder with one thing that is nearly all of it is no wall.** In T3 Code's `web`, the one folder `src` with 2,344 of 2,390 files stood at a wall made for it, with a handful of small things on the other side, and the building seemed empty: what it held took up a third of its height. Now the small things stand round the large one.
- **Nothing stands at the far end of a wall by itself.** The skin had to reach there, which gave the same hollow tubes the owner had named.

**The price:** seen from outside, a ball is smaller against its building: 3.0% of the radius in ripgrep (3.6 before), 1.4% in NVDA (2.1), 1.8% in Requests (2.6).

The turn on arrival is in as well ("For sure!"). Closed balls, galleries, loops for their own sake, mystery as a value, and the clearing as a force are dropped.

Scripts and tables are in `lab/`; they read the layouts of packed maps and import the scene's own `grow.ts`.
