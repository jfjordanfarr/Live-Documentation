/** A saved page can carry a board and history. A bare scan opened in that page carries neither. */
import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { renderBoard } from "../../packages/engine/src/live-docs/board";
import { scannerDataBlocks } from "../../packages/explorer/src/shared/scannerBuilder";
import { memoryByteRangeSource, openHistoryPack } from "../../packages/stored-form/src/historyPack";
import { writeScan } from "../../packages/stored-form/src/storedForm";
import { SCANNER_HTML } from "./scanner-drop";
import { goToLocalMap, scanAction } from "./shell-nav";

test("the board, its book, sample attribution and history stay with the opening scan through Save Copy", async ({ page }, info) => {
  const scan = await writeScan({
    head: { root: "", scanner: "test", leftOut: [] },
    files: [
      {
        codePath: "examples/demo.ts", archetype: "implementation", entries: [], authored: "", dependencies: [],
        symbols: [{
          name: "demo", slug: "demo", kind: "function", flags: [], documentation: [], references: [], sections: [],
          openings: [{ name: "GET api/demo", kind: "route" }]
        }]
      },
      { codePath: "src/app/main.ts", archetype: "implementation", entries: [], authored: "", symbols: [], dependencies: [] }
    ]
  });
  if (!scan.ok) throw new Error(scan.reason);
  const bytes = fs.readFileSync(path.resolve(__dirname, "../../dist/explorer/samples/history/explorer-history.fpk"));
  const history = await openHistoryPack(memoryByteRangeSource(bytes));
  if (!history.ok) throw new Error(history.reason);
  const board = {
    path: "maps/board.md",
    // Make the change large enough to see even in the rounded estimate in Save Copy.
    text: renderBoard({
      title: "On this computer", layer: 3,
      authored: "### Purpose\nThe sample route belongs to the demonstration.".padEnd(250_000),
      things: [{ name: "app", from: "..", serves: [], holds: [] }],
      connections: [], legend: [], layout: []
    })
  };
  const filled = scannerDataBlocks({
    embedScan: { bytes: scan.value, meta: { folderName: "app", sampleRoots: ["examples"], board } },
    embedHistory: { bytes, head: history.value.head }
  });
  const file = info.outputPath("app.html");
  const blank = fs.readFileSync(SCANNER_HTML, "utf8");
  fs.writeFileSync(file, blank.replace(scannerDataBlocks({}).join("\n"), () => filled.join("\n")));
  const offPage: string[] = [];
  page.context().on("request", request => {
    if (!/^(?:file|data|blob):/u.test(request.url())) offPage.push(request.url());
  });
  const checkBoard = async (tab: Page): Promise<void> => {
    await expect(tab.locator("#view-world")).toHaveClass(/active/u);
    await expect(tab.locator('#world-root .w-piece[data-piece="app"]')).toBeVisible();
    await tab.locator('.w-label[data-piece="app"] .w-name').click();
    await expect(tab.locator(".world-evidence details.incidental summary")).toHaveText("In tests and samples · 1 opening");
    const book = tab.getByRole("button", { name: "Read On this computer" });
    await expect(book).toHaveAttribute("data-doc-path", "maps/board.md");
    await book.click();
    await expect(tab.getByText("The sample route belongs to the demonstration.")).toBeVisible();
    await goToLocalMap(tab, "app");
    await expect(tab.getByRole("button", { name: "History", exact: true })).toBeVisible();
  };
  const share = async (name: string): Promise<string> => {
    await (await scanAction(page, "#scanner-save-copy-btn")).click();
    const choice = page.locator("#scanner-save-share-html");
    const estimate = /~([\d.]+) MB/u.exec(await choice.innerText());
    const download = page.waitForEvent("download");
    await choice.click();
    const saved = info.outputPath(name);
    await (await download).saveAs(saved);
    expect(Number(estimate?.[1])).toBeCloseTo(fs.statSync(saved).size / 1024 ** 2, 1);
    await page.locator("#scanner-save-close").click();
    return saved;
  };

  await page.goto(pathToFileURL(file).href);
  await checkBoard(page);
  const copy = await page.context().newPage();
  await copy.goto(pathToFileURL(await share("copy.html")).href);
  await checkBoard(copy);
  await copy.close();

  await (await scanAction(page, "#scanner-new-scan-btn")).click();
  await page.setInputFiles("#scanner-fpk-input", {
    name: "app.fpk", mimeType: "application/octet-stream", buffer: Buffer.from(scan.value)
  });
  await expect(page.locator("#view-map")).toHaveClass(/active/u);
  await expect(page.getByRole("button", { name: "History", exact: true })).toBeHidden();
  const replacement = fs.readFileSync(await share("replacement.html"), "utf8");
  expect(replacement).not.toContain("maps/board.md");
  expect(replacement).not.toContain('id="live-docs-history"');
  expect(offPage).toEqual([]);
});
