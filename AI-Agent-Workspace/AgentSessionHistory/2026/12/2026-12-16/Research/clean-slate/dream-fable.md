# One outline, two margins, five verbs

Working name: `chart`. It is a single program with no installer. It reads a folder as text, writes what it found into one folder it names out loud, and opens a page from disk in the browser already on the machine. It opens no network port, not even a local one.

## 1. The core model

### One object

Everything, from a whole estate down to one line of code, is the same kind of thing with the same five parts:

- **A name** its authors gave it, never one of ours.
- **A place:** the thing it sits inside.
- **A left side:** what it offers, and who uses that.
- **A right side:** what it uses.
- **A warrant:** either the line of text that says so, or the person who says so. Never both, never neither.

Things nest: moment › estate › system › folder › file › symbol (function, type, route, table, procedure, config key, heading) › line.

- **Links** are not a separate idea. A link is one thing's right side meeting another's left side, and it opens down to the exact lines that justify it.
- **Time** is not separate either. The outermost container is a moment (a commit, or a snapshot folder), so "before and after" is one thing held at two moments.

The nearest everyday object is an annotated book: contents down the middle, cross-references in the margins.

### One surface

There is exactly one screen, and its parts never change meaning:

- **Path bar (top):** the containers of the focused thing, outermost first. It doubles as a copyable, pasteable address.
- **Centre:** the outline in real order: disk order for folders and files, source order inside a file.
- **Left margin:** who uses the focused thing.
- **Right margin:** what the focused thing uses.
- **Trail (bottom):** the steps you have taken, numbered.
- **Two hold slots (top right).**

Why one surface:

- Every extra view is a jump, and jumps are where someone who cannot picture hidden structure loses the thread.
- Every extra view is a second place the same fact could be drawn differently.
- One layout can be carried faithfully to a phone, a sheet of paper and a terminal; three cannot.

Why three columns: apart from what is inside it, a thing has exactly two kinds of neighbour.

**(a) Estate scale.** POST and GET are both held and `Payments DB` is focused. On the real screen every other row is grey.

```
 a41f9c2 › Payments                              A  POST /payments        ●18 ·2 ?0 ┤0
                                                 B  GET  /payments/{id}   ●12 ·0 ?0 ┤1
────────────────────────┬──────────────────────────────────────┬────────────────────────
                        │  A   B                               │
                        │  ○·2 ○·1 ■ Member Web           412  │
                        │  ●2  ●2  ■ API Gateway          188  │
                        │  ●3  ●2  ■ Service Hub           96  │
                        │  ●6  ●3  ■ Payments Service   2,310  │
                        │  ●4  ●4  ■ Shared Libraries     240  │
 Payments Service       │▸ ●3  ●1  ■ Payments DB          434 ▸│ ── ORACORE            2
   Payments.cs      2 ──│           Ledger, payment procedures │    ·· Site tunnel
   Ledger.cs      130 ──│           README.md:1                │    ·· CoreBank Oracle
 Service Hub            │  ●·      ┊ Site tunnel           jf  │       jf 2026-11-02
   Reports.cs      87 ──│  ●·      ┊ CoreBank Oracle ░░    jf  │
────────────────────────┴──────────────────────────────────────┴────────────────────────
 1 pay.ts:31 › 2 POST /payments › 3 Hub.cs:52 › 4 Payments.cs:90 › 5 usp_SubmitPayment
```

Column B is empty on the tunnel and on Oracle: GET never gets there. Column A reaches them only on a person's word (`●·`). Nobody wrote that sentence on screen.

**(b) Folder scale.** A cold 45,000-file folder, four seconds in. The folder itself is focused, so the margins show its ways in and what it leans on.

