// Use the actual comparison under two WebGL backends. Change opacity only on the submitted native fallback in the negative control.
import { test, expect } from "@playwright/test";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { appendFileSync } from "node:fs";

const { browserLaunchOptions, RENDERER_VARIABLE } = require(resolve("tests/e2e/browser-launch.ts"));
const { compareContainedRendering } = require(resolve("tests/e2e/contained-sphere-reference.ts"));
const { observeGraph } = require(resolve("tests/e2e/force-graph-observation.ts"));
const { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } = require(resolve("packages/explorer/src/client/persistence/local-storage.ts"));

for (const mode of ["default", "software"]) test.describe(mode, () => {
  const draw = mode === "software" ? test.extend({ launchOptions: browserLaunchOptions({ ...process.env, [RENDERER_VARIABLE]: "software" }) }) : test;
  test.use({ viewport: { width: 1280, height: 800 } });
  for (const opacity of [1,.99]) draw("native samples and sensitivity "+opacity, async ({page})=>{
    await page.addInitScript(({key,value})=>{
      localStorage.setItem(key,value);
      const proto = WebGL2RenderingContext.prototype, { getExtension, drawElementsInstanced } = proto;
      proto.getExtension = function (name) { return name === "OES_sample_variables" ? null : Reflect.apply(getExtension,this,[name]); };
      window.observedPrograms = [];
      proto.drawElementsInstanced = function (...args) {
        if (args[1]===792 && args[4]===4 && window.observeOverlap) {
          const program = this.getParameter(this.CURRENT_PROGRAM);
          window.observedPrograms.push(this.getAttachedShaders(program).map(shader=>this.getShaderSource(shader)).join("\n"));
        }
        return Reflect.apply(drawElementsInstanced,this,args);
      };
    }, { key:PERSISTED_UI_KEY, value:JSON.stringify({version:PERSISTED_UI_VERSION,tuning:{appearance:{marbles:"off"}}}) });
    await observeGraph(page);
    await page.goto("/samples/estate/?view=local&mode=3d&dir=Portal&layout=structure");
    await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy","false",{timeout:25000});
    const renderer = await page.evaluate(alpha=>{
      const {scene,renderer}=window.renderedGraph;
      const gl=renderer.getContext(), ext=gl.getExtension("WEBGL_debug_renderer_info");
      const native=scene.getObjectByName("Spatial shell files"),ordinary=scene.getObjectByName("Spatial nodes");
      if(native.material===ordinary.material || native.geometry===ordinary.geometry || native.material.opacity!==1) throw Error("Expected independent materials and geometry at full opacity");
      native.material.opacity=alpha;
      window.observeOverlap=true;
      return gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    },opacity);
    const clean = await compareContainedRendering(page,true);
    const programs=await page.evaluate(()=>window.observedPrograms);
    const report={mode,renderer,opacity,samples:clean.samples,material:clean.material,vertices:clean.vertices,
      programs:programs.map(s=>[s.length,createHash("sha256").update(s).digest("hex")]),
      results:clean.results.map(r=>[r.name,r.all.pixels,r.covered,r.overlapInterior,r.all.max,r.all.total])};
    console.log(mode,renderer,report.programs.map(([size,h])=>size+":"+h.slice(0,12)),report.results.find(r=>r[0].includes("overlap")));
    appendFileSync(process.env.REPORT,JSON.stringify(report)+"\n");
    if(opacity<1) expect(clean.results.find(r=>r.overlap).all.max).toBeGreaterThan(0);
    expect(clean.samples).toBeGreaterThan(1);
    expect(programs.length).toBe(2);
    expect(programs[0]).not.toBe(programs[1]);
    if (mode==="software"&&opacity===1) expect(clean.results.every(r=>r.all.max===0)).toBe(true);
  });
});
