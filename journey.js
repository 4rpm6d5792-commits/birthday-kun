(()=>{
'use strict'
const el=id=>document.getElementById(id), $=s=>document.querySelector(s)
const [gate,stopView,reader,insert,route,prev,next,enter,scene,ride,video,audio,rest,door,end]=[el('stationery')?'stationery':'gate','stop','reader','insert','route','prev','next','enter','scene','window','window video','audio','rest','threshold','filmEnd'].map(id=>$('#'+id))
const arrival=el('arrival'),skip=el('skip')
let lifting=-1,proof=-1,holdPlate=false,intro3D=false,introStart=0
const seal={x:0,y:0}
const paper={rect:null,pose:''},leaf=el('leaf')
function dock(){
 document.body.classList.remove('preparing')
 waiting()
 document.body.classList.remove('proof')
 arrival.pause();arrival.hidden=true;gate.hidden=true
 if(gate.id==='stationery'){document.body.classList.remove('locked');gate.remove()}
 ch=1;shot=null;dx=dy=wantX=wantY=dolly=step=0
 showView(a,1)
 a.classList.remove('balcony')
 land();project(a,1,1,0,0)
}
function startIntro(){
 if(reduce.matches||saving)return dock()
 document.body.classList.add('preparing')
 introStart=performance.now()
 ch=1;state('intro');if(!lite||!slowLink())document.body.classList.add('proof')
 el('location').textContent=labels[ch];el('place').textContent=names[ch]
 $('#enter span').textContent=actions[ch]
 showView(a,1)
 project(a,1,1,0,0)
}
skip.onclick=skipShot
function skipShot(){
 if(phase==='intro')dock()
 else if(shot){shot.skipped=true;shot.start=clock-shot.duration-1}
}
const lite=matchMedia('(pointer:coarse),(max-width:760px)').matches
const reduce={matches:matchMedia('(prefers-reduced-motion:reduce)').matches}
let saving=!!navigator.connection?.saveData
const notice=document.createElement('div')
notice.id='sceneWait'
notice.setAttribute('role','status')
notice.hidden=true
document.body.append(notice)
function waiting(label=''){
 if(notice.textContent!==label)notice.textContent=label
 if(notice.hidden===!!label)notice.hidden=!label
}
// Observe the existing stream without a second network request or an extra copy.
function tracked(response,job){
 const total=Number(response.headers.get('content-length'))
 if(!total||!response.body||!window.TransformStream)return response
 let bytes=0
 const body=response.body.pipeThrough(new TransformStream({
  transform(chunk,controller){
   bytes+=chunk.byteLength
   job.percent=Math.min(100,Math.round(100*bytes/total))
   job.lastByte=performance.now()
   controller.enqueue(chunk)
  }
 }))
 return new Response(body,{headers:response.headers,status:response.status})
}
const opening={}
const names=['','示例标题','示例标题','这里是示例文字，可','示例标题','占位标题','这里是示例文字，可','章节示例','章节示例','示例标题','占位标题','场景示例','场景示例','示例文字']
const actions=['','章节示例','示例标题','示例文字','示例标题','占位标题','场景示例','场景示例','章节示例','示例文字','场景示例','场景示例','章节示例','占位标题']
const onward=['','章节示例','示例标题','场景示例','示例文字','占位标题','示例标题','章节示例','章节示例','示例标题','场景示例','示例标题','示例标题','场景示例']
const labels=['','章节示例','场景示例','这里是示例文字，可替','这里是示例文字，可替','这里是示例文字，可替','这里是示例文字，可替换','这里是示例文字，可替换','这里是示例文字，可替','这里是示例文字，可替','这里是示例文字，可替换','这里是示例文字，可替换','这里是示例文字，可替换','这里是示例文字，可']
const photos=['547d536b78','ef6d6b8cf3','dd458a6faf','5a09aecb77','5d3e9207d6','1a0e69094f','ba2b88fa9d','dec5ebc126']
const captions=['占位标题','示例文字','场景示例','场景示例','示例文字','章节示例','章节示例','示例文字']
const photo=i=>i===4?'assets/field-hd.jpg':'assets/img-'+photos[i]+'.jpg'
window.galleryPhotos=[7,4,1,0,3].map(photo)
const empty='<div class="empty"><div></div>NO.09</div>'
const num=n=>String(n).padStart(2,'0')
const plates=window.routePlates,stops=plates.map(v=>v?.slice(2,5))
const films={2:0,3:1,9:2}
const cabins=['flight','express','sleeper']
const media=lite?'media/compact/':'media/'
const cover='PREVIEW_ASSET'
const hiMedia=()=>lite&&slowLink()?'media/compact/':'media/'
const src=i=>i===1?cover:(i===9?'media/':hiMedia())+plates[i][0]+'.webp'
const fullSrc=i=>hiMedia()+plates[i][0]+'.webp'
const ar=i=>[5,6,7,8].includes(i)?1.1:1619/971
const fire=document.createElement('div')
fire.id='wicks';fire.innerHTML='<i></i><i></i>';scene.append(fire)
const orchard=document.createElement('section')
orchard.id='orchard'
orchard.innerHTML='<p>示例标题<output></output></p>'
document.body.append(orchard)
// Position, branch height and relative size in the opening composition.
const gifts=[[.23,.425,.23,1.04],[.5,.37,.19,.91],[.77,.436,.16,.95],[.26,.668,.23,1.01],[.51,.715,.21,.88],[.74,.654,.16,1.05]]
function syncGifts(){
 const opened=window.__giftTree?.getState().opened||[]
 orchard.querySelector('output').textContent=opened.length+' / '+gifts.length
 for(const [i,btn] of ribbons.entries()){
  btn.dataset.seen=opened.includes(i)
  btn.style.setProperty('--delay',(-i*1.21)+'s')
  btn.lastChild.lastChild.textContent=opened.includes(i)?'✓':i+1
  btn.setAttribute('aria-label',(opened.includes(i)?'占位标题':'示例文字')+'示例标题'+(i+1)+'示例文字')
 }
}
const ribbons=gifts.map((_,i)=>{
 const btn=document.createElement('button')
 btn.style.setProperty('--parcel','url(media/keepsake'+i+'.webp)')
 btn.innerHTML='<span class=suspension aria-hidden=true><span class=parcel></span><span class=seal></span></span>'
 orchard.append(btn)
 btn.onclick=async()=>{
  await window.__ensureChapterLoaded('p11')
  flyGift(i)
 }
 return btn
})
let focusGift=-1,glide=null
function flyGift(i){
 if(phase!=='read'||ch!==11)return
 glide={from:focusGift,to:i,start:clock,duration:reduce.matches?1:i<0?1480:focusGift<0?2390:3070}
 orchard.inert=true
 stationary=false
 if(i>=0)score.play('move')
}
window.flyGift=flyGift
new MutationObserver(()=>{
 syncGifts()
 if(!el('p11Modal').open&&!glide&&focusGift>=0)flyGift(-1)
}).observe(el('p11Modal'),{attributes:true,attributeFilter:['open']})
syncGifts()
const cabin=el('cabin')
for(const layer of [el('incoming'),el('vista')]){
 const frame=document.createElement('div')
 frame.className='rail-film';frame.setAttribute('aria-hidden','true')
 frame.innerHTML=empty
 layer.append(frame)
}
// Opt-in camera reel lives on a separate URL. It never enters chapter content.
const demo=new URLSearchParams(location.search).get('reel')==='1'
let depart=Infinity
if(demo){
 document.body.classList.add('reel')

}
let subject,origin

const limit=(x,l=0,h=1)=>Math.min(h,Math.max(l,x))
const ease=x=>(x=limit(x),limit(x*x*x*(10+x*(-15+6*x))))
const mix=(a,b,k)=>a+(b-a)*k
const cache=new Map()
let a=el('vista'),b=el('incoming'),ch=0,phase='gate',paused=false,music=true,world
let clock=0,last,shot,dx=0,dy=0,wantX=0,wantY=0,drag,step=0,dolly=0
function state(v){skip.hidden=!['intro','loading','moving','walking','final'].includes(v);phase=v;document.body.dataset.state=v;document.body.dataset.chapter=ch}
function decoded(url){
 if(!cache.has(url)){
  const im=new Image()
  im.decoding='async';im.src=url
  const load=im.decode().then(()=>im).catch(()=>{
   if(cache.get(url)===load)cache.delete(url)
   return null
  })
  cache.set(url,load)
 }
 return cache.get(url)
}
const views=new WeakMap(),underpaint=/*THUMBS*/[]
function showView(layer,i){
 if(views.get(layer)?.id===i)return
 const view={id:i}
 views.set(layer,view)
 layer.style.backgroundImage=underpaint[i]?'url('+underpaint[i]+')':'none'
 layer.querySelector('.exposure')?.remove()
 layer.style.backgroundColor=['#36201a','#352218','#392618','#222726','#31211c','#241d19','#372119','#301d13','#161e29','#0e1827','#221711','#30201a','#251515','#121621'][i]
 // Each layer owns its result even if a visitor skips two chapters on a slow link.
 async function paint(){
  const primary=src(i)
  const im=await decoded(primary)||await decoded((primary.includes('/compact/')?'media/':'media/compact/')+plates[i][0]+'.webp')
  if(views.get(layer)!==view)return
  if(!im){
   if(!view.retry){view.retry=true;setTimeout(()=>{if(views.get(layer)===view)paint()},2400)}
   return
  }
  im.alt='';im.className='exposure';layer.append(im)
  if(!reduce.matches&&Number(layer.style.opacity||1)>.1)im.animate([{opacity:0},{opacity:1}],{duration:390})
  // Mobile Ch1 uses inline PREVIEW_ASSET for instant zero-delay unlock, then smoothly swaps to crisp HD plate after first paint.
  if(i===1&&primary===cover){
   // The 3D set covers this plate. Do not race it for bandwidth on unlock.
   setTimeout(async()=>{
    if(views.get(layer)!==view||document.body.dataset.set==='1')return
    const hd=await decoded(fullSrc(1))
    if(!hd||views.get(layer)!==view||document.body.dataset.set==='1')return
    hd.alt='';hd.className='exposure'
    layer.append(hd)
    const old=im
    if(!reduce.matches){
     const anim=hd.animate([{opacity:0},{opacity:1}],{duration:320})
     anim.onfinish=()=>{if(old!==hd&&old.parentNode===layer)old.remove()}
    }else if(old!==hd&&old.parentNode===layer)old.remove()
   },phase==='intro'?4500:280)
  }
 }
 paint()
}
let warmup
function preload(i){
 clearTimeout(warmup)
 if(!plates[i]||saving)return
 if(i===6&&world)primeSet('gallery8')
 if(i===9&&!reduce.matches)warmFilm(films[9])
 warmup=setTimeout(()=>{
  if(ch!==i-1||shot)return
  if(!lite||films[ch]==null||reel?.ready)decoded(src(i))
  if(!lite||[5,7,8,9,11,12,13].includes(i))world?.prepare(i)
  if(i===8&&!world?.hasGallery())decoded(media+'threshold.webp')
 },i===7||i===9?160:620)
}
const caption=$('#window span'),atlas=el('atlas')
let reel
const filmURL=f=>'media/crossing/'+(innerWidth<innerHeight*.81?'p_':'')+['air','day','night8'][f]
function measureKbps(){
 const samples=[]
 for(const e of performance.getEntriesByType('resource')){
  if(!e.name.startsWith(location.origin))continue
  if(!e.transferSize||e.transferSize<32768||e.deliveryType==='cache')continue
  if(!e.responseStart||e.responseEnd<e.responseStart)continue
  const dl=Math.max(1,e.responseEnd-e.responseStart)
  samples.push(e.transferSize/dl)
 }
 if(!samples.length)return 0
 const recent=samples.slice(-6).sort((a,b)=>a-b)
 return recent[recent.length>>1]
}
function netBand(){
 const c=navigator.connection
 if(c?.saveData||/2g/.test(c?.effectiveType||''))return 'eco'
 // Fall back to the measured unlock speed if the resource timings are unavailable.
 const kbps=measureKbps()
 if(!lite&&!kbps)return window.pocketSets?'eco':'clear'
 if(kbps>0){
  if(kbps<260)return 'eco'
  if(kbps>=650)return 'clear'
  return 'std'
 }
 if(c?.downlink>0){
  if(c.downlink<1.8)return 'eco'
  if(c.downlink>=5)return 'clear'
  return 'std'
 }
 return 'std'
}
function slowLink(){
 const eco=netBand()==='eco'
 window.__journeyEco=eco
 return eco
}
// Own one complete-Blob prefetch (~3 MB HD on desktop, ~2.3 MB / ~350 KB on mobile) so playback runs
// from local RAM with ZERO cross-ocean buffering freezes; falls back smoothly to HTTP Range if clicked early.
function warmFilm(f){
 if(f==null||reduce.matches)return
 const url=filmURL(f)
 if(reel?.url===url)return
 releaseFilm()
 const scene=reel={url,f,controller:new AbortController(),ready:false}
 const band=netBand()
 const tier=f===2&&band==='std'&&measureKbps()>=(url.endsWith('/p_night8')?390:570)?'clear':band
 window.__journeyEco=tier==='eco'
 scene.tier=tier
 scene.eco=tier==='eco'
 const suffix=tier==='clear'?'-clear':tier==='eco'?'-eco':''
 const fetchTier=(sfx,allowStdRetry)=>{
  const request=url+sfx+'.mp4?v='+(f===2?25:22)
  fetch(request,{signal:scene.controller.signal,priority:'high'}).then(r=>{
   if(!r.ok)throw Error('film '+r.status)
   return tracked(r,scene).blob()
  }).then(blob=>{
   if(reel!==scene||scene.direct)return
   if(blob.size<1000)throw Error('short film')
   scene.blob=URL.createObjectURL(blob)
   scene.ready=true
   video.src=scene.blob
   video.preload='auto'
   video.load()
   if(shot?.f===f&&!paused&&!shot.skipped)playFilm(shot)
  }).catch(()=>{
   if(reel!==scene||scene.controller.signal.aborted)return
   if(allowStdRetry&&sfx==='-clear'){
    scene.tier='std';scene.eco=false
    fetchTier('',false)
   }else streamFilm(scene,!lite)
  })
 }
 fetchTier(suffix,tier==='clear')
}
function streamFilm(scene,useStd=false,useClear=false){
 if(!scene||scene!==reel)return
 scene.direct=true
 scene.controller.abort()
 video.preload='auto'
 const sfx=useClear?'-clear':useStd?'':'-eco'
 scene.tier=useClear?'clear':useStd?'std':'eco'
 scene.eco=!useClear&&!useStd
 video.src=scene.url+sfx+'.mp4?stream='+(scene.f===2?25:22)
 scene.ready=true
 video.load()
 if(shot?.f===scene.f&&!paused&&!shot.skipped)playFilm(shot)
}
function loadFilm(f){
 if(reduce.matches||f==null)return
 warmFilm(f)
 const scene=reel
 if(scene.set)return
 scene.set=true
 ride.className=cabins[f]
 caption.textContent=['示例文字','这里是示例文字，可','这里是示例文字，可'][f]
 video.muted=true;video.defaultMuted=true;video.playsInline=true
 video.setAttribute('muted','');video.setAttribute('playsinline','');video.setAttribute('webkit-playsinline','')
 if(f!==0)return
 const atlasBase=hiMedia()
 decoded(atlasBase+'atlas.webp').then(im=>scene.map=!!im)
 atlas.innerHTML=`<svg viewBox="0 0 2048 1188" preserveAspectRatio="xMidYMid slice" role="img" aria-label="从示例城市到示例城市的旅程示意图">
  <image href="${atlasBase}atlas.webp" width="2048" height="1188"/>
  <defs><pattern id="lines" width="102.4" height="118.8" patternUnits="userSpaceOnUse"><path d="M0 118.8V0H102.4" stroke="#685732" stroke-opacity=".19" fill="none"/></pattern></defs>
  <rect width="2048" height="1188" fill="url(#lines)"/>
  <path d="M1141.58 886.59 Q871 695 888.06 368.58" stroke="#5a413a" stroke-width="2" stroke-dasharray="6 9" fill="none"/>
  <path id="trail" d="M1141.58 886.59 Q871 695 888.06 368.58" stroke="#8d3121" stroke-width="5" stroke-linecap="round" fill="none" pathLength="1" stroke-dasharray="1"/>
  <g fill="#752f20" stroke="#fff6db" stroke-width="4"><circle cx="1141.58" cy="886.59" r="10"/><circle cx="888.06" cy="368.58" r="10"/></g>
  <g fill="#372517" font-size="43" stroke="#fff6e1" stroke-width="6" paint-order="stroke"><text x="1110" y="915" text-anchor="end">示例标题</text><text x="919" y="383">占位标题</text></g>
  <path id="pinJet" fill="#7b291c" stroke="#fff9e8" stroke-width="1.6" d="M-24 -8L-19 -8 -12 -3 -4 -3 -14 -24 -8 -24 6 -4 20 -3 Q30 0 20 3L6 4 -8 24 -14 24 -4 3 -12 3 -19 8 -24 8 -20 0Z"/>
 </svg><small>这里是示例文字，可替换成你自</small>`
}
const retryFilm=document.createElement('button')
retryFilm.id='retryFilm';retryFilm.hidden=true
document.body.append(retryFilm)
function playFilm(s){
 if(shot!==s||paused||!reel?.ready||s.skipped)return
 s.failed=false;s.playing=true;s.changed=clock
 retryFilm.hidden=true
 video.play().catch(err=>{
  if(shot===s&&!paused&&err.name!=='AbortError')s.failed=true
 })
}
retryFilm.onclick=()=>{
 if(shot?.f==null)return
 if(video.error||!reel?.ready||clock-shot.changed>18000){
  shot.pending=true;shot.lastMedia=0;shot.changed=clock;ride.style.opacity=.002
  streamFilm(reel)
 }else playFilm(shot)
}
function startFilm(s){
 ride.hidden=false
 ride.style.opacity=.002
 atlas.style.opacity=caption.style.opacity=0
 s.pending=true;s.lastMedia=0;s.changed=clock
 video.muted=true;video.defaultMuted=true;video.playsInline=true
 playFilm(s)
}
function syncFilm(s){
 if(!s||s.f==null||s.skipped||reduce.matches||s.tail)return
 const t=video.currentTime*1000
 if(!s.pending&&(video.ended||video.duration>0&&video.currentTime>=video.duration-.045)){
  retryFilm.hidden=true
  s.tail=true;s.start=clock-Math.min(t,s.duration)
  return
 }
 if(t>0&&video.videoWidth&&video.readyState>=2&&t>s.lastMedia){
  s.lastMedia=t;s.changed=clock;retryFilm.hidden=true
  if(s.pending){
   waiting()
   s.pending=false
   score.play(s.f===0?'jet':'train',s.duration/1000)
  }
 }
 const stalled=clock-s.changed
 const receiving=!reel.ready&&reel.lastByte&&performance.now()-reel.lastByte<2500
 if(s.pending&&stalled>900&&!reel.ready&&stalled<18000){
  const label=s.f===0?'准备起飞':s.f===1?'列车即将出发':'夜车即将出发'
  waiting(label+(reel.percent?' · '+reel.percent+'%':'…'))
 }else if(!notice.hidden)waiting()
 if(!reel.direct&&(video.error||stalled>7000&&!receiving&&!s.failed&&!reel.eco)){
  s.changed=clock;s.pending=true;s.lastMedia=0;ride.style.opacity=.002
  streamFilm(reel,reel.tier==='clear',false)
 }else if(reel.direct&&!reel.eco&&(video.error||stalled>(reel.tier==='clear'?9500:7500)&&!s.failed)){
  s.changed=clock;s.pending=true;s.lastMedia=0;ride.style.opacity=.002
  streamFilm(reel,reel.tier==='clear',false)
 }else if(stalled>18000){
  // Keep retry and the separate skip control available instead of silently losing a trip.
  s.failed=true
  retryFilm.textContent='重新加载旅程'
  retryFilm.hidden=false
 }else if(s.failed||video.error||stalled>2100&&reel.ready){
  const msg=video.error?'重新加载旅程':s.failed||reel.ready&&video.paused?'轻触播放':reel.ready?'继续播放':'场景示例'
  if(retryFilm.textContent!==msg)retryFilm.textContent=msg
  retryFilm.hidden=false
 }
 s.start=clock-(s.pending?0:Math.min(s.duration-1,s.lastMedia))
}
function rideFrame(s,p){
 if(s.pending||reduce.matches)return
 const flight=s.f===0,time=p*s.duration/1000
 const map=flight&&reel.map?ease((time-7.13)/.99):0
 ride.style.opacity=ease(time/.79)*(1-ease((p-.864)/.136))
 caption.style.opacity=ease((time-4.06)/.72)*(1-ease((time-6.62)/.94))
 if(!flight)return
 atlas.style.opacity=map
 if(!map)return
 const u=ease((p-.635)/.236),path=el('trail'),total=path.getTotalLength(),len=total*u
 path.style.strokeDashoffset=1-u
 const v=path.getPointAtLength(len),d=path.getPointAtLength(Math.min(total,len+1))
 el('pinJet').setAttribute('transform','translate('+v.x+' '+v.y+') rotate('+Math.atan2(d.y-v.y,d.x-v.x)*180/Math.PI+')')
 el('pinJet').style.opacity=1-ease((u-.94)/.06)
 atlas.querySelector('svg').style.transform='scale('+(1.064-.064*ease((time-7)/5.4))+')'
}
function releaseFilm(){
 if(!reel)return
 waiting()
 const old=reel
 old.controller.abort()
 video.pause();video.removeAttribute('src');video.load()
 if(old.blob)URL.revokeObjectURL(old.blob)
 retryFilm.hidden=true
 atlas.replaceChildren();reel=null
}
const score=window.makeScore()
const festival=window.riverFestival(score)
let reading=-1,returned=-1,aperture=0
function opened(){
 if(reduce.matches)return reading>=0?1:0
 if(reading>=0)return limit((clock-reading)/(ch===13?1950:ch===12||ch===1?1820:1260))
 return returned<0?0:aperture*(1-limit((clock-returned)/1250))
}
el('p13ReplayBtn').onclick=()=>{if(ch===13&&phase==='read'&&!paused)festival.begin(clock,reduce.matches,true)}
document.addEventListener('click',e=>{
 if(ch!==13||phase!=='read'||paused||e.target.closest('button,a,dialog'))return
 if(!reduce.matches&&world?.hit(e.clientX,e.clientY)==='respond'){score.play('chimes');return}
 if(e.clientY<innerHeight*.68)festival.tap(e.clientX/innerWidth,e.clientY/innerHeight,clock)
})
function syncAudioIcon(){
 const on=music&&!paused&&!audio.paused
 el('slash').style.display=on?'none':''
 el('music').setAttribute('aria-label',on?'章节示例':'开启音乐')
}
audio.addEventListener('playing',syncAudioIcon)
// Only recover unintended interruptions. A deliberate mute or pause always wins.
let retryAudio=0,lastPosition=0,lastProgress=0,reloading=false,blocked=false,retries=0
function wantsAudio(){
 return music&&!paused&&!document.hidden&&phase!=='gate'&&!document.body.classList.contains('preparing')
}
function recoverAudio(){
 if(!wantsAudio()||blocked||reloading||retryAudio||retries>=3)return
 retryAudio=setTimeout(()=>{
  retryAudio=0
  if(!wantsAudio()||blocked||reloading)return
  if(audio.error||(!audio.paused&&performance.now()-lastProgress>8000)){
   const position=audio.currentTime||lastPosition
   reloading=true
   retries++
   const done=()=>{
    clearTimeout(timeout)
    audio.removeEventListener('loadedmetadata',done)
    audio.removeEventListener('error',done)
    reloading=false
    if(audio.readyState>=1){
     if(position>0&&position<audio.duration-.2)audio.currentTime=position
     if(wantsAudio())sound(true)
    }else recoverAudio()
   }
   const timeout=setTimeout(done,12000)
   audio.addEventListener('loadedmetadata',done)
   audio.addEventListener('error',done)
   audio.load()
  }else if(audio.paused||audio.ended){retries++;sound(true)}
 },350*(1+retries))
}
audio.addEventListener('pause',()=>{syncAudioIcon();recoverAudio()})
audio.addEventListener('ended',recoverAudio)
audio.addEventListener('error',recoverAudio)
audio.addEventListener('timeupdate',()=>{
 if(!audio.paused&&audio.currentTime>0&&audio.currentTime!==lastPosition){
  lastPosition=audio.currentTime;lastProgress=performance.now();retries=0
 }
})
setInterval(()=>{
 if(audio.currentSrc&&performance.now()-lastProgress>8000)recoverAudio()
},2500)
function resumeAudio(e){
 if(e?.target?.closest?.('#music'))return
 if(!music||paused)return
 score.unlock()
 blocked=false
 if(audio.paused)sound(true)
}
for(const event of ['click','touchend','pointerdown','keydown'])document.addEventListener(event,resumeAudio,{capture:true,passive:true})
document.addEventListener('click',e=>{
 if(e.target.closest('button,a'))score.play(e.target.closest('#p10BtnCandle')?'candle':'click')
},true)
function sound(tryPlay=false){
 score.set(music&&!paused)
 window.silent=!music||paused
 try{audio.volume=ch===12?.11:.40}catch{}
 if(window.silent){
  audio.pause()
 }else if(!document.body.classList.contains('preparing')&&(audio.paused||tryPlay)){
  if(!audio.getAttribute('src')||audio.src.startsWith('data:')){audio.src='bgm.mp3';audio.loop=true}
  audio.preload='auto';audio.muted=false;audio.loop=true
  lastProgress=performance.now()
  const pr=audio.play()
  if(pr&&pr.then)pr.then(()=>{blocked=false;syncAudioIcon()}).catch(err=>{blocked=err.name==='NotAllowedError';syncAudioIcon()})
 }
 window.sound?.(window.silent||phase!=='read')
 syncAudioIcon()
}
function pause(value){
 if(value===paused)return
 paused=value;document.body.classList.toggle('paused',value)
 last=undefined
 if(paused){rest.showModal();video.pause()}else{rest.close();if(shot?.f!=null&&!video.ended)playFilm(shot)}
 window.freeze(paused||phase!=='read');sound(!paused)
}
el('music').onclick=()=>{if(music&&audio.paused){sound(true);return}music=!music;sound(true)}
rest.oncancel=e=>{e.preventDefault();pause(false)}
$('#rest button').onclick=()=>pause(false)
el('pause').onclick=()=>pause(true)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause(true)})
// Keep at most one unopened scene in memory. unpack() takes ownership on use.
function primeSet(key,priority='low'){
 if(saving||document.body.dataset.gl==='off'||!window.DecompressionStream)return
 const asset='media/'+key+'/'+(window.pocketSets?'pocket':key==='quay'?'scene':'desktop')+'.gz'
 if(window.firstSet?.asset===asset)return
 window.firstSet?.controller.abort()
 const controller=new AbortController()
 const request=fetch(asset,{priority,signal:controller.signal})
  .then(r=>key==='morn'&&r.ok?tracked(r,opening):r).catch(()=>null)
 window.firstSet={asset,request,controller}
}
function prepareWorld(){
 if(world||saving)return
 const engine='./ENGINE_ASSET'
 import(engine).catch(()=>import(engine+'&retry=1')).then(m=>{
  window.journeyThree=m.T
  world=m.create(lite)
  world.prepare(shot?.to||ch||1)
  stationary=false;document.body.dataset.gl='on'
 }).catch(()=>document.body.dataset.gl='off')
}
function beginJourney(){
 window.__bootPostCoverScripts?.()
 const unlock=performance.getEntriesByName(new URL('/api/unlock',location.href).href).at(-1)
 const speed=unlock?.encodedBodySize/Math.max(1,unlock?.responseEnd-unlock?.responseStart)
 window.pocketSets=lite||!!(speed&&speed<240)||/2g/.test(navigator.connection?.effectiveType||'')

 if(!reduce.matches)primeSet('morn','high')
 decoded(src(1))
 startIntro()
 sound();score.unlock()
 prepareWorld()
}
window.onJourneyReady(()=>{
 window.freeze(true)
 if(!reduce.matches&&!saving)return beginJourney()
 // Respect accessibility and data settings, with an explicit option to restore the trip.
 const choice=document.createElement('dialog')
 choice.id='motionChoice'
 choice.setAttribute('aria-labelledby','motionLabel')
 choice.innerHTML='<form method="dialog"><p id="motionLabel">'+(reduce.matches?'这里是示例文字，可替换':'这里是示例文字，可替')+'</p><button value="full">示例文字</button><button autofocus value="light">示例文字</button></form>'
 document.body.append(choice)
 choice.onclose=()=>{
  if(choice.returnValue==='full'){
   window.fullJourney=true
   reduce.matches=false
   saving=false
  }
  choice.remove()
  beginJourney()
 }
 choice.showModal()
})
function fold(){
 leaf.style.removeProperty('--page-pose')
 paper.rect=null
 if(reading>=0){aperture=opened();returned=clock;reading=-1}
 if(ch!==13)festival.stop()
 focusGift=-1;glide=null;orchard.inert=false
 reader.classList.remove('open');reader.inert=true
 window.freeze(true)
}
function buttons(){
 prev.disabled=ch===1;prev.textContent=phase==='walk'?(step?'章节示例':'章节示例'):'场景示例'
 next.textContent=({stop:actions[ch],walk:step===4?'示例标题':'章节示例',wall:'场景示例',read:onward[ch]})[phase]+' →'
 next.title=phase==='read'?onward[ch]:actions[ch]
 el('counter').textContent=num(ch)+' / 13'
 $('#progress i').style.transform='scaleX('+ch/13+')'
}
function land(){
 score.stop();origin=null
 state('stop');fold();holdPlate=false;returned=-1;aperture=0;sound();stationary=false
 el('location').textContent=labels[ch];el('place').textContent=names[ch]
 $('#enter span').textContent=actions[ch];stopView.hidden=route.hidden=false
 stopView.inert=false;stopView.classList.add('visible')
 buttons();world?.retain(ch)
 if(reel&&reel.f!==films[ch]&&reel.f!==films[ch+1])releaseFilm()
 preload(ch+1)
 if(!saving&&films[ch]!=null&&!reduce.matches){
  loadFilm(films[ch])
 }
 if(demo){
  route.hidden=true;stopView.inert=true;depart=clock+1570
 }else window.__ensureChapterLoaded?.('p'+num(ch)).catch(()=>{})
 // Keep only adjacent images pinned. The GPU and image decoder can reclaim older worlds.
 const keep=new Set([ch,ch+1].filter(n=>plates[n]).flatMap(n=>[src(n),fullSrc(n)]))
 for(const url of cache.keys())if(!keep.has(url)&&!(ch===7&&url===media+'threshold.webp'))cache.delete(url)
}
function reveal(mode){
 const first=ch===1&&mode==='read'
 if(first)holdPlate=document.body.dataset.set!=='1'
 state(mode);stopView.inert=true;stopView.classList.remove('visible')
 reader.classList.toggle('memory-view',mode==='walk')
 reader.classList.toggle('album-view',mode==='wall')
 reader.classList.toggle('west',mode==='walk'&&step%2===0)
 if(!first){
  const p=mode==='walk'?{x:innerWidth*(step%2===0?.27:.77),y:innerHeight*.47,width:0,height:0}
   :origin||(subject&&{x:subject.x,y:subject.y,width:0,height:0})||$('#enter i').getBoundingClientRect()
  reader.style.transformOrigin=(p.x+p.width/2-reader.offsetLeft)+'px '+(p.y+p.height/2-reader.offsetTop)+'px'
 }
 el('chapters').hidden=mode!=='read';insert.hidden=mode==='read'
 if(!first||reduce.matches){reader.inert=false;reader.classList.add('open')}
 if(mode==='read'){
  reading=clock
  if(!saving&&(ch===1||ch===8)){
   const upcoming=ch+1
   setTimeout(()=>{if(ch+1===upcoming&&phase==='read')warmFilm(films[upcoming])},260)
  }
  if(ch===9){
   window.__ensureChapterLoaded('p10').catch(()=>{})
   for(const v of document.querySelectorAll('#p10 video[data-poster]')){
    v.removeAttribute('loading')
    v.poster=v.dataset.poster
   }
  }
  if(ch===5||ch===6)score.play(ch===5?'shutter':'winding')
  if(ch===13)festival.begin(clock,reduce.matches)
  if(ch===12||ch===1){reader.style.setProperty('--unfold',reduce.matches?'1':'0');if(!reduce.matches)score.play('paper',1.9)}
  if(!first||!el('p01').classList.contains('active'))window.arrive(ch-1)
  if(!first||reduce.matches)window.freeze(paused)
  if(ch===11)document.querySelectorAll('[data-gift-photo]').forEach(img=>img.loading='eager')
  if(ch===11)window.__ensureChapterLoaded('p11').then(()=>{window.__giftTree?.skipIntro();syncGifts()})
  if(ch===10)for(const v of document.querySelectorAll('#p10 video[data-poster]')){
   v.removeAttribute('loading')
   v.poster=v.dataset.poster
  }
  if(ch===12)window.__ensureChapterLoaded('p12').then(()=>{
   const seal=el('p12Envelope')
   if(ch===12&&phase==='read'&&seal?.getAttribute('aria-expanded')==='false')seal.click()
  })
 
 }else insert.scrollTop=0
 buttons();sound()
 if(!first||reduce.matches)window.routeFrame(()=>{if(phase===mode&&!paused)el('fold').focus({preventScroll:true})})
}
function open(){
 if(ch===4){
  insert.innerHTML='<h2>示例标题</h2><p>这里是示例文字，可替换成</p><div class="grid">'+photos.map((_,i)=>'<button><img alt="'+captions[i]+'" src="'+photo(i)+'">NO. '+num(i+1)+'<span>'+captions[i]+'</span></button>').join('')+empty+'</div><button class="primary" id="develop">示例标题</button>'
  insert.querySelectorAll('.grid button').forEach(btn=>btn.onclick=()=>btn.classList.toggle('flip'))
  el('develop').onclick=()=>reveal('read');reveal('wall')
 }else if(ch===7&&step<5)approach()
 else reveal('read')
}
function approach(){
 state('walking');fold();route.hidden=true;stopView.inert=true;stopView.classList.remove('visible')
 wantX=wantY=0
 shot={start:clock,duration:reduce.matches?1:step?3200:2900,walk:true}
}
function walk(){
 insert.innerHTML='<div class="memory"><img alt="成长相片" src="'+photo([7,4,1,0,3][step])+'"><p>'+num(step+1)+'　'+['这里是示例文字，可替换成','这里是示例文字，可替换成你自己的','这里是示例文字，可','这里是示例文字，可','示例标题'][step]+'</p></div><button class="primary" id="walk">'+(step===4?'章节示例':'章节示例')+' →</button>'
 el('walk').onclick=advance;reveal('walk')
}
function closeLetter(onward){
 // Reverse along the same paper corners. Continue under the lateral dolly
 // once the sheet is back inside the three-dimensional envelope.
 aperture=opened();returned=clock;reading=-1
 reader.inert=true;route.hidden=true
 state('closing')
 shot={start:clock,duration:onward?490:1250,closing:true,onward}
 score.play('paper',1.18)
}
function advance(){
 if(paused||shot||phase==='loading')return
 if(phase==='stop')open()
 else if(phase==='wall')reveal('read')
 else if(phase==='walk'){
  step++
  if(step===5){reveal('read');return}
  approach()
 }else if(phase==='read'){
  if(ch===13){
   fold();route.hidden=true;state('final')
   shot={start:clock,duration:reduce.matches?180:4320,end:true,x:dx,y:dy}
  }else if(ch===1&&!reduce.matches&&opened()>.64)closeLetter(true)
  else go(ch+1)
 }
}
el('fold').onclick=()=>{
 if(phase==='moving'||phase==='loading'||shot||paused)return
 if(ch===1&&!reduce.matches&&phase==='read')return closeLetter(false)
 if(ch===7)step=dolly=0
 land();enter.focus({preventScroll:true})
}
window.addEventListener('keydown',e=>{
 if(phase==='walk'&&!paused&&['ArrowRight','ArrowLeft'].includes(e.key)){
  e.preventDefault();(e.key==='ArrowLeft'?prev:next).click();return
 }
 if(!paused&&e.key==='Escape'&&reader.classList.contains('open')&&!document.querySelector('dialog[open],#photoLightbox:not([hidden]),#p11Modal:not([hidden]),.lightbox.open'))el('fold').click()
})
enter.onclick=next.onclick=advance
prev.onclick=()=>{
 if(phase==='walk'&&!paused){
  if(step===0){state('walking');fold();route.hidden=true;shot={start:clock,duration:reduce.matches?1:2900,walk:true,exit:true};return}
  step--;state('walking');fold();route.hidden=true
  shot={start:clock,duration:reduce.matches?1:3200,walk:true,back:true};return
 }
 if(ch>1&&!shot&&phase!=='loading'&&!paused)go(ch-1)}
