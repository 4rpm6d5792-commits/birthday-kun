// The two reliefs were lit on the same desk. Keep the edge visible while turning.
;(()=>{
 const page=document.getElementById('p01'),button=document.getElementById('keepsake')
 const medal=button.querySelector('.die'),quiet=matchMedia('(prefers-reduced-motion:reduce)')
 for(let z=-4;z<=4;z++){
  const rim=document.createElement('span')
  rim.className='rim';rim.style.transform='translateZ('+z+'px)'
  medal.append(rim)
 }
 let angle=0,drag,handled=false,light=0
 function turn(a,swipe=false){
  angle=a
  medal.style.transitionDuration=swipe||quiet.matches?'0s':'.93s'
  medal.style.transform='rotateY('+a+'deg)'
  button.setAttribute('aria-pressed',String(Math.abs(Math.round(a/180))%2===1))
  if(!swipe&&!quiet.matches)button.animate([{transform:'translateY(0)'},{transform:'translateY(-9%) scale(1.085)',offset:.32},{transform:'translateY(0)'}],{duration:820,easing:'ease-out'})
 }
 function flip(){
  if(drag)handled=true
  turn((Math.round(angle/180)+1)*180)
 }
 button.onpointerdown=e=>{
  if(!e.isPrimary||e.button)return
  drag={x:e.clientX,angle,id:e.pointerId};handled=false;button.setPointerCapture(e.pointerId)
 }
 button.onpointermove=e=>{
  if(drag?.id!==e.pointerId||quiet.matches)return
  const d=e.clientX-drag.x
  if(Math.abs(d)>5||handled){
   handled=true;turn(drag.angle+d*180/button.offsetWidth,true)
  }
 }
 button.onlostpointercapture=()=>{
  if(drag&&handled&&angle%180)turn(Math.round(angle/180)*180)
  drag=null
 }
 button.onclick=e=>{if(!handled||e.detail===0)flip();handled=false}
 document.getElementById('p01-btn-spin').onclick=flip
 document.getElementById('p01-btn-tint').onclick=()=>{
  page.dataset.light=light=(light+1)%3
 }
})()
