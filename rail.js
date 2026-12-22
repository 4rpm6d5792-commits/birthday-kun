import * as T from './vendor/three.module.js'

// Distances in metres. The carriage and bridge use separate instance batches.
export function railway(renderer){
 const set=new T.Scene(),eye=new T.PerspectiveCamera(35,1,.15,390)
 const cars=new T.Group(),deck=new T.Group();set.add(cars,deck)
 const sky=new T.HemisphereLight(0xfff7eb,0x746958,1.9)
 const sun=new T.DirectionalLight(0xffd599,3.1);sun.position.set(6,7,2)
 set.add(sky,sun)
 const box=new T.BoxGeometry(),wheel=new T.CylinderGeometry(1,1,1,24)
 const batches=new Map(),dummy=new T.Object3D()
 let parent=deck
 function part(c,x,y,z,w,h,d,geo=box,rot=0){
  const key=[parent.id,c,geo.id].join('/')
  if(!batches.has(key))batches.set(key,{c,parent,geo,ms:[]})
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(geo===wheel?Math.PI/2:0,0,rot)
  dummy.updateMatrix();batches.get(key).ms.push(dummy.matrix.clone())
 }
 const iron=0x242622,edge=0x82786b,body=0x204439,trim=0xd9b767,roof=0x77776c
 part(0x776e60,0,-.52,0,320,.82,5.5)
 part(iron,0,-.3,2.74,320,.37,.1)
 for(let i=-32;i<=32;i++){
  const x=i*4
  if(i%5===0){
   part(0x655f55,x,-10,0,3.1,19,4)
   part(0x544f45,x,-1.35,0,5,.87,4.8)
   for(const s of [-1,1])part(0x6c665b,x+2*s,-1.68,0,3.7,.65,4.6,box,s*.55)
  }
  for(let j=0;j<6;j++)part(iron,x+j*.667,.03,0,.23,.2,3.4)
  for(let j=0;j<2;j++)part(iron,x+j*2,.43,2.62,.053,1.08,.05)
  if(i%6===0){
   part(iron,x,3.1,-2.42,.16,6.5,.16)
   part(edge,x,6,-.94,.09,.09,3.4)
  }
 }
 for(const y of [.28,.89,5.85,6.31])part(iron,0,y,y<1?2.62:0,320,.043,.04)
 for(const z of [-.73,.73])part(edge,0,.17,z,320,.17,.082)
 const profile=new T.Shape()
 profile.moveTo(-1.55,0)
 profile.bezierCurveTo(-1.5,.65,1.5,.65,1.55,0)
 profile.closePath()
 const shell=new T.ExtrudeGeometry(profile,{depth:20.96,bevelEnabled:false,curveSegments:32})
 shell.translate(0,0,-10.48).rotateY(Math.PI/2)
 parent=cars
 for(let i=0;i<9;i++){
  const x=-i*21.3
  part(iron,x,1,0,21.28,.52,2.65)
  part(body,x,2.47,0,20.94,2.68,3.08)
  part(roof,x,3.77,0,1,1,1,shell)
  part(iron,x,3.75,0,21,.072,3.17)
  part(edge,x,3.8,0,21,.04,3.16)
  part(trim,x,1.8,0,21,.023,3.11)
  part(iron,x,1.2,0,21,.12,3.13)
  for(const z of [-.9,-.62,-.36,0,.36,.62,.9])part(edge,x,4.26-.179*z*z,z,20.93,.032,.032)
  for(const side of [-1,1]){
   for(let j=-8;j<=8;j++)part(iron,x+side*5.44+j*.12,4.47,0,.06,.025,1.1)
   for(let j=0;j<3;j++)part(edge,x+side*9.53,1.18-j*.18,1.5+j*.055,1.15,.045,.27)
   part(iron,x+side*10.5,2.34,0,.25,2.96,2.7)
  }
  for(const y of [1.93,3.48])part(trim,x,y,0,20.97,.086,3.105)
  for(const dx of [-8,8]){
   part(iron,x+dx,.76,0,3.8,.49,2.86)
   for(const u of [-1.14,1.14]){
    part(iron,x+dx+u,.63,1.1,.47,.23,.47,wheel)
    part(edge,x+dx+u,.63,1.3,.18,.23,.18,wheel)
   }
   part(edge,x+dx*.68,4.34,0,2.25,.25,1.44)
  }
  part(iron,x,.73,0,7,.61,2.1)
  for(let j=-5;j<=5;j++){
   const u=x+j*1.53
   part(iron,u,2.75,1.55,1.28,1.28,.08)
   part('window',u,2.75,1.6,1.15,1.14,.031)
   part(iron,u,3.03,1.63,1.19,.048,.027)
   part(edge,u,2.11,1.59,1.3,.05,.06)
  }
  for(const s of [-1,1]){
   part(iron,x+s*9.53,2.38,1.56,1.27,2.46,.03)
   part(body,x+s*9.53,2.38,1.59,1.19,2.39,.035)
   part('window',x+s*9.53,2.91,1.62,.69,.88,.04)
   part(edge,x+s*8.84,1.86,1.64,.048,1.44,.05)
  }
  part(trim,x,1.64,1.55,.84,.19,.04)
 }
 const loader=new T.TextureLoader()
 const views=['valley4','river4'].map(name=>{
  const tex=loader.load((renderer.mobile?'media/compact/':'media/')+name+'.webp')
  tex.wrapS=T.MirroredRepeatWrapping
  return tex
 })
 const panes={night:{value:0},travel:{value:0},landscape:{value:views[0]}}
 const glass=new T.ShaderMaterial({uniforms:panes,
  vertexShader:`varying vec2 st;varying float id;varying vec3 pos;
   void main(){
    id=fract(sin(instanceMatrix[3].x*24.326)*873.28);st=uv;
    vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);
    pos=w.xyz;
    gl_Position=projectionMatrix*viewMatrix*w;
   }`,
  fragmentShader:`uniform float night,travel;uniform sampler2D landscape;
   varying float id;varying vec2 st;varying vec3 pos;
   void main(){
    vec3 ray=normalize(pos-cameraPosition);
    vec2 uv=vec2(.56+ray.x*.64+pos.x*.013+travel*.42,.55+ray.y*.98+st.y*.09);
    vec3 hill=texture2D(landscape,uv).rgb;
    vec2 inside=st+ray.xy*.34;
    float shade=.52+.48*smoothstep(.0,.83,st.y);
    float blind=smoothstep(.72,.73,st.y-id*.25);
    float seat=1.-smoothstep(.17,.19,length(max(abs(inside-vec2(.65,.035))-vec2(.08,.13),0.)));
    float curtain=(1.-smoothstep(.0,.015,inside.x-.24*id))*(.67+.25*sin(inside.x*95.));
    vec3 cabin=mix(vec3(.09,.16,.16),vec3(1.,.69+.18*id,.39+.2*id)*(.47+.67*id),night);
    cabin*=shade*(1.-.55*blind)*(1.-.84*seat)*(1.-.78*curtain);
    float fresnel=pow(1.-abs(ray.z),3.);
    vec3 reflection=hill*vec3(.73,.9,.96)+vec3(.06,.095,.13);
    gl_FragColor=vec4(mix(cabin,reflection,(.61-.39*night)+.37*fresnel),1.);
   }`})
 const grain=document.createElement('canvas');grain.width=512;grain.height=128
 const pen=grain.getContext('2d'),pixels=pen.createImageData(512,128)
 for(let x=0;x<512;x++){
  const wear=Math.random()*13
  for(let y=0;y<128;y++){
   const off=(y*512+x)*4
   const val=206+30*Math.sin(Math.PI*y/128)+Math.random()*19-wear
   pixels.data.set([val,val,val,255],off)
  }
 }
 pen.putImageData(pixels,0,0)
 const enamel=new T.CanvasTexture(grain)
 for(const {parent,geo,c,ms} of batches.values()){
  const mesh=new T.InstancedMesh(geo,c==='window'?glass:new T.MeshStandardMaterial({color:c,map:enamel,roughness:.56}),ms.length)
  ms.forEach((m,i)=>mesh.setMatrixAt(i,m));parent.add(mesh)
 }
 return (f,p)=>{
  const night=f===2
  sky.color.set(night?0x98b7ff:0xfff7eb);sky.intensity=night?.45:1.9
  sun.intensity=night?.34:3
  panes.landscape.value=views[night?1:0]
  panes.night.value=night?1:0;panes.travel.value=p
  cars.position.x=24+108*p
  eye.aspect=innerWidth/innerHeight;eye.fov=34-14*p;eye.updateProjectionMatrix()
  eye.position.set(21+18*p,7.8-8*p,25-27*p)
  const follow=T.MathUtils.smootherstep(p,.19,.47),target=cars.position.x-47.19
  eye.position.lerp(new T.Vector3(target+.4,2.87,4.25),follow)
  eye.lookAt(T.MathUtils.lerp(17*p,target,follow),3.4-.65*follow,1.6*follow)
  renderer.render(set,eye)
 }
}
