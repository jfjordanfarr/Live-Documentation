/** The board and the room use one opaque shell. The observer can move past the recessed
 * jambs on a real opening. Once inside, cull the near wall to allow an orbit around the files. */
import {BoxGeometry, CylinderGeometry, DoubleSide, FrontSide, Group, Mesh, ShaderMaterial, Vector3, Vector4, Color, BackSide} from "three";
import {solidFor} from "./worldMap/layout";
import type {WorldPiece} from "./worldMap/model";
import type {Opening} from "./panes";
import {activePalette} from "../palette";
import type {SpatialNode} from "./forceGraphLayout";

export function enclosure(piece:WorldPiece, openings:Opening[], unit:number, centre:Vector3, sun:boolean, nodes:SpatialNode[]) {
  const a=activePalette(), body=solidFor(piece.shape), drum=body.form==="tank";
  const shell=new Group();
  shell.position.copy(centre);shell.scale.setScalar(unit);
  const sections=drum?128:1;
  const shape=()=>drum?new CylinderGeometry(body.r,body.r,body.h,sections):new BoxGeometry(body.w,body.h,body.d);
  const daylight=new Color(a.doorway[sun?"sun":"moon"].beam);
  const frames=new Map<string,Set<string>>();
  for(const o of openings){
    const key=o.centre.join(",");
    if(!frames.has(key))frames.set(key,new Set());
    for(const file of o.files)frames.get(key)!.add(file);
  }
  const panes=openings.flatMap(o=>{
    const key=o.centre.join(","), files=frames.get(key);
    if(!files)return [];
    frames.delete(key);
    return [{...o,files:[...files]}];
  });
  const ports=panes.map(o=>new Vector4(...o.centre,(o.role==="uses"?-1:1)*o.span/2));
  const face=a.world[sun?"light":"dark"];
  const uniforms={
    ports:{value:ports.length?ports:[new Vector4()]},
    halfBox:{value:new Vector3(body.w,body.h,body.d).multiplyScalar(.5)},
    keyLight:{value:new Color(face.faceLight)},shade:{value:new Color(face.faceDark)},
    offered:{value:new Color(a.role.offers)},used:{value:new Color(a.role.uses)},
    fog:{value:1},paper:{value:new Color(a.ground.surface)},flatten:{value:0},sunlight:{value:daylight},open:{value:0},lit:{value:openings.length/(3+openings.length)}
  };
  const material=new ShaderMaterial({
    side:DoubleSide, uniforms,defines:{PORTS:ports.length,DRUM:drum?1:0},
    vertexShader:`
      varying vec3 p; varying vec3 norm;
      void main(){ p=position; norm=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 p; varying vec3 norm;
      uniform vec3 halfBox, keyLight, shade, offered, used, sunlight;
      uniform vec3 paper;uniform float open, lit, flatten, fog;
      #if PORTS > 0
      uniform vec4 ports[PORTS];
      #endif
      void main(){
        vec3 n=normalize(norm);
        bool outer=gl_FrontFacing;
        if(outer && open>=1.)discard;
        #if PORTS == 0
        if(outer && .5-.5*p.y/halfBox.y<open)discard;
        #endif
        float light=.48+.52*dot(n,normalize(vec3(-.36,.88,.37)));
        float height=(p.y/halfBox.y+1.)*.5;
        vec3 d=halfBox-abs(p);
        float edge;
        #if DRUM == 1
          edge=abs(n.y)>.7?halfBox.x-length(p.xz):d.y;
        #else
          edge=abs(n.y)>.7?min(d.x,d.z):min(d.y,abs(n.x)>.7?d.z:d.x);
        #endif
        vec3 metal=mix(shade,keyLight,clamp(light*.95+.1*height,0.,1.));
        metal*=.88+.12*height;
        float bevel=.8+.2*smoothstep(0.,1.45,edge);
        float seam=smoothstep(.07,.11,abs(height-.105));
        vec3 rgb=outer?metal*bevel*(.965+.035*seam):mix(vec3(.009,.013,.022),mix(shade,keyLight,.26),.035+.21*lit)*(.6+.55*height+.12*light);
        float aa=clamp(fwidth(edge),.02,1.);
        float outline=1.-smoothstep(.28,.36+aa,edge);
        rgb=mix(rgb,outer?shade*.26:mix(rgb,sunlight,.12),outline);
        #if PORTS > 0
        for(int i=0;i<PORTS;i++){
          vec4 entry=ports[i]; vec3 delta=p-entry.xyz;
          if(abs(n.y)>.7||abs(dot(delta,n))>abs(entry.w)*.64)continue;
          vec2 uv=vec2(dot(delta,vec3(n.z,0.,-n.x)),delta.y);
          float rim=(entry.w<0.?length(uv):max(abs(uv.x),abs(uv.y)))-abs(entry.w);
          vec3 tint=entry.w<0.?used:offered;
          float pixel=clamp(fwidth(rim),.025,1.);
          if(outer&&rim<0.){
            #ifdef GLAZE
              float streak=smoothstep(.0,.84,abs(.042*uv.x-.061*uv.y-.19));
              gl_FragColor=vec4(mix(tint,keyLight,.62),fog*(.22+.18*(1.-streak)));
              return;
            #else
              discard;
            #endif
          }
          if(rim<0.)rgb=mix(sunlight,vec3(1.),.72);
          else {
            vec3 trim=mix(tint*.48,tint,clamp(.47-uv.y*.046,0.,1.));
            if(!outer)rgb+=sunlight*.24*exp(-.21*rim);
            float edgeWidth=min(.84,abs(entry.w)*.12);
            float ring=1.-smoothstep(edgeWidth,edgeWidth+pixel,rim);
            rgb=mix(rgb,outer?shade*.12:tint,1.-smoothstep(1.96*edgeWidth,2.08*edgeWidth+pixel,rim));
            rgb=mix(rgb,trim,ring);
          }
        }
        #endif
        #ifdef GLAZE
          discard;
        #endif
        rgb=mix(rgb,paper,flatten);
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`
  });
  const wall=new Mesh(shape(),material);
  shell.add(wall);
  // A second, inset face makes the cut visible edge-on. The reverse face admits the sky.
  const lining=material.clone();
  lining.uniforms=uniforms;
  lining.side=FrontSide;
  lining.fragmentShader=material.fragmentShader
    .replace("gl_FragColor=vec4(rgb,1.);","gl_FragColor=vec4(shade*.19,1.);");
  const inset=new Mesh(shape(),lining);
  inset.scale.setScalar(.967);
  shell.add(inset);
  const glass=material.clone();
  glass.uniforms=uniforms;
  glass.transparent=true;
  glass.depthWrite=false;
  glass.side=FrontSide;
  glass.defines={...material.defines,GLAZE:1};
  const frost=new Mesh(wall.geometry,glass);
  frost.renderOrder=30;
  shell.add(frost);
  const rays=panes.map(o=>{
    const origin=new Vector3(...o.centre);
    const points=nodes.filter(n=>o.files.includes(n.id));
    // Integrate the light along the view ray inside a unit cylinder. A painted
    // cylinder side would leave a sharp disc across the window when viewed end on.
    const volume=new Mesh(new CylinderGeometry(1,1,1,36).translate(0,.5,0),
      new ShaderMaterial({side:BackSide,transparent:true,depthWrite:false,uniforms:{tint:{value:daylight},strength:{value:1}},
        vertexShader:`varying vec3 p,eye;
          void main(){p=position;eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying vec3 p,eye; uniform vec3 tint;uniform float strength;
          void main(){
            vec3 v=eye-p;
            float a=dot(v.xz,v.xz), b=dot(v.xz,p.xz);
            float entry=(-b+sqrt(max(0.,b*b+a*(1.-dot(p.xz,p.xz)))))/max(.000001,a);
            if(a<.000001)entry=1.;
            float cap=v.y>0.?(1.-p.y)/v.y:-p.y/min(v.y,-.000001);
            vec3 ray=v*clamp(min(entry,cap),0.,1.);
            float depth=0.;
            for(int i=0;i<10;i++){
              vec3 q=p+ray*((float(i)+.5)*.1);
              float r=dot(q.xz,q.xz);
              depth+=(1.-smoothstep(.025,1.,r))*(1.-smoothstep(.02,1.,q.y));
            }
            float haze=1.-exp(-.021*depth*length(ray));
            gl_FragColor=vec4(tint,strength*haze);
          }`}));
    volume.scale.set(o.span*.38,1,o.span*.38);
    volume.position.copy(origin);
    volume.renderOrder=6;
    shell.add(volume);
    return {o,volume,points,origin};
  });
  function expose(open:number, weight=1){
    uniforms.open.value=open;
    for(const {volume,points,origin} of rays){
      const target=points.reduce((p,n)=>p.add(new Vector3(n.x!,n.y!,n.z!)),new Vector3());
      if(points.length)target.divideScalar(points.length).sub(centre).divideScalar(unit);
      const dir=target.sub(origin);
      volume.scale.y=dir.length();
      volume.quaternion.setFromUnitVectors(new Vector3(0,1,0),dir.normalize());
      volume.material.uniforms.strength.value=weight;
    }
  }
  expose(0);
  function dispose(){
    shell.removeFromParent();glass.dispose();
    for(const obj of [wall,inset,...rays.map(x=>x.volume)]){obj.geometry.dispose();obj.material.dispose();}
  }
  return {shell,expose,dispose,rays,glaze:(v:number)=>{uniforms.fog.value=v;frost.visible=v>0;},background:(v:number)=>{uniforms.flatten.value=v;}};
}
