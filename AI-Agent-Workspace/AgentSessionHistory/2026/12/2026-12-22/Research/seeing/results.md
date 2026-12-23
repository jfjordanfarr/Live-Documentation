# Raw answers

What the looker (Claude Opus 5.6) wrote down before grading, against the truth. The [README](README.md) says what it means. Pictures were drawn by [draw.mjs](draw.mjs) and [motion.mjs](motion.mjs) and compared by [grade.mjs](grade.mjs). Drawing again gives new pictures with new answers; the original pictures were not kept, apart from the few beside this file.

Limits: the looker wrote the scripts, so it knew the kinds of fault that could occur. The second looks were taken knowing the first answer was wrong. The answers for the motion frames were settled before the strips were opened but saved to disk after three of the eight strips had been seen.

## Known-answer pictures

### First set, whole picture at 1440 by 900

| | Picture | Said | Truth | Difficulty |
| --- | --- | --- | --- | --- |
| right | trace-1 | MAPLE | MAPLE | 20 wires |
| right | trace-2 | RIVER | RIVER | 9 wires |
| right | trace-3 | DELTA | DELTA | 6 wires |
| right | trace-4 | GROVE | GROVE | 16 wires |
| right | trace-5 | ZINC | ZINC | 12 wires |
| right | names-1 | RefundService | RefundService | ends at a neighbour of the expected box |
| right | names-2 | RefundService | RefundService | ends where the name suggests |
| right | names-3 | RefundService | RefundService | ends at a neighbour of the expected box |
| right | cross-1 | 27 | 27 | 12 wires |
| right | cross-2 | 11 | 11 | 8 wires |
| right | cross-3 | 5 | 5 | 5 wires |
| right | cross-4 | 18 | 18 | 10 wires |
| right | cross-5 | 13 | 13 | 7 wires |
| right | moved-1 | knoll down | knoll down | 40 px |
| right | moved-2 | birch right | birch right | 16 px |
| right | moved-3 | willow up | willow up | 4 px |
| right | moved-4 | nothing | nothing | 0 px |
| right | moved-5 | fjord down | fjord down | 8 px |
| right | odd-1 | ocean off | ocean off | off 6 |
| right | odd-2 | ocean off | ocean off | off 3 |
| right | odd-3 | nothing | nothing | none 0 |
| right | odd-4 | yarrow dim | yarrow dim | dim 0.88 |
| right | odd-5 | flint dim | flint dim | dim 0.78 |
| right | odd-6 | flint off | flint off | off 4 |
| right | odd-7 | umber dim | umber dim | dim 0.94 |
| right | odd-8 | fjord off | fjord off | off 2 |
| right | cut-1 | retryPolicy, invoiceLedger, paymentQueue | invoiceLedger, paymentQueue, retryPolicy | 3 cut |
| right | cut-2 | supplierList, cartService | cartService, supplierList | 2 cut |
| right | cut-3 | none | none | 0 cut |
| right | cut-4 | batchRunner | batchRunner | 1 cut |
| right | busy-1 | 75 | 75 | hue |
| right | busy-2 | 60 | 60 | square |
| right | busy-3 | 19 | 19 | ring |
| right | busy-4 | 67 | 67 | larger |
| right | short-1 | GROVE | GROVE | 8 px |
| right | short-2 | BASIL | BASIL | 14 px |
| right | short-3 | none | none | 0 px |
| right | short-4 | GROVE | GROVE | 4 px |

### The same crossings, counted at a glance

| | Picture | Said | Truth | Difficulty |
| --- | --- | --- | --- | --- |
| WRONG | cross-1 | 24 | 27 | 12 wires |
| WRONG | cross-2 | 12 | 11 | 8 wires |
| right | cross-3 | 5 | 5 | 5 wires |
| WRONG | cross-4 | 19 | 18 | 10 wires |
| WRONG | cross-5 | 12 | 13 | 7 wires |

### Harder set