```
 ▸ corebank-services ▸                                              ░ 31,204 / 45,112
────────────────────────┬──────────────────────────────────────┬────────────────────────
 Api/                   │  ≡ README.md Core payment services   │ ══ nuget            141
   POST /payments     ──│  ■ src/       38,870 ███████░░░░     │ ══ npm               88
   GET /payments/{id} ──│  ▣ tests/      4,902 █▌              │ ── ORACORE            2
   ┤ 212 ├            ──│  ≡ docs/         640 ▏               │ ── smtp.corp.example  3
 Host/                  │  ◇ deploy/       211 ▏               │ ┄┄ ?                 37
   Program.cs main()  ──│  ● assets/       402 ▏               │ ─█                  214
                        │  ░ legacy/        87 ░ .cbl .cpy     │
────────────────────────┴──────────────────────────────────────┴────────────────────────
 1 corebank-services
```

**(c) Close-up.** Lines are the innermost things. Line 88 is focused. A `-` at the end of a row means that line reaches for something, and line 142 has none.

```
 a41f9c2 › Payments › Payments Service › Payments.cs › PaymentService
                                                   A  POST /payments        ●18 ·2 ?0 ┤0
                                                   B  GET  /payments/{id}   ●12 ·0 ?0 ┤1
──────────────────┬──────────────────────────────────────────────────┬────────────────────
                  │  A B                                             │
                  │- ●    86 Submit(PaymentRequest r)                │
 Service Hub      │▸ ●    88   if (!cfg["PaymentsEnabled"])         ▸│ ── settings.json:12
  Hub.cs:52     ──│  ●    89     throw new Disabled();               │    PaymentsEnabled
 Payments Service │  ●    90   db.Exec("usp_SubmitPayment", r);     -│
  Tests.cs:18   ──│  ●         ┤ 5 ├                                 │
                  │          ┤ 2 ├                                   │
                  │-   ● 140 Lookup(string id)                       │
                  │    ● 141   var p = db.Get("usp_GetPayment", id);-│
                  │    ● 142   return p with { Balance = 0 };        │
                  │          ┤ 6 ├                                   │
──────────────────┴──────────────────────────────────────────────────┴────────────────────
```

### Four rules behind the picture

1. **Position comes only from certain facts.** Order is the real order on disk and in the file. Links never move anything, so a thing is always where your editor's file tree has it.
2. **The tool never draws a web.** No line is longer than a thumb-width. Related things are brought to the margins as copies. The only multi-step picture is the trail you walk.
3. **When it does not fit, fold and count; never shrink.** `┤ 212 ├` is always a number and always openable.
4. **Nothing to remember.** Where you are is at the top, how you got here is at the bottom, what you are holding is top right, and what is hidden is a count.

## 2. The interaction grammar

| Verb | What you see | Mouse / touch | Keyboard | Pad |
|---|---|---|---|---|
| **Focus** | One row gets a heavy outline. Its users fill the left margin and its uses fill the right. Unrelated rows go grey where they stand. Nothing moves. | click / tap | ↑ ↓ | ↑ ↓ |
| **Open** | The focused row unfolds in place (folder, files, symbols, lines). On a fold mark it shows what was hidden. Again folds it. | click / tap it again | Enter | A |
| **Follow** | The margin row becomes the focus in the centre. Where you just were now sits in the opposite margin. The trail gains a step. | click / tap its stub | → ← | → ← |
| **Hold** | The thing drops into a slot and stays marked everywhere you go, along with everything it needs (`●`) and everything that needs it (`○`). There are two slots. | click / tap an empty slot | Space | X |
| **Back** | Undoes exactly one open, follow, hold or find. | click / tap a trail step | Backspace | B |

- **Arrow keys:** → and ← move focus one column that way; pressed on a margin row, they follow it. Tracing a payment across six systems is "keep pressing →, choose with ↑ ↓ at forks".
- **Hover does nothing.** No fact appears only under a moving pointer, which is why mouse, touch, keys and a pad are truly the same.
- **Typing** any part of a name greys and folds every row that does not match, in all three columns. Enter follows to the first match.
- **Copying:** every name is real text. Copying a row gives its full address.
- **Narrow phone:** the three columns sit side by side with the centre on screen. Margins peek in as slim strips of stubs and counts, and following slides one column over.
- **Print:** paper shows the verbs' results: the trail as numbered steps, the holds as columns, every fold with its count, and a margin number on each row so people can say "row 14".
- **Motion:** following slides the frame one column in the direction of the arrow. With motion off it cuts, and the row you came from is flagged in the margin.

