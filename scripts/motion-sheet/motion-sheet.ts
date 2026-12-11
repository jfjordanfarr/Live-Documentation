/**
 * @file motion-sheet.ts
 * @description Captures an interaction of a built Explorer on two clocks and draws each as a sheet of stamped pictures
 * with a log beside it, so that motion can be judged by eye and its numbers read: the owner, 2026-11-30, asked that the
 * 2D map's speed-up come with "some way of checking the motion (i.e. taking many closely-spaced screenshots and placing
 * them in a grid to make sure the motion is sane)".
 *
 * The stepped clock (`stepped-clock.ts`) shows the motion's own path, free of the machine; the real clock
 * (`real-clock.ts`) shows what a person is shown: the wait, the first picture, how many pictures a move is given and
 * the longest time between them. With `--against`, a second build is captured the same way and drawn above the first
 * on the same time axis.
 *
 * ## Usage
 *
 * ```bash
 * npm run motion:sheet -- [--bundle dist/explorer] [--label <name>] [--against <built site> --against-label <name>]
 *   [--only open-directory,pin-member] [--clock stepped|real|both] [--cpu-throttle 4] [--search on|off]
 *   [--order-starts <0 to 16, the page's 8 when not given>] [--least-gain <per cent, the page's 0.1 when not given>]
 *   [--step <ms>] [--before <ms>] [--fold <cells>] [--plant stall:<ms>|flash] [--static-audit] [--check]
 *   [--out <dir>] [--work <dir>] [--keep-pictures]
 * ```
 *
 * Run through the browser lane, after `npm run build` and `npm run live-documentation:visualize` (and `npm run e2e:bundles` for
 * the estate scenario). Sheets (PNG) and logs (JSON) go to the open dev day's `Screenshots/motion-sheets/` unless `--out`
 * says otherwise; the pictures they are made of are written to a work folder and removed at the end.
 */
import { chromium, type Browser } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { browserLaunchOptions } from "../../tests/e2e/browser-launch";
import { openDevDay } from "../layout-lab/dev-day";
import { optionValue, runCommand, UsageError } from "../live-documentation/cli";
import { composeSite, serve, viewportOf, type CaptureOptions, type Served } from "./browser";
import { boxWords, comparePlaces, comparisonLine, differenceWords, differingWords, regionsOf, restDifferences, STRONG_LEVEL, wireDifferences, type FrameDifference, type PlaceComparison } from "./compare";
import { DIFFERENCE_TILE, drawSheet, pixelDifferences, shareOfColour, visibleChanges, type DrawnCell, type DrawnColumn, type PixelDifference } from "./draw";
import { captureReal, type Plant, type RealCapture } from "./real-clock";
import { SCENARIOS, type Scenario } from "./scenarios";
import { runStaticClosingLinkAudit } from "./static-audit";
import { captureStepped, type SteppedCapture } from "./stepped-clock";
import { changeBetween, changeWords, columnsOf, foldHeld, gridTimes, numbersLine, numbersOf, type Numbers } from "./timeline";

/** The real clock's grid step by default: a 450 ms move reads in nine cells, and a picture every 100 ms shows as every other cell held. */
const DEFAULT_STEP = 50;

/**
 * The least share of a picture's pixels that must change visibly for it to count as a new picture on the real clock's
 * grid: a card moving a few pixels changes several per cent, a loading spinner's turn a few hundredths of one.
 */
const LITTLE = 0.003;

interface Build { label: string; site: string; served?: Served }

interface Options {
  builds: Build[];
  only: string[] | null;
  out: string;
  work: string | null;
  clocks: ("stepped" | "real")[];
  capture: CaptureOptions;
  step: number;
  before: number;
  fold: number;
  plant: Plant | null;
  /** Leave the pictures in the work folder, for a maintainer looking into a capture; they are never written beside the sheets. */
  keep: boolean;
  /** With two builds, whether the --against build's code is served with the --bundle build's data (shared) or its own. */
  data: "shared" | "own";
  /** Capture the --bundle build three times on the stepped clock, compare the second and third with the first, and fail on any difference. */
  repeatable: boolean;
  /** The real clock's sheet: a cell's picture width in px, and how many cells across. */
  cell: number;
  across: number;
  /** How many times each real-clock capture is made, each its own sheet. */
  runs: number;
  /** Run the breakpoint-agnostic closing-link static & interaction visual audit (`design-audit.ts`). */
  staticAudit: boolean;
  /** Exit non-zero when any automated motion oracle or static audit verdict fails. */
  check: boolean;
}

