/** Check which files the December 15 room actually holds, separately from what the camera can see. */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const file = (s: string) => pathToFileURL(resolve(s)).href;
const { browserLaunchOptions } = await import(file("tests/e2e/browser-launch.ts"));
const out = "dist/OpenEnds/";
mkdirSync(out,{recursive:true});
const browser = await chromium.launch(browserLaunchOptions());
try {
  const issues: string[] = [];
  const files = ["Gateway/Controllers/PaymentsController.cs","Portal/Services/GatewayClient.cs"];
  const shots = [];
  for (const [name,path] of [["Look","dist/Daylight/Look.html"],["Post","dist/Threshold/together/Post.html"]]) {
    const page = await browser.newPage({viewport:{width:1366,height:800}});
    page.on("pageerror",e=>issues.push(e.message));
    await page.addInitScript("window.__name=fn=>fn");
    await page.goto(file(path));
    await page.waitForFunction(() => window.day?.graph?.buffers && document.querySelector('#graph-svg[aria-busy="false"]:not([data-building])'));
    if(name==="Look")await page.waitForFunction(()=>window.day?.ready);
    await page.waitForTimeout(1250);
    for (const view of ["Arrival","Wide"]) {
      if(view==="Wide") {
        await page.evaluate(()=>window.day.frame("Wide"));
        await page.waitForTimeout(700);
      }
      const result=await page.evaluate(ids=>{
        const {graph,state}=window.day;
        const {size,rows,opening,eye}=state();
        const batch=graph.buffers.nodes.entries;
        return {size,opening,eye,files:ids.map(id=>{
          const entry=batch.find(n=>n.data.id===id);
          const row=rows.find(r=>r.id===id);
          const position=entry?[entry.data.x,entry.data.y,entry.data.z]:null;
          const drawn=row?{x:row.x,y:row.y,z:row.z,opacity:row.opacity,
            centreInFrame:row.x>=0&&row.y>=0&&row.x<=size[0]&&row.y<=size[1]&&row.z>0}:null;
          return {id,inNodeBuffer:!!entry,position,drawn};
        })};
      },files);
      shots.push({name,view,...result});
      console.log(name,view,...result.files.map(f=>[f.inNodeBuffer,f.drawn?.centreInFrame]));
      await page.screenshot({path:out+name+view+".jpg",quality:92});
    }
    await page.close();
  }
  writeFileSync(out+"scope.json",JSON.stringify({shots,issues},null,2)+"\n");
  assert.deepEqual(issues,[]);
  assert.ok(shots[2].files.every(f=>f.inNodeBuffer && f.drawn?.centreInFrame));
} finally {
  await browser.close();
}
