// Does getting the pointer to the badge in time change the result on a current, unmodified reader?
const {chromium}=require("playwright")
const {resolve,join}=require("node:path")
const fs=require("node:fs")
const {pathToFileURL}=require("node:url")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
async function run(){
  const [html,link,out]=process.argv.slice(2)
  const url=pathToFileURL(resolve(html)).href+fs.readFileSync(link,"utf8").trim().slice(1)
  const browser=await chromium.launch(browserLaunchOptions())
  try{
    for(const early of [false,true]){
      const p=await browser.newPage({viewport:{width:1366,height:720},offline:true})
      await p.goto(url)
      const control=p.locator('.node-card[data-id="PaymentService/PaymentService.cs"] [aria-label="Inspect PaymentQuery"]').first()
      await control.waitFor({timeout:6000})
      await p.waitForTimeout(730)
      const bounds=await control.boundingBox()
      const point={x:bounds.x+bounds.width/2,y:bounds.y+bounds.height/2}
      if(early)await p.mouse.move(point.x,point.y)
      await p.waitForTimeout(3800)
      const target=await p.evaluate(({x,y})=>{
        const el=document.elementFromPoint(x,y)
        return [el.closest(".node-card")?.dataset.id,el.closest("button")?.ariaLabel]
      },point)
      console.log(early?"Point early":"Wait",JSON.stringify({bounds,after:await control.boundingBox(),target}))
      await p.screenshot({path:join(out,early?"early.jpg":"wait.jpg"),quality:90})
      await p.close()
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
