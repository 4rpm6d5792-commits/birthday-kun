import * as T from './vendor/three.module.js'
import {fireworks} from './fireworks.js'

const noise=`
 float hash(vec2 p){
  vec3 n=fract(p.xyx*vec3(.1031,.103,.0973));
  n+=dot(n,n.yzx+33.33);
  return fract((n.x+n.y)*n.z);
 }
 float noise2(vec2 p){
  vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
 }`
const worldPosition=`
 varying vec3 world;
 void main(){
  world=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`
const night=`
 uniform float t;uniform vec3 flash;
 varying vec3 world;
 ${noise}
 void main(){
  vec3 ray=normalize(world-cameraPosition);
  float h=max(0.,ray.y);
  vec2 st=ray.xy;
  vec3 c=mix(vec3(.144,.196,.303),vec3(.026,.043,.127),smoothstep(0.,.28,h));
  c=mix(c,vec3(.011,.015,.066),smoothstep(.24,.72,h));
  float halo=exp(-9.*distance(st,vec2(.283,.073)));
  c+=halo*vec3(.225,.074,.036);
  vec2 wind=st*vec2(4.4,14.1)-vec2(.026*t,.0);
  float mist=noise2(wind)+.53*noise2(wind*2.31)+.28*noise2(wind*5.9)+.074*noise2(wind*13.4);
  float cloud=smoothstep(.736,1.72,mist);
  c+=cloud*(vec3(.038,.028,.062)+flash*.149)*(1.-smoothstep(.09,.5,h));
  vec2 q=st*157.;
  float seed=hash(floor(q));
  float a=distance(fract(q),vec2(.5));
  c+=vec3(.59,.678,.845)*step(.984,seed)*(1.-cloud)*smoothstep(.063,.38,h)
    *(.32+.175*sin(seed*1113.+t*.979))*exp(-a*a*(79.+seed*153.));
  c+=flash*(.043+.049*cloud);
  c+=(hash(gl_FragCoord.xy)-.5)/226.;
  gl_FragColor=vec4(c,1.);
 }`
const river=`
 uniform sampler2D mirror;
 uniform vec2 viewport;
 uniform float t;uniform vec3 flash;
 varying vec3 world;
 ${noise}
 void main(){
  vec2 p=world.xz*vec2(.81,2.96);
  float d=distance(world,cameraPosition);
  float a=t*.678;
  vec2 uv=gl_FragCoord.xy/viewport;
  uv.y=.5+(.5-uv.y)*.683;
  float longWave=noise2(p*.51+vec2(a*.19,a*.23));
  float small=noise2(p*2.41+vec2(a*.86,-a));
  float ripple=noise2(p*vec2(5.93,6.36)+vec2(a*.42,a*1.47));
  float fine=noise2(p*12.96+vec2(-a*.72,a*1.58));
  float crease=.66*small+.45*ripple+.44*fine-.775;
  float s=clamp(26./d,.41,1.33);
  float uShift=(.63*small+.31*longWave-.47)*s*.032;
  float vShift=(crease*.102+(longWave-.5)*.026)*s;
  vec2 off=vec2(uShift,vShift);
  vec3 glow=vec3(0.);
  for(int i=0;i<5;i++){
   float j=(float(i)-2.)*.453;
   vec2 at=uv+off+vec2(.0018*j,.021*s*(crease+.47)*j);
   glow+=texture2D(mirror,clamp(at,.002,.998)).rgb;
  }
  glow*=.2;
  vec3 reflection=texture2D(mirror,clamp(uv+off,.002,.998)).rgb;
  vec3 c=mix(glow,reflection,.174+.282*smoothstep(.38,.99,fine));
  c*=vec3(.997,.937,1.)*(.981+.475*(ripple-.5));
  float lobe=.093+.13*ripple+.059*longWave;
  vec2 farRay=uv+vec2(1.63*uShift,vShift-lobe);
  vec3 glints=texture2D(mirror,clamp(farRay,.002,.998),.862).rgb;
  float strength=smoothstep(.098,.341,glints.r+glints.g);
  c+=glints*strength*(.47+.95*fine)*smoothstep(.0,.22,1.-uv.y*2.);
  c+=vec3(.012,.022,.054)+(.009+.036*flash)*smoothstep(.18,.8,longWave);
  c+=vec3(.024,.036,.058)*smoothstep(.54,.785,crease);
  c*=1.-.185*smoothstep(.086,.41,abs(uv.x-.5));
  c+=(hash(gl_FragCoord.xy)-.5)*.009;
  gl_FragColor=vec4(c,1.);
 }`
export function inlet(renderer,city,boat){
 const far=new T.Scene(),water=new T.Scene(),eye=new T.PerspectiveCamera()
 const reflection=new T.WebGLRenderTarget(1,1,{depthBuffer:true})
 const viewport=new T.Vector2(),flash=new T.Vector3()
 const uniforms={t:{},mirror:{value:reflection.texture},viewport:{value:viewport},flash:{value:flash}}
 const sky=new T.Mesh(new T.SphereGeometry(495,36,24),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms,vertexShader:worldPosition,fragmentShader:night
 }))
 sky.renderOrder=-3;far.add(sky,city,boat)
 const lake=new T.Mesh(new T.PlaneGeometry(280,122),new T.ShaderMaterial({
  uniforms,vertexShader:worldPosition,fragmentShader:river
 }))
 lake.rotation.x=-Math.PI/2
 lake.position.set(0,0,-59.89)
 water.add(lake)
 const flares=fireworks(far,renderer.mobile)
 function update(t,packets,lens,ratio,centre=0){
  renderer.getDrawingBufferSize(viewport)
  const a=viewport.x/viewport.y,h=88*36/lens/Math.max(a,ratio)
  uniforms.t.value=t
  flash.copy(flares(packets,h,h*a,viewport.y,centre))
  city.material.uniforms.flash.value.copy(flash).multiplyScalar(.25)
  return flash
 }
 const forward=new T.Vector3()
 function draw(camera,foreground){
  const old=renderer.autoClear,target=renderer.getRenderTarget()
  renderer.autoClear=false
  try{
   const scale=renderer.mobile?Math.min(.54,440/viewport.x,512/viewport.y):Math.min(.739,960/viewport.x,782/viewport.y)
   reflection.setSize(Math.round(viewport.x*scale),Math.round(viewport.y*scale))
   eye.copy(camera,false)
   eye.projectionMatrix.elements[5]*=.683
   eye.position.y=2*lake.position.y-camera.position.y
   camera.getWorldDirection(forward)
   forward.y*=-1;eye.lookAt(forward.add(eye.position))
   renderer.setRenderTarget(reflection);renderer.clear()
   renderer.render(far,eye)
   renderer.setRenderTarget(target);renderer.clear()
   renderer.render(far,camera)
   renderer.render(water,camera)
   renderer.render(foreground,camera)
  }finally{
   renderer.setRenderTarget(target);renderer.autoClear=old
  }
 }
 function dispose(){
  reflection.dispose()
  for(const sc of [far,water])sc.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
 }
 return {update,draw,dispose}
}
