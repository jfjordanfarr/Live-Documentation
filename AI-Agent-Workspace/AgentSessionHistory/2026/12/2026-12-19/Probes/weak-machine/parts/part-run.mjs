// Reuse the README Structure route, renderer and launch limits of the matched software WebGL input study.
// Stop after the 38-node submission, then measure projected areas with no influence on the frame timings.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
const repo = process.cwd();
const { chromium } = createRequire(join(repo, "package.json"))("@playwright/test");
const { browserLaunchOptions } = await import(pathToFileURL(join(repo, "tests/e2e/browser-launch.ts")));
const [base, dir] = process.argv.slice(2);
const views = JSON.parse(readFileSync(join(dir, "views.json")));
mkdirSync(join(dir,"parts"),{recursive:true});
for(const variant of ["full","no-files","no-balloons","no-bounce"]){
  copyFileSync(join(dir,variant+".js"),join(dir,"site/static/index.js"));
  const opts=browserLaunchOptions({...process.env,LIVE_DOCUMENTATION_BROWSER_RENDERER:"software",LIVE_DOCUMENTATION_BROWSER_CORES:"2"});
  const browser=await chromium.launch(opts);
  const errors=[];
  try {
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    page.on("pageerror",e=>errors.push(e.message.slice(0,100)));
    const cdp=await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate",{rate:4});
    await page.goto(new URL(views.structure,base).href,{waitUntil:"commit",timeout:3000});
    await page.waitForFunction(()=>window.__stats?.done,null,{timeout:20000,polling:150});
    const stats=await page.evaluate(()=>{
      const {files,balloons,eye,width,height}=window.__inspectScene;
      const {draws,done}=window.__stats;
      const a=eye.matrixWorldInverse.elements, sy=eye.projectionMatrix.elements[5]*height/2;
      const sx=eye.projectionMatrix.elements[0]*width/2;
      const depth=(x,y,z)=>-(a[2]*x+a[6]*y+a[10]*z+a[14]);
      const approxRadius=({x,y,z,radius})=>sy*radius/depth(x,y,z);
      function summarize(list){
        const sorted=list.sort((a,b)=>a-b);
        const val=q=>+sorted[Math.floor(sorted.length*q)]?.toFixed(3);
        return {n:list.length,min:val(0),p25:val(.25),p50:val(.5),p75:val(.75),p95:val(.95),max:+list.at(-1)?.toFixed(3),ltHalf:list.filter(x=>x<.5).length,ltOne:list.filter(x=>x<1).length,ltTwo:list.filter(x=>x<2).length};
      }
      const groups=balloons.geometry.attributes.aChamberGroup.array,pos=balloons.geometry.attributes.position.array;
      const tex=balloons.material.uniforms.uBalloonData.value.image.data;
      const xy=new Float64Array(groups.length*2);
      for(let i=0;i<groups.length;i++){
        const o=4*groups[i], scale=tex[o+3];
        const x=pos[3*i]*scale+tex[o],y=pos[3*i+1]*scale+tex[o+1],z=pos[3*i+2]*scale+tex[o+2];
        const d=depth(x,y,z);
        xy[2*i]=sx*(a[0]*x+a[4]*y+a[8]*z+a[12])/d;
        xy[2*i+1]=sy*(a[1]*x+a[5]*y+a[9]*z+a[13])/d;
      }
      const ix=balloons.geometry.index.array, area=[], spread=[];
      for(let i=0;i<ix.length;i+=3){
        const x0=xy[2*ix[i]],y0=xy[2*ix[i]+1],ux=xy[2*ix[i+1]]-x0,uy=xy[2*ix[i+1]+1]-y0,vx=xy[2*ix[i+2]]-x0,vy=xy[2*ix[i+2]+1]-y0;
        area.push(.5*Math.abs(ux*vy-uy*vx));
        spread.push(Math.sqrt(Math.max(ux*ux+uy*uy,vx*vx+vy*vy,(ux-vx)**2+(uy-vy)**2)));
      }
      return {draws,done:Math.round(done),width,height,veiled:balloons.userData.spatialBalloons.veiledCount,
        fileRadius:summarize(files.userData.spatialUnits.map(approxRadius)),chamberRadius:summarize(balloons.userData.spatialUnits.map(approxRadius)),
        area:summarize(area),longestEdge:summarize(spread)};
    });
    const report={variant,browser:browser.version(),errors,...stats};
    writeFileSync(join(dir,"parts",variant+".json"),JSON.stringify(report)+"\n");
    console.log(variant,JSON.stringify(stats.draws.map((x,i)=>[(stats.draws[i+1]?.t??stats.done)-x.t,x.triangles])),errors.slice(0,2));
    if(variant==="full")console.log(stats.fileRadius,stats.chamberRadius,stats.area,stats.longestEdge);
  } catch (e){console.log(variant,e.message,errors.slice(0,2));process.exitCode=1;}
  finally{await browser.close();}
}

// Separate blank pages after the timed visits, to avoid changing their WebGL startup cost.
for(const mode of ["two-core-software","default"]){
  const options=browserLaunchOptions(mode==="default"?process.env:{...process.env,LIVE_DOCUMENTATION_BROWSER_RENDERER:"software",LIVE_DOCUMENTATION_BROWSER_CORES:"2"});
  const browser=await chromium.launch(options);
  try{
    const page=await browser.newPage();
    const result=await page.evaluate(()=>{
      function probe(strict) {
        let error="";
        const canvas=document.createElement("canvas");
        canvas.addEventListener("webglcontextcreationerror",event=>error=event.statusMessage);
        const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,...(strict?{failIfMajorPerformanceCaveat:true}:{})});
        if(!gl)return {strict,accepted:false,error};
        const info=gl.getExtension("WEBGL_debug_renderer_info");
        const renderer=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):"unavailable";
        const attributes=gl.getContextAttributes();
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        return {strict,accepted:true,renderer,attributes};
      }
      return [probe(true),probe(false),probe(true)];
    });
    console.log(mode,result.map(r=>[r.strict,r.accepted,r.renderer??r.error]));
    writeFileSync(join(dir,"parts",mode+".json"),JSON.stringify({browser:browser.version(),result})+"\n");
  }finally{await browser.close();}
}
