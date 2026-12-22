// Chapter 13. Time is supplied by the journey clock, which stops with the reader.
window.riverFestival=score=>{
 const colours=[[1,.59,.172],[1,.225,.238],[.66,.798,1],[1,.381,.543],[1,.793,.48]]
 // Launch time, horizontal position, rise above the skyline, radius, colour.
 const display=[
  [.48,.46,.376,.218,0],[1.58,.657,.302,.138,3],[2.04,.322,.273,.129,4],
  [3.48,.514,.393,.24,1],[3.67,.49,.374,.094,4],
  [5.85,.27,.286,.114,2],[6.12,.71,.3,.121,2],[6.94,.498,.382,.233,0],
  [8.31,.35,.282,.132,3],[8.75,.639,.336,.159,4],
  [10.13,.495,.398,.244,3],[10.46,.497,.388,.113,4],
  [11.4,.277,.295,.109,0],[11.56,.724,.274,.111,0],[12.46,.521,.37,.249,0]
 ]
 let start=-1,index=0,seed=0,queue=[],last=-1e6,top,ctx,reduced=false
 function plan(at,x,rise,r,k){
  const id=++seed
  queue.push({at,x,rise,r,k,id,tint:colours[k],fall:k===0||k===4,lift:.73+1.98*r})
  if(queue.length>12)queue.shift()
 }
 function begin(t,less,replay=false){
  reduced=less;queue=[];if(!replay)seed=0
  start=t;index=0;last=-1e6
  if(reduced)for(const q of display.slice(0,3))plan(...q)
 }
 function tap(x,y,t){
  if(start<0||t-last<310)return
  last=t
  if(reduced)queue.shift()
  const u=Math.min(.806,Math.max(.194,x)),v=Math.min(.416,Math.max(.213,.681-y))
  plan(reduced?1.3:t/1000-start/1000,u,v,.119+.202*v,(seed+2)%5)
 }
 function stop(){
  start=-1;queue=[]
  if(top)top.hidden=true
 }
 function frame(now){
  if(start<0)return []
  const t=reduced?3.61:(now-start)*.001
  if(!reduced){
   if(t>16.5){
    const lap=16.3
    for(const q of queue)q.at-=lap
    start+=lap*1000;index=0
    return frame(now)
   }
   while(index<display.length&&display[index][0]<=t)plan(...display[index++])
  }
  queue=queue.filter(q=>t-q.at-q.lift<4.34)
  for(const q of queue){
   q.age=t-q.at-q.lift;q.fly=1+q.age/q.lift
   if(!reduced&&!q.sent&&q.fly>=0){q.sent=true;if(q.fly<.22)score.play('fuse')}
   if(!reduced&&!q.heard&&q.age>=.236){q.heard=true;if(q.age<.48)score.play(q.fall?'willow':'peony')}
  }
  return queue
 }
 // A small procedural alternative for devices unable to create a 3-D context.
 function fallback(packets,visible){
  if(!visible||!packets.length){if(top)top.hidden=true;return}
  if(!top){
   top=document.createElement('canvas');top.id='riverLights'
   document.getElementById('scene').append(top);ctx=top.getContext('2d')
  }
  if(!ctx)return
  const W=innerWidth,H=innerHeight,unit=Math.min(W,H)
  top.hidden=false
  if(W!==top.width||H!==top.height){top.width=W;top.height=H}
  ctx.clearRect(0,0,W,H);ctx.globalCompositeOperation='lighter'
  for(const q of packets){
   const {tint,id,x,r,rise,age}=q,X=x*W,Z=.638*H-rise*unit,R=r*unit
   ctx.strokeStyle='rgb('+tint.map(c=>Math.round(c*255)).join(',')+')'
   ctx.shadowColor=ctx.strokeStyle;ctx.shadowBlur=4
   if(age<0){
    const f=q.fly
    ctx.globalAlpha=.91;ctx.beginPath();ctx.moveTo(X,Z+rise*unit*(1-f)**1.48)
    ctx.lineTo(X,Z+rise*unit*(1.18-f)**1.48);ctx.stroke();continue
   }
   for(let i=1;i<142;i++){
    const a=i*2.4+id,d=R*Math.sqrt(1-(i/71-1)**2),tx=Math.cos(a)*d,ty=Math.sin(a)*d
    ctx.beginPath()
    for(let k=0;k<6;k++){
     const t=Math.max(0,age-.076*k),e=1-Math.exp(-2.48*t)
     ctx.lineTo(X+tx*e+t*R*.045,Z+ty*e+.152*R*t*t)
    }
    ctx.globalAlpha=Math.max(0,Math.min(1,1.31-age*.51+.21*Math.sin(i*24+age*14)))
    ctx.stroke()
   }
  }
 }
 return {begin,tap,frame,stop,fallback}
}
