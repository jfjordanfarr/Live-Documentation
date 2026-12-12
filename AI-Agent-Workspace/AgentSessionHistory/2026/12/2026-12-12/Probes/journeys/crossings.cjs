// Replay the two POST crossings with script time and browser animations stepped together.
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
   try {

    const {Time}=require(resolve('scripts/motion-sheet/stepped-clock.ts'))
    await p.clock.install()
    await p.goto(pathToFileURL(resolve(file)).href)
    await p.waitForSelector('#brief[open]')
    const time=new Time(p,await p.context().newCDPSession(p))
    await time.freeze()
    const click=sel=>p.evaluate(sel=>document.querySelector(sel).click(),sel)
    if(mode==="skins")await click("#show-skins")
    await click('#brief a[href$="#payment"]')
    await time.move(3200)
    const next=()=>click('[data-step="1"]')
    let frame=0
    const rows=[]
    for(let n=2;n<=21;n++){
      if(n!==4&&n!==21){
        await next()
        for(let i=0;i<13;i++){
          await time.move(400)
          if(await p.evaluate(()=>!document.body.dataset.journey))break
        }
        await time.move(300)
        continue
      }
      assert.equal(await p.locator(".pathfind-step-counter").innerText(),(n-1)+" / 23")
      for(let sample=-5;sample<180;sample++){
        if(sample===0)await next()
        const row=await p.evaluate(()=>{
          const t=document.body.dataset.journey,room=document.getElementById('travel-room')
          const m=document.getElementById('travel-marker')
          const door=document.querySelector('[data-door="offers:gateway:POST api/payments"] .w-door')
          const b=room.getBoundingClientRect()
          const pos=el=>{
            const r=el.getBoundingClientRect()
            return [(r.left+r.right)/2,(r.top+r.bottom)/2].map(n=>Math.round(n*10)/10)
          }
          const k=b.width/room.offsetWidth
          const radius=parseFloat(room.style.getPropertyValue('--radius'))*k
          const actual=room.dataset.role
          const key=actual==='offers'?door:document.querySelector('[data-door="uses:portal:gateway"] .w-door')
          const both=!!actual&&t==="look"
          const delta=both?Math.hypot(...pos(key).map((x,i)=>x-pos(room)[i])):null
          const stage=t||"rest"
          return {stage,file:room.hidden?undefined:room.dataset.file,role:actual,
            ...(room.dataset.skin==="true" && !room.hidden ? {film:+room.dataset.film} : {}),
            thumbnail:room.hasAttribute("data-thumbnail"),radius:actual?Math.round(radius):undefined,
            scale:actual?+k.toFixed(3):undefined,offset:both?+delta.toFixed(2):undefined,
            mark:m.hidden?undefined:pos(m),step:parseInt(document.querySelector(".pathfind-step-counter").innerText)}
        })
        rows.push({frame,trip:n,ms:sample*32,...row})
        await p.screenshot({type:"jpeg",quality:90,path:join(folder,String(frame++).padStart(4,"0")+".jpg")})
        if(sample>8 && rows.slice(-8).every(r=>r.stage==='rest'))break
        await time.move(16)
        await time.move(16)
      }
      const samples=rows.filter(r=>r.trip===n)
      const sequence=samples.filter((r,i)=>r.stage!==samples[i-1]?.stage).map(r=>r.stage)
      const offset=Math.max(...samples.map(r=>r.offset||0))
      console.log(n,samples.length,sequence.join(" "),offset,samples.at(-1).step)
      fs.writeFileSync(join(folder,'crossings.json'),JSON.stringify(rows))
      assert.equal(samples.at(-1).step,n)
      assert.equal(samples.at(-1).stage,'rest')
      assert(samples.some(s=>s.mark))
      const approaches=samples.filter(s=>s.stage==="look")
      assert(approaches.length>1 && approaches.every(s=>s.offset<=.1))
      if(mode==="skins")assert(approaches.every(s=>s.film>0))
    }
   } catch(e) {await shot("error");throw e} finally {await p.close()}
  }
  assert.deepEqual(problems,[])
 } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
