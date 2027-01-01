import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { DEFAULT_LIVE_DOCUMENTATION_CONFIG } from "../../packages/engine/src/config/liveDocumentationConfig";
import { packInputOfSequence, SequenceBuilder } from "../../packages/engine/src/live-docs/history/sequence";
import type { Shape } from "../../packages/engine/src/live-docs/history/shape";
import { buildScannerHtml } from "../../packages/explorer/src/shared/scannerBuilder";
import { memoryByteRangeSource, openHistoryPack, writeHistoryPack } from "../../packages/stored-form/src/historyPack";
import { writeScan } from "../../packages/stored-form/src/storedForm";
import { commitsOf, loadHistoryReader } from "./history-fixture";
import { documentTarget, type LinkAsk, linkCode, type Reading, readLink } from "./link-state";
import { expectPlace, goToLocalMap, goToWorldMap, knowledgeCenter, openKnowledgeCenter } from "./shell-nav";

/**
 * The Explorer reads only its own site: "Tests proving that Live Documentation cannot and will not ever access the
 * internet." (the owner, 2025-12-14). Every request a page makes is watched, and one to any other site fails the test
 * and is aborted; so is any refusal by the page's Content-Security-Policy, since a page that tries is a defect even
 * when the policy stops it. The journeys walk each sample bundle's views, read docs that carry raw HTML, outside images
 * and links, and point the page's data and history elsewhere; one test shows the policy itself refusing what code in
 * the page might attempt. A link to another site is followed only when a person clicks it, which these tests never do.
 */

test.use({ viewport: { width: 1400, height: 900 } });

/** What a page asked of other sites, what of it reached the network, and what its policy refused. */
interface Watch {
  /** Every request to another site the page made, including one its policy stopped in the browser. */
  asked: string[];
  /** The requests that passed the browser's own checks and would have gone out; each is aborted here. */
  reached: string[];
  refusals(): Promise<string[]>;
}

/** Watches the page from before its first script: requests to other sites, and the policy's refusals. */
async function watch(page: Page): Promise<Watch> {
  const baseURL = test.info().project.use.baseURL;
  if (!baseURL) throw new Error("The network audit requires a configured baseURL.");
  const site = new URL(baseURL).origin;
  const asked: string[] = [];
  const reached: string[] = [];
  const elsewhere = (url: URL): boolean => url.protocol !== "data:" && url.protocol !== "blob:" && url.origin !== site;
  page.on("request", request => {
    if (elsewhere(new URL(request.url()))) asked.push(request.url());
  });
  await page.route(elsewhere, route => {
    reached.push(route.request().url());
    return route.abort("blockedbyclient");
  });
  await page.addInitScript(() => {
    const refusals: string[] = [];
    (window as unknown as { __refusals: string[] }).__refusals = refusals;
    document.addEventListener("securitypolicyviolation", event => {
      refusals.push(`${event.effectiveDirective} ${event.blockedURI}`);
    }, true);
  });
  return {
    asked,
    reached,
    refusals: () => page.evaluate(() => [...(window as unknown as { __refusals: string[] }).__refusals])
  };
}

/** The page asked nothing of another site, so neither the policy nor the network had anything to stop. */
async function expectNothingAsked(watched: Watch): Promise<void> {
  expect(watched.asked, "requests to another site").toEqual([]);
  expect(watched.reached, "requests that reached the network").toEqual([]);
  expect(await watched.refusals(), "the policy's refusals").toEqual([]);
}

async function started(page: Page): Promise<void> {
  await expect(page.locator("#stats-line")).not.toHaveText("Loading…");
  await expect(page.locator("#stats-line")).not.toHaveText(/^Error/u);
}

async function settled3d(page: Page): Promise<void> {
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 90_000 });
}

const address = (base: string, snapshot: LinkAsk): string =>
  `${base}?s=${linkCode({ ...snapshot })}`;

const reading = (base: string, read: Reading, subject: string | null = null): string =>
  address(base, { subject, read });

