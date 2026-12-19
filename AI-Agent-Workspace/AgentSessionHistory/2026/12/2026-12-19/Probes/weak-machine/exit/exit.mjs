// Keep picture, layout and cohorts identical. Build three copies of a private Explorer bundle for timed exits.
import {readFileSync,writeFileSync} from "node:fs";
import { Script } from "node:vm";
for (const variant of ["base","skip","wait"]) {
  let src=readFileSync("original.js","utf8");
  function substitute(old,next) {
    if(src.split(old).length!==2)throw new Error("Expected one match: "+old);
    src=src.replace(old,()=>next);
  }
  substitute("function Pd(){ot=0;",`function Pd(){ot=0;
    const startedDraw=performance.now(), tally=window.__drawTally??={slow:0,previous:null,until:0};
    if(!We||!b||document.visibilityState!=="visible")Object.assign(tally,{slow:0,previous:null,until:0});
    if(tally.previous!==null) {
      const spent=startedDraw-tally.previous;
      tally.previous=null;
      tally.slow=spent>500?tally.slow+1:0;
      if(tally.slow>=2) {
        window.__slow=true;
        ${variant==="wait"?"tally.until=startedDraw+350;Sd=0;":""}
      }
      window.report.costs.push([Math.round(startedDraw),Math.round(spent),tally.slow,b.graphData().nodes.length]);
    }
    if(startedDraw<tally.until){ot=requestAnimationFrame(Pd);return;}`);
  substitute("Ld(performance.now()),ne.draw(ge);let de=ne.membraneMembershipSig();",
    "Ld(performance.now());const beforeDraw=ne.renderer().info.render.frame;ne.draw(ge);if(beforeDraw!==ne.renderer().info.render.frame)tally.previous=startedDraw;let de=ne.membraneMembershipSig();");
  if(variant!=="base"){
    // Hold the same file at the same screen position, then settle it by the same rule as an ordinary switch.
    substitute('let st=Ee==="3d"?In.captureScene():null;',
      'const skipCopies=window.__slow&&q==="2d"&&Ee==="3d";if(skipCopies)window.report.fastExit=Math.round(performance.now());let st=!skipCopies&&Ee==="3d"?In.captureScene():null;');
    substitute('let dt=Ee?v7(zt(','let dt=!skipCopies&&Ee?v7(zt(');
    substitute('if(!Ee||Ee===q){kh=null,As=!1,lo(),Gt(),dt();return}',
      'if(skipCopies||!Ee||Ee===q){kh=null,As=!1,lo(),Gt(),dt();if(skipCopies){Ph()||co.length?Ho():Dt.settleIntoFrame();let pending=Ch;Ch=null;pending?.()}return}');
  }
  new Script(src);
  writeFileSync("exit-"+variant+".js",src);
}
