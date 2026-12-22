window.silent=true;
(function(){
window.previewWish=(url,opts)=>fetch(url,opts)
const memory=new Map()
window.tripStorage={getItem:key=>memory.get(key),setItem:(key,value)=>memory.set(key,value)}
const contexts=[]
if(window.AudioContext)window.AudioContext=class extends AudioContext{
 constructor(...a){super(...a);contexts.push(this);if(window.silent)this.suspend()}
 resume(){return window.silent?Promise.resolve():super.resume()}
}
window.sound=muted=>contexts.forEach(c=>c.state!=='closed'&&(muted?c.suspend():c.resume()))
let stopped=false
const frozen=new Set()
const nativeFrame=window.routeFrame=requestAnimationFrame.bind(window)
const pending=new Map()
let frameID=0
window.requestAnimationFrame=fn=>{
 const id=++frameID
 const run=time=>{
  if(!pending.has(id))return
  if(stopped){pending.set(id,run);return}
  pending.delete(id);fn(time)
 }
 pending.set(id,run)
 if(!stopped)nativeFrame(run)
 return id
}
window.cancelAnimationFrame=id=>pending.delete(id)
window.freeze=value=>{
 document.documentElement.classList.toggle('still',value)
 if(value!==stopped){
  stopped=value
  if(stopped){
   for(const a of document.getElementById("leaf").getAnimations?.({subtree:true})||[])if(a.playState==='running'){a.pause();frozen.add(a)}
  }else{
   for(const a of frozen)if(a.playState==='paused')a.play()
   frozen.clear()
   for(const run of pending.values())nativeFrame(run)
  }
 }
 document.querySelectorAll('#chapters video').forEach(v=>{
 if(value&&!v.paused){v.dataset.resume='1';v.pause()}
 else if(!value&&v.dataset.resume&&v.closest(".active")){delete v.dataset.resume;v.play().catch(()=>{})}
 })
 window.sound(value||window.silent)
}
window.onJourneyReady=fn=>document.addEventListener(document.getElementById('stationery')?'journeyready':'DOMContentLoaded',fn,{once:true})
})();
