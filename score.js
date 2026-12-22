// A separate bus keeps the journey audible while the chapter scripts sleep.
window.makeScore=()=>{
 let ctx=window.entryBus,bed,buffer,enabled=false
 function set(on){
  enabled=on
  if(!ctx||!on){if(ctx)ctx.suspend().catch(()=>{});return}
  ctx.resume().catch(()=>{})
 }
 function unlock(){
  if(!enabled)return
  try{ctx??=new (window.AudioContext||window.webkitAudioContext)();set(true)}catch{}
 }
 function stop(){
  if(!bed)return
  const t=ctx.currentTime
  bed.gain.cancelScheduledValues(t);bed.gain.setTargetAtTime(0,t,.07);bed=null
 }
 function play(name,duration=0){
  if(!enabled||!ctx||ctx.state!=='running')return
  const now=ctx.currentTime,dest=duration?ctx.createGain():ctx.destination
  if(duration){stop();bed=dest;bed.connect(ctx.destination)}
  function voice(freq,end,len,vol,delay=0,type='sine',attack=.015){
   const t=now+delay,g=ctx.createGain()
   let src,f
   if(type==='noise'){
    if(!buffer){
     buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
     const a=buffer.getChannelData(0)
     for(let j=0;j<a.length;j++)a[j]=Math.random()*2-1
    }
    src=ctx.createBufferSource();src.buffer=buffer;src.loop=true
    const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.Q.value=.55
    src.connect(filter).connect(g);f=filter.frequency
   }else{src=ctx.createOscillator();src.type=type;src.connect(g);f=src.frequency}
   f.setValueAtTime(freq,t);f.exponentialRampToValueAtTime(end,t+len)
   g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+attack)
   g.gain.exponentialRampToValueAtTime(.00001,t+len)
   g.connect(dest);src.start(t);src.stop(t+len+.02)
  }
  if(name==='chimes'){
   voice(988,985,1.88,.058,0)
   voice(1479,1477,1.46,.028,.074)
   voice(1982,1980,1.1,.013,.086)
  }
  if(name.startsWith('star')){
   const f=[659.25,783.99,880,987.77,1318.51][+name[4]]||880
   voice(f,f*.999,1.93,.072)
   voice(f*2.002,f*2,.67,.023,.019)
  }
  if(name==='shutter'){
   for(const d of [.164,.243]){
    voice(5480,770,.042,.136,d,'noise',.001)
    voice(328,141,.068,.055,d,'sine',.002)
   }
   voice(914,1814,.221,.034,.388,'noise',.028)
  }
  if(name==='winding'){
   for(const d of [.028,.191,.30,.379,.436,.48,.53,.615,.762,1.026])
    voice(4210,1433,.032,.067,d,'noise',.001)
   voice(1174,1174,.84,.021,1.064)
  }
  if(name==='click'){voice(990,760,.16,.026);voice(2350,850,.075,.038,0,'noise')}
  if(name==='paper'){
   // A wax seal coming free, the flap catching the air, then linen on linen.
   voice(740,183,.104,.07,.38,'noise',.002)
   voice(3750,1520,.162,.026,.407,'noise',.007)
   voice(237,113,.143,.018,.4)
   voice(1120,3800,.499,.027,.553,'noise',.196)
   voice(5320,1374,.402,.031,.787,'noise',.073)
   voice(607,2300,.664,.046,1.022,'noise',.194)
   voice(4160,1760,.55,.026,1.25,'noise',.07)
  }
  if(name==='unwrap'){
   voice(440,182,.161,.068,.005,'noise',.002)
   voice(6700,2600,.327,.042,.021,'noise',.071)
   voice(3050,420,.531,.084,.193,'noise',.16)
   ;[784,988,1175,1568].forEach((f,i)=>voice(f,f,1.63,.038,.19+i*.109))
  }
  if(name==='gift'||name==='candle'){
   voice(3900,420,.86,.095,0,'noise',.12)
   if(name==='gift')[784,988,1175,1568].forEach((f,i)=>voice(f,f,1.6,.047,i*.103))
  }
  if(name==='fuse'){
   voice(2450,346,.84,.051,0,'noise',.065)
   voice(137,44,.32,.027,0,'sine',.024)
   voice(620,1356,.857,.007,.103,'sine',.34)
  }
  if(name==='willow'||name==='peony'){
   const large=name==='willow',k=(large?1:1.27)*(.965+Math.random()*.082)
   voice(4070,287,.185,.162,0,'noise',.002)
   voice(556*k,46,.946,.54,.008,'noise',.013)
   voice(128*k,33*k,.639,.096,.016,'sine',.012)
   for(const [after,amp] of [[.132,.163],[.29,.098],[.436,.078]]){
    voice(773,67,1.52,amp,after,'noise',.053)
   }
   if(large)for(let j=0;j<11;j++)voice(2600+Math.random()*1550,710,.081,.021,.53+Math.random()*1.29,'noise',.002)
  }
  if(name==='move')voice(520,1650,1.9,.145,0,'noise',.55)
  if(name==='jet'||name==='train'){
   const jet=name==='jet'
   voice(260,1250,duration,.36,0,'noise',duration*.27)
   voice(jet?84:62,jet?46:49,duration,.061,0,'triangle',duration*.27)
   voice(jet?645:380,185,duration*.62,.22,duration*.34,'noise',.6)
   if(jet)voice(530,305,6,.012,0,'sine',2.3)
   else for(let t=.24;t<duration-.38;t+=.53)for(const offset of [0,.11]){
    voice(151,60,.22,.035,t+offset)
    voice(1950,260,.19,.085,t+offset,'noise')
   }
  }
 }
 return {set,play,unlock,stop}
}
