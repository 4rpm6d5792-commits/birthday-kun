import * as T from './vendor/three.module.js'
import {mount,pov,pivot,vec,blend,smooth,ease} from './spatial.js'
import {lens,pick} from './lens.js'
import {motes} from './air.js'

// This hand runs in the enamel's tangent plane. Its centre stays put through
// both camera moves, including the dolly back from the time capsule.
function seconds(scene){
 const watch=new T.Group(),needle=new T.Group()
 watch.position.copy(vec(.363,-.046,.0499))
 watch.rotation.set(1.185-Math.PI/2,.153,0,'YXZ')
 scene.add(watch);watch.add(needle)
 needle.position.z=.01037
 const red=new T.MeshBasicMaterial({color:new T.Color(.62,.115,.057)})
 const line=new T.Mesh(new T.BoxGeometry(.000445,.04,.00012),red)
 line.position.y=.012;needle.add(line)
 const end=new T.Mesh(new T.RingGeometry(.0011,.00147,22),red)
 end.position.y=-.009;needle.add(end)
 const rivet=new T.Mesh(new T.CircleGeometry(.00145,22),new T.MeshBasicMaterial({color:new T.Color(.81,.634,.271)}))
 rivet.position.z=.0001;needle.add(rivet)
 return (t,sweep)=>{
  const p=t*2,half=Math.floor(p)+ease((p%1)/.24)
  needle.rotation.z=-(.69+Math.PI*(half/60+2*sweep))
 }
}

export function hours(renderer,lite){
 return mount('hours',renderer,({scene,by})=>{
  const cam=new T.PerspectiveCamera(46,1,.012,3),film=lens(renderer,scene,cam,lite)
  const tick=seconds(scene),flowers=pivot(by.flowers,.196,.096,.115)
  const dust=motes(scene,[-.2,-.165,.003,.81,.43,.275],96,[1,.808,.536],.83)
  const focus=pick(cam,[by.optics,by.rangefinder,by.strap,by.spools])
  const watch=pick(cam,[by.hunter,by.ledger,by.links,by.capsule])
  for(const [key,v] of Object.entries({optics:.075,rangefinder:.038,hunter:.07,links:.105,cobalt:.036}))
   by[key].material.uniforms.shine.value=v
  let hit=focus
  function draw({index,entry=1,exit=0,opened=0,x=0,y=0,t=0,read=-1,slide=null,still}){
   const first=index===5
   hit=first?focus:watch
   const ar=innerWidth/innerHeight,port=ar<.88,broad=Math.min(1.33,ar/1.73)
   const slideT=slide===null?0:ease(slide)
   const k=first?slideT:1-slideT,arc=Math.sin(Math.PI*k)
   const lift=ease(opened),approach=1-ease(entry)
   const turn=slide===null?exit:0
   const correction=port?Math.min(1,ar/.445):1/Math.max(1,broad)
   const start=[-.084,-.442,.149,port?.003:.016,-.032,.046,port?32.8:45.5]
   const end=[.452,-.388,.133,port?.363:.354,-.046,.056,port?41.2:47]
   const a=start.map((v,i)=>blend(v,end[i],k))
   a[0]+=.025*x+.0029*Math.sin(.514*t)+.048*lift-.071*approach+.038*turn
   a[1]+=.036*lift-.076*arc-.037*approach+.033*turn
   a[2]+=.012*y+.0036*Math.sin(.72*t)+.043*arc+.039*approach+.01*lift
   a[3]+=.0056*x+(port?.008:first?.047:.064)*lift-.009*arc
   a[4]+=.042*arc
   a[5]+=.039*arc+.008*approach-(port?.02:.004)*lift
   a[6]=(a[6]-arc*(port?7.1:6.1)-4.5*approach+2.2*turn)*correction
   pov(cam,...a,port?.958:1.21)
   tick(t,first?0:lift)
   flowers.rotation.z=.013*Math.sin(.962*t)
   const shutter=still||!first||read<0?0:Math.exp(-(((read-.21)/.072)**2))
   film.grade.set(1+.54*shutter,1+.487*shutter,1+.43*shutter)
   by.optics.material.uniforms.flash.value.setScalar(1.84*shutter)
   dust.update(t*.46,.83)
   film.render([.011+.352*k,-.049+.115*arc,.045+.073*arc+.007*k],.0128+.008*lift)
  }
  return {draw,hit:(...args)=>hit(...args),dispose(){film.dispose()}}
 })
}