window.fromBook=i=>{if(phase==='read'){if(i===0)go(1);else if(i===ch)advance()}}
function finish(){
 state('end');end.hidden=false
 end.innerHTML=empty+'<p>占位标题<br>这里是示例文字，可<br>这里是示例文字，可替换</p><h2>示例文字</h2><button id="again">场景示例</button>'
 el('again').onclick=()=>{end.hidden=true;go(1)}
}
async function go(to){
 state('loading');fold();stopView.inert=true;route.hidden=true;stopView.classList.remove('visible')
 const f=to===ch+1?films[ch]:undefined,doorway=to===8&&ch===7
 clearTimeout(warmup)
 loadFilm(f)
 showView(b,to)
 const prepared=f==null?world?.prepare(to):null
 b.classList.toggle('balcony',to===13)
 b.style.opacity=0;b.style.zIndex='1';a.style.zIndex='0';b.hidden=false
 // Keep the previous view until the next set can take over the camera.
 if(!reduce.matches&&f==null&&[1,2,5,6,7,8,9,11,12,13].includes(to)){
  const ready=prepared||decoded(src(to))
  let timer,hint
  await Promise.race([ready,new Promise(resolve=>{
   skip.onclick=resolve
   hint=setTimeout(()=>waiting('正在准备下一幕…'),650)
   timer=setTimeout(resolve,12000)
  })])
  skip.onclick=skipShot
  clearTimeout(timer);clearTimeout(hint);waiting()
 }
 if(world&&to===11)primeSet('nocturne')
 if(world&&to===12)primeSet('quay')
 if(doorway&&!saving&&!reduce.matches)warmFilm(films[9])
 const linkedHours=(ch===5&&to===6||ch===6&&to===5)&&world?.hasHours()
 const slide=!reduce.matches&&(linkedHours||(ch===1&&!holdPlate&&to===2||ch===2&&to===1)&&world?.hasMorning())
 const continuous=doorway&&step>=4&&world?.hasGallery()&&!reduce.matches
 if(doorway&&!continuous){door.hidden=false;door.style.opacity=0}
 if(!reduce.matches&&f==null)score.play('move',2.5)
 shot={to,start:clock,duration:reduce.matches?180:f===0?12700:f!=null?8310:doorway?5700:linkedHours?3010:ch===0?2900:2500,f,doorway,continuous,slide,fromX:dx,fromY:dy}
 if(f!=null&&!reduce.matches){startFilm(shot)}
 state('moving')
}
scene.onpointerdown=e=>{
 if(phase==='walk'&&!paused){advance();return}
 if(phase!=='stop'||demo)return
 scene.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,wantX,wantY]
}
scene.onpointermove=e=>{
 if(!drag||phase!=='stop')return
 wantX=limit(drag[2]+(e.clientX-drag[0])/innerWidth,-.62,.62)
 wantY=limit(drag[3]+(e.clientY-drag[1])/innerHeight,-.42,.42)
}
scene.onpointerup=e=>{
 const d=drag;drag=null
 if(!d||phase!=='stop'||Math.hypot(e.clientX-d[0],e.clientY-d[1])>(lite?16:7))return
 // Mesh contact and the labelled hotspot open the same native chapter.
 const {x,y,width,height}=subject
 const clicked=world?.hit(e.clientX,e.clientY)
 if(clicked==='respond'&&!reduce.matches){score.play('chimes');return}
 if(clicked||Math.hypot((e.clientX-x)/width,(e.clientY-y)/height)<1){
  origin={x:e.clientX,y:e.clientY,width:0,height:0};open()
 }
}
scene.onpointercancel=scene.onlostpointercapture=()=>drag=null
let stationary=false
addEventListener('resize',()=>{stationary=false;if(paper.rect)paper.rect=reader.getBoundingClientRect()})
function project(layer,i,z,x,y,anchor=stops[i]){
 const [u,v,base]=anchor,W=innerWidth,H=innerHeight
 const aspect=ar(i)
 const cropped=W/H<.85
 const point=j=>[.5+(gifts[j][0]-.5)*(cropped?1.28:1),gifts[j][1]]
 let gx=0,gy=0,gz=1
 if(i===11&&document.body.dataset.set!=='11'&&!reduce.matches){
  const t=glide?ease(limit((clock-glide.start)/glide.duration)):1
  const target=j=>{
   if(j<0)return [0,0,1]
   const [px,py]=point(j),mag=cropped?1.78:2.03
   return [(.5-px)*mag,(.5-py)*mag,mag]
  }
  const start=target(focusGift),end=target(glide?.to??focusGift)
  const lift=glide&&focusGift>=0&&glide.to>=0?Math.sin(Math.PI*t):0
  gz=mix(start[2],end[2],t)-lift*.56
  gx=mix(start[0],end[0],t)*(1-.58*lift)
  gy=mix(start[1],end[1],t)*(1-.58*lift)+lift*.065
 }
 const width=Math.max(W,H*aspect)*Math.max(base*z,1)*gz,height=width/aspect
 const left=limit(((W-width/gz)*u+x*W)*gz+W*((1-gz)/2+gx),W-width,0)
 const top=limit(((H-height/gz)*v+y*H)*gz+H*((1-gz)/2+gy),H-height,0)
 world?.bounds(i,left,top,width,height)
 if(i===10){
  Object.assign(fire.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'})
 }
 if(i===11&&document.body.dataset.set!=='11'){
  gifts.forEach(([u,v,branch,size],j)=>{
   const btn=ribbons[j]
   btn.style.left=(.5+(point(j)[0]-.5)*gz+gx)*W+'px'
   btn.style.top=(.5+(v-.5)*gz+gy)*H+'px'
   const span=gz*Math.max(48,size*Math.min(W*.222,H*.226,W*.125+36))
   btn.style.width=span+'px'
   btn.style.setProperty('--line',Math.max(0,(v-branch)*gz*H-span*.37)+'px')
  })
 }
 if(layer.dataset.lens!==String(aspect)){
  layer.style.width='1672px';layer.style.height=1672/aspect+'px';layer.dataset.lens=aspect
 }
 layer.style.transform='translate3d('+left+'px,'+top+'px,0) scale('+width/1672+')'
 if(layer!==a||phase==='moving'&&shot)return
 const [su,sv,rx,ry]=plates[i].slice(5)
 place(i,left+su*width,top+sv*height,rx*width,ry*height,height,width)
}
function place(i,px,py,rx,ry,height,plateWidth){
 const W=innerWidth,H=innerHeight,liveTicket=i===2
 subject={x:px,y:py,width:rx,height:ry}
 const lift=liveTicket?Math.min(127,Math.max(88,H*.135))
  :i===8?Math.min(H*.343,325):i===9?Math.min(146,H*.205):[5,6].includes(i)?Math.min(236,H*(W<H?.205:.294)):[1,11,12].includes(i)?Math.min(90,H*.108):0
 const y0=i===1?py:limit(py-lift,Math.min(96,H*.23),H-(H<560?145:W<700?213:166))
 const stem=limit(py-y0-16,0,Math.min(i===8?0:152,H-y0-32))
 enter.style.left=Math.round(limit(px,86,W-86))+'px';enter.style.top=Math.round(y0)+'px'
 if(i===1)enter.style.setProperty('--wax',(plateWidth?plateWidth*.073:Math.min(127,Math.max(39,Math.min(W,H)*.133)))+'px')
 enter.style.setProperty('--stem',stem+'px');enter.classList.toggle('raised',stem>4)
 enter.classList.toggle('left',px>W/2)
}
function swing(node,p){
 const kids=node.children
 kids[0].style.transform='rotateY('+(-104*p)+'deg)'
 kids[1].style.transform='rotateY('+(104*p)+'deg)'
}
let slowUntil=0,lateFrames=0
function frame(time){
 window.routeFrame(frame)
 const delta=time-(last??time)
 // Skip redundant refreshes on 120–240 Hz panels. The world and the paper
 // share a timebase so a late frame never separates the two.
 const idle=(!shot||shot.pending)&&!drag&&!glide&&(phase==='stop'||phase==='walk'||phase==='read'&&clock-reading>2700&&![11,13].includes(ch))
 // Give physical camera moves a 60 Hz budget. Back off when a phone misses frames.
 const movingCamera=phase==='intro'||phase==='walking'||phase==='closing'||phase==='final'||phase==='moving'&&shot?.f==null||phase==='read'&&clock-reading<2200||glide||drag
 const gap=lite?(idle?45:movingCamera&&time>=slowUntil?14.5:28):14.5
 if(last!=null&&delta<gap)return
 if(lite&&gap===14.5){
  lateFrames=delta>36?lateFrames+1:0
  if(lateFrames>=3){slowUntil=time+2500;lateFrames=0}
 }
 const dt=Math.max(0,Math.min(phase==='intro'||ch===1&&(reading>=0||phase==='closing')?49:80,delta));last=time
 if(paused||phase==='gate')return
 clock+=dt
 // Keep chapter layout and playback off the frame that releases the wax.
 if(phase==='read'&&ch===1){
  const age=clock-reading
  if(age>220&&!paper.rect)paper.rect=reader.getBoundingClientRect()
  if(age>410&&!reader.classList.contains('open')){
   reader.classList.add('open')
   window.freeze(false)
  }
  if(age>1100&&reader.inert){
   reader.inert=false
   el('fold').focus({preventScroll:true})
  }
 }
 if(phase==='intro'){
  // Wait briefly for the 3D morning desk first frame on both desktop and non-slow mobile so
  // the invitation lifts smoothly into the exact same 3D camera glide with zero abrupt jump.
  const waitBudget=opening.lastByte&&performance.now()-opening.lastByte<2500?30000:22000
  if(proof<0&&performance.now()-introStart>1200){
   waiting(opening.percent>0&&opening.percent<100?'这里是示例文字，可 '+opening.percent+'%':'正在展开邀请函…')
  }
  if(proof<0&&(document.body.dataset.set==='1'||performance.now()-introStart>=waitBudget||document.body.dataset.gl==='off')){
   proof=clock;intro3D=document.body.dataset.set==='1'
   if(!intro3D)holdPlate=true
  }
  if(lifting<0&&proof>=0&&(clock-proof>=(lite?56:96)&&clock>=(lite?96:185))){
   document.body.classList.remove('preparing')
   sound()
   waiting();lifting=clock;document.body.classList.remove('proof')
   el('login')?.classList.add('leaving')
   score.play('paper',1.48)
  }
  if(lifting>=0){
   const elapsed=clock-lifting
   const fadeMs=intro3D?580:780
   const desk=1-ease(elapsed/fadeMs)
   if(gate.id==='stationery')gate.style.setProperty('--desk',desk)
   else gate.style.opacity=desk
   if(elapsed>=(intro3D?(lite?2350:2950):1050))dock()
  }
 }
 if(demo&&phase==='stop'&&clock>=depart){
  depart=Infinity
  if(ch===13&&reading<0){reading=clock;festival.begin(clock,reduce.matches);depart=clock+9600;stopView.classList.remove('visible')}
  else if(ch===13){
   stopView.classList.remove('visible');state('final')
   shot={start:clock,duration:reduce.matches?180:4320,end:true,x:dx,y:dy}
  }else go(ch+1)
 }
 syncFilm(shot)
 if(shot?.pending&&!shot.skipped&&!reduce.matches)return
 const s=shot,p=s?limit((clock-s.start)/s.duration):0,q=ease(p)
 if(s?.walk&&!reduce.matches)dolly=.084*(s.exit?1-q:s.back?step+2-q:step+q)
 if(s?.end&&!reduce.matches){
  const framing=innerWidth<innerHeight?.30:.45
  wantX=mix(s.x,framing,q);wantY=mix(s.y,-.88,q);dolly=.46*q
 }
 const decay=1-Math.exp(-dt/116)
 dx+=(wantX-dx)*decay;dy+=(wantY-dy)*decay
 const settled=Math.abs(wantX-dx)+Math.abs(wantY-dy)<.00001
 if(settled){dx=wantX;dy=wantY}
 if(s)stationary=false
 let opacity=1,idx=ch,zoom=1+dolly
 if(s?.to){
  const f=s.f!=null,k=reduce.matches?0:1
  if(f&&p>.34&&!s.warmed){s.warmed=true;world?.prepare(s.to)}
  if(f&&!s.primed&&p>.065&&reel?.blob&&world&&!s.skipped){
   s.primed=true
   if(s.to===4)primeSet('hours')
   if(s.to===10){
    primeSet('orchard')
    const cake=el('gold-cake-video')
    if(cake&&!cake.getAttribute('src')&&!reduce.matches){
     cake.preload='auto'
     cake.src=cake.dataset.src
    }
   }
  }
  const same=ch&&plates[ch][0]===plates[s.to][0]
  const fade=ch===0?1:ease((p-(f?.43:s.doorway?.55:.245))/(f?.15:s.doorway?.13:.51))
  const out=ease(p/(f?.38:.88)),into=ease((p-(f?.58:.14))/(f?.42:.86))
  if(same&&k){
   const pose=stops[ch].map((v,i)=>mix(v,stops[s.to][i],q))
   for(const layer of [a,b])project(layer,ch,1,dx*.21*(1-q),dy*.24*(1-q),pose)
  }else{
   // Consistent cinematic forward drift: outgoing gently pushes in, incoming arrives from calm wide -> settled (NEVER close-up -> pull-back!)
   if(ch&&ch!==1)project(a,ch,zoom+.048*out*k,dx*.21*(1-out),dy*.24*(1-out))
   const baseTo=stops[s.to]?.[2]||1
   const wideZ=baseTo>1?1/baseTo:1
   const settle=mix(wideZ,1,into)
   const is3D=[1,2,5,6,7,8,11,12,13].includes(s.to)
   const drift=(1-into)*k*(is3D?0:.006)
   project(b,s.to,k?settle:1,drift*(s.to%2?1:-1),0)
  }
  b.style.opacity=same&&k?0:fade
  if(ch===0){
   const turn=ease((p-.085)/.83)
   swing(gate,k*turn);gate.style.opacity=1-(k?ease((p-.47)/.41):q)
  }
  if(s.doorway&&!s.continuous){
   door.style.opacity=ease((p-.4)/.16)*(1-ease((p-.65)/.29))
   door.style.transform='scale('+(1+.18*q*k)+')'
   swing(door,k*ease((p-.56)/.38))
  }
  if(f)rideFrame(s,p)
  idx=fade>.5?s.to:ch
  opacity=f?(fade>.5?ease((p-.74)/.26):1-ease(p/.38)):Math.abs(1-2*fade)
  if(s.doorway)opacity=fade>.5?ease((p-.58)/.42):1-ease((p-.48)/.12)
  if(s.slide){idx=p===1?s.to:ch;opacity=1}
  if(s.continuous){idx=p===1?8:7;opacity=1}
  zoom=idx===ch?zoom+.048*out*k:1
  if(p===1){
   ch=s.to;shot=null;dx=dy=wantX=wantY=dolly=step=0
   ;[a,b]=[b,a];b.hidden=true;a.style.opacity=1
   views.delete(b);b.querySelector('.exposure')?.remove()
   if(s.f!=null)releaseFilm()
   ride.hidden=gate.hidden=door.hidden=true
   land();project(a,ch,1,0,0)
   if(!demo&&ch===11)open()
  }
 }else if(ch){
  if(!stationary||!settled)project(a,ch,zoom,ch===1?0:dx*.21,ch===1?0:dy*.24)
  stationary=!s&&settled&&!glide
  if(glide&&glide.to>=0&&!glide.chime&&clock-glide.start>=glide.duration*(glide.from<0?.548:.726)){
   glide.chime=true;score.play('unwrap')
  }
  if(glide&&clock-glide.start>=glide.duration){
   focusGift=glide.to;glide=null;orchard.inert=false
   if(focusGift>=0){orchard.dataset.print=ribbons[focusGift].dataset.print||'waiting';window.__giftTree.openGift(focusGift+1);syncGifts()}
  }
  if(s&&p===1){
   shot=null
   if(s.end)finish()
   else if(s.closing){
    if(s.onward)go(2)
    else{land();enter.focus({preventScroll:true})}
   }else if(s.exit){dolly=0;land()}
   else{route.hidden=false;walk()}
  }
 }
 // Recenter the outgoing parallax while occluded, before the new prop appears.
 const carry=s?.to?1-ease(p/(s.slide||s.continuous?1:.48)):1
 const packets=idx===13?festival.frame(clock):[]
 let spatial=false
 paper.pose=''
 if(idx&&world&&!(idx===1&&holdPlate))try{
  if(s?.f==null||s.pending||p<.105||p>.835||reduce.matches)spatial=world.draw(idx,zoom,dx*carry,dy*carry,reduce.matches?0:clock,opacity,s?.doorway&&idx===7&&!reduce.matches?'leaving':phase,s?.back?step+1:idx===ch?step:0,s?.back||s?.exit?1-p:s?.walk||s?.doorway?p:1,{
    slide:s?.slide&&p<1?p:null,
    intro:phase==='intro'?(lifting<0?0:limit((clock-lifting-(lite?280:420))/(lite?1950:2480))):1,
    seal:idx===1&&phase==='stop'?seal:null,paper,
    entry:s?.to===idx&&!reduce.matches?limit((p-(s.f!=null?.69:.456))/(s.f!=null?.31:.544)):1,
    exit:s?.to&&p<1&&idx===ch?ease(p/.6):0,read:reading<0?-1:(clock-reading)*.001,
    ending:phase==='end'?1:s?.end?p:0,opened:s?.end||phase==='end'?1:opened(),
    present:idx===11?{moving:!!glide,from:focusGift,to:glide?.to??focusGift,progress:glide?limit((clock-glide.start)/glide.duration):1,ribbons}:null,
    packets,still:reduce.matches,clock,dt,score
   })}
 catch(err){console.warn(err);world=null;document.body.dataset.gl='off';delete document.body.dataset.set;delete document.body.dataset.salon;stationary=false;scene.querySelector('canvas')?.remove()}
 if(spatial&&idx===1&&phase==='stop'){
  const r=Math.max(38,Math.min(innerWidth,innerHeight)*.086)
  if(Math.abs(seal.x-subject.x)+Math.abs(seal.y-subject.y)>.85||subject.width!==r)place(1,seal.x,seal.y,r,r,innerHeight)
 }
 if((idx===12||idx===1)&&(phase==='read'||phase==='closing')){
  const v=opened()
  if(idx===1&&leaf.style.getPropertyValue('--page-pose')!==paper.pose)leaf.style.setProperty('--page-pose',paper.pose)
  const lift=(idx===1&&spatial?ease((v-.643)/.351):ease((v-.601)/.399)).toFixed(4)
  if(reader.style.getPropertyValue('--unfold')!==lift)reader.style.setProperty('--unfold',lift)
 }
 festival.fallback(packets,idx===13&&!spatial&&phase==='read')
}
addEventListener('scenefallback',()=>stationary=false)
window.routeFrame(frame)
})()








