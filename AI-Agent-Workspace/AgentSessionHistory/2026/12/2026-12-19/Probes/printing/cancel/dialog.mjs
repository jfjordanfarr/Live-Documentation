// Exercise a native Chromium print preview and cancellation in a resizable window on an isolated virtual display.
import { createRequire } from "node:module";
import { resolve, join } from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
const { chromium } = createRequire(resolve("package.json"))("@playwright/test");
const [origin, out] = process.argv.slice(2);
const start = readFileSync(new URL("../../../Screenshots/follow-a-file/start.txt",import.meta.url),"utf8").trim().slice(3);
mkdirSync(out,{recursive:true});
const display = spawn("Xvfb",["-displayfd","1","-screen","0","1480x960x24","-nolisten","tcp"],{stdio:["ignore","pipe","inherit"]});
try {
  const [num]=await once(display.stdout,"data");
  process.env.DISPLAY=":"+num.toString().trim();
  const browser=await chromium.launch({headless:false,args:["--window-size=1366,860","--window-position=0,0","--no-first-run"]});
  try {
    const page=await browser.newPage({viewport:null});
    const cdp=await page.context().newCDPSession(page);
    const {windowId}=await cdp.send("Browser.getWindowForTarget");
    for(let i=0;i<3;i++){
      const {bounds}=await cdp.send("Browser.getWindowBounds",{windowId});
      const [w,h]=await page.evaluate(()=>[innerWidth,innerHeight]);
      if(w===1366 && h===768)break;
      await cdp.send("Browser.setWindowBounds",{windowId,bounds:{width:bounds.width+1366-w,height:bounds.height+768-h}});
      await wait(300);
    }
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.goto(origin+"/?s="+encodeURIComponent(start));
    await wait(3600);
    const click=async (x,y)=>{
      console.log("aim",x,y);
      await page.mouse.move(x,y,{steps:12});
      await page.mouse.down();
      await wait(95);
      await page.mouse.up();
    };
    const capture=key=>execFileSync("import",["-window","root","-quality","89",join(out,key+".jpg")]);
    await click(446,728);
    await wait(1000);
    await page.mouse.move(1298,24,{steps:4});
    await wait(600);
    capture("before");
    await page.evaluate(()=>{
      window.events=[];
      for (const type of ["beforeprint","afterprint","resize"])
        addEventListener(type,()=>window.events.push([type,innerWidth,innerHeight,document.querySelectorAll("#map-print svg").length]));
    });
    const state=()=>page.evaluate(()=>({
      viewport:[innerWidth,innerHeight],
      cards:[...document.querySelectorAll("#view-map .node-card")].map(e=>{
        const {left,top,width,height}=e.getBoundingClientRect();
        return [e.dataset.id,left,top,width,height];
      }),
      title:document.title,
      address:location.search,
      printHost:document.querySelectorAll("#map-print").length
    }));
    const before=await state();
    await click(1298,24);
    await wait(480);
    capture("controls");
    const action=await page.evaluate(()=>document.activeElement?.textContent?.trim().slice(0,80));
    console.log("preview action",action,before.viewport,before.cards.length);
    assert.match(action,/^Export/);
    const opening=page.keyboard.press("Enter");
    await wait(4000);
    capture("preview");
    execFileSync("python3",["-c",`
from Xlib import X, display, XK
from Xlib.ext import xtest
d=display.Display()
key=d.keysym_to_keycode(XK.string_to_keysym("Escape"))
xtest.fake_input(d, X.KeyPress, key)
xtest.fake_input(d, X.KeyRelease, key)
d.sync()
`]);
    await opening;
    await wait(1200);
    capture("after");
    const after=await state();
    const {events,focus}=await page.evaluate(()=>({events:window.events,focus:document.activeElement?.id}));
    const moved=after.cards.filter((row,i)=>JSON.stringify(row)!==JSON.stringify(before.cards[i]));
    const results={browser:browser.version(),before,after,errors,action,events,focus,moved};
    writeFileSync(join(out,"cancel.json"),JSON.stringify(results,null,2)+"\n");
    console.log(events,"focus",focus,"moved",moved.length,"errors",errors);
    assert.deepEqual(before.viewport,[1366,768]);
    assert.ok(before.cards.length>0);
    assert.ok(events.some(e=>e[0]==="beforeprint"&&e[3]>0)&&events.some(e=>e[0]==="afterprint"));
    assert.equal(after.printHost,0);
    assert.deepEqual(after,before);
  } finally {await browser.close();}
} finally {display.kill();}
