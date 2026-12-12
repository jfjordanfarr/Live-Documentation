// Sample both directions through the split on every animation frame, including the two shared endpoint cards.
const { chromium } = require('playwright')
const { resolve } = require('node:path')
const { pathToFileURL } = require('node:url')
const { browserLaunchOptions } = require(resolve('tests/e2e/browser-launch.ts'))
const { writeFileSync } = require('node:fs')
const url = pathToFileURL(resolve(process.argv[2] || 'dist/Branches/Together.html')).href

async function run() {
  const browser = await chromium.launch(browserLaunchOptions())
  const rows = []
  try {
    for (const [width, height] of [[1440,900],[1280,800],[1080,800],[390,844]]) {
      const page = await browser.newPage({offline: true, viewport: {width, height}})
      await page.goto(url)
      await page.waitForSelector('.node-card')
      await page.waitForTimeout(1500)
      for (const leg of ['proxy','settings']) {
        await page.mouse.move(4, 4)
        await page.evaluate(() => {
          const get = e => {
            if (!e) return null
            const {x,y,width,height} = e.getBoundingClientRect()
            return [x,y,width,height]
          }
          const frames = window.positions = []
          const start = performance.now()
          const capture = () => {
            frames.push(['Gateway/Controllers/PaymentsController.cs','GatewaySettings.cs','HubProxy.cs','Web.config'].map(
              name => get(document.querySelector('.node-card[data-id$="' + name + '"]'))
            ).concat([get(document.querySelector('.choice'))]))
            if (performance.now() - start < 1200) requestAnimationFrame(capture)
          }
          capture()
        })
        await page.locator('.choice > button:last-child').click()
        await page.waitForTimeout(1300)
        const samples = await page.evaluate(() => window.positions)
        const subjects = samples[0].map((start,i) => {
          const boxes = samples.map(frame => frame[i]).filter(Boolean)
          const displacement = box => Math.hypot(box[0]-start[0],box[1]-start[1])
          return { start, end: boxes.at(-1), missing: samples.length-boxes.length,
            max: +Math.max(...boxes.map(displacement)).toFixed(2) }
        })
        const selected = await page.locator('.pathfind-path-hop.is-active-hop').innerText()
        console.log(width, leg, selected, samples.length, subjects.map(s=>s.max))
        rows.push({width,height,leg,selected,frames:samples.length,subjects})
      }
      await page.close()
    }
    if (process.argv[3]) writeFileSync(process.argv[3],JSON.stringify(rows,null,2)+'\n')
  } finally {
    await browser.close()
  }
}
run().catch(e=> {console.error(e);process.exitCode=1})
