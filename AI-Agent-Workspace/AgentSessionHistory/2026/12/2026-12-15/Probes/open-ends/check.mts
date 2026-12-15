/** Rehearse the two-sided opening, including an absent use and the two different forks, on the generated page. */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync, renameSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const file = (s: string) => pathToFileURL(resolve(s)).href;
const { browserLaunchOptions } = await import(file("tests/e2e/browser-launch.ts"));
const out = "dist/OpenEnds/";
const browser = await chromium.launch(browserLaunchOptions());
const issues: string[] = [];
try {
  const viewport = { width: 1366, height: 700 };
  mkdirSync(out, { recursive: true });
  const page = await browser.newPage({ viewport, recordVideo: { dir: out, size: viewport } });
  page.setDefaultTimeout(4500);
  page.on("pageerror", e => issues.push(e.message));
  page.on("request", r => { if (!r.url().startsWith("file:")) issues.push(r.url()); });
  await page.goto(file(out + "Inside.html"));
  await page.evaluate(() => document.fonts.ready);
  const video = page.video()!;
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  const sample = async (name: string, wait = 960) => {
    await page.waitForTimeout(wait);
    await page.screenshot({ path: out + name + ".jpg", quality: 92 });
    return page.evaluate(() => {
      const svg = document.querySelector("svg")!;
      const panes = [...document.querySelectorAll("#glass .outline")].map(p => {
        const { x, y } = p.getBoundingClientRect();
        return [x, y];
      });
      const routes = [...document.querySelectorAll<SVGPathElement>(".strand")].map(p =>
        [0, p.getTotalLength()].map(t => {
          const {x,y} = p.getPointAtLength(t);
          return [Math.round(x), Math.round(y)];
        })
      );
      const files = [...document.querySelectorAll<SVGTextElement>("#drawing text.file")].filter(t => {
        let a: Element | null = t;
        while (a && a !== svg) {
          if (a.getAttribute("opacity") === "0") return false;
          a = a.parentElement;
        }
        return t.textContent!.endsWith(".cs");
      }).map(t => {
        const r = t.getBoundingClientRect();
        return [t.textContent,r.x,r.y];
      });
      const [branches,wires] = ["[data-branch]","[data-wire]"].map(selector =>
        [...document.querySelectorAll(selector)].map(g => Number(g.getAttribute("opacity"))));
      return {panes,routes,files,branches,wires,
        status:document.querySelector("#status")!.textContent,report:document.querySelector("#fact")!.textContent};
    });
  };
  const shots: Record<string, Awaited<ReturnType<typeof sample>>> = {};
  const inside=await sample("Inside",1350);
  assert.equal(inside.files.length,1);
  assert.equal(inside.routes.length,0);
  assert.deepEqual(inside.branches,[1]);
  assert.equal(await page.locator("[data-block='0']").count(),0);
  await page.locator("#POST").click();
  shots.through=await sample("Through",2000);
  assert.equal(shots.through.files.length,2);
  assert.deepEqual(shots.through.routes[0][1],[708,98]);
  await click("Isolate");
  shots.opened=await sample("Opened",1800);
  assert.deepEqual(shots.opened.routes[0][1],[766,175]);
  await click("Inside Gateway");
  await page.waitForTimeout(1120);
  await click("Remove POST use");
  const stopped=await sample("Stopped",1250);
  assert.deepEqual(stopped.branches,[1]);
  assert.equal(stopped.routes.length,0);
  assert.equal(await page.locator("#through").isDisabled(),true);
  await page.locator("#POST").click();
  assert.equal(await page.locator("dialog[open] .row").count(),1);
  await page.waitForTimeout(840);
  await click("Close");
  await page.locator("#GET").click();
  await page.waitForTimeout(740);
  await click("Through glass");
  shots.lookup=await sample("Lookup",1600);
  assert.deepEqual(shots.lookup.routes[0][1],[708,367]);
  await page.goto(file(out + "Start.html"));
  shots.world=await sample("World");
  await page.locator('[data-block="1"]').click();
  shots.room=await sample("Room",1500);
  await page.locator('[data-block="0"]').click();
  shots.files=await sample("Files",1300);
  await page.getByRole("group",{name:"Gateway"}).getByText("Cards").click();
  shots.mixed=await sample("Mixed",1200);
  await click("Isolate");
  shots.post=await sample("Post",1350);
  await page.locator("#GET").click();
  shots.get=await sample("Get");
  await page.locator('#POST').click();
  await page.waitForTimeout(580);
  await click("Remove POST use");
  shots.gone=await sample("Gone",1500);
  await page.locator("#GET").click();
  shots.survivor=await sample("Survivor");
  await page.locator("#POST").click();
  await click("Add client");
  shots.clients=await sample("Clients",1800);
  await click("Add provider");
  shots.providers=await sample("Providers",1800);
  await page.locator("#fact").click();
  await sample("Proof",1200);
  const choose = (kind:string, name:string) => page.locator("dialog .row").filter({hasText:kind}).filter({hasText:name}).click();
  await choose("Offers","OtherController.cs");
  shots.other=await sample("Other",1250);
  assert.match(shots.other.status!,/Offered by OtherController/);
  assert.deepEqual(shots.other.branches,[.23,1]);
  assert.equal(shots.other.wires.filter(w=>w===1).length,1);
  await page.locator('[data-row="POST"][data-offer="0"]').click();
  shots.first=await sample("First",1000);
  assert.match(shots.first.status!,/Offered by PaymentsController/);
  assert.deepEqual(shots.first.branches,[1,.23]);
  assert.notDeepEqual(shots.first.wires,shots.other.wires);
  await click("Remove POST use");
  shots.kept=await sample("Kept",1350);
  assert.match(shots.kept.status!,/PaymentsController.cs still offers POST/);
  assert.deepEqual(shots.kept.branches,[1]);
  assert.equal(shots.kept.wires.length,0);
  await click("Back one step");
  await page.locator("#fact").click();
  await choose("Contract match","OtherController.cs");
  await page.waitForTimeout(930);
  await click("Original");
  shots.missing=await sample("Missing",1400);
  assert.match(shots.missing.status!,/OtherController.cs.*reference absent/);
  assert.deepEqual(shots.missing.wires,[.27]);
  await click("Back one step");
  shots.back=await sample("Back");
  assert.deepEqual(shots.back.wires,shots.other.wires);
  assert.match(shots.back.status!,/Selected.*GatewayClient.cs.*OtherController.cs/);
  await page.locator("#POST").click();
  shots.all=await sample("All");
  assert.deepEqual(shots.all.wires,[1,1]);
  assert.deepEqual(shots.all.branches,[1,1]);
  await page.close();
  renameSync(await video.path(),out+"Open.webm");
  writeFileSync(out+"measurements.json",JSON.stringify({inside,stopped,shots,issues},null,2)+"\n");
  for (const shot of Object.values(shots)) assert.deepEqual(shot.panes,shots.world.panes);
  assert.deepEqual(shots.get.files,shots.post.files);
  assert.notDeepEqual(shots.get.routes,shots.post.routes);
  assert.deepEqual(shots.gone.routes,[]);
  assert.match(shots.gone.report,/1 declaration.*0 contract/);
  assert.deepEqual(shots.survivor.routes,shots.get.routes);
  for(const [name,from,to] of [["clients",2,1],["providers",1,2]]){
    const s=shots[name];
    assert.equal(s.routes.length,2);
    for (const row of shots.post.files) assert.deepEqual(s.files.find(f => f[0]===row[0]),row);
    assert.equal(new Set(s.routes.map(p=>p[0].join())).size,from);
    assert.equal(new Set(s.routes.map(p=>p[1].join())).size,to);
  }
  assert.deepEqual(issues,[]);
  const small=await browser.newPage({ viewport: {width:760,height:800},hasTouch:true,reducedMotion:"reduce" });
  await small.goto(file(out + "Start.html"));
  await small.locator("#in").tap();
  await small.locator("#GET").focus();
  await small.keyboard.press("Enter");
  assert.equal(await small.locator("#GET").getAttribute("aria-pressed"),"true");
  await small.locator("#fact").tap();
  await small.keyboard.press("Escape");
  await small.locator("#back").tap();
  assert.equal(await small.locator("#POST").getAttribute("aria-pressed"),"true");
  await small.screenshot({path:out+"Compact.jpg"});
  await small.getByText("Add provider",{exact:true}).tap();
  await small.locator('[data-stem="1"]').tap();
  assert.match(await small.locator("#status").innerText(),/Offered by OtherController/);
  await small.getByText("Original",{exact:true}).tap();
  assert.match(await small.locator("#status").innerText(),/OtherController.cs.*Declaration absent/);
  await small.locator("#POST").tap();
  // A hidden fork may be on either side. Only the visible distinction may
  // be chosen directly. Otherwise pressing the one road must offer the set.
  await small.locator("#out").tap();
  for(const [edit,open] of [["Add client","Gateway"],["Add provider","Portal"]]){
    await small.getByText(edit,{exact:true}).tap();
    await small.getByRole("group",{name:open}).getByText("Cards").tap();
    await small.locator("path[data-hit]").tap();
    assert.equal(await small.locator("dialog[open] .row").filter({hasText:"Contract match"}).count(),2);
    await small.keyboard.press("Escape");
    await small.locator("#out").tap();
  }
  console.log("Both panes held in",Object.keys(shots).length,"two-system views. Inside, exit, both forks, missing match, return and narrow visit passed.");
} finally {
  await browser.close();
}
