// Compare what the Explorer actually puts on Portal's wall, including unnamed arrivals.
const { resolve, join } = require('node:path')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright')
const { browserLaunchOptions } = require(resolve('tests/e2e/browser-launch.ts'))
const fs = require('node:fs')
const out = resolve(process.argv[2])
;(async () => {
  const browser = await chromium.launch(browserLaunchOptions())
  const errors = []
  try {
    console.log('case\twall marks for offers\twall marks for uses\tclient wires\toffer labels')
    for (const line of fs.readFileSync(join(out,'board.tsv'),'utf8').trim().split('\n').slice(1)) {
      const key = line.split('\t')[0]
      const page = await browser.newPage({offline:true, viewport:{width:1366,height:768}})
      page.on('pageerror', error => errors.push(error.message))
      await page.goto(pathToFileURL(join(out,key+'.html')).href+'?view=world')
      await page.waitForFunction(() => window.__worldMap?.ready)
      await page.evaluate(() => {
        const map = window.__worldMap
        map.instant(true)
        map.pin('piece', 'portal')
      })
      await page.waitForSelector('#view-world .w-door-group')
      await page.evaluate(() => document.fonts.ready)
      const doors = await page.locator('#view-world .w-door-group[data-piece=portal]').evaluateAll(nodes => nodes.filter(node => node.getClientRects().length).map(node => node.dataset.door))
      const offers = doors.filter(d => d.startsWith('offers:portal:'))
      const wires = await page.evaluate(() => window.__worldMap.roads().filter(id => id.startsWith('client>portal:')))
      console.log([key,offers.length,doors.filter(d=>d.startsWith('uses:')).length,wires.length,offers.map(k=>k.slice(14)).join(' | ')||'-'].join('\t'))
      await page.screenshot({path:join(out,key+'.jpg'),quality:88})
      await page.close()
    }
    if (errors.length) throw Error(errors.join('; '))
  } finally { await browser.close() }
})()
