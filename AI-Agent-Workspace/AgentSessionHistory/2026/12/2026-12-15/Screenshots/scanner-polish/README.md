# First-Visit Scanner Polish — Keeper Stills (`2026-12-15`)

Compact JPEG keeper stills from Round 2 of the single-file browser scanning page (`dist/scanner/live-documentation-scanner.html`), accompanying the local `.webm` walkthrough (`dist/Walkthroughs/scanner-polish/round2/scanner-polish.webm`, gitignored).

All screens passed `tests/e2e/design-audit.ts` with `0` text overlaps and `0` truncations.

## 1. Welcome Screen (Trust Moments #2 & #3)

Calm local-first statement paired with the single-line browser `"Upload"` permission priming note (`text-wrap: balance`, zero one-word widows).

![Welcome screen with local-first trust box and calm Upload permission note](01-welcome.jpg)

## 2. Leave-Out Screen: Zero-Shift Bottom Banner & Keyboard Focus Preservation

`#scanner-found` sits below `.scanner-columns` (`0 px` top-row shift across all three columns `[66, 66, 66] → [66, 66, 66]`), `Left Out` row counts and remove controls align cleanly to the right gutter, and pressing `Enter` on `Portal`'s `Leave out` button moves focus smoothly to `Contracts` instead of dropping to `document.body`.

![Leave-Out screen with zero-shift bottom banner and keyboard focus ring on Contracts](02-leave-out-focus-and-banner.jpg)

## 3. Save Copy Dialog (Trust Moment #4)

Explicitly states `"never source code bodies"` (backed by `tests/e2e/scanner-page.spec.ts` proving implementation code lines are absent from both `.fpk` and Filled HTML).

![Save Copy modal showing Trust Moment 4 and all five export formats](03-save-copy-trust.jpg)

## 4. Opening a Saved Scan (Trust Moments #1 & #5)

Unpacking a real `804 KB` `.fpk` scan displays `"Opening saved scan on your machine…"` and states that no source files are read and nothing inside the file runs.

![Opening saved scan progress screen stating pure-data local unpacking](04-opening-saved-scan.jpg)

## 5. Narrow Viewport (`760×800`) Leave-Out

Natural column sizing inside scrollable `.scanner-columns` keeps the `Your List` textarea (`120 px` min-height) and `"Names match without case"` unclipped while pinning the `.gitignore` notice banner cleanly above the trust footer.

![Narrow 760x800 Leave-Out layout with unclipped textarea and pinned bottom banner](05-narrow-760-leave-out.jpg)
