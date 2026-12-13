// Sample the order search from inside the page and across the Playwright round trip after a real pin click.
const {resolve}=require("node:path")
const {pathToFileURL}=require("node:url")
const {chromium}=require("playwright")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const {PERSISTED_UI_KEY,PERSISTED_UI_VERSION}=require(resolve("packages/explorer/src/client/persistence/local-storage.ts"))
const {FIVE_ESTATE}=require(resolve("tests/e2e/scopes.ts"))
const {AT_READING_SIZE,localMapSettled,localRetainUrl,panIntoView}=require(resolve("tests/e2e/still-picture.ts"))
const assert=require("node:assert/strict")
async function run(){
  const browser=await chromium.launch(browserLaunchOptions())
  try{
    for(const sample of [0,1,2]){
      const p=await browser.newPage({offline:true,viewport:{width:1600,height:1000}})
      p.setDefaultTimeout(12000)
      const localMap={...AT_READING_SIZE,orderStarts:0,searchStarts:4,searchPatience:4,moveMs:0}
      await p.addInitScript(({key,value})=>localStorage.setItem(key,value),
        {key:PERSISTED_UI_KEY,value:JSON.stringify({version:PERSISTED_UI_VERSION,tuning:{localMap}})})
      await p.goto(localRetainUrl(pathToFileURL(resolve(process.argv[2])).href,FIVE_ESTATE))
      await p.waitForSelector("#map-connections .connection-path:not(.bundle-run)",{state:"attached"})
      await localMapSettled(p,45000)
      const target=p.locator("#map-container .node-card:not(.local-focus) .symbol-row:not(.branch-symbol-hidden) .local-symbol-pin").first()
      await panIntoView(p,target)
      await p.evaluate(()=>{
        let zero=0
        const rows=window.samples=[]
        const sample=window.sample=(event)=>{
          const {searchStatus,searchTried,searchNext}=document.querySelector("#map-container .local-placed").dataset
          rows.push([Math.round(performance.now()-zero),event,searchStatus,+searchTried,+searchNext])
        }
        document.addEventListener("click",()=>{
          zero=performance.now()
          sample("click")
          const observer=new MutationObserver(records=>{
            for(const r of records)if(r.oldValue!==r.target.getAttribute(r.attributeName))sample(r.attributeName)
          })
          observer.observe(document.getElementById("map-container"),{subtree:true,attributes:true,attributeOldValue:true,attributeFilter:["data-search-tried","data-search-status"]})
        },{capture:true,once:true})
      })
      await target.click()
      if(process.argv[3]==="later")await p.waitForTimeout(300)
      await p.evaluate(()=>window.sample("reader"))
      await localMapSettled(p,45000)
      const result=await p.evaluate(()=>{window.sample("rest");return window.samples})
      for(const row of result)console.log([sample,...row].join("\t"))
      assert.equal(result[0][3],4)
      assert.equal(result.at(-1)[3],4)
      assert(result.some(r=>r[2]==="running"&&r[3]===0&&r[4]===1))
      await p.close()
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
