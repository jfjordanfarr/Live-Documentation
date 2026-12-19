/** Play a shared view as an ordinary visitor. Each step records its intended point before moving. */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const { chromium } = createRequire(process.cwd() + "/package.json")("playwright");

const [out] = process.argv.slice(2);
const root = path.resolve("dist/Release-Ready");
const viewport = { width: 1366, height: 768 };
const steps = 'fit,470,728 hover,560,336,h pin,568,370 leave,100,373,h zoom,577,360,-436 actual,650,294 second,733,75 all,266,353 together,470,728 atrest,1029,417,h held,738,550,h tray,1315,726 unpin,1326,557 remove,1325,607 close,1300,726 home,113,448,h';
const browser = await chromium.launch();
try {
  const context = await browser.newContext({viewport, recordVideo: {dir: path.join(out, "film"), size: viewport}});
  const page = await context.newPage();
  page.on("pageerror", error => console.error(error.message));
  // A pointer ring for the recording. It never receives an event.
  await page.addInitScript(()=>addEventListener('DOMContentLoaded',()=>{
   const pointer=document.createElement('div');pointer.style.cssText='position:fixed; width:16px;height:16px; border-radius:50%;border:2px solid white; box-shadow:0 0 0 1px black;pointer-events:none;z-index:70000;left:-50px;top:-50px';document.body.append(pointer);
   document.addEventListener('pointermove',e=>{pointer.style.left=(e.clientX-10)+'px';pointer.style.top=(e.clientY-10)+'px'},true);
   document.addEventListener('pointerdown',()=>{pointer.style.background='white'},true);document.addEventListener('pointerup',()=>{pointer.style.background='transparent'},true)
  }));
  const code = fs.readFileSync(path.join(root, "folder.txt"), "utf8").trim().slice(3);
  await page.goto(pathToFileURL(path.join(root, "Live-Documentation.html")).href + "#s=" + code);
  const snap = async name => {
    await page.waitForTimeout(650);
    await page.screenshot({path: path.join(out, name + ".png")});
    console.log(name, await page.evaluate(() => [document.querySelector("#pin-tray-count")?.textContent, document.querySelectorAll(".node-card").length,document.querySelectorAll("#map-connections .connection-path:not(.bundle-run)").length, new DOMMatrix(getComputedStyle(document.getElementById("map-viewport")).transform).a]));
  };
  await page.waitForTimeout(3050);
  await snap("start");
  for (const arg of steps.split(" ")) {
    const [name, x, y, op] = arg.split(",");
    console.log("Target", arg);
    await page.mouse.move(+x, +y, {steps: 16});
    await page.waitForTimeout(420);
    if (op !== "h") {
      if (op) await page.mouse.wheel(0, +op);
      else {
        await page.mouse.down();
        await page.waitForTimeout(95);
        await page.mouse.up();
      }
    }
    await snap(name);
  }
  await context.close();
  console.log(await page.video().path());
} finally {
  await browser.close();
}