function parsePlant(text: string): Plant {
  const [what, at] = text.split("@");
  const frame = at === undefined ? 2 : Number(at);
  if (!Number.isInteger(frame) || frame < 1) throw new UsageError(`A plant's frame is a whole number from 1, not ${at}.`);
  if (what === "flash") return { kind: "flash", frame };
  const stall = /^stall:(\d+)$/u.exec(what);
  if (stall) return { kind: "stall", ms: Number(stall[1]), frame };
  throw new UsageError(`--plant takes stall:<ms> or flash, each optionally @<frame after the act>, not ${text}.`);
}

function parseArgs(args: string[]): Options {
  let bundle = "dist/explorer", label = "build", against: string | null = null, againstLabel = "against";
  const options: Omit<Options, "builds"> = {
    only: null, out: path.join(openDevDay(), "Screenshots", "motion-sheets"), work: null, clocks: ["stepped", "real"],
    capture: { search: false, cpuThrottle: 1 }, step: DEFAULT_STEP, before: 100, fold: 4, plant: null, keep: false,
    data: "shared", repeatable: false, cell: 300, across: 6, runs: 1, staticAudit: false, check: false
  };
  const positive = (text: string, flag: string): number => {
    const value = Number(text);
    if (!(value > 0)) throw new UsageError(`${flag} takes a number above zero, not ${text}.`);
    return value;
  };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--bundle") bundle = optionValue(args, ++i, arg);
    else if (arg === "--label") label = optionValue(args, ++i, arg);
    else if (arg === "--against") against = optionValue(args, ++i, arg);
    else if (arg === "--against-label") againstLabel = optionValue(args, ++i, arg);
    else if (arg === "--only") options.only = optionValue(args, ++i, arg).split(",");
    else if (arg === "--out") options.out = path.resolve(optionValue(args, ++i, arg));
    else if (arg === "--work") options.work = path.resolve(optionValue(args, ++i, arg));
    else if (arg === "--clock") {
      const clock = optionValue(args, ++i, arg);
      if (clock !== "stepped" && clock !== "real" && clock !== "both") throw new UsageError(`--clock takes stepped, real or both, not ${clock}.`);
      options.clocks = clock === "both" ? ["stepped", "real"] : [clock];
    }
    else if (arg === "--cpu-throttle") options.capture.cpuThrottle = positive(optionValue(args, ++i, arg), arg);
    else if (arg === "--search") {
      const choice = optionValue(args, ++i, arg);
      if (choice !== "on" && choice !== "off") throw new UsageError(`--search takes on or off, not ${choice}.`);
      options.capture.search = choice === "on";
    }
    else if (arg === "--order-starts") {
      const value = Number(optionValue(args, ++i, arg));
      if (!Number.isInteger(value) || value < 0 || value > 16) throw new UsageError(`--order-starts takes a whole number from 0 to 16, not ${args[i]}.`);
      options.capture.orderStarts = value;
    }
    else if (arg === "--least-gain") {
      const value = Number(optionValue(args, ++i, arg));
      if (!(value >= 0 && value <= 1)) throw new UsageError(`--least-gain takes a per cent from 0 to 1, not ${args[i]}.`);
      options.capture.leastGain = value;
    }
    else if (arg === "--step") options.step = positive(optionValue(args, ++i, arg), arg);
    else if (arg === "--before") options.before = Number(optionValue(args, ++i, arg));
    else if (arg === "--fold") options.fold = positive(optionValue(args, ++i, arg), arg);
    else if (arg === "--plant") options.plant = parsePlant(optionValue(args, ++i, arg));
    else if (arg === "--keep-pictures") options.keep = true;
    else if (arg === "--data") {
      const choice = optionValue(args, ++i, arg);
      if (choice !== "shared" && choice !== "own") throw new UsageError(`--data takes shared or own, not ${choice}.`);
      options.data = choice;
    }
    else if (arg === "--repeatable") options.repeatable = true;
    else if (arg === "--cell") options.cell = Math.round(positive(optionValue(args, ++i, arg), arg));
    else if (arg === "--across") options.across = Math.round(positive(optionValue(args, ++i, arg), arg));
    else if (arg === "--runs") options.runs = Math.round(positive(optionValue(args, ++i, arg), arg));
    else if (arg === "--static-audit") options.staticAudit = true;
    else if (arg === "--check") options.check = true;
    else throw new UsageError(`${arg} is not an option. Options: --bundle --label --against --against-label --data (shared, own) --repeatable --cell --across --runs --static-audit --check --only (${SCENARIOS.map(s => s.name).join(", ")}) --out --work --clock --cpu-throttle --search --order-starts --least-gain --step --before --fold --plant --keep-pictures`);
  }
  if (options.repeatable) {
    if (against) throw new UsageError("--repeatable captures one build against itself; it takes no --against.");
    if (options.plant) throw new UsageError("--repeatable runs on the stepped clock, which takes no --plant.");
    options.clocks = ["stepped"];
  }
  if (options.only) {
    const unknown = options.only.filter(name => !SCENARIOS.some(scenario => scenario.name === name));
    if (unknown.length) throw new UsageError(`No scenario ${unknown.join(", ")}; the scenarios are ${SCENARIOS.map(s => s.name).join(", ")}.`);
  }
  if (options.plant && options.clocks.includes("stepped")) options.clocks = ["real"];
  // The --against build above, as the sheet draws it.
  const builds: Build[] = [...(against ? [{ label: againstLabel, site: path.resolve(against) }] : []), { label, site: path.resolve(bundle) }];
  for (const build of builds) {
    if (!fs.existsSync(path.join(build.site, "index.html"))) throw new UsageError(`No built Explorer at ${build.site}; run npm run live-documentation:visualize first.`);
  }
  return { ...options, builds };
}

