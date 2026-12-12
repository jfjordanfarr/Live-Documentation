// Follow the pin and four files through opening, wrapping and reopening a directory at a fixed bearing.
const {join,resolve}=require("node:path")
const {mkdirSync,writeFileSync}=require("node:fs")
const {pathToFileURL}=require("node:url")
const {chromium}=require("playwright")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const {observeGraph,renderedNodes,rayAt}=require(resolve("tests/e2e/force-graph-observation.ts"))
const {Time,TICK}=require(resolve("scripts/motion-sheet/stepped-clock.ts"))
const {compressSnapshot,DEFAULT_SNAPSHOT}=require(resolve("packages/explorer/src/client/persistence/compressed-url-state.ts"))
const [input,out,width="1600",mode="pin",sequence="roundtrip"]=process.argv.slice(2)
const file="PaymentService/PaymentService.cs"
const filters={showCode:true,showTests:true,showAssets:false,showDocs:false,showUnsupported:true}
const url=pathToFileURL(resolve(input)).href+"?s="+compressSnapshot({...DEFAULT_SNAPSHOT,perspective:"3d",spatialLayout:"flow",filters,
 selectedNodeId:mode==="selected"?file:null,pinSet:{entries:[{nodeId:file,symbol:"*"}]}})
async function visit(browser){
 if(!process.env.LIVE_DOCUMENTATION_BROWSER_LANE) throw Error("Use scripts/browser-lane.mjs")
 const page=await browser.newPage({viewport:{width:+width,height:+width<600?844:1000}})
 const cdp=await page.context().newCDPSession(page)
 page.setDefaultTimeout(10000)
 await page.addInitScript("globalThis.__name = value => value")
 page.on("pageerror",e=>console.error(e.message))
 await observeGraph(page)
 await page.clock.install()
 await cdp.send("Animation.enable")
 await page.goto(url)
 await page.waitForSelector('#graph-svg[aria-busy="false"]')
 await page.waitForTimeout(1100)
 const clock=new Time(page,cdp)
 await clock.freeze()
 mkdirSync(out,{recursive:true})
 const rows=[]
 const r=v=>Math.round(v*100)/100
 const shot=name=>page.screenshot({path:join(out,name+".jpg"),quality:89})
 async function sample(action,ms){
   const nodes=await renderedNodes(page)
   const data=await page.evaluate(()=>{
     const rect=s=>document.querySelector(s)?.getBoundingClientRect().toJSON()
     return {canvas:rect("#graph-svg canvas"),dock:rect(".perspective-controls"),angle:window.renderedGraph.camera.quaternion.toArray(),busy:document.querySelector("#graph-svg").getAttribute("aria-busy")}
   })
   const {canvas:c,dock:d}=data
   const pts=nodes.map(n=>{
     const a=n.screenRadius
     const clear=Math.min(n.x-c.left,c.right-n.x,n.y-c.top,c.bottom-n.y,d?Math.max(d.left-n.x,n.x-d.right,d.top-n.y,n.y-d.bottom):Infinity)-a
     return [n.id,r(n.x),r(n.y),r(a),r(clear)]
   })
   rows.push({action,ms,busy:data.busy,angle:data.angle.map(r),pts})
   return nodes
 }
 const start=await sample("before",0)
 console.log("before",JSON.stringify(rows.at(-1).pts))
 await shot("before")
 for(const name of sequence==="once"?["open"]:["open","wrap","again"]){
    const target=page.locator(name==="wrap"?'#view-graph .force-graph-label[data-kind="popped"][data-directory="Contracts"]':'#view-graph .force-graph-label[data-node-id="shell:Contracts"]')
    if(!await target.isVisible()){console.log("hidden",name);break}
    await target.focus()
    await page.keyboard.press("Enter")
    let nodes
    for(let i=1;i<=58;i++){await clock.move(TICK);nodes=await sample(name,i*TICK); if(name==="open"&&[4,16,32].includes(i)) await shot("step"+i)}
    await shot(name)
    const point=nodes.find(n=>n.id==="Contracts/PaymentRequest.cs")
    const hit=point?(await rayAt(page,[{x:point.x,y:point.y}]))[0]:{}
    const first=start.find(n=>n.id===file)
    const trail=rows.filter(row=>row.action===name).map(row=>row.pts.find(n=>n[0]===file))
    const jumps=trail.map((n,i)=>Math.hypot(n[1]-(i?trail[i-1][1]:n[1]),n[2]-(i?trail[i-1][2]:n[2])))
    const drift=trail.map(n=>Math.hypot(n[1]-first.x,n[2]-first.y))
    console.log(name,hit.pick,r(Math.max(...jumps)),r(Math.max(...drift)),JSON.stringify(rows.at(-1).pts))
    writeFileSync(join(out,"motion.json"),JSON.stringify(rows))
 }
 if(width==="1600"&&mode==="pin"){
    await page.getByText("Tuning",{exact:true}).evaluate(el=>el.click())
    const slider=page.locator("#tuning-force-tether")
    await slider.focus()
    const from=await slider.inputValue()
    await page.keyboard.press("ArrowRight")
    await clock.move(256)
    const to=await slider.inputValue()
    if(+to<=+from)throw Error("No change to Tether")
    for(let i=1;i<=120;i++){
      await clock.move(64)
      await sample("tether",256+i*64)
      if(i>=18&&rows.at(-1).busy==="false")break
    }
    const a=rows.filter(row=>row.action==="open").at(-1), b=rows.at(-1)
    const movement=a.pts.map(([file,x,y])=>{
      const [,endX,endY]=b.pts.find(([id])=>id===file)
      return r(Math.hypot(endX-x,endY-y))
    }).sort((x,y)=>x-y)
    console.log("displacements",movement)
    console.log("tether",from,to,rows.at(-1).busy,JSON.stringify(rows.at(-1).pts))
    writeFileSync(join(out,"motion.json"),JSON.stringify(rows))
    await shot("tether")
 }
 await page.close()
}
;(async()=>{const browser=await chromium.launch(browserLaunchOptions());try{await visit(browser)}finally{await browser.close()}})()
