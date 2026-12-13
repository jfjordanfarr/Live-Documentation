// Inspect the same board call from both sides. Compare the public window and file
// choices to the selected wire's endpoints on the already built Local Map.
const {chromium}=require("playwright"),{join,resolve}=require("node:path")
const {pathToFileURL}=require("node:url")
const fs=require("node:fs"),assert=require("node:assert/strict")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const [dir]=process.argv.slice(2)
fs.mkdirSync(dir,{recursive:true})
;(async()=>{
 const b=await chromium.launch(browserLaunchOptions())
 const err=[],rows=[["name","side","file","matches","caller","caller row","provider","provider row","cards in view","wire in view"]]
 try{
   const p=await b.newPage({offline:true,viewport:{width:1280,height:770},reducedMotion:'reduce'})
   p.setDefaultTimeout(12000)
   p.on('pageerror',e=>err.push(e.message))
   p.on('request',r=>{if(/^https?:/.test(r.url()))err.push(r.url())})
   const choice=p.locator("#call select")
   await p.goto(pathToFileURL(resolve("dist/Windows/Follow.html")).href)
   await p.waitForSelector("body[data-depth=World]")
   const labels=await choice.locator("option").allTextContents()
   assert.equal(labels.length,8)
   for(const [index,name] of labels.entries()){
     if(!index)continue
     for(const i of [0,1]){
       await choice.selectOption({index})
       await p.locator("#call button").nth(i).click()
       await p.waitForSelector('body[data-position="3.5300"][data-busy=false]')
       const file=await p.locator("#travel-room").getAttribute("data-file")
       await p.screenshot({path:join(dir,"pane-"+index+"-"+i+".jpg"),quality:93})
       await p.locator("#depth-bar div button").first().click()
       await p.waitForSelector('body[data-depth="2D"][data-busy=false]')
       const wire=await p.locator(".connection-path.held").evaluateAll(nodes=>nodes.map(n=>{
         const d=n.dataset
         return [d.sourceId,d.sourceSymbol,d.targetId,d.targetSymbol]
       }))
       const frame=await p.evaluate(([a,,b])=>{
         const view=document.querySelector("#views").getBoundingClientRect()
         if(!view.width||!view.height)throw Error("missing map frame")
         const within=e=>{
           const r=e.getBoundingClientRect()
           return r.left>=view.left&&r.top>=view.top&&r.right<=view.right&&r.bottom<=view.bottom
         }
         const cards=[...document.querySelectorAll(".node-card")].filter(e=>[a,b].includes(e.dataset.id))
         return [cards.filter(within).length,!!document.querySelector(".connection-path.held")&&within(document.querySelector(".connection-path.held"))]
       },wire[0]??[])
       rows.push([name,i?"offers":"uses",file,wire.length,...(wire[0]??[]),...frame])
       await p.screenshot({path:join(dir,"cards-"+index+"-"+i+".jpg"),quality:93})
       await p.locator("#depth-bar div button").last().click()
       await p.waitForSelector('body[data-depth=World][data-busy=false]')
     }
   }
   assert.deepEqual(err,[])
   assert.equal(rows.length,15)
   for(const [name,side,file,n,a,,z] of rows.slice(1)){
     assert.equal(n,1,name+" "+side)
     assert.equal(side==="offers"?z:a,file)
   }
 }finally{
   fs.writeFileSync(join(dir,"ends.tsv"),rows.map(row=>row.join("\t")).join("\n")+"\n")
   await b.close()
 }
})()
