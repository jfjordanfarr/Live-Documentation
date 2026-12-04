/**
 * What each tuning control does, in one short sentence: the one source of the help the Tuning block gives. The panel
 * writes each sentence into its control's `title`, for a pointer, and into a visually hidden element the control names
 * by `aria-describedby`, for a screen reader (`describeTuningControls` in `tuning.ts`). No sentence is drawn on screen:
 * text we author there is the last resort, and a control explains itself by its tooltip (the owner, 2026-10-30).
 *
 * Each sentence says what changing the control does to the picture, read from the code that uses the setting, not how
 * the code does it. The keys are the controls' element ids in `template.html`; a unit test holds the two to each other.
 *
 * Pure-function module: no DOM.
 *
 * @module tuning-levers
 */

import type { GroupWrappers, SpatialLayout } from "../types";
import { leastHopsDrawn } from "../views/forceGraphScope";

/** One short sentence per tuning control, keyed by the control's element id. */
export const TUNING_HELP: Readonly<Record<string, string>> = {
  // 2D wires: the curve every wire between two pins follows (`curveTo` in branch-routing.ts).
  "tuning-stub-factor":               "Higher keeps a wire level for longer as it leaves and enters its pins.",
  "tuning-stub-min":                  "The least distance a wire runs level from its pin before it bends.",
  "tuning-stub-max-offset":           "Higher makes wires across narrow gaps bend sooner.",
  "tuning-vertical-offset":           "Higher makes a wire leave its pin already leaning toward its partner.",

  // 2D layout: the scene's geometry (branch-scene.ts), the price of each picture (branch-restarts.ts) and the search.
  "tuning-column-gap":                "Widens or narrows the space between columns of cards.",
  "tuning-membrane-evenness":         "Higher evens a directory's outline toward a rectangle; zero lets it follow its files.",
  "tuning-item-gap":                  "The least space between cards, and between wire lanes, in a column.",
  "tuning-band-gap":                  "The least space between neighbouring directories' outlines.",
  "tuning-height-cost":               "Higher prefers a shorter picture over shorter wires.",
  "tuning-width-cost":                "Higher prefers a narrower picture: an opened directory's boxes, unlinked files and tall ranks stack deeper.",
  "tuning-return-cost":               "How many pixels of wire one connection read backward through a cycle is worth; higher reads fewer backward.",
  "tuning-membrane-simplicity":       "Higher prefers directory outlines with fewer steps; zero has no preference.",
  "tuning-row-levelness":             "Higher stands a directory's cards in level rows; zero lets each stand where its wires are shortest.",
  "tuning-hover-dim-symbols":         "How visible symbols and cards unrelated to the hovered symbol stay; lower is fainter.",
  "tuning-hover-dim-connections":     "How visible wires unrelated to the hovered symbol stay; lower is fainter.",
  "tuning-lace-reach":                "How far a lace of a symbol used on its own card sweeps beyond the card's edge.",
  "tuning-lace-curl":                 "How far along the card's edge, toward its partner, a lace comes back.",
  "tuning-lace-width":                "How wide a lace is where it leaves its pin.",
  "tuning-self-loop-taper":           "How much a lace thins toward the card's edge: zero keeps its width, one ends in a hairline.",
  "tuning-symbol-order":              "Orders a card's symbols by where their wires lead, alphabetically, or as the file lists them.",
  "tuning-move-ms":                   "How long the picture takes to move to a new arrangement; zero jumps.",
  "tuning-move-clock":                "On a slow machine, whether a move keeps its time and shows fewer pictures, or shows every step and takes longer.",
  "tuning-hold-still":                "Which card stays put on screen while the picture moves around it.",
  "tuning-card-text":                 "How a card shows its text: every symbol has a fixed slot cut with an ellipsis, or a description opens on a tap.",
  "tuning-zoom-looks":                "With fixed slots, how cards change as the map zooms out: at every press, or only twice, between three looks.",
  "tuning-directory-layout":          "How an opened directory stands: Structure, a grid with no lines, or Flow, in order of use with a line for each pair.",
  "tuning-flow-ancestors":            "In Flow, whether opening a connected folder rearranges ancestor folders or keeps each folder's own items local.",
  "tuning-closed-directory":          "How a closed directory is drawn: a skin of cells, a plain box, or a stack of cards; its size stays.",
  "tuning-closed-shape":              "The shape of a closed directory's skin: a folder with its name on its tab, a capsule, or a card's corners.",
  "tuning-palette":                   "The colours the page is drawn in: semantic palettes where each colour means one thing in every view.",
  "tuning-marbles":                   "Draws each file as glass of its kind, veined by the files that use it and by the files it uses, each in its role colour.",
  "tuning-frame":                     "What frames the map: the sidebar, or a breadcrumb above it with the key and this Tuning opened from below.",
  "tuning-closed-cells":              "What colours a closed directory's cells: each file's kind, as the 3D map colours it, or one grey.",
  "tuning-hidden-files":              "What a directory drawn around pins shows of the files it leaves out: a count, or cells that a press pins.",
  "tuning-arrival":                   "How a new subject is framed: reading size and then its neighbours, in three forms; reading size; or its neighbours.",
  "tuning-wire-answers":              "Whether a 2D wire you rest on, press, or reach from a card by an arrow key says which file uses which, and what.",
  "tuning-direction-marks":           "Arrows on each 2D wire: along, from what is offered to what uses it; against, the other way, a trial, not our rule.",
  "tuning-cut-counted":               "Whether, after a step, an arrow at each edge counts the cards of what it opened beyond that edge, and takes you to them.",
  "tuning-mirror-turn":               "How the 2D map moves when mirrored: its plane turned round the held card, cards slid straight across, or a fade.",
  "tuning-unconnected":               "What a whole file's card does with symbols nothing connects to: folds them into its count, fades them, or shows them.",
  "tuning-backing-marks":             "How a card shows its tests and documentation: a ring for tests and its own edge for documentation, or a ring for each.",
  "tuning-way-down":                "What a way down from the World Map brings: a thing's folder alone, or the files that carry what was asked there.",
  "tuning-arrival-waits":             "Whether easing out to the neighbours waits while your pointer or the keyboard's focus is on the card you arrived at.",
  "tuning-arrival-rest":              "The least time, in seconds, an arrival stays at reading size before it eases out to the neighbours.",
  "tuning-step":                      "What a step inside the map frames: the start of what it opened, all of it, or all of it with what its lines reach.",
  "tuning-framing":                   "Who frames the camera: you, or the camera following the pins, newest first, until you pan or zoom; Fit resumes it.",
  "tuning-overview-files":            "What the farthest zoom draws: every card at its size, or files only with one line for each pair, as in Flow.",
  "tuning-hub-pins":                  "What a pin many files use draws: past sixteen, their folders closed and counted; or each a card.",
  "tuning-descriptions-zoomed-out":   "With fixed slots, what a described symbol keeps of its description three presses out, and how its name is cut.",
  "tuning-slot-lines":                "With fixed slots, how many lines of text each symbol's slot holds, filled or not.",
  "tuning-text-resistance":           "With fixed slots, how much names resist the zoom below reading scale: 0 follows it, 1 holds their screen size.",
  "tuning-name-growth":               "With fixed slots, how much symbol names grow into the room descriptions leave below reading scale: 1 keeps one size.",
  "tuning-control-resistance":        "With fixed slots, how much a card's buttons and anchors resist the zoom: 0 follows it, 1 holds their screen size.",
  "tuning-order-starts":              "More tries before the first picture find a better one sooner, and draw it a little later.",
  "tuning-search-starts":             "How many more arrangements are tried, one at a time while idle, after the picture is drawn; zero stops the search.",
  "tuning-search-patience":           "How many tries in a row may fail to improve the picture before the search rests.",
  "tuning-search-least-gain":         "The picture moves only for a gain this large, in per cent; small improvements are left undone.",
  "tuning-churn-cost":                "How much better a found picture must be before the cards on screen move to it; zero moves to any better one.",

  // 3D discovery: what the picture shows around what was asked about, and how it enters (forceGraphScope.ts, forceGraphReveal.ts),
  // and the wrappers' experiments (forceGraphWrappers.ts, forceGraphShells.ts, 2026-11-05).
  "tuning-force-hops":                "How many hops of connections show around what you asked about; past zero, the last is dimmed, a click on it shows more.",
  "tuning-force-group-wrappers":      "Wraps the files not shown in shapes a click pops open: a group shown by its seed, and each directory's hidden files.",
  "tuning-force-beyond-hops":         "With wrappers on, what stands past the hops: every file of the groups shown, or only what is one step away.",
  "tuning-force-shell-depth":         "With wrappers on, how many directories deep the shells of hidden files stand; deeper makes more, smaller shells.",
  "tuning-force-reveal-frames":       "How many frames the picture takes to enter, hop by hop; fewer is quicker.",
  "tuning-force-scan-growth":         "A trial: the 3D map opened with nothing asked fills as a scan would, file by file, by path or by first commit.",
  "tuning-force-scan-pace":           "The rhythm of the scan trial: as measured on this repository, or four times slower, as on a weak machine.",

  // 3D forces: the field and its motion (forceGraphPhysics.ts, forceGraphLayout.ts).
  "tuning-force-charge":              "How strongly spheres push one another apart.",
  "tuning-force-link-strength":       "How strongly connected spheres pull toward their preferred gap; zero turns the pull off.",
  "tuning-force-gravity":             "How strongly spheres are drawn to the centre, so that clusters pushed apart come back.",
  "tuning-force-component-separation": "Let disconnected groups separate while keeping each group together; higher weakens their pull to the common centre.",
  "tuning-force-tether":              "How strongly spheres hold to where they stood when the picture began to move; more keeps your bearings.",
  "tuning-force-settle-hold":         "Once the picture has calmed, how strongly spheres also hold where they stand then; more rests sooner, zero glides on.",
  "tuning-force-cited-by-pull":       "How strongly a citing document and the file it cites pull together; zero draws the line and moves nothing.",
  "tuning-force-charge-range":        "How far a sphere's push reaches; zero reaches every sphere.",
  "tuning-force-update-energy":       "How hard a change to what is shown moves the picture; zero places new spheres and moves nothing.",
  "tuning-force-approximation":       "Higher keeps large pictures quick to move and less exact; zero is exact.",

  // 3D spacing: the gaps the springs and the overlaps keep (`spatialLinkDistance` in forceGraphLayout.ts).
  "tuning-force-link-gap":            "The space kept between two files joined by one reference.",
  "tuning-force-coupling":            "How much closer files with more references between them stand.",
  "tuning-force-collision-gap":       "The least space kept between any two spheres.",

  // 3D appearance: the spheres' and wires' sizes (forceGraphLayout.ts, forceGraphSizing.ts, forceGraphView.ts).
  "tuning-force-node-size":           "The size of every sphere, as that of a file with no public symbols.",
  "tuning-force-symbol-scale":        "How much a sphere grows with its public symbols; zero makes every file the same size.",
  "tuning-force-link-width":          "How thick wires are; wires carrying more references stay thicker.",
  "tuning-force-node-zoom-resistance": "Resist zoom at the centre of your view: 0 follows zoom, 1 holds size there; rotation keeps world proportions.",
  "tuning-force-name-at":             "How large a sphere draws before its name appears; what you asked about and the hovered sphere are always named.",
  "tuning-force-wire-zoom-resistance": "Resist zoom at the centre of your view: 0 follows zoom, 1 holds width there; rotation keeps world proportions.",
  "tuning-force-structure-lines":     "In 3D Structure, when file reference lines draw across the directory tree: on hover and path, on demand, or never.",
  "tuning-while-moving":              "When 3D frames are slow, draws the moving picture smaller, sharp again once still; Full Size is today's.",
  "tuning-force-structure-members":   "In 3D Structure, where an open folder's members stand: around it, in a hand facing away, or on a plate.",

  // History: the scrubber (history/tick-model.ts, history/history-control.ts).
  "tuning-history-axis":              "Lays the scrubber's steps out by date, where a quiet stretch shows as a gap, or evenly by step.",
  "tuning-history-granularity":       "Which ticks the scrubber draws and the step key moves between; automatic chooses by the number of steps.",
  "tuning-history-play-rate":         "How many steps play passes in a second.",
  "tuning-history-change-emphasis":   "How a step's changed files stand out while the history is shown: glowing, the rest dimmed, both, or neither."
};

