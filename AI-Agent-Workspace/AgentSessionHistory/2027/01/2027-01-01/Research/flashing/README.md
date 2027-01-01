# Does the playback flash more than people can bear?

Some people have seizures from light that flashes. WCAG 2.3.1 allows at most three flashes in any one second, unless what flashes is small: less than a quarter of any piece of 341 by 256 points. Our own list had said "not tested; at risk" since November 18.

[flash.mjs](flash.mjs) plays a history in the scene on a page of 1024 by 768 points and reads the picture each time the browser draws. A flash is counted as WCAG defines it: two changes against each other, each of a tenth of the largest brightness or more, where the darker side is below 0.8. It reports the worst second in the worst piece.

| Map, fastest calendar | Where | Board | Pictures a second | Flashes at the worst point | Share of the worst piece with more than three |
| --- | --- | --- | --- | --- | --- |
| T3 Code, Months | before the board | light | 25 | 10 | 1.1% |
| T3 Code, Months | before the board | dark | 25 | 5 | 0.1% |
| T3 Code, Months | in `apps/web` | dark | 17 | 2 | none |
| ripgrep, Years | in `crates/core` | light | 40 | 6 | 0.2% |
| ripgrep, Years | before the board | dark | 41 | 3 | 0.1% |
| NVDA, Years | in `source` | dark | 35 | 7 | 0.2% |

The limit is 25%. A flicker of five a second that was planted in the same pictures was found (87%), and one of two a second was not, as it should be.

**What this does not cover.** Forty-five seconds of three histories, and not all of any. The names and numbers over the picture. Saturated red, which WCAG counts apart; nothing that plays is red. The older playback in the World Map, the plan and the 3D map.

    node flash.mjs <map.html> [Years|Months|Weeks] [night] [seconds] [where]
    PLANT=5 node flash.mjs …      plants a flicker of five a second, which has to be found
