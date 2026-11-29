# The Memory documents measured before they are condensed

This is a record of 2026-11-29. It is historical, not a current document. The owner asked that day that the Memory documents over the file tool's limit be condensed by the root, losslessly ([Turn 2 of the day's record](../../2026-11-29.1.record.md#turn-2)). These are the measurements taken before any file was touched, each by a script kept here and run from the repository's root. The method the condensing follows is [the rearrangement of November 18](../../../2026-11-18/Probes/memory-rearrangement/README.md).

## The limits, as the file tool stated them that day

A file asked for whole is refused above 256 KB. Any one read, whole or by lines, hands back at most 25,000 tokens. `owner.md` is 254,715 bytes and 88,534 tokens by the tool's own count, 2.9 bytes a token, so one read is about 70 KB of these documents. The four files took twenty-three reads.

## Sizes

| File | Bytes on 2026-11-29 | Bytes after the pass of 2026-11-19 | Lines |
| --- | --- | --- | --- |
| `direction.md` | 457,748 | 240,217 | 517 |
| `narrative.md` | 293,444 | 238,500 | 476 |
| `owner.md` | 254,715 | 167,214 | 462 |
| `ideas.md` | 114,536 | 92,451 | 200 |
| All four | 1,120,443 | 738,382 | |

The largest sections: in `direction.md`, Next 122,155 bytes, The 2D Local Map 88,853, The 3D Local Map 57,297, Open with the owner 37,866; in `owner.md`, How they work with an agent 139,786; in `narrative.md`, November 2026 88,037 and October 2026 57,088.

## What is the owner's words, and what stands in two files

`node quoted-and-shared.mjs`: quotations of 40 characters or more, paired within a line, code spans set aside.

| File | Quotations | Bytes quoted | Share of the file | Also word for word in another Memory file |
| --- | --- | --- | --- | --- |
| `owner.md` | 532 | 104,499 | 41.0% | 10,381 bytes in direction, 2,327 in the narrative, 1,020 in ideas |
| `direction.md` | 707 | 114,202 | 24.9% | 18,279 bytes in owner, 4,317 in the narrative, 2,166 in ideas |
| `narrative.md` | 649 | 70,087 | 23.9% | 12,185 bytes in owner, 8,324 in direction |
| `ideas.md` | 144 | 25,663 | 22.4% | 3,169 bytes in direction, 1,778 in owner |

Link targets take 53,456 bytes of `direction.md`, 35,136 of the narrative, 24,013 of `owner.md` and 10,045 of `ideas.md`.

**What this refutes.** Root expected that holding each quotation in one file only would be the large saving. It is not: about 18 KB of `direction.md` and 12 KB of the narrative. The quotations are not what grew.

## Where direction.md grew

`node next-and-open-quotations.mjs`: quotations of 12 characters or more in two sections, and where else each stands.

| Section | Bytes | Quotations | Bytes quoted | Found nowhere else in Memory |
| --- | --- | --- | --- | --- |
| Next | 122,154 | 130 | 16,089 | 72 quotations, 11,572 bytes |
| Open with the owner | 37,865 | 52 | 4,172 | 21 quotations, 2,176 bytes |

So about 106 KB of Next is root's own telling of work that has landed, day by day, under headings that say "kept for provenance until the next subject-rearrangement pass". The file's own rule, in its first paragraph, is that a finished item leaves Next with its lasting facts filed under its subject and that a day's telling is never appended. The 72 quotations that stand nowhere else sit mostly in three blocks (the showing at the owner's work, the owner's asks of November 18, their answers of November 21 on the road), each of which belongs under a subject and is moved there whole.
