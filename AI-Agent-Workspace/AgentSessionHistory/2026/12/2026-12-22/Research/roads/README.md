# Wires as roads, on one measure: a trial for the owner's eye

Two of the owner's ideas from the evening of December 22, drawn on the real program and compared with it. Nothing here is in the product. [roads.patch](roads.patch) applies to the commit that brings this folder.

- **Roads.** "stack these wires which are making guitar string regions and ensure that there is a linear relationship between traveling wire thickness and the number of wires that are included in its collapsed-to-zero-gap-between bundle"
- **One measure.** "if we were to settle on a y-based quantua, I suspect it or some simple fractional "harmonic" of it, could be used to decide the height of every symbol pin on a card"

Both are in [the day's transcript](../../2026-12-22.1.md).

## What was drawn

Lines that share a lane lie side by side with no gap, and the band widens and narrows about its middle. A line's width counts the connections it stands for, on one scale for the whole picture. Rows, titles, card heights and the gaps between cards all sit on one unit of 24 px, the height a row already had. One neighbour on each side stands level with the held file, so its line runs straight.

![Today on the left, the trial on the right: one file held, the same with every connection shown, and three busy files held](today-beside-roads.png)

![Three busy files with every connection shown: today, and the trial](three-pins-every-connection.png)

[Film of presses on the trial](presses-on-roads.webm). To try it: `dist/December-22-Evening/Start.html`, on the machine that made it.

## What our eye said

This is the judgement of the two agents, from still pictures. [The owner disagreed](#what-the-owners-eye-says).

- **One file held: clearly better.** Which neighbour matters most is read at a glance, where today it is worked out. The thick lines crowd into a knot at the held file's title.
- **Three busy files: better.** The strings on the right become one trunk with branches. With every connection shown the gain is larger still.
- **One file, every connection shown: a little better.** Calmer, but lines still cross beside the right-hand column.
- **Whole-unit slots**, a third form in which each card stands in the middle of a slot a whole number of units tall, only made the picture smaller. [The three forms](three-forms.png). Set aside.

| | Today | Roads | Roads on one unit | With slots |
| --- | ---: | ---: | ---: | ---: |
| One file held: lines exactly level, of 9 | 0 | 0 | 2 | 2 |
| Three held: lines exactly level, of 26 | 0 | 0 | 5 | 4 |
| One held, every connection: separate level strands | 3 | 2 | 2 | 2 |

## What it costs, and why it is not in the product yet

1. **Print gets worse.** The printed sheet draws every line at one width, and the ends, now closer together, [pile up](print-as-the-trial-leaves-it.png). This has to be mended first.
2. **A pressed name moves.** Opening `PathHop` slides it up 30 px, where today it does not move at all. That spends some of the continuity the owner asked for on December 22.
3. **One very busy file thins all the others.** With `storedForm.ts` held, most other lines fall to the thinnest width, 1.6 px, and there width no longer says number.
4. **The same line gets thinner when every connection is shown**, since the scale belongs to the picture.

No browser test has been run on the patch, and light themes, other palettes and paths were not looked at. The client's unit tests pass with it.

## What the owner's eye says

[December 23](../../2026-12-22.1.md#owner--2026-12-23-0122-utc), asked whether the thickness is what they meant:

> Yes but we've got a long way to go before it's better than the prior best. I think that the collapsing has been overaggressive and has led to it being a fair bit more difficult for me to understand what's happening as I follow a connection. I think it's possible that overabstraction is causing less real estate usage but substantially more cognitive load overall, in a way which hasn't yet netted out in the roads' favor even though it plausibly is a better layout _system_ when tuned properly against the other melange of competing objectives to maximize for optimal layout.

We asked what can be read at a glance. The owner did what a person does with a wire: followed it. At rest, a line that has joined a road can no longer be told from the others in it, and nothing in our table measured that.

## Recommendation

Do not land this form. Until December 23 this page recommended building it after two mends.

Begin the next trial from following one connection, row to row, and let lines join only as far as that survives. [The next steps](../../../../../../Memory/direction.md#ranked-next-work).
