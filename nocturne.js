import * as T from './vendor/three.module.js'
import {mount,pov,pivot,vec,blend,smooth,ease} from './spatial.js'
import {unfold,moveCamera} from './correspondence.js'
import {motes,glow} from './air.js'
import {lens,pick} from './lens.js'

export function nocturne(renderer,lite){
 return mount('nocturne',renderer,({scene,by})=>{
  const cam=new T.PerspectiveCamera(48,1,.019,6)
  const film=lens(renderer,scene,cam,lite)
  const reveal=unfold(by),dust=motes(scene,[-.58,-.11,.079,1.1,.42,.33],91,[1,.647,.338],1.17)
  const flame=pivot(by.flame,-.208,.01,.226)
  const halo=glow(scene,[-.204,-.001,.237],.198,[1,.426,.116],.57)
  glow(scene,[-.206,-.003,.237],.068,[1,.653,.257],.474)
  const ink=by.ink.material.uniforms,bronze=by.brass.material.uniforms
  ink.glint.value=.076;bronze.shine.value=.114
  by.wax.material.uniforms.shine.value=.094
  by.pen.material.uniforms.shine.value=.173
  by.candle.material.uniforms.tone.value.set(1.28,1.12,1.06)
  const lit=['desk','ribbon','flap','sleeve','pocket','wax','stamp','brass','candle','bouquet','ewer','window','petals','ink','pen','volumes']
  const entry=[.195,-.735,.322,-.028,.021,.092,30.2]
  const stop=[.128,-.649,.354,-.011,.019,.08,32.2]
  const close=[-.036,-.522,.402,-.069,-.007,.083,31.4]
  function draw({entry:k,opened,exit=0,x,y,t}){
   const p=ease(k),a=opened
   const phone=innerHeight>innerWidth*1.27
   const pull=reveal(a)
   const hold=a>.795
   by.note.visible=!hold
   const c=moveCamera(entry,stop,close,p,ease(a*.921))
   c[0]+=x*.037+.007*Math.sin(t*.434)+exit*.064
   c[2]+=y*.019+.004*Math.sin(t*.543)+exit*.034
   c[3]+=x*.008+(phone?-.021*(1-a):0)
   c[5]+=y*.006
   c[6]-=phone?2.4:Math.max(0,(innerWidth/innerHeight-1.72)*10.8)
   pov(cam,...c,phone?.94:1.2)
   const f=.47*Math.sin(7.49*t)+.24*Math.cos(15.33*t)+.24*Math.sin(3.689*t)
   const flicker=f*.54+.36*Math.cos(t*2.491)*Math.cos(t*4.742)
   flame.rotation.z=f*.146;flame.scale.y=1+.122*flicker
   halo.material.uniforms.opacity.value=.54+.116*f
   for(const key of lit)by[key].material.uniforms.flash.value.set(.079*flicker,.051*flicker,.029*flicker)
   by.screen.rotation.y=.01*Math.sin(t*.81);by.bouquet.rotation.y=.005*Math.sin(t*.824)
   dust.update(t*.77,.89)
   film.render([-.208*(1-p),.01-p*.067,.225*(1-p)+.005+pull*.134],.0096+.0048*a)
  }
  return {draw,dispose:film.dispose,hit:pick(cam,[by.pocket,by.flap,by.sleeve,by.wax,by.pen,by.stamp])}
 })
}
