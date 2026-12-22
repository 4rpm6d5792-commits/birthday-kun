import * as T from '../vendor/three.module.js';
const unit_spatial=(()=>{
;


// Cycles supplies static indirect lighting. These are indexed scene meshes,
// in metres, so the web camera can move between the walls and turn the doors.
const v=(x,y,z)=>new T.Vector3(x,z,-y)
const clamp=x=>Math.max(0,Math.min(1,x))
const blend=(a,b,p)=>a+(b-a)*p
const smooth=t=>(t=clamp(t),t*t*(3-2*t))
const ease=t=>(t=clamp(t),t*t*t*(10+t*(6*t-15)))
const vec=v
function pov(cam,x,y,z,x1,y1,z1,lens=23.5,ratio=1.1){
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
function surface(spec,tex,lite){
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
async function loadSet(key,renderer,photo=[],extra=[],signal){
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
function pivot(obj,x,y,z){
 const p=new T.Group()
 p.position.copy(v(x,y,z))
 obj.parent.add(p);p.add(obj);obj.position.sub(p.position)
 return p
}


// A set may finish loading after the visitor has already left it.
function mount(key,renderer,build,extra=[]){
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

return {clamp,blend,smooth,ease,vec,pov,surface,loadSet,pivot,mount}
})();
const unit_lens=(()=>{
const {vec}=unit_spatial;



// The focus pull follows a point on the subject. Relative blur comes from
// view depth, preserving the silhouette of a seal against an out-of-focus desk.
function lens(renderer,scene,cam,lite){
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

function pick(cam,targets){
 const ray=new T.Raycaster(),ndc=new T.Vector2()
 return (x,y)=>{
  ndc.set(2*x/innerWidth-1,1-2*y/innerHeight)
  ray.setFromCamera(ndc,cam)
  return ray.intersectObjects(targets,false)[0]?.object
 }
}

return {lens,pick}
})();
const unit_air=(()=>{
const {vec}=unit_spatial;



// Build luminous particles in the set's own coordinate system. Solid objects
// occlude them in the depth buffer, including the doors and the picture frames.
function motes(scene,box,n,color=[1,.734,.445],size=.008){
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
function glow(scene,loc,width,tint,opacity=.16){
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

return {motes,glow}
})();
const unit_hours=(()=>{
const {mount,pov,pivot,vec,blend,smooth,ease}=unit_spatial;
const {lens,pick}=unit_lens;
const {motes}=unit_air;





// This hand runs in the enamel's tangent plane. Its centre stays put through
// both camera moves, including the dolly back from the time capsule.
function seconds(scene){
 const watch=new T.Group(),needle=new T.Group()
 watch.position.copy(vec(.363,-.046,.0499))
 watch.rotation.set(1.185-Math.PI/2,.153,0,'YXZ')
 scene.add(watch);watch.add(needle)
 needle.position.z=.01037
 const red=new T.MeshBasicMaterial({color:new T.Color(.62,.115,.057)})
 const line=new T.Mesh(new T.BoxGeometry(.000445,.04,.00012),red)
 line.position.y=.012;needle.add(line)
 const end=new T.Mesh(new T.RingGeometry(.0011,.00147,22),red)
 end.position.y=-.009;needle.add(end)
 const rivet=new T.Mesh(new T.CircleGeometry(.00145,22),new T.MeshBasicMaterial({color:new T.Color(.81,.634,.271)}))
 rivet.position.z=.0001;needle.add(rivet)
 return (t,sweep)=>{
  const p=t*2,half=Math.floor(p)+ease((p%1)/.24)
  needle.rotation.z=-(.69+Math.PI*(half/60+2*sweep))
 }
}

function hours(renderer,lite){
 return mount('hours',renderer,({scene,by})=>{
  const cam=new T.PerspectiveCamera(46,1,.012,3),film=lens(renderer,scene,cam,lite)
  const tick=seconds(scene),flowers=pivot(by.flowers,.196,.096,.115)
  const dust=motes(scene,[-.2,-.165,.003,.81,.43,.275],96,[1,.808,.536],.83)
  const focus=pick(cam,[by.optics,by.rangefinder,by.strap,by.spools])
  const watch=pick(cam,[by.hunter,by.ledger,by.links,by.capsule])
  for(const [key,v] of Object.entries({optics:.075,rangefinder:.038,hunter:.07,links:.105,cobalt:.036}))
   by[key].material.uniforms.shine.value=v
  let hit=focus
  function draw({index,entry=1,exit=0,opened=0,x=0,y=0,t=0,read=-1,slide=null,still}){
   const first=index===5
   hit=first?focus:watch
   const ar=innerWidth/innerHeight,port=ar<.88,broad=Math.min(1.33,ar/1.73)
   const slideT=slide===null?0:ease(slide)
   const k=first?slideT:1-slideT,arc=Math.sin(Math.PI*k)
   const lift=ease(opened),approach=1-ease(entry)
   const turn=slide===null?exit:0
   const correction=port?Math.min(1,ar/.445):1/Math.max(1,broad)
   const start=[-.084,-.442,.149,port?.003:.016,-.032,.046,port?32.8:45.5]
   const end=[.452,-.388,.133,port?.363:.354,-.046,.056,port?41.2:47]
   const a=start.map((v,i)=>blend(v,end[i],k))
   a[0]+=.025*x+.0029*Math.sin(.514*t)+.048*lift-.071*approach+.038*turn
   a[1]+=.036*lift-.076*arc-.037*approach+.033*turn
   a[2]+=.012*y+.0036*Math.sin(.72*t)+.043*arc+.039*approach+.01*lift
   a[3]+=.0056*x+(port?.008:first?.047:.064)*lift-.009*arc
   a[4]+=.042*arc
   a[5]+=.039*arc+.008*approach-(port?.02:.004)*lift
   a[6]=(a[6]-arc*(port?7.1:6.1)-4.5*approach+2.2*turn)*correction
   pov(cam,...a,port?.958:1.21)
   tick(t,first?0:lift)
   flowers.rotation.z=.013*Math.sin(.962*t)
   const shutter=still||!first||read<0?0:Math.exp(-(((read-.21)/.072)**2))
   film.grade.set(1+.54*shutter,1+.487*shutter,1+.43*shutter)
   by.optics.material.uniforms.flash.value.setScalar(1.84*shutter)
   dust.update(t*.46,.83)
   film.render([.011+.352*k,-.049+.115*arc,.045+.073*arc+.007*k],.0128+.008*lift)
  }
  return {draw,hit:(...args)=>hit(...args),dispose(){film.dispose()}}
 })
}

return {hours}
})();
const unit_correspondence=(()=>{
const {ease,blend,vec,pivot}=unit_spatial;



function unfold(by,x=0,y=-.056,z=.00013,a=-.162){
 const axis=vec(Math.cos(a),Math.sin(a),0)
 const hinge=pivot(by.flap,x-Math.sin(a)*.087,y+Math.cos(a)*.087,z+.0032)
 const seal=pivot(by.wax,x+Math.sin(a)*.011,y-Math.cos(a)*.011,z+.0042)
 const start=seal.position.clone(),note=pivot(by.note,x,y,z+.00168)
 const flat=note.position.clone(),u=by.note.material.uniforms
 const release=vec(-.158,-.078,0),withdraw=vec(-Math.sin(a),Math.cos(a),0)
 // Subdivide the sheet, retaining the same rest positions for the projected Cycles light.
 const paper=new T.PlaneGeometry(.253,.164,12,32)
 const points=paper.attributes.position,p=new T.Vector3()
 for(let i=0;i<points.count;i++){
  const dx=points.getX(i),dy=points.getY(i)
  p.copy(flat).addScaledVector(axis,dx).addScaledVector(withdraw,dy)
  p.y+=.00051
  points.setXYZ(i,p.x,p.y,p.z)
 }
 by.note.geometry.dispose()
 by.note.geometry=paper
 u.flex={value:0}
 by.note.material.defines={SHEET:1}
 const occlusion={value:new T.Vector3()}
 for(const part of [by.pocket,by.flap]){
  part.material.uniforms.wax=occlusion
  part.material.defines={WAX_SHADOW:1}
 }
 return v=>{
  const unlock=ease((v-.022)/.38),lift=ease((v-.259)/.345),pull=ease((v-.425)/.478)
  const tilt=Math.sin(Math.PI*unlock),bow=Math.sin(Math.PI*pull)
  seal.position.copy(start).addScaledVector(release,unlock)
  seal.position.y+=.045*tilt-.0026*unlock
  seal.position.z+=.033*tilt
  seal.rotation.set(.43*tilt,.716*unlock,.399*tilt)
  occlusion.value.copy(seal.position)
  hinge.quaternion.setFromAxisAngle(axis,-2.93*lift-.089*Math.sin(Math.PI*lift))
  note.position.copy(flat).addScaledVector(withdraw,.12*pull)
  note.position.y+=.09*pull*pull
  note.position.x-=.044*pull*pull
  note.quaternion.setFromAxisAngle(axis,.68*pull*pull)
  u.flex.value=bow
  u.tone.value.set(1.11+pull*.21,1.081+pull*.19,1.046+pull*.18)
  by.flap.material.uniforms.tone.value.setScalar(1-.36*Math.sin(2.02*lift))
  return pull
 }
}

function moveCamera(start,stop,read,entry,open){
 return start.map((value,i)=>blend(blend(value,stop[i],entry),read[i],open))
}

// Map a readable page to the sheet still held by the envelope. Use the same
// two top-edge bends as the vertex shader. Coordinates are CSS pixels.
function pageLift(mesh,cam){
 const corners=[0,12,32*13].map(()=>new T.Vector4())
 const positions=mesh.geometry.attributes.position
 const clip=new T.Matrix4()
 return (rect,lift)=>{
  clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  const flex=mesh.material.uniforms.flex.value
  for(let i=0;i<3;i++){
   const point=corners[i],vertex=i===2?positions.count-13:i*12
   point.set(positions.getX(vertex),positions.getY(vertex),positions.getZ(vertex),1).applyMatrix4(mesh.matrixWorld)
   if(i!==2){point.y+=flex*(.058+.009*i);point.z+=flex*.023}
   point.applyMatrix4(clip)
   point.x=point.x*innerWidth*.5+point.w*((innerWidth-rect.width)*.5-rect.left)
   point.y=-point.y*innerHeight*.5+point.w*((innerHeight-rect.height)*.5-rect.top)
  }
  const [a,b,c]=corners,k=(1-lift)*2/(b.w+c.w)
  const h=k/rect.width,v=k/rect.height
  return 'matrix3d('+[
   lift+(b.x-a.x)*h,(b.y-a.y)*h,0,(b.w-a.w)*h,
   (c.x-a.x)*v,lift+(c.y-a.y)*v,0,(c.w-a.w)*v,
   0,0,1,0,(b.x+c.x)*k*.5,(b.y+c.y)*k*.5,0,1
  ].join(',')+')'
 }
}

return {unfold,moveCamera,pageLift}
})();
const unit_morn=(()=>{
const {mount,pov,pivot,vec,blend,smooth,ease}=unit_spatial;
const {unfold,pageLift}=unit_correspondence;
const {motes}=unit_air;
const {lens,pick}=unit_lens;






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

function morn(renderer,lite){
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

return {morn}
})();
const unit_presents=(()=>{
;
// Exported from orchard.py. World locations, dimensions and cord anchors.
const lights=[[-1.3897111, 0.2626078, 2.0458786], [-1.2397977, 0.3378163, 2.456924], [-1.0826931, -0.0633525, 2.548017], [-0.9241999, -0.207084, 2.2890203], [-0.7844962, 0.1599116, 2.1760173], [-0.6202962, 0.3400208, 2.4411719], [-0.4586563, 0.0475617, 2.5888667], [-0.3042653, -0.1110528, 2.3001015], [-0.1562673, 0.0963924, 2.0863087], [-0.0107742, 0.2319076, 2.3427606], [0.1502158, 0.0421026, 2.607502], [0.31937, -0.1166409, 2.4360986], [0.4531744, 0.0693178, 2.2534251], [0.6135343, 0.2701015, 2.3719881], [0.7838545, 0.165987, 2.5292592], [0.9270177, -0.0255087, 2.4025559], [1.0764184, 0.1001319, 2.2316449], [1.234195, 0.3734753, 2.3088007], [1.4035751, 0.3212827, 2.5108061], [1.5450001, 0.070124, 2.4659069], [1.702382, 0.0200064, 2.1814463], [1.862368, 0.2018452, 2.2208941], [2.0218163, 0.2087841, 2.4928083], [-1.3996358, -0.114759, 2.1789219], [-1.0991341, 0.2657732, 2.2010736], [-0.7769751, -0.1201362, 2.3916719], [-0.4795327, 0.2781821, 2.1327658], [-0.1677493, -0.0848138, 2.3898792], [0.1449074, 0.1742792, 2.1291292], [0.4673389, -0.0147039, 2.5078492], [0.7678569, 0.2034075, 2.1333916], [1.0879767, 0.1068766, 2.4231524], [1.3856882, 0.2738535, 2.1308351], [1.6949497, 0.1035217, 2.3858106], [2.0030425, 0.0948528, 2.1193473]]
const plots=[[-1.131, -0.109, 1.694, 0.337, 0.253, 0.232, 0.0644058, 2.3589809], [-0.437, 0.14, 1.516, 0.319, 0.288, -0.146, 0.1190708, 2.3652277], [0.306, -0.071, 1.814, 0.317, 0.214, 0.274, 0.0782565, 2.4424806], [1.099, 0.209, 1.624, 0.374, 0.262, -0.28, 0.1933537, 2.392566], [-0.807, 0.047, 1.008, 0.373, 0.235, -0.186, 0.0729891, 2.4081738], [0.049, -0.229, 0.884, 0.328, 0.252, 0.158, 0.0356078, 2.3776767], [0.881, -0.136, 1.014, 0.303, 0.262, -0.244, 0.1235136, 2.3636887]]

return {lights,plots}
})();
const unit_instant=(()=>{
const {smooth,ease,blend}=unit_spatial;



// The original photograph occupies the print area. Keep its aspect even for
// the sixth print, which is a much smaller scan than her other photographs.
function keepsake(scene,i,photo,caption){
 const g=new T.Group(),pos=new T.Vector3(),rotation=new T.Quaternion()
 scene.add(g)
 const material=new T.ShaderMaterial({uniforms:{paper:{value:null},light:{value:1}},
  vertexShader:`varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
   varying vec2 q;
   uniform sampler2D paper;
   uniform float light;
   void main(){
    vec3 c=texture2D(paper,q,-.25).rgb;
    float n=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
    float edge=1.-smoothstep(.0,.008,min(min(q.x,q.y),1.-max(q.x,q.y)));
    gl_FragColor=vec4(c*vec3(1.,.992,.969)*(.973+.04*q.y+.018*q.x-.193*edge)*light+.016*n,1.);
   }`,
  side:T.DoubleSide})
 const print=new T.Mesh(new T.PlaneGeometry(1,1),material)
 g.add(print)
 let ratio=1,closed=false,ready=false
 function develop(){
  if(closed||!photo?.naturalWidth)return
  const board=document.createElement('canvas')
  const w=1040,h=Math.round(w*photo.naturalHeight/photo.naturalWidth)
  board.width=w+104;board.height=h+258
  ratio=board.width/board.height
  const paper=board.getContext('2d')
  paper.fillStyle='#fff9ea'
  paper.fillRect(0,0,board.width,board.height)
  paper.imageSmoothingQuality='high'
  paper.drawImage(photo,52,52,w,h)
  paper.fillStyle='#713c2a'
  paper.textAlign='center'
  paper.font='58px KaiTi, "Kaiti SC", serif'
  paper.fillText(caption,board.width/2,h+168,w-140)
  paper.fillStyle='#9b7152'
  paper.font='italic 35px Georgia, serif'
  paper.fillText('0'+(i+1),board.width-96,h+169)
  const map=new T.CanvasTexture(board)
  map.anisotropy=4
  material.uniforms.paper.value=map
  ready=true
 }
 if(photo?.naturalWidth)develop()
 else photo?.addEventListener('load',develop,{once:true})
 g.visible=false
 return {
  get ready(){return ready},
  move(cam,origin,angle,t,scale,clock){
   g.visible=ready&&t>.001
   if(!g.visible)return
   const u=ease(t),out=ease((t-.2)/.8)
   const dist=.573
   const height=2*dist*Math.tan(cam.fov*Math.PI/360)
   const h=height*Math.min(.644,.812*cam.aspect/ratio)
   pos.set(0,.034*height,-dist).applyQuaternion(cam.quaternion).add(cam.position)
   g.position.copy(origin).lerp(pos,u)
   g.position.y+=Math.sin(u*Math.PI)*.217*scale
   rotation.setFromAxisAngle(new T.Vector3(0,1,0),angle)
   g.quaternion.copy(rotation).slerp(cam.quaternion,out)
   g.rotateX(-.322*(1-u)+.018*u*Math.sin(clock*.941))
   g.rotateZ(.121*(1-u)-.032+.009*u*Math.sin(clock*.84))
   const side=blend(.144*scale,h,out)
   g.scale.set(side*ratio,side,1)
   material.uniforms.light.value=blend(.56,1,smooth(t*1.54))
  },
  dispose(){closed=true;photo?.removeEventListener('load',develop);material.uniforms.paper.value?.dispose()}
 }
}


return {keepsake}
})();
const unit_orchard=(()=>{
const {mount,pov,vec,blend,ease,smooth,clamp}=unit_spatial;
const {motes,glow}=unit_air;
const {lens}=unit_lens;
const {plots,lights}=unit_presents;
const {keepsake}=unit_instant;







const narrow=[[-.31,1.882],[.31,1.815],[-.34,1.338],[.324,1.303],[-.294,.785],[.301,.757]]
const stand=new T.Vector3(0,1,0)
function parcel(scene,by,i){
 const [x,y,z,w,h,a,anchor,top]=plots[i]
 const root=new T.Group(),hinge=new T.Group(),pos=new T.Vector3()
 const body=by['case'+i],lid=by['lid'+i],bow=by['bow'+i]
 root.position.copy(vec(x,y,z))
 hinge.position.copy(vec(0,.433*w,.5*h))
 root.rotation.y=a
 root.add(hinge);scene.add(root);root.updateMatrixWorld()
 root.attach(body);hinge.attach(lid);hinge.attach(bow)
 for(const o of [body,lid,bow]){
  const u=o.material.uniforms
  u.shine.value=o===bow?.206:.026;u.glint.value=.043
 }
 const lantern=glow(scene,[x,y,z+h/2],w*1.53,[1,.626,.266],0)
 const cords=[-1,1].map(side=>{
  const m=new T.Mesh(new T.CylinderGeometry(.00216,.00253,1,8),new T.MeshBasicMaterial({color:0xc09557}))
  scene.add(m)
  return {side,m,start:vec((w/2+.018)*side,0,.034)}
 })
 const image=document.querySelector('[data-gift-photo="'+(i+1)+'"]')
 const text=document.querySelector('[data-gift-msg="'+(i+1)+'"]')
 const photo=keepsake(scene,i,image,text?.textContent||'')
 const aim=vec(0,0,0)
 let hover=0
 return {
  photo,root,start:[x,y,z],angle:a,
  place(t,phone,open,button){
   const [cx,cz]=phone?narrow[i]:[[-1.01,1.684],[-.066,1.823],[.942,1.64],[-.88,1.012],[.052,.884],[.968,1.032]][i]
   const sway=Math.sin(t*1.223+i*2.451)*.014+Math.sin(t*2.107+i*2.051)*.004
   hover=blend(hover,button?.matches(':hover,:focus-visible')?1:0,.213)
   const bob=(.5+.16*i)*sway
   // Stagger the rows so long cords pass behind the upper cases.
   const depth=phone?[-.26,-.23,.037,.07,.056,.32,.29][i]:[-.138,-.104,-.179,-.161,.119,.068,.192][i]
   root.position.copy(vec(cx+bob,depth+.013*Math.cos(t*1.617+i*2.116),cz+hover*.017))
   root.rotation.set(.017*Math.cos(t*1.09+i),a+sway*1.6,.63*sway,'YXZ')
   root.scale.setScalar(phone?.896:1)
   root.updateMatrixWorld()
   for(const {side,m,start} of cords){
    pos.copy(start).applyMatrix4(root.matrixWorld)
    aim.copy(vec(cx+side*(w/2+.013)*root.scale.x,phone?.105:anchor,phone?2.381:top))
    m.position.lerpVectors(pos,aim,.5)
    aim.sub(pos)
    m.scale.y=aim.length()
    m.quaternion.setFromUnitVectors(stand,aim.normalize())
   }
   hinge.rotation.x=-1.997*open
   lantern.position.copy(root.position);lantern.position.y+=h/2
   lantern.material.uniforms.opacity.value=.667*open+.115*hover
   for(const o of [body,lid,bow]){
    const u=o.material.uniforms
    u.flash.value.set(.231*open+.152*hover,.167*open+.093*hover,.065*open+.029*hover)
   }
  },
  hotspot(button,cam){
   if(!button)return
   const p=pos.copy(root.position).project(cam)
   const size=innerHeight*w*root.scale.x*cam.projectionMatrix.elements[5]*.631/cam.position.distanceTo(root.position)
   Object.assign(button.style,{left:((p.x+1)*50).toFixed(2)+'%',top:((1-p.y)*50).toFixed(2)+'%',width:Math.max(46,size).toFixed(2)+'px'})
  }
 }
}
function travel(i,from,to,t){
 if(from===to)return i===to?1:0
 if(i===from)return 1-clamp(t/(to<0?.63:.331))
 if(i===to)return clamp((t-(from<0?.452:.647))/(from<0?.548:.353))
 return 0
}
function orchard(renderer,lite){
 return mount('orchard',renderer,({scene,by})=>{
  scene.background=new T.Color(.044,.053,.074)
  const cam=new T.PerspectiveCamera(48,1,.041,31)
  const film=lens(renderer,scene,cam,lite)
  const count=document.querySelectorAll('[data-gift-photo]').length
  for(let i=count;i<plots.length;i++){
   for(const part of ['case','lid','bow'])by[part+i].visible=false
  }
  const gifts=plots.slice(0,count).map((_,i)=>parcel(scene,by,i))
  const pollen=motes(scene,[-2,-1.551,.367,4.5,3.761,2.406],145,[1,.702,.351],.0084)
  const fires=lights.filter(p=>p[1]<.06).map(p=>glow(scene,[p[0],p[1]-.04,p[2]],.57,[1,.514,.167],.12))
  glow(scene,[1.92,.378,2.61],5.99,[1,.443,.139],.244)
  const near=vec(0,0,0),far=vec(0,0,0)
  function draw({entry=1,x=0,y=0,t=0,present={},exit=0}){
   const {from=-1,to=-1,progress=1,ribbons=[]}=present
   const ar=innerWidth/innerHeight,phone=ar<.808
   const p=ease(entry)
   for(const [i,o] of gifts.entries()){
    const r=travel(i,from,to,progress)
    o.place(t,phone,ease(r/.651),ribbons[i])
   }
   const width=Math.max(phone?1.694:3.77,ar*(phone?3.11:2.157))
   const wide=36*3.52/width
   function pose(i){
    if(i<0)return [blend(phone?-.18:-.46,.11,p),blend(-4.15,-3.51,p),blend(1.38,1.638,p),blend(-.16,phone?0:-.047,p),.01,blend(1.399,phone?1.34:1.395,p),wide]
    const g=gifts[i],pt=g.root.position
    const a=g.angle,dist=phone?1.155:1.296
    return [pt.x+Math.sin(a)*dist,-pt.z-Math.cos(a)*dist,pt.y+.391,pt.x,-pt.z,pt.y+.158,Math.min(39,36*dist/Math.max(.697,ar*.678))]
   }
   const transit=from>=0&&to>=0&&from!==to
   const u=ease((progress-(transit?.126:to<0?.102:0))/(transit?.716:to<0?.898:.801))
   const A=pose(from),B=pose(to)
   const c=A.map((a,i)=>blend(a,B[i],u))
   const arc=Math.sin(Math.PI*u)
   if(transit){c[1]-=1.591*arc;c[2]+=.153*arc;c[6]-=2.97*arc}
   else c[0]+=arc*.137
   const close=from<0?to<0?0:u:to<0?1-u:1-arc*.814
   c[0]+=x*.154+.027*Math.sin(t*.386)+exit*.2
   c[2]+=y*.086+.011*Math.sin(t*.758)
   c[3]+=x*.04;c[5]+=y*.031
   pov(cam,...c,ar)
   cam.updateMatrixWorld()
   let lifted=0
   for(const [i,o] of gifts.entries()){
    const r=travel(i,from,to,progress)
    const lift=clamp((r-.393)/.607)
    lifted=Math.max(lifted,lift)
    o.photo.move(cam,o.root.position,o.angle,lift,o.root.scale.x,t)
    if(from<0&&to<0)o.hotspot(ribbons[i],cam)
    const state=o.photo.ready?'ready':'waiting'
    if(ribbons[i]&&ribbons[i].dataset.print!==state)ribbons[i].dataset.print=state
   }
   const focus=near.copy(vec(c[3],c[4],c[5]))
   focus.lerp(far.set(0,0,-.573).applyQuaternion(cam.quaternion).add(cam.position),ease(lifted))
   by.crown.rotation.z=.006*Math.sin(t*1.074)
   by.hedge.rotation.y=.006*Math.sin(t*.873)
   by.fern.rotation.y=.0081*Math.sin(t*1.171)
   fires.forEach((o,i)=>o.material.uniforms.opacity.value=.35+.081*Math.cos(1.71*t+i*1.891))
   pollen.update(t*.285,.924)
   film.render([focus.x,-focus.z,focus.y],.0097+.0036*close)
  }
  return {draw,dispose(){gifts.forEach(o=>o.photo.dispose());film.dispose()}}
 })
}


return {orchard}
})();
const unit_nocturne=(()=>{
const {mount,pov,pivot,vec,blend,smooth,ease}=unit_spatial;
const {unfold,moveCamera}=unit_correspondence;
const {motes,glow}=unit_air;
const {lens,pick}=unit_lens;






function nocturne(renderer,lite){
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

return {nocturne}
})();
const unit_fireworks=(()=>{
const {clamp}=unit_spatial;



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
function fireworks(scene,lite){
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

return {fireworks}
})();
const unit_inlet=(()=>{
const {fireworks}=unit_fireworks;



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
function inlet(renderer,city,boat){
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

return {inlet}
})();
const unit_pavilion=(()=>{
const {mount,pov,pivot,blend:mix,ease,smooth,clamp}=unit_spatial;
const {inlet}=unit_inlet;
const {motes,glow}=unit_air;





// v04 pavilion. Coordinates retained in metres: the river is at zero and the
// souvenir print is on the rail, 2.12 m above the surface.
function pavilion(renderer,lite){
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

return {pavilion}
})();
const unit_sets=(()=>{
;


// Camera-space relief from the depth estimate of each final exposure.
// Keep the original frame underneath during loading and on WebGL loss.
function sets(renderer,images,lite){
 const cache=new Map(),rect=[],cam=new T.Camera()
 const grid=new T.PlaneGeometry(1,1,lite?72:320,lite?44:192)
 function prepare(i){
  if(!i||i>13&&i!==21&&i!==22||i===7||cache.has(i))return
  const scene=new T.Scene(),url='media/'+(i===21?'daytrack4':i===22?'nighttrack4':window.routePlates[i][0])
  const u={seconds:{value:0},photo:{value:null},range:{value:null},crop:{value:new T.Vector4()},motion:{value:new T.Vector2()}}
  const entry={scene,u}
  cache.set(i,entry)
  const useCompact=i!==9&&lite&&window.__journeyEco===true
  Promise.all([images.loadAsync((useCompact?url.replace('media/','media/compact/'):url)+'.webp'),images.loadAsync(url+'-z.png')]).then(async ([map,depth])=>{
   await Promise.all([map,depth].map(t=>t.image.decode?.().catch(()=>{})))
   if(cache.get(i)!==entry){map.dispose();depth.dispose();return}
   map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy?.()||1)
   u.photo.value=map;u.range.value=depth
   const material=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,vertexShader:`
    uniform vec4 crop; uniform vec2 motion;
    uniform sampler2D range; varying vec2 tex;
    void main(){
     tex=uv;
     float d=texture2D(range,uv).r;
     vec2 pos=(uv-.5)*crop.zw+crop.xy;
     gl_Position=vec4(pos+motion*(d-.4),.8-d,1.);
    }`,fragmentShader:`
    varying vec2 tex; uniform sampler2D photo;
    uniform float seconds; uniform sampler2D range;
    void main(){
     vec4 col=texture2D(photo,tex);
     float depth=texture2D(range,tex).r;
     float wave=sin(18.*tex.x+5.*tex.y+seconds*.41)+.5*sin(33.*tex.x-13.*tex.y-seconds*.57);
     col.rgb*=1.+wave*.022*smoothstep(.15,.72,depth);
     gl_FragColor=col;
    }
   `})
   const mesh=new T.Mesh(grid,material);mesh.frustumCulled=false;scene.add(mesh)
   if([1,2,3,4,5,6,8,11,12].includes(i)){
    const dust=new T.BufferGeometry()
    const points=Float32Array.from({length:(lite?44:90)*3},()=>Math.random())
    dust.setAttribute('position',new T.BufferAttribute(points,3))
    const mat=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
     vertexShader:`uniform float seconds;uniform vec4 crop;uniform vec2 motion;varying float fade;
      void main(){
       float t=seconds*.24+position.x*41.;
       vec2 uv=position.xy+vec2(.014*sin(t),.018*cos(.7*t));
       vec2 v=(uv-.5)*crop.zw+crop.xy+motion*(.48+position.z);
       gl_Position=vec4(v,-.8,1.);
       gl_PointSize=(2.+9.*pow(position.z,5.))*min(crop.w*.5,2.);
       fade=(.2+.18*sin(t*1.9))*(1.-position.z*.65);
      }`,fragmentShader:`varying float fade;void main(){float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(1.,.81,.56,fade*(1.-smoothstep(.1,.5,r)));}`})
    const motes=new T.Points(dust,mat);motes.frustumCulled=false;scene.add(motes)
   }
  }).catch(()=>{if(cache.get(i)===entry)entry.failed=true})
 }
 function retain(i){
  for(const [j,e] of cache)if(i!==j){
   e.scene.children.forEach(o=>{o.material.dispose();if(o.isPoints)o.geometry.dispose()})
   e.u.photo.value?.dispose();e.u.range.value?.dispose();cache.delete(j)
  }
 }
 function draw(i,x,y,time,phase){
  prepare(i)
  const {scene,u}=cache.get(i)
  if(!rect[i]||!scene.children.length){renderer.clear();return}
  const [l,t,w,h]=rect[i],W=innerWidth,H=innerHeight
  u.seconds.value=time/1000
  u.crop.value.set((l*2+w)/W-1,1-(t*2+h)/H,w*2/W,h*2/H)
  const drift=time?Math.sin(time*.00046)*.008:0
  if(phase==='rail')u.motion.value.set(x*.64,0)
  else if(i===10)u.motion.value.set(0,0)
  else u.motion.value.set(x*.24+drift,-y*.21+drift*.48)
  renderer.render(scene,cam)
  return true
 }
 return {draw,prepare,retain,bounds:(i,...v)=>rect[i]=v}
}

return {sets}
})();
const unit_salon=(()=>{
const {motes,glow}=unit_air;
const {loadSet,blend,smooth,ease,pivot,pov}=unit_spatial;




const bay=3.96,end=bay*4+3.8
const {sin,cos,PI,atan2}=Math
// Continuous eye-level path. Each stop is also the exact start of the next turn.
function pose(segment,t){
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
function salon(renderer,photos,refresh){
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

return {pose,salon}
})();
const unit_world=(()=>{
const {hours}=unit_hours;
const {morn}=unit_morn;
const {orchard}=unit_orchard;
const {nocturne}=unit_nocturne;
const {pavilion}=unit_pavilion;
const {sets}=unit_sets;
const {salon}=unit_salon;









function create(lite){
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


return {create}
})();
export const create=unit_world.create; export {T};
