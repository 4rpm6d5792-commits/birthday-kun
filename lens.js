import * as T from './vendor/three.module.js'
import {vec} from './spatial.js'

// The focus pull follows a point on the subject. Relative blur comes from
// view depth, preserving the silhouette of a seal against an out-of-focus desk.
export function lens(renderer,scene,cam,lite){
 if(lite){
  const grade=new T.Vector3(1,1,1)
  return {
   render(){
    renderer.setClearColor(0x0c0706,1)
    renderer.render(scene,cam)
    renderer.setClearAlpha(0)
   },
   grade,dispose(){}
  }
 }
 const size=new T.Vector2()
 const screen=new T.Scene()
 const quadcam=new T.OrthographicCamera(-1,1,1,-1,.01,3)
 quadcam.position.z=1
 const film=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),samples:lite?0:2,generateMipmaps:!lite,minFilter:lite?T.LinearFilter:T.LinearMipmapLinearFilter})
 const u={color:{value:film.texture},z:{value:film.depthTexture},texel:{value:new T.Vector2()},
  range:{value:new T.Vector2()},focus:{value:.8},aperture:{value:.011},grade:{value:new T.Vector3(1,1,1)}}
 const effect=new T.ShaderMaterial({
  uniforms:u,defines:{SAMPLES:lite?6:17},depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
   uniform sampler2D color,z;
   uniform vec2 texel,range;
   uniform vec3 grade;
   uniform float focus,aperture;
   varying vec2 q;
   float coc(vec2 p){
    float d=texture2D(z,p).x;
    float invDepth=mix(range.x,range.y,d);
    return clamp((focus*invDepth-1.)*aperture,-18.,16.);
   }
   void main(){
    vec3 center=texture2D(color,q).rgb;
    float radius=coc(q);
    vec3 result=center;
    if(abs(radius)>.41){
     vec3 acc=center*center;
     float den=1.;
     vec2 dir=vec2(.84,.5426);
     for(int i=0;i<SAMPLES;i++){
      float d=sqrt((float(i)+.5)/float(SAMPLES))*abs(radius);
      vec2 point=q+d*dir*texel;
      dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
      float r=coc(point);
      vec3 col=texture2D(color,point,clamp(log2(abs(radius)*.287),0.,2.12)).rgb;
      float w=mix(.055,1.,smoothstep(-1.1,1.05,abs(r)-d));
      w*=1.+1.37*pow(max(col.r,max(col.g,col.b)),4.);
      acc+=col*col*w;den+=w;
     }
     result=mix(center,sqrt(acc/den),smoothstep(.41,1.2,abs(radius)));
    }
    vec2 p=q-.5;
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
    result=result*(1.-.34*dot(p,p))*grade+.012*grain;
    gl_FragColor=vec4(result,1.);
   }`
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),effect)
 screen.add(quad)
 const axis=new T.Vector3()
 function render(point,blur=.011){
  renderer.getDrawingBufferSize(size)
  if(film.width!==size.x||film.height!==size.y){
   film.setSize(size.x,size.y)
   u.texel.value.set(1/size.x,1/size.y)
  }
  cam.getWorldDirection(axis)
  u.focus.value=vec(...point).sub(cam.position).dot(axis)
  u.aperture.value=blur*Math.min(1770,Math.max(size.x,size.y))
  u.range.value.set(1/cam.near,1/cam.far)
  const old=renderer.getRenderTarget()
  renderer.setRenderTarget(film)
  renderer.render(scene,cam)
  renderer.setRenderTarget(old)
  renderer.render(screen,quadcam)
 }
 return {render,grade:u.grade.value,dispose(){film.dispose();effect.dispose();quad.geometry.dispose()}}
}

export function pick(cam,targets){
 const ray=new T.Raycaster(),ndc=new T.Vector2()
 return (x,y)=>{
  ndc.set(2*x/innerWidth-1,1-2*y/innerHeight)
  ray.setFromCamera(ndc,cam)
  return ray.intersectObjects(targets,false)[0]?.object
 }
}
