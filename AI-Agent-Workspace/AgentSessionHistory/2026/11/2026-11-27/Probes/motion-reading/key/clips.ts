/**
 * The clips of the motion-reading probe (2026-11-27): for each, what the person did, how it is triggered, how far
 * apart its frames are, and the plant, if any. The ids are opaque; what a clip is and what was planted in it are here
 * and in key.json, never in the judges' folder. Every clip runs with the same page hook (capture.ts); a plant only
 * sets what that hook reads, or styles the page, at capture time. No source of the product is changed.
 */
import type { Locator, Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../../../../../../../packages/explorer/src/client/persistence/compressed-url-state";
import { observeGraph, renderedNodes } from "../../../../../../../../tests/e2e/force-graph-observation";
import type { Time } from "./capture";

/** What a clip's steps are given. */
export interface Run {
  page: Page;
  time: Time;
  origin: string;
  log: Record<string, unknown>;
}

/** A defect planted at capture time, by script in the page or by the page's clock. */
export interface Plant {
  /** The page's clock at a stamp, where the plant bends time; the stamp itself otherwise. */
  clock?(stamp: number): number;
  /** Just before the trigger, with the clocks frozen. */
  arm?(run: Run): Promise<void>;
  /** After the clocks have moved to a stamp, before any frame at it. */
  tick?(run: Run, stamp: number): Promise<void>;
  beforeFrame?(run: Run, frame: number, stamp: number): Promise<void>;
  afterFrame?(run: Run, frame: number, stamp: number): Promise<void>;
  /** What to log at each frame, to check that the plant shows. */
  measure?(run: Run): Promise<unknown>;
}

export interface Clip {
  id: string;
  /** The kind of transition, for the key. */
  kind: string;
  /** One neutral line of what the person did, for the judges. */
  did: string;
  url: string;
  tuning?: Record<string, unknown>;
  /** Before the page loads: init scripts. */
  before?(page: Page): Promise<void>;
  /** In the page's own running time: until the picture is ready for the trigger. */
  prepare(run: Run): Promise<void>;
  /** With the clocks frozen, right after frame 1. */
  trigger(run: Run): Promise<void>;
  /** Milliseconds between frames, a whole number of 16 ms frames. */
  step: number;
  probeMs: number;
  probeEvery?: number;
  plant?: Plant;
}

const REPO_FILE = {
  pathfind: "packages/explorer/src/client/pathfind.ts",
  graph: "packages/engine/src/live-docs/graph.ts",
  enginePathfind: "packages/engine/src/live-docs/pathfind.ts"
};
const ROSETTA = "tests/integration/programs/typescript/rosetta/src/";
const ESTATE_CONTROLLER = "Gateway/Controllers/PaymentsController.cs";
const ESTATE_CONTEXT = "PaymentService/Data/PaymentsContext.cs";
const ESTATE_SERVICE = "PaymentService/PaymentService.cs";
const AT_READING_SIZE = { arrival: "reading" };
const HISTORY_ADDRESS = `/samples/history/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "2d", filters: { showTests: true, showAssets: false }, pinSet: { entries: [{ nodeId: "src/app/main.ts", symbol: "*" }] } })}`;
const CONTROLLER_ADDRESS = `/samples/estate/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, selectedNodeId: ESTATE_CONTROLLER, pinSet: { entries: [{ nodeId: ESTATE_CONTROLLER, symbol: "*" }] } })}`;
const CONTROLLER_DISCLOSURE = `#map-container .node-card[data-id="${ESTATE_CONTROLLER}"] > button.local-disclosure[data-symbol-disclosure]`;
const pinOf = (file: string, symbol: string): string => `.node-card[data-id="${ROSETTA}${file}"] .symbol-row[data-symbol="${symbol}"] .local-symbol-pin`;

/** Waits, in the page's running time, for the 2D map to be drawn and still. */
async function mapStill(page: Page): Promise<void> {
  await page.waitForSelector("#map-container .local-placed", { timeout: 30_000 });
  await page.waitForFunction(() => {
    const map = document.querySelector<HTMLElement>("#map-container");
    const root = map?.querySelector<HTMLElement>(".local-placed");
    return !!map && !!root && map.dataset.camera !== "moving" && !map.dataset.arrival && !map.classList.contains("local-look-fading")
      && root.dataset.moving !== "true" && root.dataset.searchStatus !== "running";
  }, undefined, { timeout: 30_000, polling: 100 });
  await page.waitForTimeout(400);
}

async function graphStill(page: Page): Promise<void> {
  await page.waitForFunction(() => document.getElementById("graph-svg")?.getAttribute("aria-busy") === "false", undefined, { timeout: 120_000, polling: 200 });
  await page.waitForTimeout(400);
}

/** Presses what the locator finds at its middle, as a pointer does, without waiting on the page's frames. */
async function press(page: Page, target: Locator): Promise<void> {
  const box = await target.first().boundingBox();
  if (!box) throw new Error(`nothing to press at ${target}`);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

/** At rest at reading size with the pointer on the subject's name, the default arrival waiting for it to leave. */
async function arrivalWaiting(page: Page, subject: string): Promise<void> {
  const name = `#map-container .node-card[data-id="${subject}"] .local-file-name`;
  await page.waitForSelector(name, { timeout: 30_000 });
  await page.waitForFunction(() => document.querySelector<HTMLElement>("#map-container")?.dataset.arrival === "resting", undefined, { timeout: 30_000, polling: 50 });
  const box = (await page.locator(name).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForFunction(() => document.querySelector<HTMLElement>("#map-container")?.dataset.arrival === "waiting", undefined, { timeout: 30_000, polling: 50 });
  await page.waitForTimeout(300);
}

/** The history sample's scrubber open at a step, the map at rest there, the slider focused. */
async function historyAt(page: Page, step: number): Promise<void> {
  await mapStill(page);
  await page.getByRole("button", { name: "History", exact: true }).click();
  await page.locator(".history-track").focus();
  await page.keyboard.press("Home");
  for (let i = 0; i < step; i++) await page.keyboard.press("ArrowRight");
  await mapStill(page);
}

/** In 3D at rest, a sphere taken in the hand and carried by (dx, dy) in thirty moves, still held. */
async function dragHeld({ page, log }: Run, sphere: string, dx: number, dy: number): Promise<void> {
  await graphStill(page);
  const nodes = await renderedNodes(page);
  const at = nodes.find(node => node.id === sphere);
  if (!at) throw new Error(`no sphere ${sphere}`);
  log.dragged = { sphere, from: { x: Math.round(at.x), y: Math.round(at.y) }, by: { dx, dy } };
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  for (let step = 1; step <= 30; step++) await page.mouse.move(at.x + dx * step / 30, at.y + dy * step / 30);
  await page.waitForTimeout(200);
}

/** Where each card of the 2D map stands on screen, by its file, rounded. */
async function cardPlaces(page: Page): Promise<Record<string, [number, number]>> {
  return page.evaluate(() => Object.fromEntries([...document.querySelectorAll<HTMLElement>("#map-container .local-placed .node-card[data-id]")].map(card => {
    const rect = card.getBoundingClientRect();
    return [card.dataset.id!, [Math.round(rect.left * 10) / 10, Math.round(rect.top * 10) / 10]];
  })));
}

/** A page style the plant owns, on or off. */
async function plantStyle(page: Page, css: string | null): Promise<void> {
  await page.evaluate(text => {
    let style = document.getElementById("motion-plant-style");
    if (text === null) { style?.remove(); return; }
    if (!style) { style = document.createElement("style"); style.id = "motion-plant-style"; document.head.append(style); }
    style.textContent = text;
  }, css);
}

const arrivalSteps = (subject: string) => ({
  async prepare({ page }: Run) { await arrivalWaiting(page, subject); },
  async trigger({ page }: Run) { await page.mouse.move(1430, 450); },
  step: 64, probeMs: 1100
});

const mirrorSteps = {
  async prepare({ page }: Run) { await mapStill(page); },
  async trigger({ page }: Run) { await press(page, page.getByRole("button", { name: "Mirror the map", exact: true })); },
  step: 48, probeMs: 800
};

const to3dSteps = {
  async prepare({ page }: Run) { await mapStill(page); },
  async trigger({ page }: Run) { await press(page, page.getByRole("button", { name: "3D", exact: true })); },
  step: 144, probeMs: 2400, probeEvery: 48
};

const pinSteps = (file: string, symbol: string) => ({
  url: `/?view=local&node=${ROSETTA}main.ts`,
  tuning: { localMap: AT_READING_SIZE },
  async prepare({ page }: Run) { await mapStill(page); },
  async trigger({ page }: Run) { await press(page, page.locator(pinOf(file, symbol))); },
  step: 48, probeMs: 800
});

const historySteps = (from: number) => ({
  url: HISTORY_ADDRESS,
  async prepare({ page }: Run) { await historyAt(page, from); },
  async trigger({ page }: Run) { await page.keyboard.press("ArrowRight"); },
  step: 32, probeMs: 800
});

/** The rosetta pin's move length, the tuning's default. */
const MOVE_MS = 450;

export const CLIPS: Clip[] = [
  {
    id: "c-d68e", kind: "2D arrival pull-back", url: `/?view=local&node=${REPO_FILE.pathfind}`,
    did: "The 2D map had just opened on `packages/explorer/src/client/pathfind.ts` with the pointer resting on that file's card; the person moved the pointer off the card.",
    ...arrivalSteps(REPO_FILE.pathfind),
    // A stall: the page's clocks stand still from 192 ms to 448 ms of the frames' time, then catch up at once.
    plant: { clock: stamp => (stamp > 192 && stamp <= 448 ? 192 : stamp) }
  },
  {
    id: "c-1b1e", kind: "2D arrival pull-back", url: `/samples/estate/?view=local&node=${ESTATE_CONTEXT}`,
    did: "The 2D map of the estate sample had just opened on `PaymentService/Data/PaymentsContext.cs` with the pointer resting on that file's card; the person moved the pointer off the card.",
    ...arrivalSteps(ESTATE_CONTEXT)
  },
  {
    id: "c-f3e7", kind: "Mirror turn", url: `/?view=local&node=${REPO_FILE.pathfind}`,
    did: "Pressed the Mirror button on the 2D map with `packages/explorer/src/client/pathfind.ts` as the subject.",
    ...mirrorSteps
  },
  {
    id: "c-3078", kind: "Mirror turn", url: `/samples/estate/?view=local&node=${ESTATE_CONTEXT}`,
    did: "Pressed the Mirror button on the estate sample's 2D map with `PaymentService/Data/PaymentsContext.cs` as the subject.",
    ...mirrorSteps,
    // Wrong order: one card's own turn runs 192 ms behind the plane's and the other cards'.
    plant: {
      async arm({ page, log }) {
        log.plantTarget = await page.evaluate(() => {
          const view = document.getElementById("view-map")!.getBoundingClientRect();
          const cards = [...document.querySelectorAll<HTMLElement>("#map-container .local-placed .node-card[data-id]")].filter(card => !card.classList.contains("local-focus"));
          const visible = cards.map(card => ({ card, rect: card.getBoundingClientRect() }))
            .filter(({ rect }) => rect.left >= view.left && rect.right <= view.right && rect.top >= view.top && rect.bottom <= view.bottom);
          visible.sort((a, b) => b.rect.width * b.rect.height - a.rect.width * a.rect.height);
          const chosen = visible[0].card;
          chosen.closest<HTMLElement>(".local-column")!.dataset.motionPlant = "lag";
          return chosen.dataset.id;
        });
      },
      async tick({ page }) {
        await page.evaluate(() => {
          const plane = document.querySelector<HTMLElement>("#map-container .local-layout")?.getAnimations()[0];
          const place = document.querySelector<HTMLElement>("[data-motion-plant='lag']");
          if (!plane || !place || plane.currentTime === null) return;
          for (const animation of place.getAnimations()) animation.currentTime = Math.max(0, Number(plane.currentTime) - 192);
        });
      }
    }
  },
  {
    id: "c-1f52", kind: "2D to 3D", url: `/?view=local&node=${REPO_FILE.graph}`,
    did: "Pressed 3D on the 2D map with `packages/engine/src/live-docs/graph.ts` as the subject.",
    ...to3dSteps
  },
  {
    id: "c-9592", kind: "2D to 3D", url: `/samples/estate/?view=local&node=${ESTATE_CONTEXT}`,
    did: "Pressed 3D on the estate sample's 2D map with `PaymentService/Data/PaymentsContext.cs` as the subject.",
    ...to3dSteps,
    // A late pop: the transition's travelling file names are hidden until 1008 ms and then shown whole.
    plant: {
      async arm({ page }) { await plantStyle(page, ".perspective-file-name { visibility: hidden !important; }"); },
      async tick({ page }, stamp) { if (stamp === 1008) await plantStyle(page, null); },
      async measure({ page }) { return page.evaluate(() => document.querySelectorAll(".perspective-file-name").length); }
    }
  },
  {
    id: "c-0d09", kind: "3D to 2D", url: `/?view=local&mode=3d&node=${REPO_FILE.graph}`,
    did: "Pressed 2D on the 3D map with `packages/engine/src/live-docs/graph.ts` as the subject.",
    async prepare({ page }) { await graphStill(page); },
    async trigger({ page }) { await press(page, page.getByRole("button", { name: "2D", exact: true })); },
    step: 112, probeMs: 1800, probeEvery: 32,
    // A one-frame flash: at frame 6 alone, the transition's own drawing is hidden, so that what stands behind it shows.
    plant: {
      async beforeFrame({ page }, frame) { if (frame === 6) await plantStyle(page, ".perspective-transition { opacity: 0 !important; }"); },
      async afterFrame({ page }, frame) { if (frame === 6) await plantStyle(page, null); }
    }
  },
  {
    id: "c-c488", kind: "3D settle after a drag", url: `/?view=local&mode=3d&node=${REPO_FILE.graph}`,
    did: "On the 3D map with `packages/engine/src/live-docs/graph.ts` as the subject, dragged the `pathfind.ts` sphere (in `packages/engine/src/live-docs`) down and to the right; frame 1 is the sphere still held; right after it the person let go and moved the pointer away to an empty part of the map.",
    async before(page) { await observeGraph(page); },
    async prepare(run) { await dragHeld(run, REPO_FILE.enginePathfind, 240, 120); },
    async trigger({ page }) { await page.mouse.up(); await page.mouse.move(1300, 760); },
    step: 160, probeMs: 3000, probeEvery: 64
  },
  {
    id: "c-7e1a", kind: "3D settle after a drag", url: `/samples/estate/?view=local&mode=3d&node=${ESTATE_SERVICE}`,
    did: "On the estate sample's 3D map with `PaymentService/PaymentService.cs` as the subject, dragged that file's sphere down and to the left; frame 1 is the sphere still held; right after it the person let go and moved the pointer away to an empty part of the map.",
    async before(page) { await observeGraph(page); },
    async prepare(run) { await dragHeld(run, ESTATE_SERVICE, -160, 100); },
    async trigger({ page }) { await page.mouse.up(); await page.mouse.move(1300, 760); },
    step: 160, probeMs: 3000, probeEvery: 64,
    // An end shift: once the picture has come to rest, one file's name label moves 10 px down at 2240 ms and stays.
    plant: {
      async arm({ page, log }) {
        log.plantTarget = await page.evaluate(() => {
          const labels = [...document.querySelectorAll<HTMLElement>(".force-graph-label")].filter(label => label.getClientRects().length > 0);
          const chosen = labels.find(label => /PaymentsContext/.test(label.textContent ?? "")) ?? labels[0];
          if (!chosen) return null;
          chosen.dataset.motionPlant = "shift";
          return chosen.textContent;
        });
      },
      async tick({ page }, stamp) {
        if (stamp === 2240) await page.evaluate(() => { const label = document.querySelector<HTMLElement>("[data-motion-plant='shift']"); if (label) label.style.translate = "0 10px"; });
      },
      async measure({ page }) {
        return page.evaluate(() => {
          const label = document.querySelector<HTMLElement>("[data-motion-plant='shift']");
          const rect = label?.getBoundingClientRect();
          return { busy: document.getElementById("graph-svg")?.getAttribute("aria-busy"), label: rect ? [Math.round(rect.left), Math.round(rect.top)] : null };
        });
      }
    }
  },
  {
    id: "c-466e", kind: "2D rearrangement after a pin", ...pinSteps("processor.ts", "run"),
    did: "On the 2D map of the rosetta sample's `main.ts`, pressed the pin on the `run` row of `processor.ts`.",
    // An easing change: the page's clock is bent for the move's 450 ms so that its ease in and out runs linear.
    plant: {
      async arm({ page }) {
        await page.evaluate(length => {
          const start = performance.now();
          (window as unknown as { __warp: (t: number) => number }).__warp = t => {
            const u = (t - start) / length;
            if (u <= 0 || u >= 1) return t;
            const x = u < 0.5 ? Math.cbrt(u / 4) : 1 - Math.cbrt(2 * (1 - u)) / 2;
            return start + length * x;
          };
        }, MOVE_MS);
      },
      async measure({ page }) { return cardPlaces(page); }
    }
  },
  {
    id: "c-d2de", kind: "2D rearrangement after a pin", ...pinSteps("processor.ts", "summarize"),
    did: "On the 2D map of the rosetta sample's `main.ts`, pressed the pin on the `summarize` row of `processor.ts`.",
    plant: { async measure({ page }) { return cardPlaces(page); } }
  },
  {
    id: "c-20f5", kind: "2D rearrangement after a pin", url: `/samples/estate/?view=local&node=${ESTATE_CONTROLLER}`,
    did: "On the estate sample's 2D map of `Gateway/Controllers/PaymentsController.cs`, pressed the pin on the `GatewaySettings` row of `Gateway/GatewaySettings.cs`.",
    tuning: { localMap: AT_READING_SIZE },
    async prepare({ page }) { await mapStill(page); },
    async trigger({ page }) { await press(page, page.locator(`.node-card[data-id="Gateway/GatewaySettings.cs"] .symbol-row[data-symbol="GatewaySettings"] .local-symbol-pin`)); },
    step: 48, probeMs: 800,
    // A teleport: one card is held where it stood through the whole move, while the rest glide, and jumps to its place
    // when the move ends.
    plant: {
      async arm({ page, log }) {
        log.plantTarget = await page.evaluate(() => {
          const id = "Portal/Services/GatewayClient.cs";
          // The card's element is drawn anew when the pin changes its rows, so it is found afresh at every frame.
          const cardOf = () => document.querySelector<HTMLElement>(`#map-container .node-card[data-id="${id}"]`)!;
          const start = cardOf().getBoundingClientRect();
          (window as unknown as { __plantFrame: ((t: number) => void) | null }).__plantFrame = () => {
            const moving = document.querySelector<HTMLElement>("#map-container .local-placed")?.dataset.moving === "true";
            const card = cardOf(), place = card.closest<HTMLElement>(".local-column")!;
            place.style.translate = "";
            if (!moving) return;
            const k = new DOMMatrix(getComputedStyle(document.getElementById("map-viewport")!).transform).a || 1;
            const now = card.getBoundingClientRect();
            place.style.translate = `${((start.left - now.left) / k).toFixed(3)}px ${((start.top - now.top) / k).toFixed(3)}px`;
          };
          return id;
        });
      },
      async measure({ page }) { return cardPlaces(page); }
    }
  },
  {
    id: "c-8565", kind: "Card's unconnected rows unfold", url: CONTROLLER_ADDRESS,
    did: "On the estate sample's 2D map with `Gateway/Controllers/PaymentsController.cs` pinned whole, pressed that card's `+2 unconnected` button.",
    async prepare({ page }) { await mapStill(page); },
    async trigger({ page }) { await press(page, page.locator(CONTROLLER_DISCLOSURE)); },
    step: 32, probeMs: 800,
    // A wobble: one neighbouring card dips 16 px below its path and back, a half sine over the move's 450 ms.
    plant: {
      async arm({ page, log }) {
        log.plantTarget = await page.evaluate(length => {
          const view = document.getElementById("view-map")!.getBoundingClientRect();
          const cards = [...document.querySelectorAll<HTMLElement>("#map-container .local-placed .node-card[data-id]")].filter(card => !card.classList.contains("local-focus"));
          const visible = cards.map(card => ({ card, rect: card.getBoundingClientRect() }))
            .filter(({ rect }) => rect.left >= view.left && rect.right <= view.right && rect.top >= view.top && rect.bottom <= view.bottom && rect.left < view.left + view.width / 2);
          visible.sort((a, b) => a.rect.top - b.rect.top);
          const chosen = visible[Math.floor(visible.length / 2)].card;
          const place = chosen.closest<HTMLElement>(".local-column")!;
          const start = performance.now();
          (window as unknown as { __plantFrame: (t: number) => void }).__plantFrame = t => {
            const p = Math.min(1, Math.max(0, (t - start) / length));
            const k = new DOMMatrix(getComputedStyle(document.getElementById("map-viewport")!).transform).a || 1;
            place.style.translate = p > 0 && p < 1 ? `0 ${(16 * Math.sin(Math.PI * p) / k).toFixed(3)}px` : "";
          };
          return chosen.dataset.id;
        }, MOVE_MS);
      },
      async measure({ page }) { return cardPlaces(page); }
    }
  },
  {
    id: "c-e790", kind: "Card's unconnected rows fold", url: CONTROLLER_ADDRESS,
    did: "On the estate sample's 2D map with `Gateway/Controllers/PaymentsController.cs` pinned whole and its unconnected rows shown, pressed that card's `−2 unconnected` button.",
    async prepare({ page }) {
      await mapStill(page);
      await page.locator(CONTROLLER_DISCLOSURE).click();
      await mapStill(page);
      await page.mouse.move(1430, 450);
      await page.waitForTimeout(300);
    },
    async trigger({ page }) { await press(page, page.locator(CONTROLLER_DISCLOSURE)); },
    step: 32, probeMs: 800,
    plant: { async measure({ page }) { return cardPlaces(page); } }
  },
  {
    id: "c-c796", kind: "History step on the 2D map", ...historySteps(2),
    did: "On the history sample's 2D map with the History scrubber open at step 2 and focused, pressed the right arrow key (to step 3).",
    // A colour flash: for frame 5 alone, the changed card's gold ring is drawn red.
    plant: {
      async beforeFrame({ page, log }, frame) {
        if (frame !== 5) return;
        log.plantTarget = await page.evaluate(() => {
          const cards = [...document.querySelectorAll<HTMLElement>("#map-container .node-card.is-history-changed")].filter(card => {
            const rect = card.getBoundingClientRect();
            return rect.width > 0 && rect.left > 0 && rect.right < innerWidth && rect.top > 0 && rect.bottom < innerHeight;
          });
          for (const card of cards) card.style.setProperty("box-shadow", "0 0 0 2px #ff2a2a, 0 0 14px 3px rgba(255, 42, 42, 0.6)", "important");
          return cards.map(card => card.dataset.id);
        });
      },
      async afterFrame({ page }, frame) {
        if (frame === 5) await page.evaluate(() => { for (const card of document.querySelectorAll<HTMLElement>("#map-container .node-card")) card.style.removeProperty("box-shadow"); });
      }
    }
  },
  {
    id: "c-71eb", kind: "History step on the 2D map", ...historySteps(4),
    did: "On the history sample's 2D map with the History scrubber open at step 4 and focused, pressed the right arrow key (to step 5)."
  }
];
