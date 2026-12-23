#!/usr/bin/env node
/**
 * The layout lab: the 3D Local Map's picture eased headlessly from a built bundle by the page's own forces and motion,
 * and reported for a person to read. Until 2026-12-22 it also swept the 2D map's layout levers over captured cards;
 * a file held in 2D is drawn since then by `things.ts`, which has no levers to sweep. Commands:
 *
 *   npm run layout:lab -- spatial <bundle/scope> [--preset compact|relaxed] [--config @export.json] [--ticks <most>] [--code true|false] [--tests true|false] [--assets true|false] [--docs true|false] [--unsupported true|false] [--layout flow|structure] [--out <dir>]
 *   npm run layout:lab -- drift <bundle/scope> [--preset compact|relaxed] [--layout flow|structure|both] [--gravity a,b,c] [--range a,b,c] [--approximation a,b,c] [--spring a,b,c] [--energy a,b,c] [--tether a,b,c] [--cycles <n>] [--ticks <most>] [--toggle tests|assets|none] [--label <name>] [--out <dir>]
 *   npm run layout:lab -- approximation <bundle/scope>[,<bundle/scope>...] [--preset compact|relaxed] [--layout flow|structure|both] [--approximations a,b,c] [--ticks <most>] [--large <explorer-data.json> --state <file holding an address>] [--name <name>] [--counts a,b] [--runs <n>] [--tick <approximation>] [--label <name>] [--out <dir>]
 *
 * Every command accepts --preset compact|relaxed; `spatial` also accepts the settings JSON exported by the page.
 *
 * The scopes are the deck's: repository/five, repository/chain, estate/five,
 * estate/chain. The bundles must be built first (`npm run live-documentation:visualize`
 * and `:estate`). Reports go under the open dev day's probe folder unless `--out` says
 * otherwise. `drift` toggles one
 * file type out of the full 3D picture and back in for a number of cycles,
 * each change eased as the page eases it at every setting of the update
 * energy named (`--energy`, the page's default alone by default), of the
 * tether, of gravity, of the repulsion's reach and of its approximation, and
 * tabulates the picture's extent after each cycle beside how far the
 * unchanged spheres moved and how many ticks each change took to be still
 * (2026-10-17, the energy 2026-10-18, the motion and its tether 2026-10-21).
 * `approximation` measures the repulsion's approximation against the exact
 * sum at each setting named (2026-10-28): with `--large` and `--state`, one
 * evaluation's time at D3's seed of a large bundle as a saved address shows
 * it, at its first spheres (`--counts`) and all of them, the forces' error
 * there and, with `--tick`, the first tick at that setting; for each scope's
 * bundle, the forces' error at the exact field's rest and the pictures eased
 * to rest from one seed at every setting, against the exact one's, with the
 * exact sum taken in another order (every cell opened) as the measure of
 * noise. Its report goes under the open dev day's probe folder's `approximation`.
 * `--ticks` is the most ticks any one easing may take, in `spatial`, `drift`
 * and `approximation` alike.
 */
import * as fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";

import { applyLayoutPreset, applyLayoutSettings, readLayoutSettings } from "../../packages/explorer/src/client/layout-presets";
import { getDefaultTuning } from "../../packages/explorer/src/client/persistence/local-storage";
import type { SpatialLayout } from "../../packages/explorer/src/client/types";
import type { StaticExplorerData } from "../../packages/explorer/src/shared/staticExplorerData";
import { firstTick, forceErrors, renderApproximationReport, restPictures, restSubject, savedPicture, seatedPrefix, timeEvaluations, type ApproximationReport } from "./approximation";
import { openDevDay } from "./dev-day";
import { measureDrift, rangeOf, renderDriftReports, toggledArchetype, type DriftReport } from "./drift";
import { findScope, loadBundleData, loadBundleGraph, scopeSlug } from "./scopes";
import { renderSpatialReport, spatialReport } from "./spatial";

interface Args {
  verb: string;
  scope: string;
  options: Record<string, string>;
}

function parseArgs(argv: readonly string[]): Args {
  const [verb, scope, ...rest] = argv;
  const options: Record<string, string> = {};
  for (let i = 0; i < rest.length; i++) {
    const token = rest[i];
    if (!token.startsWith("--")) continue;
    const name = token.slice(2);
    const next = rest[i + 1];
    if (next !== undefined && !next.startsWith("--")) { options[name] = next; i++; }
    else options[name] = "true";
  }
  return { verb: verb ?? "", scope: scope ?? "", options };
}

const defaultOut = (folder = "layout-lab"): string => path.join(openDevDay(), "Probes", folder);