/** Walks a bundle's views: Knowledge Sources, the World Map where it has a board, the Local Map in 2D and 3D, and a bundled doc in the reader. */
async function walk(page: Page, base: string, landing: string): Promise<void> {
  await page.goto(base);
  await started(page);
  await openKnowledgeCenter(page);
  await expect(knowledgeCenter(page)).toBeVisible();
  const data = await (await page.request.get(`${base}explorer-data.json`)).json() as { board?: unknown; bundledMarkdown?: Record<string, string> };
  if (data.board) {
    await goToWorldMap(page);
    await expect(page.locator("#world-root .world")).toBeVisible();
  }
  await page.goto(address(base, { subject: landing }));
  await started(page);
  await expect(page.locator(`#map-container .node-card[data-id="${landing}"]`)).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await settled3d(page);
  const doc = Object.keys(data.bundledMarkdown ?? {})[0];
  if (doc) {
    await page.goto(reading(base, documentTarget(doc)));
    await expect(page.locator("#detail-panel.visible #detail-title")).toContainText(doc.slice(doc.lastIndexOf("/") + 1));
  }
}

test("this repository's bundle asks nothing of another site in any view", async ({ page }) => {
  test.setTimeout(240_000);
  const watched = await watch(page);
  await walk(page, "/", "packages/explorer/src/client/markdown.ts");
  await expectNothingAsked(watched);
});

test("the estate sample's bundle asks nothing of another site in any view", async ({ page }) => {
  test.setTimeout(120_000);
  const watched = await watch(page);
  await walk(page, "/samples/estate/", "Portal/Services/GatewayClient.cs");
  await expectNothingAsked(watched);
});

test("the history sample's bundle asks nothing of another site, its history open", async ({ page }) => {
  test.setTimeout(120_000);
  const watched = await watch(page);
  await walk(page, "/samples/history/", "src/app/main.ts");
  const commits = await commitsOf(page, "/samples/history/");
  const step = commits[1];
  await page.goto(address("/samples/history/", { start: "room", room: "structure", subject: "src/app/main.ts", when: step.id }));
  await settled3d(page);
  await expect(page.locator(".history-scrubber")).toBeVisible();
  await expect(page.locator(".history-step-panel h2")).toHaveText(step.subject);
  await expectNothingAsked(watched);
});

// The maps that are published open on the scene, and until January 1, 2027 no test here opened it.
test("the one scene asks nothing of another site: the board, a building, its history, its sound and its song", async ({ page }) => {
  test.setTimeout(120_000);
  const watched = await watch(page);
  await page.goto("/samples/estate/index.html?scene=/");
  const ready = () => page.waitForFunction(() => "__scene" in window && document.body.classList.contains("scene-on"), undefined, { timeout: 20_000 });
  await ready();
  await page.goto("/samples/estate/index.html?scene=Portal/Services/GatewayClient.cs");
  await ready();
  await expect(page.locator("#view-scene #view-map .node-card").first()).toBeVisible({ timeout: 20_000 });
  await expectNothingAsked(watched);
  await page.goto("/samples/history/index.html?scene=/");
  await ready();
  await page.locator(".perspective-controls").getByRole("button", { name: "Sound", exact: true }).click();
  await page.locator(".scene-time").getByRole("button", { name: "Play" }).click();
  const song = page.waitForEvent("download", { timeout: 60_000 });
  await page.locator(".scene-time .scene-keep").click();
  await song;
  await expectNothingAsked(watched);
});

/** Raw HTML, an outside image and links, as a doc from an unvetted repository might carry them. */
const HOSTILE = [
  `Raw <img src="https://example.com/raw.png" onerror="window.hostile = 'img'"> and <script>window.hostile = "script"</script>.`,
  `<iframe src="https://example.com/frame"></iframe>`,
  `<link rel="stylesheet" href="https://example.com/style.css"><style>@import url("https://example.com/import.css");</style>`,
  `![An outside image](https://example.com/image.png)`,
  `[An outside page](https://example.com/page), <https://example.com/auto> and [a script](javascript:window.hostile='link')`
].join("\n\n");

