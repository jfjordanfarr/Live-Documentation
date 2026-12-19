/** Exercise collection and scoring with scripted answers. This cannot measure human performance. */
const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const { resolve,join } = require("node:path");
const { readFileSync } = require("node:fs");
const assert = require("node:assert/strict");
const copy = process.argv[2], out = process.argv[3];
async function run(browser, form, controls=false) {
  const width=form===6 ? 1024 : 1366;
  const page=await browser.newPage({viewport:{width,height:768},offline:true});
  page.setDefaultTimeout(4500);
  const failures=[];
  page.on("pageerror",e=>failures.push(e.message));
  page.on("console",e=>{ if(e.type()==="error") failures.push(e.text()); });
  page.on("request",r=>{if(/^https?:/.test(r.url())) failures.push(r.url());});
  const file=controls ? join(__dirname,"reader.html") : resolve(copy);
  await page.goto(pathToFileURL(file).href+"?form="+form);
  const press=label=>page.getByRole("button",{name:label,exact:true}).click();
  await press("Begin");
  const regular=form%3===1, quiet=form%3===0;
  const targets=[
    [regular?234:1020,353],null,[regular?260:901,677],[750,419],[211,478],
    [821,form<=3?548:469],[557,251],[723,375],[613,288]
  ];
  const choices=["PaymentResultModel",null,"Gateway","Post","Check dom.ts for an effect","LiveDocGraph"];
  for(const [i,xy] of targets.entries()) {
    await press("Show picture");
    const img=page.locator("#photo img");
    await img.waitFor();
    if(out && form===2 && !controls && [0,3,7].includes(i)) await page.screenshot({path:join(out,i+".png")});
    if(controls && i===2) { await press("Skip");continue; }
    if(i===1) {
      await page.locator("textarea").fill("<b>Test string</b>");
      await press("Continue");
      await press(controls ? "No" : "Yes");
      continue;
    }
    if(controls && i===4) {
      await press("Actual size");
      await page.setViewportSize({width:1220,height:730});
      await press("Fit picture");
    }
    if((!i && quiet) || (controls && i===3)) await press("Continue without marking");
    else if(controls && i===7) {
      await img.evaluate(el=>el.parentElement.focus());
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("Enter");
    } else {
      const b=await img.boundingBox();
      const [w,h]=await img.evaluate(el=>[el.naturalWidth,el.naturalHeight]);
      const [x,y]=controls && i===5 ? [848,489] : xy;
      await page.mouse.click(b.x+b.width*x/w,b.y+b.height*y/h);
    }
    if(i===3 && controls) {await press("I can’t tell");continue;}
    if(choices[i]) await press(i===0 && quiet && !controls ? "Not shown here" :
      controls && i===4 ? "dom.ts will definitely fail" : choices[i]);
    await press("Very sure");
  }
  const saved=page.waitForEvent("download");
  await press("Save responses locally");
  const fileData=JSON.parse(readFileSync(await (await saved).path(),"utf8"));
  assert.equal(fileData.form,form);
  const rows=fileData.records;
  assert.equal(rows.length,9);
  assert.equal(rows[1].useForTeaching,controls ? "No" : "Yes");
  assert.equal(rows[0].choiceMatchesKey,!controls);
  for(const r of rows) {
    assert(r.display.scale>0);
    if(!r.skipped) assert(r.ms>=0 && (r.firstMs??0)<=r.ms);
  }
  if(controls) {
    assert.deepEqual(rows.map(r=>r.outcome),["Unsupported claim","For discussion","Skipped","Unsure",
      "Located, wrong answer","Answer only","Located","Outside card","Located"]);
    assert.deepEqual(rows.filter(r=>r.confidentError).map(r=>r.id),["model","transfer","expanded"]);
    assert.equal(rows[4].events.filter(e=>"native" in e).length,2);
  } else {
    assert.deepEqual(rows.map(r=>r.outcome),[quiet?"Withheld correctly":"Located and answered",
      "For discussion",...Array(4).fill("Located and answered"),...Array(3).fill("Located")]);
  }
  assert.deepEqual(failures,[]);
  if(out) require("node:fs").writeFileSync(join(out,"scripted-"+(controls?"controls":form)+".json"),JSON.stringify(fileData));
  console.log(controls ? "Archive controls" : "Standalone form "+form, "OK");
  await page.close();
}
(async()=>{
  const browser=await chromium.launch();
  try {
    for(let i=1;i<=6;i++) await run(browser,i);
    await run(browser,6,true);
  } finally { await browser.close(); }
})();
