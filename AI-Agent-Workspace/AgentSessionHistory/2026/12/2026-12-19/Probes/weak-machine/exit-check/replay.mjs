// Exercise the real 2D escape with physical clicks and no changes to the compiled client or browser timers.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const repo=process.cwd(), imported=path=>import(pathToFileURL(join(repo,path)));
const {chromium}=createRequire(join(repo,"package.json"))("@playwright/test");
const {browserLaunchOptions}=await imported("tests/e2e/browser-launch.ts");
const {linkIn}=await imported("tests/e2e/link-state.ts");
const [base, out]=process.argv.slice(2);
const views=JSON.parse(readFileSync(new URL("replay-views.json",import.meta.url)));
mkdirSync(out,{recursive:true});
const startAll=Date.now();
for(const [view,link] of Object.entries(views)){
  const x={structure:615,flow:634,small:639,reverse:615}[view],y=760;
  const opts=browserLaunchOptions({...process.env,LIVE_DOCUMENTATION_BROWSER_RENDERER:"software",LIVE_DOCUMENTATION_BROWSER_CORES:"2"});
  const browser=await chromium.launch(opts);
  const errors=[],sent=[];
  try {
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    page.on("pageerror",e=>errors.push(e.message.slice(0,180)));
    page.on("console",e=>{if(e.type()==="error"&&!e.text().includes("404"))errors.push(e.text().slice(0,300));});
    const cdp=await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate",{rate:4});
    await page.addInitScript(()=>{
      const events=[],states=[],paint=[];
      window.report={events,states,paint};
      const now=()=>Math.round(performance.now());
      const observe=()=>{
        const graph=document.getElementById("graph-svg");
        const active=document.querySelector(".view-container.active")?.id;
        const control=document.querySelector('button[title="Local Map in 2D"]');
        const overlay=document.querySelector(".perspective-hold-cover,.perspective-transition")?.className;
        const status=[active,graph?.dataset.building,graph?.hasAttribute("data-slow-drawing"),control?.disabled,overlay,document.querySelectorAll(".node-card").length];
        if(!states.length||status.some((s,i)=>s!==states.at(-1)[i+1]))states.push([now(),...status]);
        if(window.report.exit&&active==="view-map"&&control&&!control.disabled&&!overlay&&!window.report.switched){
          window.report.switched=now(); requestAnimationFrame(()=>window.report.ready=now());
        }
        requestAnimationFrame(observe);
      };
      requestAnimationFrame(observe);
      for(const type of ["click","pointerdown","pointerup","keydown"])addEventListener(type,e=>{
        const b=e.target.closest("button");
        if(type==="click"&&b?.textContent==="2D")window.report.exit=now();
        const line=[type,Math.round(e.timeStamp),now(),b?.textContent||e.target.id||e.target.className||e.target.tagName,
          document.getElementById("graph-svg")?.hasAttribute("data-slow-drawing"),!!document.querySelector(".perspective-hold-cover,.perspective-transition")];
        events.push(line);
        requestAnimationFrame(()=>{line.push(now());requestAnimationFrame(()=>line.push(now()));});
      },{capture:true,passive:true});
      new PerformanceObserver(list=>{
        for(const e of list.getEntries())if(["keydown","pointerdown","click"].includes(e.name))paint.push([e.name,Math.round(e.startTime),Math.round(e.processingStart),Math.round(e.processingEnd),e.duration]);
      }).observe({type:"event",durationThreshold:16,buffered:true});
    });
    const start=Date.now(), elapsed=()=>Date.now()-start;
    const until=ms=>page.waitForTimeout(Math.max(0,ms-elapsed()));
    async function send(at,name,fn){
      await until(at);
      const mark=[name,elapsed()];sent.push(mark);
      await fn();mark.push(elapsed());
    }
    await page.goto(new URL(link,base).href,{waitUntil:"commit",timeout:5000});
    const image=when=>page.screenshot({path:join(out,view+"-"+when+".jpg"),type:"jpeg",quality:85,timeout:4000}).catch(e=>errors.push(e.message.slice(0,120)));
    if(view==="reverse"){
      await until(7000);await image("before");
      await Promise.all([send(9800,"3D at 692,760",()=>page.mouse.click(692,y)),send(10100,"2D at 615,760",()=>page.mouse.click(x,y))]);
    }else{
      if(view==="small"){await until(9400);await image("before");}
      await Promise.all([send(13000,"move",()=>page.mouse.move(x,y)),send(14500,"2D at "+x+",760",()=>page.mouse.click(x,y))]);
    }
    await send(19400,"Tab",()=>page.keyboard.press("Tab"));
    await until(20500);
    const result=await page.evaluate(()=>{
      const measures=performance.getEntriesByType("measure").filter(m=>m.name.startsWith("live-docs:switch")).map(m=>[m.name,Math.round(m.startTime),Math.round(m.duration)]);
      const cards=[...document.querySelectorAll("#view-map .node-card,#view-map .local-directory-closed")];
      const visible=cards.filter(x=>{const r=x.getBoundingClientRect();return r.right>0&&r.bottom>0&&r.left<1280&&r.top<800;}).length;
      const crumb=document.querySelector('#frame-crumbs [aria-current="location"]')?.textContent;
      const pins=[...document.querySelectorAll("button")].find(b=>/^\s*\d+ pins?\s*$/.test(b.textContent))?.textContent;
      const active=document.activeElement?.title||document.activeElement?.getAttribute("aria-label")||document.activeElement?.id;
      const gl=document.querySelector("#graph-svg canvas")?.getContext("webgl2"),info=gl?.getExtension("WEBGL_debug_renderer_info");
      const renderer=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):"unknown";
      return {...window.report,measures,renderer,cards:cards.length,visible,crumb,pins,active,at:Math.round(performance.now())};
    });
    const {start:place,subject,held}=linkIn(page.url());
    await image("after");
    const report={view,sent,errors,browser:browser.version(),destination:{place,subject,held},...result};
    writeFileSync(join(out,view+".json"),JSON.stringify(report)+"\n");
    console.log(view,"2D",report.ready,"visible",report.visible,"crumb",report.crumb,report.pins,report.active,"total",Date.now()-startAll,report.events,errors.slice(0,2),report.measures,report.destination);
  }catch(e){console.error(view,e.message,errors);process.exitCode=1;}
  finally {await browser.close();}
}
