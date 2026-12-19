# Returning to your own display settings

[The request](../../../2026-12-18/2026-12-18.1.record.md#turn-13-2026-12-18t164619z) was for a quiet indication of an override and a quick way back. The test is whether a recipient can still answer the sender’s question after doing so.

## Reproduce

Serve the built Explorer on loopback. Using the same scan as the site, make the code from the checkout.

```sh
npm run -s live-documentation:link -- --open packages/explorer/src/client --layout structure --connections hidden --tests hidden --view-code
```

The sender wants just the client folder open in Structure, tests hidden and ordinary resting wires hidden. In a second profile, set the following local choices first. The precise saved value under `live-docs-explorer:ui:v2` was

```json
{"version":2,"filters":{"showDocs":false},"showDescriptions":false,"showConnections":{"2d-structure":true},"tuning":{"localMap":{"columnGap":140}}}
```

Open the site with `?s=` followed by the code after `ld:`. Work with the pointer only. At 1366 × 768, the planned targets were Share view (1262, 24), Use my settings (1188, 135), Back (31, 24), Forward (61, 24). Each press lasted 95 ms after a 350 ms rest. On the 390 × 844 layout, a first guess at (287, 23) opened Knowledge Center. Share is on the row beside the destination field at (268, 134).

## Observations

On the first working build, the folder stayed open and the display returned to the personal choices. Back and Forward exchanged the two displays. History grew by one entry. The saved JSON remained byte-for-byte identical. The 11.24 s VP8 recording played to the end with zero dropped frames and was sampled at 47 moments. Restoring all four groups changes the spacing and the file population together. The wires briefly cross moving cards while they settle. The result with connections on is dense even at reading scale.

The [browser regressions](../../../../../../../tests/e2e/link-settings-not-saved.spec.ts) also open a code on a pinned board with storage denied. [Sharing tests](../../../../../../../tests/e2e/share-view-code.spec.ts) exercise the standalone file and the layout of the dialog at phone widths.

## Final run

[Desktop Share](share.jpg) · [Personal settings restored](restored.jpg) · [Phone Share](mobile.jpg) · [First miss on the phone](mobile-first-miss.jpg)

The desktop recording lasted 10.4 s. Playback reported 259 frame callbacks and no dropped frames. I inspected 44 samples including the switch at 5 s and its return at 9 s. The same transient crossing remains. On the phone, pressing **Use my settings** at (278, 270) returned the count from 1,413 to 2,030 shown, with the same folder open. Both profiles retained their original preferences. The ring visible over the page marks the pointer in the recording. All 14 sharing and settings checks passed.
