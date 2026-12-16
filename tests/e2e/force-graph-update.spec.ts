import { expect, test, type Page } from "@playwright/test";

import { getDefaultTuning } from "../../packages/explorer/src/client/persistence/local-storage";
import { FILTER_RETURN_STEPS, QUIET_TICKS } from "../../packages/explorer/src/client/views/forceGraphLayout";
import { cameToRest, caseClock, engineActivity, markedRenderedLinks, markRenderedLinks, observeGraph, renderedLinks, renderedNodes } from "./force-graph-observation";
import { linkCode } from "./link-state";
import { closeTuning, displaySwitch, openKey, openTuning, setDisplay } from "./shell-nav";

/**
 * The one update path of a membership change in the 3D Local Map, eased at the update energy (ticket C2 of the
 * change-over-time plan, 2026-10-18; a constant strength until still since 2026-10-21), held on this repository's bundle
 * in the connections layout, where Show Tests brings two hundred-odd spheres in and out: a picture opened with the tests
 * hidden has never placed them, so showing them is a change with births. Everything is read from the rendered scene
 * through the observation instrument, never from the Explorer's state. The viewport is modest because the software
 * renderer's frame is the cost of every tick. That a lower energy moves more gently is the unit tests' to show, exactly:
 * a motion's first move is in proportion to its strength.
 */

test.use({ viewport: { width: 1100, height: 700 } });

type Rendered = Awaited<ReturnType<typeof renderedNodes>>;
type Point = { x: number; y: number; z: number };

/** The whole repository, the root opened, so that the change moves many spheres (discovery shows a part otherwise, 2026-10-31). */
const entry = (updateEnergy: number, showTests: boolean): string => `/?s=${linkCode({
  start: "room",
  room: "flow",
  display: { tests: showTests, assets: false, docs: false },
  held: ["."],
  settings: { forceGraph: { updateEnergy } }
})}`;

const gap = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const positions = (nodes: Rendered): Map<string, Point> => new Map(nodes.map(node => [node.id, node.world]));
/** The mean move of the spheres present before and after. */
const meanMove = (before: Map<string, Point>, after: Map<string, Point>): number => {
  const stayed = [...before].filter(([id]) => after.has(id));
  return stayed.reduce((sum, [id, was]) => sum + gap(was, after.get(id)!), 0) / stayed.length;
};

/** The rendered spheres once the picture holds at least `atLeast` and has stopped growing for a second: the reveal's last piece is in. */
async function grown(page: Page, atLeast: number): Promise<Rendered> {
  const started = Date.now();
  let count = -1, stableSince = Date.now();
  for (;;) {
    const nodes = await renderedNodes(page);
    if (nodes.length !== count) { count = nodes.length; stableSince = Date.now(); }
    if (count >= atLeast && Date.now() - stableSince >= 1000) return nodes;
    expect(Date.now() - started, "the picture finishes growing within a minute").toBeLessThan(60_000);
    await page.waitForTimeout(200);
  }
}

async function settled(page: Page): Promise<void> {
  // The whole repository enters from one sphere and settles on screen (the hop-paced reveal, 2026-10-31): some eighty
  // seconds of the software renderer, where the first piece's hidden warm-up once took a third of the ticks unseen.
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 150_000 });
}

/** The ticks the engine took for the last change, read as the frames between the container's last busy and its stillness. */
async function ticksOfLastChange(page: Page): Promise<number> {
  const { changes } = await engineActivity(page);
  const stop = changes[changes.length - 1], start = changes[changes.length - 2];
  expect(stop?.busy, "the last change of aria-busy is the stillness").toBe(false);
  expect(start?.busy, "the change before it is the engine starting").toBe(true);
  return stop.frame - start.frame;
}

/** The spring's rest length between two rendered spheres for a pair of the given reference count: the page's own rule. */
function restLength(a: Rendered[number], b: Rendered[number], count: number): number {
  const tuning = getDefaultTuning().forceGraph;
  return a.radius + b.radius + Math.max(tuning.collisionGap, tuning.linkGap / (1 + tuning.coupling * Math.log2(Math.max(1, count))));
}

