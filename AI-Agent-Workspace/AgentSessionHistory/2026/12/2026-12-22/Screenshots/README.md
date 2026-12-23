# December 22 in pictures

Two rounds. [The second](#a-name-opens-into-what-it-is-made-of) is how the 2D map stands now. [The first](#what-you-pin-is-what-you-see-before-and-after), of the same morning, is kept to compare with. All pictures are the running page at 1440 × 900 on a dark theme.

# A name opens into what it is made of

The files are Bitwarden's server, a public C# project of 8,813 files.

**Films** (they start from the first still frame; the ring is the mouse, yellow while it presses):

- [A payment request opened down to its last plain types, and put back](payment-opened.webm)
- [A subscription's cart, the same way](cart-opened.webm)
- [Riding along a wire](ride-along-a-wire.webm), in `pathfind.ts` of this repository: the wire pressed, the camera taken to the other file and back, then the same by the arrow keys

| Pressed once | Pressed down to the end |
| --- | --- |
| ![One payment request with what it uses on its left and what uses it on its right; below it a sheet with its eight parts](payment-opened-once.png) | ![The same picture with four sheets; the last says BankAccount, Card, PayPal](payment-opened-whole.png) |

The cards around the pressed one do not move from the first picture to the last.

## The view that was too busy

`pathfind.ts` in this repository, the view in the owner's screenshot of the afternoon.

| Morning | Now |
| --- | --- |
| ![The pinned card is a tall pillar of rows and many wires run beside each other below it](big-folder-one-pin-after.png) | ![The pinned card's names stand in short columns; one line joins each pair of files, thicker where more passes](pathfind-now.png) |

Three busy pins, `storedForm.ts`, `export.ts` and `headCheck.ts`:

| Morning | Now |
| --- | --- |
| ![Three pinned files and their neighbours in several columns](three-busy-pins-after.png) | ![The same three pins with their neighbours gathered into folders](three-busy-pins-now.png) |

**What these still do badly.** Everything below was seen by looking at the pictures and films coldly.

- Three tall pins cannot all be in view at a size that can be read. On arrival two of the three are partly or wholly below the window; **Fit** shows all three with names about four pixels high.
- Held files stand in one column. Two of the three pins share most of what uses them, and nothing in their places says so.
- Lines that go the same way still run side by side: seven of them down the right of the three pins, and more in `pathfind.ts` once **Show connections** is on.
- When a name far down is opened the whole picture steps back, and the names get as small as ten pixels. In the cart film two of twelve presses also move the pressed name, by 58 and 68 pixels.
- With one pin and nothing open, a small picture hangs at the top of the window and leaves the lower half empty.

## Weight in 3D

`client/index.ts` is large and little used. `shared/types.ts` is small and used by almost everything. Before, only the number of lines said so.

| Before | After |
| --- | --- |
| ![Two pinned spheres, one large and one small](clouds-before.jpg) | ![The same scene; the small sphere stands in a bright cloud, the large one does not](clouds-after.jpg) |

# What you pin is what you see: before and after

The 2D Local Map, December 22. Until today a pin added wires to a folder that stayed on the page whole, and the wires had to find their way around every card the pin does not touch. Now the pin and what it touches take the folder's place, and releasing the pin gives the folder back as it was.

Every picture is the running page at 1440 × 900 with the mouse off the map, after pressing **Fit** except where noted. "Before" is the build of commit `d07ae2035`. Both sides of a pair open from the same link.

## A large folder: this repository's `packages/explorer/src/client`

| | Before | After |
| --- | --- | --- |
| `pathfind.ts` pinned | ![56 files and 6 closed folders, most of them faded; the wires leave the pinned card in one thick line](big-folder-one-pin-before.png) | ![13 files; what the pin uses stands left of it and what uses it stands right](big-folder-one-pin-after.png) |
| `graph-helpers.ts` pinned as well | ![Both pins sit among faded cards](big-folder-two-pins-before.png) | ![Both pins, the files they touch, and closed folders for the rest they reach](big-folder-two-pins-after.png) |

The same link as it opens, before Fit, at reading size: [pathfind.ts with its rows and their wires](big-folder-one-pin-reading-size.png).

**What the after pictures still do badly.** At this distance the names can be read and the rows cannot; that takes one step closer. With one pin, the outlines of `packages` and `client` reach around everything inside them, which leaves large empty corners. With two pins, a bundle of wires from `graph-helpers.ts` runs side by side over the top of `pathfind.ts` to reach `index.ts`; a reader can see that there are many and where they go, but cannot follow one without pointing at it.

## A small one: the payment portal in the estate sample

| | Before | After |
| --- | --- | --- |
| `Portal/` open, `GatewayClient.cs` pinned | ![Six wires leave the pinned card as one trunk and run around the cards](payment-portal-one-pin-before.png) | ![Each wire goes from its own row to the row it reaches](payment-portal-one-pin-after.png) |

Closed folders and files that the pin does not touch (`App_Code`, `Pages`, `Scripts`, `Web.config`, `Portal.csproj`) have left the page. The folder's own small marks, under the name `Portal`, say that they are there.

## Three busy pins

`storedForm.ts`, `export.ts` and `headCheck.ts` are each used by many files. The first build of the day stood every neighbour in one column, so the picture became a strip and Fit shrank it to nine per cent. A long column now turns into several beside each other, and the same three pins draw at eighteen per cent.

| First build of the day | Now |
| --- | --- |
| ![Three pinned files and what they touch, as one tall strip in the middle of a wide window; most names are cut short or missing](three-busy-pins-before.png) | ![The same three pins and their neighbours in several columns, about as wide as tall; most names can be read](three-busy-pins-after.png) |

## Where it still fails

- **Shared files do not stand out.** In the picture of three busy pins, the files that several pins touch are the interesting part, and they look like all the others. One has to point at them to find out.
- **A file with very many rows is still a pillar.** `types.ts` pinned whole has 65 rows, so its card alone is as tall as the window at an eighth of its size. The rows become grey bars, and the closed folders beside it are too small to carry their names.

  ![One very tall card in the middle of a wide window, with nameless folder shapes above and below its neighbours](many-rows-pinned.png)

- **A folder with long chains of use, with Show connections on, is still a flat strip,** about four times as wide as tall.

## In motion

Eight frames, 96 ms apart, read left to right and down. The pink dot is the mouse, which does not move after the press.

- Frames of [pinning](pinning-film.jpg): the pressed card stays on the page the whole way, its neighbours arrive beside it, and the wires come with them.
- Frames of [releasing](releasing-film.jpg): the folder comes back with every card where it stood and no wires.

In the middle of both films (192 and 288 ms) the fading cards of the old picture and the new one overlap. The pressed card also moves away from the mouse, about a fifth of the window to the right, because this picture was shown whole before the press and is shown whole after it. Both are to be judged on a real screen, in motion: stills cannot say how they feel.