/** The suffix of a run's file names that says how it differs from the plain run. */
function variant(options: Options): string {
  const parts = [
    // Two builds: their labels, the one above first, so that a comparison never overwrites a single build's sheet.
    options.builds.length > 1 ? options.builds.map(build => build.label.replace(/[^\w-]+/gu, "-")).join("-over-") : "",
    options.capture.cpuThrottle !== 1 ? `cpu${options.capture.cpuThrottle}` : "",
    options.capture.search ? "search" : "",
    options.capture.orderStarts !== undefined ? `starts${options.capture.orderStarts}` : "",
    options.capture.leastGain !== undefined ? `gain${options.capture.leastGain}` : "",
    options.plant ? (options.plant.kind === "stall" ? `stall${options.plant.ms}` : "flash") : ""
  ].filter(Boolean);
  return parts.length ? `.${parts.join(".")}` : "";
}

const signed = (ms: number): string => `${ms < 0 ? "−" : "+"}${Math.abs(Math.round(ms)).toLocaleString("en")} ms`;

/** The real clock's proof that it can see: what the pictures and the long tasks show of a planted stall or flash. */
async function proof(browser: Browser, capture: RealCapture): Promise<Record<string, unknown> | null> {
  const plant = capture.plant;
  if (!plant) return null;
  const times = capture.pictures.map(picture => picture.at);
  if (plant.kind === "stall") {
    if (plant.from === undefined || plant.to === undefined) return { seen: false, why: "the stall was not reached" };
    // The frame before the stall is drawn while the stalled frame's callbacks already run (the browser draws one frame
    // while the page prepares the next), so its picture may come just after the stall begins; none can come later
    // until the stalled frame is drawn, after the stall ends.
    const before = [...times].reverse().find(at => at < plant.to!) ?? null;
    const after = times.find(at => at >= plant.to!) ?? null;
    const task = capture.tasks.filter(([start, duration]) => start <= plant.from! + 1 && start + duration >= plant.to! - 1).map(([, duration]) => duration)[0] ?? null;
    return {
      planted: { from: plant.from, to: plant.to, ms: Math.round(plant.to - plant.from) },
      lastPictureBeforeItEnds: before, firstPictureAfterItEnds: after,
      heldMs: before !== null && after !== null ? Math.round(after - before) : null,
      heldBeganAfterTheStallBegan: before !== null ? Math.round(before - plant.from) : null,
      heldEndedAfterTheStallEnded: after !== null ? Math.round(after - plant.to) : null,
      longTaskCoveringIt: task
    };
  }
  if (plant.on === undefined) return { seen: false, why: "the flash was not reached" };
  const shares = await shareOfColour(browser, capture.pictures.map(picture => picture.file), { left: 0.05, top: 0.45, width: 0.9, height: 0.1 }, [255, 0, 255]);
  const flashed = capture.pictures.map((picture, i) => ({ at: picture.at, share: shares[i] })).filter(entry => entry.share > 0.9);
  const neighbours = capture.pictures.map((picture, i) => ({ at: picture.at, share: Math.round(shares[i] * 1000) / 1000 }))
    .filter(entry => entry.at >= plant.on! - 400 && entry.at <= (plant.off ?? plant.on!) + 400);
  return {
    planted: { frameAt: plant.on, nextFrameAt: plant.off ?? null },
    picturesShowingIt: flashed.length,
    shownAt: flashed.map(entry => entry.at),
    shownAfterItsFrameBegan: flashed.map(entry => Math.round(entry.at - plant.on!)),
    picturesAround: neighbours
  };
}

