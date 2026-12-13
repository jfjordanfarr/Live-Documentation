// Read a rendered frame, including the ink between each file and its door. Link counts cannot see a hole.
const {resolve,join}=require("node:path")
const {mkdirSync,writeFileSync}=require("node:fs")
const {pathToFileURL}=require("node:url")
const assert=require("node:assert/strict")
const {chromium}=require("playwright")
const {jpegjs}=require(resolve("node_modules/playwright-core/lib/utilsBundle.js"))
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const {Time}=require(resolve("scripts/motion-sheet/stepped-clock.ts"))
const [file,dir,width="1366",rate="32"]=process.argv.slice(2)
const errors=[],report=[]
mkdirSync(dir,{recursive:true})
function inspect(frame,shot){
  const {points,clip,colours}=frame
  const image=jpegjs.decode(shot,{useTArray:true})
  const ink=(x,y)=>{
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const at=(image.width*(Math.floor(y)+j)+Math.floor(x)+i)*4
      if(colours.some(c=>Math.hypot(...c.map((v,k)=>v-image.data[at+k]))<92))return true
    }
    return false
  }
  const samples=[0,0,0],missed=[0,0,0]
  let longest=0,run=0
  for(let i=1;i<points.length;i++){
    const leg=i===1?0:i===points.length-1?2:1
    const [x,y]=points[i-1], [u,v]=points[i]
    const n=Math.ceil(Math.hypot(u-x,v-y))
    for(let j=0;j<n;j++){
      const a=x+(u-x)*j/n,b=y+(v-y)*j/n
      if(a<clip.left+2||a>clip.right-2||b<clip.top+2||b>clip.bottom-2)continue
      if([1,points.length-2].some(k=>Math.hypot(a-points[k][0],b-points[k][1])<=9))continue
      samples[leg]++
      if(ink(a,b))run=0
      else{missed[leg]++;longest=Math.max(longest,++run)}
    }
  }
  return [...samples,...missed,longest]
}
function frame(){
  const name=document.body.dataset.journey??"rest"
  const layer=document.querySelector("#through"),live=document.querySelector("#travel-room")
  if(!layer)return {name}
  const path=layer.querySelector("path#through-line")
  if(!path.hasAttribute("d"))return {name}
  const box=layer.getBoundingClientRect()
  const points=path.getAttribute("d").slice(1).split("L").map(v=>v.split(",").map((n,i)=>Number(n)+(i?box.y:box.x)))
  const inside=([x,y])=>x>=box.left&&x<=box.right&&y>=box.top&&y<=box.bottom
  const colours=Array.from(layer.querySelectorAll("stop"),n=>getComputedStyle(n).stopColor.match(/\d+/g).map(Number))
  const limits=[0,1,points.length-2,points.length-1].map(i=>points[i])
  const ports=["offers:gateway:POST api/payments","uses:portal:gateway"].map((key,i)=>{
    const r=document.querySelector('[data-door="'+key+'"] .w-door').getBoundingClientRect()
    return Math.hypot(r.x+r.width/2-limits[i+1][0],r.y+r.height/2-limits[i+1][1])
  })
  const ids=Array.from(layer.querySelectorAll("[data-file]"),n=>n.dataset.file)
  return {name,ids,points,colours,clip:box.toJSON(),all:limits.every(inside),ports,opacity:+getComputedStyle(layer).opacity,
    mask:getComputedStyle(live).clipPath,edge:document.body.dataset.crossing}
}
async function run(){
  const browser=await chromium.launch(browserLaunchOptions())
  try{
    const p=await browser.newPage({offline:true,viewport:{width:+width,height:+width<600?844:640},reducedMotion:"reduce"})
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
    for(let step=1;step<=20;step++){
      assert.equal(await p.locator(".pathfind-step-counter").innerText(),step+" / 23")
      if(step!==3&&step!==20){await next();await clock.move(1056);continue}
      await p.emulateMedia({reducedMotion:"no-preference"})
      await clock.move(512)
      let prev
      for(let i=0;i*rate<10500;i++){
        if(i===1)await next()
        const row=await p.evaluate(frame)
        if(prev!==row.name)console.log(step,i,row.name,row.ids,row.ports,row.colours,errors)
        prev=row.name
        const jpg=await p.screenshot({path:join(dir,step+"-"+String(i).padStart(3,"0")+".jpg"),quality:95})
        if(row.points&&["departure","look","outside","arrival"].includes(row.name)){
          assert(row.edge.includes("POST api/payments"))
          assert.deepEqual(row.ids,["Gateway/Controllers/PaymentsController.cs","Portal/Services/GatewayClient.cs"])
          assert.equal(row.mask,"none")
          report.push([step,i,row.name,+row.all,row.opacity,...row.ports.map(x=>+x.toFixed(2)),...inspect(row,jpg)])
        }
        if(row.name==="rest"&&i*rate>2000)break
        await clock.move(+rate)
      }
      await p.emulateMedia({reducedMotion:"reduce"})
      await clock.move(1440)
    }
    writeFileSync(join(dir,"pixels.tsv"),report.map(row=>row.join("\t")).join("\n")+"\n")
    assert.deepEqual(errors,[])
    for(const step of [3,20]){
      const rows=report.filter(r=>r[0]===step)
      console.log(step,rows.length,"frames,",rows.filter(r=>r[3]).length,"both ends,",Math.max(...rows.map(r=>r.at(-1))),"longest colour gap")
      assert(rows.some(r=>r[3]))
      assert(rows.every(r=>r[4]===1&&r[5]<1&&r[6]<1))
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
