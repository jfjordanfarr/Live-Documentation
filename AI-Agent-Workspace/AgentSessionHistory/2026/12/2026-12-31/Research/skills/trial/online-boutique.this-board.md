# How a board is written

For whoever helps somebody with one. A board is the text behind a World Map in Live Documentation. This note describes it and asks nothing of its reader.

A scan finds files and which of them uses which. A board says what no scan can: which parts are worth a building, what each is for, who and what stands outside, and what story leads through it. It is one file, `board.md`. This one was begun by the program itself, from the folders it found:

```markdown
# online-boutique

## Metadata
- Layer: 3

## Authored
### Purpose
Not written yet.

### Notes
The buildings below were found in a scan: a folder with a project file of its own, or beside such folders. Nobody has said yet which of them matter, what they are for, who uses them or what stands outside.

## Declared

### Things

#### `adservice`
- From: `src/adservice`

#### `src`
- From: `src/cartservice/src`

#### `tests`
- From: `src/cartservice/tests`

#### `checkoutservice`
- From: `src/checkoutservice`

#### `currencyservice`
- From: `src/currencyservice`

#### `emailservice`
- From: `src/emailservice`

#### `frontend`
- From: `src/frontend`

#### `loadgenerator`
- From: `src/loadgenerator`

#### `paymentservice`
- From: `src/paymentservice`

#### `productcatalogservice`
- From: `src/productcatalogservice`

#### `recommendationservice`
- From: `src/recommendationservice`

#### `shippingservice`
- From: `src/shippingservice`

#### `shoppingassistantservice`
- From: `src/shoppingassistantservice`

#### `the-rest`
- From: `.`

### Connections
_No connections declared_
```

**Its form**
- Sections, and the lines under a thing, keep one order: Kind, Proposed, About, From, Serves, Holds, Links. Any may be missing.
- Names have letters, digits, `-` and `_`. `From` is a folder, seen from the board. A file belongs to the deepest `From` round it, and `.` takes what is left.
- Without `From` a thing is a black box: it is there, and was not read. With a line `- Proposed` it is glass: not built yet. With `` - Holds: `shop`, `orders` `` it is the ground those two stand on.
- A kind is any one word. After the Connections, `## Legend` gives it a look, as `` - `ours` as orange ``: ground is blue, orange, green, grey, violet or rose, a building a cube, tile, drum, figure, sheet or cloud. Known without it are web, service and program (cube), library (tile), database (drum) and person (figure). Any other is a cube, on grey.
- `` - `a` to `b` over `HTTPS` `` under Connections means that a asks b. The answer needs no line. `depends on` for `to` says what a is built with.
- Without a `## Layout` the map places the buildings, and they can be dragged.
- Last comes `## Stories`: a `###` title, and steps such as `` 1. `a` to `b`: It asks for the price. `` A step stands on a thing, a line, a file, or a folder with `/` at its end. `#### May 2026` above steps dates them.

**Where it comes from**
- Lines between folders are drawn by the scan. What it cannot see is written by hand: a browser, a bank, a queue.
- Much of that stands in the files all the same: in settings, and in the scripts that install or deploy.
- Only people know who uses it, what is about to go, what matters, and which story is worth telling.

**Where boards have been wrong**
- A sentence said what a program's name promises. "Sends the confirmation" stood over code that only writes a line in a log.
- "Nothing uses this" stood where the scan had only failed to follow the use.
- "Every", "only", "never", and numbers nobody had counted.
- A likely line was drawn like a known one. Under Notes it would have been a question.

**Whether it holds:** `live-documentation scan board board.md` names faults of form, and steps and folders that stand on nothing. Whether a sentence is true it cannot tell.