/** The real-clock sheet of one scenario over every build, and its log. */
async function realSheet(browser: Browser, scenario: Scenario, captures: RealCapture[], options: Options, stem: string): Promise<{ numbers: Numbers[] }> {
  // A picture the same to the byte as the one before it shows nothing new. A picture that differs visibly in fewer than
  // LITTLE of its pixels, such as a loading spinner's turn while the page loads (the landing's first captures gave a
  // picture every 30 ms for four and a half seconds, each a spinner's step), is a little change: the grid is laid on the
  // visible changes, and a cell or fold in which only little changes came says so.
  const fresh = captures.map(capture => capture.pictures.filter(picture => !picture.same));
  const shares = await Promise.all(fresh.map(pictures => visibleChanges(browser, pictures.map(picture => picture.file), LITTLE)));
  const visible = fresh.map((pictures, row) => pictures.filter((_, i) => shares[row][i] >= LITTLE));
  const little = fresh.map((pictures, row) => pictures.filter((_, i) => shares[row][i] < LITTLE).map(picture => picture.at));
  const presented = visible.map(pictures => pictures.map(picture => picture.at));
  const last = Math.max(...fresh.map(row => row[row.length - 1]?.at ?? 0));
  // The grid starts a whole number of steps before the act, so that the act has a column of its own, never folded.
  const times = gridTimes(-Math.ceil(options.before / options.step) * options.step, last + options.step, options.step);
  const items = foldHeld(columnsOf(presented, times), options.fold, column => column.at === 0);
  const littleIn = (row: number, from: number, to: number): boolean => little[row].some(at => at > from && at <= to);
  // For each build, when the picture last shown under a note was presented: the act's own moment to begin with.
  const shownBefore = captures.map(() => 0);
  const columns: DrawnColumn[] = items.map(item => {
    if (item.kind === "held") {
      const anyLittle = captures.some((_, row) => littleIn(row, item.from - options.step, item.to));
      return {
        stamp: `${signed(item.from)} to ${signed(item.to)}`,
        folded: `${anyLittle ? "little change" : "held"} ${((item.to - item.from + options.step) / 1000).toFixed(2)} s`,
        cells: item.cells.map((cell, row) => ({ file: cell.picture >= 0 ? visible[row][cell.picture].file : null, held: true }))
      };
    }
    const act = item.column.at === 0;
    return {
      stamp: `${signed(item.column.at)}${act ? ", act" : ""}`, act,
      cells: item.column.cells.map((cell, row) => {
        const file = cell.picture >= 0 ? visible[row][cell.picture].file : null;
        // Under a new picture after the act: did any card move since the cell's last new picture, and did the look change.
        let note: string | undefined;
        if (cell.fresh && item.column.at > 0 && cell.picture >= 0) {
          const to = visible[row][cell.picture].at;
          note = changeWords(changeBetween(captures[row].frames, shownBefore[row], to, viewportOf(scenario))) || undefined;
          shownBefore[row] = to;
        }
        return { file, held: !cell.fresh, mark: littleIn(row, item.column.at - options.step, item.column.at) ? "little change" : "held", note };
      })
    };
  });
  const numbers = captures.map((capture, row) => numbersOf(
    presented[row], capture.frames, capture.tasks,
    capture.actTaskMs, capture.layoutMs));
  const conditions = [
    options.capture.cpuThrottle !== 1 ? `CPU slowed ${options.capture.cpuThrottle}x` : "",
    options.capture.search ? "continuing search on" : "continuing search off",
    options.capture.orderStarts !== undefined ? `${options.capture.orderStarts} starts before the picture` : "",
    options.capture.leastGain !== undefined ? `least gain ${options.capture.leastGain}%` : "",
    options.plant ? `planted ${options.plant.kind === "stall" ? `stall of ${options.plant.ms} ms` : "one-frame flash"} at the page's frame ${options.plant.frame} after the act` : ""
  ].filter(Boolean).join(", ");
  const vp = viewportOf(scenario);
  await drawSheet(browser, {
    heading: `${scenario.name}, real clock (${conditions}): ${scenario.did} Cells every ${options.step} ms from the act; dimmed and marked: no visible change presented since the cell before ("little change": under ${LITTLE * 100}% of the picture); dashed: a run of more than ${options.fold} such cells folded.`,
    rows: captures.map(capture => capture.label),
    columns,
    lines: captures.map((capture, row) => `${numbersLine(numbers[row], capture.load.before)} | ${capture.oracles.summaryLine}`),
    across: options.across, width: options.cell
  }, vp.width / vp.height, `${stem}.png`);
  const proofs = await Promise.all(captures.map(capture => proof(browser, capture)));
  const log = {
    scenario: scenario.name, did: scenario.did, clock: "real", viewport: vp,
    grid: { from: times[0], to: times[times.length - 1], step: options.step, foldAfter: options.fold },
    builds: captures.map((capture, row) => ({
      ...capture, numbers: numbers[row], proof: proofs[row],
      // Each picture's time; one the same to the byte as the one before, or changed in under LITTLE of its pixels, says so.
      pictures: capture.pictures.map(picture => {
        if (picture.same) return { at: picture.at, same: true };
        const share = shares[row][fresh[row].indexOf(picture)];
        return share < LITTLE ? { at: picture.at, little: Math.round(share * 10000) / 10000 } : picture.at;
      })
    }))
  };
  fs.writeFileSync(`${stem}.json`, JSON.stringify(log, null, 1));
  for (const [row, result] of proofs.entries()) if (result) console.log(`${scenario.name} ${captures[row].label}: proof ${JSON.stringify(result)}`);
  return { numbers };
}

