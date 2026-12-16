# Atlas

I would build a **folding, cross-referenced atlas of the software**. Something you could conceivably have made out of paper, given enough paper and a lifetime to keep it up to date.

The computer does the bookkeeping.

You open a folder to see what's inside. You follow a reference to see where it goes. You hold two things beside each other to see how they differ. Every name has an address, every connection has evidence, and every edition can be kept.

The most important design decision is this one.

**Two references arriving at the same file acquire no connection to each other merely by being there.**

That decision governs everything from the appearance of the first screen to the answer the tool gives about `PaymentsEnabled`.

---

# 1. The spatial and conceptual model

## One surface, three columns

There is exactly **one working surface**. A page with a body and two margins.

```text
       LEFT MARGIN           BODY             RIGHT MARGIN

       Who uses it?          What is here?     What does it use?

       ------------------------------------------------------

       Checkout              Gateway          Hub
                             Money            Logging

       ------------------------------------------------------
```

The middle follows containment. The margins follow references.

Every item in the middle can open into another piece of the same page. An estate opens into systems, a system into its actual folders, a folder into files, a file into its declarations, a declaration into the relevant lines of text.

The same arrangement works all the way down.

A stored procedure can have callers on the left and the tables it names on the right. A Markdown heading can have documents linking to it on the left and its own links on the right. A proposed system can have human-declared connections in both margins.

There is no separate architecture canvas, dependency viewer, source browser, comparison screen or timeline to learn.

Opening, following, folding, holding and changing editions produce all of those experiences on the same surface.

### Why one?

Because switching representations is expensive for the person trying to understand something.

If I discover a relationship on a diagram, then open a completely different source viewer, I have to remember the diagram while reading. If I subsequently open a comparison viewer, I have two invisible arrangements to remember.

Atlas keeps the relevant pieces physically present.

## The thing underneath the page

Every item has an address within an edition of the atlas.

```text
Finance
  Payments
    src
      PaymentService.cs
        Submit
          PaymentsEnabled              line 41
```

A reference records both ends, when known, and exactly how much is known about them.

For example:

```text
FROM      Payments/src/PaymentService.cs
          Submit                         line 41, characters 18-32

TEXT      cfg.PaymentsEnabled

KIND      Read

TO        Payments/Settings.cs
          PaymentsEnabled                line 12, characters 17-31

BASIS     Resolved declaration
```

Other references might have only a destination file, three possible destinations, or no destination at all.

The atlas retains those differences. Folding a thousand references into one visible entry never changes what the underlying references say.

An edition records the observations, the scope of the scan, the analysis rules used and the applicable human declarations. A saved view records how somebody arranged and explored that edition.

That separation makes sharing, comparison, reproducibility and independent exploration possible.

---

## A. Estate scale

Here is an illustrative payment estate. The names and source excerpts throughout are examples.

```text
 Finance / {Production}                       R42    Find    Back
=====================================================================

 REFERENCED BY       | INSIDE                 | REFERENCES
                     |                        |
                     | [>] Checkout           | @ Gateway  2   == Money
 Checkout  2         | [>] Gateway            | @ Hub      2   == Money
 Gateway   2         | [>] Hub                | -> Payments 2
 Hub       2         | [>] Payments           | @ Sql      2
 Payments  2         | [>] Sql                | @ LEDGER   ?
 Checkout, Gateway   | [>] Money              |
 {Sql via LEDGER}    | [>] {Oracle}           | external
                     |                        |
---------------------------------------------------------------------

 {Gateway ----- East tunnel ----- Hub}           {M. Chen}
 {LEDGER = Oracle}                               {M. Chen}

---------------------------------------------------------------------
 6 scanned systems       1 external       1 unresolved       R42
```

The two margins are indexes into the same collection of references. Selecting `Gateway 2` on either end identifies the same two records.

Here, `@` means an address or contract is named, `->` means a call is identified, and `==` means a build dependency. Braces identify human declarations.

The text establishes that the SQL code names `LEDGER`. A person has identified that name with Oracle. Both facts remain visible.

The tunnel is a declared part of the deployment. Atlas doesn't turn it into a fictional function call.

### Where are all the connecting lines?

They appear **when there is something specific to connect**.

Select `Gateway`, and its incoming and outgoing references remain at full strength. Everything unrelated recedes. Short lines connect corresponding entries where both ends are visible. Distant ends receive matching printed locators.

