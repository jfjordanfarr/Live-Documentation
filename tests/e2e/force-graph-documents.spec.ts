import { expect, test, type Page } from "@playwright/test";

import { buildDocCoverageMap } from "../../packages/explorer/src/client/graph-helpers";
import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { getDefaultTuning } from "../../packages/explorer/src/client/persistence/local-storage";
import { explorerGraphOf } from "../../packages/explorer/src/shared/graph";
import type { StaticExplorerData } from "../../packages/explorer/src/shared/staticExplorerData";
import { cameToRest, observeGraph, renderedLinks, renderedNodes } from "./force-graph-observation";

/**
 * A document a switch shows can be seen (2026-11-27). The owner, of `types.ts` with its Documented rim on: "no
 * combination of 'Display' checkboxes show me any document node". At one hop the seven documents it cites were drawn,
 * each the least sphere there is (a file with no symbols), dimmed as the frontier and unnamed, and nobody could find one
 * by eye; at zero hops, the default since that morning, none was drawn at all, since a shell holds files and never a
 * document. Now every document is one size, the folders' four units of volume, a document a switch shows is never dimmed
 * for standing at the last hop, and at zero hops each document one step from what was asked about stands as itself,
 * named at rest by the rule that names a lone file one step away there (the root's ruling of the same evening). At one
 * hop and beyond a document's name waits for Name At, as any file's past what was asked about.
 *
 * The expectation is the bundle's own: the documented files and their documents by the map the 2D cards read their
 * Documented mark from (`buildDocCoverageMap` over `relatedDocLinks`), each kind by its switch, and the sizes by the rule
 * written out again here. For every file asked about at zero hops and at one, every one of its documents under the
 * switches pressed is drawn, wired to it the way the citation runs, at the folders' size and as strong as the file asked
 * about. And with both switches off, no document is drawn whatever is asked about.
 */
test.use({ viewport: { width: 1440, height: 900 } });

const TYPES = "packages/explorer/src/client/types.ts";
const PALETTE = "packages/explorer/src/client/palette.ts";

/** A document's volume in the units a file's symbols are counted in: the folders' (`spatialNodeValue`). */
const DOCUMENT_VOLUME = 4;

interface Switches { showRelatedDocs: boolean; showCitingDocs: boolean }

async function settled(page: Page, label: string): Promise<void> {
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", /true|false/, { timeout: 60_000 });
  await cameToRest(page, { label, substeps: 6000, seconds: 60 });
  await expect(page.locator("#graph-svg")).not.toHaveAttribute("data-building", /./, { timeout: 30_000 });
}

/** Press a Display switch as a person does, and wait for the picture it makes. */
async function press(page: Page, id: "related-docs" | "citing-docs", on: boolean, label: string): Promise<void> {
  const box = page.locator(`#filter-toggle-${id}`);
  if (on) await box.check(); else await box.uncheck();
  await settled(page, label);
}

/** Each file's documents by the bundle, as `related:` ids, by which way the citation runs; and each file's public symbols. */
async function bundleFacts(page: Page) {
  const bundle = await (await page.request.get("/explorer-data.json")).json() as StaticExplorerData;
  const coverage = buildDocCoverageMap(bundle.relatedDocLinks);
  const symbols = new Map(explorerGraphOf(bundle.graph).nodes.map(node => [node.id, node.publicSymbols.length]));
  return {
    symbols,
    documents: (file: string, switches: Switches): Array<{ id: string; kind: "related-doc" | "cited-by" }> => (coverage.get(file) ?? [])
      .filter(entry => entry.direction === "cited-by" ? switches.showCitingDocs : switches.showRelatedDocs)
      .map(entry => ({ id: `related:${entry.path}`, kind: entry.direction === "cited-by" ? "cited-by" as const : "related-doc" as const }))
  };
}

/** Hold every document of each file asked about to the rule, and say how many were held. */
async function holdDocuments(page: Page, asked: readonly string[], switches: Switches, facts: Awaited<ReturnType<typeof bundleFacts>>, label: string): Promise<number> {
  const [spheres, wires] = await Promise.all([renderedNodes(page), renderedLinks(page)]);
  const byId = new Map(spheres.map(sphere => [sphere.id, sphere]));
  let held = 0;
  for (const file of asked) {
    const sphere = byId.get(file);
    expect(sphere, `${label}: ${file}, asked about, stands as a sphere of its own`).toBeDefined();
    const wanted = facts.documents(file, switches);
    expect(wanted.length, `${label}: ${file} is documented under these switches, by the bundle`).toBeGreaterThan(0);
    for (const document of wanted) {
      const drawn = byId.get(document.id);
      expect.soft(drawn, `${label}: ${document.id}, a document of ${file}, is drawn`).toBeDefined();
      if (!drawn) continue;
      held++;
      // The citation runs from the file to the document it cites, and from the document to the file it cites.
      const [source, target] = document.kind === "related-doc" ? [file, document.id] : [document.id, file];
      expect.soft(wires.some(wire => wire.kind === document.kind && wire.source === source && wire.target === target && wire.visible),
        `${label}: the ${document.kind} wire from ${source} to ${target} is drawn`).toBe(true);
      // Sizes stand in one ratio wherever the camera is: a file's volume is one more than its symbols (scale 1).
      const ratio = Math.cbrt(DOCUMENT_VOLUME / (1 + (facts.symbols.get(file) ?? 0)));
      expect.soft(drawn.radius / sphere!.radius, `${label}: ${document.id} is drawn at the folders' size, against ${file}'s`).toBeCloseTo(ratio, 2);
      expect.soft(drawn.opacity, `${label}: ${document.id} is as strong as ${file}, asked about`).toBeGreaterThanOrEqual(sphere!.opacity - 0.01);
    }
  }
  return held;
}