/** The stepped-clock sheet of one scenario over every build, its comparison where there are two, and its log. */
async function steppedSheet(browser: Browser, scenario: Scenario, captures: SteppedCapture[], stem: string, data: string): Promise<{ line: string | null; pixels: FrameDifference[] }> {
  let differences: PixelDifference[] | null = null;
  let places: PlaceComparison | null = null;
  if (captures.length === 2) {
    const [above, below] = captures;
    differences = await pixelDifferences(browser, below.frames.map((frame, i) => [above.frames[i]?.file ?? frame.file, frame.file] as [string, string]));
    places = comparePlaces(above.frames, below.frames);
  }
  const pixels = differences?.map(({ count, largest, strong }) => ({ count, largest, strong })) ?? null;
  // Where each differing frame differs, in the picture's pixels, largest region first.
  const regions = differences?.map(difference => regionsOf(difference.tiles, difference.columns, DIFFERENCE_TILE, difference.width, difference.height)) ?? null;
  // The page at rest before the act, card by card, and the camera at every frame: where pixels differ with places the
  // same, these name what moved (on 2026-11-30, Pin's camera a hundredth of a pixel apart, after cards at rest that were).
  const rest = captures.length === 2 ? restDifferences(captures[0].atRest, captures[1].atRest) : null;
  const cameras = captures.length === 2
    ? captures[0].frames.flatMap((frame, i) => (frame.layout.camera !== captures[1].frames[i]?.layout.camera ? [{ frame: frame.frame, first: frame.layout.camera, second: captures[1].frames[i]?.layout.camera ?? null }] : []))
    : null;
  const wires = captures.length === 2 ? wireDifferences(captures[0].wiresAtRest, captures[1].wiresAtRest) : null;
  const line = pixels && places && rest && cameras && wires
    ? [comparisonLine(pixels, places), rest.length ? `at rest ${rest.length} cards differ, up to ${rest[0].by} px (${rest[0].card})` : "at rest every card the same",
      wires.length ? `${wires.length} wires drawn differently at rest, up to ${wires[0].by} px` : "every wire the same at rest",
      cameras.length ? `the camera differs in ${cameras.length} frames` : "the camera the same"].join("; ")
    : null;
  const columns: DrawnColumn[] = captures[0].frames.map((frame, i) => {
    const cells: DrawnCell[] = captures.map(capture => ({ file: capture.frames[i]?.file ?? null, held: false }));
    if (differences && regions) {
      // A third row under the two builds: the lower build's picture darkened, the strong differences in magenta and
      // the faint in a dim blue, and each region outlined, the strong bold, so that a difference of a few pixels is still
      // found on a sheet of small cells and shading at the edges of letters is not taken for a fault. A frame whose
      // differences are all faint is drawn dimmed and says so, as a frame of the same pixels is.
      const difference = differences[i], width = difference.width, height = difference.height;
      const strongRegions = regions[i].filter(region => region.strong);
      const boxes = regions[i].map(box => ({ left: box.x / width, top: box.y / height, width: box.width / width, height: box.height / height, strong: box.strong }));
      cells.push(difference.count === 0
        ? { file: captures[1].frames[i]?.file ?? null, held: true, mark: "same pixels" }
        : difference.strong === 0
          ? { file: difference.file, held: true, mark: "faint only", note: differenceWords(difference), boxes }
          : {
            file: difference.file, held: false, boxes,
            note: `${differenceWords(difference)}; ${strongRegions.length} strong region${strongRegions.length === 1 ? "" : "s"}, largest ${boxWords(strongRegions[0])}`
          });
    }
    return { stamp: `${frame.frame} · ${frame.at} ms`, act: i === 0, cells };
  });
  const vp = viewportOf(scenario);
  const crop = captures.length === 1 ? captures[0].cropBox : null;
  const sheetWidth = crop ? crop.width : 440;
  const aspect = crop ? crop.width / crop.height : vp.width / vp.height;
  const oracleLines = captures.map(capture => `${captures.length > 1 ? `${capture.label} ` : ""}${capture.oracles.summaryLine}`);
  await drawSheet(browser, {
    heading: `${scenario.name}, stepped clock (frames every ${scenario.step} ms of the page's own time, the act at 0 ms after frame 1${crop ? `; 1:1 crop ${crop.width}x${crop.height} at ${crop.x},${crop.y}` : ""}${captures.length === 2 ? `; ${data}` : ""}): ${scenario.stepped?.did ?? scenario.did}`
      + (differences ? ` Difference row: magenta and bold yellow outlines, a channel differing by more than ${STRONG_LEVEL} of 255, which an eye could see; dim blue and dashed outlines, a fainter difference.` : ""),
    rows: [...captures.map(capture => capture.label), ...(differences ? ["difference"] : [])], columns,
    lines: line ? [line, ...oracleLines] : [`${captures[0].frames.length} frames; load ${captures[0].load.before.toFixed(1)}`, ...oracleLines],
    across: 4, width: sheetWidth, crop
  }, aspect, `${stem}.png`);
  fs.writeFileSync(`${stem}.json`, JSON.stringify({
    scenario: scenario.name, did: scenario.stepped?.did ?? scenario.did, clock: "stepped", viewport: vp, step: scenario.step, crop,
    ...(captures.length === 2 ? { data } : null),
    comparison: pixels && places && regions ? { strongLevel: STRONG_LEVEL, pixels, regions, places, rest, cameras, wires, line } : null,
    builds: captures.map(({ wiresAtRest: _wires, ...capture }) => ({ ...capture, frames: capture.frames.map(({ file: _file, ...frame }) => frame) }))
  }, null, 1));
  return { line, pixels: pixels ?? [] };
}

