// Visit the real saved pages offline. Share one wire at a time, then reopen with a different declaration order.
const {join,resolve} = require('node:path')
const {pathToFileURL} = require('node:url')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { browserLaunchOptions } = require(resolve('tests/e2e/browser-launch.ts'))
const { textBoxes, overlapsAmong, truncations } = require(resolve('tests/e2e/design-audit.ts'))
const out = resolve(process.argv[2])
const labels = ['#view-world .w-zone','#view-world .w-name','#view-world .w-sub','#view-world .w-tag','#view-world .w-doorlabel']
const buttons = ['.world-evidence .relations button span']
const errors = []
;(async () => {
  const browser = await chromium.launch(browserLaunchOptions())
  const open = async (name,width=1366,code) => {
    const page=await browser.newPage({offline:true,viewport:{width,height:width>500?768:844}})
    page.setDefaultTimeout(6000)
    // tsx preserves function names with a helper, including in the browser-side design audit.
    await page.addInitScript(()=>{window.__name=(fn)=>fn})
    page.on('pageerror',error=>errors.push(error.message))
    await page.goto(pathToFileURL(join(out,name+'.html')).href+(code?'?s='+code.substring(3):'?view=world'))
    await page.waitForFunction(()=>window.__worldMap?.ready)
    await page.evaluate(()=>{ window.__worldMap.instant(true);return document.fonts.ready })
    return page
  }
  const pin=(page,kind,id)=>page.evaluate(([kind,id])=>window.__worldMap.pin(kind,id),[kind,id])
  const panel=page=>page.locator('.world-evidence')
  const selected=page=>page.evaluate(()=>window.__worldMap.state().pinned)
  const measure=async(page,key)=>{
    await page.mouse.move(0,0)
    await page.waitForFunction(()=>document.getAnimations().every(a=>a.playState!=='running'||a.effect?.getTiming().iterations===Infinity))
    const boxes=await textBoxes(page,labels)
    const actions=await textBoxes(page,buttons)
    const clips=await truncations(page,buttons)
    const rows=await panel(page).locator('.wire-link').allTextContents()
    await page.screenshot({path:join(out,key+'.jpg'),quality:90})
    console.log([key,boxes.length,overlapsAmong(boxes).length,actions.length,overlapsAmong(actions).length,clips.length,rows.join(' | ') || '-'].join('\t'))
    if(clips.length) console.error(key,clips)
  }
  const share=async(page,name)=>{
    await page.locator('#share-view-btn').click()
    const code=await page.locator('[data-section=view-code] input').inputValue()
    await page.keyboard.press('Escape')
    assert.match(code,/^ld:/)
    fs.writeFileSync(join(out,name+'.link'),'?s='+code.slice(3)+'\n')
    return code
  }
  console.log('view\tlabels\toverlaps\tbutton texts\tbutton overlaps\tbuttons clipped\tbutton labels')
  try {
    for (const width of [1366,390,320]) {
      const page=await open('Parallel',width)
      await pin(page,'piece','portal')
      await measure(page,'portal-'+width)
      await pin(page,'piece','client')
      await measure(page,'client-'+width)
      assert.deepEqual(await panel(page).locator('.wire-link').allTextContents(),['over HTTPS','over SFTP'])
      if(width===1366) {
        await share(page,'client')
        const download=page.waitForEvent('download')
        await page.locator('.world-tools [data-act=save]').click()
        const file=await (await download).path()
        assert.equal(fs.readFileSync(file,'utf8').split('## Layout')[0],fs.readFileSync(join(out,'Parallel.md'),'utf8').split('## Layout')[0])
        await page.evaluate(()=>window.__worldMap.unpin())
        const [x,y]=await page.locator('[data-road^="client>portal:"] .w-road').first().evaluate(path=>{
          const mid=path.getPointAtLength(path.getTotalLength()*0.45).matrixTransform(path.getScreenCTM())
          return [mid.x,mid.y]
        })
        await page.mouse.click(x,y)
        await measure(page,'alternatives')
        const alt=panel(page).locator('.also .wire-link')
        assert.equal(await alt.count(),1)
        const target=await alt.getAttribute('data-pin-id')
        await alt.click()
        assert.equal((await selected(page)).id,target)
        for(const over of ['HTTPS','SFTP']) {
          await pin(page,'piece','client')
          await panel(page).getByText('over '+over,{exact:true}).click()
          const before=await selected(page)
          const code=await share(page,over)
          const cold=await open('Reversed',width,code)
          assert.deepEqual(await selected(cold),before)
          assert.match(await panel(cold).innerText(),new RegExp('over '+over))
          await measure(cold,'reopen-'+over)
          await cold.close()
        }
      }
      await page.close()
      const choices=await open('Choices',width)
      await pin(choices,'piece','client')
      await measure(choices,'choices-'+width)
      if(width===1366) {
        await share(choices,'choices')
        const buttons=panel(choices).locator('.wire-link')
        assert.equal(await buttons.count(),7)
        for(let i=0;i<7;i++){
          await pin(choices,'piece','client')
          const button=buttons.nth(i)
          const target=await button.getAttribute('data-pin-id')
          await button.press('Enter')
          assert.deepEqual(await selected(choices),{kind:'road',id:target})
          const code=await share(choices,'choice-'+i)
          const cold=await open('Choices',width,code)
          assert.deepEqual(await selected(cold),{kind:'road',id:target})
          await cold.close()
        }
        const road=await choices.evaluate(()=>window.__worldMap.roads().find(id=>id.startsWith('gateway>hub:')))
        await pin(choices,'road',road)
        await measure(choices,'boundary')
        const regions=panel(choices).locator('[data-pin-kind=crossing]')
        assert.equal(await regions.count(),2)
        await regions.last().click()
        const code=await share(choices,'boundary')
        const cold=await open('Choices',width,code)
        assert.deepEqual(await selected(cold),await selected(choices))
        await measure(cold,'reopen-boundary')
        await cold.close()
      }
      await choices.close()
    }
    assert.deepEqual(errors,[])
  } finally {await browser.close()}
})()
