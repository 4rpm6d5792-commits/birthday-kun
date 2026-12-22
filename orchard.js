import * as T from './vendor/three.module.js'
import {mount,pov,vec,blend,ease,smooth,clamp} from './spatial.js'
import {motes,glow} from './air.js'
import {lens} from './lens.js'
import {plots,lights} from './presents.js'
import {keepsake} from './instant.js'

const narrow=[[-.31,1.882],[.31,1.815],[-.34,1.338],[.324,1.303],[-.294,.785],[.301,.757]]
const stand=new T.Vector3(0,1,0)
function parcel(scene,by,i){
 const [x,y,z,w,h,a,anchor,top]=plots[i]
 const root=new T.Group(),hinge=new T.Group(),pos=new T.Vector3()
 const body=by['case'+i],lid=by['lid'+i],bow=by['bow'+i]
 root.position.copy(vec(x,y,z))
 hinge.position.copy(vec(0,.433*w,.5*h))
 root.rotation.y=a
 root.add(hinge);scene.add(root);root.updateMatrixWorld()
 root.attach(body);hinge.attach(lid);hinge.attach(bow)
 for(const o of [body,lid,bow]){
  const u=o.material.uniforms
  u.shine.value=o===bow?.206:.026;u.glint.value=.043
 }
 const lantern=glow(scene,[x,y,z+h/2],w*1.53,[1,.626,.266],0)
 const cords=[-1,1].map(side=>{
  const m=new T.Mesh(new T.CylinderGeometry(.00216,.00253,1,8),new T.MeshBasicMaterial({color:0xc09557}))
  scene.add(m)
  return {side,m,start:vec((w/2+.018)*side,0,.034)}
 })
 const image=document.querySelector('[data-gift-photo="'+(i+1)+'"]')
 const text=document.querySelector('[data-gift-msg="'+(i+1)+'"]')
 const photo=keepsake(scene,i,image,text?.textContent||'')
 const aim=vec(0,0,0)
 let hover=0
 return {
  photo,root,start:[x,y,z],angle:a,
  place(t,phone,open,button){
   const [cx,cz]=phone?narrow[i]:[[-1.01,1.684],[-.066,1.823],[.942,1.64],[-.88,1.012],[.052,.884],[.968,1.032]][i]
   const sway=Math.sin(t*1.223+i*2.451)*.014+Math.sin(t*2.107+i*2.051)*.004
   hover=blend(hover,button?.matches(':hover,:focus-visible')?1:0,.213)
   const bob=(.5+.16*i)*sway
   // Stagger the rows so long cords pass behind the upper cases.
   const depth=phone?[-.26,-.23,.037,.07,.056,.32,.29][i]:[-.138,-.104,-.179,-.161,.119,.068,.192][i]
   root.position.copy(vec(cx+bob,depth+.013*Math.cos(t*1.617+i*2.116),cz+hover*.017))
   root.rotation.set(.017*Math.cos(t*1.09+i),a+sway*1.6,.63*sway,'YXZ')
   root.scale.setScalar(phone?.896:1)
   root.updateMatrixWorld()
   for(const {side,m,start} of cords){
    pos.copy(start).applyMatrix4(root.matrixWorld)
    aim.copy(vec(cx+side*(w/2+.013)*root.scale.x,phone?.105:anchor,phone?2.381:top))
    m.position.lerpVectors(pos,aim,.5)
    aim.sub(pos)
    m.scale.y=aim.length()
    m.quaternion.setFromUnitVectors(stand,aim.normalize())
   }
   hinge.rotation.x=-1.997*open
   lantern.position.copy(root.position);lantern.position.y+=h/2
   lantern.material.uniforms.opacity.value=.667*open+.115*hover
   for(const o of [body,lid,bow]){
    const u=o.material.uniforms
    u.flash.value.set(.231*open+.152*hover,.167*open+.093*hover,.065*open+.029*hover)
   }
  },
  hotspot(button,cam){
   if(!button)return
   const p=pos.copy(root.position).project(cam)
   const size=innerHeight*w*root.scale.x*cam.projectionMatrix.elements[5]*.631/cam.position.distanceTo(root.position)
   Object.assign(button.style,{left:((p.x+1)*50).toFixed(2)+'%',top:((1-p.y)*50).toFixed(2)+'%',width:Math.max(46,size).toFixed(2)+'px'})
  }
 }
}
function travel(i,from,to,t){
 if(from===to)return i===to?1:0
 if(i===from)return 1-clamp(t/(to<0?.63:.331))
 if(i===to)return clamp((t-(from<0?.452:.647))/(from<0?.548:.353))
 return 0
}
export function orchard(renderer,lite){
 return mount('orchard',renderer,({scene,by})=>{
  scene.background=new T.Color(.044,.053,.074)
  const cam=new T.PerspectiveCamera(48,1,.041,31)
  const film=lens(renderer,scene,cam,lite)
  const count=document.querySelectorAll('[data-gift-photo]').length
  for(let i=count;i<plots.length;i++){
   for(const part of ['case','lid','bow'])by[part+i].visible=false
  }
  const gifts=plots.slice(0,count).map((_,i)=>parcel(scene,by,i))
  const pollen=motes(scene,[-2,-1.551,.367,4.5,3.761,2.406],145,[1,.702,.351],.0084)
  const fires=lights.filter(p=>p[1]<.06).map(p=>glow(scene,[p[0],p[1]-.04,p[2]],.57,[1,.514,.167],.12))
  glow(scene,[1.92,.378,2.61],5.99,[1,.443,.139],.244)
  const near=vec(0,0,0),far=vec(0,0,0)
  function draw({entry=1,x=0,y=0,t=0,present={},exit=0}){
   const {from=-1,to=-1,progress=1,ribbons=[]}=present
   const ar=innerWidth/innerHeight,phone=ar<.808
   const p=ease(entry)
   for(const [i,o] of gifts.entries()){
    const r=travel(i,from,to,progress)
    o.place(t,phone,ease(r/.651),ribbons[i])
   }
   const width=Math.max(phone?1.694:3.77,ar*(phone?3.11:2.157))
   const wide=36*3.52/width
   function pose(i){
    if(i<0)return [blend(phone?-.18:-.46,.11,p),blend(-4.15,-3.51,p),blend(1.38,1.638,p),blend(-.16,phone?0:-.047,p),.01,blend(1.399,phone?1.34:1.395,p),wide]
    const g=gifts[i],pt=g.root.position
    const a=g.angle,dist=phone?1.155:1.296
    return [pt.x+Math.sin(a)*dist,-pt.z-Math.cos(a)*dist,pt.y+.391,pt.x,-pt.z,pt.y+.158,Math.min(39,36*dist/Math.max(.697,ar*.678))]
   }
   const transit=from>=0&&to>=0&&from!==to
   const u=ease((progress-(transit?.126:to<0?.102:0))/(transit?.716:to<0?.898:.801))
   const A=pose(from),B=pose(to)
   const c=A.map((a,i)=>blend(a,B[i],u))
   const arc=Math.sin(Math.PI*u)
   if(transit){c[1]-=1.591*arc;c[2]+=.153*arc;c[6]-=2.97*arc}
   else c[0]+=arc*.137
   const close=from<0?to<0?0:u:to<0?1-u:1-arc*.814
   c[0]+=x*.154+.027*Math.sin(t*.386)+exit*.2
   c[2]+=y*.086+.011*Math.sin(t*.758)
   c[3]+=x*.04;c[5]+=y*.031
   pov(cam,...c,ar)
   cam.updateMatrixWorld()
   let lifted=0
   for(const [i,o] of gifts.entries()){
    const r=travel(i,from,to,progress)
    const lift=clamp((r-.393)/.607)
    lifted=Math.max(lifted,lift)
    o.photo.move(cam,o.root.position,o.angle,lift,o.root.scale.x,t)
    if(from<0&&to<0)o.hotspot(ribbons[i],cam)
    const state=o.photo.ready?'ready':'waiting'
    if(ribbons[i]&&ribbons[i].dataset.print!==state)ribbons[i].dataset.print=state
   }
   const focus=near.copy(vec(c[3],c[4],c[5]))
   focus.lerp(far.set(0,0,-.573).applyQuaternion(cam.quaternion).add(cam.position),ease(lifted))
   by.crown.rotation.z=.006*Math.sin(t*1.074)
   by.hedge.rotation.y=.006*Math.sin(t*.873)
   by.fern.rotation.y=.0081*Math.sin(t*1.171)
   fires.forEach((o,i)=>o.material.uniforms.opacity.value=.35+.081*Math.cos(1.71*t+i*1.891))
   pollen.update(t*.285,.924)
   film.render([focus.x,-focus.z,focus.y],.0097+.0036*close)
  }
  return {draw,dispose(){gifts.forEach(o=>o.photo.dispose());film.dispose()}}
 })
}

