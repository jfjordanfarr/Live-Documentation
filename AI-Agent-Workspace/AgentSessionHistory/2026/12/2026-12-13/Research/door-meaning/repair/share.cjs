// Export real pins from both readers. Reopen them offline on the same board with its declarations reversed.
const { strict: assert } = require('node:assert')
const { join, resolve } = require('node:path')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright')
const { browserLaunchOptions } = require(resolve('tests/e2e/browser-launch.ts'))
const [old, repaired] = process.argv.slice(2)
;(async () => {
  const browser = await chromium.launch(browserLaunchOptions())
  const errors = []
  async function open(folder,name,link='?view=world'){
    const page = await browser.newPage({offline:true,viewport:{width:1366,height:768}})
    page.setDefaultTimeout(5000)
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(pathToFileURL(join(folder,name+'.html')).href+link)
    await page.waitForFunction(()=>window.__worldMap?.ready)
    await page.evaluate(()=>window.__worldMap.instant(true))
    await page.evaluate(()=>document.fonts.ready)
    return page
  }
  async function selected(p) {
    return p.evaluate(()=>window.__worldMap.state().pinned?.id || '-')
  }
  try {
    console.log('sender\ttransport\tdestination board\tsaved selection\treceived selection')
    for (const [name,from] of [['Parallel',old],['Reversed',old],['Parallel',repaired],['Reversed',repaired]]) {
      const p=await open(from,name)
      const ids=await p.evaluate(()=>window.__worldMap.roads().filter(id=>id.startsWith('client>portal:')))
      assert.equal(ids.length,from===old?1:2)
      for(const id of ids) {
        await p.evaluate(id=>window.__worldMap.pin('road',id),id)
        assert.equal(await selected(p),id)
        const via=(await p.locator('.world-evidence').innerText()).match(/HTTPS|SFTP/)[0]
        await p.locator('#share-view-btn').click()
        const code=await p.locator('[data-section=view-code] input').inputValue()
        assert.match(code,/^ld:/)
        await p.keyboard.press('Escape')
        const target=name==='Parallel'?'Reversed':'Parallel'
        for(const dest of from===old?[old,repaired]:[repaired]) {
          const q=await open(dest,target,'?s='+code.slice(3))
          const received=await selected(q)
          const transport=received==='-'?'-':(await q.locator('.world-evidence').innerText()).match(/HTTPS|SFTP/)[0]
          const reader=dest===old?'old':'fixed'
          console.log([(from===old?'old':'fixed')+' '+name,via,reader+' '+target,id,received+' ('+transport+')'].join('\t'))
          if(dest===old) assert.notEqual(transport,via)
          else if(from===old) assert.equal(received,'-')
          else {assert.equal(received,id);assert.equal(transport,via)}
          await q.close()
        }
      }
      await p.close()
    }
    assert.deepEqual(errors,[])
  } finally {await browser.close()}
})()
