// Isolate the two meshes inside closed folders in the measured 02:28 Explorer, retaining all of their CPU work.
import fs from "node:fs";
import vm from "node:vm";
const input = fs.readFileSync('original.js','utf8');
for (const variant of ['full','no-files','no-balloons','no-bounce']){
  let code=input;
  function once(find,replace){
    if(code.indexOf(find)<0 || code.indexOf(find)!==code.lastIndexOf(find))throw Error('Expected unique '+find);
    code=code.replace(find,()=>replace);
  }
  once('function Pd(){ot=0;',`function Pd(){
    const stats=window.__stats??={draws:[]};
    if(stats.draws.at(-1)?.nodes>=38){stats.done=performance.now();return;}
    stats.started=performance.now();
    ot=0;`);
  once('this.gpu.render(this.world,this.eye),this.lastDofActive=!1',`(()=>{
    const stats=window.__stats, lighting=this.buffers.lightingUniforms;
    const files=this.world.getObjectByName("Spatial shell files");
    const balloons=this.world.getObjectByName("Spatial shell balloons");
    const hidden=${variant==='no-files'?'files':variant==='no-balloons'?'balloons':'null'};
    const bounce=lighting.uNeighborBounce.value;
    const visible=hidden?.visible;
    if(hidden)hidden.visible=false;
    if(${variant==='no-bounce'})lighting.uNeighborBounce.value=0;
    this.gpu.render(this.world,this.eye);
    stats?.draws.push({t:Math.round(stats.started),nodes:this.data.nodes.length,calls:this.gpu.info.render.calls,triangles:this.gpu.info.render.triangles,
        cells:files.count,groups:balloons.userData.spatialBalloons.count,bounce:lighting.uNeighborBounce.value,lights:lighting.uDoorLightCount.value});
    if(hidden)hidden.visible=visible;
    lighting.uNeighborBounce.value=bounce;
    window.__inspectScene={files,balloons,eye:this.eye,width:this.gpu.domElement.width,height:this.gpu.domElement.height};
  })(),this.lastDofActive=!1`);
  new vm.Script(code);
  fs.writeFileSync(variant+".js",code);
}
