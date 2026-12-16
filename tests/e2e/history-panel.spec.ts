import { expect, test, type Page } from "@playwright/test";

import { DEFAULT_LIVE_DOCUMENTATION_CONFIG } from "../../packages/engine/src/config/liveDocumentationConfig";
import type { CommitInfo, ShapeTimeline } from "../../packages/engine/src/live-docs/history/format";
import { changeAt, packInputOfSequence, SequenceBuilder } from "../../packages/engine/src/live-docs/history/sequence";
import { edgeKey, stepFileRoles, type Shape, type ShapeChange } from "../../packages/engine/src/live-docs/history/shape";
import {
  HISTORY_CHUNK_STEPS,
  memoryByteRangeSource,
  openHistoryPack,
  writeHistoryPack
} from "../../packages/stored-form/src/historyPack";
import { observeGraph, renderedNodes } from "./force-graph-observation";
import { commitsOf as commitsFromPack, loadHistoryTimeline } from "./history-fixture";
import { type LinkAsk, linkCode, pathLink } from "./link-state";
import { choose } from "./search-bar";

/**
 * The history's step panel and what the map says at a moment: the panel compact (2026-11-11, the owner's "the big
 * commit texts should be relegated to '...' ... with a click engaging some kind of modal to render the full text"), its
 * subject in two lines at most and one line of counts, clear of the control strip and the scrubber; the whole step in a
 * modal dialog its "…" button opens, which pauses playback, closes by Escape, its button and its backdrop, gives the
 * focus back, and closes when a file or a document is chosen; the panel hidden and shown again while the scrubber stays
 * (2026-10-30); the absence of a pinned thing said where the person looks, and a path, its reach and its report asked
 * over the moment's wires rather than today's. Held over the scripted repository of the history command's integration
 * test (`tests/integration/live-docs/scripted-repository.ts`), served as `samples/history/`, and, for a long subject
 * and a step of many changes, over this repository's own bundle, whose history `npm run live-documentation:history` computes;
 * the commits are read from each bundle's own history file.
 */

const BASE = "/samples/history/";
const GROWTH = "/samples/history-growth/";

/** A bundle's history timeline read from its `explorer-history.fpk`. */
async function timelineOf(page: Page, base = BASE): Promise<ShapeTimeline> {
  return (await loadHistoryTimeline(page, base)).timeline;
}

/** The bundle's commits, oldest first, read from its history pack. */
async function commitsOf(page: Page, base = BASE): Promise<readonly CommitInfo[]> {
  return commitsFromPack(page, base);
}

/** The 3D structure layout at a commit, or today when none is named. */
const entry = (extra: LinkAsk = {}): string => `${BASE}?s=${linkCode({
  start: "room",
  room: "structure",
  display: { assets: false, docs: false },
  held: ["."],
  settings: { forceGraph: { updateEnergy: 0 } },
  ...extra
})}`;

async function settled(page: Page): Promise<void> {
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
}

const panel = (page: Page) => page.locator(".history-step-panel");
const dialog = (page: Page) => page.locator("dialog.history-step-dialog");
const more = (page: Page) => panel(page).getByRole("button", { name: "Show the whole step", exact: true });
const track = (page: Page) => page.locator(".history-track");

/** Opens any bundle in the 3D structure layout at a commit, waiting until its step panel names the commit. */
async function openBundleAt(page: Page, base: string, commit: CommitInfo): Promise<void> {
  await page.goto(`${base}?s=${linkCode({ start: "room", room: "structure", when: commit.id })}`);
  await expect(panel(page).locator("h2")).toHaveText(commit.subject, { timeout: 20_000 });
}

interface Box { left: number; right: number; top: number; bottom: number; width: number; height: number }
const intersects = (a: Box, b: Box): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** The compact panel against what stands near it: its box and its content's, its subject's lines, the control strip and the scrubber. */
async function panelBox(page: Page): Promise<{ panel: Box; client: number; scroll: number; borders: number; subjectLines: number; subjectCut: boolean; strip: Box; scrubber: Box }> {
  return page.locator(".history-step-panel").evaluate(element => {
    const box = (target: Element): Box => {
      const { left, right, top, bottom, width, height } = target.getBoundingClientRect();
      return { left, right, top, bottom, width, height };
    };
    const style = getComputedStyle(element);
    const subject = element.querySelector("h2")!;
    return {
      panel: box(element),
      client: element.clientHeight,
      scroll: element.scrollHeight,
      borders: parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth),
      subjectLines: Math.round(subject.clientHeight / parseFloat(getComputedStyle(subject).lineHeight)),
      subjectCut: subject.scrollHeight > subject.clientHeight + 1,
      strip: box(document.querySelector(".perspective-controls")!),
      scrubber: box(document.querySelector(".history-scrubber")!)
    };
  });
}

/** What a step changed, counted from the history pack's own delta via `stepFileRoles`. */
function expectedCounts(delta: ShapeChange): string {
  const roles = stepFileRoles(delta);
  const files = roles.directLive.size + roles.deleted.size;
  const neighbours = roles.affectedNeighbours.size;
  const wires = delta.edgesAdded.length + delta.edgesRemoved.length + delta.edgesChanged.length;
  const links = delta.docLinksAdded.length + delta.docLinksRemoved.length;
  const directories = delta.directoriesRenamed.length;
  const words = (count: number, one: string, many: string) => count ? [`${count.toLocaleString("en-US")} ${count === 1 ? one : many}`] : [];
  const headline = `Changed: ${[...words(files, "file", "files"), ...words(wires, "wire", "wires"), ...words(links, "document link", "document links"), ...words(directories, "directory renamed whole", "directories renamed whole")].join(", ")}`;
  return neighbours ? `${headline} · ${neighbours.toLocaleString("en-US")} ${neighbours === 1 ? "neighbour" : "neighbours"} affected` : headline;
}

