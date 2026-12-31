# What a system stood on, day by day

_December 31, 2026. The owner: "I want to be able to see which dependencies we added and dropped over time, and see the resultant lengthening/shortening/changing of the roots beneath the 3D world map primitive and see the lighting/dimming of more/fewer dependency "tube worms" popping into the aquatic floor of the 3D local map."_

![The floor of T3 Code's web app on four days of 2026](floor.jpg)

The floor of T3 Code's `web` on March 1, May 15, August 23 and December 31. Each stem is a package that `apps/web/package.json` asks for, and the more files name it the higher it reaches. 28 packages, then 47, 56 and 86. On the first of these days `effect` had just come, to three of the systems; ten months later eleven ask for it, and 4,274 files name it.

## Where the facts come from

| Fact | Source | Known since |
| --- | --- | --- |
| What a system asks for, on each day | The dependency lines of its manifests, which every history has held since November | Nothing new was read |
| Which files use a package | The names those files write, held to the package names of that day | Until today only names of npm's form were found: Go, C# and Java packages all stood there as if no file used them |
| What comes along with it | The lock file beside the manifest, as git stored it at that change | Until today no published map had any: the reader was there and nobody handed it a file. Every root was one step deep |

Lock files of npm (both forms), pnpm, bun, Cargo and uv are read. T3 Code went from bun to pnpm in June, and its roots go through that without a break.

## In numbers

- **T3 Code:** 371 packages in its lock file on the first day, 1,537 on the last day of bun, 2,673 today, and 301 of those are asked for by one of its 60 folders. 48 weeks of it for twelve systems add 0.8 MB to a scene of 18.
- **Packages come and go rarely, and unlike from project to project** (`inspect --packages`): on 41 of 49 weeks in T3 Code, 13 of 246 months in NVDA, 3 of 179 in Requests. In Commons Lang a new version of one was asked for on 110 of 290 months, and something came or left on 19.
- **To another day of T3 Code** takes 0.2 to 0.6 seconds on this machine, of which the roots are about 0.1.

## What was decided on the way

- **A package has one place for all days.** What moves is then what changed. At first each was put where it hangs today, and on a day on which something else had brought it, its root ran flat across the whole floor. Now it is told from whoever brings it: beside that one, whoever it is.
- **Two versions of one package** are two roots, and each keeps its place while its version goes up.
- **A day without a lock file** shows what is asked for with open ends, and nothing below.
- **A name says nothing of its package** where the two differ, as `wx` for wxPython. Then the package stands there as one that no file names, which is what is known.

## On the same afternoon: turned round for nothing

The owner had noticed "excessive turns on following connections across systems, and big turn unwindings when clicking" the board's name. Both were real, and had two causes.

- **A direction was a number that only grew.** Whoever had gone three times round a building was unwound by three turns on the way home. A flight now turns by the shorter way: 49 degrees where it had been 1,080 more.
- **On a wire one looked into each of its bends.** A wire leaves its wall and meets the other at right angles and bends in both rooms. Measured on all 34 rides of Online Boutique and the 16 of T3 Code:

| One looks | Turned on the way, mean | worst |
| --- | --- | --- |
| along the wire, 40 units behind (as it was) | 191° and 151° | 353° and 251° |
| the same, drawn together over a tenth of the way | 175° and 141° | 331° and 250° |
| from 40 behind to 160 ahead | 48° and 41° | 123° and 84° |
| **to where the wire leads** (as it is) | **34° and 22°** | **92° and 49°** |

![From the frontend to the checkout: out of one room, across, and in by the window](ride.jpg)
