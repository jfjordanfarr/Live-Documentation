// Follow the source walkthrough in both directions and record the actual rooms, doors and landings.
const fs = require("node:fs")
const {resolve,join} = require('node:path')
const {pathToFileURL} = require("node:url")
const {chromium}=require('playwright')
const assert = require('node:assert/strict')
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const [file,folder,widths="1280,390,834,320",mode] = process.argv.slice(2)
const problems=[]
fs.mkdirSync(folder,{recursive:true})
async function run(){
 const browser=await chromium.launch(browserLaunchOptions())
 try {
  for(const width of widths.split(',').map(Number)){
   const height=width<600?844:Number(process.env.DESKTOP_HEIGHT)||800
   const p=await browser.newPage({viewport:{width,height},offline:true,hasTouch:width<600})
   p.on("pageerror",e=>{console.log(e);problems.push(e.message)})
   p.on("request",r=>{if(/^https?:/.test(r.url()))problems.push(r.url())})
   p.setDefaultTimeout(9500)
   const shot=async tag=>p.screenshot({path:join(folder,width+"-"+tag+".jpg"),quality:92})
   const wait=ms=>p.waitForTimeout(ms)
   const press=async loc=>width<600?loc.tap():loc.click()
   try {
    p.on('console',e=>{if(e.text().includes('Guided trip interrupted'))problems.push(e.text())})
    await p.emulateMedia({reducedMotion:mode==='reduce'?'reduce':'no-preference'})
    if(process.argv.includes('--rims'))await p.addInitScript(require('./motion/observe.cjs'))
    await p.addInitScript(()=>{
      window.frames=[]
      document.addEventListener('brief-step',e=>window.visit=e.detail)
      const record=()=>{
        const phase=document.body?.dataset.journey
        if(phase){
          const room=document.querySelector('#travel-room:not([hidden])')
          const m=document.querySelector('#travel-marker:not([hidden])')
          const f={phase,room:room?.dataset.system,skin:room?.dataset.skin==="true",at:Math.round(performance.now())}
          if(m){
            const b=m.getBoundingClientRect(), x=b.left+b.width/2,y=b.top+b.height/2
            const near=Array.from(document.querySelectorAll('.w-door-group .w-door'),n=>{
              const r=n.getBoundingClientRect()
              return {key:n.closest('.w-door-group').dataset.door,d:Math.hypot(r.left+r.width/2-x,r.top+r.height/2-y)}
            }).sort((a,b)=>a.d-b.d)[0]
            f.mark={door:near?.key,d:Math.round(near?.d),edge:document.body.dataset.crossing,t:+m.dataset.travel,x:Math.round(x),y:Math.round(y)}
          }
          window.frames.push(f)
        }
        requestAnimationFrame(record)
      }
      requestAnimationFrame(record)
    })
    await p.goto(pathToFileURL(resolve(file)).href)
    await p.waitForSelector('.w-piece')
    await wait(380)
    const waitForRest = async (ms=530)=>{
      await wait(100)
      await p.waitForFunction(()=>!document.body.dataset.journey)
      await wait(ms)
    }
    const sel=id=>p.locator('#brief a[href$="#'+id+'"]')
    const next=p.locator('[data-step="1"]'), source=p.locator("#brief-caption")
    const table=[]
    await shot("start")
    if(width>=640){
      await p.keyboard.press("Tab")
      assert.equal(await p.locator("#brief a:focus").count(),1)
      for(const [id,to] of Object.entries({payment:"portal",balance:"sqlserver",hub:"hub",addresses:"gateway"})){
        await sel(id).hover()
        await wait(490)
        assert.equal(await p.evaluate(()=>window.__worldMap.state().hover?.id),to)
        await shot('preview-'+id)
      }
      await p.mouse.move(0,0)
      await wait(450)
      assert.equal(await p.locator('#brief a.preview').count(),0)
    }
    const systems=['portal','portal','portal','gateway','gateway','gateway','hub','payments','payments','payments','sqlserver','oracle']
    const expected=[...systems,...systems.slice(0,-1).reverse()]
    for(let n=0;n<23;n++){
      await p.evaluate(()=>window.frames=[])
      await press(n===0?sel("payment"):next)
      if(n===3 && mode!=="reduce"){
        for(const phase of ['departure','outside','arrival','fold']){
          await p.waitForFunction(t=>document.body.dataset.journey===t,phase)
          await wait(({departure:180,outside:490,arrival:370,fold:190})[phase])
          await shot('cross-'+phase)
        }
      }
      await waitForRest()
      const row=await p.evaluate(()=>{
        const {visit,fileId,returning}=window.visit
        const area=document.getElementById("view-map").getBoundingClientRect()
        const card=[...document.querySelectorAll(".node-card")].find(n=>n.dataset.id===fileId)
        const title=card.querySelector(".node-title,.node-title-text,.node-header")??card
        const r=title.getBoundingClientRect()
        const f=window.frames
        const markers = f.flatMap(f=>f.mark||[])
        return {visit:visit+1,fileId,returning,ms:f.length?f.at(-1).at-f[0].at:0,
          sequence:f.filter((x,k)=>x.phase!==f[k-1]?.phase).map(x=>x.phase).join(" "),
          rooms:[...new Set(f.map(x=>x.room).filter(Boolean))],
          wrapped:[...new Set(f.filter(x=>x.skin).map(x=>x.room))],
          samples:markers.length,first:markers[0],last:markers.at(-1),
          step:document.querySelector(".pathfind-step-counter").textContent,caption:document.getElementById("brief-caption").innerText,
          cue:card.querySelector('[data-trip-door]')?.dataset.symbol,
          fits:r.left>=area.left&&r.right<=area.right&&r.top>=area.top&&r.bottom<=area.bottom,
          bounds:[r.left,r.top,r.right,r.bottom].map(Math.round)}
      })
      table.push(row)
      console.log(width,row.visit,row.rooms.join('>'),row.first?.door||'',row.last?.door||'',row.fits?'':row.bounds)
      fs.writeFileSync(join(folder,width+'-journey.json'),JSON.stringify(table,null,2))
      assert(row.fits, JSON.stringify(row.bounds))
      assert.equal(row.step,(n+1)+' / 23')
      assert.equal(row.returning,n>=12)
      if(n===0){
        if(await p.locator('#show-skins').isChecked() !== (mode==="skins")){
          await press(p.locator('[aria-controls=frame-key]'))
          await press(p.locator('#show-skins'))
          assert.equal(await p.locator('#show-skins').isChecked(),mode==="skins")
          await p.keyboard.press("Escape")
        }
      }
      if(n>=12)assert.equal(row.fileId,table[22-n].fileId)
      if(n!==11)assert(row.caption.startsWith(n>=12?'Reply':'Request'))
      if([1,3,19,21].includes(n))assert.equal(row.cue,"Post")
      const crossing=n>0&&expected[n]!==expected[n-1]
      if(mode==="reduce" || (n&&!crossing)) assert.equal(row.sequence,"")
      else if(crossing){
        assert.deepEqual(row.rooms,[expected[n-1],expected[n]])
        assert(row.sequence.includes("fold departure look outside look arrival fold"))
        assert(row.samples>=3)
        assert.deepEqual(row.wrapped,mode==="skins"?row.rooms.filter(id=>id!=="oracle"):[])
        assert(row.first.d<=1 && row.last.d<=1)
        if(n>=12){
          const outward=table[23-n]
          assert.equal(row.last.door,outward.first.door)
          assert.equal(row.first.door,outward.last.door)
          assert.equal(row.first.edge,outward.first.edge)
        }
        if(n===3||n===20)assert(row.first.edge.includes("POST api/payments"))
      } else assert.deepEqual(row.rooms,["portal"])
      if([0,3,6,7,11,12,14,19,22].includes(n)||!row.fits)await shot("step-"+(n+1))
      if([0,6,14,22].includes(n)){
        await press(source)
        await p.locator('#brief-evidence').waitFor()
        await shot('lines-'+(n+1))
        await press(source)
      }
    }
    assert(await next.isDisabled())
    await press(p.locator('[data-step="-1"]'))
    await waitForRest()
    assert.equal(await p.locator('.pathfind-step-counter').innerText(),"22 / 23")
    await press(p.locator('#brief-open'))
    await p.locator('#brief[open]').waitFor()
    await wait(520)
    await shot('again')
    await press(sel('addresses'))
    await waitForRest()
    await shot('isolate')
    const positions=()=>p.locator('.node-card').evaluateAll(ns=>ns.map(n=>{
      const r=n.getBoundingClientRect()
      return [r.left,r.right,r.top,r.bottom].map(Math.round)
    }))
    const fixed=await positions()
    assert.equal(fixed.length,3)
    for(const [l,r,top,bottom] of fixed)assert(l>=0&&r<=width&&top>=0&&bottom<=height)
    await p.evaluate(()=>window.frames=[])
    await press(next)
    await waitForRest()
    assert.equal(await p.evaluate(()=>window.frames.length),0)
    assert.deepEqual(await positions(),fixed)
    await press(p.locator('#brief-open'))
    await press(sel('hub'))
    await waitForRest()
    await shot("symbol")
    if(process.argv.includes('--rims')){
      const frames=await p.evaluate(()=>window.framesOfFold)
      const proofs=frames.filter(r=>r.folder && r.opacity>.01)
      const misses=[]
      for(const row of proofs){
        assert.equal(row.spheres.length,row.ids.length)
        row.spheres.forEach((s,i)=>{
          if(s.inside!==row.ids[i].startsWith(row.folder+'/'))misses.push([row.file,row.folder,row.ids[i],s.inside])
        })
      }
      fs.writeFileSync(join(folder,width+'-rims.json'),JSON.stringify(frames))
      console.log(width,frames.length,proofs.length,proofs.reduce((a,b)=>a+b.ids.length,0),[...new Set(proofs.map(r=>r.folder))],misses.length)
      assert(proofs.some(r=>r.folder==="Portal"))
      assert.deepEqual(misses.slice(0,4),[])
    }
   } catch(e) {await shot("error");throw e} finally {await p.close()}
  }
  assert.deepEqual(problems,[])
 } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
