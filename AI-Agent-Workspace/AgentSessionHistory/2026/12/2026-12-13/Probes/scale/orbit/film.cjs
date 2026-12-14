// Change one dimension at a time with frame holds for comparing silhouettes.
const {chromium}=require("playwright")
const {browserLaunchOptions}=require(require("node:path").resolve("tests/e2e/browser-launch.ts"))
const {resolve,join}=require("node:path")
const {pathToFileURL}=require("node:url")
const {mkdirSync,writeFileSync}=require("node:fs")
const assert=require("node:assert/strict")
const dir=process.argv[2]
mkdirSync(dir,{recursive:true})
;(async()=>{
 const b=await chromium.launch(browserLaunchOptions())
 const p=await b.newPage({offline:true,viewport:{width:1366,height:760}})
 const errors=[]
 p.on("pageerror",e=>errors.push(e.message))
 try{
  await p.goto(pathToFileURL(resolve("dist/Scale/Orbit.html")).href+"#mode=fixed")
  await p.waitForSelector("canvas")
  let i=0
  async function save(hold=1){
   const picture=await p.screenshot({type:"jpeg",quality:95})
   for(let j=0;j<hold;j++)writeFileSync(join(dir,String(i++).padStart(4,"0")+".jpg"),picture)
  }
  async function pick(name,frames){
   await p.locator(name).click()
   await p.mouse.move(1,1)
   await save(frames)
  }
  async function drag(x,y,dx,dy,n){
   await p.mouse.move(x,y)
   await p.mouse.down()
   for(let j=1;j<=n;j++){
    const t=.5-.5*Math.cos(Math.PI*j/n)
    await p.mouse.move(x+dx*t,y+dy*t)
    await save()
   }
   await p.mouse.up()
  }
  await save(35)
  await pick("[data-mode=square]",40)
  await pick("[data-mode=radial]",45)
  await drag(393,457,188,-171,65)
  await save(26)
  await pick("[data-count=labels]",50)
  await pick("[data-count=files]",34)
  await drag(581,286,-188,171,55)
  await p.selectOption("#offers","view")
  await save(40)
  await p.selectOption("#offers","")
  await save(35)
  console.log(i)
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