for (const viewport of [{ width: 1400, height: 900 }, { width: 1280, height: 420 }]) {
  test(`at ${viewport.width}x${viewport.height} the compact panel is as tall as its few lines, holds no list and stands clear of the control strip and the scrubber, its buttons in one place at every step`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const timeline = await timelineOf(page);
    const commits = timeline.commits;
    // Step 5 resizes one file; step 3 says the most: a code file and doc created, one deleted, wires added and removed, a document linked.
    await page.goto(entry({ when: commits[5].id }));
    await settled(page);
    await expect(panel(page).locator("h2")).toHaveText(commits[5].subject);
    await expect(panel(page).locator(".history-step-counts")).toHaveText("Changed: 1 file");
    const short = await panelBox(page);
    const buttons = async () => [(await more(page).boundingBox())!, (await panel(page).getByRole("button", { name: "Hide step details", exact: true }).boundingBox())!];
    const placed = await buttons();
    await track(page).focus();
    for (const step of [4, 3]) {
      await page.keyboard.press("ArrowLeft");
      await expect(track(page)).toHaveAttribute("aria-valuenow", String(step));
    }
    await settled(page);
    await expect(panel(page).locator("h2")).toHaveText(commits[3].subject);
    await expect(panel(page).locator(".history-step-counts")).toHaveText(expectedCounts(changeAt(timeline, 3)));
    await expect(panel(page).locator(".history-step-counts")).toHaveText("Changed: 4 files, 2 wires, 1 document link");
    expect(await buttons(), "the panel's buttons stand where they stood").toEqual(placed);
    for (const box of [short, await panelBox(page)]) {
      expect(box.scroll, "nothing scrolls inside the compact panel").toBe(box.client);
      expect(box.panel.height).toBeCloseTo(box.scroll + box.borders, 0);
      expect(box.subjectLines).toBeLessThanOrEqual(2);
      expect(box.subjectCut, "the sample's short subjects are whole").toBe(false);
      expect(intersects(box.panel, box.strip), "the panel is clear of the control strip").toBe(false);
      expect(intersects(box.panel, box.scrubber), "the panel is clear of the scrubber").toBe(false);
    }
    await expect(panel(page).locator("details, li")).toHaveCount(0);
  });
}

test("a long subject at a step of many changes: two lines cut with an ellipsis, whole in its title, the changes counted and the panel clear of the strip and the scrubber", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  const timeline = await timelineOf(page, GROWTH);
  const commit = timeline.commits[1];
  const delta = changeAt(timeline, 1);
  expect(commit.subject.length).toBeGreaterThan(80);
  await openBundleAt(page, GROWTH, commit);
  const subject = panel(page).locator("h2");
  await expect(subject).toHaveText(commit.subject);
  await expect(subject).toHaveAttribute("title", commit.subject);
  await expect(subject).toHaveCSS("-webkit-line-clamp", "2");
  await expect(panel(page).locator(".history-step-meta code")).toHaveText(commit.id.slice(0, 8));
  await expect(panel(page).locator(".history-step-counts")).toHaveText(expectedCounts(delta));
  await expect(panel(page).locator(".history-step-counts")).toHaveText("Changed: 64 files, 63 wires");
  await expect(panel(page).locator("details, li")).toHaveCount(0);
  const box = await panelBox(page);
  expect(box.subjectLines, "the subject's slot is two lines").toBe(2);
  expect(box.subjectCut, "the rest of the subject is cut").toBe(true);
  // The subject's two lines, the meta and the counts: no taller than about six lines of text and the padding.
  expect(box.panel.height).toBeLessThan(140);
  expect(box.scroll).toBe(box.client);
  expect(intersects(box.panel, box.strip), "the panel is clear of the control strip").toBe(false);
  expect(intersects(box.panel, box.scrubber), "the panel is clear of the scrubber").toBe(false);
});

test("the … button opens the whole step in a modal dialog over an inert page; Escape closes it and the focus is on the button again", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  const timeline = await timelineOf(page, GROWTH);
  const commit = timeline.commits[1];
  await openBundleAt(page, GROWTH, commit);
  await expect(more(page)).toHaveAttribute("aria-haspopup", "dialog");
  await expect(more(page)).toHaveAttribute("title", "Show the whole step");
  await expect(dialog(page)).toBeHidden();
  // By the keyboard: the button is reachable and Enter opens the dialog.
  await more(page).focus();
  await page.keyboard.press("Enter");
  const whole = page.getByRole("dialog", { name: commit.subject, exact: true });
  await expect(whole).toBeVisible();
  await expect(whole.locator("h2")).toHaveText(commit.subject);
  expect(await whole.evaluate(element => element.matches(":modal"))).toBe(true);
  // The groups the step changed, in the dialog.
  const titles = whole.locator("summary > span:first-child");
  await expect(titles).toHaveText(["Created", "Resized", "Wires added"]);
  await expect(whole.locator(".history-step-meta code")).toHaveText(commit.id.slice(0, 8));
  // The page behind takes neither the focus nor the pointer.
  const behind = await page.evaluate(() => {
    const play = document.querySelector<HTMLButtonElement>(".history-play")!;
    play.focus();
    const box = play.getBoundingClientRect();
    return { focused: document.activeElement === play, hit: document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)?.tagName ?? null };
  });
  expect(behind).toEqual({ focused: false, hit: "DIALOG" });
  // Escape closes the dialog alone, and the focus is where it was.
  await page.keyboard.press("Escape");
  await expect(whole).toBeHidden();
  await expect(more(page)).toBeFocused();
  await expect(panel(page)).toBeVisible();
  // Its own close button does the same.
  await more(page).click();
  await expect(whole).toBeVisible();
  await whole.getByRole("button", { name: "Close", exact: true }).click();
  await expect(whole).toBeHidden();
  await expect(more(page)).toBeFocused();
});

