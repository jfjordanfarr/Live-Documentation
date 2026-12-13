// Open the portable answers as a recipient, with all network access blocked. Count visible names, actual wires and collisions.
const {chromium}=require("playwright")
const {resolve,join}=require("node:path")
const {pathToFileURL}=require("node:url")
const fs=require("node:fs"),assert=require("node:assert/strict")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const {localMapStill}=require(resolve("tests/e2e/still-picture.ts"))
const {textBoxes,overlapsAmong,truncations,cardLayoutHygiene}=require(resolve("tests/e2e/design-audit.ts"))
const out=process.argv[2]
fs.mkdirSync(out,{recursive:true})
;(async()=>{
  const b=await chromium.launch(browserLaunchOptions()),errors=[]
  try{
    for(const width of [1366,390]){
      for(const [i,name] of ["absent","full","page"].entries()){
        const p=await b.newPage({offline:true,viewport:{width,height:width===390?844:640}})
        // tsx keeps function names in the Playwright evaluator but does not supply its helper in the browser.
        await p.addInitScript("globalThis.__name=value=>value")
        p.on("pageerror",e=>errors.push(e.message))
        p.on("request",r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
        await p.goto(pathToFileURL(resolve("dist/Operations/Start.html")).href)
        if(!i)await p.screenshot({path:join(out,"start-"+width+".jpg"),quality:95})
        assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
        await p.locator("a").nth(i).click()
        await p.waitForSelector("#map-container .node-card")
        await localMapStill(p)
        const pairs=await p.locator("#map-connections .connection-path").evaluateAll(els=>els.map(e=>[e.dataset.sourceSymbol,e.dataset.targetSymbol]))
        assert.deepEqual(pairs,[[i===2?"Page_Load":"Post","PaymentsEnabled"]])
        if(!i)assert.match(await p.locator("#pathfind-status").innerText(),/Start row unconfirmed/)
        if(i<2)assert.equal(await p.locator('#map-container .symbol-row[data-symbol="Get"]:visible').count(),1)
        const selectors=["#map-container .node-card .symbol-label-text","#map-container .local-file-name-text"]
        const names=await textBoxes(p,selectors),overlap=overlapsAmong(names),cuts=await truncations(p,selectors)
        const layout=await cardLayoutHygiene(p)
        await p.screenshot({path:join(out,name+"-"+width+".jpg"),quality:95})
        console.log([name,width,pairs[0].join(" → "),names.length,overlap.length,cuts.length,layout.checkedCards,layout.emptyCards.length,layout.midWordWraps.length].join("\t"))
        if(overlap.length||cuts.length||layout.emptyCards.length||layout.midWordWraps.length)errors.push({width,name,overlap,cuts,layout})
        await p.close()
      }
    }
    assert.deepEqual(errors,[])
  }finally{await b.close()}
})()
