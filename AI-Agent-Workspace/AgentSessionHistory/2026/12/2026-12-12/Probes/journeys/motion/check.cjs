// Compare the actual route's names and the little cells in its folder handles with the embedded board and scan.
// Also photograph the outgoing Portal and incoming Gateway at fixed moments of the very same crossing.
const {resolve,join}=require("node:path"),fs=require("node:fs"),assert=require("node:assert/strict")
const {pathToFileURL}=require("node:url")
const {Time}=require(resolve("scripts/motion-sheet/stepped-clock.ts"))
const {chromium}=require("playwright")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const {readScan,graphViewOf}=require("@live-documentation/stored-form")
const {parseBoard}=require("@live-documentation/engine/live-docs/board")
const {deriveBoardGraph}=require("@live-documentation/engine/live-docs/boardGraph")
const [file,folder,widths="1280,390",limit="4"]=process.argv.slice(2)
const issues=[]
fs.mkdirSync(folder,{recursive:true})
async function partitions() {
  const html=fs.readFileSync(file,"utf8")
  const block=id=>html.match(new RegExp('id="live-docs-'+id+'"[^>]*>([^<]+)'))[1]
  const board=JSON.parse(block("scan-meta")).board
  const {value}=await readScan(Buffer.from(block("stored-scan"),"base64"))
  const view=graphViewOf(value)
  const files=Object.fromEntries(view.paths.map(id=>[id,view.file(id)]))
  return deriveBoardGraph(parseBoard(board.text),{files,root:view.root},board.path).things.filter(t=>t.files.length)
}
async function run() {
 const pieces=await partitions()
 const browser=await chromium.launch(browserLaunchOptions())
 try {
  for (const width of widths.split(',').map(Number)) {
    const p=await browser.newPage({offline:true,viewport:{width,height:width<600?844:800},hasTouch:width<600})
    p.on("pageerror",err=>issues.push(err.message))
    p.on("request",r=>{if(/^https?:/.test(r.url())) issues.push(r.url())})
    p.on("console",m=>{if(m.type()==="warning"&&m.text().includes("interrupted")) issues.push(m.text())})
    p.setDefaultTimeout(9500)
    await p.clock.install()
    await p.addInitScript(require('./observe.cjs'))
    await p.goto(pathToFileURL(resolve(file)).href)
    await p.waitForSelector("#brief[open]")
    const time=new Time(p,await p.context().newCDPSession(p))
    await time.freeze()
    const click=sel=>p.evaluate(sel=>document.querySelector(sel).click(),sel)
    if(!await p.isChecked("#show-skins")) await click("#show-skins")
    await click('#brief a[href$="#payment"]')
    await time.move(3700)
    const next=()=>click('[data-step="1"]')
    for(let i=1;i<Number(limit)-1;i++){
      await next()
      for(let z=0;z<20;z++){
        await time.move(480)
        if(await p.evaluate(()=>!document.body.dataset.journey))break
      }
      await time.move(400)
    }
    const snapshot=async()=>p.evaluate(()=>{
      const map=document.getElementById('view-map')
      const age=document.getElementById('view-world').getBoundingClientRect()
      const pos=(id,el)=>{
        const r=el.getBoundingClientRect()
        return {id,x:(r.left+r.right)/2,y:(r.top+r.bottom)/2,seen:r.bottom>age.top&&r.top<age.bottom&&r.left<age.right&&r.right>age.left}
      }
      const cards=Array.from(map.querySelectorAll('.node-card'),c=>pos(c.dataset.id,c.querySelector('.node-title')))
      const cells=Array.from(map.querySelectorAll('.local-handle-cells circle[data-cell-file]')).filter(c=>c.getBoundingClientRect().width>0).map(c=>pos(c.dataset.cellFile,c))
      return {cards,cells}
    })
    const {cards,cells}=await snapshot()
    const ids=a=>a.map(r=>r.id).sort()
    const stops=pieces.filter(t=>t.files.some(id=>ids(cards).includes(id)))
    const names=ids([...cells,...cards]), expected=stops.flatMap(t=>t.files).sort()
    const coverage=stops.map(t=>({piece:t.thing.name,files:t.files.length,cards:cards.filter(c=>t.files.includes(c.id)).length,cells:cells.filter(c=>t.files.includes(c.id)).length}))
    console.log({width,coverage,distinct:new Set(names).size})
    fs.writeFileSync(join(folder,width+"-membership.json"),JSON.stringify({coverage,cards,cells,expected},null,2))
    assert.equal(cards.length,12)
    assert.equal(cells.length,17)
    assert.deepEqual(names,expected)
    const rows=[]
    const sample=async()=>{
      const row=await p.evaluate(()=>{
        const layer=document.querySelector('.perspective-transition')
        const r=document.getElementById('travel-room')
        const labels=[...r.querySelectorAll('.force-graph-label')].map(e=>e.textContent)
        return {stage:document.body.dataset.journey??'rest',step:parseInt(document.querySelector('.pathfind-step-counter').innerText),
          labels:layer&&labels,spheres:layer&&window.spheres,fold:layer&&+layer.dataset.wireFold,opacity:layer&&window.envelope?.opacity,
          file:r.dataset.file,cell:layer&&JSON.parse(layer.dataset.fromCells),rims:layer?.dataset.folderRims,p:layer&&+layer.dataset.progress}
      })
      if(!process.env.NO_SHOTS&&(row.stage==="fold"&&rows.length%2===0||row.stage==="rest"||rows.at(-1)?.stage==="fold"&&row.stage==="departure"))
        await p.screenshot({path:join(folder,width+"-"+rows.length+".jpg"),quality:93})
      rows.push(row)
    }
    await p.evaluate(()=>{window.framesOfFold=[]})
    await sample()
    await next()
    for(let i=0;i<36;i++){await sample();await time.move(16);await time.move(16)}
    await time.move(3330)
    for(let i=0;i<55;i++){
       await sample()
       if(rows.at(-1).stage==="rest")break
       await time.move(16);await time.move(16)
    }
    fs.writeFileSync(join(folder,width+".json"),JSON.stringify(rows))
    console.log(width,rows.filter((r,i)=>r.stage!==rows[i-1]?.stage).map(r=>[rows.indexOf(r),r.stage,r.step,r.cell?.length,r.rims]))
    assert.equal(rows.at(-1).step,Number(limit))
    assert.equal(rows.at(-1).stage,"rest")
    if(limit==="4"){
      const [portal,gateway]=rows.filter((row,i)=>row.stage==="fold"&&rows[i-1]?.stage!==row.stage)
      assert.deepEqual(portal.cell.slice().sort(),ids(cells.filter(c=>c.id.startsWith('Portal/')&&c.seen)))
      assert.equal(gateway.cell.length,0)
      const collisions=[]
      const portalFiles=expected.filter(id=>id.startsWith('Portal/'))
      await click('[data-step="-1"]')
      for(let i=0;i<18;i++){
        await time.move(355)
        if(await p.evaluate(()=>!document.body.dataset.journey))break
      }
      const frames=await p.evaluate(()=>window.framesOfFold)
      fs.writeFileSync(join(folder,width+'-centres.json'),JSON.stringify(frames))
      const failures=[]
      for(const [i,row] of frames.entries()){
        assert.ok(row.ids?.length)
        assert.equal(row.ids.length,row.spheres.length)
        const isPortal=row.ids.includes("Portal/Services/GatewayClient.cs")
        if(row.folder!==(isPortal?"Portal":"Gateway/Controllers"))failures.push({i,folder:row.folder})
        for(const [j,s] of row.spheres.entries())if(s.inside!==row.ids[j].startsWith(row.folder+'/'))failures.push({i,file:row.ids[j],x:s.x,y:s.y})
        if(!isPortal||row.fold!==1)continue
        assert.deepEqual(row.ids.slice().sort(),portalFiles)
        const client=row.spheres[row.ids.indexOf('Portal/Services/GatewayClient.cs')]
        row.spheres.forEach((s,j)=>{
          if(s===client)return
          const separation=Math.hypot(s.x-client.x,s.y-client.y)
          if(separation<client.r+16+s.r)collisions.push({frame:i,file:row.ids[j],separation,clientRadius:client.r,r:s.r,centreInside:separation<client.r+16})
        })
      }
      console.log(width,'Intersections with 16px rim',collisions)
      fs.writeFileSync(join(folder,width+'-services.json'),JSON.stringify(collisions,null,2))
      console.log(width,'Frames',frames.length,'Failures',failures)
      assert.deepEqual(failures,[])
    }
    await p.close()
  }
 } finally {await browser.close()}
 assert.deepEqual(issues,[])
}
run().catch(e=>{console.error(e);process.exitCode=1})
