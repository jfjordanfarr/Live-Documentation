// See the subject move between expanding a connected group, turning it and folding it back.
const fs = require("node:fs")
const { chromium } = require("playwright")
const root = process.cwd() + "/"
const { browserLaunchOptions } = require(root + "tests/e2e/browser-launch.ts")
const { observeGraph, renderedNodes } = require(root + "tests/e2e/force-graph-observation.ts")
const { Time, TICK } = require(root + "scripts/motion-sheet/stepped-clock.ts")
const { compressSnapshot, DEFAULT_SNAPSHOT } = require(root + "packages/explorer/src/client/persistence/compressed-url-state.ts")
const [base, out, example = "rosetta", mode = "pictures", loops = "1"] = process.argv.slice(2)
const file = ({rosetta:"tests/integration/programs/rosetta-manifest.json", estate:"Gateway/Web.config",
  config:"packages/engine/src/config/liveDocumentationConfig.ts", branch:"tests/integration/programs/c/rosetta/expected/compiler-edges.json"})[example] ?? example
const real = mode === "real"
const distance = (a,b) => Math.hypot(a.x - b.x, a.y - b.y)
const round = n => Math.round(n * 100) / 100
async function read(page) {
  const nodes = await renderedNodes(page)
  const info = await page.evaluate(name => {
    const {camera} = window.renderedGraph
    const canvas = document.querySelector("#graph-svg canvas").getBoundingClientRect()
    const title = [...document.querySelectorAll(".force-graph-label, .force-graph-focus")].find(el=>el.dataset.nodeId===name && el.offsetWidth && getComputedStyle(el).visibility==="visible")
    const rect = title?.getBoundingClientRect()
    const reserved = [...document.querySelectorAll(".perspective-controls, #controls, #pin-tray")].map(e=>e.getBoundingClientRect().toJSON())
    return { busy: document.querySelector("#graph-svg").getAttribute("aria-busy")==="true",
      at: performance.now(), camera: Array.from(camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse).elements),
      angle: camera.quaternion.toArray(), canvas: canvas.toJSON(), reserved, label: rect && {x:rect.x,y:rect.y,w:rect.width,h:rect.height} }
  }, file)
  const {canvas:c, reserved} = info
  const visible = nodes.filter(n=>n.opacity > 0 && n.screenRadius > 0)
  const inside = n=>n.x>c.left && n.x<c.right && n.y>c.top && n.y<c.bottom && !reserved.some(b=>n.x>b.left && n.x<b.right && n.y>b.top && n.y<b.bottom)
  const focus=visible.find(n=>n.id===file)
  return {...info, focus, present:!!focus && inside(focus), count:visible.length, clear:visible.filter(inside).length,
    nodes:new Map(visible.map(n=>[n.id,n]))}
}
function project({x,y,z}, {camera:m,canvas:c}) {
  const val=i=>x*m[i]+y*m[4+i]+z*m[8+i]+m[12+i]
  return {x:c.left+(1+val(0)/val(3))*c.width/2,y:c.top+(1-val(1)/val(3))*c.height/2}
}
function report(event, frames) {
 const start=frames[0], end=frames.at(-1)
 const staying=[...start.nodes.keys()].filter(id=>end.nodes.has(id))
 const series=frames.map((now,i)=>{
   const prev=frames[i-1]??now
   const here=staying.filter(id=>now.nodes.has(id)&&prev.nodes.has(id))
   const max=f=>round(Math.max(0,...here.map(id=>f(now.nodes.get(id),prev.nodes.get(id)))))
   const step=max(distance)
   return {ms:round(now.at-start.at),count:now.count,clear:now.clear,present:now.present,label:!!now.label,
     dx:now.focus && round(now.focus.x-start.focus.x),dy:now.focus && round(now.focus.y-start.focus.y),
     radius:now.focus && round(now.focus.screenRadius),busy:now.busy,step,
     focusStep:now.focus && prev.focus ?round(distance(now.focus,prev.focus)):null,
     labelStep:now.label&&prev.label?round(distance(now.label,prev.label)):null,
     drift:now.focus?round(distance(now.focus,start.focus)):null,
     layout:max((a,b)=>distance(project(a.world,prev),b)),camera:max((a,b)=>distance(project(b.world,now),b))}
 })
 const worst=k=>series.reduce((a,b)=>b[k]>a[k]?b:a)
 const peak=k=>[worst(k)[k],worst(k).ms]
 const summary={event,ms:series.at(-1).ms,remaining:staying.length,clear:end.clear,count:end.count,miss:series.filter(f=>!f.present).length,
    unlabelled:series.filter(f=>!f.label).length, subject:peak("focusStep"),drift:peak("drift"),end:series.at(-1).drift,
    label:peak("labelStep"),step:peak("step"),camera:peak("camera"),layout:peak("layout"),
    turned:round(360*Math.acos(Math.min(1,Math.abs(end.angle.reduce((sum,v,i)=>sum+v*start.angle[i],0))))/Math.PI)}
 console.log(JSON.stringify(summary))
 return {summary,series}
}
async function visit(browser){
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 const cdp=await page.context().newCDPSession(page)
 page.on("pageerror",err=>console.error(err))
 await page.addInitScript("globalThis.__name = v=>v")
 await observeGraph(page)
 if(!real) {await page.clock.install();await cdp.send("Animation.enable")}
 const cold=process.argv[7]==="expanded"
 const state={...DEFAULT_SNAPSHOT,connectedGroup:cold,view:"map",perspective:"3d",spatialLayout:"flow",selectedNodeId:file}
 await page.goto(base+"?s="+compressSnapshot(state))
 await page.waitForSelector('#graph-svg[aria-busy="false"]')
 await page.waitForTimeout(1700)
 const clock=new Time(page,cdp)
 if(!real)await clock.freeze();
 const output={file,tick:TICK,events:[]}
 fs.mkdirSync(out,{recursive:true})
 const initial=await read(page)
 const toggle=async value=>page.evaluate(value=>{
    const button=document.querySelector('button[aria-label="Connected group"]')
    if(!button&&window.trialExpand) return window.trialExpand(value)
    if(!button||button.disabled) throw Error("Cannot expand here")
    button.click()
    if(button.getAttribute("aria-pressed")!==String(value)) throw Error("Scope did not change")
 },value)
 const shots=mode==="pictures"
 let index=0
 const picture=async()=>{if(shots)await page.screenshot({path:out+"/"+String(index++).padStart(4,"0")+".jpg",quality:92,caret:"hide"})}
 await picture()
 const action=async(event,go)=>{
   const frames=[await read(page)]
   if(real)await page.evaluate(()=>{
     const times=window.times=[]
     const record=()=>{times.push(performance.now());if(times===window.times)requestAnimationFrame(record)}
     record()
   })
   await go()
   if(real){
    await page.waitForTimeout(2300)
    const times=await page.evaluate(()=>{const t=window.times;window.times=null;return t})
    const gaps=times.slice(1).map((n,i)=>round(n-times[i]))
    const end=await read(page)
    const summary={event,frames:gaps.length,over50:gaps.filter(n=>n>50).length,max:Math.max(...gaps),clear:end.clear,count:end.count}
    console.log(summary);output.events.push({summary,gaps})
   } else {
    let quiet=0
    for(let i=0;i<240&&quiet<8;i++){
     await clock.move(TICK)
     const f=await read(page), prev=frames.at(-1)
     await picture()
     quiet=(!f.busy&&i>=45&&f.count===prev.count&&f.focus&&prev.focus&&distance(f.focus,prev.focus)<0.001
       &&f.camera.every((v,j)=>Math.abs(v-prev.camera[j])<1e-5))?quiet+1:0
     frames.push(f)
    }
    const result=report(event,frames)
    output.events.push(result)
   }
   fs.writeFileSync(out+"/motion.json",JSON.stringify(output))
 }
 for(let i=0;i<Number(loops);i++){
   if(cold)await action("fold",()=>toggle(false))
   await action("open",()=>toggle(true))
   if(i===0){
    await page.mouse.move(1150,245)
    await page.mouse.down()
    const frames=real?[]:[await read(page)]
    for(let j=1;j<=20;j++){
      await page.mouse.move(1150-j*8,245+j*2)
      if(!real){await clock.move(TICK);frames.push(await read(page));await picture()}else await page.waitForTimeout(16)
    }
    if(!real)output.events.push(report("orbit",frames))
    await page.mouse.up()
    await action("release",async()=>{})
   }
   if(!cold)await action("fold",()=>toggle(false))
   const final=await read(page)
   console.log("Return",i+1,round(distance(final.focus,initial.focus)),final.count===initial.count && [...final.nodes.keys()].every(n=>initial.nodes.has(n)))
 }
 await page.close()
}
;(async()=>{const browser=await chromium.launch(browserLaunchOptions());try {await visit(browser)}finally{await browser.close()}})()
