/**
 * A map somebody was sent answers the same questions at the command line as the scan it was made from: one folder's
 * map and its `.fpk` give one graph, and a map of several folders gives the joined graph that its page shows.
 */
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { buildScannerHtml } from "../../packages/explorer/src/shared/scannerBuilder";
import { generateLiveDocs } from "../../packages/generator/src/generator";
import { readCommandScan, readStoredFormFile, readStoredFormGraph } from "./storedFormCli";

let folder = "";
const at = (name: string): string => path.join(folder, name);

async function scanned(name: string, files: Record<string, string>): Promise<Uint8Array> {
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(at(`${name}/${file}`)), { recursive: true });
    fs.writeFileSync(at(`${name}/${file}`), text);
  }
  await generateLiveDocs({ workspaceRoot: at(name), logger: { info: () => undefined, warn: () => undefined, error: (message) => { throw new Error(message); } } });
  return new Uint8Array(fs.readFileSync(at(`${name}/.live-documentation/scan.fpk`)));
}

beforeAll(async () => {
  folder = fs.mkdtempSync(path.join(os.tmpdir(), "stored-form-cli-"));
  const shop = await scanned("shop", { "src/app.ts": "import { price } from './price';\nexport const total = price(2);\n", "src/price.ts": "export const price = (n: number): number => n * 3;\n" });
  const desk = await scanned("desk", { "main.ts": "export const main = 1;\n" });
  await buildScannerHtml({ outputFile: at("one.html"), embedScan: { bytes: shop, meta: { folderName: "shop" } } });
  await buildScannerHtml({ outputFile: at("two.html"), embedScans: { scans: [{ folderName: "shop", bytes: shop }, { folderName: "desk", bytes: desk }], meta: {} } });
  await buildScannerHtml({ outputFile: at("blank.html") });
}, 120_000);

afterAll(() => {
  fs.rmSync(folder, { recursive: true, force: true });
});

describe("a saved map at the command line", () => {
  it("gives the graph and the tag of the scan it holds", async () => {
    const scan = await readStoredFormGraph(at("shop/.live-documentation/scan.fpk"));
    const page = await readStoredFormGraph(at("one.html"));
    expect(Object.keys(scan.graph.files).sort()).toEqual(["src/app.ts", "src/price.ts"]);
    expect(page).toEqual(scan);
    const { rawBytes } = await readCommandScan({ fromStoredForm: at("one.html") });
    expect(Buffer.from(rawBytes).equals(fs.readFileSync(at("shop/.live-documentation/scan.fpk")))).toBe(true);
  });

  it("reads several folders together, each under its name, and says so to a command that reads one scan", async () => {
    const { graph, scanHash } = await readStoredFormGraph(at("two.html"));
    expect(Object.keys(graph.files).sort()).toEqual(["desk/main.ts", "shop/src/app.ts", "shop/src/price.ts"]);
    expect(graph.files["shop/src/app.ts"].outbound).toEqual(["shop/src/price.ts"]);
    expect(scanHash).toBeTruthy();
    await expect(readCommandScan({ fromStoredForm: at("two.html") })).rejects.toThrow("holds the scans of 2 folders (shop, desk), and this command reads one scan");
  });

  it("refuses a page with no scan, one whose scan was changed, and one whose folders and scans differ in number", async () => {
    await expect(readStoredFormGraph(at("blank.html"))).rejects.toThrow("is a page that holds no scan");
    const page = fs.readFileSync(at("one.html"), "utf8");
    const start = page.indexOf('<script id="live-docs-stored-scan" type="application/octet-stream">') + 200;
    fs.writeFileSync(at("changed.html"), page.slice(0, start) + (page[start] === "A" ? "B" : "A") + page.slice(start + 1));
    await expect(readStoredFormGraph(at("changed.html"))).rejects.toThrow("cannot read stored form at");
    fs.writeFileSync(at("fewer.html"), fs.readFileSync(at("two.html"), "utf8").replace('"folders":["shop","desk"]', '"folders":["shop"]'));
    await expect(readStoredFormGraph(at("fewer.html"))).rejects.toThrow("names 1 folders and holds 2 scans");
    // `pack` writes a page of its own, so it takes scan files: a page's board and history would be lost without a word.
    await expect(readStoredFormFile(at("one.html"))).rejects.toThrow("cannot read stored form at");
  });
});