test("with the reader open beside the picture, Escape closes the dialog alone, wherever the focus is in it", async ({ page }) => {
  // Wide enough that the reader leaves the panel its room.
  await page.setViewportSize({ width: 1920, height: 1080 });
  const commits = await commitsOf(page);
  // Step 4 unlinks the design document, which the bundle carries.
  await page.goto(entry({ when: commits[4].id, display: { assets: false } }));
  await settled(page);
  await more(page).click();
  await dialog(page).locator('button[data-read="docs/design.md"]').click();
  await expect(dialog(page)).toBeHidden();
  const reader = page.locator("#detail-panel");
  await expect(reader).toHaveClass(/visible/u);
  await expect(panel(page)).toBeVisible();
  await more(page).click();
  await expect(dialog(page)).toBeVisible();
  // A click on the words, not on a control: the focus stays with the dialog, and the reader's own Escape does not hear the key.
  await dialog(page).locator(".history-step-meta span").first().click();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
  await expect(reader).toHaveClass(/visible/u);
  // The next Escape is the reader's again.
  await page.keyboard.press("Escape");
  await expect(reader).not.toHaveClass(/visible/u);
});

test("a click on the dialog's backdrop closes it and does not reach what stands behind", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  const commits = await commitsOf(page);
  await page.goto(entry({ when: commits[3].id }));
  await settled(page);
  const hide = (await panel(page).getByRole("button", { name: "Hide step details", exact: true }).boundingBox())!;
  await more(page).click();
  await expect(dialog(page)).toBeVisible();
  const box = (await dialog(page).boundingBox())!;
  // The panel's hide button stands outside the dialog's box, under its backdrop.
  expect(hide.x + hide.width < box.x || hide.y + hide.height < box.y).toBe(true);
  await page.mouse.click(hide.x + hide.width / 2, hide.y + hide.height / 2);
  await expect(dialog(page)).toBeHidden();
  await expect(panel(page)).toBeVisible();
  // A press inside the dialog that is released inside does not close it.
  await more(page).click();
  await dialog(page).locator("h2").click();
  await expect(dialog(page)).toBeVisible();
});

test("opening the whole step while the history plays pauses it on the step shown, and closing it does not play on", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  const commits = await commitsOf(page);
  await page.goto(entry({ when: commits[0].id }));
  await settled(page);
  const play = page.locator(".history-play");
  // One step a second: the play is still under way, steps from its end, when the dialog opens.
  await page.locator(".history-rate").selectOption("1");
  await play.click();
  await expect(play).toHaveAttribute("aria-label", "Pause");
  await expect(track(page)).toHaveAttribute("aria-valuenow", "1");
  await expect(play).toHaveAttribute("aria-label", "Pause");
  await more(page).click();
  await expect(dialog(page)).toBeVisible();
  await expect(play).toHaveAttribute("aria-label", "Play");
  const step = Number(await track(page).getAttribute("aria-valuenow"));
  expect(step).toBeLessThan(commits.length - 1);
  await expect(dialog(page).locator("h2")).toHaveText(commits[step].subject);
  // A playing history would have moved on by now.
  await page.waitForTimeout(1600);
  await expect(track(page)).toHaveAttribute("aria-valuenow", String(step));
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
  await page.waitForTimeout(1600);
  await expect(track(page)).toHaveAttribute("aria-valuenow", String(step));
  await expect(play).toHaveAttribute("aria-label", "Play");
});

test("a file chosen in the dialog is pinned at its moment and the dialog closes so that it is seen; the panel says Created and Deleted, never Born and Dead", async ({ page }) => {
  const commits = await commitsOf(page);
  // Step 3 rewrites the big helper below git's threshold: huge.ts created, big.ts deleted.
  await page.goto(entry({ when: commits[3].id }));
  await settled(page);
  await more(page).click();
  const titles = dialog(page).locator("summary > span:first-child");
  await expect(titles.filter({ hasText: /^Created$/u })).toHaveCount(1);
  await expect(titles.filter({ hasText: /^Deleted$/u })).toHaveCount(1);
  await expect(dialog(page)).not.toContainText(/\b(Born|Dead)\b/u);
  await dialog(page).locator('button[data-file="lib/huge.ts"]').click();
  await expect(dialog(page)).toBeHidden();
  await expect(track(page)).toHaveAttribute("aria-valuenow", "3");
  await page.getByRole("button", { name: "Show pins", exact: true }).click();
  await expect(page.locator(".pin-tray-name").filter({ hasText: /^huge\.ts$/u })).toHaveCount(1);
});

for (const viewport of [{ width: 900, height: 700 }, { width: 480, height: 800 }]) {
  test(`at ${viewport.width}x${viewport.height} the dialog fits the viewport, scrolls inside itself and causes no horizontal scroll`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const timeline = await timelineOf(page, GROWTH);
    // Step 1 creates 63 files and adds 63 wires: two folded groups overflowing vertically once expanded.
    await openBundleAt(page, GROWTH, timeline.commits[1]);
    await more(page).click();
    await expect(dialog(page)).toBeVisible();
    // Every group opened, so that the dialog says as much as it can.
    const folded = dialog(page).locator("details:not([open]) > summary");
    expect(await folded.count(), "the step has folded groups to open").toBeGreaterThan(0);
    while (await folded.count()) await folded.first().click();
    const fit = await dialog(page).evaluate(element => {
      const body = element.querySelector(".history-step-dialog-body")!;
      const box = element.getBoundingClientRect();
      return {
        left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width,
        pageScrolls: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        dialogScrollsAcross: element.scrollWidth > element.clientWidth || body.scrollWidth > body.clientWidth,
        bodyScrolls: body.scrollHeight > body.clientHeight
      };
    });
    expect(fit.left).toBeGreaterThanOrEqual(0);
    expect(fit.top).toBeGreaterThanOrEqual(0);
    expect(fit.right).toBeLessThanOrEqual(viewport.width);
    expect(fit.bottom).toBeLessThanOrEqual(viewport.height);
    expect(fit.width).toBeLessThanOrEqual(Math.min(720, viewport.width - 32) + 1);
    expect(fit.width).toBeGreaterThanOrEqual(Math.min(720, viewport.width - 32) - 1);
    expect(fit.pageScrolls, "the page does not scroll across").toBe(false);
    expect(fit.dialogScrollsAcross, "the dialog does not scroll across").toBe(false);
    expect(fit.bodyScrolls, "the whole step is taller than the viewport and scrolls inside the dialog").toBe(true);
    // The last row is reached by scrolling the dialog, its header standing.
    const last = dialog(page).locator("li").last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
    await expect(dialog(page).getByRole("button", { name: "Close", exact: true })).toBeInViewport();
  });
}

