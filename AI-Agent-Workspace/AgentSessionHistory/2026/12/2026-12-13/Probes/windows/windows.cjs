// Check that every real aperture can be used in both skies and from the side.
// Check motion for every chamber and exercise the no-door and single-file cases.
const {chromium}=require("playwright"),{join,resolve}=require("node:path")
const {pathToFileURL}=require("node:url")
const fs=require("node:fs"),assert=require("node:assert/strict")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const [dir,width="1280",height="768",single]=process.argv.slice(2)
fs.mkdirSync(dir,{recursive:true})
;(async()=>{
 const browser=await chromium.launch(browserLaunchOptions())
 const err=[],rows=[["sky","room","openings","ambient","targets","polygons min","polygons max","outlines"]]
 try{
   const page=await browser.newPage({offline:true,viewport:{width:+width,height:+height},reducedMotion:"reduce"})
   page.on('pageerror',e=>{console.log(e);err.push(e.message)})
   page.on('console',m=>{if(m.type()==='error')err.push(m.text())})
   page.on('request',r=>{if(/^https?:/.test(r.url()))err.push(r.url())})
   await page.goto(pathToFileURL(resolve("dist/Windows/Start.html")).href)
   await page.waitForSelector('body[data-depth="World"]')
   const sky=page.locator('#depth-title button').last()
   const state=page.locator('#travel-room')
   const systems=page.locator('#depth-title select').first()
   const ports=page.locator('#depth-title select[aria-label="Opening"]')
   const scale=page.locator('#depth-bar div button')
   const peek=page.locator('#depth-title button').first()
   async function ready(){
     await page.waitForSelector('body[data-busy=false]')
     await page.waitForTimeout(100)
   }
   async function take(name){
     await page.waitForTimeout(60)
     await page.screenshot({path:join(dir,name+'.jpg'),quality:94})
   }
   const all=await systems.locator("option").evaluateAll(opts=>opts.map(o=>o.value))
   const layout=await page.locator('[data-opening]').evaluateAll(tags=>tags.map(t=>JSON.parse(t.dataset.opening)))
   assert.equal(layout.length,12)
   assert.equal(new Set(layout.map(w=>w.key)).size,12)
   const counts=await page.locator(".w-road-group path[data-branch]").evaluateAll(tags=>tags.map(t=>[t.dataset.branch,t.dataset.shared]))
   console.log("Roads",counts)
   assert.equal(counts.filter(c=>c[1]==="1").length,4)
   assert.equal(counts.length,7)
   await page.clock.install()
   for(const light of single?[single]:["sun","moon"]){
     if(await state.getAttribute("data-sky")!==light){
       await sky.click()
       await page.waitForSelector('#travel-room[data-sky="'+light+'"]',{state:"attached",timeout:4400})
       await ready()
     }
     await take(light+"-world")
     for(const name of all){
       console.log(light,name)
       if(await systems.inputValue()!==name){
         await systems.selectOption(name)
         await page.waitForSelector('#travel-room[data-system="'+name+'"]',{state:"attached",timeout:5500})
         await ready()
         await scale.nth(2).click()
         await ready()
       }
       const data=await state.evaluate(el=>({...el.dataset}))
       const apertures=JSON.parse(data.rays)
       assert.equal(apertures.length,+data.openings)
       assert.ok(apertures.every(ap=>ap.files.length && ap.files.every(f=>f.includes("/"))))
       assert.equal(data.sky,light)
       assert.equal(await peek.isVisible(),!!apertures.length)
       if(apertures.length){
         await peek.click()
         await ready()
         let i=0
         for(const aperture of apertures){
           const key=aperture.key
           if(apertures.length>1)await ports.selectOption({value:key})
           assert.equal(await ports.inputValue(),key)
           await take(light+"-"+name+"-"+i++)
         }
         if(name==="gateway"){
           await ports.selectOption({index:1})
           await page.mouse.move(+width/2,+height/2)
           await page.mouse.down()
           await page.mouse.move(+width/2+113,+height/2-44)
           await page.mouse.up()
           await take(light+"-angle")
         }
       }
       await scale.nth(1).click()
       await ready()
       await take(light+"-"+name)
       const counts=[],folders=new Set()
       if(light==="sun"){
         await page.emulateMedia({reducedMotion:"no-preference"})
         await page.waitForTimeout(900)
         await page.clock.pauseAt((await page.evaluate(()=>Date.now()))+240)
         await scale.nth(0).evaluate(b=>b.click())
         for(let j=0;j<37;j++){
           await page.clock.fastForward(117)
           const [busy,polys,bands]=await page.evaluate(()=>[document.body.dataset.busy, ...["triangles","membranes"].map(k=>document.querySelector(".perspective-transition")?.dataset[k])])
           if(polys){counts.push(+polys);folders.add(+bands)}
           if(busy==="false")break
           if(j%4===0&&polys)await takeMoving(light+"-"+name+"-fold"+j)
         }
         async function takeMoving(name){await page.screenshot({path:join(dir,name+".jpg"),quality:92})}
         await page.clock.resume()
         await page.emulateMedia({reducedMotion:"reduce"})
         await page.waitForTimeout(880)
         assert.ok(counts.length>5&&Math.min(...counts)>0)
       }
       rows.push([light,name,data.openings,(+data.ambient).toFixed(4),JSON.parse(data.litFiles).length, counts.length?Math.min(...counts):"-",counts.length?Math.max(...counts):"-",[...folders].join(",")||"-"])
       console.log(rows.at(-1).join("\t"))
       await scale.nth(2).click()
       await ready()
     }
   }
   assert.deepEqual(err,[])
 }finally{
   fs.writeFileSync(join(dir,'rooms.tsv'),rows.map(r=>r.join("\t")).join("\n")+"\n")
   await browser.close()
 }
})()