/** Serves the history sample with the hostile text in a file's authored section and in a bundled doc. */
async function serveHostile(page: Page, change: (data: Record<string, unknown>) => void = () => undefined): Promise<void> {
  await page.route("**/samples/history/explorer-data.json", async route => {
    const data = await (await route.fetch()).json() as {
      graph: { files: Record<string, { authored: string; archetype: string }> };
      bundledMarkdown: Record<string, string>;
    };
    data.graph.files["src/app/main.ts"].authored += `\n\n${HOSTILE}\n`;
    // An archetype is a doc's free text; a space in it would add the page's own classes to the badge.
    data.graph.files["src/app/main.ts"].archetype = "implementation visible loading-indicator";
    data.bundledMarkdown["docs/design.md"] += `\n\n${HOSTILE}\n`;
    change(data);
    await route.fulfill({ json: data });
  });
}

test("a doc's raw HTML, outside image and links are shown as text and links, and fetch nothing", async ({ page }) => {
  const watched = await watch(page);
  await serveHostile(page);
  const reader = page.locator("#detail-body");
  for (const read of ["src/app/main.ts", documentTarget("docs/design.md")]) {
    await page.goto(reading("/samples/history/", read, "src/app/main.ts"));
    await started(page);
    await expect(reader).toContainText(`Raw <img src="https://example.com/raw.png" onerror="window.hostile = 'img'"> and <script>`);
    await expect(reader).toContainText(`<iframe src="https://example.com/frame"></iframe>`);
    expect(await reader.locator("img, script, iframe, link, style, object, embed").count()).toBe(0);
    await expect(reader.locator('a[href="https://example.com/image.png"]')).toHaveText("An outside image");
    await expect(reader.locator('a[href="https://example.com/page"]')).toHaveAttribute("rel", /noopener/u);
    await expect(reader.locator('a[href="https://example.com/auto"]')).toHaveText("https://example.com/auto");
    expect(await reader.locator('a[href^="javascript:"]').count()).toBe(0);
    expect(await page.evaluate(() => (window as unknown as { hostile?: string }).hostile)).toBeUndefined();
  }
  await page.goto(reading("/samples/history/", "src/app/main.ts", "src/app/main.ts"));
  await expect(page.locator("#detail-body .archetype-badge")).toHaveAttribute("class", "archetype-badge archetype-implementation-visible-loading-indicator");
  await expectNothingAsked(watched);
});