test("this repository's own history bundle serves explorer-history.fpk and opens a real commit in the step panel and dialog", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  const timeline = await timelineOf(page, "/");
  expect(timeline.commits.length, "repository history holds at least two commits").toBeGreaterThanOrEqual(2);
  // Dynamically pick the commit with the most shape changes (independent of any fixed historical SHA).
  let bestStep = timeline.stepCount;
  let bestCount = -1;
  for (let s = 1; s <= timeline.stepCount; s += 1) {
    const roles = stepFileRoles(changeAt(timeline, s));
    const total = roles.directLive.size + roles.deleted.size;
    if (total > bestCount) {
      bestCount = total;
      bestStep = s;
    }
  }
  const commit = timeline.commits[bestStep];
  const delta = changeAt(timeline, bestStep);
  await openBundleAt(page, "/", commit);
  await expect(panel(page).locator(".history-step-meta code")).toHaveText(commit.id.slice(0, 8));
  if (bestCount > 0) {
    await expect(panel(page).locator(".history-step-counts")).toHaveText(expectedCounts(delta));
  }
  await more(page).click();
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page).locator("h2")).toHaveText(commit.subject);
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
});

test("a multi-chunk (>256 steps) binary history.fpk opens via lazy Range reads and scrubs cleanly across chunk boundaries", async ({ page }) => {
  const totalSteps = 600;
  const head = {
    lens: {
      key: "e2e-multichunk",
      generator: { version: "1.0.0", code: "abc", commit: "c0", modified: null },
      configuration: DEFAULT_LIVE_DOCUMENTATION_CONFIG
    },
    source: {
      system: "git" as const,
      root: ".",
      branch: "main",
      head: `c${String(totalSteps).padStart(4, "0")}`,
      shallow: false,
      knowledgeBegins: "c0000",
      sampling: { rule: "every-commit" as const },
      authors: false
    }
  };
  const makeCommit = (i: number): CommitInfo => ({
    id: `c${String(i).padStart(4, "0")}`.padEnd(40, "0"),
    parents: i === 0 ? [] : [`c${String(i - 1).padStart(4, "0")}`.padEnd(40, "0")],
    date: `2026-01-${String((i % 28) + 1).padStart(2, "0")}T12:00:00Z`,
    subject: i === HISTORY_CHUNK_STEPS ? "Boundary resize step 256" : `Multi-chunk step ${i}`
  });
  const shapeOf = (i: number): Shape => ({
    files: new Map([
      ["src/app/main.ts", { archetype: "implementation", symbols: i === HISTORY_CHUNK_STEPS ? 4 : 1, entry: true, fileBytes: 1000 + i * 20 }]
    ]),
    edges: new Map(),
    docLinks: new Set()
  });
  const builder = new SequenceBuilder(head, makeCommit(0), shapeOf(0));
  for (let i = 1; i <= totalSteps; i += 1) {
    builder.add(makeCommit(i), shapeOf(i), { renamed: [], modified: ["src/app/main.ts"] });
  }
  const written = await writeHistoryPack(packInputOfSequence(builder.finish()));
  if (!written.ok) throw new Error(written.reason);
  const packBytes = written.value;
  const opened = await openHistoryPack(memoryByteRangeSource(packBytes));
  if (!opened.ok) throw new Error(opened.reason);
  expect(opened.value.index.shapeChunks.length).toBe(3);

  let rangeBytesServed = 0;
  let rangeRequests = 0;
  await page.route("**/samples/history/explorer-data.json", async route => {
    const data = (await (await route.fetch()).json()) as { history?: unknown };
    data.history = { file: "explorer-history.fpk", head: opened.value.head };
    await route.fulfill({ json: data });
  });
  await page.route("**/samples/history/explorer-history.fpk", async route => {
    const range = route.request().headers()["range"];
    const match = range ? /^bytes=(\d+)-(\d+)$/u.exec(range) : null;
    if (match) {
      const start = Number(match[1]);
      const end = Math.min(Number(match[2]), packBytes.byteLength - 1);
      const slice = Buffer.from(packBytes.subarray(start, end + 1));
      rangeRequests += 1;
      rangeBytesServed += slice.byteLength;
      await route.fulfill({
        status: 206,
        contentType: "application/octet-stream",
        headers: { "Content-Range": `bytes ${start}-${end}/${packBytes.byteLength}`, "Accept-Ranges": "bytes" },
        body: slice
      });
      return;
    }
    await route.fulfill({ status: 200, contentType: "application/octet-stream", body: Buffer.from(packBytes) });
  });

  // Open without any pins so History opens strictly on the active tail chunk (206 Range reads, < full pack size!).
  await page.goto(`${BASE}?s=${linkCode({ start: "room", room: "structure", settings: { forceGraph: { updateEnergy: 0 } } })}`);
  await settled(page);
  await page.getByRole("button", { name: "History", exact: true }).click();
  await expect(page.locator(".history-scrubber")).toBeVisible();
  await expect(track(page)).toHaveAttribute("aria-valuemax", String(totalSteps));
  await expect(track(page)).toHaveAttribute("aria-valuenow", String(totalSteps));
  expect(rangeRequests, "Range requests were used instead of full download").toBeGreaterThan(0);
  expect(rangeBytesServed, "opening 600-step pack did not download the full file").toBeLessThan(packBytes.byteLength);

  // Jump across chunk boundaries to exact boundary step 256 via commit finder!
  await page.getByRole("button", { name: "Find a commit or select a range", exact: true }).click();
  const query = page.getByRole("searchbox", { name: "Find a commit", exact: true });
  await query.fill("Boundary resize step 256");
  await query.press("Enter");
  await expect(track(page)).toHaveAttribute("aria-valuenow", String(HISTORY_CHUNK_STEPS));
  await expect(panel(page).locator("h2")).toHaveText("Boundary resize step 256");
  await more(page).click();
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page)).toContainText("Resized");
  await expect(dialog(page)).toContainText("4 symbols");
  await expect(dialog(page)).toContainText("1 to 4");
  await page.keyboard.press("Escape");

  // Jump to chunk 0 (Home -> step 0) and back to HEAD (End -> step 600).
  await track(page).focus();
  await page.keyboard.press("Home");
  await expect(track(page)).toHaveAttribute("aria-valuenow", "0");
  await page.keyboard.press("End");
  await expect(track(page)).toHaveAttribute("aria-valuenow", String(totalSteps));
});

