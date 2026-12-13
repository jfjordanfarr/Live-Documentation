// Reuse the matched bodies and the actual cards. No new layout, force, grouping or wire routing.
const caps=require('../../follow-a-connection/measurements.js')
const {aim,onScreen,radians,wrap}=require('./angle.ts')
const assert=require("node:assert/strict")
const rest={yaw:35*radians,elevation:30*radians,bank:0}
console.log("mirror\tpin\tpose\tcount\tside\tnear\tflips\tmedianAngle\tturn\troll")
for(const sign of [1,-1])for(const {files,subject} of caps) {
  const [, , , ,a,b,u,v,w]=files.find(([id])=>id===subject)
  const points=files.filter(f=>f[0]!==subject).map(([, , , ,cx,cy,x,y,z])=>({dx:sign*(cx-a),dy:cy-b,x:x-u,y:y-v,z:z-w}))
  const opt=aim(points,rest), flat=aim(points,rest,0), small=aim(points,rest,30)
  const handed=points.reduce((acc,p)=>acc+Math.sign(p.dx*p.y),0)<0?1:-1
  for(const [name,pose] of Object.entries({rest,highRight:{...rest,elevation:0,bank:-Math.PI/2},byHeight:{...rest,elevation:0,bank:handed*Math.PI/2},flat,small,opt})){
    let side=0,near=0,flips=0
    const angles=points.map(p=>{
      const [x,y]=onScreen(p,pose)
      // Compare unit vectors around the pin. Mark a horizontal difference <10% of the radius as uncertain.
      if(Math.abs(x)<.1*Math.hypot(x,y)||Math.abs(p.dx)<.1*Math.hypot(p.dx,p.dy))near++
      else if(x*p.dx>0)side++
      else flips++
      return Math.abs(wrap(Math.atan2(y,x)-Math.atan2(p.dy,p.dx)))/radians
    }).sort((x,y)=>x-y)
    const n=points.length, median=(angles[Math.floor(n/2)]+angles[Math.floor((n-1)/2)])/2
    assert.equal(n,side+near+flips)
    console.log([sign===1?"no":"yes",subject,name,n,side,near,flips,median.toFixed(1),(wrap(pose.yaw-rest.yaw)/radians).toFixed(),(pose.bank/radians).toFixed()].join("\t"))
  }
}
