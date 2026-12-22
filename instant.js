import * as T from './vendor/three.module.js'
import {smooth,ease,blend} from './spatial.js'

// The original photograph occupies the print area. Keep its aspect even for
// the sixth print, which is a much smaller scan than her other photographs.
export function keepsake(scene,i,photo,caption){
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

