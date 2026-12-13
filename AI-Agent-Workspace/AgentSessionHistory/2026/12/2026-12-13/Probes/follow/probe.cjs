// Follow two real operations which use the same two files and share the same outlet.
const {chromium}=require("playwright"),{join,resolve}=require("node:path")
const {pathToFileURL}=require("node:url")
const fs=require("node:fs"),assert=require("node:assert/strict")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const [dir,...sizes]=process.argv.slice(2)
fs.mkdirSync(dir,{recursive:true})
;(async()=>{
 const b=await chromium.launch(browserLaunchOptions())
 const err=[],readings=[["width","stage","level","file","roads","paths","rows","rail width","menu width"]]
 try{for(const width of (sizes.length?sizes.map(Number):[1280,390,320])){
   const touch=width<=390,height=width===390?844:width===320?720:770
   const p=await b.newPage({offline:true,viewport:{width,height},hasTouch:touch,reducedMotion:'reduce'})
   p.setDefaultTimeout(6500)
   p.on('pageerror',e=>{console.log(e);err.push(e.message)})
   p.on('console',m=>{if(m.type()==='error')err.push(m.text())})
   p.on('request',r=>{if(/^https?:/.test(r.url()))err.push(r.url())})
   await p.goto(pathToFileURL(resolve("dist/Windows/Follow.html")).href)
   const choice=p.locator('#call select')
   const side=p.locator('#call button')
   const scale=p.locator('#depth-bar div button')
   const positions=()=>p.locator(".node-card").evaluateAll(cards=>cards.map(card=>{
      const {left,top,width,height}=card.getBoundingClientRect()
      return [card.dataset.id,left,top,width,height]
   }))
   const snap=async n=>{
     await p.waitForSelector("body[data-busy=false]")
     await p.waitForTimeout(180)
     await p.screenshot({path:join(dir,n+'-'+width+'.jpg'),quality:95})
     const result=await p.evaluate(()=>[document.body.dataset.position,document.querySelector('#travel-room').dataset.file,
       document.querySelectorAll('.w-road-group.held').length,document.querySelector('#call').dataset.paths,
       [...document.querySelectorAll('.symbol-row.called')].map(x=>x.dataset.symbol),
       document.querySelector('#call').scrollWidth,document.querySelector('#call select').clientWidth])
     const [level,file,roads,paths,rows,rail]=result
     const empty=["home","clear"].includes(n)
     assert.equal(roads,empty?0:1)
     assert.equal(+paths,roads)
     assert.equal(rows.join(),empty?"":["look","window","room","get"].includes(n)?"Get":"Post")
     assert.equal(file,n==="clear"||["portal","client","client-card"].includes(n)?"Portal/Services/GatewayClient.cs":"Gateway/Controllers/PaymentsController.cs")
     assert.equal(+level,["look","home"].includes(n)?5:["window","portal"].includes(n)?3.53:["room","client"].includes(n)?2.5:.35)
     assert.equal(rail,await p.locator("#call").evaluate(box=>box.clientWidth))
     const fit=await p.evaluate(()=>{
       const visible=Array.from(document.querySelectorAll("#depth-title :is(button,select),#call :is(button,select)"))
         .map(el=>el.getBoundingClientRect()).filter(r=>r.width)
       return visible.length>=3&&visible.every((a,i)=>a.left>=0&&a.right<=innerWidth&&a.top>=0&&
         a.bottom<=document.querySelector("#views").getBoundingClientRect().top&&
         visible.slice(i+1).every(b=>a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top))
     })
     assert.ok(fit,"room and call controls fit together")
     readings.push([width,n,...result])
   }
   const press=el=>touch?el.tap():el.click()
   await p.waitForSelector('body[data-depth=World]')
   await snap('home')
   const labels=await choice.locator("option").allTextContents()
   const i=labels.findIndex(s=>s.startsWith('GET ')),j=labels.findIndex(s=>s.startsWith('POST '))
   assert.equal(labels.length,8)
   assert.ok(i>0&&j>0)
   await choice.selectOption({index:i})
   await snap('look')
   await press(side.nth(1))
   await snap('window')
   await press(scale.nth(1))
   await snap('room')
   await press(scale.nth(0))
   await snap('get')
   const before=await positions()
   await choice.selectOption({index:j})
   await snap('post')
   assert.ok(before.length>=2)
   assert.deepEqual(await positions(),before)
   await press(side.nth(0))
   await p.waitForSelector('#travel-room[data-system=portal]',{state:'attached'})
   await snap('portal')
   await press(side.nth(0))
   await snap('client')
   await press(scale.nth(0))
   await snap('client-card')
   await press(side.last())
   await snap('clear')
   await press(scale.nth(2))
   await p.waitForSelector("body[data-depth=World][data-busy=false]")
   const place=()=>p.locator(".w-road[data-trip]").evaluateAll(a=>a.map(e=>{const {a,b,c,d,f,e:x}=e.getScreenCTM();return [a,b,c,d,x,f]}))
   const frame=await place()
   for(let index=1;index<labels.length;index++){
     await choice.selectOption({index})
     await p.waitForTimeout(100)
     assert.deepEqual(await place(),frame)
     assert.equal(await p.locator(".w-road-group.held").count(),1)
     assert.equal(await side.count(),3)
   }
   await p.close()
 }
 assert.deepEqual(err,[])}finally{
   fs.writeFileSync(join(dir,"readings.tsv"),readings.map(d=>d.join("\t")).join("\n")+"\n")
   await b.close()
 }
})()