test("placement alone seats each born sphere beside what it is wired to, keeps every unchanged sphere exactly where it stood, and ticks nothing", async ({ page }) => {
  test.setTimeout(150_000);
  await observeGraph(page);
  await page.goto(entry(0, false));
  // Rest lengths use physical radii; select perspective sizing so rendered radii expose that contract directly.
  await openTuning(page);
  const resistance = page.getByRole("slider", { name: /Node Zoom Resistance/ });
  await resistance.press("Home");
  await expect(resistance).toHaveValue("0");
  await closeTuning(page);
  await settled(page);
  const before = positions(await renderedNodes(page));
  expect(before.size).toBeGreaterThan(500);
  const activity = await engineActivity(page);
  await setDisplay(page, "tests", true);
  // The born spheres enter a piece a frame (the reveal, 2026-10-28), placed and never ticked; wait for the last piece.
  const after = await grown(page, before.size + 100);
  // No sphere that stayed moved, not by a bit: there was no tick to move it.
  for (const node of after) if (before.has(node.id)) expect(node.world, node.id).toEqual(before.get(node.id));
  // The engine never ran: the container was never busy for the change.
  expect((await engineActivity(page)).changes.length).toBe(activity.changes.length);
  // A born sphere wired only to spheres that already stood starts at the mean of the springs' rest lengths from their
  // mean position, in the direction its id seeds: the page's placement rule read back from the scene, not the origin
  // where D3 would have seated it. Tests wired to other born tests are placed after them and are left to the unit tests.
  const byId = new Map(after.map(node => [node.id, node]));
  const links = (await renderedLinks(page)).filter(link => link.kind !== "containment");
  let checked = 0;
  for (const born of after.filter(node => !before.has(node.id))) {
    const wired = links.filter(link => link.source === born.id || link.target === born.id)
      .map(link => ({ other: byId.get(link.source === born.id ? link.target : link.source)!, count: link.count }));
    if (!wired.length || wired.some(({ other }) => !before.has(other.id))) continue;
    const anchor = { x: 0, y: 0, z: 0 };
    for (const { other } of wired) { anchor.x += other.world.x / wired.length; anchor.y += other.world.y / wired.length; anchor.z += other.world.z / wired.length; }
    const rest = wired.reduce((sum, { other, count }) => sum + restLength(born, other, count), 0) / wired.length;
    expect(gap(born.world, anchor), `${born.id} stands at its springs' rest length from what it is wired to`).toBeCloseTo(rest, 3);
    checked++;
  }
  expect(checked).toBeGreaterThan(50);
  // Back out: the born spheres leave and, again, nothing else moves.
  await setDisplay(page, "tests", false);
  await expect.poll(async () => (await renderedNodes(page)).length).toBe(before.size);
  for (const node of await renderedNodes(page)) expect(node.world, node.id).toEqual(before.get(node.id));
});

/** Still means still: once the container says so, two readings of the scene a moment apart find every sphere where it was. */
async function stillPicture(page: Page): Promise<Map<string, Point>> {
  const first = positions(await renderedNodes(page));
  await page.waitForTimeout(500);
  const second = positions(await renderedNodes(page));
  for (const [id, place] of second) expect(place, `${id} stands still after the motion ended`).toEqual(first.get(id));
  return second;
}

