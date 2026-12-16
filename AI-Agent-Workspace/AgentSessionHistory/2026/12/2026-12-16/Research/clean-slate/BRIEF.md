# Greenfield Design Challenge (Pure Problem Brief — No Tools, No Filesystem)

Do NOT inspect any directory, search any files, or call any tools. Design purely from first principles in response to the problem below. Write in clear, concrete, everyday English — explain what a person actually sees and does on screen or at the command line, avoiding buzzwords and invented acronyms.

---

## 1. The Human Problem

Software grows faster than anyone can hold in their head — especially now that AI coding agents write and edit files at machine speed — and hand-drawn architecture diagrams rot within days.

Design from scratch a tool that solves two intertwined human needs:
1. **Prevent a person's understanding of their own software from running away from them** — whether it is a single unfamiliar folder of code or a sprawling multi-system enterprise estate that changes over time.
2. **Let them show a non-software colleague what a system does so the colleague *sees it* the same way**, can explore on their own without breaking anything, and can send a useful view or counter-question back.

## 2. Raw Ingredients Available (Read as Text Only — Never Built or Run)

Your software reads files strictly as text (never compiling, building, or executing the scanned code, and using no AI model inside the tool). From plain text alone across many languages (TypeScript/JS, C#, Python, Java, Go, Rust, C/C++, Ruby, PowerShell, SQL, XML/JSON config, manifests, Markdown docs, plus binary assets and unrecognized file formats), it can reliably extract:
- **Containment & kinds:** The real folder tree and every file inside it (code, tests, documentation, configuration, assets, plus files in languages we cannot parse or can only partly parse).
- **Surfaces & references:** What each file offers publicly (functions, types, HTTP/RPC routes, database tables/procedures, configuration keys, document headings) and what it uses from other files. Sometimes text analysis proves an exact symbol-to-symbol link; sometimes it can only prove a file-to-file link; sometimes a call names something missing, excluded, or matching several candidates.
- **Cross-system contracts & addresses:** Endpoints, routes, or database objects offered by one system and named in configuration or code by another.
- **Change over time:** Version-control history (commits, renames, additions, edits, removals) — AND the case of two diverged folders of the same project with *no* shared version history (for example, two separate snapshots of a game).
- **Human-declared context:** Things no static scan of files can ever know — a third-party database whose source we do not have, a network tunnel, deployment hostnames, a planned service, or why separate systems belong together in the business. Humans must be able to declare or confirm these alongside scanned facts without ever blurring a human claim with a scanned observation.

## 3. Five Real-World Stress Tests Your Design Must Handle

1. **Cold first visit (20 to 45,000 files):** Point the tool at a cold, unannotated folder with zero setup. A stranger gets oriented immediately without reading a manual or tutorial, and can keep exploring at 10,000+ files without the tool freezing or turning into an unreadable hairball.
2. **Multi-system payment trace (including negative proof & a non-software colleague):** A regulated enterprise estate spans a browser web app → REST API gateway → on-prem RPC service hub → business service → SQL Server stored procedures → an external Oracle database (plus shared libraries and a network tunnel). Both `POST` (submit payment) and `GET` (look up payment) touch the exact same files, yet only `POST` checks a global `PaymentsEnabled` switch, and `GET` returns balance `0` rather than reading Oracle. Someone must be able to:
   - follow a payment across systems,
   - prove whether `GET` needs `PaymentsEnabled` (and see honestly where static text analysis stops, without falsely claiming `GET` reads Oracle),
   - hand a colleague a view they can open on another screen — or print onto physical paper for a conference table — and let that colleague poke around and send back a view of their own.
3. **Crowded real-world hub:** One caller invokes 130 database procedures out of 373 in a 45,000-file repo, or two files share 199 distinct procedure references. How does someone follow *one* specific call cleanly without drowning in the other 198, and still recover the group?
4. **Code review / change comprehension:** An AI agent or developer just edited 8 files across 3 subsystems. Show before-and-after (and what else could be affected) while keeping unchanged context steady, shareable offline for a reviewer.
5. **Three audiences, one truth:** A person at the screen (developer or non-software colleague), an AI coding agent at the command line, and an unattended CI pipeline — each getting the exact same underlying facts in the format that suits them.

## 4. Hard Real-World Constraints

- **Local-first & zero network:** Must survive a heavily audited PCI-DSS workplace. Runs completely offline from files the user holds (no account, no cloud, no telemetry, no remote server, no built-in LLM). Deliberately excluded files are never read and never even named. Safe against malformed or hostile files/links.
- **Weak hardware & every input:** Must run comfortably on an 8 GB RAM work VM with weak/unknown graphics, across desktop, narrow phone windows, mouse, keyboard, touch, AND a simple discrete-focus model (like a gamepad — no twitchy hover-hunting required!).
- **Almost no words of ours on screen:** The scanned project's own file names, symbols, and author comments should do almost all the talking. No tutorials or explainer paragraphs sitting on screen. Zero emoji. Every visible name must be cleanly selectable and copy-pasteable.
- **Visual honesty & comfort:** Works for colour-vision differences and in monochrome/print; never shrinks text below readable size just to cram more in; never makes an ugly codebase look tidy; keeps orientation rock-solid across motion (note: the tool's creator has borderline aphantasia, so people cannot be expected to hold invisible spatial structure in their head across jumps); favors *fading what is irrelevant* over boosting everything; easy to start on minute one yet rewards long-term mastery so learning System A makes you faster on System B.

## 5. Six Guiding Values (Which Deliberately Pull Against Each Other)

1. **A person can see it:** Read at a glance and explored without getting lost, even by a non-software colleague; almost no words of our own on screen.
2. **The map does not lie:** Nothing drawn that the code does not justify; ugly code draws ugly; everything unread, left out, hidden, ambiguous, or human-declared is stated honestly.
3. **It is yours:** Local-first, zero network, your code never built or run, your choices honoured, nothing done in silence, everything reversible, self-contained copies you hold.
4. **It meets you where you are:** Weak machine, unannotated code, unexpected language; human at the page, agent at the CLI, pipeline unattended — each gets the full truth.
5. **As simple as possible, and no simpler:** One source of facts, one engine, a small set of humble composable mechanics woven across every scale and task rather than bolted-on modes.
6. **Do it the right way:** Whole and at its cause, no minimum-viable shortcuts.

---

## What to Design (Be Concrete and Opinionated!)

Design this software from a completely blank slate. Give us:

1. **The Core Spatial & Conceptual Model:** What is the single unifying object or metaphor across systems, folders, files, symbols, and time? How many views/surfaces exist in your design (one? two? three?) and *why* that exact number? Draw crisp ASCII diagrams of what the screen looks like at (a) multi-system estate scale, (b) single-system/folder scale, and (c) close-up reading/comparison scale.
2. **The Minimal Interaction Grammar:** What are the exact user gestures/verbs (hover/focus, click, open, hold, follow, back/undo), and how do they stay identical across desktop mouse, narrow phone, keyboard/gamepad, and print?
3. **Visual Language Without Our Prose:** How do you visually distinguish *offers vs. uses*, *file kinds*, *build dependencies vs. runtime calls*, *scanned facts vs. human declarations vs. uncertain candidates*, *hidden/omitted items*, and *change over time* — without filling the screen with our text, and surviving monochrome print?
4. **Cold Start, Sharing, Change Review & CLI Parity:** What appears at second 0 on a cold folder (and on an empty launch)? What travels in a lightweight link vs. a standalone offline copy vs. a printout vs. a CLI command? Walk through the exact 5-step experience of the **POST vs. GET payment trace** above.
5. **The Four Hardest Trade-Offs You Refused to Dodge:** Name the 4 places where the six values collided hardest in your design, and explain the exact inversion or composition you chose to resolve (or honestly pay for) each tension.
