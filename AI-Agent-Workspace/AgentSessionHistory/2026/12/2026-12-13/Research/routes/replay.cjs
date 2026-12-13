// Use the same Explorer code for both scans. Record both rows before and after each zoom step.
const {chromium}=require("playwright")
const {resolve,join}=require("node:path")
const {pathToFileURL}=require("node:url")
const fs=require("node:fs"),assert=require("node:assert/strict")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const {EVERY_CARD,arriveAtReadingSize,localMapStill}=require(resolve("tests/e2e/still-picture.ts"))
const {compressSnapshot,DEFAULT_SNAPSHOT}=require(resolve("packages/explorer/src/client/persistence/compressed-url-state.ts"))
const [dir,...pages]=process.argv.slice(2)
const gateway="Gateway/Controllers/PaymentsController.cs"
const state=compressSnapshot({...DEFAULT_SNAPSHOT,view:"map",perspective:"2d",selectedNodeId:gateway,pinSet:{entries:[{nodeId:gateway,symbol:"*"}]}})
fs.mkdirSync(dir,{recursive:true})
;(async()=>{
 const browser=await chromium.launch(browserLaunchOptions()),out=[["scan","step","height","first","second","label gap","card top","paths on card"]]
 try{
   for(const [i,html] of pages.entries()){
     const p=await browser.newPage({offline:true,viewport:{width:1280,height:800}})
     await p.addInitScript("globalThis.__name=value=>value")
     await arriveAtReadingSize(p,false,EVERY_CARD)
     await p.goto(pathToFileURL(resolve(html)).href+"?s="+state)
     const card=p.locator('.node-card[data-id="'+gateway+'"]')
     await card.waitFor()
     await localMapStill(p)
     await p.evaluate(()=>{
       for(let e=document.querySelector("#tuning-palette").closest("details");e;e=e.parentElement?.closest("details"))e.open=true
     })
     await p.locator("#tuning-palette").selectOption("graphiteVivid")
     for(let j=0;j<4;j++){
       if(j)await p.getByRole("button",{name:"Zoom Out",exact:true}).click()
       await localMapStill(p)
       const [height,first,second,gap,top,paths]=await card.evaluate(c=>{
         const rows=[...c.querySelectorAll(".symbol-doorway-badge")].map(b=>[b.closest(".symbol-row").dataset.symbol,b.getBoundingClientRect()]).sort((a,b)=>a[1].y-b[1].y)
         const paths=[...document.querySelectorAll(".connection-path")].filter(e=>[e.dataset.targetId,e.dataset.sourceId].includes(c.dataset.id))
         return [c.offsetHeight,rows[0][0],rows[1][0],rows[1][1].top-rows[0][1].bottom,c.getBoundingClientRect().y,paths.length]
       })
       const name=i?"after":"before"
       out.push([name,j,height,first,second,gap.toFixed(2),top.toFixed(2),paths])
       assert.ok(gap>4)
       if(!j||j===3)await p.screenshot({path:join(dir,name+"-"+j+".jpg"),quality:94})
     }
     await p.close()
   }
 }finally{await browser.close();const table=out.map(r=>r.join("\t")).join("\n")+"\n";fs.writeFileSync(join(dir,"spacing.tsv"),table);console.log(table)}
})()