test("step panel and dialog truthfully separate directly edited files, kind/entry changes, and unchanged affected neighbours", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  const head = {
    lens: {
      key: "e2e-truthful-counts",
      generator: { version: "1.0.0", code: "abc", commit: "c0", modified: null },
      configuration: DEFAULT_LIVE_DOCUMENTATION_CONFIG
    },
    source: {
      system: "git" as const,
      root: ".",
      branch: "main",
      head: "c0004".padEnd(40, "0"),
      shallow: false,
      knowledgeBegins: "c0000".padEnd(40, "0"),
      sampling: { rule: "every-commit" as const },
      authors: false
    }
  };
  const mkCommit = (i: number, subject: string): CommitInfo => ({
    id: `c${String(i).padStart(4, "0")}`.padEnd(40, "0"),
    parents: i === 0 ? [] : [`c${String(i - 1).padStart(4, "0")}`.padEnd(40, "0")],
    date: `2026-02-0${i + 1}T12:00:00Z`,
    subject
  });
  const shape0: Shape = {
    files: new Map([
      ["src/app/main.ts", { archetype: "implementation", symbols: 1, entry: true, fileBytes: 100 }],
      ["src/engine/model.ts", { archetype: "implementation", symbols: 2, entry: false, fileBytes: 200 }],
      ["src/engine/util.ts", { archetype: "implementation", symbols: 2, entry: false, fileBytes: 150 }]
    ]),
    edges: new Map([[edgeKey("src/app/main.ts", "src/engine/util.ts"), 1]]),
    docLinks: new Set()
  };
  // Step 1: grow main.ts by 4 bytes and wire main.ts -> model.ts (model.ts untouched -> affected neighbour!)
  const shape1: Shape = {
    files: new Map([
      ["src/app/main.ts", { archetype: "implementation", symbols: 1, entry: true, fileBytes: 104 }],
      ["src/engine/model.ts", { archetype: "implementation", symbols: 2, entry: false, fileBytes: 200 }],
      ["src/engine/util.ts", { archetype: "implementation", symbols: 2, entry: false, fileBytes: 150 }]
    ]),
    edges: new Map([
      [edgeKey("src/app/main.ts", "src/engine/util.ts"), 1],
      [edgeKey("src/app/main.ts", "src/engine/model.ts"), 1]
    ]),
    docLinks: new Set()
  };
  // Step 2: change only model.ts archetype (implementation -> test)
  const shape2: Shape = {
    files: new Map([
      ["src/app/main.ts", { archetype: "implementation", symbols: 1, entry: true, fileBytes: 104 }],
      ["src/engine/model.ts", { archetype: "test", symbols: 2, entry: false, fileBytes: 200 }],
      ["src/engine/util.ts", { archetype: "implementation", symbols: 2, entry: false, fileBytes: 150 }]
    ]),
    edges: new Map(shape1.edges),
    docLinks: new Set()
  };
  // Step 3: change only util.ts entry flag (false -> true)
  const shape3: Shape = {
    files: new Map([
      ["src/app/main.ts", { archetype: "implementation", symbols: 1, entry: true, fileBytes: 104 }],
      ["src/engine/model.ts", { archetype: "test", symbols: 2, entry: false, fileBytes: 200 }],
      ["src/engine/util.ts", { archetype: "implementation", symbols: 2, entry: true, fileBytes: 150 }]
    ]),
    edges: new Map(shape2.edges),
    docLinks: new Set()
  };
  // Step 4: delete util.ts without editing main.ts -> util.ts deleted, main.ts affected neighbour!
  const shape4: Shape = {
    files: new Map([
      ["src/app/main.ts", { archetype: "implementation", symbols: 1, entry: true, fileBytes: 104 }],
      ["src/engine/model.ts", { archetype: "test", symbols: 2, entry: false, fileBytes: 200 }]
    ]),
    edges: new Map([[edgeKey("src/app/main.ts", "src/engine/model.ts"), 1]]),
    docLinks: new Set()
  };

  const builder = new SequenceBuilder(head, mkCommit(0, "Base"), shape0);
  builder.add(mkCommit(1, "Wire main to model (+4 B)"), shape1, { renamed: [], modified: ["src/app/main.ts"] });
  builder.add(mkCommit(2, "Reclassify model as test"), shape2, { renamed: [], modified: [] });
  builder.add(mkCommit(3, "Mark util as entry"), shape3, { renamed: [], modified: [] });
  builder.add(mkCommit(4, "Remove util without touching main"), shape4, { renamed: [], modified: [] });
  const written = await writeHistoryPack(packInputOfSequence(builder.finish()));
  if (!written.ok) throw new Error(written.reason);
  const packBytes = written.value;
  const opened = await openHistoryPack(memoryByteRangeSource(packBytes));
  if (!opened.ok) throw new Error(opened.reason);

  await page.route("**/samples/history/explorer-data.json", async route => {
    const data = (await (await route.fetch()).json()) as { history?: unknown };
    data.history = { file: "explorer-history.fpk", head: opened.value.head };
    await route.fulfill({ json: data });
  });
  await page.route("**/samples/history/explorer-history.fpk", async route => {
    await route.fulfill({ status: 200, contentType: "application/octet-stream", body: Buffer.from(packBytes) });
  });

  // Step 4 (initial end): deleted util.ts, untouched main.ts is an affected neighbour.
  await page.goto(entry({ when: opened.value.commits[4].id }));
  await settled(page);
  await expect(panel(page).locator(".history-step-counts")).toHaveText("Changed: 1 file, 1 wire · 1 neighbour affected");
  await more(page).click();
  await expect(dialog(page).locator("summary > span:first-child")).toHaveText(["Deleted", "Wires removed", "Affected neighbours"]);
  await expect(dialog(page).locator("details", { hasText: "Affected neighbours" }).locator("li button")).toHaveText("main.ts");
  await page.keyboard.press("Escape");

  // Step 3: entry-only change -> 1 file, Entry changed group, never "nothing the docs could see".
  await track(page).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(track(page)).toHaveAttribute("aria-valuenow", "3");
  await expect(panel(page).locator(".history-step-counts")).toHaveText("Changed: 1 file");
  await more(page).click();
  await expect(dialog(page).locator("summary > span:first-child")).toHaveText(["Entry changed"]);
  await expect(dialog(page)).toContainText("marked as entry");
  await page.keyboard.press("Escape");

  // Step 2: kind-only change -> 1 file, Kind changed group, never "nothing the docs could see".
  await track(page).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(track(page)).toHaveAttribute("aria-valuenow", "2");
  await expect(panel(page).locator(".history-step-counts")).toHaveText("Changed: 1 file");
  await more(page).click();
  await expect(dialog(page).locator("summary > span:first-child")).toHaveText(["Kind changed"]);
  await expect(dialog(page)).toContainText("implementation to test");
  await page.keyboard.press("Escape");

  // Step 1: +4B edit + wire main.ts -> model.ts -> 1 file, 1 wire, 1 neighbour affected!
  await track(page).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(track(page)).toHaveAttribute("aria-valuenow", "1");
  await expect(panel(page).locator(".history-step-counts")).toHaveText("Changed: 1 file, 1 wire · 1 neighbour affected");
  await more(page).click();
  await expect(dialog(page).locator("summary > span:first-child")).toHaveText(["Edited", "Wires added", "Affected neighbours"]);
  await expect(dialog(page).locator("details", { hasText: "Edited" }).locator("li button")).toHaveText("main.ts");
  await expect(dialog(page).locator("details", { hasText: "Affected neighbours" }).locator("li button")).toHaveText("model.ts");
  await page.keyboard.press("Escape");
});