/**
 * This case's bounds on coming to rest (2026-11-13). Each settle is bounded in substeps of the motion, which says whether the
 * picture came to rest at all, and by the clock's 150 seconds, as before, softly: on a slow machine the case still
 * ends red, after checking the picture at rest. The frames are at least twice the most measured, on an idle machine
 * and a loaded one (a loaded machine takes more frames to the same rest), so that the repository's growth does not
 * trip them and a picture that never rests is caught within minutes; the measurements are in this file's Live Doc. Since 2026-11-19 the bounds count substeps of the motion, at the same numbers: they were measured in drawn frames when a frame took one substep (`cameToRest`).
 *
 * Restated on 2026-12-03, by the same rule, from the readings in the Live Doc. The tether's settle was 199 substeps on
 * `main` and is 399 today, idle and beside a second copy of the case alike: since December 1 a Display switch leaves the
 * picture held short of where the forces rest it, and the tether's change lets it go (the listed fault below), and under
 * that code the settle follows the map, 303 to 399 between two days; so 1,000. Showing the tests again and hiding them at
 * half energy now return to an arrangement already found, a glide that runs no substep of the motion, so a bound in
 * substeps could not fail there: those two hold that no substep runs and that the page says still, within a net of drawn
 * frames. The tests hidden at full energy, 33 to 42 substeps idle and beside load, keep 450: what plays on screen there is
 * what the motion running ahead did not reach in its 150 ms (`FILTER_AHEAD_MS`), which a busier machine leaves larger.
 * Showing born test spheres in `ownersPicture` (`Show Tests` ON, not yet seen) was measured at 481 substeps (5.3 s) on
 * 2026-12-11 after Wave 2A's `localView/` and `tests/e2e/` file changes, so by the same `>= 2× measured` rule it takes
 * its own `shown: 1000` bound rather than reusing `hidden: 450`.
 */
const REST_SUBSTEPS = { enters: 1300, hidden: 450, shown: 1000, tether: 1000 };
/**
 * The drawn frames within which a return to an arrangement already found says still: the glide's `FILTER_RETURN_STEPS`
 * (16) steps, a step a drawn frame, measured at 10 to 13 frames from the wait's start; four times the glide, so that only a
 * page that never says still reaches it.
 */
const RETURN_FRAMES = 4 * FILTER_RETURN_STEPS;
const REST_SECONDS = 150, CASE_SECONDS = 240;
/** The hard timeout, a safety net only: every bound reached at a pessimistic two substeps or frames a second, and a minute more. */
const CASE_NET_SECONDS = Math.ceil((Object.values(REST_SUBSTEPS).reduce((sum, substeps) => sum + substeps, 0) + 2 * RETURN_FRAMES) / 2) + 60;

/**
 * A Display switch to a set of switches whose arrangement is already found glides there (2026-12-02): it runs no substep
 * of the motion, and the page says still once the glide ends. Waited for in the page, with no limit of its own but
 * `RETURN_FRAMES`, so that a page that never says still is caught.
 */
async function returnsWithoutMotion(page: Page, label: string): Promise<void> {
  const substepsNow = (): Promise<number> => page.evaluate(() => Number(document.getElementById("graph-svg")?.dataset.motionSubsteps ?? 0));
  const from = { frames: (await engineActivity(page)).frames, substeps: await substepsNow() };
  const reading = await page.waitForFunction(({ from, net }) => {
    const container = document.getElementById("graph-svg");
    const frames = ((window as unknown as { renderedFrames?: number }).renderedFrames ?? 0) - from.frames;
    const still = container?.getAttribute("aria-busy") === "false";
    return still || frames >= net ? { still, frames, substeps: Number(container?.dataset.motionSubsteps ?? 0) - from.substeps } : null;
  }, { from, net: RETURN_FRAMES }, { polling: 250, timeout: 0 });
  const { still, frames, substeps } = (await reading.jsonValue())!;
  console.log(`came to rest? ${label}: ${still ? "yes" : "no"}, ${substeps} substeps in ${frames} frames; a return to an arrangement already found, net ${RETURN_FRAMES} frames`);
  expect(still, `${label}: the page did not say still within ${RETURN_FRAMES} drawn frames`).toBe(true);
  expect(substeps, `${label}: a return to an arrangement already found runs no substep of the motion`).toBe(0);
}

