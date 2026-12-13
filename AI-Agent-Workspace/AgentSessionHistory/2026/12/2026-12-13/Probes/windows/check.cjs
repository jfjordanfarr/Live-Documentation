// Exercise picking the actual hole, changing angle and sky, and entering the file at its inner end.
const {chromium}=require("playwright"),{join,resolve}=require("node:path")
const {pathToFileURL}=require("node:url")
const fs=require("node:fs"),assert=require("node:assert/strict")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const [dir]=process.argv.slice(2)
fs.mkdirSync(dir,{recursive:true})
;(async()=>{
 const b=await chromium.launch(browserLaunchOptions())
 const err=[]
 try{for(const [width,height] of [[1280,770],[390,844],[320,720]]){
   const touch=width<=390
   const p=await b.newPage({offline:true,viewport:{width,height},hasTouch:touch,reducedMotion:'reduce'})
   p.on('pageerror',e=>{console.log(e);err.push(e.message)})
   p.on('console',m=>{if(m.type()==='error')err.push(m.text())})
   p.on('request',r=>{if(/^https?:/.test(r.url()))err.push(r.url())})
   await p.goto(pathToFileURL(resolve("dist/Windows/Start.html")).href)
   const sky=p.locator('#depth-title button').last()
   const peek=p.locator('#depth-title button').first()
   const state=p.locator('#travel-room')
   const select=p.locator('#depth-title select[aria-label=Opening]')
   const take=async n=>{await p.waitForTimeout(150);await p.screenshot({path:join(dir,n+'-'+width+'.jpg'),quality:94})}
   await p.waitForSelector('body[data-depth=World]')
   await take('world')
   const point=await p.locator('[data-door="offers:gateway:POST api/payments"] .w-door').evaluate(el=>{
     const s=el.dataset.fixed.split(',').map(Number)
     const a=new DOMPoint(...s).matrixTransform(el.closest('.w-cam').getScreenCTM())
     return [a.x,a.y]
   })
   await p.mouse.move(...point)
   assert.equal(await p.locator('body').getAttribute('data-position'),'5.0000')
   if(touch)await p.touchscreen.tap(...point)
   else await p.mouse.click(...point)
   await p.waitForSelector('#depth-title select[aria-label=Opening]',{timeout:4700})
   assert.match(await select.inputValue(),/POST/)
   await take('post')
   await sky.click()
   await p.waitForSelector('#travel-room[data-sky=moon]',{state:"attached",timeout:6500})
   assert.match(await select.inputValue(),/POST/)
   assert.equal(await peek.getAttribute("aria-pressed"),"true")
   await take('night')
   await select.selectOption("uses:gateway:hub")
   await take('out')
   const enter=touch?()=>p.touchscreen.tap(width*.5,height*.5):()=>p.mouse.click(width*.5,height*.5)
   await enter()
   await p.waitForSelector('body[data-depth="3D"][data-busy=false]',{timeout:6500})
   assert.equal(await state.getAttribute("data-file"),"Gateway/Web.config")
   await take('config')
   console.log(width,point,await state.getAttribute('data-file'))
   await p.close()
 }
 assert.deepEqual(err,[])}finally{await b.close()}
})()