Select one reference, and Atlas brings its two ends together.

This gives a person the usefulness of a wiring diagram without requiring them to visually untangle every wire in the building.

The estate order can be chosen by its owner. The underlying folder order remains faithful to the filesystem. A manually chosen system grouping is itself a visible human declaration.

---

## B. System and folder scale

Open `Payments`, then `src`, then `PaymentService.cs`.

```text
 Finance / Payments                                  R42   Find   Back
=====================================================================

 REFERENCED BY       | INSIDE                      | REFERENCES
                     |                             |
 Hub 2               | [v] src/                    | @ Sql 2
                     |                             | r> Settings
                     |                             |
 Hub 2               |   [v] <> PaymentService.cs  | @ Sql 2
                     |                             | r> Settings
                     |                             |
 Hub.Submit          |        o Submit(p)          | r> PaymentsEnabled
                     |                             | @ dbo.Submit
                     |                             |
 Hub.Lookup          |        o Lookup(id)         | @ dbo.Lookup
                     |                             |
 Submit              |   [>] <> Settings.cs        |
                     |                             |
                     | [>] T  tests/               | -> src/ 17
                     | [>] #  README.md            |
                     |     *  logo.png             | binary
                     |     ?  rules.x91            | unread
                     |                             |
---------------------------------------------------------------------
 42 files       36 read       3 partial       2 binary       1 unread
```

A person can already see something important. The file offers two operations. Only one of the displayed operations has a resolved reference to `PaymentsEnabled`.

Selecting that reference reveals the exact expression and its destination.

Folding the file restores a single row. The individual references remain available underneath it.

An unfamiliar language still earns its real place on the page. A folder containing 300 files of an unsupported language looks like a folder containing 300 files of an unsupported language. It cannot quietly disappear because the analyzer had nothing useful to say about it.

### An ugly codebase stays ugly

Suppose `Settings.cs` calls back into `PaymentService.cs`, sixteen test files reach directly into a database, and `Money` depends on the gateway that depends on it.

Those relationships appear in their actual margins. A folded row retains counts of internal references, references crossing its boundary, and unresolved references. Circular relationships have a return mark and both ends can be opened.

Atlas never rearranges these into an imaginary clean stack of application layers.

A person can keep opening the evidence until they see exactly why the structure is difficult.

---

## C. Close reading and comparison

Hold the POST operation, then follow GET.

The same page now contains two aligned readings. The shared containing files provide the alignment.

```text
 Finance / Payments / src / PaymentService.cs              R42   Back
=====================================================================

 HELD   POST /payments              |      GET /payments
------------------------------------+---------------------------------
                                    |
 Checkout   @ POST /payments        |      @ GET /payments
 Gateway    o Post                  |      o Get
 Hub        o Submit                |      o Lookup
                                    |
------------------------ PaymentService.cs ---------------------------

            o Submit                |      o Lookup
                                    |
 41  if (!cfg.PaymentsEnabled)      |
 42      return Disabled();         |
 43  return db.Submit(p);           | 68   return db.Lookup(id);
                                    |
            @ dbo.Submit            |      @ dbo.Lookup
                                    |
--------------------------- Payments.sql -----------------------------

 90  FROM LEDGER..PAY.Accounts      | 141  SELECT 0 AS Balance
                                    |
            {LEDGER = Oracle}       |
                                    |
---------------------------------------------------------------------
 PaymentsEnabled     read 41        |      0 local    ? 1 unresolved
=====================================================================
```

The blank space beside lines 41 and 42 is meaningful. The two operations share a file, but the illustrated GET body contains no corresponding check.

The unresolved item remains visible at the bottom. It might be a request filter whose implementation cannot be located. The user can open it.

The comparison aligns evidence by actual correspondence, such as a common containing file or matched declaration. It leaves gaps when there is no correspondence.

The same arrangement compares yesterday with today.

---

## Keeping your bearings

Three things stay visible while travelling.

- **Where you are.** The containment address at the top.
- **How you arrived.** The sequence of references you actually followed, with the relevant names retained.
- **What you are examining.** The selected row and its evidence.

For a long journey, the travelled route occupies a narrow strip along the page.

```text
 Checkout       POST /payments
     |
 Gateway        Post
     |
 Hub            Submit
     |
 Payments       Submit                 < current
```

The user can select any earlier stop directly.

