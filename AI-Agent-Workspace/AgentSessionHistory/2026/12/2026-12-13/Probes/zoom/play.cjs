// Drive the real offline reader. October's successful crossing is now an abort case.
const {chromium}=require("playwright")
const {resolve,join}=require("node:path")
const {pathToFileURL}=require("node:url")
const fs=require("node:fs")
const assert=require("node:assert/strict")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const [file,dir,mode="push",edition]=process.argv.slice(2)
fs.mkdirSync(dir,{recursive:true})

async function run(){
  const browser=await chromium.launch(browserLaunchOptions())
  try{
    const mobile=mode==="touch", film=mode==="film"
    const viewport=mobile?{width:390,height:844}:{width:1366,height:720}
    const page=await browser.newPage({offline:true,hasTouch:mobile,viewport,
      ...(film?{recordVideo:{dir,size:viewport}}:{})})
    const errors=[]
    page.on("pageerror",e=>errors.push(e.message))
    page.on("request",r=>{if(/^https?:/.test(r.url())) errors.push(r.url())})
    page.on("console",m=>{if(m.type()==="error")errors.push(m.text())})
    const wait=delay=>page.waitForTimeout(delay)
    const state=()=>page.evaluate(()=>{const {depth,edge,pressure,position,busy}=document.body.dataset
      return [depth,Number(edge),Number(pressure),Number(position),busy]})
    const take=async name=>{
      const row=await state()
      console.log(name,...row)
      if(!film)await page.screenshot({path:join(dir,name+".jpg"),quality:92})
      return row
    }
    async function landed(name){
      await page.waitForFunction(n=>document.body.dataset.depth===n&&document.body.dataset.busy==="false",name,{timeout:4800})
      await wait(220)
    }
    const roll=async(delta,ms=115)=>{await page.mouse.wheel(0,delta);await wait(ms)}
    await page.goto(pathToFileURL(resolve(file)).href)
    if(edition==="frost"){
      await landed("World")
      const box=await page.locator('.w-focus[data-focus="gateway"] polygon').boundingBox()
      const point=(x,y)=>mobile?page.touchscreen.tap(x,y):page.mouse.click(x,y)
      await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
      await wait(350)
      assert.deepEqual((await state()).slice(0,4),["World",0,0,5])
      await point(box.x+box.width/2,box.y+box.height/2)
      await landed("3D")
      const label=await page.locator('#travel-room [data-lit=true]').boundingBox()
      await point(label.x+label.width/2,label.y+label.height/2)
    }
    await landed("2D")
    await page.mouse.move(viewport.width/2,viewport.height/2)
    const buttons=page.locator("#depth-bar div button")
    const card=page.locator('#view-map [data-id="Gateway/Controllers/PaymentsController.cs"]').first()
    const original=await card.boundingBox()
    await take("start")
    if(mobile){
      const session=await page.context().newCDPSession(page)
      const pinch=async(out)=>{
        for(let i=0;i<=16;i++){
          const d=out?146-7*i:34+7*i
          await session.send("Input.dispatchTouchEvent",{type:i===0?"touchStart":"touchMove",touchPoints:[{x:195,y:405-d,id:0},{x:195,y:405+d,id:1}]})
          await wait(32)
        }
        await session.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]})
      }
      if(edition!=="frost")await page.locator("#depth-title button").last().tap()
      for(const [i,next] of ["3D","World","3D","2D"].entries()){
        const out=i<2
        await pinch(out);await wait(270)
        const row=await take("stop-"+i)
        assert.equal(row[1],out?1:-1);assert.equal(row[2],0)
        await pinch(out);await landed(next)
        await take("arrive-"+i)
      }
      await buttons.nth(1).tap();await landed("3D")
      await page.setViewportSize({width:810,height:540})
      await wait(850)
      assert.equal((await state())[0],"3D")
      assert.equal((await page.locator("#travel-room").boundingBox()).width,810)
      await take("resize")
    }else if(mode==="pause"){
      await page.locator("#depth-title button").last().click()
      // An unbroken train across the stop must not spend a second stroke.
      for(let i=0;i<13;i++)await roll(100,40)
      const row=await take("coast")
      assert.deepEqual(row.slice(0,3),["2D",1,0])
      await wait(230)
      for(let i=0;i<5;i++)await roll(105)
      await landed("3D")
      await take("second")
      await buttons.nth(0).click()
      await landed("2D")
      await page.emulateMedia({reducedMotion:"reduce"})
      await wait(550)
      for(let i=0;i<7;i++)await page.keyboard.press("-")
      await wait(70)
      const partial=await take("reduced")
      assert(partial[2]>0&&partial[3]===1)
      await page.keyboard.press("Escape")
      assert.equal((await state())[2],0)
      for(let i=0;i<4;i++)await page.keyboard.press("-")
      await landed("3D")
      assert.equal(await page.locator(".perspective-transition").count(),0)
      await buttons.last().focus()
      await page.keyboard.press("Enter");await landed("World")
      await buttons.first().click();await landed("2D")
    }else{
      if(!film){
        // Moving a pointer and keyboard focus through every view must not move the cards.
        for(const b of await buttons.all()){await b.hover();await b.focus()}
        assert.deepEqual(await card.boundingBox(),original)
        await roll(4000,450);await roll(120,245)
        const bounded=await take("fling")
        assert.deepEqual(bounded.slice(0,3),["2D",0,0])
        await roll(110);await roll(110,380)
        assert.equal((await state())[1],1)
        await roll(4000,450);await roll(120,245)
        const before=await take("october")
        assert(before[0]==="2D"&&before[2]>0&&before[3]>1&&before[3]<2)
        await wait(980)
        assert.deepEqual((await state()).slice(0,4),["2D",1,0,1])
        const inside=await page.locator("#view-map .node-card").evaluateAll(list=>list.every(el=>{
          const b=el.getBoundingClientRect()
          return b.left>=0&&b.top>=58&&b.right<=innerWidth&&b.bottom<=innerHeight-66
        }))
        assert(inside)
        await roll(110,230);await roll(-100,275)
        const reversed=await take("reverse")
        assert(reversed[0]==="2D"&&reversed[3]<1)
        await buttons.first().click();await landed("2D")
      }
      for(const [i,next] of ["3D","World","3D","2D"].entries()){
        const dir=i<2?1:-1
        for(let n=0;n<8&&(await state())[1]!==dir;n++)await roll(dir*110,95)
        await wait(190)
        const row=await take("stop-"+i)
        assert.equal(row[1],dir);assert.equal(row[2],0)
        await roll(dir*100,112);await roll(dir*100,175)
        const peek=await take("peek-"+i)
        assert(peek[2]>0&&peek[2]<1)
        await roll(dir*100,128);await roll(dir*100,140)
        await landed(next)
        await take("arrive-"+i)
      }
      assert.deepEqual(await card.boundingBox(),original)
      if(!film){
        for(let i=0;i<35;i++)await roll(115,55)
        await wait(320)
        const row=await take("sustained")
        assert.deepEqual(row.slice(0,3),["3D",0,0])
        await buttons.first().click();await landed("2D")
        assert.deepEqual(await card.boundingBox(),original)
      }
    }
    assert.deepEqual(errors,[])
    await page.close()
    if(film)await page.video().saveAs(join(dir,"RoundTrip.webm"))
    console.log(mode,"OK")
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
