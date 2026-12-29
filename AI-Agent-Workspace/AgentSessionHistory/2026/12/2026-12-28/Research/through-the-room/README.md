# Through the room (2026-12-28)

What was tried, measured and seen while making the way between the 2D plan and the World Map lead through the 3D room, and while finding out what a skin in 3D Flow should go round. The owner's words are in [the day's conversation](../../2026-12-28.1.md).

## Which form of skin

Two forms were left: a skin round the files of one folder, or skins on closed folders alone. Both were built into the page and taken along the whole way, in the payments sample (38 files) and in this repository (2,168 files), eight files held in Flow.

| | Round each folder | Closed folders alone |
| --- | --- | --- |
| At rest in the room | Says which files are neighbours in the tree; the more folders in one another, the more lines | The calmest picture: balls and lines |
| On the way from the plan | Every outline of the plan loosens, travels with its files and is the skin when they arrive | Every outline of the plan has to vanish; only balls and names travel, and nothing tells one group from another halfway |
| Meaning | The same as an outline in the plan | An outline in the plan and none in the room for the same open folder |

**Round each folder won, on the way and not at rest.** Halfway there is no card and no line yet to hold on to, and the outlines are what the eye follows. [Both, at the same moments](both-forms.jpg). [The whole way in the form that won](plan-to-room.jpg).

Four things had to change before it read well:

- The closed rest of a folder (*explorer/src · 47* beside eight of its files) belongs inside the folder's skin. Drawn beside it, one folder was two bodies in the room and one on the plan.
- A skin in a skin stands off only where there is one to leave room for, and is as thick round a wide closed folder as round a ball. Before that the outermost skin of this repository's picture was four times as wide as what it held.
- In Structure the same nesting hid the picture: four skins in one another round `packages/explorer/src/client`. There the spokes already say what is in what, so a skin goes round a folder's own files as before.
- With nothing held, this repository's files stand in groups that use one another and some 200 files stand loose round them. A folder's skin went round its loose files alone, straight through the groups that hold the rest of it, and said that this was the folder. Such a picture has no folder skins now.

## What the hand is on stays there

From the room the wheel leads into the ball under the pointer, which becomes its card. It ended under the pointer from the first, but on the way it swung off: in this repository's plan 272 pixels to the left and back. The plan lies on the floor of the room, and a card lies on another place of that floor than the one over which its ball stands. Now that one file stands still and everything else moves round it. The floor and the board go along for as long as there are cards on it, and get to where the room has them while the cards shrink to balls. [Into a ball, stop by stop](into-a-ball.jpg), the yellow ring being the pointer. The same holds for the held file when **2D** or **3D** is pressed.

Pressing one group among all of them kept it under the hand too, and left it as small as it had been: two things 100 pixels wide in an empty window. The camera now comes nearer round it, until what is left fills the window or something would leave it, and the same press again goes back as far.

## How hard a folder draws its own together

Files that use one another across folders pull a folder's skin into long bare tubes. So a folder draws its own together. How hard was measured, headlessly, on what the page itself eases: twelve pictures from each codebase, two, four and eight files held and what they are joined to. `0` is without it.

| Pull, a line's own being 1 | appleseed | blogengine | mojoportal | subtext | payments | this repository |
| --- | --- | --- | --- | --- | --- | --- |
| **Bare tube for each thing held**, against 0 | | | | | | |
| 0.5 | 0.91 | 0.89 | 0.80 | 0.86 | 0.94 | 0.92 |
| 1 | 0.88 | 0.87 | 0.77 | 0.84 | 0.93 | 0.90 |
| 4 | 0.90 | 0.85 | 0.75 | 0.82 | 0.92 | 0.89 |
| **Pairs of skins that run through each other** | | | | | | |
| 0 | 4 of 33 | 3 of 38 | 4 of 38 | 3 of 33 | 2 of 44 | 1 of 39 |
| 0.5 | 0 | 4 | 0 | 0 | 0 | 2 |
| **Length of a line** at 0.5, against 0 | 0.986 | 0.983 | 0.975 | 0.975 | 0.994 | 0.977 |
| **Steps until it rests** at 0.5, against 0 | 1.02 | 1.01 | 1.07 | 1.08 | 1.02 | 1.18 |

All 72 pictures came to rest at every pull. Half a line's pull does nearly all that eight times as much does, so it is a constant and no lever. The first form of it joined each two files of a folder by a spring, which took a minute for 300 steps of a picture with 1,290 loose files; now each is drawn to the folder's middle, which costs one pass over them.

The script and the lever it turned are in commit `795afca84` (`git show 795afca84:AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-28/Research/through-the-room/folder-pull.mts`).

## The wait before the turn

Until that evening the page copied every card in sight before the plan could turn, and turned the copies. Now the plan itself leans. From the notch that begins the turn to its first picture, in a headless browser on this machine:

| | Copies | The plan itself |
| --- | --- | --- |
| Payments, eight files held | 840 ms | 220 ms |
| This repository, eight files held | 3,130 ms | 680 ms |

What is left of it is drawing the finished room once and reading where the lines of the plan run.

## A glide in the room

Since a room holds its own building's files alone, it is smaller, so the board round it is drawn larger, and with it the soft shadows of the buildings. While the camera glided, one picture took 50 ms in the payments sample, 17 of them the night before. The shadows keep a hard edge while the board moves round a room, as they did already while it turned: 17 ms again.