/**
 * Hold the documents' names to the rule, the pointer away from the picture: at zero hops every document drawn inside the
 * frame is a name at rest, standing wherever the placing finds it room, and at least one does; at one hop a document whose
 * sphere draws under Name At carries no name. Says how many stood.
 */
async function holdDocumentNames(page: Page, hops: number, label: string): Promise<void> {
  const frame = (await page.locator("#graph-svg canvas").boundingBox())!;
  const read = (): Promise<Array<{ id: string; shown: boolean }>> => page.evaluate(() => [...document.querySelectorAll<HTMLElement>("#graph-svg .force-graph-label")]
    .filter(name => (name.dataset.nodeId ?? "").startsWith("related:")).map(name => ({ id: name.dataset.nodeId!, shown: !name.hidden })));
  // Names are placed on the frames after the picture comes to rest.
  if (hops === 0) await expect.poll(async () => (await read()).filter(name => name.shown).length, { message: `${label}: a document's name stands at rest` }).toBeGreaterThan(0);
  const drawn = (await renderedNodes(page)).filter(node => node.id.startsWith("related:"));
  const names = await read();
  const shown = new Set(names.filter(name => name.shown).map(name => name.id)), candidates = new Set(names.map(name => name.id));
  console.log(`${label}, ${hops} hops: ${shown.size} of ${drawn.length} documents named at rest`);
  if (hops === 0) {
    for (const document of drawn.filter(node => node.x > frame.x && node.x < frame.x + frame.width && node.y > frame.y && node.y < frame.y + frame.height)) {
      expect.soft(candidates.has(document.id), `${label}: ${document.id}, one step away at zero hops, is named at rest where its name finds room`).toBe(true);
    }
    expect(shown.size, `${label}: at zero hops the documents' names stand at rest`).toBeGreaterThan(0);
  } else {
    const nameAt = getDefaultTuning().forceGraph.nameAt;
    // A sphere drawn under Name At on screen is under it unresisted too: the zoom's resistance only enlarges a far picture's spheres.
    for (const document of drawn.filter(node => node.screenRadius < nameAt)) {
      expect.soft(shown.has(document.id), `${label}: ${document.id}, ${document.screenRadius.toFixed(1)} px, waits for Name At at one hop`).toBe(false);
    }
  }
}

const documentIds = async (page: Page): Promise<string[]> => (await renderedNodes(page)).map(sphere => sphere.id).filter(id => id.startsWith("related:"));
const documentWires = async (page: Page): Promise<number> => (await renderedLinks(page)).filter(wire => wire.kind === "related-doc" || wire.kind === "cited-by").length;

for (const [hops, groupWrappers] of [[0, "skin"], [1, "off"]] as const) {
  test(`at ${hops} ${hops === 1 ? "hop" : "hops"} (${groupWrappers}), each document switch draws every document of what was asked about, at the folders' size and full strength, ${hops === 0 ? "named at rest" : "named by Name At"}; with both off, none`, async ({ page }) => {
    test.setTimeout(240_000);
    await observeGraph(page);
    const facts = await bundleFacts(page);
    // types.ts is the subject and pinned; palette.ts is pinned beside it. Both cite documents and are cited by some.
    await page.goto(`/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "flow", selectedNodeId: TYPES,
      layout: { forceGraph: { groupWrappers } }, filters: { showTests: true, showAssets: false, showRelatedDocs: false, showCitingDocs: false },
      pinSet: { entries: [{ nodeId: TYPES, symbol: "*" }, { nodeId: PALETTE, symbol: "*" }] } })}`);
    await settled(page, `types.ts and palette.ts at ${hops} hops, no document switch`);
    const asked = [TYPES, PALETTE];
    expect(await documentIds(page), "with both switches off, no document is drawn").toEqual([]);
    expect(await documentWires(page), "nor any wire to one").toBe(0);

    await press(page, "related-docs", true, "Show Related Docs on");
    expect(await holdDocuments(page, asked, { showRelatedDocs: true, showCitingDocs: false }, facts, "Show Related Docs")).toBeGreaterThan(0);
    await holdDocumentNames(page, hops, "Show Related Docs");
    expect((await renderedLinks(page)).some(wire => wire.kind === "cited-by"), "the citing documents' wires wait for their own switch").toBe(false);
    // The key says the documents' size rule while a document is drawn.
    await expect(page.locator("#spatial-legend .legend-row").filter({ hasText: /^Symbols$/ })).toHaveAttribute("title", /Documents are all one size\./);

    await press(page, "citing-docs", true, "both document switches on");
    expect(await holdDocuments(page, asked, { showRelatedDocs: true, showCitingDocs: true }, facts, "both switches")).toBeGreaterThan(0);

    await press(page, "related-docs", false, "Show Citing Docs alone");
    expect(await holdDocuments(page, asked, { showRelatedDocs: false, showCitingDocs: true }, facts, "Show Citing Docs")).toBeGreaterThan(0);
    await holdDocumentNames(page, hops, "Show Citing Docs");
    expect((await renderedLinks(page)).some(wire => wire.kind === "related-doc"), "the cited documents' wires wait for their own switch").toBe(false);

    await press(page, "citing-docs", false, "both switches off again");
    expect(await documentIds(page), "with both switches off again, no document is drawn").toEqual([]);
    expect(await documentWires(page)).toBe(0);
  });
}
