// Follow the same reference through 2D, 3D, share and return, plus near misses.
import {chromium} from "playwright"
import lz from "lz-string"
import fs from "node:fs"
if (!process.env.LIVE_DOCUMENTATION_BROWSER_LANE) throw Error('Run with scripts/browser-lane.mjs')
const root=process.argv[2]
fs.mkdirSync(root,{recursive:true})
const url=(process.argv[3] ?? 'http://127.0.0.1:8999/')+'samples/estate/'
const href=s=>url+'?s='+lz.compressToEncodedURIComponent(JSON.stringify(s))
const fromUrl=u=>JSON.parse(lz.decompressFromEncodedURIComponent(new URL(u).searchParams.get("s")))
const output = {}
const browser=await chromium.launch({args:["--enable-unsafe-swiftshader"]})
const get=async (address,width=1280)=>{
 const p=await browser.newPage({viewport:{width,height:800}})
 p.setDefaultTimeout(10000)
 p.on('pageerror',e=>console.log('ERROR',e.message))
 await p.goto(address)
 return p
}
async function shot(p,name,t=1300){
 await p.waitForTimeout(t)
 const q=await p.evaluate(()=>({status:document.querySelector("#pathfind-status")?.innerText, view:document.querySelector(".view-container.active")?.id,pin:document.querySelector(".world-evidence")?.dataset.pin, wires:Array.from(document.querySelectorAll("#map-connections .connection-path")).map(l=>[l.dataset.sourceSymbol,l.dataset.targetSymbol])}))
 console.log(name,JSON.stringify(q));const code=fromUrl(p.url());delete code.l;output[name]=code
 await p.screenshot({path:root+'/'+name+'.jpg',quality:92})
 fs.writeFileSync(root+'/places.json',JSON.stringify(output,null,2))
}
const world= {v:3,w:'world',y:'structure',z:'structure',wm:{p:{k:'road',i:'gateway>hub:net.tcp://hub.onprem.example:8731/PaymentHub:configuration'},l:'flow'}}
try{
 const p=await get(href(world))
 const follow='.world-evidence button[data-open-reference]'
 await p.locator(follow).first().waitFor()
 await shot(p,'board')
 await p.locator(follow).first().click()
 await shot(p,'two',2250)
 const two=p.url(), s=fromUrl(two);delete s.l;console.log('2d',s)
 await p.getByRole("button",{name:"3D",exact:true}).click()
 await shot(p,'turn',410)
 await shot(p,'three',3300)
 const cold=await get(p.url())
 await shot(cold,'fresh',3300)
 await cold.locator('.nav-item[data-view=world]').click()
 await shot(cold,'return')
 await cold.close()
 await p.goBack()
 await shot(p,'back')
 await p.locator('.node-card[data-id="Gateway/Web.config"] [data-outside]').click()
 await shot(p,'leave',2350)
 await p.goBack()
 await shot(p,'again')
 await p.goBack()
 await shot(p,'back2')
 await p.close()
 const variants={stale:{...s,ref:s.ref.replace('import','parameter')},staging:{...s,ref:undefined,wm:undefined,x:{...s.x,s:"PaymentService.Consumer.Staging"}},environment:{...s,ref:undefined,wm:undefined,p:[{n:"Gateway/Web.config",s:"Gateway.Environment"}],o:undefined},phone:s}
 for(const [n,d] of Object.entries(variants)){
  const f=await get(href(d),n==='phone'?390:1280);await shot(f,n,1700);
  if(n==='phone'){
    for(const m of ['address','home']){
     const edge=f.locator('.map-exit-portal:visible')
     console.log(await edge.allTextContents())
     if(!await edge.count()) throw Error("Missing "+m)
     await edge.first().click()
     await shot(f,m,1750)
     if (m==="address"){
       const cold=await get(f.url(),390)
       await shot(cold,'recipient')
       await cold.getByRole("button",{name:"3D",exact:true}).click()
       await shot(cold,'recipient3d',2950)
       await cold.getByRole("button",{name:"2D",exact:true}).click()
       await shot(cold,'recipient2d',2400)
       await cold.close()
     }
    }
  }
  await f.close()
 }
 const b=await get(href({...world,wm:{...world.wm,p:{...world.wm.p,i:"gateway>contracts::source"}}}))
 await b.locator(follow).first().waitFor()
 console.log(await b.locator(follow).evaluateAll(es=>es.map(e=>e.title).filter(t=>t.includes('PaymentsController.cs'))))
 await shot(b,'contracts')
 for(const n of ['parameter','import']){
  await b.locator(follow).and(b.locator('[title*="PaymentsController.cs"][title*="PaymentRequest.cs"][title*="'+n+'"]')).first().click()
  await shot(b,n,1800)
  await b.goBack()
  await b.locator(follow).first().waitFor()
 }
}finally{await browser.close()}
