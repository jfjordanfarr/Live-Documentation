// Exercise actual neighbouring panel links and check all known direct contacts against the screen and pinned inspector.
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
   const height=width<600?844:800
   const p=await browser.newPage({viewport:{width,height},offline:true,hasTouch:width<600})
   p.on("pageerror",e=>{console.log(e);problems.push(e.message)})
   p.on("request",r=>{if(/^https?:/.test(r.url()))problems.push(r.url())})
   p.setDefaultTimeout(9500)
   const shot=async tag=>p.screenshot({path:join(folder,width+"-"+tag+".jpg"),quality:92})
   const wait=ms=>p.waitForTimeout(ms)
   const press=async loc=>width<600?loc.tap():loc.click()
   try {
    await p.goto(pathToFileURL(resolve(file)).href)
    await p.waitForSelector('.w-piece')
    await wait(380)
    if(await p.locator("dialog#brief[open]").count()) await press(p.locator('#brief button'))
    // Independent of the camera calculation. The hand-verified boundaries and the shared Contracts library.
    const neighbours = {
      portal:['gateway'],gateway:['portal','hub','contracts'],hub:['gateway','payments','contracts'],
      payments:['hub','sqlserver','contracts'],sqlserver:['payments','oracle'],oracle:['sqlserver'],
      contracts:['gateway','hub','payments']
    }
    const measures=[]
    const measure=async (name,turn,prev)=>{
      await wait(mode==="motion"?615:38)
      const subjects = [name,...neighbours[name]]
      const data=await p.evaluate(names=>{
        const box=e=>e.getBoundingClientRect()
        const panel=box(document.querySelector('.world-evidence.pinned')), frame=box(document.querySelector('.world-svg'))
        const tools=box(document.querySelector('.world-hud'))
        const pills=[...new Set(Array.from(document.querySelectorAll('.world-evidence .relations .pin[data-pin-kind=piece]'),n=>n.dataset.pinId))]
        const fails=[]; const closer=[]
        const cube=id=>box(document.querySelector('.w-piece[data-piece="'+id+'"]'))
        const dist=(a,b)=>Math.hypot(Math.max(b.left-a.right,a.left-b.right,0),Math.max(b.top-a.bottom,a.top-b.bottom,0))
        for(const name of names)for(const kind of ['.w-piece','.w-label']){
          const node=document.querySelector(kind+'[data-piece="'+name+'"]'+(kind==='.w-label'?' .w-name':''))
          const b=box(node)
          if(kind==='.w-label'){
            const other=names.find(id=>id!==name && dist(b,cube(id))+1<dist(b,cube(name)))
            if(other)closer.push([name,other])
          }
          if(!b.width || b.top<Math.max(frame.top,tools.bottom) || b.left<frame.left || b.bottom>frame.bottom || b.right>frame.right)fails.push([name,kind,'frame'])
          if(b.left<panel.right && b.right>panel.left && b.bottom>panel.top && b.top<panel.bottom)fails.push([name,kind,'panel'])
        }
        const s=window.__worldMap.state()
        const roads=[...document.querySelectorAll('.w-road-group')].filter(r=>!r.classList.contains('quiet'))
        return {fails,pills,closer,pin:s.pinned?.id,angle:[s.theta,s.phi],scale:Math.round(s.k*100)/100,visible:roads.length,dim:roads.filter(r=>r.classList.contains("dim")).length}
      },subjects)
      assert.equal(data.pin,name)
      assert.deepEqual(data.pills.sort(),subjects.slice(1).sort())
      if(prev)assert(subjects.includes(prev))
      measures.push({width,turn,name,prev,count:subjects.length,...data})
      if((turn===0&&['gateway','hub','oracle'].includes(name))||data.fails.length||turn===1&&name==='hub'||turn===2&&name==='gateway')await shot(turn+'-'+name)
    }
    if(mode==="motion") await p.evaluate(()=>document.documentElement.dataset.motion="")
    for(const turn of [0,1,2]){
      await p.evaluate(async turn=>{
        const api=window.__worldMap
        api.instant(!document.documentElement.hasAttribute('data-motion'))
        api.unpin()
        if(turn===1) await api.orbit(34,48,50)
        if(turn===2) await api.orbit(90,90,50)
        api.fit()
        api.zoom(api.state().k*3.5)
        api.pin("piece","portal")
      },turn)
      let prev
      let angle
      for(const name of ['portal','gateway','hub','payments','sqlserver','oracle','sqlserver','payments','contracts','hub','gateway','portal']){
        if(prev)await press(p.locator('.world-evidence.pinned [data-pin-kind="piece"][data-pin-id="'+name+'"]').first())
        await measure(name,turn,prev)
        if(angle)assert.deepEqual(measures.at(-1).angle,angle)
        angle=measures.at(-1).angle
        prev=name
      }
    }
    if(mode!=="base"){
      // The same frame coming from each of three neighbours and from an unrelated jump.
      const compare=await p.evaluate(()=>{
        const w=window.__worldMap
        w.instant(true)
        return ["gateway","contracts","payments","oracle"].map(a=>{
          w.pin("piece",a)
          w.pin("piece","hub")
          return w.camera()
        })
      })
      for(const c of compare)assert.deepEqual(c,compare[0])
      const counts=()=>p.evaluate(()=>[...document.querySelectorAll('.w-road-group:not(.quiet)')].length)
      const clear=p.locator('[data-act="structure"]')
      await press(clear)
      assert.equal(await counts(),0)
      await press(p.locator('[data-act="flow"]'))
      const total=await counts()
      await press(clear)
      assert(total>=8)
      await p.evaluate(()=>window.__worldMap.pin("piece","gateway"))
      const count=await counts()
      await press(p.locator('.world-evidence [data-pin-id="hub"]').first())
      assert(await counts()>count)
      const pos=await p.evaluate(()=>window.__worldMap.screenPointOf('hub'))
      if(width<600)await p.touchscreen.tap(...pos)
      else await p.mouse.click(...pos)
      await wait(60)
      const unpinned=await p.evaluate(()=>window.__worldMap.state().pinned)
      assert.equal(unpinned,null)
      assert.equal(await counts(),count)
      await press(clear)
      assert.equal(await counts(),0)
    }
    fs.writeFileSync(join(folder,width+'.json'),JSON.stringify(measures,null,2))
    console.log(width,measures.length,measures.reduce((a,m)=>a+m.count,0),measures.filter(m=>m.fails.length).length,measures.flatMap(m=>m.fails).length,measures.flatMap(m=>m.closer).length)
    if(mode!=='base')assert.equal(measures.flatMap(m=>m.fails).length,0)
   } catch(e) {await shot("error");throw e} finally {await p.close()}
  }
  assert.deepEqual(problems,[])
 } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
