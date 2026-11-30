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
 *   [--step <ms>] [--before <ms>] [--fold <cells>] [--plant stall:<ms>|flash] [--out <dir>] [--work <dir>] [--keep-pictures]
 * ```
 *
 * Run through the browser lane, after `npm run build` and `npm run live-docs:visualize` (and `npm run e2e:bundles` for
 * the estate scenario). Sheets (PNG) and logs (JSON) go to the open dev day's `Screenshots/motion-sheets/` unless `--out`
 * says otherwise; the pictures they are made of are written to a work folder and removed at the end.
 */
import { chromium, type Browser } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { browserLaunchOptions } from "../../tests/e2e/browser-launch";
import { openDevDay } from "../layout-lab/dev-day";
import { optionValue, runCommand, UsageError } from "../live-docs/cli";
import { serve, VIEWPORT, type CaptureOptions, type Served } from "./browser";
import { comparePlaces, comparisonLine, type PlaceComparison } from "./compare";
import { drawSheet, pixelDifferences, shareOfColour, visibleChanges, type DrawnColumn } from "./draw";
import { captureReal, type Plant, type RealCapture } from "./real-clock";
import { SCENARIOS, type Scenario } from "./scenarios";
import { captureStepped, type SteppedCapture } from "./stepped-clock";
import { columnsOf, foldHeld, gridTimes, numbersLine, numbersOf, type Numbers } from "./timeline";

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
    capture: { search: false, cpuThrottle: 1 }, step: DEFAULT_STEP, before: 100, fold: 4, plant: null, keep: false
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
    else if (arg === "--step") options.step = positive(optionValue(args, ++i, arg), arg);
    else if (arg === "--before") options.before = Number(optionValue(args, ++i, arg));
    else if (arg === "--fold") options.fold = positive(optionValue(args, ++i, arg), arg);
    else if (arg === "--plant") options.plant = parsePlant(optionValue(args, ++i, arg));
    else if (arg === "--keep-pictures") options.keep = true;
    else throw new UsageError(`${arg} is not an option. Options: --bundle --label --against --against-label --only (${SCENARIOS.map(s => s.name).join(", ")}) --out --work --clock --cpu-throttle --search --step --before --fold --plant --keep-pictures`);
  }
  if (options.only) {
    const unknown = options.only.filter(name => !SCENARIOS.some(scenario => scenario.name === name));
    if (unknown.length) throw new UsageError(`No scenario ${unknown.join(", ")}; the scenarios are ${SCENARIOS.map(s => s.name).join(", ")}.`);
  }
  if (options.plant && options.clocks.includes("stepped")) options.clocks = ["real"];
  // The --against build above, as the sheet draws it.
  const builds: Build[] = [...(against ? [{ label: againstLabel, site: path.resolve(against) }] : []), { label, site: path.resolve(bundle) }];
  for (const build of builds) {
    if (!fs.existsSync(path.join(build.site, "index.html"))) throw new UsageError(`No built Explorer at ${build.site}; run npm run live-docs:visualize first.`);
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
      cells: item.column.cells.map((cell, row) => ({
        file: cell.picture >= 0 ? visible[row][cell.picture].file : null, held: !cell.fresh,
        mark: littleIn(row, item.column.at - options.step, item.column.at) ? "little change" : "held"
      }))
    };
  });
  const numbers = captures.map((capture, row) => numbersOf(
    presented[row], capture.frames, capture.tasks,
    capture.actTaskMs, capture.layoutMs));
  const conditions = [
    options.capture.cpuThrottle !== 1 ? `CPU slowed ${options.capture.cpuThrottle}x` : "",
    options.capture.search ? "continuing search on" : "continuing search off",
    options.plant ? `planted ${options.plant.kind === "stall" ? `stall of ${options.plant.ms} ms` : "one-frame flash"} at the page's frame ${options.plant.frame} after the act` : ""
  ].filter(Boolean).join(", ");
  await drawSheet(browser, {
    heading: `${scenario.name}, real clock (${conditions}): ${scenario.did} Cells every ${options.step} ms from the act; dimmed and marked: no visible change presented since the cell before ("little change": under ${LITTLE * 100}% of the picture); dashed: a run of more than ${options.fold} such cells folded.`,
    rows: captures.map(capture => capture.label),
    columns, lines: captures.map((capture, row) => numbersLine(numbers[row], capture.load.before)),
    across: 6, width: 300
  }, VIEWPORT.width / VIEWPORT.height, `${stem}.png`);
  const proofs = await Promise.all(captures.map(capture => proof(browser, capture)));
  const log = {
    scenario: scenario.name, did: scenario.did, clock: "real", viewport: VIEWPORT,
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
async function steppedSheet(browser: Browser, scenario: Scenario, captures: SteppedCapture[], stem: string): Promise<{ line: string | null }> {
  let pixels: number[] | null = null;
  let places: PlaceComparison | null = null;
  if (captures.length === 2) {
    const [above, below] = captures;
    pixels = await pixelDifferences(browser, below.frames.map((frame, i) => [above.frames[i]?.file ?? frame.file, frame.file] as [string, string]));
    places = comparePlaces(above.frames, below.frames);
  }
  const line = pixels && places ? comparisonLine(pixels, places) : null;
  const columns: DrawnColumn[] = captures[0].frames.map((frame, i) => ({
    stamp: `${frame.frame} · ${frame.at} ms`, act: i === 0,
    cells: captures.map((capture, row) => ({
      file: capture.frames[i]?.file ?? null, held: false,
      note: pixels && row === captures.length - 1 ? (pixels[i] === 0 ? "same pixels" : `${pixels[i].toLocaleString("en")} px differ`) : undefined
    }))
  }));
  await drawSheet(browser, {
    heading: `${scenario.name}, stepped clock (frames every ${scenario.step} ms of the page's own time, the act at 0 ms after frame 1): ${scenario.stepped?.did ?? scenario.did}`,
    rows: captures.map(capture => capture.label), columns,
    lines: line ? [line] : [`${captures[0].frames.length} frames; load ${captures[0].load.before.toFixed(1)}`],
    across: 4, width: 440
  }, VIEWPORT.width / VIEWPORT.height, `${stem}.png`);
  fs.writeFileSync(`${stem}.json`, JSON.stringify({
    scenario: scenario.name, did: scenario.stepped?.did ?? scenario.did, clock: "stepped", viewport: VIEWPORT, step: scenario.step,
    comparison: pixels && places ? { pixels, places, line } : null,
    builds: captures.map(capture => ({ ...capture, frames: capture.frames.map(({ file: _file, ...frame }) => frame) }))
  }, null, 1));
  return { line };
}

/** One row of the printed table: a build's numbers in a scenario. */
function tableRow(scenario: string, label: string, numbers: Numbers, load: number): string {
  const ms = (value: number | null): string => (value === null ? "-" : String(Math.round(value)));
  return [scenario, label, ms(numbers.actTaskMs), ms(numbers.layoutMs), ms(numbers.firstPictureMs), numbers.moveFrom === null ? "-" : String(numbers.moveFrames), ms(numbers.moveLongestGapMs), ms(numbers.longestGapMs), ms(numbers.longestTaskMs), load.toFixed(1)].join(" | ");
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const scenarios = SCENARIOS.filter(scenario => !options.only || options.only.includes(scenario.name));
  fs.mkdirSync(options.out, { recursive: true });
  const work = options.work ?? fs.mkdtempSync(path.join(os.tmpdir(), "motion-sheet-"));
  fs.mkdirSync(work, { recursive: true });
  const suffix = variant(options);
  const table: string[] = [];
  const summary: Record<string, unknown> = {};
  const browser = await chromium.launch(browserLaunchOptions());
  try {
    for (const build of options.builds) build.served = await serve(build.site);
    for (const scenario of scenarios) {
      if (scenario.bundle) {
        const missing = options.builds.filter(build => !fs.existsSync(path.join(build.site, scenario.bundle, "index.html")));
        if (missing.length) { console.error(`${scenario.name}: no ${scenario.bundle} under ${missing.map(build => build.site).join(", ")}; run npm run e2e:bundles. Skipped.`); continue; }
      }
      for (const clock of options.clocks) {
        const stem = path.join(options.out, `${scenario.name}.${clock}${suffix}`);
        const started = Date.now();
        if (clock === "real") {
          const captures: RealCapture[] = [];
          for (const build of options.builds) captures.push(await captureReal(browser, build.served!.origin, build.label, scenario, { ...options.capture, plant: options.plant, work }));
          const { numbers } = await realSheet(browser, scenario, captures, options, stem);
          captures.forEach((capture, row) => {
            table.push(tableRow(scenario.name, capture.label, numbers[row], capture.load.before));
            summary[`${scenario.name}.real${suffix}`] = { ...(summary[`${scenario.name}.real${suffix}`] as object), [capture.label]: { ...numbers[row], load: capture.load, ended: capture.ended, errors: capture.errors.length } };
          });
        } else {
          if (scenario.stepped === null) { console.log(`${scenario.name}: no stepped capture (a load cannot be stepped).`); continue; }
          const captures: SteppedCapture[] = [];
          for (const build of options.builds) captures.push(await captureStepped(browser, build.served!.origin, build.label, scenario, { ...options.capture, work }));
          const { line } = await steppedSheet(browser, scenario, captures, stem);
          summary[`${scenario.name}.stepped${suffix}`] = { comparison: line, loads: captures.map(capture => capture.load) };
          if (line) console.log(`${scenario.name} stepped: ${line}`);
        }
        console.log(`${scenario.name} ${clock}: ${path.relative(process.cwd(), stem)}.png in ${((Date.now() - started) / 1000).toFixed(1)} s`);
      }
    }
  } finally {
    await browser.close();
    for (const build of options.builds) build.served?.stop();
    if (options.keep) console.log(`The pictures are kept in ${work}.`);
    else if (!options.work) fs.rmSync(work, { recursive: true, force: true });
    else for (const entry of fs.readdirSync(work)) if (/-(real|stepped)$/u.test(entry)) fs.rmSync(path.join(work, entry), { recursive: true, force: true });
  }
  if (table.length) {
    console.log("\nscenario | build | act's task | layout | first picture | move pictures | apart at most | longest gap | longest task | load");
    for (const row of table) console.log(row);
  }
  const numbersFile = path.join(options.out, "numbers.json");
  let kept: Record<string, unknown> = {};
  try { kept = JSON.parse(fs.readFileSync(numbersFile, "utf8")) as Record<string, unknown>; } catch { /* the first run */ }
  fs.writeFileSync(numbersFile, JSON.stringify({ ...kept, ...summary }, null, 1));
}

runCommand("motion:sheet", main);
