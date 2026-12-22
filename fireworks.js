import * as T from './vendor/three.module.js'
import {clamp} from './spatial.js'

// Each star in the shell is a ribbon. The head and the fading line behind it
// sample the same 3-D trajectory, so a reflection can use a different camera.
function stars(lite){
 const shape=new T.InstancedBufferGeometry(),points=[],index=[],seeds=[]
 for(let i=0;i<=25;i++){
  const j=points.length/3,t=i===0?-.031:(i-1)/24
  points.push(-1,t,0,1,t,0)
  if(i)index.push(j-2,j-1,j,j,j-1,j+1)
 }
 for(let j=0;j<(lite?306:436);j++){
  const u=Math.sin((j+2)*133.3711)*12353.53,v=Math.sin((j+53)*99.31503)*139.19
  seeds.push(j,u-Math.floor(u),v-Math.floor(v))
 }
 shape.setAttribute('position',new T.Float32BufferAttribute(points,3))
 shape.setAttribute('grain',new T.InstancedBufferAttribute(new Float32Array(seeds),3))
 shape.setIndex(index)
 shape.instanceCount=seeds.length/3
 return shape
}
const additive={depthTest:true,depthWrite:false,blending:T.AdditiveBlending,transparent:true,side:T.DoubleSide,forceSinglePass:true}
const vertex=`
 attribute vec3 grain;
 uniform float age,id,fall,radius,rise,lift,bloom,px;
 uniform vec3 hue;
 varying vec3 colour;
 varying vec2 grad;
 const float PI=3.14159265;
 vec3 trajectory(vec3 impulse,float t,float seed){
   float expansion=1.085*(1.-exp(-2.45*t));
   vec3 p=impulse*expansion;
   p.y-=.148*t*t;
   p.x+=t*.036+sin(3.*t+seed*86.)*.013*t;
   p.z+=cos(2.3*t+seed*91.)*.013*t;
   return p*radius;
 }
 vec3 liftOff(float u,float rnd,vec3 impulse){
   float h=clamp(u,0.,1.);
   vec3 p=vec3((.093*sin(id*8.)*(1.-h)+.0029*sin(h*12.)),-pow(1.-h,1.36),.045*(1.-h));
   return p*rise+impulse*radius*.016*rnd;
 }
 void main(){
   float n=grain.x,v=grain.y,u=grain.z;
   float core=step(239.5,n), fine=step(323.5,n);
   float a=n*2.3999632+id*.913+.07*v;
   float slice=(n+.5)/240.;
   if(core>0.)slice=(n-239.5)/84.;
   if(fine>0.)slice=(n-323.5)/112.;
   float y=2.*slice-1.;
   float ring=sqrt(max(0.,1.-y*y));
   vec3 speed=vec3(cos(a)*ring,y,sin(a)*ring);
   speed*=.818+(.198+.084*core)*u;
   speed*=mix(1.,mix(.437,1.012,fine),core);
   float sparkTime=age-.084*v-.018*core;
   float life=mix(mix(1.37,2.44,fall),1.04,core)+.79*u+.241*v;
   float path=position.y;
   float interval=(mix(.175,1.024,fall)+.194*v)*mix(1.,.268,core);
   float t=sparkTime-max(path,0.)*interval;
   float u0=clamp(t/life,0.,1.);
   vec3 p=trajectory(speed,max(0.,t),u);
   vec3 ahead=trajectory(speed,max(.0,t)+.007,u);
   float hot=exp(-4.*max(0.,sparkTime));
   float flicker=.78+.22*sin(21.*sparkTime+453.*v);
   float fade=1.-smoothstep(.302*life,life,sparkTime);
   float amt=(.91+v*.29)*fade*step(0.,t)*(1.-smoothstep(.12,.999,path));
   amt*=mix(1.,flicker,smoothstep(.15,.66,sparkTime));
   amt*=mix(1.,.83,core)*mix(1.,.11+.89*pow(flicker,9.),fine);
   amt*=.51+.56*exp(-max(.0,path)*3.);
   vec3 gold=vec3(1.,.555,.124);
   colour=mix(mix(hue,gold,core*(1.-fine)*.62),vec3(1.,.826,.611),clamp(hot+.23*v-.142,0.,1.));
   colour=mix(colour,vec3(1.,.244,.041),.75*u0*u0);
   float rad=(.63+.68*u)*mix(1.,.68,core)*mix(1.,.463,fine)*(.54+.5*fade);
   if(age<0.&&n>67.){gl_Position=vec4(2.,2.,2.,1.);colour=vec3(0.);grad=vec2(1.);return;}
   if(age<0.){
    // The first instance is the ascending comet. Others are burning fragments.
    float part=step(.5,n);
    float f=1.+age/lift-(.49*v*part+.18*max(.0,path)*mix(1.,.196,part));
    p=liftOff(f,u*part,speed);
    ahead=liftOff(f+.005,u*part,speed);
    amt=(1.-smoothstep(0.,1.,path))*mix(1.,.42*pow(1.-v,3.),part)*step(.0,f)*step(n,67.);
    rad=mix(2.65,.76,part);
    colour=mix(vec3(1.,.754,.331),vec3(1.,.327,.05),v*part);
   }
   vec4 eye=modelViewMatrix*vec4(p,1.);
   vec2 dir=(mat3(modelViewMatrix)*(ahead-p)).xy;
   dir=normalize(dir+vec2(1e-5));
   float pixel=2.*max(.001,-eye.z)/(px*projectionMatrix[1][1]);
   float w=rad*max(.038,radius*.00345);
   float width=max(w,pixel*.621);
   float attenuation=clamp(w/pixel+.301,.41,1.);
   width*=1.+bloom*6.5;
   float forward=path<0.?1.5:0.;
   eye.xy+=width*(vec2(dir.y,-dir.x)*position.x+dir*forward);
   grad=vec2(position.x,forward*.6667);
   colour*=amt*attenuation*mix(1.5,.093,bloom);
   gl_Position=projectionMatrix*eye;
 }`