test("a tampered binary history.fpk is refused via SHA-256 verification and hostile commit text renders only as plain text", async ({ page }) => {
  const watched = await watch(page);
  const packResp = await page.request.get("/samples/history/explorer-history.fpk");
  const originalBytes = new Uint8Array(await packResp.body());
  const reader = await loadHistoryReader(page, "/samples/history/");
  const targetCommit = reader.commits[1].id;

  // 1. Flip a byte inside HEAD payload -> refused cleanly on open before rendering any tampered frame!
  const tampered = originalBytes.slice();
  tampered[reader.index.head.offset + 45] ^= 0xff;
  await page.route("**/samples/history/explorer-history.fpk", async route => {
    await route.fulfill({ status: 200, contentType: "application/octet-stream", body: Buffer.from(tampered) });
  });
  await page.goto(address("/samples/history/", { start: "room", room: "structure", when: targetCommit }));
  await expect(page.locator("#views > #explorer-refusal")).toContainText(/hash|checksum|SHA-256|match|deflate|inflate/iu);
  await page.unroute("**/samples/history/explorer-history.fpk");

  // 2. Hostile HTML/script inside a valid signed binary history.fpk renders strictly as plain text, never markup!
  const hostileSubject = `<img src="https://example.com/subj.png" onerror="window.hostile='subj'"><b class="hostile">3</b>`;
  const shape0: Shape = { files: new Map([["src/app/main.ts", { archetype: "implementation", symbols: 1, entry: true, fileBytes: 400 }]]), edges: new Map(), docLinks: new Set() };
  const shape1: Shape = { files: new Map([["src/app/main.ts", { archetype: "implementation", symbols: 3, entry: true, fileBytes: 800 }]]), edges: new Map(), docLinks: new Set() };
  const head = {
    lens: { key: "hostile-test", generator: { version: "1.0.0", code: "abc", commit: "c0", modified: null }, configuration: DEFAULT_LIVE_DOCUMENTATION_CONFIG },
    source: { system: "git" as const, root: ".", branch: "main", head: "c1".padEnd(40, "0"), shallow: false, knowledgeBegins: "c0".padEnd(40, "0"), sampling: { rule: "every-commit" as const }, authors: false }
  };
  const builder = new SequenceBuilder(head, { id: "c0".padEnd(40, "0"), parents: [], date: "2026-01-01T00:00:00Z", subject: "Base" }, shape0);
  builder.add({ id: "c1".padEnd(40, "0"), parents: ["c0".padEnd(40, "0")], date: "2026-01-02T00:00:00Z", subject: hostileSubject }, shape1, { renamed: [], modified: ["src/app/main.ts"] });
  const hostilePack = await writeHistoryPack(packInputOfSequence(builder.finish()));
  if (!hostilePack.ok) throw new Error(hostilePack.reason);
  const hostileReader = await openHistoryPack(memoryByteRangeSource(hostilePack.value));
  if (!hostileReader.ok) throw new Error(hostileReader.reason);

  await page.route("**/samples/history/explorer-data.json", async route => {
    const data = (await (await route.fetch()).json()) as { history?: unknown };
    data.history = { file: "explorer-history.fpk", head: hostileReader.value.head };
    await route.fulfill({ json: data });
  });
  await page.route("**/samples/history/explorer-history.fpk", async route => {
    await route.fulfill({ status: 200, contentType: "application/octet-stream", body: Buffer.from(hostilePack.value) });
  });
  await page.goto(address("/samples/history/", { start: "room", room: "structure", when: "c1".padEnd(40, "0") }));
  await settled3d(page);
  await expect(page.locator(".history-step-panel h2")).toHaveText(hostileSubject);
  await page.getByRole("button", { name: "Show the whole step", exact: true }).click();
  await expect(page.locator("dialog.history-step-dialog h2")).toHaveText(hostileSubject);
  expect(await page.locator(".history-step-panel .hostile, dialog.history-step-dialog .hostile, .history-step-panel img, dialog.history-step-dialog img").count()).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { hostile?: string }).hostile)).toBeUndefined();
  await expectNothingAsked(watched);
});

const REFUSED = /^Error: The Explorer reads only from its own site, and https?:\/\/example\.com is not it\.$/u;
const REFUSAL = /^The Explorer reads only from its own site, and https?:\/\/example\.com is not it\.$/u;

/** A refusal is one sentence where the map would be, at reading size, and no panel with a stack (2026-11-12). */
async function refusedInTheMainArea(page: Page, sentence: string | RegExp): Promise<void> {
  const refusal = page.locator("#views > #explorer-refusal");
  await expect(refusal).toHaveText(sentence);
  await expect(page.locator("#views").getByRole("alert")).toHaveCount(1);
  await expect(refusal).toBeInViewport({ ratio: 1 });
  await expect(refusal).toHaveCSS("font-size", "15px");
  await expect(refusal).toHaveCSS("color", "rgb(228, 228, 228)");
  await expect(page.locator("#detail-panel")).not.toHaveClass(/(?:^|\s)visible(?:\s|$)/u);
}

test("an address naming data on another site is refused before anything is asked of it", async ({ page }) => {
  const watched = await watch(page);
  for (const elsewhere of ["https://example.com/explorer-data.json", "//example.com/explorer-data.json"]) {
    await page.goto(`/samples/history/?data=${encodeURIComponent(elsewhere)}`);
    await expect(page.locator("#stats-line")).toHaveText(REFUSED);
    await refusedInTheMainArea(page, REFUSAL);
  }
  await page.goto(`/samples/history/?data=${encodeURIComponent("/samples/estate/explorer-data.json")}`);
  await started(page);
  await expectNothingAsked(watched);
});

test("a bundle naming a history on another site is refused before anything is asked of it", async ({ page }) => {
  const watched = await watch(page);
  await serveHostile(page, data => { (data.history as { file: string }).file = "https://example.com/explorer-history.fpk"; });
  const commits = await commitsOf(page, "/samples/history/");
  await page.goto(address("/samples/history/", { start: "room", subject: "src/app/main.ts", when: commits[0].id }));
  await expect(page.locator("#stats-line")).toHaveText(REFUSED);
  await refusedInTheMainArea(page, REFUSAL);
  await expectNothingAsked(watched);
});