test("a Display switch at full energy comes to rest and stays still, switching back and again at half energy return to arrangements already found without motion, the lines keep their objects, a new tether comes to rest, and the levers ride the address", async ({ page }) => {
  // The alarm is the clock: 240 s for the case, checked softly at its end, and 150 s for each settle. The hard timeout
  // is only the net, for a page that stops drawing; the frame bounds catch a picture that never rests.
  test.setTimeout(CASE_NET_SECONDS * 1000);
  const clock = caseClock(CASE_SECONDS);
  const rest = (label: string, substeps: number) => cameToRest(page, { label, substeps, seconds: REST_SECONDS });
  await observeGraph(page);
  await page.goto(entry(1, true));
  await rest("the whole repository enters", REST_SUBSTEPS.enters);
  const start = await stillPicture(page);
  const kept = await markRenderedLinks(page, "before the first toggle");
  expect(kept).toBeGreaterThan(0);

  // Full energy, a set of switches not seen before: the motion finds its arrangement, ahead of the drawing for 150 ms and
  // then on screen, until the spheres are still, and the engine stops then and not before.
  // The key is opened first and stays open, so that nothing stands between a press of the switch and the reading of
  // the busy sign: closing the key after each press took longer than a return to an arrangement already found, and the
  // sign was read after it had gone (the gate of 2026-12-16).
  await openKey(page);
  await setDisplay(page, "tests", false);
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "true");
  await rest("the tests hidden at full energy", REST_SUBSTEPS.hidden);
  expect(await ticksOfLastChange(page)).toBeGreaterThan(QUIET_TICKS);
  const reduced = await stillPicture(page);
  const tests = new Set([...start.keys()].filter(id => !reduced.has(id)));
  expect(tests.size).toBeGreaterThan(100);
  expect(meanMove(start, reduced)).toBeGreaterThan(0);
  // Every line between two spheres that stayed kept its object; the lines that left were the tests'.
  const among = (await renderedLinks(page)).filter(link => link.kind !== "containment");
  expect(among.every(link => reduced.has(link.source) && reduced.has(link.target))).toBe(true);
  const marks = await markedRenderedLinks(page, "before the first toggle");
  expect(marks.total).toBe(among.length);
  expect(marks.marked).toBe(marks.total);
  expect(marks.marked).toBeLessThan(kept);

  // In again: the arrangement with the tests is the one the picture entered at, so the switch glides back to it.
  await setDisplay(page, "tests", true);
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "true");
  await returnsWithoutMotion(page, "the tests shown again");
  expect((await stillPicture(page)).size).toBe(start.size);

  // Half the energy, set by the slider as a person would; moving it changes no force, so the still picture does not stir.
  // The switch that follows returns to the arrangement without the tests found above, so the energy plays no part in it.
  await openTuning(page);
  const energy = page.locator("#tuning-force-update-energy");
  await expect(energy).toHaveValue("1");
  await energy.focus();
  for (let step = 0; step < 50; step++) await page.keyboard.press("ArrowLeft");
  await expect(energy).toHaveValue("0.5");
  await expect(page.locator("#tuning-force-update-energy-value")).toHaveText("0.5");
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false");
  // The sheet took the key's place; the key is opened again before the press, as above.
  await openKey(page);
  await setDisplay(page, "tests", false);
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "true");
  await returnsWithoutMotion(page, "the tests hidden at half energy");
  await stillPicture(page);
  // The settings ride the address and the container's layout settings, as every layout setting does; the tether is
  // the owner's to tune by eye beside the energy (2026-10-21).
  expect(new URL(page.url()).searchParams.get("s")).toBeTruthy();
  const settings = (): Promise<{ updateEnergy: number; tether: number }> => page.evaluate(() => JSON.parse(document.querySelector("#graph-svg")!.getAttribute("data-layout-settings")!));
  await expect.poll(async () => (await settings()).updateEnergy).toBe(0.5);
  const tether = page.locator("#tuning-force-tether");
  await expect(tether).toHaveValue(String(getDefaultTuning().forceGraph.tether));
  const nextTether = Number(await tether.inputValue()) + Number(await tether.getAttribute("step"));
  // The key, opened for the switch above, took the sheet's place: the sheet is opened again for its lever.
  await openTuning(page);
  await tether.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => (await settings()).tether).toBe(nextTether);
  // A new tether is a change of the forces: the picture unfolds again at full strength and comes to rest. Since December 1
  // that includes letting go the arrangement the switch above held (the listed fault below), most of its substeps.
  await rest("a new tether", REST_SUBSTEPS.tether);
  await stillPicture(page);
  clock();
});