/**
 * Why zero hops is not offered in the connections layout while Group Wrappers is Off (2026-11-27, `leastHopsDrawn` in
 * forceGraphScope.ts): added to the sentence of Tuning's Hops Shown and to the title of the toolbar's Hops, as a choice
 * not offered here says why on its control rather than on the page (`whyFewestHops`).
 */
export const FEWEST_HOPS_WITHOUT_WRAPPERS = "With Group Wrappers Off, one hop is the fewest: zero shows what is one step away only as bubbles.";

/** Why zero hops is not offered in the structure layout, whatever the wrappers (2026-11-27), said as Off's reason is. */
export const FEWEST_HOPS_IN_STRUCTURE = "In Structure, one hop is the fewest: at zero a file stands alone with its folder and nothing to open.";

/**
 * Why zero hops is not offered under the layout and the wrappers given, or null where it is offered: in the structure
 * layout its own reason, which holds whatever the wrappers; in the connections layout, Off's.
 */
export function whyFewestHops(groupWrappers: GroupWrappers, layout: SpatialLayout): string | null {
  if (leastHopsDrawn(groupWrappers, layout) === 0) return null;
  return layout === "structure" ? FEWEST_HOPS_IN_STRUCTURE : FEWEST_HOPS_WITHOUT_WRAPPERS;
}

/** The id of the visually hidden element that carries a control's sentence. */
export const tuningHelpId = (controlId: string): string => `${controlId}-help`;