| | Picture | Said | Truth | Difficulty |
| --- | --- | --- | --- | --- |
| right | trace-1 | DATEFORMAT | DATEFORMAT | 28 wires |
| right | trace-2 | CEDAR | CEDAR | 28 wires |
| right | trace-3 | HELPCENTER | HELPCENTER | 40 wires |
| right | trace-4 | RETRYPOLICY | RETRYPOLICY | 40 wires |
| WRONG | channel-1 | DUNE | FLINT | 18 wires through one channel |
| right | channel-2 | EMBER | EMBER | 10 wires through one channel |
| WRONG | channel-3 | PEARL | LARCH | 14 wires through one channel |
| right | cross-1 | 151 | 151 | 24 wires |
| right | cross-2 | 61 | 61 | 18 wires |
| right | tiny-1 | fjord up | fjord up | 2 px |
| right | tiny-2 | delta right | delta right | 1 px |
| right | plate-3 | nothing | nothing | 0 px, shown at half size |
| WRONG | plate-4 | nothing | umber right | 8 px, shown at half size |
| right | plate-5 | north left | north left | 16 px, shown at half size |
| right | plate-6 | zinc down | zinc down | 4 px, shown at half size |
| right | odd-1 | nothing | nothing | none 0 |
| right | odd-2 | delta off | delta off | off 1 |
| right | odd-3 | batchRunner off | batchRunner off | off 1 |
| WRONG | odd-4 | nothing | vista dim | dim 0.97 |
| right | large-1 | helpCenter57 dim | helpCenter57.ts dim | dim 0.88 at 3400 by 1500 |
| right | large-2 | helpCenter69 short | helpCenter69.ts short | short 8 at 3400 by 1500 |
| right | large-3 | returnLabel127 cut | returnLabel127.ts cut | cut 0.8 at 3400 by 1500 |
| right | scene-1 | twin:invoiceLedger | twin:invoiceLedger.ts | 1 faults |
| right | scene-2 | overflow:shippingRates | overflow:shippingRates.ts | 1 faults |
| right | scene-3 | none | none | 0 faults |
| right | scene-4 | corner:supplierList | corner:supplierList.ts | 1 faults |
| right | scene-5 | uneven:auditTrail | uneven:auditTrail.ts | 1 faults |
| right | scene-6 | label:billing,overname:retryPolicy | label:billing, overname:retryPolicy.ts | 2 faults |
| right | scene-7 | gap:errorMapper,folder-end:pdfExport | folder-end:pdfExport.ts, gap:errorMapper.ts | 2 faults |
| right | scene-8 | none | none | 0 faults |

### Its crossings, counted at a glance

| | Picture | Said | Truth | Difficulty |
| --- | --- | --- | --- | --- |
| WRONG | cross-1 | 90 | 151 | 24 wires |
| WRONG | cross-2 | 45 | 61 | 18 wires |

### Misses looked at again: enlarged (or, for plate-4, at full size one after the other)

| | Picture | Said | Truth | Difficulty |
| --- | --- | --- | --- | --- |
| right | channel-1 | FLINT | FLINT | 18 wires through one channel |
| right | channel-3 | LARCH | LARCH | 14 wires through one channel |
| right | plate-4 | umber right | umber right | 8 px, shown at half size |
| WRONG | odd-4 | nothing | vista dim | dim 0.97 |

### Misses looked at again: contrast stretched (or, for plate-4, a difference picture)

| | Picture | Said | Truth | Difficulty |
| --- | --- | --- | --- | --- |
| right | odd-4 | vista dim | vista dim | dim 0.97 |
| right | plate-4 | umber right | umber right | 8 px, shown at half size |

### Third set, only the kinds that had failed

