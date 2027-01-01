# A tune that somebody commits

_January 1, 2027. The owner: "I'm curious if you could produce a set of commits which reproduce patterns or melodies or motifs deterministically as a means of testing such a process?" They had sent a transcription of a well-known intro, a run of six notes in which one comes back between the others._

**It works.** A repository of eight files, six of which are changed in turn, one change for each note, 225 commits in fifteen days. Scanned, its history read, packed and exported like any other repository, its song has 224 notes, all in their order and on one grid, and **209 of them are the tune's own pitches**.

- **The other 15:** the lowest file lands on another note, fourteen times, and the last note of all goes to a tone of rest, as every phrase's last note does.
- **What chooses the pitches are the sizes of the files.** A larger file is lower, and the tuning settles the rest by who changes with whom. `lab/find2.mts` searches for eight sizes that settle on the notes that are wanted. It found none that give the lowest as well.
- **The tune lies wholly in the scale and on the home note with which our desk begins.** That is luck.
- **At our own settings it swings.** Every second pulse falls late, which the tune does not do. With the swing at nothing, the pace at 1.82 and three times the notes at once it runs as straight and as fast as it was written, 208 of 224.

**What it taught.** Before today's changes this would have failed: changes that share a place on the calendar were told as a heap, in the order of loudness and not in the order they were made. Now notes that several changes have in one place are told in the order of the changes.

**What stays as a test.** The melody is somebody's work, so neither its notes nor its recording are in this repository. [`form.test.ts`](../../../../../../../packages/explorer/src/client/scene/sound/form.test.ts) commits the "Ode to Joy" instead and asks for it note for note.

## To do it again

`lab/run.sh <tune> <times> <low> <high> <sizes of the files>` with a `<tune>.json` of `{"up": octaves, "perDay": notes in a day, "notes": ["C4", …]}`; `score.mjs` counts. Paths are those of that day's scratch folder.
