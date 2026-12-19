// Diagnostic variants. Keep every file, every chamber, pixel ratio, MSAA, light equation and draw order.
// Start from the timed full.js control emitted by ../parts/parts.mjs.
import fs from "node:fs";
import vm from "node:vm";
const source=fs.readFileSync("full.js","utf8");
for(const arm of ["literal","merged","both"]) {
  let code=source;
  if(arm!=="merged"){
    // Use literal array lookups in each shader. Keep light accumulation in its original order.
    let total=0;
    code=code.replace(/for \(int (di|i|wi) = 0; \1 < \$\{(?:Fs|dh|NA)\}; \1\+\+\) \{\s*if \(\1 >= (uDoorLightCount|uClusterCount|uWindowCount)\) break;([\s\S]*?)\n( +)\}(?=\n)/g,(match,idx,name,inner,indent)=>{
      const count={uDoorLightCount:8,uClusterCount:6,uWindowCount:12}[name];
      let block=inner;
      if(idx==="wi")block+="\n"+indent+"}";
      if(idx==="di"){
        if(!block.includes("continue;"))throw Error("Expected distance check");
        block=block.replace(/if \(([^\n]*)\) continue;/,"if (!($1)) {")+"\n  }";
      }
      total++;
      let replacement=Array.from({length:count},(_,i)=>"if ("+i+" < "+name+") {"+block.replaceAll("["+idx+"]","["+i+"]")+"\n"+indent+"}").join("\n"+indent);
      return idx==="wi"?"{"+replacement:replacement;
    });
    if(total!==6)throw Error("Unexpected light loop count "+total);
  }
  if(arm!=="literal"){
    const find="this.gpu.render(this.world,this.eye);\n    stats?.draws";
    if(code.indexOf(find)<0||code.indexOf(find)!==code.lastIndexOf(find))throw Error("Expected one renderer");
    code=code.replace(find,()=>`(()=>{
      if(!files.visible||!files.count){this.gpu.render(this.world,this.eye);return;}
      const n=files.count, N=4096;
      if(n>N||!files.material.isRawShaderMaterial)throw Error("Expected analytic quads");
      const attrs={...files.geometry.attributes,instanceMatrix:files.instanceMatrix,instanceColor:files.instanceColor};
      const attribute=balloons.geometry.attributes.position.constructor;
      let merged=window.__quads;
      if(!merged){
        const geometry=new balloons.geometry.constructor();
        const source=files.geometry.index.array, indices=new Uint16Array(N*6);
        for(let i=0;i<N;i++)for(let j=0;j<6;j++)indices[6*i+j]=4*i+source[j];
        geometry.setIndex(new attribute(indices,1));
        for(const [name,attr] of Object.entries(attrs)){
          const data=new Float32Array(N*4*attr.itemSize);
          if(!attr.isInstancedBufferAttribute)for(let i=0;i<N;i++)data.set(attr.array,i*4*attr.itemSize);
          geometry.setAttribute(name,new attribute(data,attr.itemSize));
        }
        merged=new balloons.constructor(geometry,files.material);
        merged.renderOrder=files.renderOrder;
        merged.frustumCulled=false;
        this.world.add(merged);
        window.__quads=merged;
      }
      for(const [name,attr] of Object.entries(attrs)){
        if(!attr.isInstancedBufferAttribute)continue;
        const dest=merged.geometry.attributes[name], arr=dest.array, src=attr.array, k=attr.itemSize;
        for(let i=0;i<n;i++)for(let j=0;j<k;j++){
          const o=4*k*i+j;
          arr[o]=arr[o+k]=arr[o+2*k]=arr[o+3*k]=src[i*k+j];
        }
        dest.needsUpdate=true;
      }
      merged.geometry.setDrawRange(0,n*6);
      merged.visible=true;files.visible=false;
      this.gpu.render(this.world,this.eye);
      files.visible=true;merged.visible=false;
    })();
    stats?.draws`);
  }
  new vm.Script(code);
  fs.writeFileSync(arm+".js",code);
}