| | Picture | Said | Truth | Difficulty |
| --- | --- | --- | --- | --- |
| right | channel-1 | HERON | HERON | 18 wires through one channel |
| right | channel-2 | BASIL | BASIL | 10 wires through one channel |
| right | channel-3 | GORSE | GORSE | 14 wires through one channel |
| right | plate-3 | iris down | iris down | 4 px, shown at half size |
| right | plate-4 | nothing | nothing | 0 px, shown at half size |
| right | plate-5 | hazel down | hazel down | 8 px, shown at half size |
| right | plate-6 | zinc up | zinc up | 16 px, shown at half size |
| right | odd-1 | jetty off | jetty off | off 1 |
| WRONG | odd-2 | nothing | river dim | dim 0.97 |
| right | odd-3 | auditTrail off | auditTrail off | off 1 |
| right | odd-4 | nothing | nothing | none 0 |

### Its miss with contrast stretched

| | Picture | Said | Truth | Difficulty |
| --- | --- | --- | --- | --- |
| right | odd-2 | river dim | river dim | dim 0.97 |

### Motion, 24 frames side by side

| | Picture | Said | Truth | Difficulty |
| --- | --- | --- | --- | --- |
| right | motion-1 | back 12 | back 12 | 24 frames |
| right | motion-2 | none | none | 24 frames |
| right | motion-3 | none | none | 24 frames |
| right | motion-4 | dip 8 | dip 8 | 24 frames |
| right | motion-5 | back 17 | back 17 | 24 frames |
| right | motion-6 | stall 14 | stall 14 | 24 frames |
| right | motion-7 | stall 14 | stall 14 | 24 frames |
| right | motion-8 | stall 11 | stall 11 | 24 frames |

### Motion, one row of pixels per frame, stacked

| | Picture | Said | Truth | Difficulty |
| --- | --- | --- | --- | --- |
| right | motion-1 | back 12 | back 12 | 24 frames |
| right | motion-2 | none | none | 24 frames |
| right | motion-3 | none | none | 24 frames |
| right | motion-4 | dip 8 | dip 8 | 24 frames |
| right | motion-5 | back 17 | back 17 | 24 frames |
| right | motion-6 | stall 14 | stall 14 | 24 frames |
| right | motion-7 | stall 14 | stall 14 | 24 frames |
| right | motion-8 | stall 11 | stall 11 | 24 frames |

Blurring the faint picture (odd-4) and enlarging it twice over showed nothing.

## The owner's own pictures

Nineteen pictures the owner had sent were copied under neutral names. The looker wrote up to three faults for each, then opened the owner's words. Five were set aside: two were not the product, two carried only a confirmation, one carried no verdict. "Said" gives the note nearest to the owner's words, not every note. The looker did its own grading, and earlier word searches of the archive may have shown it some of these words.