test("Knowledge Center attaches a local history.fpk via File.slice and refuses a scan.fpk clearly", async ({ page }) => {
  const watched = await watch(page);
  await page.goto("/samples/estate/?view=sources");
  await page.waitForSelector("#sources-container h1");
  await expect(page.locator("#sources-open-history-btn")).toBeVisible();
  await expect(page.getByRole("button", { name: "History", exact: true })).toHaveCount(0);

  // Feeding a scan.fpk into the history picker produces a clear refusal in the status span.
  const scanRes = await writeScan({
    head: { root: "", scanner: "test", leftOut: [] },
    files: [{ codePath: "a.ts", archetype: "implementation", entries: [], authored: "", symbols: [], dependencies: [] }]
  });
  if (!scanRes.ok) throw new Error(scanRes.reason);
  await page.locator("#sources-open-history-input").setInputFiles({
    name: "scan.fpk",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(scanRes.value)
  });
  await expect(page.locator("#sources-open-history-status")).toContainText("Live Documentation scan, not a history");
  await page.click("#share-view-btn");
  await expect(page.getByLabel("Share link", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");

  // The attachment and the commit it names belong to this tab. Only an explicit View code carries that choice.
  const published = page.url();
  const fpkPath = path.resolve(__dirname, "../../dist/explorer/samples/history/explorer-history.fpk");
  await page.locator("#sources-open-history-input").setInputFiles(fpkPath);
  await expect(page.locator('[data-row="history"] .sources-row-value')).toHaveText("7 commits, 2026-01-05 to 2026-01-11");
  await goToLocalMap(page);
  // The Knowledge Center stood over the board. Closing it left the board as a place of its own, which Back and
  // Forward pass between the Knowledge Center and the map.
  await page.click("#history-back");
  await expectPlace(page, "world");
  await page.click("#history-back");
  await expectPlace(page, "sources");
  await page.click("#history-forward");
  await expectPlace(page, "world");
  await page.click("#history-forward");
  await expect(page.locator("#view-map.active")).toBeVisible();
  await page.getByRole("button", { name: "History", exact: true }).click();
  await page.locator(".history-track").press("Home");
  await expect(page.locator(".history-track")).toHaveAttribute("aria-valuenow", "0");
  await page.click("#share-view-btn");
  const code = await page.getByRole("textbox", { name: "Copy view code", exact: true }).inputValue();
  const [first] = await commitsOf(page, "/samples/history/");
  expect(readLink(code).when).toBe(first.id);
  await expect(page.getByLabel("Share link", { exact: true })).toHaveCount(0);
  expect(page.url()).toBe(published);
  const request = page.waitForRequest(next => next.isNavigationRequest());
  await page.reload();
  expect((await request).url()).toBe(published);
  await expectNothingAsked(watched);
});

test("a single-file HTML with embedded history.fpk opens on file:// with lazy base64 slicing, zero network requests, and zero CSP refusals", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const fpkPath = path.resolve(__dirname, "../../dist/explorer/samples/history/explorer-history.fpk");
  const historyBytes = new Uint8Array(fs.readFileSync(fpkPath));
  const opened = await openHistoryPack(memoryByteRangeSource(historyBytes));
  if (!opened.ok) throw new Error(opened.reason);
  const scanRes = await writeScan({
    head: { root: "", scanner: "test", leftOut: [] },
    files: [
      { codePath: "src/app/main.ts", archetype: "implementation", fileBytes: 420, entries: [{ reason: "program" }], authored: "", symbols: [{ name: "main", slug: "main", kind: "function", flags: [], documentation: [], references: [], sections: [] }], dependencies: [] },
      { codePath: "tests/main.test.ts", archetype: "test", fileBytes: 120, entries: [], authored: "", symbols: [], dependencies: [{ label: "../src/app/main", to: "src/app/main.ts", qualifiers: [] }] }
    ]
  });
  if (!scanRes.ok) throw new Error(scanRes.reason);
  const htmlPath = testInfo.outputPath("single-file-history.html");
  await buildScannerHtml({
    outputFile: htmlPath,
    readOnly: true,
    embedScan: {
      bytes: scanRes.value,
      meta: { folderName: "history-sample", scannedAt: "2026-01-11T10:00:00Z", source: "saved", readOnly: true }
    },
    embedHistory: { bytes: historyBytes, head: opened.value.head }
  });

  const offTheFile: string[] = [];
  page.on("request", request => {
    if (!/^(?:file|data|blob):/u.test(request.url())) offTheFile.push(request.url());
  });
  await page.addInitScript(() => {
    const refusals: string[] = [];
    (window as unknown as { __refusals: string[] }).__refusals = refusals;
    document.addEventListener("securitypolicyviolation", event => {
      refusals.push(`${event.effectiveDirective} ${event.blockedURI}`);
    }, true);
  });

  await page.goto(pathToFileURL(htmlPath).href);
  await expect(page.getByRole("button", { name: "History", exact: true })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "History", exact: true }).click();
  await expect(page.locator(".history-scrubber")).toBeVisible();
  await expect(page.locator(".history-track")).toHaveAttribute("aria-valuemax", "6");
  await page.locator(".history-track").focus();
  await page.keyboard.press("Home");
  await expect(page.locator(".history-track")).toHaveAttribute("aria-valuenow", "0");
  await expect(page.locator(".history-step-panel h2")).toHaveText(opened.value.commits[0].subject);
  expect(offTheFile, "requests off file://").toEqual([]);
  expect(await page.evaluate(() => [...(window as unknown as { __refusals: string[] }).__refusals]), "CSP refusals").toEqual([]);
});