/** One row of the printed table: a build's numbers in a scenario. */
function tableRow(scenario: string, label: string, numbers: Numbers, load: number): string {
  const ms = (value: number | null): string => (value === null ? "-" : String(Math.round(value)));
  return [scenario, label, ms(numbers.actTaskMs), ms(numbers.layoutMs), ms(numbers.firstPictureMs), numbers.moveFrom === null ? "-" : String(numbers.moveFrames), ms(numbers.moveLongestGapMs), ms(numbers.longestGapMs), ms(numbers.longestTaskMs), load.toFixed(1)].join(" | ");
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const scenarios = options.staticAudit && !options.only
    ? []
    : SCENARIOS.filter(scenario => !options.only || options.only.includes(scenario.name));
  fs.mkdirSync(options.out, { recursive: true });
  const work = options.work ?? fs.mkdtempSync(path.join(os.tmpdir(), "motion-sheet-"));
  fs.mkdirSync(work, { recursive: true });
  const suffix = variant(options);
  const table: string[] = [];
  const oracleFailures: string[] = [];
  const summary: Record<string, unknown> = {};
  // A comparison of two builds is a comparison of their code: unless --data own, the --against build's code is served
  // with the --bundle build's data, since two builds' data differ whenever their repository did (on 2026-11-30 a graph of
  // twelve more files made every stepped frame of an Open differ by 237 px while the code drew it identically).
  let data = "one build";
  if (options.builds.length === 2) {
    const [above, below] = options.builds;
    if (options.data === "shared") {
      const site = path.join(work, "site-against");
      composeSite(above.site, below.site, site);
      above.site = site;
      data = `${above.label}'s code with ${below.label}'s data`;
    } else data = "each build with its own data";
  }
  const repeats: { scenario: string; comparison: string; pixels: FrameDifference[] }[] = [];
  const browser = await chromium.launch(browserLaunchOptions());
  try {
    for (const build of options.builds) build.served = await serve(build.site);
    if (options.staticAudit) {
      const target = options.builds[options.builds.length - 1];
      const staticResult = await runStaticClosingLinkAudit(browser, target.served!.origin, options.out);
      summary["static-audit"] = {
        passed: staticResult.passed,
        failedVerdicts: staticResult.failedVerdicts,
        totalVerdicts: staticResult.totalVerdicts,
        states: staticResult.states.map(s => ({ state: s.state, cameraScale: s.cameraScale, summary: s.report.summaryLine }))
      };
      console.log(`\nstatic-audit (${staticResult.passed ? "PASS" : `FAIL: ${staticResult.failedVerdicts}/${staticResult.totalVerdicts} verdicts failed`}):`);
      for (const s of staticResult.states) {
        console.log(`  ${s.state} (k=${s.cameraScale.toFixed(3)}): ${s.report.summaryLine}`);
        for (const v of s.report.verdicts) {
          if (!v.passed) oracleFailures.push(`static-audit/${s.state}/${v.name}: ${v.summary}`);
        }
      }
    }
    for (const scenario of scenarios) {
      if (options.repeatable) {
        if (!scenario.stepped && scenario.stepped !== undefined) { console.log(`${scenario.name}: no stepped capture (a load cannot be stepped).`); continue; }
        if (scenario.bundle && !fs.existsSync(path.join(options.builds[0].site, scenario.bundle, "index.html"))) { console.error(`${scenario.name}: no ${scenario.bundle}; run npm run e2e:bundles. Skipped.`); continue; }
        // The same build three times; the second and the third are each compared with the first, so a rare difference shows.
        const runs: SteppedCapture[] = [];
        for (let run = 1; run <= 3; run++) runs.push(await captureStepped(browser, options.builds[0].served!.origin, `run ${run}`, scenario, { ...options.capture, work }));
        for (const later of [2, 3]) {
          const stem = path.join(options.out, `${scenario.name}.stepped.repeat-${later}-over-1${suffix}`);
          const { line, pixels } = await steppedSheet(browser, scenario, [runs[0], runs[later - 1]], stem, "the same build, data and all");
          repeats.push({ scenario: scenario.name, comparison: `run ${later} against run 1`, pixels });
          summary[`${scenario.name}.stepped.repeat-${later}-over-1${suffix}`] = { comparison: line, loads: [runs[0].load, runs[later - 1].load] };
          console.log(`${scenario.name} stepped, run ${later} against run 1: ${line}`);
        }
        continue;
      }
      if (scenario.bundle) {
        const missing = options.builds.filter(build => !fs.existsSync(path.join(build.site, scenario.bundle, "index.html")));
        if (missing.length) { console.error(`${scenario.name}: no ${scenario.bundle} under ${missing.map(build => build.site).join(", ")}; run npm run e2e:bundles. Skipped.`); continue; }
      }
      for (const clock of options.clocks) {
        const stem = path.join(options.out, `${scenario.name}.${clock}${suffix}`);
        const started = Date.now();
        if (clock === "real") {
          // With --runs, the real clock's capture is made that many times, each its own sheet: what varies from run to run.
          for (let run = 1; run <= options.runs; run++) {
            const runStem = options.runs > 1 ? `${stem}.run-${run}` : stem;
            const key = `${scenario.name}.real${suffix}${options.runs > 1 ? `.run-${run}` : ""}`;
            const captures: RealCapture[] = [];
            for (const build of options.builds) captures.push(await captureReal(browser, build.served!.origin, build.label, scenario, { ...options.capture, plant: options.plant, work }));
            const { numbers } = await realSheet(browser, scenario, captures, options, runStem);
            captures.forEach((capture, row) => {
              table.push(tableRow(`${scenario.name}${options.runs > 1 ? ` run ${run}` : ""}`, capture.label, numbers[row], capture.load.before));
              summary[key] = { ...(summary[key] as object), [capture.label]: { ...numbers[row], oracles: capture.oracles.summaryLine, load: capture.load, ended: capture.ended, errors: capture.errors.length } };
              console.log(`${scenario.name} real (${capture.label}): ${capture.oracles.summaryLine}`);
              for (const v of capture.oracles.verdicts) {
                if (!v.passed) oracleFailures.push(`${scenario.name}/real/${v.name}: ${v.summary}`);
              }
            });
          }
        } else {
          if (scenario.stepped === null) { console.log(`${scenario.name}: no stepped capture (a load cannot be stepped).`); continue; }
          const captures: SteppedCapture[] = [];
          for (const build of options.builds) captures.push(await captureStepped(browser, build.served!.origin, build.label, scenario, { ...options.capture, work }));
          const { line } = await steppedSheet(browser, scenario, captures, stem, data);
          const lastCapture = captures[captures.length - 1];
          summary[`${scenario.name}.stepped${suffix}`] = { comparison: line, oracles: lastCapture.oracles.summaryLine, loads: captures.map(capture => capture.load) };
          console.log(`${scenario.name} stepped: ${lastCapture.oracles.summaryLine}`);
          if (line) console.log(`${scenario.name} stepped diff: ${line}`);
          for (const v of lastCapture.oracles.verdicts) {
            if (!v.passed) oracleFailures.push(`${scenario.name}/stepped/${v.name}: ${v.summary}`);
          }
        }
        console.log(`${scenario.name} ${clock}: ${path.relative(process.cwd(), stem)}${clock === "real" && options.runs > 1 ? `.run-1 to .run-${options.runs}` : ""}.png in ${((Date.now() - started) / 1000).toFixed(1)} s`);
      }
    }
  } finally {
    await browser.close();
    for (const build of options.builds) build.served?.stop();
    if (options.keep) console.log(`The pictures are kept in ${work}.`);
    else if (!options.work) fs.rmSync(work, { recursive: true, force: true });
    else for (const entry of fs.readdirSync(work)) if (/-(real|stepped)$|^site-against$/u.test(entry)) fs.rmSync(path.join(work, entry), { recursive: true, force: true });
  }
  if (options.repeatable) {
    // Any differing frame fails, faint or strong: that is what repeatable means. The sizes say whether a failure is noise.
    const failed = repeats.filter(repeat => repeat.pixels.some(difference => difference.count > 0));
    const strongly = failed.some(repeat => repeat.pixels.some(difference => difference.strong > 0));
    console.log(failed.length === 0
      ? `\nRepeatable: every stepped frame of ${repeats.length} comparisons of the build against itself agrees to the pixel.`
      : `\nNot repeatable: ${failed.map(repeat => `${repeat.scenario} (${repeat.comparison}: ${differingWords(repeat.pixels)})`).join("; ")}. `
        + (strongly
          ? "A comparison of two builds on these scenarios cannot tell a change of code from the run."
          : `Every difference is faint (no channel by more than ${STRONG_LEVEL} of 255): a comparison of two builds can still tell a strong difference from the run, not a faint one.`));
    if (failed.length) process.exitCode = 1;
  }
  if (table.length) {
    console.log("\nscenario | build | act's task | layout | first picture | move pictures | apart at most | longest gap | longest task | load");
    for (const row of table) console.log(row);
  }
  if (oracleFailures.length > 0) {
    console.log(`\nOracle findings (${oracleFailures.length}):`);
    for (const failure of oracleFailures) console.log(`  - ${failure}`);
    if (options.check) process.exitCode = 1;
  } else if (options.check) {
    console.log("\nOracle check: PASS (0 failures).");
  }
  const numbersFile = path.join(options.out, "numbers.json");
  let kept: Record<string, unknown> = {};
  try { kept = JSON.parse(fs.readFileSync(numbersFile, "utf8")) as Record<string, unknown>; } catch { /* the first run */ }
  fs.writeFileSync(numbersFile, JSON.stringify({ ...kept, ...summary }, null, 1));
}

runCommand("motion:sheet", main);