Following a reference opens the destination beside the departing reference. The origin remains visible until the person deliberately folds it away. The new selection occupies the same reading position wherever possible.

Nothing flies across a canvas. No camera spins. No layout engine decides to move everything because a new file appeared.

On a narrow screen, the margins fold above and below the selected item. A comparison presents each corresponding pair vertically.

```text
 Finance / Payments / Submit
-------------------------------
 From     Hub.Submit
-------------------------------
 Submit(p)

 41 if (!cfg.PaymentsEnabled)
 42     return Disabled();

-------------------------------
 Uses     PaymentsEnabled
          dbo.Submit
-------------------------------
 Held     Lookup(id)
```

The geometry changes with the available space. The addresses, ordering, selections and actions stay the same.

---

# 2. The minimal interaction grammar

I would give Atlas six everyday actions.

**Point. Select. Open. Follow. Hold. Back.**

Everything interesting is a composition of these.

| Action | What happens |
|---|---|
| Point | Related items remain prominent. Unrelated material fades. Nothing moves. |
| Select | The emphasis stays. The evidence opens at the selected row. |
| Open | Reveal the contents of an item, or fold them back. |
| Follow | Bring the other end of a reference into view. |
| Hold | Keep this item present while examining another. |
| Back | Restore the preceding arrangement exactly. |

Undo and redo apply to deliberate edits, such as adding a declaration, arranging systems or changing a saved view.

Exploration cannot accidentally edit a declaration.

## The controls

| Action | Mouse | Touch | Keyboard | Gamepad | Paper |
|---|---|---|---|---|---|
| Point | Hover | Touch down | Arrows | Direction pad | Finger |
| Select | Click row | Tap row | Space | A | Underline |
| Open | Click `[>]` | Tap `[>]` | Enter on item | A on `[>]` | Turn to listed page |
| Follow | Click reference | Tap reference | Enter on reference | A on reference | Matching locator |
| Hold | Pin button | Pin button | H | X | Bookmark |
| Back | Back button | Back button | Escape | B | Return locator |
| Undo | Undo button | Undo button | Ctrl+Z | Y | Erase mark |

The direction pad moves between visible rows vertically and between controls on the row horizontally. Every action is reachable through discrete focus.

There are no required double-clicks, timed gestures, tiny connection handles or hover-only disclosures. Long-press and text dragging retain their ordinary text-selection behaviour.

Every visible project name and source excerpt is real selectable text. Copying a name and copying its full address are separate actions.

### Two small conveniences

**Find** is available throughout. Typing `/` starts finding within the current scope. The search control also opens an on-screen keyboard when needed.

**Hold** deserves particular attention. It is the answer to a surprising number of harder problems.

- Hold a caller and inspect several destinations.
- Hold an interface and look through its implementations.
- Hold POST and explore GET.
- Hold yesterday and examine today's edits.
- Hold a colleague's proposed explanation against the scanned evidence.

Holding another item can add it to a small collection of bookmarks. The person chooses which two are presently being compared.

## The first hundred hours

A beginner can operate Atlas by opening names and following references.

An experienced user learns to combine scopes, find expressions, saved selections and holds. Those combinations can be named, copied and reused on another project.

There is no advanced operating mode to graduate into.

---

# 3. The visual language

I would design the monochrome version first.

Colour can make recognition faster. Removing every colour must leave all the information intact.

## A small vocabulary

| Appearance in the sketches | Meaning |
|---|---|
| `[>]` `[v]` | Folded and opened contents |
| `o Submit` | An offered declaration or contract |
| `-> Submit` | A resolved call in the source |
| `r> PaymentsEnabled` | A resolved read |
| `w> Accounts` | A resolved write |
| `== Money` | A package, project or build dependency |
| `@ /payments` | A contract or address named in text |
| `~> Settings.cs` | A reference resolved only to a file |
| `? 3` | Three possible destinations |
| `?` | Destination unavailable or unresolved |
| `{Oracle}` | A human declaration |
| `... 198` | Known items folded or hidden here |
| `+` `-` `~` | Added, removed and edited |
| `A -> B` in a change margin | Relocated item with both addresses retained |

In the finished product these are carefully drawn marks, with consistent positions, line weights and shapes. The ASCII examples approximate them.

A small, always-reachable key explains any mark in a few words. Focusing a mark gives its meaning without requiring a pointer.