test("the panel hides by its own button and comes back by the scrubber's toggle, the scrubber staying, and an opened history shows it again", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(entry());
  await settled(page);
  await page.getByRole("button", { name: "History", exact: true }).click();
  const scrubber = page.locator(".history-scrubber");
  const toggle = scrubber.getByRole("button", { name: "Step details", exact: true });
  const hide = panel(page).getByRole("button", { name: "Hide step details", exact: true });
  await expect(panel(page)).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(toggle).toHaveAttribute("title", "Show or hide step details");
  await expect(hide).toHaveAttribute("title", "Hide step details");

  // The panel's button: the panel goes, the scrubber stays, the toggle unpressed and holding the focus.
  await hide.click();
  await expect(panel(page)).toBeHidden();
  await expect(scrubber).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(toggle).toBeFocused();

  // A step changed with the panel hidden keeps it hidden.
  await track(page).focus();
  await page.keyboard.press("Home");
  await expect(track(page)).toHaveAttribute("aria-valuenow", "0");
  await settled(page);
  await expect(panel(page)).toBeHidden();

  // The toggle by the keyboard brings it back, drawn for the step now shown.
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(panel(page)).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(panel(page).locator(".history-step-note")).toHaveText("The beginning of what is known: 10 files and 8 wires.");

  // And hides it again; the panel's own button by the keyboard too.
  await page.keyboard.press("Space");
  await expect(panel(page)).toBeHidden();
  await page.keyboard.press("Space");
  await expect(panel(page)).toBeVisible();
  await hide.focus();
  await page.keyboard.press("Enter");
  await expect(panel(page)).toBeHidden();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");

  // Closed and opened again, the history shows its panel.
  await page.getByRole("button", { name: "History", exact: true }).click();
  await expect(scrubber).toBeHidden();
  await page.getByRole("button", { name: "History", exact: true }).click();
  await expect(scrubber).toBeVisible();
  await expect(panel(page)).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
});

/** A path from a pinned file of today to another, asked by the address, in the 3D structure layout at a commit or today. */
const pathEntry = (origin: string, destination: string, commit: string | null = null): string => pathLink(BASE, origin, destination, { start: "room", room: "structure", display: { assets: false, docs: false }, settings: { forceGraph: { updateEnergy: 0 } }, when: commit });

const status = (page: Page) => page.locator("#pathfind-status");
const hops = (page: Page) => page.locator("#pathfind-path .pathfind-path-hop-name");