/** A list of numbers from an option, `a,b,c`, or the fallback when the option is absent. */
const numbers = (spec: string | undefined, fallback: readonly number[]): number[] =>
  spec ? spec.split(",").map(part => { const n = Number(part); if (!Number.isFinite(n)) throw new Error(`Not a number: ${part}`); return n; }) : [...fallback];

/** The layouts an option names: one of them, or both by default. */
const layoutsOf = (option: string | undefined): readonly SpatialLayout[] =>
  option === "both" || !option ? ["flow", "structure"]
    : option === "flow" || option === "structure" ? [option]
    : (() => { throw new Error("--layout must be flow, structure or both."); })();

async function main(): Promise<void> {
  const { verb, scope, options } = parseArgs(process.argv.slice(2));
  if (!verb || !scope) {
    console.error("Usage: layout-lab <spatial|drift|approximation> <bundle/scope> [--preset compact|relaxed] [options]");
    process.exit(2);
  }
  const preset = options.preset ?? "relaxed";
  if (preset !== "compact" && preset !== "relaxed") throw new Error("Preset must be compact or relaxed.");
  if (verb === "approximation") {
    const runs = scope.split(",").map(findScope);
    const approximations = numbers(options.approximations, [0.3, 0.5, 0.7, 0.9, 1.2]);
    if (approximations.some(value => !(value > 0))) throw new Error("--approximations names settings above zero; the exact sum is measured always.");
    const maxTicks = Number(options.ticks ?? 5_000);
    const tuning = applyLayoutPreset(getDefaultTuning(), preset).forceGraph;
    const report: ApproximationReport = { measuredAt: new Date().toISOString(), scopes: runs.map(run => `${run.bundle}/${run.scopeName}`), tuning, maxTicks, errors: [], rests: [], resolutions: [] };
    if (options.large) {
      if (!options.state) throw new Error("--large needs --state, a file holding the address the picture is shown at.");
      const started = Date.now();
      const picture = savedPicture(JSON.parse(await fs.readFile(options.large, "utf8")) as StaticExplorerData, (await fs.readFile(options.state, "utf8")).trim());
      const name = options.name ?? path.basename(path.dirname(options.large));
      const timings = timeEvaluations(picture, [...numbers(options.counts, [1000, 5000]), picture.nodes.length], approximations, Number(options.runs ?? 5));
      const seat = seatedPrefix(picture, picture.nodes.length);
      const errors = forceErrors(`${name} at D3's seed`, seat.nodes, seat.links, seat.positions, picture.tuning, picture.layout, approximations);
      report.large = { label: name, spheres: picture.nodes.length, links: picture.links.length, tuning: picture.tuning, layout: picture.layout, timings, errors,
        ...(options.tick ? { firstTick: firstTick(picture, Number(options.tick)) } : {}) };
      console.log(`${name}: ${picture.nodes.length} spheres timed and measured in ${((Date.now() - started) / 1000).toFixed(0)} s.`);
    }
    for (const run of runs) {
      const graph = await loadBundleGraph(run);
      for (const layout of layoutsOf(options.layout)) {
        const started = Date.now();
        const { rows, resolution, rest } = restPictures(graph, run, tuning, layout, [1e-9, ...approximations], maxTicks);
        report.rests.push(...rows);
        report.resolutions.push(resolution);
        report.errors.push(...forceErrors(restSubject(run, layout), rest.nodes, rest.links, rest.positions, tuning, layout, approximations));
        console.log(`${run.bundle} ${layout}: ${rows.map(row => `${row.approximation} ${row.still ? `still in ${row.ticks}` : `not still in ${row.ticks}`}`).join(", ")}; ${((Date.now() - started) / 1000).toFixed(0)} s.`);
      }
    }
    const out = options.out ?? defaultOut("approximation"), stem = path.join(out, options.label ?? "measurements");
    await fs.mkdir(out, { recursive: true });
    await fs.writeFile(`${stem}.json`, JSON.stringify(report, null, 2) + "\n");
    await fs.writeFile(`${stem}.md`, renderApproximationReport(report));
    console.log(`Report at ${path.relative(process.cwd(), stem)}.{md,json}.`);
    return;
  }
  const run = findScope(scope);
  const out = options.out ?? defaultOut();
  if (verb === "spatial") {
    const data = await loadBundleData(run);
    const graph = await loadBundleGraph(run);
    const spec = options.config ?? "{}";
    const parsed: unknown = JSON.parse(spec.startsWith("@") ? await fs.readFile(spec.slice(1), "utf8") : spec);
    const settings = readLayoutSettings(parsed);
    const tuning = applyLayoutSettings(applyLayoutPreset(getDefaultTuning(), preset), settings).forceGraph;
    for (const name of ["code", "tests", "assets", "docs", "unsupported"] as const) if (options[name] && options[name] !== "true" && options[name] !== "false") throw new Error(`--${name} must be true or false.`);
    const layout = options.layout ?? "flow";
    if (layout !== "flow" && layout !== "structure") throw new Error("--layout must be flow or structure.");
    const showDocs = options.docs !== "false";
    const related = showDocs ? data.relatedDocLinks ?? [] : [];
    const report = spatialReport(graph, run, tuning, Number(options.ticks ?? 20_000), {
      showCode: options.code !== "false", showTests: options.tests !== "false", showAssets: options.assets !== "false", showDocs, showUnsupported: options.unsupported !== "false"
    }, related, layout);
    const label = options.label ?? `spatial-${layout}-${preset}`;
    await fs.mkdir(out, { recursive: true });
    const stem = path.join(out, `${scopeSlug(run)}-${label}`);
    await fs.writeFile(`${stem}.json`, JSON.stringify(report, null, 2) + "\n");
    await fs.writeFile(`${stem}.md`, renderSpatialReport(report));
    const memberships = report.links.filter(link => link.kind === "containment").length;
    console.log(`${report.nodes.length} nodes, ${report.links.length - memberships} reference pairs, ${memberships} containment links in the ${layout} layout; ${report.overlaps} sphere overlaps. Report at ${path.relative(process.cwd(), stem)}.{md,json}.`);
    return;
  }
  if (verb === "drift") {
    const graph = await loadBundleGraph(run);
    const base = applyLayoutPreset(getDefaultTuning(), preset).forceGraph;
    const layouts = layoutsOf(options.layout);
    const gravities = numbers(options.gravity, [0, 0.02, 0.05, 0.1]);
    const ranges = numbers(options.range, [0]);
    const approximations = numbers(options.approximation, [base.approximation]);
    const energies = numbers(options.energy, [base.updateEnergy]);
    const tethers = numbers(options.tether, [base.tether]);
    const springs = numbers(options.spring, [base.linkStrength]);
    const cycles = Number(options.cycles ?? 5);
    const ticks = Number(options.ticks ?? 20_000);
    const toggle = options.toggle ?? "tests";
    const toggledKind = toggledArchetype(toggle);
    // The full picture is the cold start's (tests shown, assets hidden) with the toggled type shown, so that the toggle
    // has something to remove; `none` is the control, a reheat with no change at all.
    const include = (node: { archetype: string }): boolean => {
      const archetype = node.archetype.toLowerCase();
      if (archetype === toggledKind) return true;
      if (archetype === "asset") return options.assets === "true";
      if (archetype === "test") return options.tests !== "false";
      return true;
    };
    const toggled = (node: { archetype: string }): boolean => toggledKind !== null && node.archetype.toLowerCase() === toggledKind;
    const reports: DriftReport[] = [];
    for (const layout of layouts) for (const updateEnergy of energies) for (const tether of tethers) for (const linkStrength of springs) for (const gravity of gravities) for (const chargeRange of ranges) for (const approximation of approximations) {
      const started = Date.now();
      const report = measureDrift(graph, include, toggled, { ...base, gravity, chargeRange, approximation, updateEnergy, tether, linkStrength }, layout, cycles, ticks);
      reports.push(report);
      const last = report.cycles[report.cycles.length - 1];
      const settles = rangeOf(report.cycles.flatMap(cycle => [cycle.settleTicks.removed, cycle.settleTicks.restored]));
      console.log(`${layout}, energy ${updateEnergy}, tether ${tether}, spring ${linkStrength}, gravity ${gravity}, reach ${chargeRange || "unbounded"}, approximation ${approximation}: extent ${report.start.extent.toFixed(1)} to ${last.extent.toFixed(1)} (${(last.extent / report.start.extent).toFixed(2)}x) over ${cycles} cycles; unchanged spheres moved a mean of ${(report.cycles.reduce((sum, cycle) => sum + cycle.meanMoveOfUnchanged, 0) / cycles).toFixed(1)} per restore; a change was still in ${settles} ticks; ${((Date.now() - started) / 1000).toFixed(0)} s.`);
    }
    const label = options.label ?? `drift-${toggle}-${preset}`;
    const title = toggledKind === null ? `3D Local Map drift: ${run.bundle}, a reheat with nothing toggled, the ${preset} preset` : `3D Local Map drift: ${run.bundle}, toggling ${toggle}, the ${preset} preset`;
    await fs.mkdir(out, { recursive: true });
    const stem = path.join(out, `${run.bundle}-${label}`);
    await fs.writeFile(`${stem}.json`, JSON.stringify(reports, null, 2) + "\n");
    await fs.writeFile(`${stem}.md`, renderDriftReports(reports, title));
    console.log(`Report at ${path.relative(process.cwd(), stem)}.{md,json}.`);
    return;
  }
  console.error(`Unknown verb ${JSON.stringify(verb)}; use spatial, drift or approximation.`);
  process.exit(2);
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
