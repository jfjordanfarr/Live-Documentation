# Where the project is going

_December 28, 2026. Start with [what comes next](#next), then [what is still open](#open-with-the-owner). [The specs](../../docs/architecture/explorer-shell.md) describe today's product, [the decisions log](../../docs/architecture/architectural-decisions.md#purpose) explains consequential choices, [the narrative](narrative.md) follows changes of mind, and [ideas](ideas.md) holds what nobody has chosen yet. What each day built is in that day's summary and in git, not here._

## Next

A regular colleague should be able to hold a whole system by exploring it: what is this made of, what does it touch, down to the last plain detail, without getting lost, and then hand the same view to somebody else. [The owner's year, read whole](../AgentSessionHistory/2026/12/2026-12-22/Research/the-year/README.md), says this from its first week to its last. It also says one thing about how the map should feel, many times over, and everything below is ranked by it:

1. A thing stays closed until you open it, and a closed thing shows that it holds something.
2. Pressing opens it where it is, and what it held comes out around it. Pressing again puts it back.
3. What you pressed stays put. The world makes room.
4. Nothing is drawn until you ask. What you asked for stays. What it is not about fades.
5. The same press means the same thing at every size.
6. What belongs together stands together and lines up. The five above are about pressing; this one is about looking. It comes from [the third reading of the year](../AgentSessionHistory/2026/12/2026-12-24/Research/the-year/README.md).

Three questions from 2025 are still the test of an answer: [what else could this edit affect?](../AgentSessionHistory/2025/10/2025-10-19/2025-10-19.md#L2140) [Can I trace a value from the page back to its setting?](../AgentSessionHistory/2025/11/2025-11-17/2025-11-17.md#L493) [Can I show that no path was found in the direction I asked?](../AgentSessionHistory/2025/12/2025-12-18/2025-12-18.3.md#L165) The second is answered since December 23 on all four of our samples of it ([what was run](../AgentSessionHistory/2026/12/2026-12-23/Research/the-year-again/peer-notes.md#the-owners-own-first-test-tried-today)). [The person who needs the answer](../AgentSessionHistory/2026/09/2026-09-26/2026-09-26.1.md#L177) may not have the code.

[Getting it right comes before any deadline](../AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1). [Never shrink a design around a guess at how long it takes](../AgentSessionHistory/2026/12/2026-12-16/2026-12-16.1.record.md#turn-13-2026-12-16t010324z). Prove it on public projects, never on the owner's work. Colleagues' time and reading exercises are not available; judge pictures by [this procedure](../AgentSessionHistory/2026/12/2026-12-22/Research/seeing/README.md) and show them early.

### Chosen on December 26

_From the owner's answers to [the reading of every session](../AgentSessionHistory/2026/12/2026-12-26/Research/whole-archive-read/README.md), "This is awesome. I am thrilled to see this", and [that night](../AgentSessionHistory/2026/12/2026-12-26/2026-12-26.1.md#owner--2026-12-26-2358-utc). In this order, before the ranked work below. The first two begin on [a page of their own](../AgentSessionHistory/2026/12/2026-12-26/Research/light-and-words/README.md), with the owner's words, what the code does today, and the first trial._

1. **Light that comes in from outside, and through it a better way into a building.** Built on December 27: "HOLY MOLY, yes! That is incredibly cool to see!" ([before and after](../AgentSessionHistory/2026/12/2026-12-27/Research/daylight/README.md)). What they hunger for: "total transition from 3D world map to 3D local map to 2D local map without nearly any perception of being teleported", and to know "your world map _neighborhood_ from inside … just by the shadows and bounce lighting and colorations" ([Dec 27](../AgentSessionHistory/2026/12/2026-12-27/2026-12-27.1.md)). [One floor under one camera](../AgentSessionHistory/2026/12/2026-12-27/Research/one-floor/README.md) is built that day and waits for their eye. Open: a room still holds the closed folders of the whole scan inside one system's walls; a window does not yet look toward the neighbour whose wire comes through it. On [December 28](../AgentSessionHistory/2026/12/2026-12-28/2026-12-28.1.record.md) the owner was "excited at the transition between 3D local map and world map", and, once [the wheel was explained](../AgentSessionHistory/2026/12/2026-12-28/Research/wheel/README.md), judged it: "Scrolling in and out of the world map feels quite good! … the idea is solid. This is a real improvement." It stutters while things update. From 2D to 3D they strongly suspect another mechanism, or a board of its own. So [a plan that leans into the room](../AgentSessionHistory/2026/12/2026-12-27/Research/one-map/README.md) is one candidate and not the next step.
2. **Words on the cards stay, on by default,** with "Off" one press away and in a link's gift. Settled by the owner on [December 27](../AgentSessionHistory/2026/12/2026-12-27/2026-12-27.1.md).
3. **A found path is told step by step,** from the search bar, a link and the command line, since December 27: "the singular best "walkthrough" experience I've had with our software, work ripoff or the hand-built one here". Its strip of cards stays, for the picture of a whole way in one view, which the owner asked for on December 12.
4. **One skin, one meaning.** In 3D a skin becomes always a folder, and a group shows by nearness. The owner refused a grouping that looks like a folder on [December 3](../AgentSessionHistory/2026/12/2026-12-03/2026-12-03.1.record.md#L1543); [the same five files today](../AgentSessionHistory/2026/12/2026-12-26/Screenshots/the-same-files-in-2d-and-3d.jpg). **Waits for the owner's eye:** [three forms of one room](../AgentSessionHistory/2026/12/2026-12-28/Research/one-skin/README.md). Recommended: in Flow only closed folders wear one. Against it speaks that the owner has loved the soft shapes.
5. **Follow one value.** Built on December 28 and not yet seen by the owner: a press on the field `amount` of the payment page lists every place of the same name, down to the column, as a likeness and not a use, and one more shows them all ([how, and what is left](../AgentSessionHistory/2026/12/2026-12-28/Research/follow-a-value/README.md)). Open: whether to tell the way as a story.
6. **Say what is missing.** Built on December 28 and not yet seen by the owner: an empty frame where the file should stand, a list in the Knowledge Center, and `inspect` says who names it ([how, and what it found in six public projects](../AgentSessionHistory/2026/12/2026-12-28/Research/missing-files/README.md)). Open: 3D does not show it in the room. Wished for since [October 24](../AgentSessionHistory/2025/10/2025-10-24/2025-10-24.md#L1784) and [December 9, 2025](../AgentSessionHistory/2025/12/2025-12-09/2025-12-09.2.md#L263).

**Stories stay,** "_just_ like my "walkthroughs" in the world map ripoff! Awesome!" [What was seen and is open](../AgentSessionHistory/2026/12/2026-12-26/Research/stories/README.md). Next for them: a night's changes told as a story, and one of this repository.

**Also answered.** The [Knowledge Center](../../docs/architecture/explorer-shell.md) is for a stranger on the first visit, and afterwards "the data-centric hub for the process of scanning things, and the findings from those scans". [The day of removals](../AgentSessionHistory/2026/12/2026-12-26/Research/removals/README.md) may be planned. [How large a thing the software can handle](../AgentSessionHistory/2026/12/2026-12-26/Research/limits/README.md) is measured on a strong machine: opening, handing over, finding a path and closed folders in 3D hold at 45,000 files; six to twelve files held in 2D, 400 loose files in 3D and 200 systems on a board do not. The archive may move to a repository of its own before a release, whose day the owner will know "from feel". The archive's plain descriptions of the owner's work are no worry to them.

**A link carries the board by night** since December 28, as [asked on December 18](../AgentSessionHistory/2026/12/2026-12-18/2026-12-18.1.record.md#turn-12-2026-12-18t162559z), with the quiet sign and the way back to one's own settings that the owner asked for next. **Faults that need no answer:** three Dependabot pull requests stand open since December 5 and 19.

### Ranked next work

1. **The 2D map of what is held: three things the owner named as open** on [December 24](../AgentSessionHistory/2026/12/2026-12-24/2026-12-24.1.md): "There is still much to settle in the design of the 2D local map." Folder outlines and one card width are in since that day, chosen by the owner from three forms ([how](../AgentSessionHistory/2026/12/2026-12-24/Research/folder-outlines/README.md)). [What pulls on the layout](../AgentSessionHistory/2026/12/2026-12-24/Research/layout-forces/README.md) is written down with the owner's words for each force; its prices are where we start, and none of them is settled.
   - **Data models that open to the last plain type.** Tried as a box under the name, inside the card, in place of a sheet under it ([pictures and patch](../AgentSessionHistory/2026/12/2026-12-24/Research/names-in-place/README.md)). It waits for the owner's eye.
   - **A large map that reads at a glance.** Of six and twelve files held: "none are layouts that I truly love and understand at a glance" ([Dec 24](../AgentSessionHistory/2026/12/2026-12-24/2026-12-24.1.md#owner--2026-12-24-2222-utc--sent-while-claude-was-working)); with roads on, "[s]ome emergent structure is visible. But it's still very very rough" ([that night](../AgentSessionHistory/2026/12/2026-12-24/2026-12-24.1.md#owner--2026-12-25-0047-utc)). Tried and not judged by themselves: fewer neighbours for each further file held, and all that is not held quiet far out ([pictures and counts](../AgentSessionHistory/2026/12/2026-12-24/Research/follow-the-lines/README.md#as-many-neighbours-as-one-can-take-in)). Speed comes after: "not until we have layouts we love".
   - **Cycles.** Since December 24 a file of the circle stands twice, joined by a dotted thread, and no line leads back: the owner's own idea, "quantum teleportation/entanglement" ([53 circles measured](../AgentSessionHistory/2026/12/2026-12-24/Research/follow-the-lines/README.md#a-file-that-stands-twice)). Open: a twin's other half can be hidden in "+43 files".
   - **Things that stay where they are while the map grows.** The owner's hypothesis of December 24: reward the layouts that move least, and maps grown from different files may add up to one thing, which is a way from 2D to 3D. Rewarding it is in the product; adding up does not work yet, and one order for the whole scan is a beginning ([measured](../AgentSessionHistory/2026/12/2026-12-24/Research/follow-the-lines/README.md#staying-put)).
   - **From 3D to 2D and back.** Balls become cards and skins become outlines since December 24. Still to do: work 5 below.
   - Any further change to what a card shows or where a line ends: pictures first.
   - Not built: a mark on the wire itself where it means *being* something (extends, implements) and not calling it. Also gone since December 22: the small curl at the pin of a name that its own file uses. The owner wants people to see a file ["that is heavily self-referential"](../AgentSessionHistory/2026/12/2026-12-13/2026-12-13.1.record.md#L1586).
2. **One press, at every size.** What came out says how it closes: a chevron that points down, and a cross at the corner. A file pressed on a folder's line is held, and the same line pressed again lets it go. In 3D too a second press lets go again. From December 17 it had opened the reader ([how that came about](../AgentSessionHistory/2026/12/2026-12-23/Research/one-press/README.md)). Still to do, in this order:
   - On the World Map and in 3D, keep the pressed thing under the hand and step back only as far as its neighbours need, as 2D does. The camera now carries it 150 to 550 px away, so taking a press back means looking for it first. The line of names at the lower left, in every view since December 24, leads back to what was pressed last and so answers the same need from the other side.
   - The grid of a folder and the picture of a path still use the older renderer, with its own layout search. All three share one solver since December 24. Bring the two into the new form, then remove that search.
3. **Follow one connection without losing it; then wires as roads.** The owner's idea of December 22: lines that run side by side join into one whose thickness says how many it carries, and [every row's height is a whole step or a simple fraction of one unit](../AgentSessionHistory/2026/12/2026-12-22/2026-12-22.1.md#owner--2026-12-22-2230-utc--sent-while-claude-was-working). They asked for the first on [October 5](../AgentSessionHistory/2026/10/2026-10-05/2026-10-05.1.record.md) and for ["highly *quantized*"](../AgentSessionHistory/2026/09/2026-09-30/2026-09-30.2.record.md#L1859) steps before that. The card has had its steps, both ways, since December 24. [The first trial](../AgentSessionHistory/2026/12/2026-12-22/Research/roads/README.md) did not win. [The owner](../AgentSessionHistory/2026/12/2026-12-22/2026-12-22.1.md#owner--2026-12-23-0122-utc): the thickness is what they meant, but "the collapsing has been overaggressive", following a connection got harder, and it is not yet better than the best map so far. It may still be the better *system* once tuned.
   - [The trial of December 23](../AgentSessionHistory/2026/12/2026-12-23/Research/following-a-line/README.md) starts from the other end: names share a line only when they lead to the very same names on the other card, so that no road offers a way the code does not make. It is a patch against the map of the day before, and we no longer propose it: wires run from pin to pin again.
   - **Roads as one wire, and one force among the others**, the owner's question and then their verdict of [December 24](../AgentSessionHistory/2026/12/2026-12-24/2026-12-24.1.md#owner--2026-12-24-1943-utc): "wire bundles whose thickness linearly indicated the number of combined wires in the bundle", with a panel to go along any of them. [The second trial](../AgentSessionHistory/2026/12/2026-12-24/Research/shared-roads/README.md) did this for each held file. On small maps the owner saw ["almost no benefit"](../AgentSessionHistory/2026/12/2026-12-24/2026-12-24.1.md#owner--2026-12-24-2042-utc): roads are for "_enormous_ 2D Local maps", as "a _broad_/major organizer".
   - **Following a line is settled for now, by use:** "The interaction model … is a joy" ([Dec 24](../AgentSessionHistory/2026/12/2026-12-24/2026-12-24.1.md#owner--2026-12-24-2234-utc--sent-while-claude-was-working)). A press on a name holds its light and moves nothing; one small panel for a file, a name or a wire leads to the other ends, in 2D and 3D ([how, and what it took away](../AgentSessionHistory/2026/12/2026-12-24/Research/follow-the-lines/README.md)).
   - **Roads are in the product and off, and not complete.** A road runs from one folder to another and only where it is far. Whether one connection can be followed "[d]epends on the zoom level and whether you mean by eye or not" ([Dec 24](../AgentSessionHistory/2026/12/2026-12-24/2026-12-24.1.md#owner--2026-12-25-0047-utc)). First: [no road over a card, and roads side by side told apart](../AgentSessionHistory/2026/12/2026-12-24/Research/follow-the-lines/README.md#what-the-owner-said-of-roads-on-a-large-map).
   - **Twelve files held at once** take 9 to 14 seconds to open. The solver gives the same answers three times as fast as before; the rest is how many orders it tries, and with twins how many ways to split.
4. **Ride a whole story.** Since December 22 a press on the name at a wire's end takes the camera there along the wire, and any other input stops it ([spec](../../docs/architecture/explorer-2d-local-map.md)). Its pace, 0.45 to 2.6 seconds, ["Feels good!"](../AgentSessionHistory/2026/12/2026-12-22/2026-12-22.1.md#owner--2026-12-23-0122-utc) The owner wants more of it: "Automatic camera following would make narrativizing the flow of data when sharing with a colleague very very easy, especially if we can get the camera to behave well going up and down semantic zoom levels" ([Dec 22](../AgentSessionHistory/2026/12/2026-12-22/2026-12-22.1.md#owner--2026-12-22-2218-utc--sent-while-claude-was-working)). They also want to take control away from the person as little as possible. So: ride a path of several wires, one after another; let the zoom differ at each stop; let a link begin the ride. [Close in it was once "quite the rollercoaster ride"](../AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#L4644).
5. **Turn the wait into the way.** Going between 3D and 2D, fly into the held sphere until it fills most of the window and becomes its card; arrange everything else while nobody can see it; then step back. Since December 24 a folder's skin becomes its outline and the balls in it become cards. Files that 3D's Structure leaves out still come from nowhere, and an open folder's skin in Structure does not travel yet. The owner on December 22, and [on October 2](../AgentSessionHistory/2026/10/2026-10-02/2026-10-02.1.record.md#L927): "When I zoom up on a little sphere in that galaxy, does it grow into a card". [Crossing by zoom alone had "felt crappy"](../AgentSessionHistory/2026/10/2026-10-31/2026-10-31.1.record.md#L125); since December 27 the wheel leads across, by the owner's own rule for it. The owner on [December 23](../AgentSessionHistory/2026/12/2026-12-22/2026-12-22.1.md#owner--2026-12-23-0122-utc) widened it to every border of 3D, the World Map's too, and called 3D "the most computationally expensive of our layouts, so far". It pays most on the way *to* 3D: with a graphics card a held payment service takes 6 seconds to come to rest there, `pathfind.ts` 12 and the client folder 16, and the way back to 2D under a second (three runs each, December 23). Drawn without the card, the payment service took 17 to 20. The owner's idea of [December 27](../AgentSessionHistory/2026/12/2026-12-27/Research/settle-ahead/README.md): settle the rooms in the background while one is on the board. It goes to a session of its own, with Gemini 4 Neon, as does speed in general.
6. **The answer survives a change of scale.** Opening a system from the World Map while a wire or a door is held should keep that answer pinned in 2D. Going back should give the board back as it was. The [three standalone trials of December 17](../AgentSessionHistory/2026/12/2026-12-17/2026-12-17.1.record.md#turn-4-2026-12-17t062516z) were rejected, so try it in the real Explorer, on real scans.
7. **3D that shows weight and can be learned.** A file's cloud now grows with what uses it and its sphere with what it holds, and [the two read apart](../AgentSessionHistory/2026/12/2026-12-22/Screenshots/README.md); the owner found that view ["actually quite cool to look at"](../AgentSessionHistory/2026/12/2026-12-22/2026-12-22.1.md#owner--2026-12-23-0122-utc). **The measured distances stay the default.** On [October 24](../AgentSessionHistory/2026/10/2026-10-24/2026-10-24.1.record.md#L28) the owner hoped that distances and wires measured from the code would give "something rather more biological looking emergently", and on [December 23](../AgentSessionHistory/2026/12/2026-12-23/2026-12-23.1.md#owner--2026-12-23-0149-utc) they "had a blast with the biological-looking view of the very-very-measured 3D local map".
   - Whether 3D also needs a rhythm is open; the owner says they "could be entirely wrong" about it. We had asked them to choose between measured distances and one equal distance. They meant neither: steps are a "potentially useful middleground", a few distances that still say how closely two files are tied.
   - Give steps a fair trial. [The first](../AgentSessionHistory/2026/12/2026-12-22/Research/rhythm/README.md) was set aside on a score that only one equal distance can win. Ask instead whether each distance can be told from the others, and whether a person finds a file again.
   - After that, one common way up. Finding a file again once you know the map is [still unsolved](../AgentSessionHistory/2026/12/2026-12-17/2026-12-17.1.record.md#turn-4-2026-12-17t062516z), and so is the 3D layout as a whole.
8. **Say which method is called.** 90% of C# connections end at the class ([measured](../AgentSessionHistory/2026/12/2026-12-22/Research/public-surface/README.md)). Measure against the C# compiler how many could be tied to the method.
9. **Close what is left at the security and privacy boundaries.** Keep `pack --scope` hidden until its byte tests pass. Two narrow cases remain: a nested `.gitignore` on paths Git reports, and a C++ `ns::free_fn()` that reads like `Class::method()`.
10. **Boards.** Try [this repository's own board](../../board.md) with fresh readers. Keep requests to a deployment host, duplicate targets and [both transport declarations](../AgentSessionHistory/2026/12/2026-12-13/Research/door-meaning/repair/README.md) apart. For systems without source, say when a path crosses a box nobody has read: finding a path refuses to, slicing still does it without saying so.
11. **Weak machines and long waits.** Drawing a large scene without a GPU [still blocks input for seconds](../AgentSessionHistory/2026/12/2026-12-19/Probes/map-details/audit/README.md), and opening 1,089 files in 3D [took 27 s](../AgentSessionHistory/2026/12/2026-12-12/Probes/seeing-families/README.md). The browser gate took 24.6 minutes on December 23, inside the target of [30](../AgentSessionHistory/2026/12/2026-12-11/2026-12-11.1.record.md#L1214).
12. **Readers.** Four gaps seen in public projects: utPLSQL's `.pks` and `.pkb`, DNN's `.SqlDataProvider`, SQL inside mojoPortal's `.config`, and Visual Basic. Then the base a C++ or a PowerShell class builds on, what a Python and a Rust name leads to by the language's own rules, and Rust's documentation links. Run `npm run proof:real-repositories -- --strict` before a reader change reaches `main`.

## Open with the owner

### Seven questions that only use can settle

[Read out of the owner's year](../AgentSessionHistory/2026/12/2026-12-23/Research/the-year-again/README.md#what-nobody-knows-yet) on December 23, by two readers apart. The owner has changed their mind on each by using something, so more reading will not settle it. Build the smallest real thing named here, and hand it over to be used.

1. **When someone follows a path, who drives?** One payment, there and back, from one link: ridden, stepped, and flat. Ranked work 4.
2. **Is one press one thing at every size?** A second press now lets go in all three views. What is left ([the same presses, filmed](../AgentSessionHistory/2026/12/2026-12-23/Research/one-press/README.md#what-is-left)): on the World Map and in 3D the thing pressed ends 150 to 550 px from the hand, while in 2D the same press in the same spot takes itself back in nine of ten. A press on the rest of a 2D card keeps the light on that file since December 24.
3. **How much may the board move as more is held?** The same three files held one after another, in two arrangements.
4. **How far may lines join before one is lost?** Partly answered on December 23: lines that no longer start at a name's own pin were "incredibly confus[ing]". They now share a way only where they share a pin. Ranked work 3.
5. **Is 3D a place or a portrait?** Find a file, close the page, find it again the next day after a commit.
6. **How is a change handed over?** One night's own work, before and after, as a link. We found no sign that the owner was ever handed a change this way, and today they could not be: a link carries one moment (`ask.when`) and no pair of them.
7. **What does one line on the World Map mean?** Do on our estate board what the owner does on the map they made at work, and say what is missing first.

### Crystallized Waffling & Unresolved Design Fault Lines

[The owner's nineteen recurring design tensions](../AgentSessionHistory/2026/11/2026-11-29/Research/fault-lines/README.md) test every choice (*"They are things which should haunt us"*, Dec 3). These are the ones still open. Most wait for the owner's eye on the real page, so bring a picture or a film with each.

1. **The hand.**
   - Dragging empty ground moves the map in every view. The owner called that ["okay"](../AgentSessionHistory/2026/12/2026-12-17/2026-12-17.1.record.md#turn-4-2026-12-17t062516z), and 3D may still want turning first.
   - Does a shared link ever carry the zoom?
   - Should the first pin frame itself, and what does "Reset zoom" promise?
2. **2D and 3D together.**
   - **One picture at every size.** The owner asked on [December 24](../AgentSessionHistory/2026/12/2026-12-24/2026-12-24.1.md#owner--2026-12-24-0255-utc--sent-while-claude-was-working) whether cell, atom, organism, windows, sun and moon can be one thing from the World Map down to a symbol. Proposed that day by root and peer: *a thing is a skin with openings; lines meet only at the openings, light comes in only through them, and past the skin are smaller things of the same kind.* A file is a cell, a scan the organism, a system the house it lives in; the cloud round a file stays a measure of how much it is used. Where our maps still break it, worst first: a ball in 3D shows none of its openings at rest; one skin means a folder in Structure and a group in Flow; files that the room does not show come from nowhere; the World Map's doors and the cards of 2D are mirror images; "uses" points four ways. Not to do: skins or a moon where nothing was measured.
   - [Is 2D its own board, or the 3D scene seen from above?](../AgentSessionHistory/2026/12/2026-12-16/Research/grand-unification/wave2-spec.md#5-the-isolate-board-2d-cards) The owner has asked for both ([Dec 13](../AgentSessionHistory/2026/12/2026-12-13/2026-12-13.1.record.md#turn-15), [the same day](../AgentSessionHistory/2026/12/2026-12-13/2026-12-13.1.record.md#turn-18)), and leans to its own since [Dec 16](../AgentSessionHistory/2026/12/2026-12-16/2026-12-16.1.record.md#L502), again on [Dec 28](../AgentSessionHistory/2026/12/2026-12-28/2026-12-28.1.record.md).
   - Does the `Paper` theme become print only ([Dec 15](../AgentSessionHistory/2026/12/2026-12-15/2026-12-15.1.record.md#turn-27-2026-12-15t160044z))?
   - 3D spheres are coloured by kind of file and their lines are neutral. Should the ends of a held line carry the colours for offers and uses in every view?
   - A ring marks files that tests or documents back. Should an image or a prefab in a Unity project get one ([Dec 7](../AgentSessionHistory/2026/12/2026-12-07/2026-12-07.1.record.md#turn-2))? The same rings frame most cards of a well-tested folder, where they tell nothing apart.
   - Clear glass with a little reflected light won for windows; [blur lost](../AgentSessionHistory/2026/12/2026-12-16/Probes/visual-unification-wave2/README.md), because bright blurred neighbours shout over the sharp subject.
3. **The World Map.**
   - How large is a system with no visible offers beside one whose source was never read? [Shapes](../AgentSessionHistory/2026/12/2026-12-13/2026-12-13.1.record.md#turn-21) and [interiors measured from the code](../AgentSessionHistory/2026/12/2026-12-13/2026-12-13.1.record.md#turn-20) are settled.
   - [What does a door mean, and who vouches for it?](../AgentSessionHistory/2026/12/2026-12-13/2026-12-13.1.record.md#turn-22) An author's claim, a scanned reference, a deployed service and observed traffic are four different things ([Dec 11](../AgentSessionHistory/2026/12/2026-12-11/2026-12-11.1.record.md#L1044)). Compare `Serves`, `Offers` and `Exposes`.
   - What moves for a reply on a dashed road ([evidence](../AgentSessionHistory/2026/11/2026-11-21/Probes/line-direction/README.md)), and how does a known exchange differ from an unknown one?
   - One box round co-hosted systems [came to mean two things](../AgentSessionHistory/2026/12/2026-12-16/2026-12-16.1.record.md#turn-18-2026-12-16t150040z). Replicas behind a load balancer could be a stack.
4. **Small 2D questions.** Names that go away as one zooms out: the grey bars are gone since December 22, but the owner also felt "weird" about ["the text disappearing entirely"](../AgentSessionHistory/2026/12/2026-12-22/2026-12-22.1.md#owner--2026-12-22-1748-utc). Whether rows need [24 px between controls](../../docs/design-system/interaction-and-accessibility.md#111-ours-and-theirs), and whether WCAG 2.2 AA is a gate or a bonus. Pinning a whole file against pinning one of its rows. Settle these together, by looking, not one by one.
5. **Small 3D questions.** [Rim, size or branching](../AgentSessionHistory/2026/12/2026-12-15/Probes/incoming/README.md) to show what comes in. Which tuning controls to retire: only [when one setting wins "by a mile"](../AgentSessionHistory/2026/12/2026-12-07/2026-12-07.1.record.md#turn-2). Whether filtering the display should move anything. How folders and groups pull on each other: solving them apart drops 8 links between projects, solving them whole stretches inner links by 39%.
6. **History.** Missing scans, files not yet born or gone, how much changed, renames in 2D, changes inside closed boxes, and the way back from a comparison.
7. **Engine and delivery.**
   - C and C++ uses beyond `#include`; how `exclude` patterns read `**/x/**`; images named in TypeScript strings; a repository that is mostly documents or images.
   - Whether two tabs at one address, or a replacement scan, keep a person's board ([copies](../AgentSessionHistory/2026/12/2026-12-13/Research/copies/README.md)).
   - Whether Edge keeps a chosen folder between visits, as Chrome does.
   - The remaining [rulings agents made for the owner](../AgentSessionHistory/2026/11/2026-11-18/Probes/design-system/README.md#the-owners-forks).

### Waiting only on the owner's eye

1. **May a name open in its place**, inside its card, and not on a sheet of its own? Asked on [December 24](../AgentSessionHistory/2026/12/2026-12-24/2026-12-24.1.md#claude-opus-56--2026-12-24-0720-utc--closing-reply); no answer yet. [Pictures](../AgentSessionHistory/2026/12/2026-12-24/Research/names-in-place/README.md).
2. Are the ids of hidden fields at the owner's work fixed, or rewritten by ASP.NET as it renders (`ctl00_…`)? [The reader does not follow the second kind](../../docs/architecture/polyglot-adapters.md#which-page-does-a-script-read).

---

## The product, philosophy and fault lines

[What were we trying to maximise?](chapters/one-scan.md#what-were-we-trying-to-maximise) · [design philosophy](../../docs/design-philosophy.md). Before 1.0, avoid compatibility shims ([Dec 6 Turn 11](../AgentSessionHistory/2026/12/2026-12-06/2026-12-06.1.record.md#turn-11)); pull requests start at 1.0.

## The 2D Local Map

[Decisions](evidence/decisions.md#the-2d-local-map) · [2D spec](../../docs/architecture/explorer-2d-local-map.md). Tap opens text; scrolling stays inside 2D ([ranked next work](#ranked-next-work)). See [behind-card proposals](ideas.md#the-2d-local-map).

### Pins, clicks, search, and paths

[Decisions](evidence/decisions.md#pins-clicks-search-and-paths). Check file paths and named rows separately; verify every hop where evidence precision changes.

### The card, its box, its rows, and its text

[Card and row choices](evidence/decisions.md#the-card-its-box-its-rows-and-its-text) · [pins and tray](evidence/decisions.md#pins-clicks-search-and-paths). Keep adjacent controls separately tappable.

### Reading on the map and the Detail Panel made unnecessary

[Reader requirements](evidence/decisions.md#reading-on-the-map-and-the-detail-panel-made-unnecessary). Preserve text selection, linking, and in-motion inspection before retiring the Detail Panel.

### The 2D map's cost

[Rejected breakpoints & measurements](evidence/decisions.md#the-2d-maps-cost). Compare cold opening with deliberate crops.

## The 3D Local Map

[Decisions](evidence/decisions.md#the-3d-local-map) · [3D spec](../../docs/architecture/explorer-3d-local-map.md). Test folders where connected groups cross directory boundaries.

### What it shows: discovery, groups, and hops

[Discovery scope](evidence/decisions.md#what-it-shows-discovery-groups-and-hops). Verify readers can reach files outside the connected group (Knowledge Center doors / `Whole`).

### Forces, motion, and rest

[Decisions & rejected trials](evidence/decisions.md#forces-motion-and-rest) · [folder-open hold](../AgentSessionHistory/2026/12/2026-12-12/Probes/seeing-families/contracts/README.md) · [connected-group settle](../AgentSessionHistory/2026/12/2026-12-12/Probes/seeing-families/settling/README.md). Display-filter jump remains open.

## Colour and the key

[Palettes and roles](evidence/decisions.md#colour-and-the-key) · [backing and fixed signals](../AgentSessionHistory/2026/12/2026-12-12/Probes/colour-roles/README.md). Owner left the square mark open ([Dec 15 Turn 33](../AgentSessionHistory/2026/12/2026-12-15/2026-12-15.1.record.md#turn-33-2026-12-15t164751z)); prefer cross-scale meanings ([Turn 34](../AgentSessionHistory/2026/12/2026-12-15/2026-12-15.1.record.md#turn-34-2026-12-15t171407z)).

## The history: change over time

[Decisions](evidence/decisions.md#the-history-change-over-time). Test following a pinned file through a rename by scrubbing and playback.

## The World Map and boards

[Decisions](evidence/decisions.md#the-world-map-and-boards). Verify readers can distinguish sample openings from scanner openings on `board.md`.

## First visit, delivery and sharing

[Decisions](evidence/decisions.md#first-visit-delivery-and-sharing). Link Format 4 (`v: 4`) separates `ask` from opt-in `look` (`"Include how I arranged it"`).

## Engine and docs

[Decisions](evidence/decisions.md#engine-and-docs) · [stored form](../../docs/architecture/stored-form.md). Use [the Tidepool guide](../../tests/integration/programs/typescript/tidepool/docs/creatures.md#L5) for the [Markdown image link](../AgentSessionHistory/2026/12/2026-12-06/2026-12-06.1.record.md#turn-3) case.

## Verification, testing and workspace operations

[Local checks](../../AGENTS.md#working-environment-and-checks) · [tooling](../../docs/internal-tooling.md) · [parity](../../docs/parity.md) · [integration tests](../../docs/architecture/testing-integration-architecture.md) · [archive upkeep](../AgentSessionHistory/README.md).

- Run `npm run proof:real-repositories -- --strict` before landing reader changes ([reading](chapters/reading.md#could-a-public-project-stand-in-for-a-private-one)); type-check specs with `npx tsc -p tests/tsconfig.json`; check `force-graph-drag` on picking edits; keep performance alarms on real fixtures.
- Review [container setup](../../.devcontainer/post-create.sh#L14-L27) against [2026-02-03](../AgentSessionHistory/2026/02/Summarized/2026-02-03.2.SUMMARIZED.md#which-directory-did-the-extension-trust) (whether Git wildcard is still needed).
- Use the Linux volume; never use repo root as Playwright `testDir`; scope GPU to WebGL (enabling everywhere broke 3 2D tests); a 16-frame sheet missed a 16 px dip in a blind trial. Keep Git LFS out and defer PNG recompression until 4 GiB (repo weight study: 1,443 MiB, 85% media; squashing breaks 1,946 references).

## Small questions never answered

- 2D edge sign ("the weird vignette"); unpinned card muting a self-only row ([Nov 2 Turn 14](../AgentSessionHistory/2026/11/2026-11-02/2026-11-02.1.record.md#turn-14)); first 3D frame auto-centering once calm (2026-10-22); 12-segment spheres (2026-10-30); 3D membership lines at rest; [self-reference selection](ideas.md#the-2d-local-map); offscreen card skipping on GPU; open pin tray overlapping right of 2D map & indented ancestor popover (2026-10-14); unconfirmed 3D unpin galaxy return (2026-10-20); Reset Zoom meaning, board-piece zoom, Centre motion, and walk-through rotation.