The frame, verbs and marks are the same at every scale and on every codebase, so an hour on System A carries straight over to System B.

## 3. Visual language

| Distinction | Mark |
|---|---|
| Offers vs uses | Side. Left is who uses it; right is what it uses. Stubs always read left to right. |
| Kinds | One shape before the name: `■` code, `▣` tests, `≡` docs, `◇` config, `●` asset, `░` not understood (unknown language, or not yet read). Routes, tables, keys and headings appear spelled as their authors spelled them. |
| Run-time vs build-time | `──` single stroke vs `══` double stroke. |
| Text proves it, symbol to symbol | Solid stub, ending in `file:line`. |
| Text proves it only file to file | Solid stub that lands on the file's row; no symbol under it lights. |
| Several candidates, or a name-only match | Dashed `┄┄` with `?3`. A single candidate is still `?1`. |
| Names something not found | Stub ends in a bar `─┤`, with the name as written in the source. |
| Left out by your rules | Stub ends in a block `─█` with a count and never a name. |
| A person says so | Dotted `··` plus initials; focus shows name, date and note. It never becomes solid. |
| Folded or hidden | `┤ 198 ├` |
| Change | `+` added, `−` removed (stays in place, struck through), `~` edited, `○` untouched but uses something whose offer changed. |
| Held | Columns A and B: `●` it needs this, `○` this needs it. A trailing `·` or `?` means the way there leans on a person's word or a guess. |
| Irrelevant | Grey, same place, same size. In print, grey rows become counted folds. |

- **Colour:** one accent colour doubles the focus outline. Nothing is told by colour alone.
- **Our words:** the frame carries none. The legend is one key away (`?`) and in the print footer.
- **Ugly draws ugly:** real order, true sizes on a straight scale, 130 says 130. A loop shows the same name in both margins, and unparsed code stays hatched and big.

Human claims live in a plain file you own, `declared.txt`, one signed line each:

```
system  CoreBank Oracle   no source                                 jf 2026-11-02
name    ORACORE  is  CoreBank Oracle  through  Site tunnel          jf 2026-11-02
host    pay.corp.example  is  API Gateway                           jf 2026-11-02
```

The scanned stroke stops at the name the text uses (`ORACORE`). The person's claim carries on from there in a different stroke. If a later scan stops supporting a claim, it is flagged as stale, not dropped.

## 4. Cold start, sharing, review, command line

### Second 0

`chart .` opens screen (b).

- **First paint:** the folder's own name and its top-level entries in disk order, all hatched.
- **Progress:** there is no spinner. Rows turn solid as their text is read, and the count ticks up.
- **First seconds:** the README's first sentence, size bars, kind shapes, ways in on the left (routes, `main`, exported packages), and what it leans on at the right (packages, databases, hosts named in config).
- **First move:** arrow to a way in and keep pressing →. A stranger is walking the main path inside a minute.

At 45,000 files, only the rows on screen are built, and link counts per folder are added up during the scan. A folder with 3,000 children is a list you narrow by typing. Rescans re-read only files whose content changed.

When you reopen a folder you have visited, slot A is pre-filled with the moment you last looked. What an agent changed since is already marked, and one Back clears it.

### Empty launch

- **In a terminal:** six lines of usage.
- **Double-clicked:** the operating system's own choose-a-folder window.
- **If dismissed:** the bare frame, with one hatched nameless row, the cursor in the path bar, and earlier folders listed by their own names.

### Safety

- Scanned text is only ever shown as text, never as live links or markup.
- The page forbids itself every network request.
- Oversized or malformed files are drawn hatched and counted.
- Links pointing out of the folder are stops.
- History is read as data, without running the version-control program or any hook.
- A pasted address can only select things already in your facts.
- Ignored and excluded paths are never opened, stored or named, only counted.