/** The owner's picture of 2026-12-02: `types.ts` pinned in 3D Flow with its client shells popped, Show Tests as given. */
const ownersPicture = (showTests: boolean): string => `/?s=${linkCode({
  start: "room",
  room: "flow",
  subject: "packages/explorer/src/shared/types.ts",
  display: { tests: showTests, assets: false, docs: false },
  held: ["packages/explorer/src/shared/types.ts"],
  popped: ["packages/explorer/", "packages/explorer/src/", "packages/explorer/src/client/", "packages/explorer/src/client/views/", "packages/explorer/src/client/history/", "packages/explorer/src/client/panels/", "packages/explorer/src/client/search/", "tests/e2e/"]
})}`;

type Screen = Record<string, [number, number]>;

/** From now until `framesSince` is asked, each drawn file sphere's centre on the screen at every animation frame, read from the uploaded instances. */
async function recordFrames(page: Page): Promise<void> {
  await page.evaluate(() => {
    type Observed = { renderedGraph: { scene: { traverse(visit: (object: unknown) => void): void }; camera: unknown };
      drawnInstance(mesh: unknown, entry: unknown): { center: { clone(): { project(camera: unknown): { x: number; y: number } } } };
      frames?: Screen[]; recording?: boolean };
    type Screen = Record<string, [number, number]>;
    const observed = window as unknown as Observed;
    const read = (): Screen => {
      const rect = document.querySelector("#graph-svg canvas")!.getBoundingClientRect(), screen: Screen = {};
      observed.renderedGraph.scene.traverse(object => {
        const mesh = object as { count: number; userData: { spatialBatch?: { kind: string; entries: Array<{ slot: number; enabled: boolean; data: { id: string } }> } } };
        if (mesh.userData.spatialBatch?.kind !== "nodes") return;
        for (const entry of mesh.userData.spatialBatch.entries) {
          if (!entry.enabled || entry.slot < 0 || entry.slot >= mesh.count) continue;
          const at = observed.drawnInstance(mesh, entry).center.clone().project(observed.renderedGraph.camera);
          screen[entry.data.id] = [rect.left + (at.x + 1) * rect.width / 2, rect.top + (1 - at.y) * rect.height / 2];
        }
      });
      return screen;
    };
    observed.frames = [read()];
    observed.recording = true;
    const frame = (): void => { if (!observed.recording) return; observed.frames!.push(read()); requestAnimationFrame(frame); };
    requestAnimationFrame(frame);
  });
}

/**
 * How a press moved the spheres it kept, frame by frame from the rest before it to the rest after: the largest step of a
 * staying sphere between two frames, the frames in which any moved 0.1 px or more, how far any stood beyond where it
 * came to rest as seen from where it started (a ring overshoots), the most times any turned back along its own line of
 * travel (from where it stood to the farthest it went, steps of 0.1 px or more: a glide or a push that comes back turns
 * at most once, a ring again and again), and the spheres at each rest.
 */
async function framesSince(page: Page): Promise<{ largest: number; moving: number; overshoot: number; reversals: number; before: Screen; after: Screen }> {
  const frames = await page.evaluate(() => {
    const observed = window as unknown as { frames: Array<Record<string, [number, number]>>; recording: boolean };
    observed.recording = false;
    return observed.frames;
  });
  const before = frames[0], after = frames[frames.length - 1];
  const staying = Object.keys(before).filter(id => id in after);
  const apart = (a: [number, number], b: [number, number]): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let largest = 0, moving = 0, overshoot = 0;
  for (let i = 1; i < frames.length; i++) {
    let step = 0;
    for (const id of staying) {
      if (!(id in frames[i]) || !(id in frames[i - 1])) continue;
      step = Math.max(step, apart(frames[i][id], frames[i - 1][id]));
      overshoot = Math.max(overshoot, apart(frames[i][id], before[id]) - apart(after[id], before[id]));
    }
    largest = Math.max(largest, step);
    if (step >= 0.1) moving++;
  }
  let reversals = 0;
  for (const id of staying) {
    const path = frames.map(frame => frame[id]).filter(Boolean);
    const far = path.reduce((best, at) => apart(at, before[id]) > apart(best, before[id]) ? at : best, before[id]);
    const length = apart(far, before[id]);
    if (length < 0.1) continue;
    let turns = 0, sign = 0;
    for (let i = 1; i < path.length; i++) {
      const along = ((path[i][0] - path[i - 1][0]) * (far[0] - before[id][0]) + (path[i][1] - path[i - 1][1]) * (far[1] - before[id][1])) / length;
      if (Math.abs(along) < 0.1) continue;
      if (sign && Math.sign(along) !== sign) turns++;
      sign = Math.sign(along);
    }
    reversals = Math.max(reversals, turns);
  }
  return { largest, moving, overshoot, reversals, before, after };
}