test("a file pinned today and not yet created at a commit is said so on its search chip, in the path report and in the reader", async ({ page }) => {
  const commits = await commitsOf(page);
  const moment = `${commits[0].date.slice(0, 10)}, commit ${commits[0].id.slice(0, 8)}`;
  await page.goto(pathEntry("lib/huge.ts", "tests/main.test.ts"));
  await settled(page);
  // Today: the path from the huge helper through the main file to its test, and nothing said of a moment.
  await expect(status(page)).toHaveText("Path found: 3 files");
  await expect(status(page).locator(".pathfind-at")).toHaveCount(0);
  await expect(page.locator("#search-subject-absence")).toBeHidden();
  // The reader opened on the helper from the path's strip.
  await page.getByRole("button", { name: "Inspect path file 1 of 3: lib/huge.ts", exact: true }).click();
  await expect(page.locator("#detail-panel")).toHaveClass(/visible/u);
  await expect(page.locator("#detail-panel .detail-note")).toBeHidden();

  // The beginning, before the helper was created.
  await page.getByRole("button", { name: "History", exact: true }).click();
  await track(page).focus();
  await page.keyboard.press("Home");
  await expect(track(page)).toHaveAttribute("aria-valuenow", "0");
  await settled(page);
  const chip = page.locator("#search-subject-absence");
  await expect(chip).toBeVisible();
  await expect(chip).toHaveText("not yet created");
  await expect(chip).toHaveAttribute("title", `The picture shows ${moment}`);
  await expect(page.locator("#search-subject")).toHaveAttribute("aria-describedby", "search-subject-absence");
  await expect(page.locator("#search-destination-absence")).toBeHidden();
  await expect(status(page)).toHaveText(`At ${moment}: huge.ts, not yet created`);
  await expect(page.locator("#pathfind-path")).toBeHidden();
  await expect(page.locator("#detail-panel .detail-note")).toHaveText(`Today's version. The picture shows ${moment}: not yet created.`);

  // At the step that creates it the helper stands, and the path runs again, named at that commit.
  await track(page).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(track(page)).toHaveAttribute("aria-valuenow", "3");
  await settled(page);
  await expect(chip).toBeHidden();
  await expect(status(page)).toHaveText(`At ${commits[3].date.slice(0, 10)}, commit ${commits[3].id.slice(0, 8)}: Path found: 3 files`);
  await expect(page.locator("#detail-panel .detail-note")).toHaveText(`Today's version. The picture shows ${commits[3].date.slice(0, 10)}, commit ${commits[3].id.slice(0, 8)}.`);

  // Closed, the history leaves today's path and nothing said of a moment.
  await page.getByRole("button", { name: "History", exact: true }).click();
  await expect(status(page)).toHaveText("Path found: 3 files");
  await expect(chip).toBeHidden();
  await expect(page.locator("#detail-panel .detail-note")).toBeHidden();
});

test("a path asked at a moment runs over that moment's wires and names its files as the moment does", async ({ page }) => {
  const commits = await commitsOf(page);
  const moment = `${commits[0].date.slice(0, 10)}, commit ${commits[0].id.slice(0, 8)}`;
  await observeGraph(page);
  // Opened on the beginning, where the engine was still the core and the screen still the view.
  await page.goto(pathEntry("src/engine/model.ts", "src/app/screen.ts", commits[0].id));
  await settled(page);
  await expect(track(page)).toHaveAttribute("aria-valuenow", "0");
  await expect(status(page)).toHaveText(`At ${moment}: Path found: 2 files`);
  await expect(hops(page)).toHaveText(["model.ts", "view.ts"]);
  await expect(hops(page).first()).toHaveAttribute("title", "src/core/model.ts");
  await expect(hops(page).last()).toHaveAttribute("title", "src/app/view.ts");
  // The picture draws the path as the moment names it: the view, an end that is not pinned, at the pinned model's
  // strength, and a file off the path fainter; util.ts, in the model's folder, is in the path's picture (discovery,
  // 2026-10-31), where the legacy helper, four containment hops away, is not.
  // The moment's picture reveals its spheres over frames, the path's files first and util.ts, a hop beyond, after them:
  // a gate of 2026-11-06 read the picture one frame before util.ts had entered. Each sphere is read once it is there.
  const rendered = async (id: string) => (await renderedNodes(page)).find(node => node.id === id);
  for (const id of ["src/app/view.ts", "src/core/model.ts", "src/core/util.ts"]) await expect.poll(async () => Boolean(await rendered(id)), { message: `${id} enters the moment's picture` }).toBe(true);
  const opacity = async (id: string): Promise<number> => (await rendered(id))!.opacity;
  await expect.poll(() => opacity("src/app/view.ts")).toBe(await opacity("src/core/model.ts"));
  expect(await opacity("src/app/view.ts")).toBeGreaterThan(await opacity("src/core/util.ts"));

  // Today the same question runs over today's wires and names today's files.
  await track(page).focus();
  await page.keyboard.press("End");
  await expect(track(page)).toHaveAttribute("aria-valuenow", "6");
  await settled(page);
  await expect(status(page)).toHaveText("Path found: 2 files");
  await expect(hops(page)).toHaveText(["model.ts", "screen.ts"]);

  // Asked again at the moment: cleared, and the destination chosen while the beginning is shown.
  await page.keyboard.press("Home");
  await expect(track(page)).toHaveAttribute("aria-valuenow", "0");
  await settled(page);
  await page.getByRole("button", { name: "Clear the path", exact: true }).click();
  await expect(status(page)).toBeHidden();
  await choose(page, "destination", "main.test", { file: "tests/main.test.ts" });
  await expect(status(page)).toHaveText(`At ${moment}: Path found: 3 files`);
  await expect(hops(page).first()).toHaveAttribute("title", "src/core/model.ts");
});

test("the destination offers what a path from the newest pin reaches at the moment shown", async ({ page }) => {
  const commits = await commitsOf(page);
  const offered = page.locator("#search-destination-results .search-row--file:not(.is-apart) .search-row-context");
  // The main file depends on the huge helper today; at the beginning the helper is not yet created.
  await page.goto(pathEntry("src/app/main.ts", "tests/main.test.ts"));
  await settled(page);
  await page.click("#search-destination");
  await page.keyboard.type("huge");
  await expect(offered).toHaveText(["lib/huge.ts"]);
  await page.keyboard.press("Escape");

  await page.goto(pathEntry("src/app/main.ts", "tests/main.test.ts", commits[0].id));
  await settled(page);
  await expect(track(page)).toHaveAttribute("aria-valuenow", "0");
  await page.click("#search-destination");
  await page.keyboard.type("huge");
  await expect(page.locator("#search-destination-results .search-empty")).toHaveText("Nothing found");
  await expect(offered).toHaveCount(0);
});