### File kinds

File kinds have distinct little silhouettes, each occupying the same position before the filename.

```text
  <>  PaymentService.cs       Source
   T  PaymentTests.cs         Test
   #  README.md               Document
   =  appsettings.json        Configuration
  []  Payments.csproj         Manifest
  DB  Payments.sql            Database
   *  merchant-logo.png       Asset
   ?  routing.zqx             Unknown
```

These describe what was established about the file. A file can carry multiple marks. A test written in SQL is still SQL.

### Three independent questions about every connection

The visual language keeps these separate.

1. What kind of use is it?
2. How precisely was its destination resolved?
3. Who or what supplied the information?

For example:

```text
 -> ProcessPayment                  Resolved call
 ~> PaymentService.cs               File-level reference
 -> ? ProcessPayment  3             Call with three candidates
 @  LEDGER                          Address found in text
 {LEDGER = Oracle}                  Human-supplied identity
```

A human can confirm one of three candidates. The confirmation appears beside the original three candidates. The scan result remains intact.

A matched endpoint means that matching addresses were found. It doesn't establish that a particular deployment currently routes traffic between them.

An expression calling a function establishes a call in the text. It doesn't establish that the function ran yesterday.

Those distinctions are part of the underlying facts and survive every presentation.

## Fading, folding and absence

I would reserve three visibly different treatments.

**Faded** material is present and available. Its strokes become less prominent while its name remains legible.

**Folded** material has a count and an opening control.

**Unavailable** material has an explicit reason, where disclosure is permitted.

```text
  ... 198      Folded
  ? 3          Possible destinations
  partial      Some text could be understood
  unread       Text unavailable
  binary       Contents not analyzed
  excluded     Scope restriction active
```

Deliberately excluded files get no individual entries, names or placeholders.

During scanning, unfinished areas carry a progress mark. Zero appears only where the relevant inventory or analysis has completed.

In print, lighter line weights, open shapes, hatching and white space replace screen fading. Essential text retains full readable contrast.

---

# 4. The difficult everyday situations

## Cold start

### Empty launch

```text
 ------------------------------------------------

                     Atlas


                 Open folder

                 Open atlas

                 Compare folders


 ------------------------------------------------
```

A folder can also be dropped anywhere on the window.

No account, project creation wizard, language selection, business questionnaire or tutorial.

### Second zero with a folder

The application immediately shows the real folder name and begins displaying the permitted directory contents as they become available.

```text
 payments-platform/                         Stop
================================================

 [>] api/
 [>] database/
 [>] services/
 [>] web/
     # README.md
    [] payments.sln

------------------------------------------------
 1,462 files found       318 read       scanning
```

The first useful result is the filesystem itself.

Then recognised file kinds appear. Public declarations and references arrive progressively. A discovered README, declared entry point, exposed route or manifest can be opened immediately.

There is no invented description of what the application probably does.

A compact row of selectable totals develops as the scan proceeds.

```text
 Files  12,418    Routes  86    Tables  212    Tests  906    ? 47
```

Selecting `Routes 86` folds away unrelated material and exposes the actual routes in their original locations.

A small project can be opened almost entirely. A large project begins with folded folders and truthful counts.

### Staying comfortable on an 8 GB machine

This determines the storage and drawing design from day one.

- The index lives on local disk, with bounded memory caches.
- Scanning works in small batches with bounded queues.
- The reader gets priority over background scanning.
- Only visible rows and a small surrounding area are laid out and drawn.
- Opening a folder requests its immediate children and summaries.
- Following a reference requests its relevant endpoints.
- Large source files are read in bounded sections.
- A changed file replaces its observations incrementally, with affected resolutions reconsidered.

No whole-estate graphical layout or continuously running physics simulation exists.

The basic renderer requires ordinary text and two-dimensional drawing. Hardware acceleration is optional.

I would set a working memory target of well under 1 GB for ordinary exploration on the specified VM, with explicit resource limits and visible partial results when an unusually expensive input exceeds them. That is a design target to verify with representative repositories.

A scan never steals the user's reading position. If new information affects an open page, the selected row stays anchored.

---

## The five-step payment investigation

This is the acceptance test I would keep coming back to throughout development.

### Step 1 — Begin with something the colleague recognises

Open `Checkout`, then its outgoing HTTP references.

```text
 Checkout

     @ POST /payments
     @ GET  /payments
```

