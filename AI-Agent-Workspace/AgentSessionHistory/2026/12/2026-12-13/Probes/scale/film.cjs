// Show the two proportions, a group on the wall, and a declaration under the same layout.
const {chromium}=require("playwright")
const {resolve,join}=require("node:path")
const {pathToFileURL}=require("node:url")
const {mkdirSync,writeFileSync}=require("node:fs")
const assert=require("node:assert/strict")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const [dir]=process.argv.slice(2)
mkdirSync(dir,{recursive:true})
;(async()=>{
 const b=await chromium.launch(browserLaunchOptions())
 const p=await b.newPage({offline:true,viewport:{width:1216,height:770}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 try{
  await p.clock.install()
  await p.goto(pathToFileURL(resolve("dist/Scale/Start.html")).href)
  await p.waitForSelector(".tag")
  await p.clock.pauseAt((await p.evaluate(()=>Date.now()))+250)
  let i=0
  async function record(selector,hold=1000,action=""){
   if(selector)await p.locator(selector).evaluate((b,option)=>{
     if(option){b.value=option;b.dispatchEvent(new Event("change",{bubbles:true}))}else b.click()
   },action)
   const duration=selector?560:40
   for(let ms=40;ms<=duration;ms+=40){
     await p.clock.fastForward(40)
     const picture=await p.screenshot({type:"jpeg",quality:94})
     for(let j=0;j<=(ms===duration?hold:0);j+=40)
       writeFileSync(join(dir,String(i++).padStart(4,"0")+".jpg"),picture)
   }
   console.log(i,selector)
  }
  await record(null,1450);await record("#tall",1450)
  await record('.tag[aria-label^=Bitwarden]')
  await record("#groups",780,"route");await record("#next",750)
  await record("#entries button:nth-child(3)",1550)
  await record("#reset",450);await record("#all",800)
  await record('.tag[aria-label^=DNN]',800);await record("#libs",950)
  await record("#entries button:first-child",1500);await record("#all",1200)
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