const fragment=`
 varying vec3 colour; varying vec2 grad;
 void main(){
   float profile=1.-smoothstep(.018,1.,length(grad));
   gl_FragColor=vec4(colour*profile,1.);
 }`
const hazeVertex=`
 varying vec2 uv0;
 uniform float radius;
 void main(){
  vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
  p.xy+=position.xy*radius*3.94;
  uv0=position.xy*3.94;
  gl_Position=projectionMatrix*p;
 }`
const hazeFragment=`
 varying vec2 uv0;
 uniform float radius,age,id;
 uniform vec3 hue;
 float hash(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));v+=dot(v,v.yzx+19.19);
  return fract((v.x+v.y)*v.z);
 }
 float value(vec2 p){
  vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
 }
 void main(){
  float d=length(uv0);
  float s=clamp(age,0.,3.);
  vec2 q=(uv0-vec2(.078,.046)*s)/(.57+.32*s);
  float fog=value(q*3.+id)+.53*value(q*8.+id)+.292*value(q*17.+id)+.147*value(q*49.);
  float smoke=pow(max(0.,fog-.51),2.)*exp(-dot(q,q)*1.8);
  float hot=exp(-age*6.47);
  float a=(.07*exp(-s)+hot*.19)*exp(-2.6*d*d);
  vec3 c=mix(hue,vec3(1.,.876,.704),.19);
  c=c*(a+smoke*exp(-age*.86)*.174)+vec3(1.,.794,.463)*hot*(1.24*exp(-78.*d*d)+.24*exp(-12.*d*d));
  gl_FragColor=vec4(c*(1.-smoothstep(1.5,1.94,d)),1.);
 }`
export function fireworks(scene,lite){
 const shape=stars(lite),plane=new T.PlaneGeometry(),pool=[]
 function make(){
  const u={age:{},id:{},hue:{value:new T.Vector3()},radius:{},rise:{},lift:{},fall:{},px:{}}
  const root=new T.Group()
  function layer(g,vs,fs,bloom=0){
   const mat=new T.ShaderMaterial({...additive,uniforms:{...u,bloom:{value:bloom}},vertexShader:vs,fragmentShader:fs})
   const o=new T.Mesh(g,mat)
   o.frustumCulled=false;root.add(o)
   return o
  }
  const haze=layer(plane,hazeVertex,hazeFragment)
  layer(shape,vertex,fragment,1)
  layer(shape,vertex,fragment)
  scene.add(root)
  const ob={root,u,haze};pool.push(ob);return ob
 }
 const light=new T.Vector3()
 function update(packets,height,width,pixels,centre=0){
  const unit=Math.max(height*.784,Math.min(width,height))
  light.set(0,0,0)
  for(let i=0;i<pool.length;i++)pool[i].root.visible=false
  for(let i=0;i<packets.length;i++){
   const item=packets[i]
   if(item.age>3.33)continue
   const {root,u,haze}=pool[i]||make()
   const {age,id,tint,lift,fall,x,rise,r}=item
   const dist=.895+.124*Math.cos(id*6.891)
   root.visible=true
   root.position.set(((x-.5)*width+centre)*dist,rise*unit*dist,-dist*88)
   u.age.value=age;u.id.value=id;u.hue.value.set(...tint);u.px.value=pixels
   u.rise.value=rise*unit*dist;u.radius.value=r*unit*dist;u.lift.value=lift;u.fall.value=+fall
   haze.visible=age>=0
   if(age>=0)light.addScaledVector(u.hue.value,1.14*Math.exp(-age*7)+.173*Math.exp(-age*1.4))
  }
  light.clampScalar(0,1.326)
  return light
 }
 return update
}
