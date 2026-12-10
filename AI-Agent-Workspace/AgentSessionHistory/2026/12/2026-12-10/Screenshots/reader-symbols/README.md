# Reader Public Symbols & 2D Card Truncation Affordance Verification (2026-12-10)

Archived verification screenshots captured from the combined integrated build (Reader full `Public Symbols` + `Re-Exports` + Option 1 2D card truncation doors + MDMD retirement onto `docs/` and `.live-documentation/`):

- **`01-view-code-card-and-drawer.jpg`**: `packages/explorer/src/client/persistence/view-code.ts` on the 2D Local Map (`Graphite Vivid`, `1280×720`) beside the 360 px side drawer showing the `24 px` right gutter + quiet borderless `↗` on truncated 2D slots (absent on non-truncated `VIEW_CODE_PREFIX`) and full scrollable `Public Symbols` entries (`const · L13`, `interface · L26`, collapsible `Jump to symbol · 13`).
- **`02-view-code-dialog-symbol.jpg`**: `view-code.ts` opened in the reading dialog focused on `parseHashParams` (`.is-inspected` left-accent highlight, scrolled directly in place, blue linked workspace types like `LocationQueryLike`, full bulleted Markdown descriptions for subsequent symbols in one scroll).
- **`03-estate-controller-drawer.jpg`**: `samples/estate` `Gateway/Controllers/PaymentsController.cs` side drawer showing `PaymentsController` class summary, `Post` / `Get` HTTP route openings, return types, and linked `PaymentRequest` parameter.
- **`04-paper-view-code-drawer.jpg`**: `view-code.ts` opened in the reading dialog in the light `Paper` palette verifying high-contrast borders, dark-indigo symbol links, `const L13` / `L16` badges, and clean typography over warm paper ground.
