import * as T from './vendor/three.module.js'
import {mount,pov,pivot,vec,blend,smooth,ease} from './spatial.js'
import {unfold,pageLift} from './correspondence.js'
import {motes} from './air.js'
import {lens,pick} from './lens.js'

// The transmissive part samples a fresh view of the desk without the ticket.
// Keep the Cycles facets and the lettering independent of what is behind them.
function crystal(renderer,scene,cam,token,engraving,lite){
 const target=new T.WebGLRenderTarget(2,2,{minFilter:T.LinearFilter})
 const size=new T.Vector2(),m=token.material
 m.uniforms.inscription={value:engraving}
 m.uniforms.deskView={value:target.texture}
 m.uniforms.viewSize={value:size}
 m.fragmentShader='uniform sampler2D inscription,deskView; uniform vec2 viewSize;\n'+m.fragmentShader.replace(
  'gl_FragColor=vec4(c,1.);',
  `vec2 printUV=(localP.xy-vec2(.464,.062))/vec2(.24,.12567)+.5;
   vec4 gold=texture2D(inscription,printUV);
   vec3 r=reflect(-V,N);
   vec3 ray=(viewMatrix*vec4(refract(-V,N,.66),0.)).xyz;
   vec2 q=gl_FragCoord.xy/viewSize;
   float face=smoothstep(.92,.997,abs(normalize(cross(dFdx(localP),dFdy(localP))).z));
   vec3 glass=texture2D(deskView,q+ray.xy*.032).rgb;
   glass*=mix(vec3(.565,.491,.379),vec3(.935,.945,.919),smoothstep(.21,.61,printUV.y));
   float reflection=pow(max(0.,dot(r,normalize(vec3(-.39,.52,.79)))),32.);
   glass+=vec3(1.,.845,.59)*(.026+.187*reflection+.193*grazing);
   c=mix(c,glass,.94*face);
   c=mix(c,gold.rgb*(1.06+.13*reflection),gold.a*face);
   gl_FragColor=vec4(c,1.);`)
 let tick=0,primed=false
 return {render(){
  if(lite&&primed&&++tick%3!==0)return
  primed=true
  renderer.getDrawingBufferSize(size)
  const factor=lite?.24:.46
  target.setSize(Math.max(1,Math.round(size.x*factor)),Math.max(1,Math.round(size.y*factor)))
  const old=renderer.getRenderTarget()
  token.visible=false
  renderer.setRenderTarget(target)
  renderer.render(scene,cam)
  renderer.setRenderTarget(old)
  token.visible=true
 },dispose:()=>target.dispose()}
}

export function morn(renderer,lite){
 return mount('morn',renderer,({scene,by,details})=>{
  const cam=new T.PerspectiveCamera(46,1,.015,6),film=lens(renderer,scene,cam,lite)
  const glass=crystal(renderer,scene,cam,by.token,details.engraving,lite)
  const unwrap=unfold(by,0,-.056,.00013,.151)
  const projectSheet=pageLift(by.note,cam)
  const dust=motes(scene,[-.279,-.125,.031,1.09,.39,.38],lite?48:143,[1,.87,.64],1.12)
  const pass=pivot(by.token,.464,-.061,.062)
  const sample=pivot(by.daisies,.184,.098,.139)
  const hitPaper=pick(cam,[by.sleeve,by.pocket,by.wax,by.flap])
  const hitPass=pick(cam,[by.token,by.chart,by.compass])
  const wax=vec(Math.sin(.151)*.011,-.056-Math.cos(.151)*.011,.00433),pointer=new T.Vector3()
  let hit=hitPaper
  by.pen.material.uniforms.shine.value=.116
  by.glass.material.uniforms.glint.value=.13
  by.wax.material.uniforms.shine.value=.089
  by.token.material.uniforms.shine.value=.26
  by.compass.material.uniforms.shine.value=.148
  function draw({index=1,intro=1,seal,paper,slide=null,entry=1,x=0,y=0,t=0,opened=0,exit=0}){
   const ar=innerWidth/innerHeight,phone=ar<=.8
   const letter=index===1
   hit=letter?hitPaper:hitPass
   const travel=slide===null?0:ease((slide-.036)/.964)
   const k=letter?travel:1-travel
   const reveal=letter?unwrap(opened):unwrap(0)
   const lift=letter?0:ease(opened)
   by.note.visible=!letter||opened<.713
   film.grade.setScalar(1-.19*ease((opened-.56)/.44))
   const g=ease(intro),hr=Math.max(ar,phone?.97:1.16)
   const width=phone?Math.min(1.45*ar,1.23):Math.min(innerHeight<=510?2.97:2.66,3.48*ar)
   const from=[-.131,-.285,.434,-.135,-.139,.0108,(phone?51.42:22.36)*width/hr]
   const near=[.117,-.575,.28,.005,-.039,.073,30.9]
   const far=[.381,-.446,.153,.47,-.061,.0585,36.8]
   const arc=Math.sin(Math.PI*k)
   const a=near.map((v,i)=>blend(v,far[i],k))
   a[0]-=.079*arc+.093*reveal+.044*(1-entry)
   a[1]-=.048*arc-.069*reveal+.069*(1-entry)
   a[2]+=.039*arc+.104*reveal+.075*lift
   a[3]-=.018*arc+.003*reveal
   a[5]+=.019*arc+.064*lift+.026*reveal
   a[6]-=phone?6.2+2.7*k:Math.max(0,ar-1.8)*10
   a[6]-=3.25*arc+2.63*lift
   const c=from.map((v,i)=>blend(v,a[i],g))
   c[0]+=g*(.044*x+.006*Math.sin(.46*t))
   c[2]+=g*(.019*y+.003*Math.sin(.61*t))
   c[3]+=g*.009*x
   pov(cam,...c,hr)
   pass.position.copy(vec(.464,-.061-.034*lift,.062+.068*lift))
   pass.rotation.set(-.164*lift,-.064*lift+.086*lift*Math.sin(.75*t),.042*lift)
   by.linen0.rotation.x=.018*Math.sin(.847*t)
   by.linen2.rotation.x=-.021*Math.cos(t*.703)
   sample.rotation.z=.012*Math.sin(.926*t)
   dust.update(t*.65,.84)
   by.token.visible=k>.016
   if(by.token.visible)glass.render()
   film.render([.464*k,-.056-.005*k-.034*lift,.006+.056*k+.068*lift+.088*reveal],.0083+.0063*reveal)
   if(letter&&paper?.rect&&opened>.643&&opened<1)paper.pose=projectSheet(paper.rect,ease((opened-.681)/.319))
   if(letter&&seal){
    pointer.copy(wax).project(cam)
    seal.x=innerWidth*(.5+.5*pointer.x)
    seal.y=innerHeight*(.5-.5*pointer.y)
   }
  }
  return {draw,hit:(...args)=>hit(...args),dispose(){glass.dispose();film.dispose()}}
 },['engraving'])
}
