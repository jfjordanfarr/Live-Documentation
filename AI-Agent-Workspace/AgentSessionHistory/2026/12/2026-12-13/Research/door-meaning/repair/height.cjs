// Replay the three captions at 390 px on this repository's real board. Then make two file addresses share a transport.
const path = require('node:path')
const { chromium } = require('playwright')
const { browserLaunchOptions } = require(path.resolve('tests/e2e/browser-launch.ts'))
const { textBoxes, overlapsAmong, truncations } = require(path.resolve('tests/e2e/design-audit.ts'))
const server = require('http-server').createServer({root:path.resolve('dist/explorer')})
const file = name => 'https://jfjordanfarr.github.io/Live-Documentation/live-documentation-'+name+'.html'
const action = 'initial HTML download'
const out = process.argv[2] || __dirname
;(async()=>{
  const browser = await chromium.launch(browserLaunchOptions())
  try {
    await new Promise(r => server.listen(0,'127.0.0.1',r))
    const page = await browser.newPage({viewport:{width:390,height:844}})
    await page.addInitScript(()=>{window.__name=(fn)=>fn})
    const load = async () => {
      await page.goto('http://127.0.0.1:'+server.server.address().port+'/?view=world')
      await page.waitForFunction(()=>window.__worldMap?.ready)
      await page.evaluate(()=>window.__worldMap.instant(true))
      await page.locator('.w-label[data-piece="browser"] .w-name').click()
      await page.mouse.move(0,0)
      await page.evaluate(()=>document.fonts.ready)
      await page.waitForFunction(()=>getComputedStyle(document.querySelector('#view-world')).opacity==='1')
    }
    const panel = page.locator('.world-evidence.pinned')
    const measure = async key => {
      const selectors = ['.world-evidence.pinned .wire-link span']
      const labels = await textBoxes(page,selectors)
      const clips = await truncations(page,selectors)
      const overflow = await panel.evaluate(p=>p.scrollHeight-p.clientHeight)
      await page.screenshot({path:path.join(out,'dock-'+key+'.jpg'),quality:90})
      console.log([key,overflow,overlapsAmong(labels).length,clips.length,...await panel.locator('.wire-link').allTextContents()].join('\t'))
    }
    console.log('version\tscroll excess px\toverlaps\tclipped\twire labels')
    await load()
    await measure('final')
    const link = panel.locator('[data-copy-name] span').first()
    await link.evaluate((span,text)=>span.textContent=text,'over '+action)
    await measure('over')
    await link.evaluate((span,text)=>span.textContent=text,file('scanner')+' · over '+action)
    await measure('full')
    await page.route('**/explorer-data.json',async route=>{
      const response = await route.fetch()
      const data = await response.json()
      const existing = data.board.text.split('\n').find(line=>line.startsWith('- `browser` to `github-pages.'))
      data.board.text = data.board.text.replace(' (address)',' (address), `'+file('reader')+'` (address)')
        .replace(existing,existing+'\n'+existing.replace(file('scanner'),file('reader')))
      await route.fulfill({response,json:data})
    })
    await load()
    await measure('pair')
    const addresses = panel.locator('.wire-link[data-copy-name]')
    for(const name of ['scanner','reader']) {
      await page.evaluate(()=>window.__worldMap.pin('piece','browser'))
      await addresses.filter({hasText:file(name)}).click()
      if(!(await panel.innerText()).includes(file(name))) throw Error('Wrong address')
      await measure(name)
    }
  } finally {await browser.close();server.close()}
})()
