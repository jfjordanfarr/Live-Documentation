import { expect, test, type Page } from "@playwright/test";

import { buildDocCoverageMap, isDocumentArchetypeLike, resolveLinkEndpoint } from "../../packages/explorer/src/client/graph-helpers";
import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { getDefaultTuning } from "../../packages/explorer/src/client/persistence/local-storage";
import { nodeScaleReferenceOf, nodeScaleValue } from "../../packages/explorer/src/client/views/forceGraphNodeScale";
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

interface Switches { showDocs: boolean }

async function settled(page: Page, label: string): Promise<void> {
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", /true|false/, { timeout: 60_000 });
  await cameToRest(page, { label, substeps: 6000, seconds: 60 });
  await expect(page.locator("#graph-svg")).not.toHaveAttribute("data-building", /./, { timeout: 30_000 });
}

/** Press the Show Docs switch as a person does, and wait for the picture it makes. */
async function pressDocs(page: Page, on: boolean, label: string): Promise<void> {
  const box = page.locator("#filter-toggle-docs");
  if (on) await box.check(); else await box.uncheck();
  await settled(page, label);
}

/** Each file's documents by the bundle, using canonical workspace ids for first-class documents and `related:` only for legacy un-scanned docs. */
async function bundleFacts(page: Page) {
  const bundle = await (await page.request.get("/explorer-data.json")).json() as StaticExplorerData;
  const graph = explorerGraphOf(bundle.graph);
  const scaleRef = nodeScaleReferenceOf(graph.nodes);
  const nodes = new Map(graph.nodes.map(node => [node.id, node]));
  const coverage = buildDocCoverageMap(graph, resolveLinkEndpoint, nodes, bundle.relatedDocLinks);
  const isDocId = (id: string): boolean => id.startsWith("related:") || isDocumentArchetypeLike(nodes.get(id)?.archetype);
  return {
    scaleRef,
    nodes,
    isDocId,
    documents: (file: string, switches: Switches): Array<{ id: string; kind: "related-doc" | "cited-by" }> => switches.showDocs
      ? (coverage.get(file) ?? []).map(entry => ({
          id: nodes.has(entry.path) ? entry.path : `related:${entry.path}`,
          kind: entry.direction === "cited-by" ? "cited-by" as const : "related-doc" as const
        }))
      : []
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
      // Sizes stand in one ratio wherever the camera is: a document keeps the folders' constant volume against the file's canonical volume.
      const fileNode = facts.nodes.get(file);
      const fileVolume = fileNode ? nodeScaleValue(fileNode, getDefaultTuning().forceGraph, facts.scaleRef) : 1;
      const ratio = Math.cbrt(DOCUMENT_VOLUME / fileVolume);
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
async function holdDocumentNames(page: Page, hops: number, isDocId: (id: string) => boolean, label: string): Promise<void> {
  const frame = (await page.locator("#graph-svg canvas").boundingBox())!;
  const read = async (): Promise<Array<{ id: string; shown: boolean }>> => {
    const all = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("#graph-svg .force-graph-label")]
      .filter(name => Boolean(name.dataset.nodeId)).map(name => ({ id: name.dataset.nodeId!, shown: !name.hidden })));
    return all.filter(entry => isDocId(entry.id));
  };
  // Names are placed on the frames after the picture comes to rest.
  if (hops === 0) await expect.poll(async () => (await read()).filter(name => name.shown).length, { message: `${label}: a document's name stands at rest` }).toBeGreaterThan(0);
  const drawn = (await renderedNodes(page)).filter(node => isDocId(node.id));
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

const documentIds = async (page: Page, isDocId: (id: string) => boolean): Promise<string[]> =>
  (await renderedNodes(page)).map(sphere => sphere.id).filter(isDocId);
const documentWires = async (page: Page): Promise<number> => (await renderedLinks(page)).filter(wire => wire.kind === "related-doc" || wire.kind === "cited-by").length;

for (const [hops, groupWrappers] of [[0, "skin"], [1, "off"]] as const) {
  test(`at ${hops} ${hops === 1 ? "hop" : "hops"} (${groupWrappers}), Show Docs draws every cited and citing document of what was asked about, at the folders' size and full strength, ${hops === 0 ? "named at rest" : "named by Name At"}; with it off, none`, async ({ page }) => {
    test.setTimeout(240_000);
    await observeGraph(page);
    const facts = await bundleFacts(page);
    // types.ts is the subject and pinned; palette.ts is pinned beside it. Both cite documents and are cited by some.
    await page.goto(`/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "flow", selectedNodeId: TYPES,
      layout: { forceGraph: { groupWrappers } }, filters: { showCode: true, showTests: true, showAssets: false, showDocs: false, showUnsupported: true },
      pinSet: { entries: [{ nodeId: TYPES, symbol: "*" }, { nodeId: PALETTE, symbol: "*" }] } })}`);
    await settled(page, `types.ts and palette.ts at ${hops} hops, Show Docs off`);
    const asked = [TYPES, PALETTE];
    expect(await documentIds(page, facts.isDocId), "with Show Docs off, no document is drawn").toEqual([]);
    expect(await documentWires(page), "nor any wire to one").toBe(0);

    await pressDocs(page, true, "Show Docs on");
    expect(await holdDocuments(page, asked, { showDocs: true }, facts, "Show Docs")).toBeGreaterThan(0);
    await holdDocumentNames(page, hops, facts.isDocId, "Show Docs");
    const links = await renderedLinks(page);
    expect(links.some(wire => wire.kind === "related-doc"), "related-doc wires are drawn").toBe(true);
    expect(links.some(wire => wire.kind === "cited-by"), "cited-by wires are drawn").toBe(true);
    // The key says the documents' size rule while a document is drawn.
    await expect(page.locator("#spatial-legend .legend-row").filter({ hasText: /^Symbols$/ })).toHaveAttribute("title", /Documents are all one size\./);

    await pressDocs(page, false, "Show Docs off again");
    expect(await documentIds(page, facts.isDocId), "with Show Docs off again, no document is drawn").toEqual([]);
    expect(await documentWires(page)).toBe(0);
  });
}
