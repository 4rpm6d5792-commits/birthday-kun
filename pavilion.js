import * as T from './vendor/three.module.js'
import {mount,pov,pivot,blend as mix,ease,smooth,clamp} from './spatial.js'
import {inlet} from './inlet.js'
import {motes,glow} from './air.js'

// v04 pavilion. Coordinates retained in metres: the river is at zero and the
// souvenir print is on the rail, 2.12 m above the surface.
export function pavilion(renderer,lite){
 return mount('quay',renderer,({scene,by,details})=>{
  const cam=new T.PerspectiveCamera(40,1,.029,672)
  const boat=pivot(by.skiff,-9.67,32,-1.91)
  const lake=inlet(renderer,by.town,boat)
  const lamp=pivot(by.lamp,-1.12,.22,3.77)
  const halo=glow(scene,[-1.12,-.01,3.115],1.38,[1,.379,.096])
  lamp.attach(halo)
  const air=motes(scene,[-2.3,-1.3,1.55,4.33,3.65,2.87],lite?29:76,[1,.638,.286],.0079)
  by.print.material.uniforms.tone.value.set(.95,.916,.863)
  const rail=by.handrail.material
  rail.uniforms.detail={value:details.contact}
  rail.uniforms.shine.value=.037
  rail.fragmentShader='uniform sampler2D detail;\n'+rail.fragmentShader.replace('c+=flash*',`
   vec3 v=localP-vec3(.426,2.52,.49);
   float h=dot(v,vec3(0.,-.634,-.7734));
   vec2 close=vec2(v.x,.0)+vec2(.0,.634*v.z+.7734*v.y);
   vec2 place=close*vec2(.6578947,1.3466)/max(.001,h)+.5;
   float mask=smoothstep(.0,.133,min(min(place.x,place.y),min(1.-place.x,1.-place.y)));
   c=mix(c,texture2D(detail,place).rgb,mask*step(.2,h)*step(1.97,localP.y));
   c+=flash*`)
  by.town.material.fragmentShader=by.town.material.fragmentShader.replace('gl_FragColor=vec4(c,1.);',`
   float mist=smoothstep(45.,207.,-P.z);
   float glow=smoothstep(.29,.95,max(c.r,c.g));
   c=mix(c,vec3(.136,.172,.258)+flash*.11,mist*.407*(1.-glow));
   c+=vec3(.072,.036,.007)*glow;
   gl_FragColor=vec4(c,1.);`)
  const ray=new T.Raycaster(),uv=new T.Vector2()
  let now=0,boatTime=-20,bellTime=-20
  function hit(x,y){
   uv.set(2*x/innerWidth-1,1-2*y/innerHeight)
   ray.setFromCamera(uv,cam)
   const touch=ray.intersectObjects([by.skiff,by.lamp],false)[0]
   if(!touch)return false
   if(touch.object===by.lamp)bellTime=now
   else boatTime=now
   return 'respond'
  }
  function draw({t,x,y,entry,opened,ending,packets}){
   now=t
   const aspect=innerWidth/innerHeight,m=smooth((1.34-aspect)/.74),ratio=mix(1.24,.94,m)
   const k=ease(entry),sky=smooth(opened),end=ease(ending)
   const lens=mix(21.8,20.4,m)+.64*sky-.75*(1-k)
   const sway=(.102*x+.013*Math.sin(.52*t))*(1-end)
   const x0=mix(-.08,.04,k)+sway
   const y0=mix(-3.26,-2.86+.34*m,k)+sky*(1.62+.72*m)
   const z0=mix(2.55,2.625,k)+.059*sky+.052*y+.006*Math.sin(.79*t)
   const h=36/lens/Math.max(aspect,ratio)
   const px=mix(x0,mix(.424,.437,m),end)+.074*Math.sin(end*Math.PI)
   const py=mix(y0,mix(-.46,-.34,m),end)
   const pz=mix(z0,mix(2.446,2.403,m),end)+.089*Math.sin(end*Math.PI)
   const pitch=mix(Math.atan(mix(.086,.166*h,sky)-.048*y),Math.atan2(2.118-pz,-py),ease((ending-.052)/.91))
   const yaw=mix(-.053*sway+.021*(1-k),Math.atan2(mix(.486,.414,m)-px,-py),end)
   pov(cam,px,py,pz,px+Math.tan(yaw),py+1,pz+Math.tan(pitch),mix(lens,39,end),ratio)
   const drift=t-boatTime,ring=t-bellTime
   boat.scale.setScalar(.774)
   boat.position.set(mix(-10.36,-5.28,m)+.15*Math.sin(t*.38)+3.14*Math.sin(Math.min(Math.PI,.555*drift)),.038*Math.sin(t*1.77),-32.5)
   boat.rotation.set(.019*Math.sin(t*1.12),.038*Math.sin(t*.333),.011*Math.sin(t*1.35))
   by.skiff.material.uniforms.tone.value.setScalar(1.037+.038*Math.sin(t*2.29)+.19*Math.exp(-drift))
   const flash=lake.update(t,packets,lens,ratio)
   for(const key of ['handrail','porch','bamboo','skiff','print'])by[key].material.uniforms.flash.value.copy(flash).multiplyScalar(.39)
   lamp.position.x=-1.12+.296*m+.215*sky*(1-m)
   lamp.rotation.z=.243*Math.exp(-ring*.78)*Math.sin(5.32*ring)+.022*Math.sin(t*1.66)
   lamp.rotation.x=.007*Math.sin(t*1.178)
   const f=.945+.026*Math.sin(t*3.84)+.35*Math.exp(-ring)
   by.lamp.material.uniforms.tone.value.setScalar(f)
   halo.material.uniforms.opacity.value=f*.271
   by.bamboo.position.x=.011*Math.sin(t*.924)
   air.update(t,.97)
   lake.draw(cam,scene)
  }
  return {draw,hit,action(){boatTime=now;return 'chimes'},dispose:lake.dispose}
 },['contact'])
}
