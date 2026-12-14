// Reopen the standalone page without a server. Compare the selectable rows
// with the original join in both directions, including all but the withheld row.
const {chromium}=require("playwright")
const {resolve,join}=require("node:path")
const {pathToFileURL}=require("node:url")
const {mkdirSync,writeFileSync,readFileSync}=require("node:fs")
const assert=require("node:assert/strict")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const [dir]=process.argv.slice(2)
const pic=join(dir,"shots")
mkdirSync(pic,{recursive:true})
const read=name=>JSON.parse(readFileSync(join(dir,name+".json")))
const sources=["dnn-platform","bitwarden-whole","websitepanel-trunk"]
const rows=["width\theight\tproject\tgroup by\toffers\tcolumns\tpairs"]
const logs=["width\theight\tshape\tview\tvisible scans\toverflow"]
const choose=k=>'[data-scan="'+k+'"]'
const route=pathToFileURL(resolve("dist/Scale/Orbit.html")).href
const issues=[]
;(async()=>{
 const b=await chromium.launch(browserLaunchOptions())
 try {
  for(const [width,height] of [[1366,760],[1024,640],[768,600],[390,844],[320,568]]){
   const single=width<741
   const p=await b.newPage({offline:true,hasTouch:single,viewport:{width,height},reducedMotion:"reduce"})
   p.on("pageerror",e=>issues.push(e.message))
   p.on("request",r=>{if(!r.url().startsWith("file:"))issues.push(r.url())})
   const tick=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
   const snap=async name=>{await tick();await p.screenshot({path:join(pic,name+"-"+width+".jpg"),quality:95})}
   const press=async selector=>single?p.locator(selector).tap():p.locator(selector).click()
   await p.goto(route)
   await p.waitForSelector("canvas")
   if(single)await press(choose(1))
   for(const mode of ["fixed","square","radial"]){
    await press("[data-mode="+mode+"]")
    for(const view of ["front","above","below"]){
     await press("[data-view="+view+"]")
     await snap(mode+"-"+view)
     const result=await p.evaluate(()=>{
       const buttons=[...document.querySelectorAll("body > header button,#offers,section button,#project button,footer button")].map(e=>e.getBoundingClientRect()).filter(r=>r.width)
       for(const [i,a] of buttons.entries()){
        if(a.left<0||a.right>innerWidth+.5)throw Error("clipped button")
        for(const b of buttons.slice(i+1))if(Math.min(b.bottom,a.bottom)>Math.max(b.top,a.top)+.5&&Math.min(b.right,a.right)>Math.max(b.left,a.left)+.5)throw Error("overlap")
       }
       return [document.querySelectorAll("section button:not([hidden])").length,document.documentElement.scrollWidth-innerWidth]
     })
     assert.deepEqual(result,[single?1:3,0])
     logs.push([width,height,mode,view,...result].join("\t"))
    }
   }
   const keys=p.locator("canvas")
   await keys.focus()
   await p.keyboard.press("ArrowLeft")
   assert.equal(await p.locator("[data-view][aria-pressed=true]").count(),0)
   await p.keyboard.press("ArrowRight")
   for(const grouping of ["files","labels"]){
    await press("[data-count="+grouping+"]")
    await snap(grouping)
    for(const [i,project] of sources.entries()){
      if(single)await press(choose(i))
      const input=read(project)
      const labels=read(project+".labels")
      const pairs=Object.entries(labels).flatMap(([label,files])=>files.map(f=>[f,label])).sort()
      assert.equal(pairs.length,[1026,133,384][i])
      await press("section button:nth-child("+(i+1)+")")
      await p.waitForSelector("dialog[open]")
      await press("#columns")
      async function retrieve(){
        return p.locator("#list").evaluate(sel=>Array.from(sel.options,(_,i)=>{
          sel.selectedIndex=i
          sel.dispatchEvent(new Event("change"))
          return [document.querySelector("#selected").textContent,Array.from(document.querySelectorAll("#files li"),li=>li.textContent)]
        }))
      }
      const basis=await retrieve()
      const seen=basis.flatMap(([name,items])=>items.map(item=>grouping==="files"?[name,item]:[item,name])).sort()
      assert.deepEqual(seen,pairs)
      await press("#windows")
      const opened=await retrieve()
      assert.deepEqual(opened,input.doors.map(d=>[d.name,[d.file]]))
      rows.push([width,height,project,grouping,opened.length,basis.length,seen.length].join("\t"))
      await press("#close")
    }
   }
   await press("[data-view=front]")
   for(const kind of ["route","table","procedure","service-contract","sql-function","sql-type","view"]){
     await p.selectOption("#offers",kind)
     for(const [i,project] of sources.entries()){
       if(single)await press(choose(i))
       const title="section button:nth-child("+(i+1)+")"
       assert.equal(await p.locator(title+" em").textContent(),read(project).doors.filter(r=>r.kind===kind).length+" offers")
       if(kind==="route"&&i===0){
        await press(title)
        assert.equal(await p.locator("#windows").isDisabled(),true)
        assert.equal(await p.locator("#columns").textContent(),"252 labels")
        await p.keyboard.press("Escape")
       }
     }
   }
   await snap("views")
   await p.selectOption("#offers","")
   await press("[data-count=files]")
   if(single)await press(choose(0))
   const rect=await keys.boundingBox()
   const x=rect.x+rect.width*(single?.5:1/6),y=rect.y+rect.height/2+18
   if(width===1366||single){
    const hit=async(x,y)=>single?p.touchscreen.tap(x,y):p.mouse.click(x,y)
    // The centre of the longest DNN column and the face of an actual window.
    const ratio=Math.min(rect.width/(single?10.65:31.95),(rect.height-108)/14.2)
    await hit(x,y+ratio*3.3)
    await p.waitForSelector("dialog[open]",{timeout:1500})
    assert.equal(await p.locator("#kind").textContent(),"Manifest  ·  52 references")
    await snap("manifest")
    await press("#close")
    let matched=false
    for(let dx=-.5;dx<.6;dx+=.065){
      await p.mouse.move(x+dx*ratio,y-.06*ratio)
      if(!(await p.locator("#hint").textContent()).startsWith("DNN  /  dbo."))continue
      const intended=(await p.locator("#hint").textContent()).split("  /  ")[1]
      await hit(x+dx*ratio,y-.06*ratio)
      assert.equal(await p.locator("#selected").textContent({timeout:1000}),intended)
      await press("#close")
      matched=true;break
    }
    assert.ok(matched,"a visible DNN window at "+width)
   }
   await p.close()
   console.log("ok",width)
  }
  assert.deepEqual(issues,[])
  for(const [name,table] of [["visible",logs],["rows",rows]])writeFileSync(join(dir,name+".tsv"),table.join("\n")+"\n")
 }finally{await b.close()}
})()
