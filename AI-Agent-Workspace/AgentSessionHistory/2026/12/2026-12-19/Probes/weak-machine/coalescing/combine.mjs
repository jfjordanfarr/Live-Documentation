// Coalesce expensive draws, advancing one existing simulation and reveal step per browser callback.
// Never alter the simulation budget, ordering, visibility of a submitted piece, shader or buffer.
import fs from "node:fs";
import vm from "node:vm";
const input = fs.readFileSync('original.js','utf8');
for (const variant of ['reveal','settle','early']){
  let code=input;
  function once(find,replace){
    if(code.indexOf(find)<0 || code.indexOf(find)!==code.lastIndexOf(find))throw Error('Expected unique '+find);
    code=code.replace(find,()=>replace);
  }
  once('function Pd(){ot=0;',`function Pd(){
    const measured=performance.now();
    window.report??={};
    const timeline=window.report.stages??=[];
    const gate=window.__submission??={pending:0,last:null,force:[],steps:0};
    if(!gate.listening){
      gate.listening=true;
      for(const event of ['pointerdown','pointermove','wheel','keydown'])addEventListener(event,e=>{
        if(!e.target.closest?.('#graph-svg')||(e.type==='pointermove'&&!e.buttons))return;
        gate.force.push([e.type,Math.round(performance.now()),gate.pending]);
      },{capture:true,passive:true});
    }
    const note={at:Math.round(measured),shown:Bn.shown,total:Bn.order.length,glide:k?.gliding??false,inputs:gate.force.splice(0)};
    const firstAfterDraw=gate.last===null?0:measured-gate.last;
    gate.last=null;
    if(firstAfterDraw>200){
      // At most five intervening callbacks during reveal, and at most eighteen during the settle experiment.
      const max=Bn.shown<Bn.order.length?5:${variant==='reveal'?0:18};
      gate.pending=Math.min(max,Math.floor(firstAfterDraw/50));
      gate.unblock=measured+400;
    }
    note.quota=gate.pending;
    ot=0;`);
  once('Hb=!0,ne.setMembraneDeferred(Nh()),Xf()',`Hb=!0;
    if(gate.pending>0&&measured<gate.unblock&&Io&&k&&!k.gliding&&He.size===0&&!note.inputs.length&&
       (Bn.shown<Bn.order.length||(gate.steps>0&&${variant!=='reveal'}))){
      gate.pending--;
      // Advance the same piece sequence, deliberately without pretending this frame was visible.
      if(Bn.shown<Bn.order.length){const old=Os;Os=ne.graphData().nodes.length;Dv();Os=old;}
      note.skipped=true;
      note.cpu=+(performance.now()-measured).toFixed(1);
      timeline.push(note);
      ot=requestAnimationFrame(Pd);
      return;
    }
    gate.pending=0;
    const prior=ne.renderer().info.render.frame;
    ne.setMembraneDeferred(Nh()),Xf()`);
  once('ne.draw(ge);let de=ne.membraneMembershipSig();',`ne.draw(ge);
    note.drew=ne.renderer().info.render.frame!==prior;
    note.triangles=ne.renderer().info.render.triangles;
    note.buffer=[ne.renderer().domElement.width,ne.renderer().domElement.height];
    note.camera=+ne.camera().position.distanceTo(ne.controls().target).toFixed(1);
    note.phase=zt('graph-svg').dataset.building??'idle';
    note.labels=document.getElementsByClassName("force-graph-label").length;
    note.cpu=+(performance.now()-measured).toFixed(1);
    timeline.push(note);
    if(note.drew)gate.last=measured;
    gate.steps=Bn.shown>=Bn.order.length?gate.steps+1:0;
    let de=ne.membraneMembershipSig();`);
  new vm.Script(code);
  fs.writeFileSync(variant+".js",code);
}