const OPENED_AS_FILE = "The Explorer cannot load its data when opened as a file; serve its folder with a web server and open that address.";

test("a page opened as a file says where the map would be that it must be served, and asks nothing of any site", async ({ page }) => {
  // A page opened as a file sat at "Loading..." forever, its module script refused (the first-visit evaluation,
  // 2026-11-12); it now runs as a classic script and refuses in one sentence. Its own files are file: URLs, so the
  // watch here is any request that is not one, and the policy's refusals.
  const offTheFile: string[] = [];
  page.on("request", request => {
    if (!/^(?:file|data|blob):/u.test(request.url())) offTheFile.push(request.url());
  });
  await page.addInitScript(() => {
    const refusals: string[] = [];
    (window as unknown as { __refusals: string[] }).__refusals = refusals;
    document.addEventListener("securitypolicyviolation", event => {
      refusals.push(`${event.effectiveDirective} ${event.blockedURI}`);
    }, true);
  });
  await page.goto(pathToFileURL(path.resolve(__dirname, "../../dist/explorer/index.html")).href);
  await refusedInTheMainArea(page, OPENED_AS_FILE);
  await expect(page.locator("#stats-line")).toHaveText(`Error: ${OPENED_AS_FILE}`);
  expect(offTheFile, "requests off the file").toEqual([]);
  expect(await page.evaluate(() => [...(window as unknown as { __refusals: string[] }).__refusals]), "the policy's refusals").toEqual([]);
});

test("the page's policy refuses what code in the page might attempt", async ({ page }) => {
  const watched = await watch(page);
  await page.goto("/samples/history/");
  await started(page);
  await page.evaluate(() => {
    const image = document.createElement("img");
    image.src = "https://example.com/pixel.png";
    document.body.append(image);
    void fetch("https://example.com/data.json").catch(() => undefined);
    document.body.insertAdjacentHTML("beforeend", `<img src="./no-such-image.png" onerror="window.hostile = 'handler'">`);
    const script = document.createElement("script");
    script.textContent = "window.hostile = 'inline'";
    document.body.append(script);
  });
  await expect.poll(watched.refusals).toEqual(expect.arrayContaining([
    "img-src https://example.com/pixel.png",
    "connect-src https://example.com/data.json",
    "script-src-attr inline",
    "script-src-elem inline"
  ]));
  expect(watched.reached, "requests that reached the network").toEqual([]);
  expect(await page.evaluate(() => (window as unknown as { hostile?: string }).hostile)).toBeUndefined();
});
