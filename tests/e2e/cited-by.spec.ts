import { expect, test } from "@playwright/test";

import { isDocumentArchetypeLike } from "../../packages/explorer/src/client/graph-helpers";
import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { observeGraph, renderedLinks, renderedNodes } from "./force-graph-observation";
import { currentSnapshot } from "./search-bar";

/**
 * First-class Markdown documents and any legacy `Cited By` / `related:` documents:
 * the 3D Local Map draws them under unified Show Docs, from the citing document to the cited file
 * (`kind === "cited-by"`) without synthesizing duplicate `related:` nodes for scanned documents,
 * and the reader lists citing documents under `Cited By` on the file and opens full Markdown prose.
 * Each expectation is computed from `explorer-data.json`.
 */

interface Bundle {
  graph: {
    files: Record<
      string,
      {
        docPath: string;
        archetype?: string;
        inbound?: string[];
        outbound?: string[];
        citedBy?: Array<{ label: string; link: string }>;
      }
    >;
  };
  bundledMarkdown?: Record<string, string>;
  relatedDocLinks?: Array<{ sourceId: string; targetPath: string; direction: "cites" | "cited-by" }>;
}

test.use({ viewport: { width: 1400, height: 900 } });

const bundleOf = async (page: import("@playwright/test").Page): Promise<Bundle> => (await page.request.get("/explorer-data.json")).json() as Promise<Bundle>;

test("the 3D picture draws both citing and related documents under unified Show Docs, from document to file for citations", async ({ page }) => {
  const bundle = await bundleOf(page);
  const files = bundle.graph.files;
  const isDocId = (id: string): boolean => id.startsWith("related:") || isDocumentArchetypeLike(files[id]?.archetype);
  const firstClassDocs = Object.keys(files).filter(id => isDocumentArchetypeLike(files[id]?.archetype));
  expect(firstClassDocs.length, "this repository's Markdown docs are first-class document nodes").toBeGreaterThan(0);

  const liveDocs = new Set(Object.values(files).map(file => file.docPath.replace(/\\/g, "/")));
  const validLegacyLinks = (bundle.relatedDocLinks ?? []).filter(link => {
    if (!link.sourceId || !link.targetPath) return false;
    if (liveDocs.has(link.targetPath.replace(/\\/g, "/"))) return false;
    if (link.sourceId.startsWith("related:")) return !liveDocs.has(link.sourceId.slice(8).replace(/\\/g, "/"));
    return files[link.sourceId] !== undefined;
  });
  const legacySyntheticDocs = validLegacyLinks
    .flatMap(link => link.sourceId.startsWith("related:") ? [link.sourceId.slice(8), link.targetPath] : [link.targetPath])
    .filter(docPath => !Object.hasOwn(files, docPath))
    .map(docPath => `related:${docPath}`);

  await observeGraph(page);
  // The root opened: every file asked about, and all 5 Display switches default ON (Show Docs checked).
  await page.goto(`/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", perspective: "3d", openDirectories: new Set([""]) })}`);
  await page.locator("#view-graph.active canvas").waitFor();
  await expect(page.locator("#filter-toggle-docs")).toBeChecked();
  const documents = async (): Promise<string[]> => (await renderedNodes(page)).map(node => node.id).filter(isDocId).sort();
  const expected = [...new Set([...firstClassDocs, ...legacySyntheticDocs])].sort();
  await expect.poll(documents, { timeout: 30_000 }).toEqual(expected);

  // Zero duplicate `related:` nodes for scanned first-class documents.
  const rendered = await renderedNodes(page);
  for (const docId of firstClassDocs) {
    expect(rendered.some(node => node.id === `related:${docId}`), `no duplicate related: node for ${docId}`).toBe(false);
  }

  const links = await renderedLinks(page);
  const drawn = links.filter(link => link.kind === "cited-by");
  expect(drawn.length, "this repository's files are cited by its design documents").toBeGreaterThan(0);
  expect(
    drawn.every(link => isDocId(link.source) && files[link.target] !== undefined && !isDocumentArchetypeLike(files[link.target]?.archetype)),
    "a citation is drawn from the document to the non-document file"
  ).toBe(true);

  // The filter rides the address, and unchecking it takes every document away.
  expect(currentSnapshot(page).filters.showDocs).toBe(true);
  await page.locator("#filter-toggle-docs").uncheck();
  await expect.poll(documents, { timeout: 30_000 }).toEqual([]);
  expect(currentSnapshot(page).filters.showDocs).toBe(false);
});

test("the reader lists the documents that cite a file and opens full Markdown prose for a citing document", async ({ page }) => {
  const bundle = await bundleOf(page);
  const files = bundle.graph.files;
  const carried = (docPath: string): boolean => !!bundle.bundledMarkdown && Object.hasOwn(bundle.bundledMarkdown, docPath);
  const file = Object.keys(files).find(key => {
    const entry = files[key];
    if (isDocumentArchetypeLike(entry.archetype)) return false;
    return (entry.inbound ?? []).some(docId => isDocumentArchetypeLike(files[docId]?.archetype) && carried(docId));
  });
  expect(file, "a cited code file whose first-class citing document is bundled").toBeDefined();
  const document = (files[file!].inbound ?? []).find(docId => isDocumentArchetypeLike(files[docId]?.archetype) && carried(docId))!;
  await page.goto(`/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", selectedNodeId: file!, inspection: { kind: "file", nodeId: file! } })}`);
  const panel = page.locator("#detail-panel");
  // The citing document appears under Cited By, not under Dependents.
  const section = panel.locator(".detail-section").filter({ has: page.locator(".detail-label", { hasText: "Cited By" }) });
  await expect(section).toHaveCount(1);
  const dependentsSection = panel.locator(".detail-section").filter({ has: page.locator(".detail-label", { hasText: "Dependents" }) });
  if (await dependentsSection.count()) {
    await expect(dependentsSection.locator(`a.node-link[data-node-id="${document}"]`)).toHaveCount(0);
  }
  const link = section.locator(`a.node-link[data-node-id="${document}"]`);
  await expect(link).toHaveText(document);
  await link.click();
  await expect.poll(() => currentSnapshot(page).inspection).toEqual({ kind: "file", nodeId: document });
  await expect(panel).toContainText(document.slice(document.lastIndexOf("/") + 1));
  await expect(panel.locator('[data-reader-section="document"]')).toHaveCount(1);
});
