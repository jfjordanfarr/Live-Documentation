/** Follow Get from Gateway Offers with a mouse and check what Back restores, including the scroller. */
const fs = require("node:fs"), path = require("node:path");
const { chromium } = require(path.resolve("node_modules/playwright"));
const { browserLaunchOptions } = require(path.resolve("tests/e2e/browser-launch.ts"));
const { serve } = require(path.resolve("scripts/motion-sheet/browser.ts"));
const [out, bundle, mode] = process.argv.slice(2);
fs.mkdirSync(out, {recursive:true});
async function run() {
 const browser=await chromium.launch(browserLaunchOptions()), site=await serve(path.resolve(bundle));
 try {
  for (const [name,width,height,extra] of mode==="keys" ? [["keys",1366,768,0]] : [["narrow",390,844,0],["deep",390,680,30],["desktop",1366,768,0]]) {
   const page=await browser.newPage({viewport:{width,height}});
   const errors=[];
   page.on("pageerror",e=>errors.push(e.message));
   if(extra) await page.route("**/explorer-data.json",async route=>{
    const json=await (await route.fetch()).json();
    const get=json.graph.files["Gateway/Controllers/PaymentsController.cs"].symbols.find(x=>x.name==="Get");
    for(let i=0;i<extra;i++) get.openings.unshift({kind:"route",name:"GET api/payments/audit/"+String(i).padStart(2,"0")});
    await route.fulfill({json});
   });
   await page.goto(site.origin+"/samples/estate/index.html?view=world");
   await page.waitForFunction(()=>window.__worldMap?.ready===true);
   await page.evaluate(()=>window.__worldMap.pin("piece","gateway"));
   await page.waitForTimeout(900);
   const summary=page.locator('.world-evidence details.offers summary');
   const link=page.locator('.world-evidence details.offers a.door-symbol[data-open-served-name="GET api/payments/{paymentId}"]');
   const snap=async stage=>{
    const f=path.join(out,name+'-'+stage);
    await page.screenshot({path:f+'.jpg',quality:88});
    const info=await page.evaluate(()=>{
     const box=document.querySelector('.world-evidence.pinned');
     const body=box?.querySelector('.ev-body');
     const details=box?.querySelector('details.offers');
     const link=details?.querySelector('a.door-symbol[data-open-served-name="GET api/payments/{paymentId}"]');
     const b=body?.getBoundingClientRect(), a=link?.getBoundingClientRect();
     return {url:location.href,entries:history.length,pin:box?.dataset.pin,open:details?.open,count:details?.querySelectorAll('a.door').length,top:body?.scrollTop,available:body?.clientHeight,total:body?.scrollHeight,focused:!!link&&document.activeElement===link,onScreen:!!a&&!!b&&a.left>=b.left&&a.right<=b.right&&a.top>=b.top&&a.bottom<=b.bottom,rect:a?.toJSON()};
    });
    const {url,rect,...short}=info;
    console.log(name,stage,short);
    fs.writeFileSync(f+'.json',JSON.stringify({...info,errors}));
    return info;
   };
   const approach=async locator=>{
    await locator.scrollIntoViewIfNeeded();
    const b=await locator.boundingBox();
    if(!b)throw new Error('No clickable control');
    const x=Math.round(b.x+b.width/2),y=Math.round(b.y+b.height/2);
    console.log(name,'target',x,y);
    await page.mouse.move(x,y,{steps:8});await page.waitForTimeout(240);
    return [x,y];
   };
   const keyboard=mode==="keys";
   if(keyboard)await summary.press("Enter");
   else await page.mouse.click(...await approach(summary));
   await link.waitFor({state:"visible",timeout:2200});
   await page.waitForTimeout(540);
   let target;
   if(keyboard) {
    for(let i=0;i<12&&!await link.evaluate(l=>document.activeElement===l);i++)await page.keyboard.press("Tab");
    if(!await link.evaluate(l=>document.activeElement===l))throw Error('Get missed by Tab');
   }else target=await approach(link);
   const start=await snap('leave');
   if(keyboard) await page.keyboard.press("Enter"); else await page.mouse.click(...target);
   await page.waitForTimeout(900);
   const local=await snap('local');
   if(keyboard) await page.locator("#history-back").press("Enter"); else await page.goBack();
   await page.waitForTimeout(940);
   const back=await snap('back');
   if(!start.onScreen||!back.focused||!back.open||!back.onScreen||back.top!==start.top||local.entries!==1+start.entries||back.entries!==local.entries||errors.length)process.exitCode=1;
   await page.close();
  }
 } finally {site.stop();await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
