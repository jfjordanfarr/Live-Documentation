# The instruments, held against other makers'

_January 1, 2027. The owner listened to every instrument beside its recording and wrote down what they heard, one by one. A helper then measured eleven of them in second and third sets of recordings (CC0 and the like, [every source and its licence](sources.json)), so that a fault of one recording is no longer taken for the instrument. [How the instruments are made](../../../../../2026/12/2026-12-31/Research/instruments/README.md) is told on December 31._

**In short.** Wherever the owner heard something, there was something to be measured that we had not measured. The old test, how far forty bands of hearing lie apart, had called the kalimba and the plucked string good.

| What the owner heard | What it was | What changed |
| --- | --- | --- |
| Kalimba: "a tiny bit of fuzz on the attack that goes on just a little too long"; the tubular bell the same | In ours 1 to 3% of what stands beside the overtones at the stroke is tones, and the rest hiss. In real ones it is 70 to 97% tones: the box, the cap, the frame, tongues that answer. They last longer than our hiss did | Those short tones, at the same places whatever the note. The hiss is a click of 15 to 25 thousandths of a second with nothing over 6,000 Hz |
| Chimes: "white-noise fuzz in both" | The recording had it too. Of nineteen chimes of that maker, two of the three that were heard are the noisiest | Made after the clean ones, and the note comes softly, as a tube fills |
| Plucked, 82 Hz: "gives the impression of downsampling having been applied" | It ended at its fourteenth overtone, 1,150 Hz, as if all above had been cut away | As many overtones as fit under 8,000 Hz; the high ones die first; the body of the instrument answers at 98, 195 and 430 Hz |
| Plucked, 523 Hz: "odd fuzz at the peak of the attack"; 1,760 Hz: "a bit synth-ey" | No violin's box under the note, and it rang half as long again as any real one | The box's own tones, and a shorter ring |
| Xylophone recordings: "rather glassy for my taste" | Its third tone, 6.5 times the note, rang 0.22 to 0.3 s. Struck with rubber it is gone in 0.1 | Rubber mallets, and a dry ring |
| Trombone: missing "the gentle "mwah" formant entry -- very very subtle" | In a real one the overtones come in order, 30 to 90 thousandths of a second later for each 1,000 Hz. Ours came all at once | The tone opens after it is loud, as a mouth does that begins with an m |
| Horn: good, gather another | Its two players cancelled each other out after 250 thousandths of a second at 587 Hz; the lowest notes lacked their own pitch, in that maker's recordings only | The mean of three makers', two players that drift slowly |
| Marimba "pretty good all around"; glockenspiel, vibraphone | Others ring half as long in the bass; with plastic mallets a glockenspiel's own note stands out more | The mean of two or three makers' |
| Cellos and violins bowed: "Solid" | – | Left alone |

[What was measured of each](measured/).

**Nobody who made this can hear it.** `Listen.html` has ours as it was, ours as it is, and the recordings, at the same pitches.

## To do it again

`fetch.py` gets what may be got by a plain address, `modal.py` finds what stands beside the overtones, `tables.py` writes the means into [`timbres.ts`](../../../../../../../packages/explorer/src/client/scene/sound/timbres.ts). The recordings themselves are not kept here.
