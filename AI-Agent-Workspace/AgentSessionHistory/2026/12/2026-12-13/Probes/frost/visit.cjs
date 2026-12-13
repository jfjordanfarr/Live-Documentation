// Land on each file in the same offline reader, then compare the actual path tips with their cards.
const {chromium}=require("playwright")
const {resolve,join}=require("node:path")
const {pathToFileURL}=require("node:url")
const {mkdirSync,writeFileSync}=require("node:fs")
const assert=require("node:assert/strict")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const [dir,width="1280",height="760",study="Frost"]=process.argv.slice(2)
const shots=resolve(dir)
mkdirSync(shots,{recursive:true})

function measure(){
  const id=document.querySelector("#depth-title select[aria-label=File]").value
  const cards=[...document.querySelectorAll("#map-container .node-card")]
  const subject=cards.find(c=>c.dataset.id===id)?.getBoundingClientRect()
  const wires=[...document.querySelectorAll("#map-connections path.connection-path[data-source-id][data-target-id]:not(.self-loop)")]
  const ends=wires.flatMap(p=>{
    const tip=distance=>p.getPointAtLength(distance).matrixTransform(p.getScreenCTM())
    const starts=tip(0), finishes=tip(p.getTotalLength())
    const dist=(pt,id)=>{
      const card=cards.find(c=>c.dataset.id===id)
      if(!card)throw Error("no card for "+id)
      // A hub sits astride the card's edge. Compare with its visible mark.
      const pins=[...card.querySelectorAll(".symbol-anchor")].map(pin=>pin.getBoundingClientRect()).filter(r=>r.width&&r.height)
      return Math.min(...pins.map(r=>Math.hypot(Math.max(0,r.left-pt.x,pt.x-r.right),Math.max(0,r.top-pt.y,pt.y-r.bottom))))
    }
    const a=p.dataset.sourceId,b=p.dataset.targetId
    return Math.min(Math.max(dist(starts,a),dist(finishes,b)),Math.max(dist(starts,b),dist(finishes,a)))
  })
  return [id,cards.length,ends.length,Math.max(0,...ends).toFixed(2),!!subject&&subject.right>0&&subject.left<innerWidth&&subject.top>=56&&subject.bottom<=innerHeight-63]
}
;(async()=>{
  const browser=await chromium.launch(browserLaunchOptions())
  const err=[],rows=[["file","cards","lines","largest gap to pin (px)","subject visible"]]
  try{
    const page=await browser.newPage({viewport:{width:+width,height:+height},offline:true,reducedMotion:"reduce"})
    page.on("pageerror",e=>{console.log(e.stack);err.push(e.message)})
    page.on("request",r=>{if(/^https?:/.test(r.url()))err.push(r.url())})
    page.on("console",m=>{if(m.type()==="error")err.push(m.text())})
    const take=name=>page.screenshot({path:join(shots,name+".jpg"),quality:92})
    const land=async n=>{
      await page.waitForFunction(n=>document.body.dataset.depth===n&&document.body.dataset.busy==="false"&&!!document.querySelector("#depth-title"),n,{timeout:6500})
      await page.waitForTimeout(90)
    }
    await page.goto(pathToFileURL(resolve("dist",study,"Start.html")).href)
    await land("World")
    await take("world")
    const systems=page.locator("#depth-title select").first(),files=page.locator("#depth-title select").last()
    for(const name of await systems.locator("option").evaluateAll(tags=>tags.map(t=>t.value))){
      const object=page.locator('.w-focus[data-focus="'+name+'"] polygon')
      const box=await object.boundingBox()
      await page.mouse.click(box.x+box.width/2,box.y+box.height/2)
      await land("3D")
      assert.equal(await systems.inputValue(),name)
      await take(name)
      for(const id of await files.locator("option").evaluateAll(tags=>tags.map(t=>t.value))){
        if(await files.inputValue()===id)await page.locator("#depth-bar div button").nth(0).click()
        else await files.selectOption(id)
        await land("2D")
        const m=await page.evaluate(measure)
        console.log(m.join("\t"))
        assert.equal(m[0],id)
        await take("file-"+(rows.length))
        rows.push(m)
      }
      await page.locator("#depth-bar div button").nth(2).click()
      await land("World")
    }
    const inventory=require("node:fs").readFileSync(join(__dirname,"../../../2026-12-12/Probes/journeys/glass/positions.tsv"),"utf8")
    const expected=new Set(inventory.trim().split("\n").slice(1).map(row=>row.split("\t")[2]))
    assert.equal(expected.size,35) // Estate.sln, README.md and board.md are outside the seven systems.
    assert.deepEqual(new Set(rows.slice(1).map(r=>r[0])),expected)
    assert.deepEqual(err,[])
    assert.ok(rows.slice(1).every(r=>r[1]===1 || r[2]>0),"a map with neighbours must have wires")
    assert.deepEqual(rows.slice(1).filter(r=>+r[3]>1||!r[4]),[])
  }finally{
    writeFileSync(join(shots,"visits.tsv"),rows.map(r=>r.join("\t")).join("\n")+"\n")
    await browser.close()
  }
})()
