// Replay the visitor's seven clicks and check a separate eighth click on Clear.
const {chromium}=require("playwright")
const {pathToFileURL}=require("node:url")
const {join,resolve}=require("node:path")
const fs=require("node:fs")
const assert=require("node:assert/strict")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
async function run(){
  const browser=await chromium.launch(browserLaunchOptions())
  try{
    const p=await browser.newPage({viewport:{width:1366,height:720},offline:true})
    const errors=[]
    p.on("pageerror",e=>errors.push(e.message))
    await p.goto(pathToFileURL(resolve('dist/Through/Explore.html')).href)
    await p.evaluate(()=>{for(const e of document.querySelectorAll('input[type=search],input[placeholder*=search i]'))e.disabled=true})
    const shot=async name=>{
      await p.waitForTimeout(1200)
      const bytes=await p.screenshot({quality:90,path:join(process.argv[2],name+'.jpg')})
      return bytes
    }
    await shot('00-open')
    const steps=fs.readFileSync(join(__dirname,'visitor.txt'),'utf8').trim().split('\n')
    const pictures={}
    for(const step of [...steps,'08-clear click 965 76']){
      const [name,action,x,y]=step.split(' ')
      assert.equal(action,'click')
      await p.mouse.move(+x,+y,{steps:15})
      await p.mouse.click(+x,+y)
      pictures[name]=await shot(name)
      console.log(name,await p.locator('.w-road-group:not(.quiet)').count())
    }
    assert(await p.locator('#view-world').isVisible())
    assert.equal(await p.locator('.w-road-group:not(.quiet)').count(),0)
    assert.deepEqual(errors,[])
    console.log("Same panel and view on Back",pictures['01-gateway'].equals(pictures['03-back']))
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
