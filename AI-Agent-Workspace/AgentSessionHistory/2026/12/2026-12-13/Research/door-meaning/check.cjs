// Hold the camera fixed across the six pictures and open every included Explorer offline.
const {resolve,join} = require('node:path')
const {pathToFileURL} = require('node:url')
const {chromium} = require('playwright')
const {browserLaunchOptions} = require(resolve('tests/e2e/browser-launch.ts'))
const assert = require('node:assert/strict')
const dir = resolve(process.argv[2])
;(async () => {
  const b = await chromium.launch(browserLaunchOptions())
  try {
    const errors = []
    for (const width of [1366,390,320]) {
      const p = await b.newPage({offline:true,viewport:{width,height:width===1366?768:844},hasTouch:width<500})
      p.on('pageerror',e=>errors.push(e.message))
      p.on('request',r=>{if(/^https?:/.test(r.url())) errors.push(r.url())})
      const page = pathToFileURL(join(dir,'Start.html')).href
      await p.goto(page)
      const view = p.locator('figure:visible > a')
      const first = await view.boundingBox()
      assert.ok(first?.width>300)
      for (const id of ['Declared','Both','Scanned','General','One','Two']) {
        const label = p.locator('label[for='+id+']')
        if (width===1366) {
          const before = await p.locator('input:checked').getAttribute('id')
          await label.hover()
          assert.equal(await p.locator('input:checked').getAttribute('id'),before)
          await label.click()
        } else await label.tap()
        assert.equal(await p.locator('input:checked').getAttribute('id'),id)
        assert.deepEqual(await view.boundingBox(),first)
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width)
        if (['Both','Declared','Two'].includes(id)) await p.screenshot({path:join(process.argv[3],id+width+'.jpg')})
        if (width===1366) {
          await p.locator('figcaption:visible a').click()
          assert.ok(p.url().endsWith('/'+id+'.html?view=world'))
          await p.waitForFunction(()=>window.__worldMap?.ready)
          assert.ok(await p.evaluate(()=>window.__worldMap.pieces().includes('portal')))
          await p.goto(page)
        }
      }
      await p.locator('#Declared').focus()
      await p.keyboard.press('ArrowRight')
      assert.equal(await p.locator('input:checked').getAttribute('id'),'Both')
      console.log(width,first)
      await p.close()
    }
    assert.deepEqual(errors,[])
  } finally { await b.close() }
})()
