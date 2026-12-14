// Isolate WebGL2 overlap with one VAO, one shader pair and a single instanced draw. No application or rendering library runs in the page.
const { resolve } = require("node:path");
const { chromium } = require("playwright");
const { browserLaunchOptions } = require(resolve("tests/e2e/browser-launch.ts"));
const { SphereGeometry } = require("three");
async function main(){
  const sphere = new SphereGeometry(1,12,12);
  const browser = await chromium.launch(browserLaunchOptions());
  try {
    const page = await browser.newPage();
    page.on("console",m=>{ if(m.type()==="log") console.log(m.text()); });
    await page.evaluate(({count,vertices,triangles,overlapOnly})=>{
      const W=1019,H=750;
      console.log("renderer\tsamples\tlayers\tblend\tdraws\tchanged\trereads\tchangedRereads\tfirstChangedPixelPerDraw");
      for(const aa of [true,false]){
        const canvas=Object.assign(document.createElement("canvas"),{width:W,height:H});
        const gl=canvas.getContext("webgl2",{antialias:aa,alpha:true});
        const info=gl.getExtension("WEBGL_debug_renderer_info");
        const renderer=gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
        const program=gl.createProgram();
        const attach=(type,source)=>{
          const shader=gl.createShader(type);
          gl.shaderSource(shader,"#version 300 es\nprecision highp float;\n"+source); gl.compileShader(shader);
          if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
          gl.attachShader(program,shader);
        }
        attach(gl.VERTEX_SHADER,`
          layout(location=0)in vec3 vertex;
          const vec3 offset[4]=vec3[4](vec3(-.35,0,-.5),vec3(.35,0,-.2),vec3(-.15,0,.25),vec3(.2,0,.5));
          void main(){
             vec3 p=vertex+vec3(0.,0.,-5.)+offset[gl_InstanceID];
             gl_Position=vec4(p.x*1.57839,p.y*2.14451,-p.z-.2,-p.z);
          }`);
        attach(gl.FRAGMENT_SHADER,"out vec4 color;void main(){color=vec4(0.,.59,.99,.94);}");
        gl.linkProgram(program);
        if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
        gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(triangles),gl.STATIC_DRAW);
        gl.enable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
        gl.clearColor(.04,.05,.06,1.);
        gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
        const base=new Uint8Array(W*H*4),data=new Uint8Array(base.length),second=new Uint8Array(base.length);
        const read=out=>gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,out);
        const changed=(a,b)=>{
          const left=new Uint32Array(a.buffer),right=new Uint32Array(b.buffer);
          for(let p=0;p<left.length;p++)if(left[p]!==right[p])return [p%W,Math.floor(p/W),[...a.subarray(4*p,4*p+4)],[...b.subarray(4*p,4*p+4)]];
        }
        for(const [instances,blend] of [[4,true],[4,false],[1,true]]){
          if(overlapOnly && (!aa || !blend || instances !== 4))continue;
          if(blend)gl.enable(gl.BLEND);else gl.disable(gl.BLEND);
          let diffs=0,repeats=0,rereads=0; const events=[];
          for(let i=0;i<count;i++){
            gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
            gl.drawElementsInstanced(gl.TRIANGLES,triangles.length,gl.UNSIGNED_SHORT,0,instances);
            read(data);
            if(!i)base.set(data);
            const change=changed(base,data);
            if(change){diffs++;events.push([i,...change]);}
            if(change||!(i%10)){repeats++;read(second);if(changed(data,second))rereads++;}
          }
          if(gl.getError())throw Error("WebGL control failed");
          console.log([renderer,gl.getParameter(gl.SAMPLES),instances,blend,count,diffs,repeats,rereads,JSON.stringify(events)].join("\t"));
        }
      }
    },{overlapOnly:process.argv[3]==='overlap',count:Number(process.argv[2]||800),vertices:Array.from(sphere.attributes.position.array),triangles:Array.from(sphere.index.array)});
  } finally {await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
