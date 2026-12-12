// Compare the same pinned error handler and reveal its two test files offline.
const fs=require('node:fs'),{resolve,join}=require('node:path'),{pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const {browserLaunchOptions}=require(resolve('tests/e2e/browser-launch.ts'))
const {question}=require('./entry.cjs')
const assert=require('node:assert/strict')
const {PERSISTED_UI_KEY,PERSISTED_UI_VERSION}=require(resolve('packages/explorer/src/client/persistence/local-storage.ts'))
const [location,out,widths='1280,834,390,320',variants='trial,sidebar,bare']=process.argv.slice(2)
const errors=[]
fs.mkdirSync(out,{recursive:true})
async function review(){
 const b=await chromium.launch(browserLaunchOptions())
 const records=[]
 try{
  for(const w of widths.split(',').map(Number))for(const frame of variants.split(',')){
   const key=frame+'-'+w
   const h=w<740?844:800
   const p=await b.newPage({viewport:{width:w,height:h},offline:true})
   p.setDefaultTimeout(6200)
   p.on('pageerror',e=>errors.push(String(e)))
   p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,164))})
   await p.addInitScript(([name,version,frame])=>{
    globalThis.__name=fn=>fn
    if(frame==='bare')localStorage.setItem(name,JSON.stringify({version,tuning:{appearance:{frame}}}))
   },[PERSISTED_UI_KEY,PERSISTED_UI_VERSION,frame])
   const shot=async what=>p.screenshot({path:join(out,key+'-'+what+'.jpg'),quality:89})
   const addr=frame==='trial'?question:question.replace('Repository','Original')
   console.log(key)
   await p.goto(new URL(addr,pathToFileURL(resolve(location,'Start.html'))).href)
   await p.waitForSelector('.node-card.file-pinned')
   await p.waitForTimeout(3550)
   const rects=async()=>p.evaluate(()=>{
    const box=(node)=>{
     const {x,y,width,height}=node.getBoundingClientRect()
     return [x,y,width,height].map(Math.round)
    }
    const take=s=>box(document.querySelector(s))
    const map=take('#views')
    const cards=[...document.querySelectorAll('.node-card')].map(c=>{
     const [x,y,w,h]=box(c)
     const title=c.querySelector('.local-file-name-text')
     const font=title?Math.round(10*parseFloat(getComputedStyle(title).fontSize)*c.getBoundingClientRect().width/c.offsetWidth)/10:null
     return [c.dataset.id.split('/').pop(),x,y,w,h,font,x>=map[0]&&y>=map[1]&&x+w<=innerWidth&&y+h<=take('.perspective-controls')[1]]
    })
    const toggle=take('#filter-toggle-tests')
    const cue=box(document.querySelector('#filter-toggle-tests').closest('label'))
    return {map,cards,cue,toggle}
   })
   const before=await rects()
   assert.equal(before.cards.filter(([name])=>name.endsWith('.test.ts')).length,0)
   await shot('opening')
   if(frame==='bare'){
    await p.getByRole('button',{name:'Key',exact:true}).click()
    await shot('key')
   }
   if(frame==='trial'){
    if(w===1280||w===390){
     await p.locator('.frame-views-button').click()
     await p.waitForSelector('#scanner-provenance-chip')
     await shot('menu')
     await p.keyboard.press('Escape')
     assert(await p.locator('.frame-views-button').evaluate(e=>e===document.activeElement))
     await p.getByRole('button',{name:'Layout tuning'}).click()
     await p.waitForSelector('#frame-sheet')
     await p.keyboard.press('Escape')
     await p.getByRole('button',{name:'Key',exact:true}).click()
     await p.waitForSelector('#frame-key #local-legend')
     await p.getByRole('button',{name:'Key',exact:true}).click()
    }
    const toggle=p.locator('#filter-toggle-tests')
    assert(!(await toggle.isChecked()))
    await p.evaluate(()=>{
     const frames=window.framesMeasured=[]
     function sample(){
      const pos=s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2].map(Math.round)}
      frames.push([pos('.node-card.file-pinned'),pos('.file-switches label:has(#filter-toggle-tests)'),pos('#share-view-btn')])
      if(!window.endMeasure)requestAnimationFrame(sample)
     }
     sample()
    })
    await toggle.locator('..').click()
    await p.waitForSelector('.node-card[data-id$="sources.test.ts"]')
    await p.waitForTimeout(2250)
    const after=await rects()
    assert(await toggle.isChecked())
    assert.deepEqual(after.cards.filter(([name])=>name.endsWith('.test.ts')).map(([name])=>name).sort(),['sources.test.ts','stored-scan.test.ts'])
    const samples=await p.evaluate(()=>{window.endMeasure=true;return window.framesMeasured})
    const moves=sample=>samples.filter(s=>s[sample]).map(s=>s[sample])
    const positions=i=>new Set(moves(i).map(String)).size
    assert.equal(positions(1),1)
    assert.equal(positions(2),1)
    const pin=moves(0)
    const motion={frames:samples.length,pinMissing:samples.length-pin.length,switchPositions:positions(1),sharePositions:positions(2),maxPinShift:Math.max(...pin.map(([x,y])=>Math.round(Math.hypot(x-pin[0][0],y-pin[0][1]))))}
    await shot('tests')
    await toggle.focus()
    await p.keyboard.press('Space')
    assert(!(await toggle.isChecked()))
    const search=[]
    for(const name of ['subject','destination']){
     const field=p.locator('#search-'+name)
     await field.fill('stored-scan')
     const panel=p.locator('#search-'+name+'-results')
     await panel.waitFor()
     await p.waitForTimeout(260)
     const {x,y,width}=await panel.boundingBox()
     assert(x>=0 && x+width<=w, "clipped " + name)
     search.push([name,Math.round(x),Math.round(y),Math.round(x+width)])
     if(w===390||w===834)await shot(name)
     await p.keyboard.press('Escape')
    }
    console.log(JSON.stringify({key,motion,search}))
    records.push({key,before,after,motion,search})
    if(w===1280||w===390){
     await p.locator('.frame-crumb[data-copy-directory="packages/explorer/src/client"]').click()
     await p.waitForSelector('.frame-crumb[data-copy-directory="packages/explorer/src/client"][aria-current="location"]')
     await p.locator('#history-back').click()
     await p.waitForSelector('.node-card.file-pinned[data-id$="errors.ts"]')
     await p.locator('.frame-views-button').click()
     await p.locator('#frame-views [data-view="sources"]').click()
     await p.waitForSelector('#view-sources.active')
     await p.waitForTimeout(300)
     await shot('sources')
    }
   }else records.push({key,before})
   await p.close()
   fs.writeFileSync(join(out,'measured.json'),JSON.stringify({records,errors},null,2)+'\n')
  }
  assert.deepEqual(errors,[])
 }finally{await b.close()}
}
review().catch(e=>{console.error(e);process.exitCode=1})