| | Picture | Said before reading | The owner |
| --- | --- | --- | --- |
| same | [01-history-step-515-sent-with-compact](../../../../11/2026-11-18/Screenshots/owner-turn-24/01-history-step-515-sent-with-compact.png) | Everything dark and faded; the chosen file barely stands out and its links cannot be seen. | scrubbing "wouldn't highlight the pinned note (or wouldn't un-dim it)" ([record](../../../../11/2026-11-18/2026-11-18.1.record.md#L3630)) |
| same | [01-2d-folder-grid-two-glows](../../../../11/2026-11-27/Screenshots/owner-turn-3/01-2d-folder-grid-two-glows.png) | Purple and green halos blend; the card's glow is split in two colours and muddy. | "I'm not 100% sure I love the green-to-purple or purple-to-green card backing" ([record](../../../../11/2026-11-27/2026-11-27.1.record.md#L201)) |
| same | [01-tests-e2e-star](../../../../12/2026-12-02/Screenshots/owner-turn-5/01-tests-e2e-star.png) | tests/e2e bursts into a big star of loose dots, louder than its worth. | "the `tests/e2e` directory star is just _all_ connector lines" ([record](../../../../12/2026-12-02/2026-12-02.1.record.md#L552)) |
| same | [turn-8-lines-meeting-at-nothing](../../../../10/2026-10-17/2026-10-17.1.images/turn-8-lines-meeting-at-nothing.png) | Many wires end in empty space; whole fans of lines with no dot at the end. | "stray edges pointing nowhere in several places" ([record](../../../../10/2026-10-17/2026-10-17.1.record.md#L536)) |
| same | [payment-service-backward](../../../../11/2026-11-04/2026-11-04.1.images/payment-service-backward.png) | The lit wire loops round out of the wrong side of the card, over the name PaymentService. | "PaymentService loops backwards." ([record](../../../../11/2026-11-04/2026-11-04.1.record.md#L349)) |
| same | [branch-renderer-pinned-pointer-on-BranchStage](../../../../11/2026-11-15/2026-11-15.1.images/branch-renderer-pinned-pointer-on-BranchStage.png) | The lit wire hooks out at the wrong side, doubles back, and runs over two cards that have nothing to do with it. | "a tremendous number of backwards-reaching connector wires" ([record](../../../../11/2026-11-15/2026-11-15.1.record.md#L31)) |
| same | [2d-pinned-json-card-a-column-of-unconnected-rows](../../../../11/2026-11-23/2026-11-23.1.images/2d-pinned-json-card-a-column-of-unconnected-rows.png) | Dozens of near-identical rows with no wires that should be folded. | "symbols which have no reference to anything else ... I'm looking at this powershell module here going "holy moly"" ([record](../../../../11/2026-11-23/2026-11-23.1.record.md#L570)) |
| part | [turn-7-01-relaxed](../../../../10/2026-10-13/2026-10-13.1.images/turn-7-01-relaxed.png) | The outer wires make a wide detour round the middle card. (Did not see that the three cards could share a top edge.) | "this one is really cool", then: would it be better "aligning all 3 nodes at the top"? Later allowed that this might not be better. ([record](../../../../10/2026-10-13/2026-10-13.1.record.md#L791)) |
| part | [still-picture-grow-card-far-out](../../../../11/2026-11-05/2026-11-05.1.images/still-picture-grow-card-far-out.png) | The whole is unreadably small. (Did not see that text which should have grown had not.) | "None of the fonts grew at all." ([record](../../../../11/2026-11-05/2026-11-05.1.record.md#L444)) |
| missed | [01-2d-cells-under-history](../../../../11/2026-11-18/Screenshots/owner-turn-20/01-2d-cells-under-history.png) | A thick bundle of wires; a card cut off by the sidebar. | "The cells are delightful!" and a wish that the camera followed ([record](../../../../11/2026-11-18/2026-11-18.1.record.md#L2791)) |
| missed | [01-palette-moonlit-ink-show-tests-off](../../../../11/2026-11-27/Screenshots/owner-turn-10/01-palette-moonlit-ink-show-tests-off.png) | The wire ends at a folder, so the file is unknown; a bright scroll track. | "Looks kickass"; the complaint was about what hovering and clicking did ([record](../../../../11/2026-11-27/2026-11-27.1.record.md#L1093)) |
| missed | [01-unpoppable-bubble](../../../../12/2026-12-02/Screenshots/owner-turn-4/01-unpoppable-bubble.png) | Everything but the hovered group is very dark; a link ends at nothing visible. | "An un-poppable steel bubble!" (it did not open when pressed) ([record](../../../../12/2026-12-02/2026-12-02.1.record.md#L515)) |
| missed | [01-moonlit-ink-rings-trial](../../../../11/2026-11-27/Screenshots/owner-turn-8/01-moonlit-ink-rings-trial.png) | The double rings are heavy and nearly touch. | preferred the rings trial ([record](../../../../11/2026-11-27/2026-11-27.1.record.md#L793)) |
| missed | [turn-11-t3-direct-galaxy](../../../../10/2026-10-29/2026-10-29.1.images/turn-11-t3-direct-galaxy.png) | A white-blue fog with no structure or names readable. | found it tantalizing, and wanted it navigable ([record](../../../../10/2026-10-29/2026-10-29.1.record.md#L581)) |
