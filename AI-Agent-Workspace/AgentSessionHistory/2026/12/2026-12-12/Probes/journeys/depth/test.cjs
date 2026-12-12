// Photograph and measure the same three cards during both sides of a live guided crossing.
const {resolve,join}=require("node:path"),fs=require("node:fs"),assert=require("node:assert/strict")
const {pathToFileURL}=require("node:url")
const {Time}=require(resolve("scripts/motion-sheet/stepped-clock.ts"))
const {chromium}=require("playwright")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const [file,folder,widths="1366,390",tilt="52"]=process.argv.slice(2)
const issues=[]
fs.mkdirSync(folder,{recursive:true})
async function run() {
 const browser=await chromium.launch(browserLaunchOptions())
 try {
  for(const width of widths.split(",").map(Number)){
    const p=await browser.newPage({offline:true,viewport:{width,height:width===1366?640:width<500?844:800},hasTouch:width<600})
    p.on("pageerror",e=>{console.log(e.message);issues.push(e.message)})
    p.on("console",m=>{if(m.text().includes("interrupted")){console.log(m.text());issues.push(m.text())}})
    p.on("request",r=>{if(/^https?:/.test(r.url()))issues.push(r.url())})
    await p.clock.install()
    await p.goto(pathToFileURL(resolve(file)).href)
    await p.waitForSelector("#brief[open]")
    const time=new Time(p,await p.context().newCDPSession(p))
    await time.freeze()
    await p.evaluate(t=>document.documentElement.dataset.tilt=t,tilt)
    const click=s=>p.evaluate(s=>document.querySelector(s).click(),s)
    async function runUntilRest(){
      for(let i=0;i<20;i++){
         await time.move(400)
         if(await p.evaluate(()=>!document.body.dataset.journey))return
      }
      throw Error("journey")
    }
    const next=()=>click('[data-step="1"]')
    await click('#brief a[href$="#payment"]')
    await runUntilRest()
    await time.move(500)
    for(let i=1;i<3;i++){await next();await runUntilRest();await time.move(400)}
    const rows=[]
    await p.evaluate(()=>{
      window.observeFolds=[]
      const frame=()=>{
        const layer=document.querySelector(".perspective-transition")
        if(layer){
          const r=layer.getBoundingClientRect()
          const tags=[...layer.querySelectorAll(".force-graph-label")].map(e=>{
            const box=e.getBoundingClientRect()
            return {id:e.dataset.nodeId,alpha:+e.style.opacity,x:box.x-r.x,y:box.y-r.y,w:box.width,h:box.height}
          })
          window.observeFolds.push({file:document.querySelector("#travel-room").dataset.file,elapsed:+layer.dataset.progress,turn:+layer.dataset.tilt,w:r.width,h:r.height,tags})
        }
        requestAnimationFrame(frame)
      }
      frame()
    })
    let last
    const sample=async()=>{
      const row=await p.evaluate(()=>{
        const layer=document.querySelector(".perspective-transition")
        const step=document.querySelector(".pathfind-step-counter").innerText
        const labels=[...document.querySelectorAll(".perspective-transition .force-graph-label")].map(e=>{
          const r=e.getBoundingClientRect()
          return {id:e.dataset.nodeId,x:r.x,y:r.y,w:r.width,h:r.height,alpha:+e.style.opacity}
        })
        return {step,labels,phase:document.body.dataset.journey,t:layer&&+layer.dataset.progress,turn:layer&&+layer.dataset.tilt,f:layer&&+layer.dataset.wireFold}
      })
      if(last!==row.phase)console.log(width,rows.length,row.phase,row.step)
      last=row.phase
      const idx=rows.length
      if(row.phase==="fold"||!row.phase)
        await p.screenshot({path:join(folder,width+"-"+idx+".jpg"),quality:94})
      rows.push(row)
    }
    await sample()
    await next()
    for(let i=0;i<80;i++){
       await sample()
       if(rows.length>3&&!last)break
       await time.move(last==="fold"?96:200)
    }
    await time.move(160)
    await sample()
    fs.writeFileSync(join(folder,width+".json"),JSON.stringify(rows))
    const frames=await p.evaluate(()=>window.observeFolds)
    fs.writeFileSync(join(folder,width+"-motion.json"),JSON.stringify(frames))
    const collisions=[]
    const seen={}
    for(const f of frames){
      const visible=f.tags.filter(r=>r.alpha>.05)
      visible.forEach((r,i)=>{
        if(r.x>=0&&r.y>=0&&r.x+r.w<=f.w&&r.y+r.h<=f.h)seen[r.id]=(seen[r.id]??0)+1
        for(const s of visible.slice(i+1))if(r.x<s.x+s.w&&r.y<s.y+s.h&&r.x+r.w>s.x&&r.y+r.h>s.y)collisions.push([f.elapsed,r.id,s.id])
      })
    }
    console.log(width,frames.length,seen,collisions.length?collisions:"no label clashes")
    assert.equal(rows.at(-1).step,"4 / 23")
    assert.equal(issues.length,0)
    await p.close()
  }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
