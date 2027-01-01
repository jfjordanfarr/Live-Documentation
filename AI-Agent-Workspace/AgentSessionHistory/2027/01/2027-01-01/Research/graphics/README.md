# How finely the scene is drawn, and what it waits for

_January 1, 2027. The owner asked for "good video game-like graphics settings so I can make certain perf tradeoffs", for the jagged edges to go, and for "reasonable upper limits". Everything here was measured on the owner's machine (20 processors, RTX 3090 through WSL) while other work ran on it, so a pace is a lower bound._

## Why strong machines drew coarse pictures

Until today the page asked what a picture **costs** the graphics card and drew fewer pixels when that was much. A card with little to do runs slowly to save power, and then takes twelve milliseconds for what it could do in two. So the strongest machines drew at half fineness, at leisure. Now it counts how **late** the pictures come. A picture is late after 24 ms, whatever the window can show in a second.

And it stayed coarse after one let go, because something in the scene always moved a little. The scene comes to rest now, and at rest it draws the same picture up to 64 times, each a part of a pixel aside, and shows their mean. That is why edges are smooth at rest on any machine, and dark walls have no bands.

![Left December 31, right January 1: ripgrep, at rest, both as the page chose by itself](before-after.jpg)

## The levels

| | Pixels | Edges | At rest | Glow | Glass mirrors | Specks and bubbles |
| --- | --- | --- | ---: | --- | --- | --- |
| Low | 60% each way | as they are | 8 | no | no | no |
| Medium | every one | 4 samples | 16 | no | no | yes |
| High | every one | 8 samples | 32 | yes | yes | yes |
| Ultra | four for one | 8 samples | 64 | yes | yes | yes |
| Automatic | as many as come in time | 8 | 32 | yes | yes | yes |

Without a graphics card, **Automatic** is Low with as many pixels as the processor can draw in time. Each thing can also be turned by itself. Under the buttons stand the pictures a second, what one costs and how large it is, so a trade is seen at once.

**The upper limit** is not the card. Ultra at 1600 by 900 costs 2 to 6 ms a picture there. On a large map the page's own thread is the limit: it goes over 15,700 files and 62,000 ties for every picture of T3 Code. Playing T3's history runs at some 28 pictures a second, and a change of day takes 250 to 380 ms where it took 450.

## What was added to the picture

A glow round what gives light, glass that mirrors the windows and walls around it, and a soft shade of every building on the ground. Each is off where it is not wanted.

## Opening

| | Before | After |
| --- | ---: | ---: |
| ripgrep, the scene stands | 3.2 s | 2.5 s |
| T3 Code, the scene stands | 8.7 s | 7.7 s |
| … its board in clear glass stands at the same places | – | 1.3 s and 4.9 s |
| Knowledge Center of T3 Code opens | 4.5 s | 0.55 s |
| First letter in the search of T3 Code | 2.2 s | 0.23 s |
| Another speed of the music on T3 Code | 5.9 s | at once |

What was there first until today was the World Map, with other places and sizes: two strangers took it for the finished map, and one turned it and lost the turn.

**A note of the owner's that holds for all of this:** "Speedups can be risky insofar as a speedup may produce something that is perceptibly-equal-quality to the agent but not to a human". Every entry above was compared picture against picture, old beside new, and none was taken that changes a picture at rest. The one that does change a picture is the soft shade, which is an addition.
