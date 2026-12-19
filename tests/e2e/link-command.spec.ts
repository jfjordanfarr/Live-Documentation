import { expect, test, type Page } from "@playwright/test";
import { spawnSync } from "node:child_process";
import path from "node:path";

import {
  type Format4Payload,
  type LinkAsk as Format4Ask,
  type LinkStart
} from "../../packages/explorer/src/client/persistence/link-format";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { folderAddress, heldKey, linkIn, type LinkRead, rowAddress } from "./link-state";
import { rootNameOf } from "./shell-nav";
import { localMapSettled } from "./still-picture";

/**
 * The link command against the page itself, its oracle (2026-11-29; the owner, 2026-11-27, on a link an agent handed
 * them: "Link loaded without the pin set though"). For each state of the table the command is run as a process over
 * this repository's Live Docs, the address it prints is opened in a fresh browser context on the bundle built from the
 * same docs, and, once the map is at rest, the page is read for what it shows: the pin tray's rows and count, the
 * subject, the perspective, the layout, the Display switches and the destination. Each must be
 * what the table asks, written here by hand and not taken from the command, and the command's own `--json` must say
 * the same. One more case states a fact of today's plain form, `?view=local&node=<path>`: it opens the file as the
 * subject with no pin, so that a change to that form is a deliberate one.
 */

const repoRoot = path.resolve(__dirname, "..", "..");
const tsxCli = path.join(repoRoot, "node_modules", "tsx", "dist", "cli.mjs");
const SRC = "tests/integration/programs/typescript/rosetta/src";
const MAIN = `${SRC}/main.ts`;
const PROCESSOR = `${SRC}/processor.ts`;
const TYPES = `${SRC}/types.ts`;
const ESTATE = "tests/integration/programs/csharp/estate";

test.use({ viewport: { width: 1440, height: 900 } });

/** What a page shows, read back from it; also the table's expectation of each state. */
interface Shown {
  perspective: "2d" | "3d";
  layout: "structure" | "flow";
  subject: string | null;
  pins: Array<{ file: string; symbol?: string } | { directory: string }>;
  destination: { file: string; symbol?: string } | { directory: string } | null;
  display: { code: boolean; tests: boolean; assets: boolean; docs: boolean; unsupported: boolean };
}

/** The Format 4 question and opening picture expected from `--json` for each state. */
interface ExpectedLinkState {
  ask: Format4Ask;
  start: LinkStart;
}

const DISPLAY = { code: true, tests: true, assets: true, docs: true, unsupported: true };

