// Replay a full round trip on desktop and by tap. Check layout, row accounting and both shapes.
const {chromium}=require("playwright"),{join,resolve}=require("node:path")
const {pathToFileURL}=require("node:url")
const fs=require("node:fs"),assert=require("node:assert/strict")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const [dir]=process.argv.slice(2)
fs.mkdirSync(dir,{recursive:true})
;(async()=>{
 const b=await chromium.launch(browserLaunchOptions())
 const err=[],readings=[["width","state","px per group","individual","overlaps","cut","visible choices"]]
 try{for(const [width,height] of [[1240,780],[868,901],[390,844],[320,720]]){
   const touch=width<=390
   const p=await b.newPage({offline:true,viewport:{width,height},hasTouch:touch,reducedMotion:"reduce"})
   p.on("pageerror",e=>{console.log(e);err.push(e.message)})
   p.on("request",r=>{if(/^https?:/.test(r.url()))err.push(r.url())})
   p.on('console',m=>{if(m.type()==="error")err.push(m.text())})
   p.setDefaultTimeout(4800)
   await p.goto(pathToFileURL(resolve("dist/Scale/Start.html")).href)
   const press=selector=>touch?p.locator(selector).tap():p.locator(selector).click()
   async function take(state){
      await p.waitForTimeout(100)
      await p.screenshot({path:join(dir,state+"-"+width+".jpg"),quality:94})
      const row=await p.evaluate(()=>{
        const rects=[...document.querySelectorAll(".tag,#tools,header button,header select,footer button,#legend,aside nav button,aside select,aside .pair button")]
         .map(e=>e.getBoundingClientRect()).filter(r=>r.width&&r.height)
        const hits=rects.filter((r,i)=>rects.slice(i+1).some(b=>r.left<b.right&&b.left<r.right&&r.top<b.bottom&&b.top<r.bottom))
        const cut=rects.filter(r=>r.left<0||r.right>innerWidth+.5||r.top<0||r.bottom>innerHeight+.5)
        const s=document.querySelector("#stage")
        return [s.dataset.scale,s.dataset.detail,hits.length,cut.length,document.querySelector("aside").hidden?"-":document.querySelector("#entries").childElementCount]
      })
      readings.push([width,state,...row])
      assert.deepEqual(row.slice(2,4),[0,0],width+" "+state+" overlap or clipping")
      if(["one","manifest"].includes(state))assert.equal(row[1],"true")
   }
   await take("wide")
   await press("#tall");await take("tall")
   await press('.tag[aria-label^=Bitwarden]')
   await take("focus")
   await p.selectOption("#groups","route")
   await press("#next");await take("routes")
   await press("#entries button:nth-child(3)")
   await take("one")
   await press("#reset");await press("#all")
   await press('.tag[aria-label^=DNN]')
   await press("#libs")
   await take("libraries")
   await press("#wide");await press("#entries button:first-child")
   await take("manifest")
   await press("#all");await take("back")
   await p.close()
 }
 assert.deepEqual(err,[])}finally{
   const table=readings.map(r=>r.join("\t")).join("\n")+"\n"
   console.log(table);fs.writeFileSync(join(dir,"look.tsv"),table)
   await b.close()
 }
})()
