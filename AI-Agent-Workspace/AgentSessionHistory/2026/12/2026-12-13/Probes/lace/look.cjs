// The turns at the edges are drawn by the running Explorer. Match their actual screen
// positions to each end of a span under the text, including after using Mirror.
const {chromium}=require("playwright")
const {join,resolve}=require("node:path")
const {pathToFileURL}=require("node:url")
const fs=require("node:fs"),assert=require("node:assert/strict")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const {localMapStill}=require(resolve("tests/e2e/still-picture.ts"))
const [dir,...sizes]=process.argv.slice(2)
fs.mkdirSync(dir,{recursive:true})
;(async()=>{
 const browser=await chromium.launch(browserLaunchOptions()),err=[],out=[["width","surface","top","left","card width","height","links","worst joint","other paths"]]
 try{for(const width of sizes.length?sizes.map(Number):[1366,868,390,320]){
   const touch=width<=390
   let firstPlace
   const p=await browser.newPage({offline:true,viewport:{width,height:touch?844:width===868?901:820},hasTouch:touch})
   p.setDefaultTimeout(7000)
   await p.addInitScript('globalThis.__name=value=>value')
   p.on("pageerror",e=>{console.log(e);err.push(e.message)})
   p.on("request",r=>{if(/^https?:/.test(r.url()))err.push(r.url())})
   p.on('console',m=>{if(m.type()==="error")err.push(m.text())})
   const card=p.locator('.node-card[data-id$="/forceGraphLighting.ts"]').first()
   const press=sel=>touch?sel.tap():sel.click()
   async function take(state){
     await p.waitForTimeout(350)
     await p.screenshot({path:join(dir,state+"-"+width+".jpg"),quality:96})
     const data=await card.evaluate(el=>{
       const {x,y,width,height}=el.getBoundingClientRect()
       const cords=[...el.querySelectorAll(".inner-cords path")]
       let worst=0
       for(const path of cords){
         const ends=[...document.querySelectorAll("polygon.self-loop")].filter(c=>c.dataset.sourceId===el.dataset.id&&c.dataset.targetId===el.dataset.id&&c.dataset.sourceSymbol===path.dataset.source&&c.dataset.targetSymbol===path.dataset.target)
         if(ends.length!==2)throw Error("unpaired ends")
         for(const end of ends){
           const k=end.points.numberOfItems/2
           const a=end.points.getItem(k-1),b=end.points.getItem(k)
           const point=new DOMPoint((a.x+b.x)/2,(a.y+b.y)/2).matrixTransform(end.getScreenCTM())
           const contact=path.getPointAtLength(end.classList.contains("self-loop-provider")?0:path.getTotalLength()).matrixTransform(path.getScreenCTM())
           worst=Math.max(worst,Math.hypot(point.x-contact.x,point.y-contact.y))
         }
       }
       const others=[...document.querySelectorAll(".connection-path")].filter(e=>e.dataset.sourceId!==e.dataset.targetId)
       return [y,x,width,height,cords.length,worst,others.length]
     })
     assert.equal(data[4],10);assert.ok(data[5]<.15);assert.ok(data[6]>0)
     if(!["veil","mirror"].includes(state))assert.deepEqual(data.slice(0,4),firstPlace)
     if(state==="veil")firstPlace=data.slice(0,4)
     out.push([width,state,...data.map(v=>+v.toFixed(3))])
   }
   await p.goto(pathToFileURL(resolve("dist/Lace/Start.html")).href,{waitUntil:"commit"})
   await card.waitFor();await localMapStill(p)
   await p.waitForTimeout(1800)
   await take("veil")
   for(const id of ["opaque","sides","veil"]){
     await press(p.locator("#"+id))
     await take(id==="veil"?"again":id)
   }
   const row=card.locator('.symbol-row[data-symbol=WorldSky]')
   if(await row.isVisible()&&!touch){await row.hover({timeout:2500});await take("world");assert.equal(await card.locator(".inner-cords path.followed").count(),3)}
   const mirror=p.getByRole("button",{name:"Mirror the map",exact:true})
   if(await mirror.isVisible()){
     await press(mirror)
     await p.waitForTimeout(850)
     await localMapStill(p);await take("mirror")
   }
   await p.close()
 }
 assert.deepEqual(err,[])}finally{
   const table=out.map(r=>r.join("\t")).join("\n")+"\n"
   fs.writeFileSync(join(dir,"measure.tsv"),table)
   await browser.close()
 }
})()