const STATES: ReadonlyArray<{ name: string; args: string[]; expected: Shown; state: ExpectedLinkState }> = [
  {
    name: "a file pinned in 3D, in Structure as a fresh page opens", args: ["--pin", MAIN, "--3d"],
    expected: { perspective: "3d", layout: "structure", subject: MAIN, pins: [{ file: MAIN }], destination: null, display: DISPLAY },
    state: { ask: { subject: MAIN, held: [MAIN] }, start: { picture: "room", arranged: "structure" } }
  },
  {
    name: "a file pinned in 3D Flow", args: ["--pin", MAIN, "--3d", "--layout", "flow"],
    expected: { perspective: "3d", layout: "flow", subject: MAIN, pins: [{ file: MAIN }], destination: null, display: DISPLAY },
    state: { ask: { subject: MAIN, held: [MAIN] }, start: { picture: "room", arranged: "flow" } }
  },
  {
    name: "a symbol pinned in 2D Flow", args: ["--pin", `${PROCESSOR}#run`],
    expected: { perspective: "2d", layout: "flow", subject: PROCESSOR, pins: [{ file: PROCESSOR, symbol: "run" }], destination: null, display: DISPLAY },
    state: { ask: { subject: PROCESSOR, held: [rowAddress(PROCESSOR, "run")] }, start: { picture: "cards", arranged: "flow" } }
  },
  {
    name: "a file pinned in 2D Structure", args: ["--pin", MAIN, "--layout", "structure"],
    expected: { perspective: "2d", layout: "structure", subject: MAIN, pins: [{ file: MAIN }], destination: null, display: DISPLAY },
    state: { ask: { subject: MAIN, held: [MAIN] }, start: { picture: "cards", arranged: "structure" } }
  },
  {
    name: "two pins and a destination", args: ["--pin", MAIN, "--pin", `${PROCESSOR}#run`, "--to", TYPES],
    expected: { perspective: "2d", layout: "flow", subject: PROCESSOR, pins: [{ file: MAIN }, { file: PROCESSOR, symbol: "run" }], destination: { file: TYPES }, display: DISPLAY },
    state: { ask: { subject: PROCESSOR, held: [MAIN, rowAddress(PROCESSOR, "run")], to: TYPES }, start: { picture: "cards", arranged: "flow" } }
  },
  {
    name: "an opened directory in 2D Structure", args: ["--open", SRC],
    expected: { perspective: "2d", layout: "structure", subject: null, pins: [{ directory: SRC }], destination: null, display: DISPLAY },
    state: { ask: { held: [folderAddress(SRC)] }, start: { picture: "cards", arranged: "structure" } }
  },
  {
    name: "an opened directory in 2D Flow", args: ["--open", SRC, "--layout", "flow"],
    expected: { perspective: "2d", layout: "flow", subject: null, pins: [{ directory: SRC }], destination: null, display: DISPLAY },
    state: { ask: { held: [folderAddress(SRC)] }, start: { picture: "cards", arranged: "flow" } }
  },
  {
    name: "a file pinned in 3D Structure", args: ["--pin", MAIN, "--3d", "--layout", "structure"],
    expected: { perspective: "3d", layout: "structure", subject: MAIN, pins: [{ file: MAIN }], destination: null, display: DISPLAY },
    state: { ask: { subject: MAIN, held: [MAIN] }, start: { picture: "room", arranged: "structure" } }
  },
  {
    name: "documents hidden in 3D", args: ["--pin", MAIN, "--3d", "--docs", "hidden"],
    expected: { perspective: "3d", layout: "structure", subject: MAIN, pins: [{ file: MAIN }], destination: null, display: { ...DISPLAY, docs: false } },
    state: { ask: { subject: MAIN, held: [MAIN], hidden: ["docs"] }, start: { picture: "room", arranged: "structure" } }
  },
  {
    name: "documents hidden in 2D", args: ["--pin", MAIN, "--docs", "hidden"],
    expected: { perspective: "2d", layout: "flow", subject: MAIN, pins: [{ file: MAIN }], destination: null, display: { ...DISPLAY, docs: false } },
    state: { ask: { subject: MAIN, held: [MAIN], hidden: ["docs"] }, start: { picture: "cards", arranged: "flow" } }
  },
  {
    name: "tests hidden", args: ["--pin", PROCESSOR, "--tests", "hidden"],
    expected: { perspective: "2d", layout: "flow", subject: PROCESSOR, pins: [{ file: PROCESSOR }], destination: null, display: { ...DISPLAY, tests: false } },
    state: { ask: { subject: PROCESSOR, held: [PROCESSOR], hidden: ["tests"] }, start: { picture: "cards", arranged: "flow" } }
  },
  {
    name: "unsupported files hidden", args: ["--open", SRC, "--unsupported", "hidden"],
    expected: { perspective: "2d", layout: "structure", subject: null, pins: [{ directory: SRC }], destination: null, display: { ...DISPLAY, unsupported: false } },
    state: { ask: { held: [folderAddress(SRC)], hidden: ["unsupported"] }, start: { picture: "cards", arranged: "structure" } }
  },
  {
    name: "code hidden and unsupported files hidden in 3D", args: ["--open", SRC, "--3d", "--code", "hidden", "--unsupported", "hidden"],
    expected: { perspective: "3d", layout: "structure", subject: null, pins: [{ directory: SRC }], destination: null, display: { ...DISPLAY, code: false, unsupported: false } },
    state: { ask: { held: [folderAddress(SRC)], hidden: ["code", "unsupported"] }, start: { picture: "room", arranged: "structure" } }
  }
];

