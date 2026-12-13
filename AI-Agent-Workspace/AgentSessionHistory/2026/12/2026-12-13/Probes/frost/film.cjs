// Photograph actual animation frames at equal intervals. Drag around the selected room, then open one file.
const {chromium}=require("playwright")
const {resolve,join}=require("node:path")
const {pathToFileURL}=require("node:url")
const {mkdirSync,writeFileSync}=require("node:fs")
const assert=require("node:assert/strict")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const [dir,stride="40"]=process.argv.slice(2)
const interval=+stride
const shots=resolve(dir)
mkdirSync(shots,{recursive:true})
const viewport={width:1160,height:728}

;(async()=>{
  const browser=await chromium.launch(browserLaunchOptions())
  const errors=[],rows=[["frame","zoom","mode","membrane","cards","wires","layer"]]
  try{
    const page=await browser.newPage({viewport,offline:true})
    page.on("pageerror",e=>{console.log(e.stack);errors.push(e.message)})
    page.on("request",r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    page.on("console",m=>{if(m.type()==="error")errors.push(m.text())})
    await page.clock.install()
    await page.goto(pathToFileURL(resolve("dist/Frost/Start.html")).href)
    await page.waitForSelector('body[data-depth="World"]')
    await page.clock.pauseAt((await page.evaluate(()=>Date.now()))+550)
    let index=0
    async function take(hold=0){
      const data=await page.evaluate(()=>[document.body.dataset.position,document.body.dataset.depth,
        document.getElementById("travel-room").dataset.film,
        document.querySelectorAll(".perspective-card").length,document.querySelectorAll("#map-connections path.connection-path").length,
        document.body.dataset.journey])
      rows.push([index,...data])
      const jpg=await page.screenshot({type:"jpeg",quality:94})
      for(let i=0;i<=hold/interval;i++)writeFileSync(join(shots,String(index++).padStart(4,"0")+".jpg"),jpg)
    }
    async function change(level,hold=580){
      await page.locator("#depth-bar div button").nth(level).evaluate(b=>b.click())
      for(let time=0;time<=3500;time+=interval){
        await page.clock.fastForward(interval)
        const done=await page.evaluate(()=>document.body.dataset.busy==="false")
        await take(done?hold:0)
        if(done){console.log(index,rows.at(-1));return}
      }
      throw Error("unfinished move")
    }
    await take(850)
    await change(1)
    await page.mouse.move(820,492)
    await page.mouse.down()
    for(let ms=0;ms<=2000;ms+=interval){
      const t=Math.sin(Math.PI*ms/2000)**2
      await page.mouse.move(820-240*t,492-95*t)
      await page.clock.fastForward(interval)
      await take(ms===2000?380:0)
    }
    await page.mouse.up()
    await change(0,1200)
    await change(1,650)
    await change(2,900)
    assert.deepEqual(errors,[])
  }finally{
    writeFileSync(join(shots,"motion.tsv"),rows.map(r=>r.join("\t")).join("\n")+"\n")
    await browser.close()
  }
})()