### What travels

| Form | Carries | Receiver needs |
|---|---|---|
| **Address** (one line of text from the path bar) | Where you are, both holds, the trail, folds, notes, and the moment it was made. No code and no facts. | Their own scan. Anything that no longer exists shows as `─┤`. |
| **Copy** (one `.html` file) | The page, the engine, and the facts for a scope you choose. Source lines only for rows you opened. Everything outside the scope is a counted fold. | Any browser. |
| **Printout** | The view as it stands, plus the legend, address, moment and date. | A table and a pen. |
| **Command** | The same address after `chart show`, answered as text or JSON. | A terminal. |

Before a copy is written, the tool lists exactly which file names and how many lines of text go into it, and you confirm. A colleague replies by focusing something, pinning a note (a human claim, dotted and initialled), and sending back the address line.

### Change review

`chart changed a41f9c2`, or `chart changed old/ new/` for two folders with no shared history, lays both moments on one outline. Nothing moves when you compare.

```
 corebank-services                        A  a41f9c2   B  working folder   ~6 +1 −1 ○23
────────────────────────┬──────────────────────────────────────┬────────────────────────
                        │  A B                                 │
                        │  ● ● ○ src/Hub/Hub.cs                │
                        │  ● ● ~ src/Ledger/        ~2         │
                        │  ● ● ~ src/Payments/                 │
                        │  ●   −   LegacyPoster.cs             │
                        │  ● ● ~   Payments.cs                 │
 src/Hub/               │▸ ● ● ~     ~Submit(…, bool retry)+  ▸│ ── + Ledger.cs
   Hub.cs:52          ──│  ● ● ~     Validate(…)               │        Reserve()  :88
 tests/                 │    ● +   RetryPolicy.cs              │ ── ┤ 2 ├
   PaymentTests.cs:18 ──│          ┤ 58 ├                      │
                        │  ● ● ~ src/Web/           ~3         │
                        │        ┤ 44,870 ├                    │
────────────────────────┴──────────────────────────────────────┴────────────────────────
```

- **Where the mark sits:** before the name means what it offers changed, so check the left margin (that is the "what else could be affected" list). After the name means it uses something new or dropped something.
- **Text changes:** opened down to lines, they show inline with `−` and `+` rows.
- **No shared history:** folders are paired by path, then by likeness of content. Likeness pairs are guesses (`?`) until a person confirms.
- **Offline reviewer:** `--save review.html` produces one file.

### Command line

```
chart .                                 read the folder, open the page from disk
chart around <thing>                    all three columns as text
chart uses | used-by | inside <thing>   one column
chart path <from> <to>                  exit 0 proven · 2 leans on a word or a guess · 1 none
chart hold <A> [<B>]                    the mark columns as a table
chart changed <moment> [<moment>]       review
chart show '<address>'                  any pasted view
chart declare ...                       append one signed line to declared.txt
      --as text | json | page           --strict makes any stop a failure
```

The engine that answers these is built once and packaged twice: as this program and inside the page. The page cannot show a row the terminal cannot print.

```
$ chart path "GET /payments/{id}" PaymentsEnabled
no path
reached   12 by text   0 on a person's word   0 on a guess   1 stop
stop      API Gateway/PaymentsController.cs:57   audit.Record(id)   IAuditSink: nothing by that name was read
readers   PaymentsEnabled is read in 1 place
          Payments Service/Payments.cs:88   Submit(PaymentRequest r)
exit 1
```

### The POST vs GET trace in five steps

1. **Find the doors.** Run `chart estate/` and type `/payments`. Everything greys and folds except two rows under API Gateway: `POST /payments` and `GET /payments/{id}`. Arrow to POST.
2. **Walk POST to the end.**
   - Press ← once: `Member Web › pay.ts:31` is on a dotted stub initialled `jf`. The text names a host, and a person says that host is the gateway.
   - Press → about ten times: through Service Hub (`Hub.cs:52`) and Payments Service (`Payments.cs:90`) to `usp_SubmitPayment`.
   - At the database the stub is solid as far as the name `ORACORE`, then dotted through `Site tunnel` to `CoreBank Oracle`. Oracle's row is hatched because no text is held.
   - Press Space. POST is in slot A.
