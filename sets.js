import * as T from './vendor/three.module.js'

// Camera-space relief from the depth estimate of each final exposure.
// Keep the original frame underneath during loading and on WebGL loss.
export function sets(renderer,images,lite){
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