If a project author has supplied descriptions, show them alongside the routes.

```text
 POST /payments       Submit a payment
 GET  /payments       Look up a payment
```

A colleague can also supply their own business names as human annotations. The original names remain available alongside them.

Select POST.

### Step 2 — Follow submission

Follow the selected reference through the gateway, hub and service.

```text
 Checkout            POST /payments
     |
 Gateway             Post
     |
 Hub                 Submit
     |
 Payments            Submit
     +--- r> PaymentsEnabled
     |
 Sql                 dbo.Submit
     |
                     @ LEDGER
                     {Oracle}
```

Each step has an opening control for its evidence.

A contract match shows the calling address and offered address together. A source call shows the calling expression and declaration. A deployment declaration shows its author and supporting note.

The colleague can open the tunnel declaration without mistaking it for an executable instruction.

Hold this route.

### Step 3 — Follow lookup beside it

Return to the two routes and select GET.

Atlas preserves POST and aligns the shared locations.

```text
                       POST                  GET

 Gateway               Post                  Get

 Hub                   Submit                Lookup

 Payments              Submit                Lookup
                       PaymentsEnabled

 Sql                   dbo.Submit            dbo.Lookup
                       LEDGER                0 AS Balance

                       {Oracle}
```

Open `dbo.Lookup`. The relevant SQL appears, including the expression that supplies the balance.

The GET column acquires no Oracle reference from the neighbouring procedure. The two procedures happen to live in the same file.

### Step 4 — Ask the harder question

Select `PaymentsEnabled`, choose the held GET operation as the starting point, and select **All branches**.

Atlas now examines the evidence for that precise question.

```text
 GET /payments                         PaymentsEnabled
======================================================

 Gateway.Get                    0
 Hub.Lookup                     0
 PaymentService.Lookup          0
 dbo.Lookup                     0

 ? RequestFilter                unresolved

------------------------------------------------------
 Found 0           Open 1                Inconclusive
```

The result has three possible outcomes.

| Result | Meaning |
|---|---|
| Found | There is a supported chain to the relevant read or check. |
| Absent within scope | The supported analysis covered every relevant possibility in the stated scope and found no such reference. |
| Inconclusive | At least one relevant possibility remains open. |

This requires more than searching for a string.

The engine must retain which expressions belong to which declarations. Where a language permits it, deterministic text parsing follows branches, calls, bindings, literal values and straightforward aliases.

It considers relevant entry filters, shared initialization, middleware, configuration bindings and other possible ways into the operation. Unresolved dispatch, dynamic SQL, unsupported expressions and unavailable implementations remain open questions whenever they could affect the answer.

A link resolved only to a file cannot justify borrowing another function's calls.

A closed local result and an open end-to-end result can coexist.

```text
 PaymentService.Lookup       Absent within scope
 GET request end to end      Inconclusive
```

Select `0` to inspect the covered branches. Select `Open 1` to inspect the gap. Select a positive result to see its complete supporting chain.

The same discipline applies to the balance. `SELECT 0 AS Balance` supports an explanation of where that returned value comes from. Establishing that GET makes no Oracle contact anywhere requires a separate, sufficiently complete investigation.

**Atlas must be able to explain exactly what prevented a stronger answer.**

If the available text cannot establish a global negative, the investigation ends honestly there.

### Step 5 — Give the colleague the investigation

Choose **Share**, then **Offline copy** or **Print**.

The colleague opens the same two aligned routes, with POST still held and the unresolved filter visible. They can follow references, open the SQL, fold the technical details, and add a question.

For example:

> Does the disabled-payments message also appear when someone checks their balance?

They select the relevant commercial operation, hold the filter beside it, and save their arrangement with the question attached.

They send back a small view file.

Opening it restores the exact comparison, selection and question against the same edition. The original investigation remains available.

That round trip is a primary feature of the product.

---

## The 199-reference problem

Suppose two files have 199 distinct procedure references between them.

At rest, the page says:

```text
 PaymentRepository.cs           @ Payments.sql    199
```

Open `199`.

```text
 PaymentRepository.cs           Payments.sql
====================================================

 Find  [                              ]

     dbo.ApplyCredit
     dbo.CancelPayment
     dbo.FindAccount
     dbo.GetBalance
     dbo.GetHistory
     ...

----------------------------------------------------
 199 procedures                         264 call sites
```