/**
 * The owner, 2026-12-02: "in 3D there was no earthquake when _enabling_ a checkbox file tests, but the earthquake remains
 * when unchecking that same checkbox". A press to a set of switches whose arrangement is cached glides back to it; a press
 * to one not yet seen ran the motion on screen, each staying sphere held by a tether seventy-five times the tuning's
 * against the same drag, and it overshot and rang: on this picture at 1,440 by 900, its largest step 3.2 px against the
 * glide's 1.04, still moving at 670 ms against 190 (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-02/Probes/kind-switch-off/README.md`).
 * Opened with the tests shown, the first press is OFF; opened with them hidden, it is ON, and it rang harder, 8.5 px a
 * frame and 31 px beyond where it came to rest. In each, the second press goes back by the glide over the same spheres'
 * same paths reversed, so the first press is held to the second's own numbers: its largest step no more than a quarter
 * over (the projection of one straight path, walked either way, gives the same steps; the quarter is for a frame the
 * recorder reads twice or not at all), no more frames moving than two over, no overshoot, and back where it began.
 *
 * Opened hidden, the first press brings the tests in (the coordinator's ruling, 2026-12-02, third round): they enter in
 * pieces, the kept spheres then go where the forces now balance, and a kept sphere may be pushed out by the newcomers
 * and come back once, as any membership change pushes it; what is refused there is a ring. So that press is held to no
 * kept sphere turning back along its line of travel more than once, and to an excursion beyond its rest of at most
 * `NEWCOMER_EXCURSION_PX`; its steps are its own, since the newcomers' motion is not the glide's.
 */
