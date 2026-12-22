import * as T from './vendor/three.module.js'
import {motes,glow} from './air.js'
import {loadSet,blend,smooth,ease,pivot,pov} from './spatial.js'

const bay=3.96,end=bay*4+3.8
const {sin,cos,PI,atan2}=Math
// Continuous eye-level path. Each stop is also the exact start of the next turn.
export function pose(segment,t){
 const v=smooth(t),hump=sin(PI*v)
 let x,y,z,theta,pitch,opening=0
 if(segment===0){
  x=blend(-.42,-.215,v)-.19*hump
  y=blend(-4.01,0,v)
  z=blend(1.58,1.754,v)
  theta=blend(.102,PI*.5,smooth((t-.19)/.81))
  pitch=blend(.031,0,v)
 }else if(segment<5){
  x=-.215-(.44+.11*sin(segment*2))*hump
  y=(segment-1+v)*bay
  z=1.754-.115*hump
  const lead=smooth(t/(.533+.021*sin(segment*2)))
  theta=PI*.5-atan2((lead-v)*bay,2.09-x)
  pitch=.016*hump
 }else{
  opening=ease((t-.325)/.406)
  x=blend(-.215,0,v)-.13*hump
  y=bay*4+4.08*smooth((t-.085)/.915)
  z=1.754-.092*v-.055*hump
  theta=PI*.5*(1-ease(t/.453))
  pitch=.015*hump
 }
 z+=.012*hump*sin(6*PI*v)
 return {x,y,z,theta,pitch,opening,lens:23.5+(segment?0:.8)*(1-v)}
}
export function salon(renderer,photos,refresh){
 const eye=new T.PerspectiveCamera(48,1,.045,60)
 let stage,last,hinges,frames,dead,dust,halo,terrace,rings,star,building,shore
 const room=new T.Scene(),controller=new AbortController()
 room.background=new T.Color(0x281d1b)
 const center=[.112,end+1.802,1.534]
 let turn=0,spin=0
 const picked=ev=>{
  const card=ev.target.closest('#p08 .blessing-card,#p08-surprise')
  if(card)turn+=PI*.67
 }
 document.addEventListener('click',picked)
 function prepare(lake){
  if(lake){
   shore??=loadSet('terrace9',renderer,[],[],controller.signal).then(set=>{
    if(dead){set.dispose();return}
    const {by,scene}=set
    rings=pivot(by.orbit,...center)
    star=pivot(by.aster,...center)
    by.landing.material.uniforms.shine.value=.137
    by.orbit.material.uniforms.shine.value=.185
    by.outer.material.defines.WATER=1
    by.outer.material.uniforms.tide={value:0}
    halo=glow(scene,[center[0],center[1]-.105,center[2]],.884,[1,.528,.16])
    room.add(scene)
    scene.visible=false
    terrace=set;refresh()
   }).catch(e=>{if(!dead)console.warn('Terrace fallback',e.message)})
   return shore
  }
  building??=loadSet('gallery8',renderer,photos,[],controller.signal).then(set=>{
  if(dead){set.dispose();return}
  const {by,scene}=set
  for(const obj of Object.values(by))obj.material.defines.WINDOW_BEAM=1
  dust=motes(scene,[-1.9,-3.9,.14,3.95,22.6,3.35],1300)
  dust.dust.material.defines.WINDOW_BEAM=1
  scene.background=new T.Color(0x302419)
  frames=photos.map((_,i)=>{
   const m=by['photo'+i].material.uniforms
   m.along.value.multiplyScalar(-1)
   m.tone.value.set(.96,.94,.915)
   m.glint.value=.1
   by['photo'+i].material.defines.PRINT=1
   return by['photo'+i]
  })
  for(const key of ['left','right','exit','east','floor']){
   by[key].material.uniforms.shine.value=key==='floor'?.325:key==='east'?.03:.133
  }
  function shade(key,r,g,b,shine=0){
   const uniforms=by[key].material.uniforms
   uniforms.edge.value.set(r,g,b)
   uniforms.shine.value=shine
  }
  for(let j=0;j<5;j++)shade('frame'+j,.237,.153,.102,.055)
  for(let j=0;j<6;j++)shade('arch'+j,.593,.513,.425,.016)
  shade('ceiling',.667,.58,.477)
  shade('east',.6,.52,.418)
  shade('sconce',.47,.289,.118,.21)
  shade('west',.38,.34,.273)
  for(const n of ['left','right','exit'])shade(n,.241,.112,.043,.17)
  for(const n of ['gripL','gripR'])shade(n,.633,.379,.138,.23)
  hinges=[pivot(by.left,-1.02,end,0),pivot(by.right,1.02,end,0)]
  for(const [i,key] of ['gripL','gripR'].entries()){
   hinges[i].add(by[key])
   by[key].position.sub(hinges[i].position)
  }
  room.add(scene)
  stage=set;refresh()
  // Load this only after the hall has appeared. Its data is independent of the prints.
  if(!navigator.connection?.saveData)setTimeout(()=>{if(!dead)prepare(true)},620)
 }).catch(e=>{if(!dead)console.warn('Gallery fallback',e.message)})
 return building
 }
 function draw(step,q,dx,dy,phase,dirty,time=0,lake=false,f){
  if(lake?!terrace:!stage)return false
  const moving=phase==='walking',exit=lake||phase==='leaving'
  const seg=exit?5:Math.min(4,step)
  const u=lake?1:moving||exit?q:phase==='walk'||phase==='read'||phase==='loading'&&step===5?1:0
  const key=[seg,u,dx,dy,innerWidth,innerHeight,Math.floor(time/42)].join('/')
  if(!exit&&last===key&&!dirty)return true
  last=key
  const p=pose(seg,u)
  const reach=exit?.19:.32
  const tall=innerWidth/innerHeight<.86,near=ease((u-.43)/.57)*(exit?1:0)
  const pull=lake?ease(f.opened):0
  const drift=time?.012*sin(time*.00059)*near:0
  const x=p.x-dx*reach*cos(p.theta)+(tall?.064:0)*near+drift+pull*(tall?-.009:.163)
  const y=p.y+dx*reach*sin(p.theta)+(tall?-.087:-.016)*pull
  const z=p.z+dy*.075-.084*near+pull*.038
  const a=p.theta-dx*(exit?.164:.36)+drift*.39+pull*(tall?.024:.219)
  const tilt=p.pitch+dy*.22-.031*near-pull*(tall?.396:.017)
  pov(eye,x,y,z,x+sin(a),y+cos(a),z+tilt,p.lens+near*(tall?1.6:0)-(innerWidth/innerHeight>2.08?1.65:0)*near)
  if(stage){
   stage.scene.visible=!lake
   if(!lake){
    hinges[0].rotation.y=p.opening*1.44
    hinges[1].rotation.y=-p.opening*1.44
    for(const name of ['east','west','garden','ceiling'])stage.by[name].visible=y<18.12||a>.16
    for(const leaf of [stage.by.left,stage.by.right]){
     const g=p.opening
     leaf.material.uniforms.tone.value.set(1-.29*g,1-.22*g,1-.06*g)
     leaf.material.uniforms.flash.value.set(.13*g,.133*g,.26*g)
    }
    dust.update(time*.001,1.1-p.opening)
    dust.dust.visible=p.opening<.98
   }
  }
  if(terrace){
   terrace.scene.visible=p.opening>.001
   if(terrace.scene.visible){
    const {by}=terrace
    const t=time*.001
    spin=f.still?turn:spin+(turn-spin)*(1-Math.exp(-f.dt/430))
    rings.rotation.y=t*.061+pull*1.09+spin
    star.rotation.z=.154*sin(t*.495)+pull*.736+spin*.25
    by.outer.material.uniforms.tide.value=t
    const light=.916+.041*sin(2.43*t)+.045*sin(.98*t)
    halo.material.uniforms.opacity.value=(.392+.29*pull+.21*Math.min(1,turn-spin))*light
    by.aster.material.uniforms.tone.value.setScalar(light)
    by.terrace.material.uniforms.flash.value.set(.09*light,.036*light,.007*light)
   }
  }
  renderer.render(room,eye)
  return true
 }
 return {draw,eye,prepare,get loaded(){return !!stage&&!!terrace},
  dispose(){dead=true;controller.abort();document.removeEventListener('click',picked);stage?.dispose();terrace?.dispose()},
  hit:(ray,lake)=>lake?!!terrace&&ray.intersectObjects([terrace.by.landing,terrace.by.aster,terrace.by.orbit],false).length>0:!!stage&&ray.intersectObjects(frames,false).length>0}
}
