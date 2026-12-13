// Look around from an unpinned board without using search. Inspect the hovered reference after pointing.
const {chromium}=require('playwright')
const {resolve,join}=require('node:path')
const {pathToFileURL}=require('node:url')
const {browserLaunchOptions}=require(resolve('tests/e2e/browser-launch.ts'))
const [file,out]=process.argv.slice(2)
const assert=require("node:assert/strict")
const errors=[]
async function run(){
 const browser=await chromium.launch(browserLaunchOptions())
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1366,height:720}})
  p.setDefaultTimeout(7500)
  p.on("pageerror",e=>errors.push(e.message))
  p.on("console",m=>{if(m.type()==="error")errors.push(m.text())})
  p.on("request",r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  const pause=ms=>p.waitForTimeout(ms)
  const shot=async name=>{await pause(680);await p.screenshot({path:join(out,"visit-"+name+".jpg"),quality:94})}
  await p.goto(pathToFileURL(resolve(file)).href)
  await p.locator('input').evaluateAll(items=>items.filter(i=>['search','text'].includes(i.type)).forEach(i=>i.disabled=true))
  await p.waitForSelector('.w-piece foreignObject canvas')
  await shot("board")
  const camera=()=>p.evaluate(()=>window.__worldMap.camera())
  const overview=await camera()
  const initial=await p.evaluate(()=>window.__worldMap.state())
  console.log(initial.pinned,initial.hover,await p.locator(".w-piece foreignObject").count())
  assert.equal(initial.pinned,null)
  assert.equal(initial.hover,null)
  assert.equal(await p.locator(".w-piece foreignObject").count(),7)
  assert.equal(await p.locator('#brief[open]').count(),0)
  for(const [x,y,name] of [[472,160,"portal"],[527,221,"door1"],[540,228,"door2"]]){
    await p.mouse.move(x,y);await shot(name)
    const state=await p.evaluate(()=>window.__worldMap.state())
    assert.deepEqual(await camera(),overview)
    console.log(name,state.hover)
    if(name!=="portal"){
      const operation=name==="door1"?"GET api/payments/{paymentId}":"POST api/payments"
      assert.deepEqual(state.hover,{kind:"door",id:"offers:gateway:"+operation})
      assert.equal(await p.locator("#through-line").count(),1)
      assert.deepEqual(await p.locator("#through-names span").allTextContents(),["PaymentsController.cs","GatewayClient.cs"])
    }
  }
  await p.mouse.click(540,228);await shot("pin")
  const read=()=>p.evaluate(()=>window.__worldMap.state().pinned)
  const pinned=await read();console.log("pinned",pinned)
  await p.getByText("open Post in Local Map",{exact:true}).click()
  await pause(1500)
  await shot("local");console.log("local",await read())
  assert(await p.locator(".node-card[data-id='Gateway/Controllers/PaymentsController.cs']").first().isVisible())
  await p.goBack()
  await pause(1000)
  await shot("return")
  const restored=await read();console.log("back",restored)
  assert.deepEqual(pinned,{kind:"door",id:"offers:gateway:POST api/payments"})
  assert.deepEqual(restored,pinned)
  assert(await p.locator("#through-line").isVisible())
  assert(await p.getByText("open Post in Local Map",{exact:true}).isVisible())
  assert.deepEqual(await p.locator("#through-names span").allTextContents(),["PaymentsController.cs","GatewayClient.cs"])
  assert.deepEqual(errors,[])
 }finally{console.log(errors);await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
