// Compare Tuning opened in a hosted Explorer before and after containing its screen reader descriptions.
const fs = require("node:fs")
const {resolve, join} = require("node:path")
const {chromium} = require("playwright")
const {createServer} = require("http-server")
const {browserLaunchOptions} = require(resolve("tests/e2e/browser-launch.ts"))
const {EVERY_CARD, arriveAtReadingSize, localMapSettled} = require(resolve("tests/e2e/still-picture.ts"))
const {compressSnapshot, DEFAULT_SNAPSHOT} = require(resolve("packages/explorer/src/client/persistence/compressed-url-state.ts"))

const [dir,...sites] = process.argv.slice(2)
const gateway = "Gateway/Controllers/PaymentsController.cs"
const snapshot = compressSnapshot({...DEFAULT_SNAPSHOT, view:"map", perspective:"2d", selectedNodeId:gateway, pinSet:{entries:[{nodeId:gateway,symbol:"*"}]}})
const rows = [["build","action","height","step","document height","scrollY","button top","card top","Get top","Post top"]]
fs.mkdirSync(dir, {recursive:true})
;(async()=>{
  const browser = await chromium.launch(browserLaunchOptions())
  try {
    for(const [i,site] of sites.entries()){
      const build = i ? "after" : "before"
      const server = createServer({root:resolve(site),cache:-1})
      await new Promise(ok=>server.listen(0,"127.0.0.1",ok))
      try {
        for(const [action,height] of [["mouse",800],["keyboard",800],["locator",800],["reveal",800],["find",800],["find",540]]){
          const page = await browser.newPage({viewport:{width:1280,height}})
          await page.addInitScript("globalThis.__name=value=>value")
          await arriveAtReadingSize(page,false,EVERY_CARD)
          await page.goto("http://127.0.0.1:"+server.server.address().port+"/samples/estate/?s="+snapshot)
          const card = page.locator('.node-card[data-id="'+gateway+'"]')
          const zoom = page.getByRole("button",{name:"Zoom Out",exact:true})
          await card.waitFor()
          await localMapSettled(page)
          const read = async step => {
            const data = await card.evaluate(c=>{
              const top = e => e.getBoundingClientRect().top.toFixed(2)
              const row = name => top(c.querySelector('.symbol-row[data-symbol="'+name+'"] .symbol-doorway-badge'))
              return [document.documentElement.scrollHeight,scrollY,top(document.querySelector('#controls [data-zoom="out"]')),top(c),row("Get"),row("Post")]
            })
            rows.push([build,action,height,step,...data])
          }
          await read("initial")
          await page.getByRole("button",{name:"Layout tuning"}).click()
          await page.locator(".sidebar-details summary",{hasText:/^Colour$/}).click()
          await read("open")
          if(action==="find"){
            if(!await page.evaluate(()=>window.find("What frames the map: the sidebar")))throw Error("No match")
            await read("match")
          } else if(action==="reveal"){
            await zoom.evaluate(b=>b.scrollIntoView({block:"start"}))
            await read("reveal")
          } else {
            if(action==="keyboard")await zoom.focus()
            for(let step=1;step<=3;step++){
              if(action==="mouse"){
                const {x,y,width,height} = await zoom.boundingBox()
                await page.mouse.click(x+width/2,y+height/2)
              } else if(action==="keyboard")await page.keyboard.press("Enter")
              else await zoom.click()
              await localMapSettled(page)
              await read(step)
            }
          }
          await page.screenshot({path:join(dir,[build,action,height].join("-")+".jpg"),quality:92})
          await page.close()
        }
      } finally { server.close() }
    }
  } finally {
    await browser.close()
    fs.writeFileSync(join(dir,"mode.tsv"),rows.map(r=>r.join("\t")).join("\n")+"\n")
  }
})()
