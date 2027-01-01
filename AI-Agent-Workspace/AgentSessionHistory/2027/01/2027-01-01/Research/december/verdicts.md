# Verdicts: every candidate of the December reading, checked January 1, 2027
Checked against commit be1d080a1 (code) and the pages of 02:26 UTC (online-boutique.html, requests.html, ripgrep's board not needed).
H = /workspaces/Live-Documentation/AI-Agent-Workspace/AgentSessionHistory/2026/12/ . Pictures: shots/.

## Open, lost, half done
| # | What | Words | State and evidence |
| - | - | - | - |
| 1 | Hop to hop on the board | 12-11 L329, 12-12 L2253, 12-18 L1142, 12-26.1.md L317 | LOST in the one scene since fed96e7c8 (Dec 31). scene.ts `press`: `grasp({system}); fly(around(thing))` goes inside. `grasped` holds one thing. shots/ob7-currency.jpg against shots/w2-press-checkout.jpg, w3-second.jpg |
| 2 | Press on a busy building takes its line | 12-18 L1142 | 8 of 9 presses on checkout and frontend took a wire; five other buildings 14 of 15 right, one hit nothing. scene.ts pointerup asks touchedWire before the building |
| 3 | Links to repositories and documents; panel of a group | 12-16 L841, 12-11 L329, 12-18 L1142 | LOST in scene: SlimSystem has no links; `partAt` only flies. t3code/board.md has one link nobody sees. shots/z1-region.jpg against w4-region.jpg |
| 4 | Part of the board as a map of its own | 12-16 L825, 12-18 L1431 | "Only connected", "Only this region" stand in the old World Map only; named parts (tabs) never built |
| 5 | Link that opens dark | 12-18 L1431 | LOST in scene. Code carries `board: dark`; same test on old World Map opens dark, on scene light. shots/dk.jpg; darktest.txt |
| 6 | Shared link begins on the board | 12-14 L807 | STILL OPEN: ?scene=src/checkoutservice/main.go starts inside. shots/lk.jpg |
| 7 | Copy what is pointed at | 12-02 L262 | LOST in scene: Ctrl+C on a ball or its name copies nothing; old World Map copies `helm-chart` |
| 8 | Keyboard and gamepad | 12-22.1.md L1040 | LOST in scene: Tab reaches 0 buildings; old: 19 of 19. gamepad handlers in index.ts speak to localView and forceGraphView only (read in code, not tried) |
| 9 | Signs of work | 12-11 L434 | LOST since b3ffa8ec1 (Dec 22): "Refining layout... click to stop". The ring on a folder remains only in the older folder renderer. In another agent's hands since Jan 1 02:01 |
| 10 | GetConnectionString | found 12-22.1.md L293 | STILL OPEN: tested, Billing:Currency is joined, GetConnectionString("Main") is not and is not reported |
| 11 | How detection works, where a colleague finds it | 12-03 L2386 | STILL OPEN: rules stand in csharp.ts's head and polyglot-adapters.md. A procedure's name handed through a helper is neither joined nor reported by inspect --stops |
| 12 | Every copy makes a blank copy | 12-05 L189 | HALF DONE: a read-only map has only a link to a scanner lying beside it on a web address |
| 13 | Circles for all pins | 12-30.1.md L1004, L1109 | STILL OPEN: squares in 2D and on the old World Map; not in direction.md |
| 14 | Short words under each name on a card | 12-23.1.md L377; 12-27.1.md L240 | HALF DONE: only the file's words; the panel says a name's words when pressed |
| 15 | Subject said twice | 12-17 L3937 | STILL OPEN and now in disagreement: box sessions.py, map api.py. shots/s4-scene-2d.jpg |
| 16 | Parent folder with several repositories | 12-17 L1933, L2137 | STILL OPEN: two sibling repositories scanned as one, no board offered |
| 17 | Board that ends after its last thing | 12-30.1.record.md L73 | STILL OPEN: "line 19: unexpected line undefined under b", board.ts:465 |
| 18 | December 31 has no summary | 2027-01-01.1.md L66ff | STILL OPEN: Summarized/ ends at December 30 |
| 19 | Picture audit of the 2D map red | 12-26.1.md L434, 12-27.1.record.md L18 | CANNOT TELL: 3 of 19 on Dec 26 and 27; static-audit.ts untouched since Dec 22; not run by me |
| 20 | A heading's pin draws the whole file's links | 12-11 L679 | STILL OPEN: docs/vision.md#Delivery answers with all 25 |
| 21 | Hover on a story shows its first place | 12-12 L2207 | CANNOT TELL: not tried; nothing for it in panels/story.ts |

## Found while checking, nobody's wish yet
- `live-documentation scan .` takes "." for a pattern, reads 0 files, writes an empty scan and exits 0. `scan` alone reads the folder.
- The sign "Parse error - lines 1-2 (the whole file)" on a narrow held card sticks out past its right edge (shots/b2.jpg).
- A TypeScript file with torn syntax is not said to be read in part (t/app/src/broken.ts).

## Closed after all
- Stored procedures by bare name: joined since Dec 4 by rule (CommandType.StoredProcedure, constants, GetStoredProcCommand), tested.
- Light of doors on rows; partly read files; printing with sizes and ink; descriptions switch; badges; outlines; line of names: all alive in 2D.
- Uncalled openings: the old World Map hides scanned ones, the scene gives them a window at the front.
- An organism that grows between commits; the building that grows; history of the World Map; walls that stand still; windows toward the neighbour; fluorescent files; wire through the window: in the scene.
- One line per pair of systems: in the scene, with each way listed in the panel.
- Hops control: gone. Word "Live Docs": gone from the page. Scan freeze: a worker. Kinds of files: back Dec 31. Moon: back Dec 31.
- Question whether the three stories go on our board: answered Dec 31.
- Reading exercise of Dec 19: refused Dec 22.

## Open and already written down (direction, ideas, map-ideas), with what December adds
- Day of removals: "Absolutely!" (12-26.1.md L335). Since then 218,000 lines without tests became 226,900; the 14 files of the older 2D renderer hold 9,600.
- Closed-source boxes on a path: "we certainly don't want pathfinding to just fail outright" (12-18 L1756).
- Asking a person whether a connection is right (12-04 L53, 12-17 L2241).
- Self-reference curl; being against calling; names in place; ctl00 ids; roads; twelve files; C# methods; Dependabot; two tabs; before and after as a link; Unity; near misses; warning copy for agents.
- Command line gaps: most used, unreferenced names, search by words, authors (docs/parity.md).

## Questions never answered
- 12-26.1.md L314-L463: the owner asked how 2027 should look; the answer (fresh agent asked twenty questions, a download at every merge, the archive apart) got no word and is not in direction.md. Carried as "the answer on 2027" in the summaries of Dec 26, 27, 28 and 30.
- 12-17 L3937 (15 above). 12-11 L679 (20). 12-26.1.record.md L48: may a story show only what it names, may it use a line that is on no board.
- 12-31.1.md L1106: may the page open a board someone else wrote.
- 12-30.1.md L1566: who keeps the list of known weaknesses.
- 12-30.1.record.md L122: was "a little sharp" the air or the piece. Overtaken by the new instruments.
