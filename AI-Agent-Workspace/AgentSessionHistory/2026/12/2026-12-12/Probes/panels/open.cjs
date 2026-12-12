// Check the brief from disk, then follow each side of the Staging comparison.
const fs = require('node:fs')
const {resolve,join} = require('node:path')
const {pathToFileURL} = require('node:url')
const assert = require('node:assert/strict')
const {chromium} = require('playwright')
const {browserLaunchOptions} = require(resolve('tests/e2e/browser-launch.ts'))
const [location,out,widths='1280,390,320',only] = process.argv.slice(2)
const problems=[]
fs.mkdirSync(out,{recursive:true})
const key='PaymentService.Consumer.Staging'
const prod='net.tcp://payments.onprem.example:8732/PaymentService'
const missing='net.tcp://payments-staging.onprem.example:8732/PaymentService'
async function verify(){
 const browser=await chromium.launch(browserLaunchOptions())
 try{
  for(const width of widths.split(',').map(Number)){
   const height=width===390?844:800
   for(const i of (only ? only.split(',').map(Number) : width===320 ? [4,5,6] : [0,1,2,3,7,4,5,6])){
    console.log(width,i)
    const p=await browser.newPage({viewport:{width,height},hasTouch:width<600,offline:true})
    p.setDefaultTimeout(7600)
    p.on('pageerror',e=>problems.push(String(e)))
    p.on('request',r=>{if(/^https?:/.test(r.url()))problems.push(r.url().slice(0,130))})
    const shot=async tag=>p.screenshot({path:join(out,width+'-'+i+'-'+tag+'.jpg'),quality:91})
    const press=el=>width<600?el.tap():el.click()
    try {
     await p.goto(pathToFileURL(resolve(location,'Start.html')).href)
     assert.equal(await p.locator('a').count(),8)
     if(i===0)await shot('index')
     await press(p.locator('a').nth([0,1,2,3,7,4,5,6].indexOf(i)))
     await p.waitForSelector('#view-map.active .node-card')
     const step=async n=>{
      await p.waitForTimeout(1200)
      assert.equal((await p.locator('.pathfind-step-counter').innerText()).replaceAll(' ',''),n+'/12')
     }
     const drawer=p.locator('#detail-panel.visible')
     const row=p.locator('.node-card[data-id="Hub/App.config"] .symbol-row[data-symbol="'+key+'"] .symbol-label')
     const support=p.locator('.local-evidence [data-address-for="'+key+'"]')
     const match=p.locator('.local-evidence a')
     const valid=async()=>{
      await support.waitFor()
      assert((await support.textContent()).includes(missing))
      assert((await support.textContent()).includes('No match in this scan'))
      assert.equal(await support.locator('a').count(),0)
      assert.equal(await match.textContent(),prod)
      assert.equal(await drawer.count(),0)
      const line=p.locator('#map-connections .connection-path[data-source-id="Hub/App.config"][data-target-id="PaymentService/App.config"]')
      assert.equal(await line.getAttribute('data-source-symbol'),'PaymentService.Consumer.Production')
     }
     if(i<3){
      await p.waitForTimeout(2900)
      assert.equal(await p.locator('#filter-toggle-tests').isChecked(),i===2)
      assert.equal(await p.locator('.node-card[data-id$=".test.ts"]').count(),i===2?2:0)
      if(i===2)assert.equal(await p.locator('#search-subject').inputValue(),'ExplorerRefusal')
      await shot('map')
     }else if(i===3||i===5||i===7){
      assert.equal(await p.locator(".frame-views-button").isVisible(),i!==3)
      await step(7)
      const selected=drawer.locator('[data-reader-symbol="'+key+'"].is-inspected')
      assert((await selected.textContent()).includes(missing))
      assert.equal((await drawer.getAttribute('class')).includes('reading-dialog'),i===5)
      await shot('reader')
     }else if(i===4){
      await step(7)
      await valid()
      await shot('card')
      const bounds=await support.boundingBox()
      const top=(await p.locator('.perspective-controls').boundingBox()).y
      console.log('address',bounds,'controls at',top)
      assert(bounds.x>=0 && bounds.x+bounds.width<=width && bounds.y+bounds.height<=top)
      await press(match)
      await step(8)
      await valid()
      await shot('listener')
      await p.goBack()
      await step(7)
      await valid()
      await press(support.locator('button'))
      await drawer.locator('[data-reader-symbol="'+key+'"].is-inspected').waitFor()
      await p.goBack()
      await step(7)
      await valid()
      await shot('return')
      await press(p.locator('#share-view-btn'))
      const code=await p.locator('.share-popover [data-section=view-code] input').inputValue()
      assert.match(code,/^ld:/)
      await p.keyboard.press('Escape')
      const next=p.getByRole('button',{name:'Next hop in path'})
      await press(next)
      await step(8)
      await valid()
      await press(next)
      await step(9)
      await shot('after')
      assert.equal(await drawer.count(),0)
      assert.equal(await p.locator('.local-evidence').count(),0)
      await p.goto(new URL('Estate.html?'+new URLSearchParams({s:code.slice(3)}),p.url()).href)
      await valid()
      await step(7)
     }else{
      await step(8)
      if(width<600){
       await press(p.getByRole('button',{name:'Previous hop in path'}))
       await step(7)
      }
      await press(row)
      await p.waitForTimeout(1300)
      await valid()
      await shot('opened')
      await p.keyboard.press('Escape')
      await p.waitForTimeout(650)
      await shot('closed')
     }
    } catch(e) {
     await shot('problem')
     console.error(e)
     problems.push([width,i,String(e)])
    } finally { await p.close() }
   }
  }
  assert.deepEqual(problems,[])
 } finally { await browser.close() }
}
verify().catch(e=>{console.error(e);process.exitCode=1})
