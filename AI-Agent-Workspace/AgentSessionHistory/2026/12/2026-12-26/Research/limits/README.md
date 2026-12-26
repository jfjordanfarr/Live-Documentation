# How large a thing the software can handle

The owner on December 26: "we do need to know the practical outer extents … of what our software can reasonably handle. There is no reason we can't know both." An independent reader measured it that day, on the product of December 24, in a window of 1440 by 900 on the owner's own machine: 20 threads, an RTX 3090 for the 3D map. The page and the 2D maps are painted by the processor there. Numbers are the middle of three runs; those with ¹ are one run.

| | Comfortable | Slow | Too much |
| --- | --- | --- | --- |
| **Scan** at the command line | 2,700 files in 21 s, a second time in 9 | 3,965 in 60 s; 10,854 in 107 s and 1 GB of memory | not found: 45,247 files finished in 692 s on December 23, in the proof on real repositories |
| **Open a saved page** | 10,854 files in 3.4 s | 45,247 in 10 s | not found |
| **World Map** | 50 systems, 43 of them named | 200, a third of them named, names over neighbours | [500](board-500-systems.jpg): no system named, turning the wheel stalls for up to 5 s |
| **2D, files held** | 3 files in 2.7 s, names at 9.5 px with the whole of it in the window | 6 in 3.4 to 4.4 s, names at 5.6 px | [12](twelve-files-held.jpg) in 10.7 s, names at 2.7 px; 20 in 25 s |
| **2D, the most used file** | 626 files use it: 3.9 s, 11 cards | | not found |
| **3D, folders closed** ¹ | 2,136 files, 5 s until it answers | 45,247 files, 12 s | not found; [10,854 read at a glance](10854-files-in-closed-folders.jpg) |
| **3D, files loose** ¹ | 142 files, 5 s | 421 to 1,174: 13 to 21 s until it answers, over 80 until it rests | [1,400](1400-loose-files.jpg): a white ball of lines; 7,781 stopped answering the mouse |
| **A copy to hand over** | 10,854 files, 6.3 MB | 45,247 files, 17.3 MB | not found |
| **One path** at the command line | 10,854 files, 1.7 s | 45,247 files, 7 s | not found |

## What a person meets first

1. **Six to twelve files held in 2D.** The picture gives out before the clock does: every file brings its neighbours, and with the whole map in the window its names are too small at six. The wait is one unbroken piece of work, 2.8 s at six files and 9 s at twelve, in which the page does not answer.
2. **A folder of more than about 400 files opened loose in 3D.** Closed folders avoid it at every size tried.
3. **The scan, from about 4,000 files.** It uses about one core of twenty. The number of files says little: 8,810 files of Bitwarden take twice as long as 10,854 of DNN Platform. Why was not found.
4. **A board of [200 systems](board-200-systems.jpg).** At 50 all is well. Nothing between was tried.

So size is no trouble for opening, handing over, finding a path or seeing folders. It is trouble where many single things stand in one picture, in 2D, in 3D and on the board alike.

## Not known

- **A weak machine.** Everything above is a strong one. Without the graphics card, 133 loose files took 32 s until 3D answered, against 5 with it (one run).
- **The scan inside the page**, and paths asked in the page.
- **Real boards.** Those measured were made for it: small services in twelve regions, joined in chains.
- The 3D runs at 421 files shared the machine with other work and may read high.

Older records that no longer hold: a hub file pinned in 2D froze the page for 247 s on December 3 and takes 3.3 s now. The measuring scripts were written for the day and are not kept.
