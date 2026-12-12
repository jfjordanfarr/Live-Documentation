// Pause the real first crossing at each threshold and compare the same view with three pane treatments.
const fs = require("node:fs")
const {resolve,join} = require('node:path')
const {pathToFileURL} = require("node:url")
const {chromium}=require('playwright')
const assert = require('node:assert/strict')
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const [file,folder,widths="1280,390,834,320",mode] = process.argv.slice(2)
const problems=[]
fs.mkdirSync(folder,{recursive:true})
async function run(){
 const browser=await chromium.launch(browserLaunchOptions())
 try {
  for(const width of widths.split(',').map(Number)){
   const height=width<600?844:800
   const p=await browser.newPage({viewport:{width,height},offline:true,hasTouch:width<600})
   p.on("pageerror",e=>{console.log(e);problems.push(e.message)})
   p.on("request",r=>{if(/^https?:/.test(r.url()))problems.push(r.url())})
   p.setDefaultTimeout(9500)
   const shot=async tag=>p.screenshot({path:join(folder,width+"-"+tag+".jpg"),quality:92})
   const wait=ms=>p.waitForTimeout(ms)
   const press=async loc=>width<600?loc.tap():loc.click()
   try {
    await p.goto(pathToFileURL(resolve(file)).href)
    await p.waitForSelector('.w-piece')
    await wait(380)
    await p.addStyleTag({content:`
      #travel-room[data-role]::after{color:var(--rim)}
      body[data-pane=split] #travel-room[data-role]::after {
        background:linear-gradient(var(--rim),var(--rim)) center/100% 4px no-repeat;
      }
      body[data-pane=high] #travel-room[data-role]::after {
        background:linear-gradient(var(--rim),var(--rim)) 50% 16%/100% 4px no-repeat;
      }
      body[data-pane=pair] #travel-room[data-role]::after {
        background:
          linear-gradient(var(--rim),var(--rim)) calc(50% - 13px) 0 / 12px 12px no-repeat,
          linear-gradient(var(--rim),var(--rim)) calc(50% + 13px) 0 / 12px 12px no-repeat;
      }`})
    await p.evaluate(()=>{
      const frame=window.requestAnimationFrame.bind(window)
      let held=[]
      window.requestAnimationFrame=fn=>frame(time=>{
        const phase=document.body.dataset.journey
        const target=window.pauseAt
        const room=document.querySelector('#travel-room')
        const radius=parseFloat(room?.style.getPropertyValue('--radius'))*Math.abs(parseFloat((room?.style.transform.match(/scale\(([\d.]+)/)||[])[1]||'1'))
        if(phase===target && (phase==="outside" ? +document.querySelector('#travel-marker')?.dataset?.travel>.35 :
          room.dataset.role && (phase==="look"?radius>Math.min(44,innerWidth*.09):phase==="departure"?radius<155:radius>=150))){
          window.paused=true
          held.push(fn)
        } else fn(time)
      })
      window.resume=(at)=>{
        window.paused=false
        window.pauseAt=at
        held.splice(0).forEach(fn=>window.requestAnimationFrame(fn))
      }
    })
    await press(p.locator('#brief a[href$="#payment"]'))
    await p.waitForFunction(()=>!document.body.dataset.journey && window.document.querySelector('#brief-caption:not([hidden])'))
    await wait(500)
    if(mode==="skins"){
      await press(p.locator('[aria-controls=frame-key]'))
      await press(p.locator('#show-skins'))
      assert(await p.locator('#show-skins').isChecked())
      await p.keyboard.press("Escape")
    }
    if(mode && Number.isInteger(Number(mode)))await p.evaluate(n=>document.querySelector('#travel-room').dataset.overrideDoors=n,mode)
    for(let n=2;n<=3;n++){
      await press(p.locator('[data-step="1"]'))
      await wait(710)
    }
    await p.evaluate(()=>window.resume("departure"))
    await press(p.locator('[data-step="1"]'))
    const pause=()=>p.waitForFunction(()=>window.paused,null,{polling:30})
    await pause()
    const pane=async how=>p.evaluate(how=>document.body.dataset.pane=how,how)
    assert.equal(await p.locator('#travel-room').getAttribute('data-role'),'uses')
    await shot("uses")
    await p.evaluate(()=>window.resume("outside"))
    await pause()
    await shot("road")
    await p.evaluate(()=>window.resume("look"))
    await pause()
    await shot("approach")
    await p.evaluate(()=>window.resume("arrival"))
    await pause()
    assert.equal(await p.locator('#travel-room').getAttribute('data-role'),'offers')
    assert.equal(await p.locator('#travel-room').getAttribute('data-skin'),String(mode==='skins'))
    console.log(await p.locator('#travel-room').evaluate(el=>({...el.dataset})))
    for(const how of ['plain','split','high','pair']){
      await pane(how)
      await shot(how)
    }
    await p.evaluate(()=>window.resume(""))
    console.log(width,"ok")
   } catch(e) {await shot("error");throw e} finally {await p.close()}
  }
  assert.deepEqual(problems,[])
 } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