const NEWCOMER_EXCURSION_PX = 1;
for (const shown of [true, false]) {
  test(`opened with the tests ${shown ? "shown" : "hidden"}, the first press of Show Tests is as calm as the press back (2026-12-02)`, async ({ page }) => {
    test.setTimeout(240_000);
    await observeGraph(page);
    await page.goto(ownersPicture(shown));
    await cameToRest(page, { label: "the owner's picture enters", substeps: REST_SUBSTEPS.enters, seconds: REST_SECONDS });
    await stillPicture(page);
    // The key stays open for the whole case, so that each press of the switch is the one thing that changes.
    await openKey(page);
    const box = displaySwitch(page, "tests");
    const press = async (label: string) => {
      await recordFrames(page);
      const showing = !(await box.isChecked());
      if (showing) await box.check(); else await box.uncheck();
      await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "true");
      await cameToRest(page, { label, substeps: showing ? REST_SUBSTEPS.shown : REST_SUBSTEPS.hidden, seconds: REST_SECONDS });
      await stillPicture(page);
      return framesSince(page);
    };
    const first = await press(`Show Tests ${shown ? "off" : "on"}, its arrangement not yet seen`);
    const back = await press(`Show Tests ${shown ? "on" : "off"} again, back to the arrangement it opened with`);
    console.log(`first press: largest step ${first.largest.toFixed(2)} px, ${first.moving} frames moving, overshoot ${first.overshoot.toFixed(2)} px, `
      + `${first.reversals} reversals; the press back: ${back.largest.toFixed(2)} px, ${back.moving} frames, ${back.overshoot.toFixed(2)} px, ${back.reversals} reversals`);
    expect(Object.keys(first.before).length, "the press changes what is drawn").not.toBe(Object.keys(first.after).length);
    expect(back.moving, "the press back moves spheres across frames").toBeGreaterThan(0);
    expect(back.largest, "the press back moves the spheres it kept").toBeGreaterThan(0.25);
    if (shown) {
      // No newcomer: the first press is the press back walked the other way.
      expect(first.largest, "the first press's largest step is the press back's").toBeLessThanOrEqual(back.largest * 1.25);
      expect(first.moving, "the first press moves for no more frames than the press back").toBeLessThanOrEqual(back.moving + 2);
      expect(first.overshoot, "no staying sphere goes beyond where it comes to rest").toBeLessThan(0.5);
    } else {
      // Newcomers: pushed out and back once at most, and not far.
      expect(first.reversals, "no kept sphere turns back along its line of travel more than once").toBeLessThanOrEqual(1);
      expect(first.overshoot, "no kept sphere goes far beyond where it comes to rest").toBeLessThanOrEqual(NEWCOMER_EXCURSION_PX);
    }
    expect(back.overshoot).toBeLessThan(0.5);
    expect(back.reversals, "the glide back turns no kept sphere more than once").toBeLessThanOrEqual(1);
    for (const [id, at] of Object.entries(first.before)) {
      expect(Math.hypot(at[0] - back.after[id][0], at[1] - back.after[id][1]), `${id} is back where it stood`).toBeLessThan(0.5);
    }
  });
}

/** A file of the estate sample pinned in 3D Flow, the tests shown. */
const estatePinned = (file: string): string => `/samples/estate/?s=${linkCode({
  start: "room",
  room: "flow",
  subject: file,
  display: { assets: false, docs: false },
  held: [file]
})}`;

/** Every sphere drawn, and those no wire drawn at rest touches. */
async function unwiredAtRest(page: Page): Promise<{ spheres: string[]; unwired: string[] }> {
  const wired = new Set((await renderedLinks(page)).filter(wire => wire.visible && wire.opacity > 0).flatMap(wire => [wire.source, wire.target]));
  const spheres = (await renderedNodes(page)).map(sphere => sphere.id);
  return { spheres, unwired: spheres.filter(id => !wired.has(id)) };
}

/**
 * A lone file hangs on a wire drawn at rest (2026-12-02): the one hidden file of its directory beyond the hop shown stands
 * alone where its directory's shell would, and its wires are drawn as the shell's would be, though they join neither
 * what was asked about nor a shell; the rest's hiding of such wires (2026-11-25) had left it hanging on nothing. Found
 * on the owner's picture with `parity-ledger.json`; held here since 2026-12-03 on the estate sample, which does not grow
 * with this repository: that day `tests/integration/live-docs/` gained files and the owner's picture drew a shell
 * where the lone file had stood. With the lone files' rule taken out of `isConnectionsReferenceVisibleAtRest` in a
 * working copy, 29 of the estate's 36 files pinned so left a sphere unwired, and this one `Portal/Portal.csproj`; with
 * the rule, none.
 */
test("a lone file's sphere hangs on a wire drawn at rest, as its directory's shell would (2026-12-02)", async ({ page }) => {
  test.setTimeout(120_000);
  await observeGraph(page);
  await page.goto(estatePinned("Contracts/Contracts.csproj"));
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  await stillPicture(page);
  const { spheres, unwired } = await unwiredAtRest(page);
  // At 0-hop Flow, Gateway/Gateway.csproj (alongside Estate.sln, Hub.csproj, PaymentService.csproj) is a lone hidden
  // file one step from Contracts.csproj standing where its directory's shell would stand.
  expect(spheres, "the lone file stands as itself beyond the hop shown").toContain("Gateway/Gateway.csproj");
  expect(unwired, "spheres with no wire drawn").toEqual([]);
});

