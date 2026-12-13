// Open from disk, check the matched pause points, play both films, and repeat on a narrow screen.
const { chromium }=require("playwright")
const { resolve,join }=require("node:path")
const { pathToFileURL,fileURLToPath }=require("node:url")
const { readFileSync, statSync }=require("node:fs")
const { browserLaunchOptions }=require(resolve("tests/e2e/browser-launch.ts"))
const assert=require("node:assert/strict")
const [folder,out]=process.argv.slice(2)
async function compare(){
  // The source template gets its neighbours when the offline folder is assembled.
  for(const file of ["Compare.html","compare.css","compare.js"]){
    const source=resolve(__dirname,file==="Compare.html"?file+".in":file)
    assert(readFileSync(source).equals(readFileSync(resolve(folder,file))),file)
  }
  const browser=await chromium.launch(browserLaunchOptions())
  const errors=[]
  try{
    for(const width of [1366,390]){
      const phone=width===390
      const p=await browser.newPage({offline:true,viewport:{width,height:phone?844:640},hasTouch:phone})
      p.on("request",r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
      p.on("console",m=>{if(m.type()==="error")errors.push(m.text())})
      p.on("pageerror",e=>errors.push(e.message))
      p.setDefaultTimeout(8000)
      await p.goto(pathToFileURL(resolve(folder,"Compare.html")).href)
      const press=selector=>phone?p.tap(selector):p.click(selector)
      const check=async(a,b)=>{
        await p.waitForFunction(times=>[...document.querySelectorAll("video")].every((v,i)=>
          !v.seeking && v.readyState>=2&&Math.abs(v.currentTime-.032*times[i])<.03),[a,b])
        assert.equal(await p.locator("#problem").isVisible(),false)
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      }
      await check(84,84)
      const links=await p.locator('a[href],link[href],script[src],video[src]').evaluateAll(nodes=>nodes.map(el=>el.href||el.src))
      for(const link of links)assert(statSync(fileURLToPath(link)).isFile(),link)
      await p.screenshot({path:join(out,width+"-compare.jpg"),quality:92,fullPage:true})
      await press('[data-frame="202"]')
      await check(186,202)
      await press('#request')
      await check(186,202)
      await press('[data-frame="135"]')
      await check(128,135)
      await press("#play")
      await p.waitForFunction(()=>[...document.querySelectorAll("video")].every(v=>!v.paused&&v.currentTime>4.55))
      await press("#play")
      await p.locator("input").press("Home")
      await check(0,0)
      await p.locator("input").press("ArrowRight")
      await check(1,1)
      console.log(width,"passed")
      await p.close()
    }
    assert.deepEqual(errors,[])
  }catch(e){console.log(errors);throw e}finally{await browser.close()}
}
compare().catch(e=>{console.error(e);process.exitCode=1})
