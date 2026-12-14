// Exercise the distributed links from disk in new contexts. Compare the selections, including on a touch viewport.
const {join,resolve} = require('node:path')
const {pathToFileURL} = require('node:url')
const {chromium} = require('playwright')
const {browserLaunchOptions} = require(resolve('tests/e2e/browser-launch.ts'))
const assert = require('node:assert/strict')
const root=pathToFileURL(resolve(process.argv[2],'Start.html')).href
;(async () => {
  const browser=await chromium.launch(browserLaunchOptions())
  try {
    for(const width of [1366,390,320]) {
      const page=await browser.newPage({viewport:{width,height:width===1366?768:844},offline:true,hasTouch:width<500})
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      await page.goto(root)
      const links=page.locator('a')
      assert.equal(await links.count(),8)
      assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
      await page.screenshot({path:join(process.argv[3],'pack-'+width+'.jpg'),quality:88,fullPage:true})
      for(let i=0;i<8;i++){
        if(width<500) await links.nth(i).tap()
        else await links.nth(i).click()
        await page.waitForFunction(()=>window.__worldMap?.ready)
        const pin=await page.evaluate(()=>window.__worldMap.state().pinned)
        const panel=page.locator('.world-evidence')
        if(i<2||i===6) {
          assert.equal(pin.id,'client')
          assert.equal(await panel.locator('.wire-link').count(),i===6?7:2)
        } else {
          assert.equal(pin.kind,i===7?'crossing':'road')
          assert.ok((await panel.innerText()).includes('over '+(i===7?'VPN':i<4?'HTTPS':'SFTP')))
        }
        console.log([width,i+1,pin.kind,pin.id].join('\t'))
        await page.goto(root)
      }
      assert.deepEqual(errors,[])
      await page.close()
    }
  } finally {await browser.close()}
})()
