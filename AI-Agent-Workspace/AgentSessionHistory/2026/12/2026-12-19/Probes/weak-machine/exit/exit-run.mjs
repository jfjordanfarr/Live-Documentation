// Physically press the pictured 2D control. Observe switching, actual card population and response to subsequent input.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
const repo = process.cwd();
const { chromium } = createRequire(join(repo, "package.json"))("@playwright/test");
const { browserLaunchOptions } = await import(pathToFileURL(join(repo, "tests/e2e/browser-launch.ts")));
const [base, dir] = process.argv.slice(2);
const views = JSON.parse(readFileSync(join(dir, "views.json")));
mkdirSync(join(dir,"exit"),{recursive:true});
const startAll=Date.now();
for(const [view,variant] of [["structure","base"],["structure","wait"],["flow","base"],["flow","wait"],["structure","skip"],["flow","skip"]]){
  if(Date.now()-startAll>125000)break;
  copyFileSync(join(dir,"exit-"+variant+".js"),join(dir,"site/static/index.js"));
  const opts=browserLaunchOptions({...process.env,LIVE_DOCUMENTATION_BROWSER_RENDERER:"software",LIVE_DOCUMENTATION_BROWSER_CORES:"2"});
  const browser=await chromium.launch(opts);
  const errors=[];
  const x=view==="structure"?615:634,y=760;
  try {
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    page.on("pageerror",e=>errors.push(e.message.slice(0,100)));
    page.on("console",e=>{if(e.type()==="error"&&!e.text().includes("404")) errors.push(e.text().slice(0,300));});
    const cdp=await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate",{rate:4});
    await page.addInitScript(()=>{
      const events=[],costs=[],states=[],paint=[];
      window.report={events,costs,states,paint};
      const now=()=>Math.round(performance.now());
      let control;
      const observe=()=>{
        const active=document.querySelector(".view-container.active")?.id;
        const graph=document.getElementById("graph-svg");
        const status=[active,graph?.dataset.building,control?.disabled,document.querySelectorAll(".node-card").length];
        if(!states.length||status.some((s,i)=>s!==states.at(-1)[i+1]))states.push([now(),...status]);
        if(active==="view-map"&&control&&!control.disabled&&!window.report.switched) {
          window.report.switched=now();
          requestAnimationFrame(()=>window.report.ready=now());
        }
        requestAnimationFrame(observe);
      };
      requestAnimationFrame(observe);
      for(const type of ["click","pointerdown","pointerup","keydown","wheel"])addEventListener(type,e=>{
        if(type==="click")control=e.target.closest("button");
        const line=[type,Math.round(e.timeStamp),now(),e.target.id||e.target.title||e.target.tagName];
        events.push(line);
        requestAnimationFrame(()=>{line.push(now());requestAnimationFrame(()=>line.push(now()));});
      },{capture:true,passive:true});
      new PerformanceObserver(list=>{
        for(const e of list.getEntries())paint.push([e.name,Math.round(e.startTime),Math.round(e.processingStart),Math.round(e.processingEnd),e.duration]);
      }).observe({type:"event",durationThreshold:16,buffered:true});
    });
    const start=Date.now(), elapsed=()=>Date.now()-start;
    const until=ms=>page.waitForTimeout(Math.max(0,ms-elapsed()));
    const sent=[];
    async function send(at,name,fn){
      await until(at);
      const mark=[name,elapsed()];sent.push(mark);
      await fn();mark.push(elapsed());
    }
    await page.goto(new URL(views[view],base).href,{waitUntil:"commit",timeout:5000});
    await Promise.all([send(13000,"move",()=>page.mouse.move(x,y)),send(14500,"click",()=>page.mouse.click(x,y)),
      send(19400,"Tab",()=>page.keyboard.press("Tab")),until(20500)]);
    const result=await page.evaluate(()=>{
      const measures=performance.getEntriesByType("measure").filter(m=>m.name.startsWith("live-docs:switch")).map(m=>[m.name,Math.round(m.startTime),Math.round(m.duration)]);
      const cards=[...document.querySelectorAll("#view-map .node-card, #view-map .local-directory-closed")];
      const visible=cards.filter(x=>{const r=x.getBoundingClientRect();return r.right>0&&r.bottom>0&&r.left<1280&&r.top<800;}).length;
      const crumb=document.querySelector('#frame-crumbs [aria-current="location"]')?.textContent;
      const pins=[...document.querySelectorAll("button")].find(b=>/^\s*\d+ pins?\s*$/.test(b.textContent))?.textContent;
      return {...window.report,measures,cards:cards.length,visible,crumb,pins,at:Math.round(performance.now())};
    });
    const report={view,variant,target:[x,y],sent,errors,browser:browser.version(),...result};
    writeFileSync(join(dir,"exit",view+"-"+variant+".json"),JSON.stringify(report)+"\n");
    console.log(view,variant,"2D",report.ready,"cards",report.cards,"visible",report.visible,"fast",report.fastExit,report.crumb,report.pins,"elapsed",elapsed(),"total",Date.now()-startAll,report.events,errors.slice(0,2));
  } catch(e){console.error(view,variant,e.message,errors);process.exitCode=1;}
  finally {await browser.close();}
}
