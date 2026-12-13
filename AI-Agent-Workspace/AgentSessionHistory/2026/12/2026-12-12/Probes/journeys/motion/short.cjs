// Match the instant of Next in two short windows. Measure the painted file positions independently of the cell IDs.
const {join,resolve}=require('node:path')
const {mkdirSync,writeFileSync}=require('node:fs')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {browserLaunchOptions}=require(resolve('tests/e2e/browser-launch.ts'))
const {Time}=require(resolve('scripts/motion-sheet/stepped-clock.ts'))
const [file,out,...angles]=process.argv.slice(2)
async function run(){
  const browser=await chromium.launch(browserLaunchOptions())
  const issues=[]
  try{
    const cells=!angles.length
    for(const setting of cells?[0,2]:angles){
      const zoom=cells?setting:0
      const dir=join(out,String(setting))
      mkdirSync(dir,{recursive:true})
      const p=await browser.newPage({offline:true,viewport:{width:1366,height:640}})
      p.on('pageerror',e=>issues.push(e.message))
      p.on('request',r=>{if(/^https?:/.test(r.url()))issues.push(r.url())})
      await p.clock.install()
      if(cells)await p.addInitScript(require('./observe.cjs'))
      await p.goto(pathToFileURL(resolve(file)).href)
      await p.waitForSelector('#brief[open]')
      const time=new Time(p,await p.context().newCDPSession(p))
      await time.freeze()
      if(setting==='sun'||setting==='moon'){
        assert.equal(await p.evaluate(()=>window.__worldMap.state().theme),setting==='sun'?'light':'dark')
        if(process.env.PAPER){
          await p.locator('#tuning-palette').evaluate(el=>{
            el.value='paper'
            el.dispatchEvent(new Event('change',{bubbles:true}))
          })
          assert.equal(await p.locator('html').getAttribute('data-ground'),'light')
        }
        await time.move(640)
      } else if(!cells&&setting!=='default')await p.evaluate(v=>document.documentElement.dataset.tilt=v,setting)
      const click=sel=>p.evaluate(sel=>document.querySelector(sel).click(),sel)
      const next=()=>click('[data-step="1"]')
      await click('#brief a[href$="#payment"]')
      await time.move(cells?4100:5350)
      for(let i=0;i<2;i++){await next();await time.move(1200)}
      for(let i=0;i<2;i++){
        if(i<zoom)await click('#controls [data-zoom="out"]')
        await time.move(800)
      }
      assert.equal(await p.locator('.pathfind-step-counter').innerText(),'3 / 23')
      await p.evaluate(()=>window.framesOfFold=[])
      const rows=[]
      for(let i=0;i<=296;i++){
        if(i===1)await next()
        const state=await p.evaluate(()=>{
          const layer=document.querySelector('.perspective-transition')
          const room=document.querySelector('#travel-room')
          return {stage:document.body.dataset.journey||'rest',fold:layer?.dataset.wireFold,
            sky:document.documentElement.dataset.worldSky,roomSky:room?.dataset.sky,
            openings:room?.dataset.openings,aperture:room?.dataset.aperture,
            lit:room?.dataset.litFiles?JSON.parse(room.dataset.litFiles):undefined,
            ids:layer?JSON.parse(layer.dataset.fromCells):undefined,
            step:parseInt(document.querySelector('.pathfind-step-counter').innerText)}
        })
        rows.push(state)
        await p.screenshot({path:join(dir,String(i).padStart(3,'0')+'.png')})
        if(i>150&&rows.slice(-8).every(r=>r.stage==='rest'))break
        await time.move(16)
        await time.move(16)
      }
      const frames=await p.evaluate(()=>window.framesOfFold)
      writeFileSync(join(dir,'frames.json'),JSON.stringify({rows,frames}))
      const phases=rows.filter((r,i)=>r.stage!==rows[i-1]?.stage).map(r=>r.stage)
      const start=rows.findIndex(r=>r.stage==='fold')
      console.log(setting,rows.length,rows.flatMap((r,i)=>r.stage!==rows[i-1]?.stage?[i+' '+r.stage]:[]))
      assert.equal(phases.join(' '),'rest fold departure look outside look arrival fold rest')
      assert.equal(rows.at(-1).step,4)
      if(setting==='sun'||setting==='moon'){
        for(const [phase,id] of [['departure','Portal'],['arrival','Gateway']]){
          const middle=rows.filter(r=>r.stage===phase)
          console.log(phase,middle[0].lit)
          assert(middle.every(r=>r.aperture==='true'))
          assert(middle.every(r=>r.lit.includes(id+'/Controllers/PaymentsController.cs')))
          assert(middle.every(r=>!r.lit.includes('Portal/Services/GatewayClient.cs')))
        }
        assert(rows.every(r=>r.sky===(setting==='sun'?'light':'dark')))
        assert(rows.filter(r=>['departure','arrival','fold'].includes(r.stage)).every(r=>r.roomSky===setting))
      }
      if(!cells){await p.close();continue}
      const first=frames.filter(r=>r.file==='Portal/Services/GatewayClient.cs')
      const count=first[0].spheres.length
      const travel=first[0].spheres.map((s,i)=>Math.hypot(s.x-first.at(-1).spheres[i].x,s.y-first.at(-1).spheres[i].y))
      console.log(zoom,rows.length,phases,start,rows[start].ids.length,count,travel.map(Math.round))
      assert.equal(count,11)
      assert.equal(rows[start].ids.length,zoom===0?0:8)
      assert.equal(travel.filter(d=>d>1).length,zoom===0?3:11)
      await p.close()
    }
    assert.deepEqual(issues,[])
  } finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
