// Compare only the visible portion of the file card. The controls cannot contribute pixels.
const {chromium}=require("playwright")
const {join,resolve}=require("node:path")
const {pathToFileURL}=require("node:url")
const fs=require("node:fs"),assert=require("node:assert/strict")
const {execFileSync}=require("node:child_process")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const {localMapStill}=require(resolve("tests/e2e/still-picture.ts"))
const [dir]=process.argv.slice(2)
fs.mkdirSync(dir,{recursive:true})
function rgb(image){
 return execFileSync("convert",["png:-","-depth","8","rgb:-"],{input:image,maxBuffer:8e6})
}
function changed(a,b){
 assert.equal(a.length,b.length)
 let n=0
 for(let i=0;i<a.length;i+=3)if(Math.max(...[0,1,2].map(j=>Math.abs(a[i+j]-b[i+j])))>=30)n++
 return n
}
;(async()=>{
 const browser=await chromium.launch(browserLaunchOptions()),errors=[]
 const rows=["width\tfile\tstatus\tpixels\tthrough vs opaque\tedges vs through\tslider endpoints"]
 try{
 for(const width of [1366,868,390,320]){
   const p=await browser.newPage({offline:true,viewport:{width,height:width<400?844:901},hasTouch:width<400})
   await p.addInitScript('globalThis.__name=value=>value')
   p.setDefaultTimeout(12000)
   p.on("pageerror",e=>errors.push(e.message))
   p.on("request",r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
   await p.goto(pathToFileURL(resolve("dist/Lace/Start.html")).href,{waitUntil:"commit"})
   const names=["forceGraphLighting.ts","projection.ts","vitest.config.ts"]
   for(const [i,name] of names.entries()){
     if(i)await p.locator("#lace select").selectOption(String(i))
     const card=p.locator('.node-card[data-id$="'+name+'"]').first()
     await card.waitFor();await localMapStill(p);await p.waitForTimeout(1600)
     const status=await p.locator("#lace output").innerText()
     const ready=await p.locator("#veil").isEnabled()
     console.log(width,name,status,ready)
     await p.screenshot({path:join(dir,"file-"+i+"-"+width+".jpg"),quality:95})
     assert.equal(ready,i!==2)
     assert.ok(await p.locator('#lace').evaluate(e=>e.scrollWidth<=e.clientWidth))
     if(!ready){rows.push([width,name,status,0,0,0,0].join("\t"));continue}
     const rect=await card.boundingBox(),frame=await p.locator("#view-map").boundingBox()
     const x=Math.ceil(Math.max(rect.x,frame.x)),y=Math.ceil(Math.max(rect.y,frame.y))
     const clip={x,y,width:Math.floor(Math.min(frame.x+frame.width,rect.x+rect.width)-x),height:Math.floor(Math.min(frame.y+frame.height,rect.y+rect.height)-y)}
     async function shot(id,amount){
       await p.locator("#"+id).click()
       if(amount!=null){await p.locator("#lace input").fill(String(amount));await p.locator("#lace input").dispatchEvent("input")}
       await p.waitForTimeout(420)
       assert.deepEqual(await card.boundingBox(),rect)
       const image=await p.screenshot({clip})
       if(amount==null&&width===868)fs.writeFileSync(join(dir,i+"-"+id+".png"),image)
       return rgb(image)
     }
     const opaque=await shot("opaque"),through=await shot("veil"),edges=await shot("sides")
     const low=await shot("veil",0),high=await shot("veil",100)
     const diffs=[changed(opaque,through),changed(edges,through),changed(low,high)]
     rows.push([width,name,status,opaque.length/3,...diffs].join("\t"));console.log(diffs)
     assert.ok(diffs.every(n=>n>0))
   }
   await p.close()
 }
 assert.deepEqual(errors,[])
 }finally{fs.writeFileSync(join(dir,"changes.tsv"),rows.join("\n")+"\n");await browser.close()}
})()