/** Runs the command as a process over this repository's scan, as an agent does. */
function link(args: string[]): { kind: "link"; address: string; state: Format4Payload } {
  const run = spawnSync(process.execPath, [tsxCli, "--tsconfig", path.join(repoRoot, "tsconfig.base.json"), path.join(repoRoot, "scripts", "live-documentation", "link.ts"),
    "--workspace", repoRoot, "--json", ...args], { cwd: repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  expect(run.status, `live-documentation:link ${args.join(" ")}: ${run.stderr}`).toBe(0);
  return JSON.parse(run.stdout) as { kind: "link"; address: string; state: Format4Payload };
}

/** The pin tray's rows as their keys, newest first, as the tray lists them. */
const trayKeys = (pins: Shown["pins"]): string[] => pins.map(pin => heldKey("directory" in pin ? folderAddress(pin.directory)
  : pin.symbol === undefined ? pin.file : rowAddress(pin.file, pin.symbol))).reverse();

/** Waits for the map the page shows to come to rest, by the suite's own signs. */
async function atRest(page: Page): Promise<void> {
  const threeD = await page.locator(".perspective-controls button", { hasText: /^3D$/u }).getAttribute("aria-pressed") === "true";
  if (threeD) await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 120_000 });
  else await localMapSettled(page);
}

/** What the page shows, read from the page alone. */
async function readPage(page: Page): Promise<Omit<Shown, "pins" | "destination" | "layout"> & { layout: "structure" | "flow" | null; tray: string[]; count: string; destination: { name: string; context: string } | null }> {
  return page.evaluate(() => {
    // The shown button of the name: each map has its own Structure and Flow, and the other map's pair stands hidden.
    const pressed = (name: string): boolean => [...document.querySelectorAll<HTMLButtonElement>(`.perspective-controls button[aria-label="${name}"]`)]
      .some(button => !button.hidden && button.getAttribute("aria-pressed") === "true");
    const perspectiveButton = (text: string) => [...document.querySelectorAll<HTMLButtonElement>(".perspective-controls button")].find(button => button.textContent === text);
    const threeD = perspectiveButton("3D")?.getAttribute("aria-pressed") === "true";
    const subject = threeD ? document.querySelector<HTMLElement>(".force-graph-focus")?.dataset.nodeId || null
      : document.querySelector<HTMLElement>("#map-container .node-card.selected")?.dataset.id ?? null;
    const destinationField = document.querySelector<HTMLElement>("#search-destination-field");
    const destination = document.querySelector<HTMLInputElement>("#search-destination");
    const checked = (id: string): boolean => document.querySelector<HTMLInputElement>(`#${id}`)!.checked;
    return {
      perspective: threeD ? "3d" as const : "2d" as const,
      layout: pressed("Structure") ? "structure" as const : pressed("Flow") ? "flow" as const : null,
      subject,
      tray: [...document.querySelectorAll<HTMLElement>(".pin-tray-row")].map(row => row.dataset.held ?? ""),
      count: document.querySelector("#pin-tray-count")?.textContent ?? "",
      destination: destinationField && !destinationField.hidden && destination?.value ? { name: destination.value, context: destination.title } : null,
      display: { code: checked("filter-toggle-code"), tests: checked("filter-toggle-tests"), assets: checked("filter-toggle-assets"), docs: checked("filter-toggle-docs"), unsupported: checked("filter-toggle-unsupported") }
    };
  });
}

/** The state an address carries, read by the page's own reader. */
const snapshotIn = (address: string): LinkRead => linkIn(address);

/**
 * What a link carries as plain data, so that two compare field by field. Revealed rows, popped shells and unfolded
 * folders compare only by whether the link names any, as this comparison always has.
 */
const comparable = (link: LinkRead): Record<string, unknown> => JSON.parse(JSON.stringify({
  ...link, rowsShown: link.rowsShown && {}, popped: link.popped && [], unfolded: link.unfolded && []
})) as Record<string, unknown>;

/** The destination field's words for a destination: its name, and where it stands. */
const destinationWords = (destination: Shown["destination"], rootName: string): { name: string; context: string } | null => !destination ? null
  : "directory" in destination ? { name: destination.directory.split("/").pop() || rootName, context: destination.directory || "Directory" }
    : { name: destination.symbol ?? destination.file.split("/").pop()!, context: destination.file };

