// Pan the saved second step across the point where the name first fits centred over Web.config.
const { chromium } = require("@playwright/test")
const { writeFileSync } = require("node:fs")
const { compressToEncodedURIComponent } = require("lz-string")
const root = process.cwd()
const { observeGraph, renderedNodes } = require(root + "/tests/e2e/force-graph-observation.ts")
const { localMapStill } = require(root + "/tests/e2e/still-picture.ts")
const { textBoxes, overlapsAmong, truncations, describeFaults } = require(root + "/tests/e2e/design-audit.ts")
const { browserLaunchOptions } = require(root + "/tests/e2e/browser-launch.ts")
const place = {"v":3,"o":["[\"pin\",\"Gateway/Web.config\",\"*\"]"],"y":"structure","z":"flow","n":"Gateway/Web.config","p":[{"n":"Gateway/Web.config","s":"*"}],"x":{"n":"Hub/App.config","s":"net.tcp://hub.onprem.example:8731/PaymentHub"},"ref":"[\"Gateway/Web.config\",\"Hub/App.config\",null,\"symbol-nettcphubonpremexample8731paymenthub\",\"configuration\",\"import\",\"App.net.tcp://hub.onprem.example:8731/PaymentHub\",null,false]","j":{"i":1,"n":"Hub/App.config","s":"net.tcp://hub.onprem.example:8731/PaymentHub"},"wm":{"p":{"k":"road","i":"gateway>hub:net.tcp://hub.onprem.example:8731/PaymentHub:configuration"},"l":"flow"}}
const url = new URL("/samples/estate/?s=" + compressToEncodedURIComponent(JSON.stringify(place)), process.argv[2] || "http://127.0.0.1:8999")
const output = process.argv[3] || __dirname

async function show() {
  const browser = await chromium.launch(browserLaunchOptions())
  try {
    const names = ".force-graph-label:not([hidden]), .force-graph-focus:not([hidden])"
    async function audit(page, key) {
      const labels = await textBoxes(page, [names])
      console.log(key, labels.length, describeFaults(overlapsAmong(labels), await truncations(page, [names])))
    }
    async function profile(width) {
      const page = await browser.newPage({ viewport: { width, height: 800 } })
      // The audit's serialized callbacks use tsx's helper from outside the browser.
      await page.addInitScript({ content: "globalThis.__name = value => value;" })
      return page
    }
    async function open(width) {
      const page = await profile(width)
      await observeGraph(page)
      await page.goto(url.href)
      await page.waitForSelector("#pathfind-path .pathfind-path-hop.is-active-hop")
      await localMapStill(page)
      await page.getByRole("button", { name: "3D", exact: true }).click()
      await page.locator("#graph-svg[aria-busy=false] canvas").waitFor()
      await page.waitForTimeout(1500)
      await audit(page, width)
      return page
    }
    for (const width of [360, 390]) {
      const suffix = width === 360 ? "360" : ""
      const page = await open(width)
      const bounds = await page.locator("#graph-svg canvas").boundingBox()
      const save = name => page.screenshot({ path: output + "/" + name + suffix + ".jpg", quality: 90 })
      const measures = []
      const point = n => [n.x - bounds.x, n.y - bounds.y].map(q => +q.toFixed(2))
      async function sample() {
        const nodes = await renderedNodes(page)
        const labels = await page.locator(names).evaluateAll(items =>
          items.map(el => ({ id: el.dataset.nodeId, x: el.getBoundingClientRect().x, y: el.getBoundingClientRect().y })))
        const read = id => {
          const box = labels.find(n => n.id === id)
          return { sphere: point(nodes.find(n => n.id === id)), name: box && point(box) }
        }
        measures.push({ web: read(place.n), app: read(place.x.n), names: labels.length })
      }
      await sample()
      await save("edge")
      await page.mouse.move(210, 585)
      await page.mouse.down({ button: "right" })
      let near = true
      for (const end of [250, 210]) {
        const step = end === 250 ? 1 : -1
        for (let x = end - 39 * step; x !== end + step; x += step) {
          await page.mouse.move(x, 585)
          await page.evaluate(() => new Promise(requestAnimationFrame))
          await sample()
          const atEdge = measures.at(-1).web.sphere[0] < 56
          if (atEdge !== near && !process.env.SKIP_PICTURES) await save(near ? "cross-in" : "cross-out")
          near = atEdge
        }
        await page.waitForTimeout(500)
        await sample()
        if (step === 1) await save("inward")
      }
      await page.mouse.up({ button: "right" })
      await page.waitForTimeout(500)
      await sample()
      await save("back")
      writeFileSync(output + "/edge" + suffix + ".jsonl", measures.map(m => JSON.stringify(m)).join("\n") + "\n")
      const gaps = measures.flatMap(m => m.web.name ? [m.web.name[0] - Math.max(8, m.web.sphere[0] - 48)] : [])
      console.log({ width, samples: measures.length, both: measures.filter(m => m.web.name && m.app.name).length,
        counts: [...new Set(measures.map(m => m.names))], x: [Math.min(...measures.map(m => m.web.sphere[0])), Math.max(...measures.map(m => m.web.sphere[0]))],
        maxError: Math.max(...gaps.map(Math.abs)), y: [...new Set(measures.map(m => m.web.name?.[1]))] })
      await page.close()
    }
    for (const width of [320, 400, 440, 800]) {
      const cold = await open(width)
      console.log(width, await cold.locator(names).evaluateAll(items => items.map(el => el.dataset.nodeId)))
      if (!process.env.SKIP_PICTURES) await cold.screenshot({ path: output + "/" + width + ".jpg", quality: 90 })
      await cold.close()
    }
    const repo = await profile(1280)
    await repo.goto(new URL("/?view=local&mode=3d&node=packages/explorer/src/client/views/forceGraphLabels.ts", url).href)
    await repo.locator("#graph-svg[aria-busy=false] canvas").waitFor()
    await repo.waitForTimeout(1500)
    await audit(repo, "repository")
    if (!process.env.SKIP_PICTURES) await repo.screenshot({ path: output + "/repo.jpg", quality: 90 })
  } finally {
    await browser.close()
  }
}
show().catch(error => { console.error(error); process.exitCode = 1 })
