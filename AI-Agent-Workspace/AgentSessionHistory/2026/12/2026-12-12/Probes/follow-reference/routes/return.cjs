// A route that leaves the starting file and comes back to a different row. Scan before taking the browser lane.
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const root = process.cwd()
const { browserLaunchOptions } = require(root + "/tests/e2e/browser-launch.ts")
const { localMapStill } = require(root + "/tests/e2e/still-picture.ts")
const { currentSnapshot } = require(root + "/tests/e2e/search-bar.ts")
const { readLiveDocGraph } = require(root + "/packages/engine/src/live-docs/graphFiles.ts")
const { normalizeLiveDocumentationConfig } = require(root + "/packages/engine/src/config/liveDocumentationConfig.ts")
const workspaceRoot = path.resolve(process.argv[3])
const config = normalizeLiveDocumentationConfig({})
const fixture = { workspaceRoot, config }
async function scan() {
  const { generateLiveDocs } = require(root + "/packages/generator/src/generator.ts")
  fs.writeFileSync(path.join(workspaceRoot, "orders.ts"), [
    'import { Receipt } from "./receipts";',
    'export interface Order { id: number }',
    'export function issue(): Receipt { return { id: 1, paid: true }; }'
  ].join("\n"), { flag: "wx" })
  fs.writeFileSync(path.join(workspaceRoot, "receipts.ts"), [
    'import { Order } from "./orders";',
    'export interface Receipt extends Order { paid: boolean }'
  ].join("\n"), { flag: "wx" })
  await generateLiveDocs(fixture)
  const {files} = await readLiveDocGraph(fixture)
  console.log(files["orders.ts"].edges, files["receipts.ts"].edges)
}
async function look() {
  const { chromium } = require("@playwright/test")
  const graph = await readLiveDocGraph(fixture)
  const browser = await chromium.launch(browserLaunchOptions())
  try {
    for (const [from, to] of [["issue", "Order"], ["Order", "issue"]]) {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
      await page.route("**/explorer-data.json", async route => {
        const response = await route.fetch()
        const data = await response.json()
        await route.fulfill({response, json: {...data, graph}})
      })
      await page.goto(new URL("/samples/rosetta/typescript/?view=local&node=orders.ts", process.argv[4] || "http://127.0.0.1:8999").href)
      await localMapStill(page)
      await page.locator("#search-subject").fill(from)
      const starts = page.locator("#search-subject-results .search-row")
      const at = await starts.evaluateAll((rows, wanted) => rows.findIndex(row => row.querySelector(".search-row-name")?.textContent === wanted), from)
      assert.ok(at >= 0)
      for (let n = 0; n < at; n++) await page.keyboard.press("ArrowDown")
      await page.keyboard.press("Enter")
      await localMapStill(page)
      await page.locator("#search-destination").fill("orders.ts")
      const ends = page.locator("#search-destination-results .search-row")
      const labels = await ends.locator(".search-row-name").allTextContents()
      console.log("From", from, "choices", labels)
      assert.deepEqual(labels, [to])
      await page.keyboard.press("ArrowDown")
      await page.keyboard.press("Enter")
      await page.locator("#pathfind-path .pathfind-path-hop").first().waitFor()
      await localMapStill(page)
      const steps = await page.locator("#pathfind-path .pathfind-path-hop-symbol").allTextContents()
      console.log(from, steps, await page.locator("#pathfind-status").innerText())
      assert.deepEqual(steps, [from, "Receipt", to])
      assert.deepEqual(currentSnapshot(page).destination, {kind: "file", nodeId: "orders.ts", symbol: to})
      await page.screenshot({path: __dirname + "/return-" + from + ".jpg", quality: 90})
      await page.close()
    }
  } finally {
    await browser.close()
  }
}
;(process.argv[2] === "scan" ? scan() : look()).catch(error => { console.error(error); process.exitCode = 1 })