for (const { name, args, expected, state } of STATES) {
  // Each case's page is a browser context of its own, so that nothing an earlier case saved is read.
  test(`the link the command prints for ${name} opens on it`, async ({ page }) => {
    test.setTimeout(expected.perspective === "3d" ? 180_000 : 90_000);
    const answer = link(args);
    await page.goto(answer.address);
    await atRest(page);
    const shown = await readPage(page);
    expect(shown.tray, "the pin tray's rows, newest first").toEqual(trayKeys(expected.pins));
    expect(shown.count, "the pin tray's count").toBe(`${expected.pins.length} ${expected.pins.length === 1 ? "pin" : "pins"}`);
    expect(shown.subject, "the subject").toBe(expected.subject);
    expect(shown.perspective, "the perspective").toBe(expected.perspective);
    expect(shown.layout, "the Structure/Flow layout").toBe(expected.layout);
    expect(shown.display, "the Display switches").toEqual(expected.display);
    expect(shown.destination, "the destination").toEqual(destinationWords(expected.destination, await rootNameOf(page)));
    // No connection switches were supplied. The recipient decides. When sharing from the page, both
    // the board and active map carry their actual choices, even a fresh browser's defaults.
    const received = snapshotIn(answer.address);
    expect(answer.state.look?.connections).toBeUndefined();
    const connections = expected.perspective === "2d" && expected.layout === "flow";
    await expect(page.locator('.perspective-controls [aria-label="Show connections"]:visible')).toHaveAttribute("aria-pressed", String(connections));
    await expect.poll(() => new URL(page.url()).searchParams.has("s"), { message: "the page has written its own address" }).toBe(true);
    expect(comparable(snapshotIn(page.url())), "the address the page writes for what it shows").toEqual(
      comparable({ ...received, connections, board: { ...received.board, connections: false } }));
    // The page is the oracle and is read first; then the command's word for what it printed must agree with both.
    expect(answer.kind).toBe("link");
    expect(answer.state.v).toBe(4);
    if (answer.state.scan !== undefined) expect(answer.state.scan).toMatch(/^[0-9a-f]{8}$/u);
    expect({ ask: answer.state.ask, start: answer.state.start }, "the command's --json says what the table asks").toEqual(state);
    expect(answer.state.look?.settings, "default layout settings carried when --without-tuning is omitted").toBeDefined();
  });
}

test("a CLI link can leave connections to the reader or send an explicit default without changing the reader's choice", async ({ page }) => {
  const args = ["--open", SRC, "--layout", "structure", "--without-tuning"];
  const saved = JSON.stringify({ version: PERSISTED_UI_VERSION, showConnections: { "2d-structure": true } });
  await page.goto("/");
  await page.evaluate(({ key, saved }) => localStorage.setItem(key, saved), { key: PERSISTED_UI_KEY, saved });
  const toggle = page.locator('.perspective-controls [aria-label="Show connections"]:visible');
  for (const choice of [undefined, "hidden", "shown"]) {
    const sent = link(choice ? [...args, "--connections", choice] : args);
    expect(sent.state.look?.connections).toEqual(choice ? { map: choice === "shown" } : undefined);
    await page.goto(sent.address);
    await atRest(page);
    await expect(toggle).toHaveAttribute("aria-pressed", String(choice !== "hidden"));
    expect(snapshotIn(page.url()).connections).toBe(choice !== "hidden");
    expect(await page.evaluate(key => localStorage.getItem(key), PERSISTED_UI_KEY)).toBe(saved);
  }
});

const hub = "Hub/PaymentHub.cs#PaymentHub";
const contract = "Contracts/IPaymentHub.cs#IPaymentHub";
for (const [start, from, to, step, file, symbol] of [
  ["--pin", "Portal/Scripts/portal.js", "Database/Oracle/CENTRAL.ACCOUNT.sql", 8, "PaymentService/App.config"],
  ["--open", "Portal", "PaymentService", 2, "Gateway/Controllers/PaymentsController.cs"],
  ["--pin", hub, contract, 2, "Contracts/IPaymentHub.cs", "IPaymentHub"],
  ["--pin", contract, hub, 2, "Hub/PaymentHub.cs", "PaymentHub"]
] as const) {
  test(`--step ${step} from ${from} selects the requested visit in the order asked`, async ({ page }) => {
    const answer = link([start, `${ESTATE}/${from}`, "--to", `${ESTATE}/${to}`, "--step", String(step), "--without-tuning"]);
    await page.goto(answer.address);
    await atRest(page);
    const active = page.locator(".pathfind-path-hop").nth(step - 1);
    await expect(active).toHaveAttribute("aria-current", "step");
    await expect(active).toHaveAttribute("data-copy-file", `${ESTATE}/${file}`);
    if (symbol) await expect(active).toHaveAttribute("data-copy-symbol", symbol);
    expect(answer.state.ask.at).toEqual({
      step: step - 1,
      address: symbol ? rowAddress(`${ESTATE}/${file}`, symbol) : `${ESTATE}/${file}`
    });
  });
}

