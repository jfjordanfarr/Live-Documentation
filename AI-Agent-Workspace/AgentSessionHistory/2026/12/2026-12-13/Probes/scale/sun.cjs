// Replay the daylight sweep, a continuous drag under the islands and the two bases for counting.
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
  await p.goto(pathToFileURL(resolve("dist/Scale/Sky.html")).href)
  await p.waitForSelector(".n")
  let i=0
  async function save(hold=1){
   const picture=await p.screenshot({type:"jpeg",quality:95})
   for(let j=0;j<hold;j++)writeFileSync(join(dir,String(i++).padStart(4,"0")+".jpg"),picture)
  }
  const smooth=t=>.5-.5*Math.cos(Math.PI*t)
  await save(28)
  for(let j=1;j<=60;j++){
   await p.locator("#sun").evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event("input"))},Math.round(-48+130*smooth(j/60)))
   await save()
  }
  await save(18)
  await p.mouse.move(600,458);await p.mouse.down()
  for(let j=1;j<=48;j++){
   const t=smooth(j/48)
   await p.mouse.move(600+24*Math.sin(t*Math.PI),458-108*t)
   await save()
  }
  await p.mouse.up();await save(28)
  for(const sel of ["#labels","#pairs"]){await p.locator(sel).click();await save(44)}
  await p.mouse.move(600,350);await p.mouse.down()
  for(let j=1;j<=48;j++){
    await p.mouse.move(600,350+108*smooth(j/48));await save()
  }
  await p.mouse.up();await save(30)
  console.log(i)
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
