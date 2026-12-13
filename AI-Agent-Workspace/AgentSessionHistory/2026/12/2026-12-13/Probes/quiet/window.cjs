// Follow the same POST wire in both directions and compare the two projections at the glass.
const {resolve,join}=require("node:path")
const {mkdirSync,writeFileSync}=require("node:fs")
const {pathToFileURL}=require("node:url")
const assert=require("node:assert/strict")
const {chromium}=require("playwright")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const {Time}=require(resolve("scripts/motion-sheet/stepped-clock.ts"))
const [file,dir,mode]=process.argv.slice(2)
const film=mode==="film"
const errors=[]
mkdirSync(dir,{recursive:true})
async function run(){
  const browser=await chromium.launch(browserLaunchOptions())
  try{
    const p=await browser.newPage({offline:true,viewport:{width:1366,height:640},reducedMotion:"reduce"})
    p.on("pageerror",e=>errors.push(e.message))
    p.on("console",m=>{if(m.type()==="error"||m.text().includes("interrupted"))errors.push(m.text())})
    p.on("request",r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    await p.clock.install()
    await p.goto(pathToFileURL(resolve(file)).href)
    await p.waitForSelector("#brief[open]")
    const clock=new Time(p,await p.context().newCDPSession(p))
    await clock.freeze()
    const next=()=>p.evaluate(()=>document.querySelector('[data-step="1"]').click())
    await p.evaluate(()=>document.querySelector('#brief a[href$="#payment"]').click())
    await clock.move(1344)
    const report=[]
    for(let step=1;step<=20;step++){
      const crossing=step===3||step===20
      assert.equal(await p.locator(".pathfind-step-counter").innerText(),step+" / 23")
      if(!crossing){await next();await clock.move(1056);continue}
      await p.emulateMedia({reducedMotion:"no-preference"})
      await clock.move(512)
      const interval=film?32:80
      let prev="",systems=[]
      for(let i=0;i*interval<10200;i++){
        if(i===1)await next()
        const row=await p.evaluate(()=>{
          const name=document.body.dataset.journey??"rest"
          const live=document.querySelector("#travel-room")
          if(!live||!["departure","arrival"].includes(name))return {name}
          const id=live.dataset.system, t=+live.dataset.travel
          if(t>.28)return {name}
          const panel=document.querySelector('.w-piece[data-piece="'+id+'"] foreignObject')
          const b=panel.querySelector("canvas").getBoundingClientRect()
          const targets=JSON.parse(live.dataset.threshold)
          const points=JSON.parse(panel.dataset.points)
          const errors=points.map(({id,x,y})=>{
            const v=targets.find(n=>n.id===id)
            return Math.hypot(b.x+b.width*(.5+x/160)-v.x,b.y+b.height*(.5+y/160)-v.y)
          })
          const beams=JSON.parse(panel.dataset.rays), rooms=JSON.parse(live.dataset.rays)
          const lights=beams.map(r=>{
            const pair=rooms.find(b=>b.fileIds.join()===r.fileIds.join())
            return pair?Math.max(...["anchor","target"].map(k=>Math.hypot(...r[k].map((v,i)=>v-pair[k][i])))):Infinity
          })
          const ink=document.querySelector("#threshold-wire path")
          const real=document.querySelector(".travelling-wire")
          const point=(path,t)=>path.getPointAtLength(t*path.getTotalLength()).matrixTransform(path.getScreenCTM())
          const gap=Math.max(...[0,.5,1].map(t=>{
            const a=point(ink,t), b=point(real,t)
            return Math.hypot(a.x-b.x,a.y-b.y)
          }))
          return {name,id,t,files:points.length,error:Math.max(...errors),rays:beams.length,live:rooms.length,
            light:Math.max(0,...lights),gap,edge:document.body.dataset.crossing}
        })
        if(film||i%4===0||prev!==row.name||row.id)
          await p.screenshot({path:join(dir,step+"-"+String(i).padStart(3,"0")+".jpg"),quality:95})
        if(row.id){
          report.push([step,i,row.name,row.id,row.t,row.files,row.error,row.rays,row.live,row.light,row.gap,row.edge])
          if(systems.at(-1)!==row.id)systems.push(row.id)
        }
        if(row.name==="rest"&&i*interval>2000)break
        prev=row.name
        await clock.move(interval)
      }
      console.log(step,systems,report.at(-1))
      assert.deepEqual(systems,step===3?["portal","gateway"]:["gateway","portal"])
      await p.emulateMedia({reducedMotion:"reduce"})
      await clock.move(1440)
    }
    writeFileSync(join(dir,"window.tsv"),report.map(row=>row.join("\t")).join("\n")+"\n")
    for(const row of report){
      assert(row[6]<1&&row[7]===row[8]&&row[9]<.01&&row[10]<1&&row[11].includes("POST api/payments"),JSON.stringify(row))
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