test("a link that starts in 3D keeps both choices of rows for the 2D cards", async ({ page }) => {
  test.setTimeout(180_000);
  const directory = `${ESTATE}/PaymentService/Data`;
  const payment = `${directory}/Payment.cs`;
  const posted = `${directory}/PostPaymentRow.cs`;
  const answer = link(["--open", directory, "--3d", "--layout", "flow", "--show-symbols", "all", posted, "--show-symbols", "connected", payment]);
  await page.goto(answer.address);
  await expect(page.locator("#view-graph.active")).toBeVisible();
  await page.getByRole("button", { name: "2D", exact: true }).click();
  await atRest(page);
  const rows = (file: string) => page.locator(`.node-card[data-id="${file}"] .symbol-row:not(.internals-row):visible`)
    .evaluateAll(elements => elements.map(row => row.getAttribute("data-symbol")).sort());
  expect(await rows(payment)).toEqual(["Payment"]);
  expect(await rows(posted)).toEqual(["AccountBalance", "PaymentId", "PostPaymentRow", "Status"]);
  expect(answer.state.look?.rows).toEqual([
    { of: payment, show: "connected" },
    { of: posted, show: "all" }
  ]);
});

test("the plain address with a file opens it as the subject with no pin, today's form", async ({ page }) => {
  await page.goto(`/?view=local&node=${encodeURIComponent(MAIN)}`);
  await atRest(page);
  const shown = await readPage(page);
  expect(shown.subject).toBe(MAIN);
  expect(shown.tray, "no pin is set by node=").toEqual([]);
  expect(shown.count).toBe("0 pins");
});

/**
 * By default, a link sends a fresh page's layout settings. The recipient's preferences still govern the next plain
 * address or a link made with --without-tuning. Seed the context once and check the saved bytes after both visits.
 */
test("a link the command prints opens as it says for a visitor whose own Tuning differs, and leaves their Tuning as it was", async ({ browser, baseURL }) => {
  test.setTimeout(180_000);
  const seeded = JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { searchStarts: 0, arrival: "reading" }, forceGraph: { groupWrappers: "off" } } });
  const context = await browser.newContext({ storageState: { cookies: [], origins: [{ origin: new URL(baseURL!).origin, localStorage: [{ name: PERSISTED_UI_KEY, value: seeded }] }] } });
  try {
    const page = await context.newPage();

    await page.goto(link(["--pin", MAIN, "--3d", "--layout", "flow"]).address);
    await atRest(page);
    await expect(page.locator("#tuning-force-group-wrappers"), "the link's Skin wrappers, not the visitor's Off").toHaveValue("skin");
    await expect(page.locator("#tuning-arrival"), "the link's default arrival, not the visitor's Reading").toHaveValue("then-neighbours");

    await page.goto(link(["--pin", MAIN, "--3d", "--layout", "flow", "--without-tuning"]).address);
    await atRest(page);
    await expect(page.locator("#tuning-force-group-wrappers")).toHaveValue("off");
    await expect(page.locator("#tuning-arrival")).toHaveValue("reading");

    await page.goto(`/?view=local&mode=3d&node=${encodeURIComponent(MAIN)}`);
    await atRest(page);
    await expect(page.locator("#tuning-force-group-wrappers"), "the visitor's own Off wrappers are back").toHaveValue("off");
    await expect(page.locator("#tuning-arrival"), "the visitor's own Reading arrival is back").toHaveValue("reading");
    expect(await page.evaluate(key => localStorage.getItem(key), PERSISTED_UI_KEY), "the stored tuning is what was seeded").toBe(seeded);
  } finally {
    await context.close();
  }
});
