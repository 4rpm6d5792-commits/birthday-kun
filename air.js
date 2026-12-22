import * as T from './vendor/three.module.js'
import {vec} from './spatial.js'

// Build luminous particles in the set's own coordinate system. Solid objects
// occlude them in the depth buffer, including the doors and the picture frames.
export function motes(scene,box,n,color=[1,.734,.445],size=.008){
 const points=new Float32Array(n*3),geom=new T.BufferGeometry()
 const [x,y,z,w,d,h]=box
 for(let i=0;i<n;i++){
  const j=i*3
  points[j]=x+w*Math.random()
  points[j+1]=z+h*Math.random()
  points[j+2]=-y-d*Math.random()
 }
 geom.setAttribute('position',new T.BufferAttribute(points,3))
 const mat=new T.ShaderMaterial({depthWrite:false,transparent:true,blending:T.AdditiveBlending,
  uniforms:{clock:{value:0},diameter:{value:size},hue:{value:new T.Vector3(...color)},amount:{value:1}},
  vertexShader:`
   uniform float clock,diameter,amount;
   varying float glow;
   void main(){
    float seed=dot(vec3(47.3,5.6,-26.1),position);
    float t=seed+clock*(.341+.16*sin(seed));
    vec3 p=position+vec3(.122*cos(t),.135*sin(.68*t),.102*cos(1.26*t));
    vec4 view=modelViewMatrix*vec4(p,1.);
    float z=max(.03,-view.z);
    gl_Position=projectionMatrix*view;
    gl_PointSize=clamp(diameter*(1.+.42*sin(2.34*seed))*projectionMatrix[1][1]/z,1.,22.);
    glow=amount*(.147+.113*cos(2.1*t)+.073*cos(seed))*smoothstep(.18,1.3,z)*(1.-smoothstep(5.,11.,z));
    #ifdef WINDOW_BEAM
      vec2 wall=p.zy+vec2(-.5375,.4511)*(p.x+2.42);
      float f=length(vec2((mod(wall.x+1.98,3.96)-1.98)*.594,max(0.,wall.y-2.91)));
      glow*=.04+1.82*(1.-smoothstep(.86,1.,f))*smoothstep(.87,1.13,wall.y);
    #endif
   }`,
  fragmentShader:`
   uniform vec3 hue;
   varying float glow;
   void main(){
    float r=length(gl_PointCoord-.5);
    gl_FragColor=vec4(hue,glow*(.74*exp(-24.*r*r)+.26*(1.-smoothstep(.25,.5,r))));
   }`
 })
 const dust=new T.Points(geom,mat);dust.frustumCulled=false
 scene.add(dust)
 return {dust,update(seconds,light=1){
  mat.uniforms.clock.value=seconds
  mat.uniforms.diameter.value=size*innerHeight*Math.min(devicePixelRatio,1.5)
  mat.uniforms.amount.value=light
 }}
}
// An optical halo, additive and depth-tested at the source.
export function glow(scene,loc,width,tint,opacity=.16){
 const material=new T.ShaderMaterial({depthWrite:false,transparent:true,blending:T.AdditiveBlending,
  uniforms:{size:{value:width},tint:{value:new T.Vector3(...tint)},opacity:{value:opacity}},
  vertexShader:`
   uniform float size;varying vec2 loc;
   void main(){
    loc=uv-.5;
    vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
    eye.xy+=loc*size;
    gl_Position=projectionMatrix*eye;
   }`,
  fragmentShader:`
   uniform vec3 tint;uniform float opacity;varying vec2 loc;
   void main(){
    float r2=dot(loc,loc);
    float k=.74*exp(-71.*r2)+.26*exp(-19.*r2);
    gl_FragColor=vec4(tint,k*opacity*(1.-smoothstep(.18,.249,r2)));
   }`
 })
 const flare=new T.Mesh(new T.PlaneGeometry(1,1),material)
 flare.position.copy(vec(...loc));flare.frustumCulled=false
 scene.add(flare);return flare
}
