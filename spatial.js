import * as T from './vendor/three.module.js'

// Cycles supplies static indirect lighting. These are indexed scene meshes,
// in metres, so the web camera can move between the walls and turn the doors.
const v=(x,y,z)=>new T.Vector3(x,z,-y)
export const clamp=x=>Math.max(0,Math.min(1,x))
export const blend=(a,b,p)=>a+(b-a)*p
export const smooth=t=>(t=clamp(t),t*t*(3-2*t))
export const ease=t=>(t=clamp(t),t*t*t*(10+t*(6*t-15)))
export const vec=v
export function pov(cam,x,y,z,x1,y1,z1,lens=23.5,ratio=1.1){
 const a=innerWidth/innerHeight
 cam.aspect=a
 cam.fov=360/Math.PI*Math.atan(18/lens/Math.max(a,ratio))
 cam.position.set(x,z,-y)
 cam.lookAt(x1,z1,-y1)
 cam.updateProjectionMatrix()
}
async function unpack(url,signal){
 const warm=window.firstSet
 const reuse=warm?.asset===url
 if(reuse)delete window.firstSet
 const request=(reuse&&await warm.request)||await fetch(url,{signal})
 if(!request.ok)throw Error('geometry '+request.status)
 const stream=request.body.pipeThrough(new DecompressionStream('gzip'))
 const buf=await new Response(stream).arrayBuffer()
 const len=new DataView(buf).getUint32(0,true)
 const header=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,len)))
 const meta=header.mesh||header
 let off=len+4
 function take(N,A){
  const from=off
  off+=A.BYTES_PER_ELEMENT*N
  return new A(buf.slice(from,off))
 }
 for(const ob of meta){
  const {n,k,lo,span}=ob
  const q=take(n*3,Uint16Array),points=new Float32Array(n*3)
  for(let i=0;i<points.length;i+=3){
   points[i]=lo[0]+span[0]*q[i]/65535
   points[i+1]=lo[2]+span[2]*q[i+2]/65535
   points[i+2]=-lo[1]-span[1]*q[i+1]/65535
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(points,3))
  geo.setIndex(new T.BufferAttribute(take(k,n<=65535?Uint16Array:Uint32Array),1))
  ob.geometry=geo
 }
 const images={}
 for(const [name,count] of Object.entries(header.images||{})){
  images[name]=new Blob([new Uint8Array(buf,off,count)],{type:'image/webp'})
  off+=count
 }
 if(off!==buf.byteLength)throw Error('Invalid set length')
 return {meta,images}
}
export function surface(spec,tex,lite){
 const {x,y,d,eye,width,aspect,persp}=spec
 return new T.ShaderMaterial({
  side:T.DoubleSide,defines:{BEAM_STEPS:lite?4:8},uniforms:{
   plate:{value:tex},along:{value:v(...x).multiplyScalar(1/width)},
   up:{value:v(...y).multiplyScalar(aspect/width)},front:{value:v(...d)},
   origin:{value:v(...eye)},perspective:{value:persp},tone:{value:new T.Vector3(1,1,1)},
   shine:{value:0},glint:{value:0},edge:{value:new T.Vector3()},flash:{value:new T.Vector3()}
  },
  vertexShader:`
   uniform vec3 along,up,front,origin;
   uniform bool perspective;
   #ifdef SHEET
    uniform float flex;
    varying float curl;
   #endif
   varying vec3 lightUV,P,localP;
   void main(){
    localP=position;
    vec3 p=position-origin;
    lightUV=vec3(dot(p,along),dot(p,up),perspective?dot(p,front):1.);
    P=(modelMatrix*vec4(position,1.)).xyz;
    #ifdef SHEET
     float bend=smoothstep(.22,.97,uv.y);
     curl=flex*bend;
     P.y+=curl*(.058+.009*uv.x);
     P.z+=curl*.023;
    #endif
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
   }`,
  fragmentShader:`
   uniform sampler2D plate; uniform vec3 tone,flash,edge,front;
   uniform float shine,glint;
   #ifdef SHEET
    varying float curl;
   #endif
   #ifdef WAX_SHADOW
    uniform vec3 wax;
   #endif
   #ifdef WATER
    uniform float tide;
   #endif
   varying vec3 lightUV,P,localP;
   #ifdef WINDOW_BEAM
    float rayMask(vec3 p){
     vec2 yz=p.zy+vec2(-.5375,.4511)*(p.x+2.42);
     float arch=(mod(yz.x+1.98,3.96)-1.98);
     vec2 g=vec2(.624*arch,1.098*max(0.,yz.y-2.885));
     float hole=1.-smoothstep(.818,1.08,dot(g,g));
     float bars=smoothstep(.0,.12,abs(mod(arch+.2695,.539)-.2695));
     return hole*(.59+.41*bars)*smoothstep(.88,1.22,yz.y)*smoothstep(-19.,-17.76,p.z);
    }
   #endif
   void main(){
    vec2 uv=lightUV.xy/max(.001,lightUV.z)+.5;
    #ifdef WATER
     float v=smoothstep(.0,.08,.439-uv.y);
     float swell=sin(uv.y*454.+tide*2.6+sin(uv.x*71.-tide*.58));
     float wave=sin(uv.y*952.-tide*2.1+sin(uv.x*127.+tide))*swell;
     uv+=v*vec2(.00137*wave,.00068*swell);
     vec3 c=texture2D(plate,uv,.84).rgb*(1.+v*.042*wave);
    #elif defined(PRINT)
     vec3 c=texture2D(plate,uv,-.35).rgb;
    #else
     vec3 c=texture2D(plate,uv).rgb;
    #endif
    vec3 N=normalize(cross(dFdx(P),dFdy(P)));
    vec3 V=normalize(cameraPosition-P);
    float grazing=1.-clamp(abs(dot(N,V)),0.,1.);
    if(edge.x>0.){
     vec3 face=normalize(cross(dFdx(localP),dFdy(localP)));
     float alignment=abs(dot(face,front));
     float change=1.-smoothstep(.0,.37,alignment);
     vec3 tint=edge*(.86+.15*N.y-.13*N.x);
     c=mix(c,tint+.042*(c-.5),change*.98);
    }
    float b=pow(max(dot(reflect(-V,N),normalize(vec3(-.76,.63,.31))),0.),18.);
    c=c*tone+shine*(b*.39+grazing*grazing*.55)*vec3(1.,.875,.664)+glint*grazing*grazing*vec3(.69,.86,1.);
    c+=flash*(.08+c*.72);
    #ifdef SHEET
     c*=1.+.18*curl;
    #endif
    #ifdef WAX_SHADOW
     float h=max(0.,wax.y-P.y);
     float penumbra=length(wax.xz+vec2(h*.78,h*.38)-P.xz);
     c*=1.-.52*(1.-smoothstep(.009,.019+h*.67,penumbra))*(1.-smoothstep(.0,.045,h));
    #endif
    #ifdef WINDOW_BEAM
     vec3 delta=P-cameraPosition;
     float path=min(17.,length(delta));
     float integral=0.;
     // Plane intersections toward the low sun, clipped by the arched windows.
     float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
     for(int i=0;i<BEAM_STEPS;i++){
       vec3 pt=cameraPosition+delta*((float(i)+jitter)/float(BEAM_STEPS));
       integral+=rayMask(pt);
     }
     vec3 inscatter=vec3(1.,.663,.27)*integral*(8./float(BEAM_STEPS))*.00195*path;
     c=(c+inscatter)*(1.-.0015*path);
     #ifdef PRINT
      c+=rayMask(P)*vec3(1.,.669,.38)*(.065+c*.13);
     #endif
    #endif
    gl_FragColor=vec4(c,1.);
   }`
 })
}
// The pocket edition carries the LOD and its matched lighting in one request.
// Personal prints stay separate. Never substitute another visitor's picture.
export async function loadSet(key,renderer,photo=[],extra=[],signal){
 const lite=renderer.mobile,base='media/'+key+'/',scene=new T.Scene(),by={},maps=new Map(),details={}
 const loader=new T.TextureLoader()
 if(!window.DecompressionStream)throw Error('No streaming decoder')
 const check=()=>{if(signal?.aborted)throw new DOMException('Aborted','AbortError')}
 async function retry(fn){
  try{return await fn()}catch(err){
   check();await new Promise(r=>setTimeout(r,380));check()
   return fn()
  }
 }
 const file=lite||window.pocketSets?'pocket':key==='quay'?'scene':'desktop'
 const {meta:groups,images}=await retry(()=>unpack(base+file+'.gz',signal))
 const limit=lite?1:Math.min(6,renderer.capabilities.getMaxAnisotropy())
 const source=spec=>spec.view==='photo'?photo[+spec.name.slice(5)]:spec.view
 const todo=[...new Set([...extra,...groups.map(source)])]
 async function worker(){
  while(todo.length){
   check()
   const name=todo.shift(),packed=images[name]
   const url=packed?URL.createObjectURL(packed):photo.includes(name)?name:base+name+'.webp'
   try{
    const t=await retry(()=>loader.loadAsync(url))
    if(t.image.decode)await t.image.decode().catch(()=>{})
    t.anisotropy=photo.includes(name)?Math.min(4,renderer.capabilities.getMaxAnisotropy()):limit
    maps.set(name,t)
    // Upload decoded textures before the first draw, including on desktop.
    await new Promise(done=>window.routeFrame(done))
    check()
    renderer.initTexture(t)
   }finally{if(packed)URL.revokeObjectURL(url)}
  }
 }
 function dispose(){
  scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
  for(const texture of maps.values())texture.dispose()
  maps.clear()
 }
 const jobs=Array.from({length:2},worker)
 try{
  await Promise.all(jobs)
  check()
  for(const name of extra)details[name]=maps.get(name)
  for(const spec of groups){
   const map=maps.get(source(spec))
   if(spec.view==='photo'){
    spec.aspect=map.image.width/map.image.height
    spec.width=1.035*Math.min(1,spec.aspect)
   }
   const o=new T.Mesh(spec.geometry,surface(spec,map,lite))
   o.name=spec.name;scene.add(o);by[o.name]=o
  }
  return {scene,by,dispose,details}
 }catch(e){
  todo.length=0
  await Promise.allSettled(jobs)
  dispose()
  throw e
 }
}
// Move an existing mesh to a local hinge without changing the baked coordinates.
export function pivot(obj,x,y,z){
 const p=new T.Group()
 p.position.copy(v(x,y,z))
 obj.parent.add(p);p.add(obj);obj.position.sub(p.position)
 return p
}


// A set may finish loading after the visitor has already left it.
export function mount(key,renderer,build,extra=[]){
 let stage,dead=false
 const controller=new AbortController()
 const ready=loadSet(key,renderer,[],extra,controller.signal).then(data=>{
  if(dead){data.dispose();return}
  let set
  try{set=build(data)}catch(e){data.dispose();throw e}
  stage={...set,dispose(){set.dispose?.();data.dispose()}}
 }).catch(e=>{if(!dead)console.warn('Set unavailable',key,e.message)})
 return {ready,get loaded(){return !!stage},draw(frame){if(!stage)return false;stage.draw(frame);return true},
  hit(...args){return stage?.hit?.(...args)},dispose(){dead=true;controller.abort();stage?.dispose();stage=null}}
}
