# What a payment stores

In the estate's 2D Flow view, open `PaymentService/Data`. On `Payment.cs` and `PostPaymentRow.cs`, press **All**. Open Share and uncheck **Include layout settings**. Copy the link to a fresh tab.

[Before](rows-before.jpg) the recipient saw three folded cards. [With the choices retained](rows-open.jpg) the saved payment shows its identifier, account, amount, status and timestamp. The result of posting has the identifier, status and current account balance. The two classes are [Payment](../../../../../../../tests/integration/programs/csharp/estate/PaymentService/Data/Payment.cs) and [PostPaymentRow](../../../../../../../tests/integration/programs/csharp/estate/PaymentService/Data/PostPaymentRow.cs). A field missing from that class alone cannot tell you what another call returns.

Chromium, 1440 × 900, estate of 38 files. The two reveals changed the compressed address from 665 to 698 to 732 characters with layout settings. The browser history stayed at two entries. Pasting an address without either reveal now folds both cards. [Browser checks](../../../../../../../tests/e2e/shared-rows-3d.spec.ts) also reopen from 3D, return to 2D, close the folder and use Back. The View code below works with the rebuilt estate and omits the layout settings.

`ld:N4IgbiBcDMA0IHsoG0TIDogCYEsBOApgMYAuCeAnprJgAoCGFAtgQHYkDKBeYORBAegAi9EvUwBdEBPgAvKCABmAGwQB3EPCwoQDZm07de-YaPrT4eFKj0t2XHn0EixA2wYB0RAM6aQ9ZWULG0Y7Q0cTF3o3BG8Sd3YAJXUvX3gAoIkJAF8gA`

## Opening on the two files

In a 1280 × 800 window [the initial frame](rows-before-1280.jpg) hid Status and PostedAt. Pasting the same code into the folded folder also hid Amount. The folder top was taking priority over the fields the sender had opened. [With the revealed cards framed together](rows-1280.jpg) the last field ends near y=705, above the controls at y=730 in both cases. The edge shade still dims that last field. The folder heading is above the frame and the lower card’s connection count below it. At 1440 × 900 the heading and both complete cards fit. At 390 × 844 the reader needs to pan, with the edge controls indicating where the cards continue.
