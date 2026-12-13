// A wheel gesture may change emphasis. Check the chosen file, the other branch and the map coordinates as well.
const {resolve,join}=require("node:path")
const {mkdirSync,writeFileSync}=require("node:fs")
const {pathToFileURL}=require("node:url")
const {chromium}=require("playwright")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const assert=require("node:assert/strict")
const [file,dir]=process.argv.slice(2), log=[],errors=[]
mkdirSync(dir,{recursive:true})
async function run(){
  const browser=await chromium.launch(browserLaunchOptions())
  try{
    for(const width of [1440,390]){
      const page=await browser.newPage({offline:true,viewport:{width,height:width===390?844:900}})
      page.setDefaultTimeout(7000)
      page.on('pageerror',e=>errors.push(e.message))
      page.on("request",r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
      await page.goto(pathToFileURL(resolve(file)).href)
      await page.waitForSelector(".other-leg .node-card")
      await page.waitForTimeout(1300)
      const snapshot=async tag=>{
        await page.mouse.move(5,5)
        await page.waitForTimeout(520)
        const row=await page.evaluate(()=>{
          const view=document.getElementById("view-map")
          const k=new DOMMatrix(getComputedStyle(document.getElementById("map-viewport")).transform).a
          const a=document.querySelector(".other-leg .node-card")
          const b=document.querySelector(".choice .pathfind-path-hop")
          const rects=Array.from(document.querySelectorAll(".node-card"),n=>{
            const r=n.getBoundingClientRect(),c=a.getBoundingClientRect()
            return [n.dataset.id,Math.round((r.x-c.x)/k),Math.round((r.y-c.y)/k)]
          })
          return [k,b.textContent,a.dataset.id,+getComputedStyle(a).opacity,view.style.getPropertyValue("--other-wire"),rects]
        })
        console.log(width,tag,...row.slice(0,5))
        log.push([width,tag,...row])
        await page.screenshot({path:join(dir,width+'-'+tag+'.jpg'),quality:94})
        return row
      }
      const first=await snapshot("open")
      for(const [tag,dy] of [["near",-480],["far",width===390?1350:540]]){
        const box=await page.locator(".node-card[data-id$='GatewaySettings.cs']").boundingBox()
        await page.mouse.move(Math.max(80,Math.min(width-20,box.x+box.width/2)),Math.min(690,Math.max(315,box.y+box.height/2)))
        await page.mouse.wheel(0,dy)
        const row=await snapshot(tag)
        assert.equal(row[1],first[1])
        assert.equal(row[2],first[2])
        assert.equal(row[5].length,first[5].length)
        for(const [id,x,y] of row[5]){
          const point=first[5].find(p=>p[0]===id)
          assert(Math.abs(point[1]-x)<=1&&Math.abs(point[2]-y)<=1,id)
        }
      }
      await page.locator(".choice button:last-child").click()
      await page.waitForTimeout(950)
      const other=await snapshot("proxy")
      assert(other[1].includes("HubProxy"))
      await page.close()
    }
    writeFileSync(join(dir,"scale.json"),JSON.stringify(log))
    for(const width of [1440,390]){
      const rows=log.filter(r=>r[0]===width)
      assert(rows[1][5]<rows[2][5])
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
