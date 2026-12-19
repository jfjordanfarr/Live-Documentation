// Isolate the exact same JS build measured by input.mjs. Rewrites confined to this experiment, never shipped.
// Named phases follow forceGraphView.animateFocus and SpatialRenderer.paint.render in source.
import fs from "node:fs";
import vm from "node:vm";
const input = fs.readFileSync('original.js','utf8');
for (const variant of process.argv.slice(2)){
  let code=input;
  function once(find,replace){
    if(code.indexOf(find)<0 || code.indexOf(find)!==code.lastIndexOf(find))throw Error('Expected unique '+find);
    code=code.replace(find,()=>replace);
  }
  once('function Pd(){ot=0;',`function Pd(){
    let t0=performance.now();
    const metrics=window.report.stages??=[];
    window.__timing={at:Math.round(t0),};
    window.__record=(name)=>{const t=performance.now();window.__timing[name]=Math.round((t-t0)*10)/10;t0=t;};
    ot=0;`);
  once('pe&&!Io&&(V=iD(ne.graphData().nodes)', 'window.__record("physics"),pe&&!Io&&(V=iD(ne.graphData().nodes)');
  once('ne.setMembraneDeferred(Nh()),Xf(),qk(),Rv(),ne.updateControls(),kh(performance.now()),Eh(),Qm(),Ld(performance.now()),ne.draw(ge);',
    `Object.assign(window.__timing,{shown:Bn.shown,total:Bn.order.length,deferred:Nh(),gliding:k?.gliding??false}),
    ne.setMembraneDeferred(Nh()),Xf(),qk(),Rv(),ne.updateControls(),window.__record("bodies"),
    kh(performance.now()),window.__record("focus"),Eh(),Qm(),Ld(performance.now()),window.__record("state"),ne.draw(ge);window.__record("draw");`);
  once('function _h(){let ne=b;if(!ne||!nn)return;', 'function _h(){window.__record?.("camera");let ne=b;if(!ne||!nn)return;');
  once('this.paint={render:()=>{let c=typeof performance','this.paint={render:()=>{window.__record?.("drawStart");let c=typeof performance');
  once('this.orbit.target),this.syncChamber(),this.syncMembranes();let u=this.buffers.defocusTreatment()',
    'this.orbit.target),window.__record?.("buffers"),this.syncChamber(),window.__record?.("chamber"),this.syncMembranes(),window.__record?.("membranes");let u=this.buffers.defocusTreatment()');
  once('this.gpu.render(this.world,this.eye),this.lastDofActive=!1',
    `this.gpu.render(this.world,this.eye),window.__record?.("gpu"),window.__timing&&(window.__timing.triangles=this.gpu.info.render.triangles,window.__timing.pixelRatio=this.gpu.getPixelRatio(),window.__timing.buffer=[this.gpu.domElement.width,this.gpu.domElement.height]),this.lastDofActive=!1`);
  once('Av(),Os=ne.graphData().nodes.length,Dv(),!He.size)for(let A of il.splice(0))A();ot=requestAnimationFrame(Pd)',
    'Av(),window.__record("hover"),Os=ne.graphData().nodes.length,Dv(),window.__record("grow"),!He.size)for(let A of il.splice(0))A();metrics.push(window.__timing);window.__timing=null;window.__record=null;ot=requestAnimationFrame(Pd)');
  if (variant==='no-gl') once('this.gpu.render(this.world,this.eye),window.__record?.("gpu")','window.__record?.("gpu")');
  else if (variant==='half') once('drawScale:()=>({choice:s.tuning.appearance.whileMoving,drawingMs:Ll})','drawScale:()=>({choice:"half",drawingMs:Ll})');
  else if (variant==='no-shell') once('this.gpu.render(this.world,this.eye),window.__record?.("gpu")',`(()=>{
      const hidden=[];
      this.world.traverse(o=>{if(o.visible&&o.name.startsWith("Spatial shell")){hidden.push(o);o.visible=false;}});
      this.gpu.render(this.world,this.eye);
      for (const o of hidden)o.visible=true;
    })(),window.__record?.("gpu")`);
  else if (variant==='fence') {
    once('function Pd(){','function Pd(){if (window.__frameReady&&!window.__frameReady()){window.report.deferred=(window.report.deferred??0)+1;ot=requestAnimationFrame(Pd);return;}');
    once('this.gpu.render(this.world,this.eye),window.__record?.("gpu")',`this.gpu.render(this.world,this.eye),(()=>{
      const gl=this.gpu.getContext();const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
      if(fence)window.__frameReady=()=>{if(!gl.isContextLost()&&gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)return false;gl.deleteSync(fence);window.__frameReady=null;return true};
    })(),window.__record?.("gpu")`);
  }
  else throw Error("No such variant: "+variant);
  new vm.Script(code);
  fs.writeFileSync(variant+".js",code);
}