Type `GetBalance`.

```text
 PaymentRepository.cs           Payments.sql
====================================================

 Find  [ GetBalance                   ]

     dbo.GetBalance                         3 sites

----------------------------------------------------
 1 of 199                              ... 198
```

Open the three sites, then follow one.

```text
 PaymentRepository.cs              Payments.sql

 617  cmd.CommandText =             904 CREATE PROCEDURE
      "dbo.GetBalance";   ------>       dbo.GetBalance
```

Only the selected connection is drawn.

The other 198 have neither vanished nor occupied any of the space needed to read the selected call. Selecting `198` restores the group. Back restores the previous query and position.

Likewise, for a caller using 130 of 373 offered procedures:

```text
 Called by PaymentRepository.cs       130
 Other procedures                     243
```

Both numbers open into their actual members.

Grouping is reversible bookkeeping. The original call sites, distinct destinations and resolution quality remain individually available.

---

# 5. Time belongs on the same page

Every completed scan is an edition.

The edition control can point at a saved scan, a permitted version-control revision, or another folder.

Hold an edition and select another.

## Reviewing eight changed files

The initial comparison folds unchanged material and preserves the containing hierarchy.

```text
 Finance                  R41  /  R42                 8 files
=================================================================

                    BEFORE               AFTER

 [v] Gateway
   ~ Routes.cs       Post, Get            Post, Get
   +                                      Limits.cs

 [v] Payments
   ~ Service.cs      Submit               Submit
   ~ Settings.cs     Enabled              PaymentsEnabled
   ~ Tests.cs        SubmitTests          SubmitTests

 [v] Database
   ~ Payments.sql    dbo.Submit           dbo.Submit
   +                                      Audit.sql
   - Legacy.sql      Legacy.sql

-----------------------------------------------------------------
 8 changed      3 systems      12 incoming references     ? 2
```

Unchanged siblings retain their established order and can be brought back with one action. Additions have an empty position on the left. Removals have an empty position on the right.

Opening `Settings.cs` exposes the changed lines in place. The margins show which existing callers referred to the old declaration and which now refer to the new one.

### What else could be affected?

Select a changed declaration and open its left margin.

Atlas distinguishes:

- Direct callers.
- Further callers reached through those callers.
- References that previously resolved and now fail.
- Newly ambiguous references.
- Contract changes across system boundaries.
- Possible effects that stop at incomplete evidence.

The reviewer can hold the changed procedure and follow one of its existing callers back to the web interface.

A potential dependency is presented as a possible effect. Actual runtime impact generally cannot be established from these files alone.

### When an AI agent is editing rapidly

An optional local watcher collects changes into a pending edition.

```text
 R42            8 files changed           Review
```

The page being read stays stable. The person decides when to bring the new edition alongside it.

Files that change during reading are retried or marked unsettled. An incomplete scan cannot masquerade as a coherent finished edition.

## Two folders with no common history

The comparison also works directly between `Game-A/` and `Game-B/`.

The matching order is deliberately conservative.

1. Corresponding paths.
2. Unique identical permitted text at different paths.
3. Matching declarations and substantial structural similarities.
4. Explicit human pairings.

Identical text at two addresses is strong evidence of identical content. It cannot establish the historical reason the second copy exists.

Possible moves receive a question mark. Duplicated or ambiguous matches remain available for inspection. A person can pair two files for comparison, and that pairing carries their attribution.

No common ancestor is invented.

---

# 6. What travels

There are four ways to carry the same investigation.

| Form | What it contains | What the recipient needs |
|---|---|---|
| Lightweight view | Edition identifier, addresses, folds, selected references, holds, filters and questions | The matching local atlas |
| Offline copy | Included observations, evidence, declarations, coverage, saved views and indexes | The offline reader |
| Print | The chosen arrangement, evidence, cross-references, coverage and edition identifier | Paper |
| Command | A reproducible selection or question with explicit scope and output choice | The local engine and corresponding inputs |

## Lightweight views

A view is small enough to attach to an internal message or represent as a local link.

Opening one never fetches anything. It refers only to an edition already available locally.

If the recipient has a different edition, Atlas says so and offers to show what still corresponds. It never silently redirects a question to different code.

## Offline copies

An offline copy is a self-contained data file. It can travel together with a portable, trusted reader suitable for the recipient's platform.

The reader requires neither repository access nor a running service.

