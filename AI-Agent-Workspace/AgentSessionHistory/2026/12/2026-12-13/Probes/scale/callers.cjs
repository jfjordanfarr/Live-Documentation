// Hold the map still and change the caller. Check every name against the
// procedure pairs and save both sides of the comparison at the same distance.
const {chromium}=require("playwright"),{join,resolve}=require("node:path")
const {pathToFileURL}=require("node:url")
const fs=require("node:fs"),assert=require("node:assert/strict")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const [data,dir]=process.argv.slice(2)
const map=new Map(fs.readFileSync(join(data,'procedures.tsv'),'utf8').trim().split("\n").slice(1).map(s=>s.split("\t")))
const expected=JSON.parse(fs.readFileSync(join(data,'websitepanel-trunk.json'))).doors.filter(d=>d.kind==="procedure")
const counts=[["width","caller","matched rows","total rows","group pixels","positions changed"]]
fs.mkdirSync(dir,{recursive:true})
;(async()=>{
 const b=await chromium.launch(browserLaunchOptions())
 const err=[]
 try{
  for(const [width,height] of [[1240,780],[868,901],[390,844],[320,720]]){
   const p=await b.newPage({viewport:{width,height},hasTouch:width<400,offline:true,reducedMotion:"reduce"})
   p.on("pageerror",e=>err.push(e.message))
   p.on("request",r=>{if(/^https?:/.test(r.url()))err.push(r.url())})
   p.setDefaultTimeout(5000)
   await p.goto(pathToFileURL(resolve("dist/Scale/Start.html")).href+"#calls")
   const caller=p.locator("#calls")
   const photo=name=>p.screenshot({path:join(dir,name+"-"+width+".jpg"),quality:93})
   const rects=()=>p.evaluate(()=>[...document.querySelectorAll("#stage canvas,#entries button")].map(e=>e.getBoundingClientRect().toJSON()))
   const old=await rects()
   for(const [i,value] of ["both",...new Set(map.values()),"neither",""].entries()){
     await caller.selectOption(value)
     await photo(["either","first","second","missing","all"][i])
     assert.deepEqual(await rects(),old)
     const rows=await p.evaluate(()=>{
       const select=document.querySelector("#sheet"),v=select.value,results=[]
       function choose(k){select.value=k;select.dispatchEvent(new Event("change",{bubbles:true}))}
       for(const n of Array.from(select.options,opt=>opt.value)){
         choose(n)
         for(const b of document.querySelectorAll("#entries button"))results.push([b.textContent,b.dataset.related??"all"])
       }
       choose(v)
       return results
     })
     const names=rows.filter(([,state])=>state!=="false").map(([name])=>name).sort()
     const wanted=expected.filter(d=>!value||(value==="both"?map.has(d.name):value==="neither"?!map.has(d.name):map.get(d.name)===value))
     assert.deepEqual(names,wanted.map(d=>d.name).sort())
     assert.equal(rows.length,expected.length)
     counts.push([width,value.split("/").pop()||"all",names.length,rows.length,await p.locator("#stage").getAttribute("data-scale"),0])
   }
   await caller.selectOption('both')
   const first=p.locator('#entries button[data-related=true]').first()
   if(width<400)await first.tap()
   else await first.click()
   await photo('linked')
   const name=await first.evaluate(b=>b.firstChild.textContent)
   assert.ok((await first.innerText()).includes(map.get(name)))
   assert.equal(await p.evaluate(()=>document.body.scrollTop),0)
   await p.locator("#all").click()
   await p.selectOption("#piece","1")
   assert.equal(await caller.isVisible(),false)
   await p.close()
  }
  assert.deepEqual(err,[])
  fs.writeFileSync(join(dir,"callers.tsv"),counts.map(c=>c.join("\t")).join("\n")+"\n")
  console.log(counts)
 }finally{await b.close()}
})()
