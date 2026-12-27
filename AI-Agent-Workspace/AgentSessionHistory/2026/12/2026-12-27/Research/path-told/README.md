# A found path, told like a story

December 27, 2026. A trial, with no change to the product: `inspect --from Portal/Scripts/portal.js --to Database/Oracle/CENTRAL.ACCOUNT.sql --json` was turned into a story of a copy of the payments board by [a short script](path-story.mjs). Every sentence is the scan's own: the first sentence a file says of itself, or else which name uses which. Nobody wrote it.

![From portal.js to CENTRAL.ACCOUNT.sql, seventeen steps](portal-to-oracle.jpg)

- Twelve files in six systems become seventeen steps: a step for each file, and one on the board for each of the five ways from one system into the next.
- The way walked stays drawn on the board, and inside a system the files already told of stay held. Next goes out through one building and in at the next.
- **Good:** one arrow answers "how does this get from the page to Oracle", in the same form as a story a person wrote.
- **Not yet good:** steps 9 and 11 can only say `App.config`, a name. An address such as `net.tcp://hub.onprem.example:8731/PaymentHub` is a poor sentence. Steps through settings files say what the path is made of and not what happens, which is what a person adds.
- **If it is wanted,** the path asked in the search bar would be drawn this way, and the strip of cards over the older 2D form could go. A link must then be able to carry a told path, which it cannot yet.