/** The on-screen box of every sphere drawn, with the compact panel, the control strip and the picture's frame. */
async function pictureBox(page: Page): Promise<{ left: number; right: number; top: number; bottom: number; panel: Box; strip: Box; frame: Box }> {
  const nodes = await renderedNodes(page);
  const { panel: panelAt, strip } = await panelBox(page);
  const frame = await page.locator("#graph-svg").evaluate(element => {
    const { left, right, top, bottom, width, height } = element.getBoundingClientRect();
    return { left, right, top, bottom, width, height };
  });
  return {
    left: Math.min(...nodes.map(node => node.x - node.screenRadius)), right: Math.max(...nodes.map(node => node.x + node.screenRadius)),
    top: Math.min(...nodes.map(node => node.y - node.screenRadius)), bottom: Math.max(...nodes.map(node => node.y + node.screenRadius)),
    panel: panelAt, strip, frame
  };
}

test("the camera frames the picture beside the compact panel, clear of it and of the control strip", async ({ page }) => {
  // As it framed the picture beside the tall panel: the room beside is the taller one, and a picture is drawn larger
  // there than below (`cornerPanelInsets`). Measured from the spheres drawn.
  await observeGraph(page);
  const commits = await commitsOf(page);
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto(entry({ when: commits[3].id }));
  await settled(page);
  await expect.poll(async () => {
    const box = await pictureBox(page);
    return box.left >= box.panel.right && box.bottom <= box.strip.top && box.top >= box.frame.top;
  }, { timeout: 15_000, message: "the picture stands to the right of the panel and above the control strip" }).toBe(true);
});

/** The width of the picture left uncovered beside the reader, from the frame's left edge to the reader's. */
const column = (page: Page): Promise<number> => page.evaluate(() =>
  document.querySelector("#detail-panel")!.getBoundingClientRect().left - document.querySelector("#graph-svg")!.getBoundingClientRect().left);

test("the compact panel stays when a reader opens beside the picture, the picture framed below it where too little is left beside", async ({ page }) => {
  await observeGraph(page);
  const commits = await commitsOf(page);
  const last = commits[commits.length - 1].id;
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto(pathEntry("lib/huge.ts", "tests/main.test.ts", last));
  await settled(page);
  await expect(panel(page)).toBeVisible();
  await page.getByRole("button", { name: "Inspect path file 1 of 3: lib/huge.ts", exact: true }).click();
  await expect(page.locator("#detail-panel")).toHaveClass(/visible/u);
  await expect(panel(page), "the picture is framed below the panel, so the reader does not squeeze it").toBeVisible();
  const boxes = await page.evaluate(() => ({
    panel: document.querySelector(".history-step-panel")!.getBoundingClientRect().right,
    reader: document.querySelector("#detail-panel")!.getBoundingClientRect().left
  }));
  expect(boxes.panel, "the panel stands clear of the reader").toBeLessThanOrEqual(boxes.reader);

  // At 1000 px the reader leaves the picture a column wider than 320 px: the panel stands above the picture and stays.
  // The tall panel was hidden here, since beside it nothing was left. (Beside the sidebar that column was 380 px; with
  // the map in the whole window, since 2026-12-16, it is 640.)
  await page.setViewportSize({ width: 1000, height: 900 });
  await page.goto(pathEntry("lib/huge.ts", "tests/main.test.ts", last));
  await settled(page);
  await page.getByRole("button", { name: "Inspect path file 1 of 3: lib/huge.ts", exact: true }).click();
  await expect(page.locator("#detail-panel")).toHaveClass(/visible/u);
  // The reader slides in: its resting place is the frame's width less its own, and is still 320 px or more.
  const slidIn = (): Promise<number> => page.evaluate(() =>
    document.querySelector("#graph-svg")!.getBoundingClientRect().width - document.querySelector<HTMLElement>("#detail-panel")!.offsetWidth + 1);
  await expect.poll(async () => await column(page) <= await slidIn(), { message: "the reader has slid in beside the picture" }).toBe(true);
  expect(await column(page)).toBeGreaterThanOrEqual(320);
  await expect(panel(page)).toBeVisible();
  // Beside the panel less than 320 px are left, so the picture is framed below it, in the column, never under it.
  const beside = await page.evaluate(() =>
    document.querySelector("#detail-panel")!.getBoundingClientRect().left - document.querySelector(".history-step-panel")!.getBoundingClientRect().right);
  expect(beside, "the room left beside the panel").toBeLessThan(320);
  await expect.poll(async () => {
    const box = await pictureBox(page);
    return box.top >= box.panel.bottom && box.bottom <= box.strip.top && box.left >= box.frame.left && box.right <= box.frame.left + await column(page);
  }, { timeout: 15_000, message: "the picture stands below the panel, above the control strip, within the column the reader leaves" }).toBe(true);

  // At 780 px, close to the narrowest window that has the reader beside the picture (at 760 px and under the reader
  // takes the whole screen), the column is still wider than 320 px, and the panel stays. Beside the sidebar a 900 px
  // window left the picture 280 px and the panel gave way; no window leaves a reader beside so narrow a column now.
  await page.setViewportSize({ width: 780, height: 900 });
  await page.goto(pathEntry("lib/huge.ts", "tests/main.test.ts", last));
  await settled(page);
  await expect(panel(page)).toBeVisible();
  await page.getByRole("button", { name: "Inspect path file 1 of 3: lib/huge.ts", exact: true }).click();
  await expect(page.locator("#detail-panel")).toHaveClass(/visible/u);
  await expect.poll(async () => await column(page) <= await slidIn(), { message: "the reader has slid in beside the picture" }).toBe(true);
  expect(await column(page)).toBeGreaterThanOrEqual(320);
  await expect(panel(page)).toBeVisible();
  await expect(page.locator(".history-scrubber").getByRole("button", { name: "Step details", exact: true })).toHaveAttribute("aria-pressed", "true");
});
