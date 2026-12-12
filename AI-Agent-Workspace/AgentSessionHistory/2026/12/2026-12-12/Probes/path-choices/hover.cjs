// Measure the first unmoved pointer and what the first actual movement does.
const {chromium}=require('playwright'), {resolve}=require('node:path'),{pathToFileURL}=require('node:url')
const {browserLaunchOptions}=require(resolve('tests/e2e/browser-launch.ts'))
;(async()=>{
 const browser=await chromium.launch(browserLaunchOptions())
 try{
 for (const w of [1280,1440]) {
   const start=pathToFileURL(resolve(process.argv[2]||'dist/Branches','Start.html'))
   const p=await browser.newPage({offline:true,viewport:{width:w,height:w===1280?800:900}})
   p.setDefaultTimeout(8000)
   await p.addInitScript(()=>{
    window.samples=[]
    for (const type of ['pointermove','pointerover','mousemove','mouseover'])document.addEventListener(type,e=>{
      window.samples.push([Math.round(performance.now()),type,e.clientX,e.clientY,e.target.closest('.node-card')?.dataset.id])
    },{capture:true,passive:true})
   })
   const see=async()=> {
      await p.waitForTimeout(500)
      return p.evaluate(()=>({samples:window.samples.splice(0),classes:document.querySelector('#map-container').className, cards:[...document.querySelectorAll('.node-card.flow-lit')].map(c=>c.dataset.id)}))
   }
   for (const i of [0,1]){
    await p.goto(start.href)
    const link=p.locator("a").first()
    const {x,y,width,height}=await link.boundingBox()
    const px=i?x+width*.43:x+width/2,py=y+height/2
    await p.mouse.click(px,py)
    await p.waitForSelector('.node-card')
    await p.waitForTimeout(1100)
    const click=await see()
    await p.mouse.move(px+3,py+5)
    const moved=await see()
    await p.mouse.move(20,15)
    const cleared=await see()
    console.log(JSON.stringify({w,px,py,click,moved,cleared}))
   }
   await p.close()
 }
 }finally{await browser.close()}
})()
