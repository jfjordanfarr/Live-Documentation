// Exercise transitions in the offline study, including real touch at 390 px. Report motion of visible file centres.
const fs=require("node:fs")
const {chromium}=require("playwright")
const {browserLaunchOptions}=require(require("node:path").resolve("tests/e2e/browser-launch.ts"))
const {resolve,join}=require("node:path")
const {pathToFileURL}=require("node:url")
const assert=require("node:assert/strict")
const [file,folder,widths="1280,390,320"]=process.argv.slice(2)
fs.mkdirSync(folder,{recursive:true})

async function run(){
 const browser=await chromium.launch(browserLaunchOptions())
 const issues=[]
 try{
  for(const width of widths.split(",").map(Number)){
   const mobile=width<600
   const page=await browser.newPage({viewport:{width,height:width===320?640:mobile?844:800},offline:true,hasTouch:mobile})
   page.setDefaultTimeout(6500)
   page.on("pageerror",e=>issues.push(String(e)))
   page.on("console",m=>{if(m.type()==="error")issues.push(m.text())})
   page.on("request",r=>{if(/^https?:/.test(r.url()))issues.push(r.url())})
   await page.goto(pathToFileURL(resolve(file)).href)
   const picture=id=>page.screenshot({path:join(folder,width+"-"+id+".jpg"),quality:92})
   const read=()=>page.evaluate(()=>window.cellScene())
   const click=async(selector)=>{
     const button=page.locator(selector)
     if(mobile)await button.tap()
     else await button.click()
     await page.waitForFunction(()=>window.cellScene().rest)
   }
   const state=async(name)=>{
    const result=await page.evaluate(()=>{
     const bad=[]
     for(const item of document.querySelectorAll("button,select,canvas,#rootPath,#stats,#status")){
       const b=item.getBoundingClientRect()
       if(!b.width||!b.height)continue
       if(b.x<-.1||b.right>innerWidth+.1||b.bottom>innerHeight+.1||b.y<-.1)bad.push([item.id||item.textContent,b.x,b.y,b.right,b.bottom])
     }
     return bad
    })
    assert.deepEqual(result,[],name+" bounds "+JSON.stringify(result))
    await picture(name)
    return read()
   }
   const choose=async key=>{
     await page.selectOption("#case",key)
     await page.waitForFunction(k=>window.cellScene().key===k&&window.cellScene().rest,key)
   }
   await page.waitForFunction(()=>window.cellScene?.().rest)
   const report=[]
   const watch=async(id,selector)=>{
    await page.evaluate(()=>{
      window.snaps=[]
      function tick(){
        if(!window.snaps)return
        window.snaps.push(window.cellScene())
        requestAnimationFrame(tick)
      }
      tick()
    })
    await click(selector)
    const frames=await page.evaluate(()=>{const list=window.snaps;window.snaps=null;return list})
    const base=frames[0]
    const drift=Math.max(...frames.flatMap(sample=>sample.files.map((p,i)=>Math.hypot(p.x+sample.origin[0]-base.files[i].x-base.origin[0],p.y+sample.origin[1]-base.files[i].y-base.origin[1]))))
    report.push({id,frames:frames.length,maxPixels:drift})
    assert(drift<.01,id+" shifted "+drift)
   }
   let base=await state("c")
   assert.equal(base.links.length,15)
   assert.deepEqual(base.cut.map(g=>g.length),[7,4])
   await click("#probe")
   await state("trace")
   if(!mobile)assert.equal(await page.locator(".tag:visible").count(),2)
   await watch("compiler",'[data-key="compiler"]')
   const other=await state("compiler")
   assert.equal(other.links.length,27)
   const crossing=other.links.filter(([a,b])=>base.cut[0].includes(a)!==base.cut[0].includes(b))
   assert.equal(crossing.length,7)
   await watch("pop","#pop")
   await state("open")
   await watch("wrap","#pop")
   for(const name of ["sphere","convex","close","linked"]){
    await watch(name,'[data-key="'+name+'"]')
    if(width===1280)await picture("c-"+name)
   }
   const compilerSurface=(await read()).triangles
   await watch("linked scan",'[data-key="scan"]')
   assert.notEqual((await read()).triangles,compilerSurface)
   await state("c-linked-scan")
   await watch("loose",'[data-key="loose"]')
   const point=base.files[5]
   if(mobile)await page.touchscreen.tap(point.x+base.origin[0],point.y+base.origin[1])
   else await page.mouse.click(point.x+base.origin[0],point.y+base.origin[1])
   const before=await state("file")
   assert.equal(before.focus,5)
   await click("#openFile")
   assert((await state("inside")).inside)
   assert.deepEqual((await page.locator(".tag:visible").allTextContents()).sort(),["helpers.h","processor.c","processor.h"])
   await click("#openFile")
   const back=await read()
   const delta=Math.max(...back.files.map((p,i)=>Math.hypot(p.x-before.files[i].x,p.y-before.files[i].y)))
   assert(delta<.01,"Back drift "+delta)
   await page.locator("canvas").focus()
   for(let i=0;i<4;i++)await page.keyboard.press("ArrowRight")
   const turned=await state("turned")
   assert(Math.abs(turned.camera[0]-back.camera[0])>1)
   await watch("turned pop","#pop")
   await click("#home")
   await choose("go")
   const go=await state("go")
   assert.deepEqual(go.cut.map(g=>g.length),[13,8])
   await watch("go linked",'[data-key="linked"]')
   await state("go-linked")
   for(const label of ["depot","rosetta"]){
    await watch(label,"#probe")
    assert((await page.locator("#status").innerText()).startsWith(label))
    await state("go-"+label)
   }
   await click('[data-key="loose"]')
   await choose("rust")
   await state("rust")
   await click('[data-key="structure"]')
   await click('[data-key="close"]')
   await state("rust-tight")
   await click("#legend")
   assert(await page.locator("#info").isVisible())
   await click("#dismiss")
   await page.emulateMedia({reducedMotion:"reduce"})
   const visits=await page.evaluate(async()=>{
      const $=id=>document.getElementById(id)
      const frame=()=>new Promise(r=>requestAnimationFrame(r))
      const rest=async()=>{await frame();while(!window.cellScene().rest)await frame()}
      const results=[]
      for(const c of $("case").options){
        location.hash=c.value
        while(window.cellScene().key!==c.value)await frame()
        $("layout").querySelector('[data-key="flow"]').click()
        $("shapes").querySelector('[data-key="loose"]').click()
        $("home").click()
        await rest()
        const original=window.cellScene()
        let count=0,minimum=Infinity,occluded=0
        for(let i=0;i<original.files.length;i++){
          $("file").value=String(i)
          $("file").dispatchEvent(new Event("change"))
          if(i===0)$("openFile").click()
          await rest()
          const state=window.cellScene()
          if(!state.inside||state.focus!==i)throw Error("Did not select "+state.files[i].id)
          const ids=new Set([i,...state.links.filter(p=>p.includes(i)).flat()])
          const [cx,cy,cz]=state.camera
          if(Math.abs(cx-state.target[0])+Math.abs(cy-state.target[1])>1e-6)throw Error("Home bearing")
          const w=$("view").clientWidth,h=$("view").clientHeight
          const f=h/(2*Math.tan(17*Math.PI/180))
          for(const j of ids){
            count++
            // Independently project the extreme tangents of each sphere from this initial bearing.
            const {p:[x,y,z],radius:r}=state.files[j]
            const d=cz-z
            if(d<=r)throw Error("Behind camera")
            function margin(v,half){
              return half-f*(Math.abs(v)*d+r*Math.sqrt(d*d+v*v-r*r))/(d*d-r*r)
            }
            minimum=Math.min(minimum,margin(x-cx,w/2),margin(y-cy,h/2))
          }
          const ray=state.files[i].p.map((x,j)=>x-state.camera[j])
          const len=Math.hypot(...ray)
          if(state.files.some((o,j)=>{
            if(i===j)return false
            const v=o.p.map((x,k)=>x-state.camera[k])
            const t=v.reduce((s,x,k)=>s+x*ray[k]/len,0)
            return t>0&&t<len&&Math.hypot(...v.map((x,k)=>x-t*ray[k]/len))<o.radius
          }))occluded++
        }
        $("openFile").click()
        await rest()
        const back=window.cellScene()
        const drift=Math.max(...back.files.map((q,i)=>Math.hypot(q.x-original.files[i].x,q.y-original.files[i].y)))
        results.push({case:c.value,visits:original.files.length,spheres:count,minClearance:minimum,centreBehindAnother:occluded,drift})
      }
      return results
   })
   fs.writeFileSync(join(folder,width+"-neighbours.json"),JSON.stringify(visits,null,2)+"\n")
   assert(visits.every(s=>s.minClearance>0&&s.drift<.01))
   if(width===1280){
    const checks=await page.evaluate(async()=>{
      const frame=()=>new Promise(r=>requestAnimationFrame(r))
      const rest=async()=>{await frame();while(!window.cellScene().rest)await frame()}
      const rows=[]
      for(const c of document.querySelectorAll("#case option")){
        location.hash=c.value
        while(window.cellScene().key!==c.value)await frame()
        await rest()
        for(const mode of document.querySelectorAll("#layout button")){
          mode.click()
          await rest()
          for(const skin of document.querySelectorAll("#shapes button")){
            skin.click()
            await rest()
            const before=window.cellScene()
            document.querySelector("#pop").click()
            await rest()
            const after=window.cellScene()
            const motion=Math.max(...before.files.map((q,i)=>Math.hypot(q.x-after.files[i].x,q.y-after.files[i].y)))
            rows.push({key:before.key,layout:before.layout,skin:before.shape,count:before.files.length,pairs:before.links.length,motion,popped:after.popped})
          }
        }
      }
      return rows
    })
    fs.writeFileSync(join(folder,"surfaces.json"),JSON.stringify(checks)+"\n")
    assert.equal(checks.length,90)
    assert(checks.every(s=>s.popped&&s.motion<.01))
   }
   fs.writeFileSync(join(folder,width+"-motion.json"),JSON.stringify({report,backDisplacement:delta},null,2)+"\n")
   console.log(width,report,"back",delta)
   await page.close()
  }
  assert.deepEqual(issues,[])
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