3. **Hold GET beside it.** Click step 2 in the trail, press ↓ to GET, then Space.
   - Fold to systems and you have screen (a): both columns on every scanned system, column A only on the tunnel and Oracle.
   - Unfold `Payments.cs` and you have screen (c): `Submit` is A only, `Lookup` is B only. Same file, different lines.
   - Line 142 reads `Balance = 0` with nothing on its right. The tool does not say "returns zero"; the code does.
4. **Ask about the switch.** Type `PaymentsEnabled` and press Enter.
   - Its row shows A filled and B empty. The left margin lists every reader in the estate: one, `Payments.cs:88`.
   - Slot B reads `●12 ·0 ?0 ┤1`. Open the `┤1`: `PaymentsController.cs:57 audit.Record(id)`, where the text runs out.
   - So: no link, proven or guessed, takes GET to the switch or to Oracle, and one call leaves the text held.
   - If someone declares what `IAuditSink` is, it shows dotted and initialled. It never turns the bar solid.
5. **Hand it over and get one back.** Run `chart save trace.html`, read the list of what goes in, and confirm.
   - Your colleague opens it on another screen, or you print it for the table.
   - They explore a copy that cannot write or call out, pin a note on row 14, and mail back one address line.
   - Paste it into your path bar and your screen becomes theirs.

## 5. Four trade-offs

**1. "A person can see it" against "the map does not lie", at 45,000 files.**

- **The collision:** people expect boxes and arrows, all at once. Past a few dozen things, that picture is a hairball or a tidy lie.
- **What I chose:** I gave up the web entirely. The tool draws one thing and its direct neighbours; the only multi-step picture is a trail someone walked. Position comes from certain facts alone.
- **The price:** there is no poster view. Related things are not near each other, and one thing can appear twice (outline and margin).
- **How it is paid:** twins light together, and the estate-at-a-glance comes from hold columns, as in screen (a).
- **The crowded hub:** it falls out of the same choice. A crowd in the margin is cured by going one level deeper in the centre. A file has 130 procedure calls and a line has one. Back recovers the group.

**2. "Almost no words of ours" against "say honestly what is unread, ambiguous or unprovable".**

- **The collision:** honesty usually needs sentences.
- **What I chose:** every fact ends in a line number or a signature, drawn in one of four strokes, with hatch and counts for the rest. One rule covers proofs: a "yes" is built only from solid links; a "no" is claimed only after following every guess as well; the gap is drawn dashed, not rounded off.
- **The price:** about a dozen marks to learn. A "no" always reads "no, within what was read, with N stops". That is less satisfying than a tick, and correct.

**3. "It is yours" against "the map does not lie" and "a colleague sees the same".**

- **The collision:** the scan has a real edge: files you excluded, systems with no source, hostnames only people know.
- **What I chose:** the edge is always drawn, in exactly three ways: block and count (your choice, nameless), hatch (not understood), dotted and initialled (a person vouches).
- **The price:**
  - A cross-system trace is only as strong as its weakest stroke, and says so on every row.
  - A use that points at an excluded file ends at a nameless block, so proofs passing through it are qualified.
  - An address is useless to someone without their own scan; they need the copy.
  - There is no live shared session.
  - The page cannot write to your disk, so a confirmation is a line you add with `chart declare`.

**4. "As simple as possible" against "meets you where you are".**

- **The collision:** each stress test begs for its own mode: trace view, diff view, impact view, hub explorer, presenter mode.
- **What I chose:** no modes, because Hold composes with everything. Two routes give POST vs GET. Two moments give a review. Two folders give diverged snapshots. One config key shows who depends on it. All of it works from four directions and three buttons, and the address is the command.
- **The price:** no side-by-side text comparison, no free pan-and-zoom canvas, and no hover previews for mouse users.