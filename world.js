import {hours} from './hours.js'
import {morn} from './morn.js'
import {orchard} from './orchard.js'
import {nocturne} from './nocturne.js'
import {pavilion} from './pavilion.js'
import {sets} from './sets.js'
import {salon} from './salon.js'
import * as T from './vendor/three.module.js'

export function create(lite){
 const ios=/iP(hone|od|ad)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 const renderer=new T.WebGLRenderer({alpha:true,antialias:!lite,powerPreference:ios?'default':lite?'low-power':'high-performance'})
 renderer.mobile=lite
 const canvas=renderer.domElement,stage=document.getElementById('scene'),body=document.body
 stage.append(canvas)
 let active=true,dirty=true,last=-100,previous=0,visible=false,reveal=-1,lastPhase
 const lowMem=(navigator.deviceMemory||8)<=4
 const limit=ios?1.55:lite?(lowMem?1.15:1.55):2.0
 const budget=ios?900000:lite?(lowMem?680000:960000):3686400
 let photoMode=false
 function size(){
  const cap=photoMode?2.35:limit
  const pixels=photoMode?1750000:budget
  renderer.setDrawingBufferSize(innerWidth,innerHeight,Math.min(devicePixelRatio,cap,Math.sqrt(pixels/(innerWidth*innerHeight))))
  dirty=true
 }
 size()
 addEventListener('resize',size)
 function clearStatus(){
  delete body.dataset.set
  delete body.dataset.salon
  visible=false;reveal=-1
  window.dispatchEvent(new Event('scenefallback'))
 }
 canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();active=false;canvas.hidden=true;clearStatus()
  retain(0);previous=0
 })
 canvas.addEventListener('webglcontextrestored',()=>{
  active=dirty=true;canvas.hidden=false;canvas.style.opacity=0
 })
 const places=sets(renderer,new T.TextureLoader(),lite)
 let gallery,prevX,prevY
 const stageId=i=>i===2?1:i===6?5:i
 const productions={1:morn,5:hours,11:orchard,12:nocturne,13:pavilion},live=new Map()
 function prepare(i){
  if(!active)return
  i=stageId(i)
  if(productions[i]){
   if(!live.has(i))live.set(i,productions[i](renderer,lite))
   return live.get(i).ready
  }
  if(i===7||i===8){
   gallery??=salon(renderer,window.galleryPhotos,()=>dirty=true)
   return gallery.prepare(i===8)
  }
  if(i>=1&&i<=13)places.prepare(i)
 }
 // Only the joined shots share resources. An unfinished older set can be cancelled.
 function retain(i){
  for(const [n,room] of live)if(stageId(i)!==n){room.dispose();live.delete(n)}
  if(gallery&&i!==7&&i!==8){gallery.dispose();gallery=null}
  places.retain(i)
 }
 function draw(i,z,x,y,t,alpha,phase,step,q,frame){
  if(!active)return false
  if(canvas.parentNode!==stage)stage.append(canvas)
  // Keep the higher density throughout the gallery, without reallocating at every frame.
  const detail=lite&&!lowMem&&devicePixelRatio>limit&&(i===7||i===11)
  if(detail!==photoMode){photoMode=detail;size()}
  const changed=i!==previous
  if(changed){
   const linked=stageId(previous)===stageId(i)||[7,8].includes(i)&&[7,8].includes(previous)
   if(!linked)clearStatus()
   previous=i;dirty=true
  }
  if(alpha<.001){canvas.style.opacity=0;return false}
  const turn=phase!==lastPhase
  lastPhase=phase
  const resting=phase==='read'&&frame.read>2.7&&![8,11,12,13].includes(i)
  const quiet=phase==='stop'&&i!==1||phase==='walk'||phase==='read'&&i===11&&!frame.present?.moving
  if(lite&&phase==='read'&&frame.read>2.12&&![8,11,13].includes(i)&&!dirty&&!turn&&visible&&reveal<0&&alpha===1)return true
  const gap=resting?(lite?180:120):quiet?(lite?48:32):0
  if(!dirty&&!turn&&visible&&frame.clock-last<gap&&x===prevX&&y===prevY&&alpha===1&&reveal<0)return true
  prevX=x;prevY=y
  last=frame.clock
  let ok=false
  if(productions[stageId(i)]){
   prepare(i)
   ok=live.get(stageId(i)).draw({...frame,index:i,t:t*.001,phase,x,y})
   if(ok&&body.dataset.set!==String(i))body.dataset.set=i
  }else if(i===7||i===8){
   prepare(i)
   ok=gallery.draw(step,q,x,y,phase,dirty,t,i===8,frame)
   const status=ok?'ready':'fallback'
   if(body.dataset.salon!==status)body.dataset.salon=status
  }else ok=places.draw(i,x,y,t,phase)
  dirty=false
  if(!ok){canvas.style.opacity=0;visible=false;return false}
  if(!visible){
   visible=true
   reveal=frame.still||phase==='intro'||alpha<.1?-1:frame.clock
  }
  if(reveal>=0){
   const p=Math.min(1,(frame.clock-reveal)/460)
   alpha*=p*p*(3-2*p)
   if(p>=1)reveal=-1
  }
  if(canvas.style.opacity!==String(alpha))canvas.style.opacity=alpha
  return true
 }
 const ray=new T.Raycaster(),pointer=new T.Vector2()
 function hit(x,y){
  if(!active||!visible)return false
  if(live.has(stageId(previous)))return live.get(stageId(previous)).hit(x,y)
  if(!gallery||previous!==7&&previous!==8)return false
  pointer.set(2*x/innerWidth-1,1-2*y/innerHeight)
  ray.setFromCamera(pointer,gallery.eye);return gallery.hit(ray,previous===8)
 }
 return {prepare,retain,draw,hit,hasHours:()=>active&&live.get(5)?.loaded,hasMorning:()=>active&&live.get(1)?.loaded,hasGallery:()=>active&&gallery?.loaded,bounds:places.bounds}
}