The sender chooses between a complete atlas and a selected portion. The export preview shows exactly which systems, source excerpts, annotations and evidence will travel.

A selected portion carries visible boundaries.

```text
 dbo.Submit

     @ LEDGER
     {Oracle}

     ... 7 references outside this copy
```

A recipient cannot accidentally interpret a restricted export as a complete negative investigation.

Questions and presentation changes are saved separately from the original observations.

## Paper is a first-class destination

I would design pagination alongside the screen renderer.

Every printed sheet has:

- Its full containing address.
- Its edition.
- A readable fixed minimum text size.
- Stable page and row locators.
- Matching destination and return locators.
- The relevant coverage marks.
- Space for handwritten questions.

```text
 FINANCE / PAYMENTS                              R42   p.14
===========================================================

 A   POST /payments                    Gateway       06.C

 B   Submit
         r> PaymentsEnabled            Settings      17.B

 C       @ dbo.Submit                  Sql           23.A


-----------------------------------------------------------
 Return    Gateway 06.C                   Continue    23.A

 Notes
 __________________________________________________________
```

A long comparison can occupy facing sheets. A large investigation can become an indexed booklet.

Physical paper cannot perform a fresh query. It can preserve the investigation, provide cross-references through its included material, and let someone return a meaningful handwritten question using an exact address.

Atlas adds pages before it reduces text size.

---

# 7. Three audiences, one truth

The desktop application, command-line program, print renderer and automated checks all use the same local analysis and query engine.

The engine returns ordinary structured records containing the observations, their evidence, their scope and any unresolved possibilities.

The desktop chooses how to arrange them.

An agent can ask for them directly.

A pipeline can apply an explicit rule to the same result.

## Command-line examples

Build an edition:

```bash
atlas scan ./Finance --out finance-r42.atlas
```

List the offered HTTP routes:

```bash
atlas list finance-r42.atlas --kind http-route
```

Inspect one operation:

```bash
atlas show finance-r42.atlas \
  --at 'Gateway#GET /payments'
```

Ask the payment question and save it:

```bash
atlas trace finance-r42.atlas \
  --from 'Gateway#GET /payments' \
  --reads 'Payments#Settings.PaymentsEnabled' \
  --scope request \
  --all-branches \
  --save get-switch.view
```

The terminal might show:

```text
GET /payments

  Gateway.Get
  Hub.Lookup
  PaymentService.Lookup
  dbo.Lookup

  Reads found       0
  Unresolved        1
    RequestFilter   Gateway/Startup.cs  36

  INCONCLUSIVE
```

An AI coding agent can request the identical investigation as structured data.

```bash
atlas show finance-r42.atlas \
  --view get-switch.view \
  --format json
```

The structured result includes the individual source locations, resolution reasons, unresolved candidates and coverage behind those totals.

Compare unrelated folders:

```bash
atlas compare ./Game-A ./Game-B --out game-review.atlas
```

Check a saved question in a pipeline:

```bash
atlas check finance-r42.atlas \
  --view get-switch.view \
  --require absent
```

I would define distinct exit codes.

| Exit | Meaning |
|---|---|
| `0` | Requirement established within the specified scope |
| `1` | Contradictory evidence found |
| `2` | Insufficient evidence |
| `3` | Input, configuration or analysis failure |

An organization can decide how its pipeline treats insufficient evidence. Atlas preserves that distinction whichever policy it chooses.

Every meaningful selection in the graphical application offers **Copy command**. Every saved command-line investigation can be opened as a page.

A person can hand an agent the exact eight-file comparison they are looking at. The agent can return a view focused on the consequence it discovered.

There is no model inside Atlas.

---

# 8. Trust boundaries

The local-first requirement shapes the implementation as deeply as the page design does.

### Before reading

A trusted input boundary applies the user's exclusions before file contents are opened. An excluded directory is never descended into.

Excluded identities are kept out of the reader, index, history display, search results, diagnostics, evidence excerpts and exports. References in permitted text that would disclose those identities are suppressed or reduced to an anonymous scope boundary.

Where the operating system itself must enumerate a name to apply a rule, that operation belongs at the trusted boundary. A workplace requiring the application to encounter no excluded names whatsoever must supply a prefiltered filesystem view.

### While reading

