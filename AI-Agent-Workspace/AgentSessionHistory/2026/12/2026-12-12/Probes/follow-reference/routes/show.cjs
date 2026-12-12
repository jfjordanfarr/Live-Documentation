// Reopen the three Rosetta questions from CLI-style links over the same sample graph as the browser.
const { chromium } = require("@playwright/test")
const root = process.cwd()
const { browserLaunchOptions } = require(root + "/tests/e2e/browser-launch.ts")
const { localMapStill } = require(root + "/tests/e2e/still-picture.ts")
const { snapshotOf, parseLinkArgs, addressOf } = require(root + "/scripts/live-documentation/link/address.ts")
const { normalizeLiveDocumentationConfig } = require(root + "/packages/engine/src/config/liveDocumentationConfig.ts")
const { graph } = require(root + "/dist/explorer/samples/rosetta/typescript/explorer-data.json")
const base = new URL("/samples/rosetta/typescript/", process.argv[2] || "http://127.0.0.1:8999")
const config = normalizeLiveDocumentationConfig({})
const cases = [
  ["run", "src/processor.ts#run", "src/types.ts#Entry"],
  ["summarize", "src/processor.ts#summarize", "src/types.ts#Entry"],
  ["whole", "src/processor.ts", "src/types.ts"]
]
async function show() {
  const browser = await chromium.launch(browserLaunchOptions())
  try {
    for (const [name, from, to] of cases) {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
      const state = snapshotOf(parseLinkArgs(["--pin", from, "--to", to]), graph, root, config)
      const url = addressOf(state, base.href)
      await page.goto(url)
      await page.waitForSelector("#pathfind-path .pathfind-path-hop")
      await localMapStill(page)
      console.log(name, url)
      console.log(await page.locator("#pathfind-status").innerText())
      console.log(await page.locator("#pathfind-path .pathfind-path-hop").evaluateAll(hops => hops.map(el => el.title)))
      await page.screenshot({ path: __dirname + "/" + name + ".jpg", quality: 90 })
      if (name === "run") {
        await page.locator("#pathfind-path .pathfind-path-hop").nth(1).click()
        await localMapStill(page)
        await page.waitForTimeout(650)
        await page.screenshot({ path: __dirname + "/inspect.jpg", quality: 90 })
      }
      await page.close()
    }
  } finally {
    await browser.close()
  }
}
show().catch(error => { console.error(error); process.exitCode = 1 })
