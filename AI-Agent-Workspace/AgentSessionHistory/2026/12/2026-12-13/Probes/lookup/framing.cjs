// Check which terms of a three-pin comparison a new recipient sees on arrival.
const { chromium } = require('playwright')
const { resolve } = require('node:path')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const { decompressFromEncodedURIComponent } = require('lz-string')
const home = pathToFileURL(resolve(process.argv[2], 'Start.html')).href
const decode = code => JSON.parse(decompressFromEncodedURIComponent(code))
const expected = ['Get', 'PaymentsEnabled', 'Portal.PaymentsEnabled']
async function record(page, name) {
  // Measure before touching the controls. A passing counter alone need not mean the rows are readable.
  const started = Date.now()
  for (const target of [500, 2100, 5000]) {
    await page.waitForTimeout(Math.max(0, target - (Date.now() - started)))
    const boxes = await Promise.all(expected.map(async term => {
      const label = page.locator('.node-card').getByText(term, {exact:true}).first()
      const r = await label.boundingBox()
      assert.ok(r, term)
      return [r.x, r.y, r.width, r.height].map(Math.round)
    }))
    console.log([name, Date.now() - started, ...boxes.map(b => b.join(','))].join('\t'))
    if (target === 5000 || (name === 'fresh-1' && target === 500)) await page.screenshot({path:resolve(process.argv[3],name+(target===500?'-opening':'')+'.jpg'),type:'jpeg',quality:90})
  }
  // On a read-only snapshot applySharedCode leaves the old address alone.
  // Check the resulting selection through Share, including after a paste.
  await page.locator('#share-view-btn').click()
  const current = await page.locator('.share-popover [data-section="view-code"] input').inputValue()
  await page.keyboard.press('Escape')
  const state = decode(current.slice(3))
  assert.deepEqual(state.p.map(p => p.s), expected)
  return current
}
async function run() {
  const browser = await chromium.launch()
  const errors = []
  async function open(index, width = 1366, height = 640) {
    const page = await browser.newPage({offline:true, viewport:{width,height}})
    page.on('pageerror',err=>errors.push(err.message))
    page.on('request',req=>{if(/^https?:/.test(req.url())) errors.push(req.url())})
    page.setDefaultTimeout(8000)
    await page.goto(home)
    await page.locator('a').nth(index).click()
    await page.locator('.node-card').first().waitFor()
    return page
  }
  try {
    const control = process.argv.includes("--delay")
    const runs = control ? 1 : 4
    let code
    for (let i=1; i<=runs; i++) {
      const fresh = await open(1)
      code = await record(fresh,'fresh-'+i)
      assert.deepEqual(decode(code.slice(3)).p, decode(new URL(fresh.url()).searchParams.get('s')).p)
      if (i===1 && !control) {
        await fresh.locator('#sidebar-toggle').click()
        await record(fresh,'collapsed')
      }
      await fresh.close()
    }
    const visits = control ? [[true,1500,'paste-wait'],[false,1500,'paste-control']] : [[false,0,'paste'],[true,0,'paste-collapsed']]
    for (const [collapse, delay, name] of visits) {
      const page=await open(0)
      await page.waitForTimeout(2400)
      if (collapse) await page.locator('#sidebar-toggle').click()
      if (delay) await page.waitForTimeout(delay)
      await page.locator('#share-view-btn').click()
      await page.locator('.share-popover [data-section="open-shared"] input').fill(code)
      await page.locator(".share-popover .share-popover-section--open button[type='submit']").click()
      await record(page, name)
      await page.close()
    }
    for (const [w,h] of control ? [] : [[1440,900],[390,844]]) {
      const page=await open(1,w,h)
      await record(page,'width-'+w)
      await page.close()
    }
    assert.deepEqual(errors,[])
  } finally { await browser.close() }
}
run().catch(e=>{console.error(e);process.exitCode=1})