- No compilation, builds, imports, project scripts or executable plugins.
- No execution of version-control hooks or repository-supplied filters.
- No following filesystem links outside the permitted scope.
- No active document content, embedded scripts or automatic external resource loading.
- No interpretation of a source string as a shell command.
- Bounded parsing, nesting, memory, file processing and decompression.
- Safe rendering of malformed text, misleading control characters and hostile filenames.

Binary assets receive inventory entries without executing or rendering their contents. Unsupported files remain visible.

History is subject to the same access restrictions. If historical material cannot be inspected without crossing a forbidden boundary, its coverage remains incomplete.

### While sharing

A link can select data already available to the reader. It cannot issue arbitrary commands or authorize access to another directory.

A data copy cannot supply executable reader code.

There are no network requests, accounts, telemetry, remote fonts, background update checks or server processes.

Indexes and saved editions remain under the user's control. Deleting an atlas leaves the original project untouched.

### Human knowledge has a home

A person can add a declaration by selecting one or two items and choosing the relationship.

```text
 {LEDGER = Oracle}

 Declared by     M. Chen
 Applies to      Production
 Evidence        Deployment inventory, section 4
 Recorded        2026-12-10
```

Declarations can describe planned services, business ownership, infrastructure, alternative addresses, operational assumptions and reasons for grouping systems.

They can be revised, withdrawn and compared across editions.

If the scanned evidence changes beneath a confirmation, the confirmation becomes visibly due for review. A human decision never silently hardens into a scanned fact.

---

# 9. The four hardest trade-offs

## 1. Seeing the whole system versus telling the whole truth

A complete drawing of 45,000 files can be perfectly accurate and practically useless.

A beautifully simplified architecture diagram can be immediately understandable and profoundly misleading.

My resolution is **reversible folding at the original addresses**.

Every summary is an exact collection of underlying observations. Counts survive folding. Ambiguity survives folding. Internal dependencies survive folding. Selecting a collection exposes its members.

The cost is that there is no magical single picture in which a person understands an entire enterprise.

There is a picture in which they can always find out more without losing their place.

## 2. Effortless exploration versus rigorous evidence

People want to follow a payment by clicking through five familiar names. Reliable reasoning requires distinctions between calls, contracts, shared files, conditional execution, unavailable implementations and deployment assumptions.

I would put that complexity into the **permission to continue a line**.

A person can explore freely. Atlas draws a supported continuation only when the underlying evidence connects the incoming operation to the outgoing reference.

Where it cannot establish that connection, the person encounters a selectable gap.

The cost is an occasional inconclusive answer precisely when somebody most wants reassurance. That is a cost I would willingly pay.

## 3. Stable orientation versus efficient use of space

Automatically rearranging a diagram can use the available screen beautifully. It can also destroy a person's entire understanding of where they are.

My resolution is **stable addresses, anchored selections and visible origins**.

Opening an item expands it in place. Following retains the departure point. Comparing preserves corresponding positions. New editions wait for deliberate introduction.

The cost is more white space, occasional scrolling and extra printed pages.

The person gets to spend their mental effort understanding the software.

## 4. One shared truth versus different audiences and restricted access

A developer may need source lines. A business colleague may need six operation names. A pipeline needs a reproducible answer. A regulated workplace may forbid some material from leaving the original machine.

My resolution is **separate observations, arrangements and disclosure boundaries**.

The observations retain their meaning everywhere. The arrangement determines what receives attention. The disclosure boundary determines what is physically available.

An exported subset carries evidence of its limits. A colleague can simplify the presentation and add business language without rewriting the observations. An agent can examine the same records without interpreting a screenshot.

The cost is that a recipient may need to ask for additional material, and Atlas must refuse conclusions that the recipient's copy cannot independently support.

---

# The test I would use to judge the finished product

Give a developer an unfamiliar project on Monday.

Let them find a particular operation, follow its relationships, uncover one uncertainty and save the investigation.

On Tuesday, let an AI coding agent change the project substantially.

On Wednesday, hand the developer the new edition. They should be able to reopen Monday's investigation, see precisely what changed beneath it, and determine which parts of their previous understanding still hold.

Then give a business colleague a printed copy of that investigation. Ask them to point to where they believe a payment can be stopped, and to return one question about it.

If the developer, the colleague and the coding agent can all refer to the same operation, the same evidence and the same uncertainty, Atlas has done its job.

**The enduring artifact is the person's understanding of the software, with the evidence still attached.**