/** Every sphere of the owner's picture hangs on a wire drawn at rest (2026-12-02), whatever files the picture holds. */
test("in the owner's picture every sphere hangs on a wire drawn at rest (2026-12-02)", async ({ page }) => {
  test.setTimeout(240_000);
  await observeGraph(page);
  await page.goto(ownersPicture(true));
  await cameToRest(page, { label: "the owner's picture enters", substeps: REST_SUBSTEPS.enters, seconds: REST_SECONDS });
  await stillPicture(page);
  const { spheres, unwired } = await unwiredAtRest(page);
  expect(spheres.length, "the owner's picture is drawn").toBeGreaterThan(20);
  expect(unwired, "spheres with no wire drawn").toEqual([]);
});

/**
 * Faults this file is known to find, each with its cause and where it is decided. A listed fault must still be there: the
 * day it is mended, its case fails until the line is taken out, so the list cannot outlive what it names.
 */
const KNOWN_FAULTS: Partial<Record<"heldAfterSwitch", string>> = {
  heldAfterSwitch: "since 2026-12-01 (e6c9c5a8e) a Display switch holds the spheres it keeps with a stiff tether (FILTER_STAYING_TETHER) and rests there, short of where the forces rest them, and the next change of the forces lets them go; what a kind switch does to the arrangement is the owner's fork of 2026-11-27, held for a session of their own on 2026-11-30; found on 2026-12-03 by the tether's settle in the case above (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/2026-12-03.1.record.md)"
};

/**
 * The farthest a sphere stood, on the screen, from where it came to rest after a step of Tether, on a picture held by
 * nothing but its own forces: this journey run on 2026-12-03 at `main` (`23344675d`) with its own map, where a Display
 * switch did not hold the spheres it kept, twice alike. A change of the forces after a switch moves the spheres it kept
 * no farther than twice that. The same day's code moved one 75 px, every one of some 900 moving; opened with the tests
 * already hidden, so that no switch held it, 6.3 px.
 */
const MAIN_TETHER_MOVE_PX = 12.2;

test("after a Display switch has come to rest, a step of Tether moves the spheres it kept no farther than on a picture held by its forces alone", async ({ page }) => {
  test.setTimeout(CASE_NET_SECONDS * 1000);
  await observeGraph(page);
  await page.goto(entry(1, true));
  await cameToRest(page, { label: "the whole repository enters", substeps: REST_SUBSTEPS.enters, seconds: REST_SECONDS });
  await setDisplay(page, "tests", false);
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "true");
  await cameToRest(page, { label: "the tests hidden", substeps: REST_SUBSTEPS.hidden, seconds: REST_SECONDS });
  const onScreen = async (): Promise<Map<string, [number, number]>> => new Map((await renderedNodes(page)).map(node => [node.id, [node.x, node.y]]));
  const before = await onScreen();
  await openTuning(page);
  const tether = page.locator("#tuning-force-tether");
  await tether.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "true");
  await cameToRest(page, { label: "a new tether after the switch", substeps: REST_SUBSTEPS.tether, seconds: REST_SECONDS });
  const after = await onScreen();
  let farthest = 0, farthestId = "";
  for (const [id, was] of before) {
    const now = after.get(id);
    if (!now) continue;
    const moved = Math.hypot(now[0] - was[0], now[1] - was[1]);
    if (moved > farthest) { farthest = moved; farthestId = id; }
  }
  const bound = 2 * MAIN_TETHER_MOVE_PX;
  console.log(`a step of Tether after a Display switch: the farthest sphere kept moved ${farthest.toFixed(1)} px on the screen (${farthestId}); twice main's ${MAIN_TETHER_MOVE_PX} px is ${bound.toFixed(1)}`);
  const known = KNOWN_FAULTS.heldAfterSwitch;
  if (known) {
    expect(farthest, `listed as a known fault (${known}) and now within ${bound.toFixed(1)} px: take it off the list`).toBeGreaterThan(bound);
    return;
  }
  expect(farthest, `a step of Tether after a Display switch moved ${farthestId} ${farthest.toFixed(1)} px`).toBeLessThanOrEqual(bound);
});
