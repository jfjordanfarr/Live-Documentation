// Reopen each comparison offline. Interrupt the fold at either end, then use the chosen card.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {resolve,join}=require('node:path')
const {pathToFileURL}=require('node:url')
const {browserLaunchOptions}=require(resolve('tests/e2e/browser-launch.ts'))
const dir=process.argv[2]||'dist/Passage'
async function run(){
  const browser=await chromium.launch(browserLaunchOptions())
  const errors=[]
  try{
    const visits=[['First',1100],['Time',1100],['Start',1280],['Start',320],['Cells',1100],['Folders',1280],['Folders',320]]
    for(const [html,width] of visits){
      if(process.argv.length>3&&!process.argv.slice(3).includes(html))continue
      const p=await browser.newPage({viewport:{width,height:width<400?640:800},offline:true})
      p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
      p.on('pageerror',e=>errors.push(e.message))
      p.on('console',e=>{if(e.text().includes('Guided trip interrupted'))errors.push(e.text())})
      p.setDefaultTimeout(12000)
      await p.goto(pathToFileURL(resolve(dir,html+'.html')).href)
      await p.waitForSelector('#brief[open]')
      assert(await p.isChecked('#show-skins'))
      const question=p.locator('#brief a[href$="#payment"]')
      await question.hover()
      await p.waitForFunction(()=>window.__worldMap.state().hover?.id==='portal')
      await question.click()
      const stop=async step=>{
        await p.waitForFunction(step=>document.body.dataset.journey==='fold' &&
          document.querySelector('.pathfind-step-counter').innerText===step+' / 23',step)
        await p.keyboard.press('Escape')
        await p.waitForFunction(()=>!document.body.dataset.journey)
        await p.waitForTimeout(640)
        assert.equal(await p.locator('.perspective-transition').count(),0)
        assert.equal(await p.locator('#travel-room').isVisible(),false)
      }
      const card=async(step,id)=>{
        assert.equal(await p.locator('.pathfind-step-counter').innerText(),step+' / 23')
        const tag=p.locator('.node-card[data-id="'+id+'"] .node-title')
        const r=await tag.boundingBox()
        assert(r && r.x>=0 && r.y>=0 && r.x+r.width<=width)
      }
      await stop(1)
      await card(1,'Portal/Scripts/portal.js')
      const next=()=>p.locator('[data-step="1"]').click()
      for(let i=2;i<=3;i++){await next();await p.waitForTimeout(650)}
      await next()
      await stop(3)
      await card(4,'Gateway/Controllers/PaymentsController.cs')
      await p.locator('[data-step="-1"]').click()
      await stop(3)
      await card(3,'Portal/Services/GatewayClient.cs')
      console.log(html,width,'entry, departure, arrival and reverse OK')
      await p.close()
    }
    assert.deepEqual(errors,[])
  } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
