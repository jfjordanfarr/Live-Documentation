# Can you still press what you pointed at?

A different question from the [still-picture visit](../untold/README.md). Here a real pointer move reaches the right control while the camera is moving. Then the reader pauses for 176 ms before pressing, without moving the pointer again.

| What the reader did | Earlier reader | Revised reader |
| --- | --- | --- |
| Aim for the arrow beside Get 64 ms into the pullback. Press 176 ms later. | The arrow moved 145 px right and 50 px up. [PaymentService.cs opened at Internals](before/badge-open.jpg). | [PaymentQuery.cs opened](after/badge-open.jpg). |
| Aim for PaymentsContext.cs 400 ms into the pullback. Press 176 ms later. | The file name moved [out from under the pointer](before/name-wait.jpg). The reader stayed closed. | [PaymentsContext.cs opened](after/name-open.jpg). |
| Tab to the arrow 128 ms into the pullback. Wait 900 ms. | Focus stayed on the arrow, which [shrank from 17 px to 7 px](before/tab-wait.jpg). | The focused arrow [stayed in place](after/tab-wait.jpg). |
| Press A on the focused arrow with a simulated gamepad, then move focus into the reader. | PaymentQuery.cs opened, but the [arrow went behind the reader](before/pad.jpg). | The [arrow remains visible beside the reader](after/pad.jpg). |

The browser is offline at 1366 × 720 with the same 38-file estate scan. Playwright advances the page clock one frame at a time to the start of the automatic pullback. The times in the [earlier](before/targets.tsv) and [revised](after/targets.tsv) readings are measured on that clock. At the **open** step, the reader itself can cover the original coordinates or shift the map to make room. Use the **wait** step to compare the target before activation.

## Repeat

Use the [still-picture visit’s instructions](../untold/README.md#repeat) to create `estate.fpk`, `link.txt` and a read-only HTML copy. For the original comparison the earlier copy was `dist/Quiet/Lookup/Payments.html`. The same check can be repeated with a reader built at `63ea0b60d` and again after the repair.

```bash
TSX_TSCONFIG_PATH=./tsconfig.base.json node scripts/browser-lane.mjs --label approach --max-seconds 90 -- \
  node --import tsx "$study/approach.cjs" "$reader" "$out/link.txt" "$out/measured"
```

`$study` is this directory, `$reader` the chosen HTML file and `$out` the working directory from the still-picture visit.

The [browser regression](https://github.com/jfjordanfarr/Live-Documentation/blob/7fd5d4e01/tests/e2e/arrival-attention.spec.ts) also covers the simulated gamepad, leaving a control after Tab moved it into view, and two other wait settings. The earlier gamepad picture comes from the intermediate repair that already paused on focus.
