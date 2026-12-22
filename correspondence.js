import * as T from './vendor/three.module.js'
import {ease,blend,vec,pivot} from './spatial.js'

export function unfold(by,x=0,y=-.056,z=.00013,a=-.162){
 const axis=vec(Math.cos(a),Math.sin(a),0)
 const hinge=pivot(by.flap,x-Math.sin(a)*.087,y+Math.cos(a)*.087,z+.0032)
 const seal=pivot(by.wax,x+Math.sin(a)*.011,y-Math.cos(a)*.011,z+.0042)
 const start=seal.position.clone(),note=pivot(by.note,x,y,z+.00168)
 const flat=note.position.clone(),u=by.note.material.uniforms
 const release=vec(-.158,-.078,0),withdraw=vec(-Math.sin(a),Math.cos(a),0)
 // Subdivide the sheet, retaining the same rest positions for the projected Cycles light.
 const paper=new T.PlaneGeometry(.253,.164,12,32)
 const points=paper.attributes.position,p=new T.Vector3()
 for(let i=0;i<points.count;i++){
  const dx=points.getX(i),dy=points.getY(i)
  p.copy(flat).addScaledVector(axis,dx).addScaledVector(withdraw,dy)
  p.y+=.00051
  points.setXYZ(i,p.x,p.y,p.z)
 }
 by.note.geometry.dispose()
 by.note.geometry=paper
 u.flex={value:0}
 by.note.material.defines={SHEET:1}
 const occlusion={value:new T.Vector3()}
 for(const part of [by.pocket,by.flap]){
  part.material.uniforms.wax=occlusion
  part.material.defines={WAX_SHADOW:1}
 }
 return v=>{
  const unlock=ease((v-.022)/.38),lift=ease((v-.259)/.345),pull=ease((v-.425)/.478)
  const tilt=Math.sin(Math.PI*unlock),bow=Math.sin(Math.PI*pull)
  seal.position.copy(start).addScaledVector(release,unlock)
  seal.position.y+=.045*tilt-.0026*unlock
  seal.position.z+=.033*tilt
  seal.rotation.set(.43*tilt,.716*unlock,.399*tilt)
  occlusion.value.copy(seal.position)
  hinge.quaternion.setFromAxisAngle(axis,-2.93*lift-.089*Math.sin(Math.PI*lift))
  note.position.copy(flat).addScaledVector(withdraw,.12*pull)
  note.position.y+=.09*pull*pull
  note.position.x-=.044*pull*pull
  note.quaternion.setFromAxisAngle(axis,.68*pull*pull)
  u.flex.value=bow
  u.tone.value.set(1.11+pull*.21,1.081+pull*.19,1.046+pull*.18)
  by.flap.material.uniforms.tone.value.setScalar(1-.36*Math.sin(2.02*lift))
  return pull
 }
}

export function moveCamera(start,stop,read,entry,open){
 return start.map((value,i)=>blend(blend(value,stop[i],entry),read[i],open))
}

// Map a readable page to the sheet still held by the envelope. Use the same
// two top-edge bends as the vertex shader. Coordinates are CSS pixels.
export function pageLift(mesh,cam){
 const corners=[0,12,32*13].map(()=>new T.Vector4())
 const positions=mesh.geometry.attributes.position
 const clip=new T.Matrix4()
 return (rect,lift)=>{
  clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  const flex=mesh.material.uniforms.flex.value
  for(let i=0;i<3;i++){
   const point=corners[i],vertex=i===2?positions.count-13:i*12
   point.set(positions.getX(vertex),positions.getY(vertex),positions.getZ(vertex),1).applyMatrix4(mesh.matrixWorld)
   if(i!==2){point.y+=flex*(.058+.009*i);point.z+=flex*.023}
   point.applyMatrix4(clip)
   point.x=point.x*innerWidth*.5+point.w*((innerWidth-rect.width)*.5-rect.left)
   point.y=-point.y*innerHeight*.5+point.w*((innerHeight-rect.height)*.5-rect.top)
  }
  const [a,b,c]=corners,k=(1-lift)*2/(b.w+c.w)
  const h=k/rect.width,v=k/rect.height
  return 'matrix3d('+[
   lift+(b.x-a.x)*h,(b.y-a.y)*h,0,(b.w-a.w)*h,
   (c.x-a.x)*v,lift+(c.y-a.y)*v,0,(c.w-a.w)*v,
   0,0,1,0,(b.x+c.x)*k*.5,(b.y+c.y)*k*.5,0,1
  ].join(',')+')'
 }
}
