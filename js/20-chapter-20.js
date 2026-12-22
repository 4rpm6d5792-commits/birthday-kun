

(function(){
try{
var section=document.getElementById('p10');
var st=document.getElementById('gold-cake-stage'),cv=document.getElementById('gold-cake-canvas');
if(!section||!st||!cv)return;
var c=cv.getContext('2d');
if(!c)return;
var W=390,H=844,D=1,K=.3,R=Math.random,TP=Math.PI*2;
var reduceMotionQuery=window.matchMedia?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
var reduceMotion=!window.fullJourney&&!!(reduceMotionQuery&&reduceMotionQuery.matches);
var cakeWrap=document.getElementById('goldCake3dWrap');
var cakeVid=document.getElementById('gold-cake-video');
var cakeVidUnlit=document.getElementById('gold-cake-video-unlit');
var has3dVideo=!!cakeVid;
var hasUnlitVideo=!!cakeVidUnlit;
var cakeVidHydrated=false,cakeVidUnlitHydrated=false;
var unlitHydrateTimer=null,candleSwapTimer=null,cakeRetryBound=false;
var cakeErrTimer=null,cakeUnlitErrTimer=null,cakeWatchdogTimer=null;
var cakeErrRetries=0,cakeUnlitErrRetries=0,CAKE_MAX_RETRIES=4;
var CAKE_RETRY_DELAYS=[1000,2500,5000,8000];
var cakeLastWatchTime=-1,cakeStuckTicks=0;
var cakeBox={left:0,top:0,width:0,height:0};

// Exact Blender camera basis matching work/render_cake_360.py (600x720, lens=56mm, sensor=36mm AUTO fit, 192f/8s 360° loop)
var CAM_POS=[0,-7.65,2.85],CAM_TGT=[0,0,1.48],CAM_VW=600,CAM_VH=720,CAM_FPX=(56/36)*720,CAKE_LOOP_SEC=8.0;
var CAM_F=(function(){
  var dx=CAM_TGT[0]-CAM_POS[0],dy=CAM_TGT[1]-CAM_POS[1],dz=CAM_TGT[2]-CAM_POS[2];
  var l=Math.hypot(dx,dy,dz)||1;return [dx/l,dy/l,dz/l];
})();
var CAM_R=(function(){
  var rx=CAM_F[1],ry=-CAM_F[0],rz=0,l=Math.hypot(rx,ry,rz)||1;return [rx/l,ry/l,rz/l];
})();
var CAM_U=[
  CAM_R[1]*CAM_F[2]-CAM_R[2]*CAM_F[1],
  CAM_R[2]*CAM_F[0]-CAM_R[0]*CAM_F[2],
  CAM_R[0]*CAM_F[1]-CAM_R[1]*CAM_F[0]
];

function updateCakeBox(){
  if(!cakeWrap||!has3dVideo)return;
  var sr=st.getBoundingClientRect();
  var wr=cakeWrap.getBoundingClientRect();
  if(wr.width>1&&wr.height>1){
    cakeBox.left=wr.left-sr.left;
    cakeBox.top=wr.top-sr.top;
    cakeBox.width=wr.width;
    cakeBox.height=wr.height;
  }
}

function getActiveCakeVideo(){
  if(!has3dVideo)return null;
  if(!candlesLit&&hasUnlitVideo&&cakeVidUnlit)return cakeVidUnlit;
  return cakeVid;
}

function getCakePhase(){
  var v=getActiveCakeVideo();
  if(!v||reduceMotion)return 0;
  var dur=(v.duration&&isFinite(v.duration)&&v.duration>0.5)?v.duration:CAKE_LOOP_SEC;
  var ct=(v.currentTime&&isFinite(v.currentTime))?v.currentTime:0;
  return ((ct%dur)+dur)%dur/dur;
}

function projectCakeLocal(lx,ly,lz,phase){
  var ang=TP*phase;
  var yaw=ang;
  var dzOff=0.035*Math.sin(ang);
  var cs=Math.cos(yaw),sn=Math.sin(yaw);
  var wx=lx*cs-ly*sn,wy=lx*sn+ly*cs,wz=lz+dzOff;
  var dx=wx-CAM_POS[0],dy=wy-CAM_POS[1],dz=wz-CAM_POS[2];
  var xc=dx*CAM_R[0]+dy*CAM_R[1]+dz*CAM_R[2];
  var yc=dx*CAM_U[0]+dy*CAM_U[1]+dz*CAM_U[2];
  var zc=dx*CAM_F[0]+dy*CAM_F[1]+dz*CAM_F[2];
  if(zc<0.1)zc=0.1;
  var u=0.5+(xc/zc)*(CAM_FPX/CAM_VW);
  var v=0.5-(yc/zc)*(CAM_FPX/CAM_VH);
  var depthScale=Math.max(0.76,Math.min(1.24,7.65/zc));
  return {x:cakeBox.left+u*cakeBox.width,y:cakeBox.top+v*cakeBox.height,u:u,v:v,zc:zc,scale:depthScale};
}

function get3dCakeGeom(){
  if(!has3dVideo)return null;
  if(cakeBox.width<=1)updateCakeBox();
  if(cakeBox.width<=1)return null;
  var p=getCakePhase();
  var lw=projectCakeLocal(-0.66,0.12,2.92,p);
  var rw=projectCakeLocal(0.66,0.12,2.92,p);
  var lf=projectCakeLocal(-0.66,0.12,3.00,p);
  var rf=projectCakeLocal(0.66,0.12,3.00,p);
  var cc=projectCakeLocal(0,0,1.48,p);
  return {
    leftWick:lw,rightWick:rw,
    leftFlame:lf,rightFlame:rf,
    crown:{x:(lf.x+rf.x)*0.5,y:(lf.y+rf.y)*0.5},
    cakeCenter:cc,
    rad:Math.max(44,cakeBox.width*0.28),
    boxWidth:cakeBox.width,boxHeight:cakeBox.height
  };
}

function restoreCakePoster(v){
  if(!v)return;
  var dp=v.getAttribute('data-poster');
  if(dp&&!v.getAttribute('poster')){
    v.setAttribute('poster',dp);
  }
}

function isCakeVideoPlaying(v){
  return !!(v&&!v.paused&&!v.ended&&v.readyState>=2);
}

function unbindCakePlayRetry(){
  if(!cakeRetryBound)return;
  cakeRetryBound=false;
  document.removeEventListener('touchend',onCakeRetryGesture,true);
  document.removeEventListener('click',onCakeRetryGesture,true);
  document.removeEventListener('WeixinJSBridgeReady',onCakeRetryGesture,false);
}

function onCakeRetryGesture(){
  if(!running||reduceMotion||!has3dVideo){
    unbindCakePlayRetry();
    return;
  }
  var v=getActiveCakeVideo();
  if(isCakeVideoPlaying(v)){
    unbindCakePlayRetry();
    return;
  }
  if(v===cakeVidUnlit)ensureUnlitHydrated(false,'auto');
  else ensureLitHydrated(false,'auto');
  attemptCakePlay(v);
}

function bindCakePlayRetry(){
  if(cakeRetryBound||!running||reduceMotion||!has3dVideo)return;
  cakeRetryBound=true;
  document.addEventListener('touchend',onCakeRetryGesture,{capture:true,passive:true});
  document.addEventListener('click',onCakeRetryGesture,{capture:true,passive:true});
  document.addEventListener('WeixinJSBridgeReady',onCakeRetryGesture,false);
}

function scheduleUnlitPrefetch(){
  if(!hasUnlitVideo||cakeVidUnlitHydrated||unlitHydrateTimer||!running||reduceMotion)return;
  unlitHydrateTimer=setTimeout(function(){
    unlitHydrateTimer=null;
    if(!running||reduceMotion||cakeVidUnlitHydrated)return;
    var mode=(window.__isSlowConnection&&window.__isSlowConnection())?'meta':'auto';
    if(mode!=='meta')ensureUnlitHydrated(false,'auto');
  },700);
}

function stopCakeWatchdog(){
  if(cakeWatchdogTimer){clearInterval(cakeWatchdogTimer);cakeWatchdogTimer=null;}
  cakeLastWatchTime=-1;
  cakeStuckTicks=0;
}

function startCakeWatchdog(){
  stopCakeWatchdog();
  if(!running||reduceMotion||!has3dVideo)return;
  cakeWatchdogTimer=setInterval(function(){
    if(!running||reduceMotion||!has3dVideo||(window.__isChapterActive&&!window.__isChapterActive('p10'))){
      stopCakeWatchdog();
      return;
    }
    var v=getActiveCakeVideo();
    if(!v)return;
    var ct=(v.currentTime&&isFinite(v.currentTime))?v.currentTime:0;
    if(isCakeVideoPlaying(v)&&ct>cakeLastWatchTime+0.02){
      cakeLastWatchTime=ct;
      cakeStuckTicks=0;
      unbindCakePlayRetry();
      return;
    }
    cakeStuckTicks++;
    var needsKick=!!(v.error||v.networkState===3||!v.getAttribute("src"));
    if(needsKick||(cakeStuckTicks>=2&&v.readyState<2&&v.networkState!==2)){
      if(v===cakeVidUnlit)ensureUnlitHydrated(true,'auto');
      else ensureLitHydrated(true,'auto');
    }
    if(v.paused||cakeStuckTicks>=2){
      bindCakePlayRetry();
      attemptCakePlay(v);
    }
  },3500);
}

function configureCakeVideo(v){
  if(!v||v.__p10CakeConfigured)return;
  v.__p10CakeConfigured=true;
  v.muted=true;
  v.defaultMuted=true;
  v.loop=true;
  v.playsInline=true;
  v.setAttribute('muted','');
  v.setAttribute('playsinline','');
  v.setAttribute('webkit-playsinline','');
  v.setAttribute('x5-playsinline','');
  v.setAttribute('x5-video-player-type','h5-page');
  v.setAttribute('x5-video-orientation','portrait');
  if(reduceMotion)v.removeAttribute('autoplay');

  function onReady(){
    if(running&&!reduceMotion&&v===getActiveCakeVideo()&&(!window.__isChapterActive||window.__isChapterActive('p10'))){
      if(!isCakeVideoPlaying(v))attemptCakePlay(v);
    } else if(!running){
      try{if(!v.paused)v.pause();}catch(e){}
    }
  }
  v.addEventListener('loadeddata',onReady);
  v.addEventListener('canplay',onReady);
  v.addEventListener('canplaythrough',onReady);
  v.addEventListener('playing',function(){
    if(!running||reduceMotion||(window.__isChapterActive&&!window.__isChapterActive('p10'))){
      try{v.pause();}catch(e){}
      return;
    }
    if(v===cakeVid){
      cakeErrRetries=0;
      scheduleUnlitPrefetch();
    } else if(v===cakeVidUnlit){
      cakeUnlitErrRetries=0;
    }
    if(v===getActiveCakeVideo()){
      cakeStuckTicks=0;
      unbindCakePlayRetry();
    }
  });
  v.addEventListener('timeupdate',function(){
    if(!running||v!==getActiveCakeVideo())return;
    if(isCakeVideoPlaying(v)){
      cakeStuckTicks=0;
      unbindCakePlayRetry();
      if(v===cakeVid&&v.readyState>=3)scheduleUnlitPrefetch();
    }
  });
  v.addEventListener('stalled',function(){
    if(running&&!reduceMotion&&v===getActiveCakeVideo()){
      bindCakePlayRetry();
    }
  });
  v.addEventListener('waiting',function(){
    if(running&&!reduceMotion&&v===getActiveCakeVideo()){
      bindCakePlayRetry();
    }
  });
}

function ensureLitHydrated(forceReload,preloadMode){
  if(!cakeVid||!has3dVideo)return false;
  restoreCakePoster(cakeVid);
  configureCakeVideo(cakeVid);
  var ds=cakeVid.dataset&&cakeVid.dataset.src;
  if(!ds)return false;
  var wantPreload=(preloadMode==='meta')?'metadata':'auto';
  var curSrc=cakeVid.getAttribute('src')||'';
  var broken=!!(cakeVid.error||cakeVid.networkState===3||!cakeVid.getAttribute("src"));
  if(curSrc&&!forceReload&&!broken){
    cakeVidHydrated=true;
    if(wantPreload==='auto'&&cakeVid.preload!=='auto')cakeVid.preload='auto';
    return true;
  }
  cakeVid.removeAttribute('loading');
  cakeVid.preload=wantPreload;
  var target=(forceReload&&cakeErrRetries>1)?(ds+(ds.indexOf('?')===-1?'?':'&')+'rt='+Date.now()):ds;
  cakeVid.src=target;
  cakeVidHydrated=true;

  return true;
}

function ensureUnlitHydrated(forceReload,preloadMode){
  if(!cakeVidUnlit||!hasUnlitVideo)return false;
  restoreCakePoster(cakeVidUnlit);
  configureCakeVideo(cakeVidUnlit);
  var ds=cakeVidUnlit.dataset&&cakeVidUnlit.dataset.src;
  if(!ds)return false;
  var wantPreload=(preloadMode==='meta')?'metadata':'auto';
  var curSrc=cakeVidUnlit.getAttribute('src')||'';
  var broken=!!(cakeVidUnlit.error||cakeVidUnlit.networkState===3||!cakeVidUnlit.getAttribute("src"));
  if(curSrc&&!forceReload&&!broken){
    cakeVidUnlitHydrated=true;
    if(wantPreload==='auto'&&cakeVidUnlit.preload!=='auto')cakeVidUnlit.preload='auto';
    return true;
  }
  cakeVidUnlit.removeAttribute('loading');
  cakeVidUnlit.preload=wantPreload;
  var target=(forceReload&&cakeUnlitErrRetries>1)?(ds+(ds.indexOf('?')===-1?'?':'&')+'rt='+Date.now()):ds;
  cakeVidUnlit.src=target;
  cakeVidUnlitHydrated=true;

  return true;
}

function preloadCakeVideos(mode){
  if(!has3dVideo||!cakeVid)return;
  restoreCakePoster(cakeVid);
  if(cakeVidUnlit)restoreCakePoster(cakeVidUnlit);
  if(reduceMotion)return;
  var effective=(mode==='meta'||(window.__isSlowConnection&&window.__isSlowConnection()))?'meta':'auto';
  if(effective==='meta')return;
  ensureLitHydrated(false,'auto');
  if(!running&&(!window.__isChapterActive||!window.__isChapterActive('p10'))){
    try{cakeVid.pause();}catch(e){}
  }
}

function attemptCakePlay(v){
  if(!v||!running||reduceMotion||!has3dVideo)return;
  if(window.__isChapterActive&&!window.__isChapterActive('p10')){
    try{v.pause();}catch(e){}
    return;
  }
  configureCakeVideo(v);
  if(v.error||v.networkState===3||!v.getAttribute("src")){
    if(v===cakeVidUnlit)ensureUnlitHydrated(true,'auto');
    else ensureLitHydrated(true,'auto');
  }
  try{
    v.muted=true;
    var vp=v.play();
    if(vp&&typeof vp.then==='function'){
      vp.then(function(){
        if(!running||reduceMotion||v!==getActiveCakeVideo()){
          try{v.pause();}catch(e){}
          return;
        }
        if(isCakeVideoPlaying(v))unbindCakePlayRetry();
      },function(){
        if(running&&!reduceMotion)bindCakePlayRetry();
      });
    }
  }catch(e){
    if(running&&!reduceMotion)bindCakePlayRetry();
  }
}

function syncVideoTime(target,source){
  if(!target||!source)return;
  var srcT=(source.currentTime&&isFinite(source.currentTime))?source.currentTime:0;
  var apply=function(){
    try{
      var d=(target.duration&&isFinite(target.duration)&&target.duration>0.5)?target.duration:CAKE_LOOP_SEC;
      target.currentTime=srcT%d;
    }catch(e){}
  };
  if(target.readyState>=1){
    apply();
  } else {
    target.addEventListener('loadedmetadata',apply,{once:true});
  }
}

function syncCandleVideos(fromToggle){
  if(cakeWrap)cakeWrap.classList.toggle('is-blown',!candlesLit);
  if(!has3dVideo||!cakeVid)return;
  if(candleSwapTimer){clearTimeout(candleSwapTimer);candleSwapTimer=null;}
  var showUnlit=(!candlesLit&&hasUnlitVideo&&cakeVidUnlit);
  var showVid=showUnlit?cakeVidUnlit:cakeVid;
  var hideVid=showUnlit?cakeVid:cakeVidUnlit;
  if(!reduceMotion){
    if(showUnlit)ensureUnlitHydrated(false,'auto');
    else ensureLitHydrated(false,'auto');
  }
  if(!reduceMotion&&fromToggle&&hideVid)syncVideoTime(showVid,hideVid);
  cakeVid.classList.toggle('is-active',!showUnlit);
  if(cakeVidUnlit)cakeVidUnlit.classList.toggle('is-active',!!showUnlit);
  if(reduceMotion){
    unbindCakePlayRetry();
    stopCakeWatchdog();
    try{cakeVid.pause();}catch(e){}
    if(cakeVidUnlit){try{cakeVidUnlit.pause();}catch(e){}}
    return;
  }
  if(running&&showVid){
    bindCakePlayRetry();
    attemptCakePlay(showVid);
    startCakeWatchdog();
  }
  if(hideVid){
    candleSwapTimer=setTimeout(function(){
      candleSwapTimer=null;
      try{if(!hideVid.paused)hideVid.pause();}catch(e){}
    },320);
  }
}

if(cakeVid){
  cakeVid.addEventListener('error',function(){
    if(cakeErrTimer){clearTimeout(cakeErrTimer);cakeErrTimer=null;}
    if(!running||reduceMotion){
      cakeVidHydrated=false;
      return;
    }
    if(cakeErrRetries<CAKE_MAX_RETRIES){
      var delay=CAKE_RETRY_DELAYS[Math.min(cakeErrRetries,CAKE_RETRY_DELAYS.length-1)];
      cakeErrRetries++;
      bindCakePlayRetry();
      cakeErrTimer=setTimeout(function(){
        cakeErrTimer=null;
        if(!running||reduceMotion)return;
        ensureLitHydrated(true,'auto');
        if(getActiveCakeVideo()===cakeVid)attemptCakePlay(cakeVid);
      },delay);
      return;
    }
    has3dVideo=false;
    if(cakeWrap)cakeWrap.classList.add('poster-only');
  });
}
if(cakeVidUnlit){
  cakeVidUnlit.addEventListener('error',function(){
    if(cakeUnlitErrTimer){clearTimeout(cakeUnlitErrTimer);cakeUnlitErrTimer=null;}
    if(!running||reduceMotion){
      cakeVidUnlitHydrated=false;
      return;
    }
    if(cakeUnlitErrRetries<CAKE_MAX_RETRIES){
      var delay=CAKE_RETRY_DELAYS[Math.min(cakeUnlitErrRetries,CAKE_RETRY_DELAYS.length-1)];
      cakeUnlitErrRetries++;
      cakeUnlitErrTimer=setTimeout(function(){
        cakeUnlitErrTimer=null;
        if(!running||reduceMotion)return;
        ensureUnlitHydrated(true,'auto');
        if(getActiveCakeVideo()===cakeVidUnlit)attemptCakePlay(cakeVidUnlit);
      },delay);
      return;
    }
    hasUnlitVideo=false;
  });
}
function syncCakeVideoMotion(isReduced){
  reduceMotion=!!isReduced;
  if(!cakeVid||!has3dVideo)return;
  if(reduceMotion){
    cakeVid.removeAttribute('autoplay');
    try{cakeVid.pause();}catch(e){}
    if(cakeVidUnlit){try{cakeVidUnlit.pause();}catch(e){}}
  } else if(running){
    syncCandleVideos(false);
  }
}
if(reduceMotionQuery&&reduceMotionQuery.addEventListener){
  reduceMotionQuery.addEventListener('change',function(ev){syncCakeVideoMotion(ev.matches);});
}

function rs(){
  var r=st.getBoundingClientRect();
  W=Math.max(1,r.width||window.innerWidth);
  H=Math.max(1,r.height||window.innerHeight);
  D=Math.min(window.devicePixelRatio||1,2);
  cv.width=Math.round(W*D);cv.height=Math.round(H*D);
  c.setTransform(D,0,0,D,0,0);
  updateCakeBox();
}

var PAL=['#f3b2cb','#ffd6e0','#fff0f5','#d6336c'];
function pc(){var x=R();return x<.4?0:x<.7?1:x<.85?2:3}
var LY=[{R:.205,h:.115},{R:.13,h:.095}];
var P=[[],[],[],[]];
function add(o){o.ph=R()*TP;o.sp=1.4+R()*3.2;o.sz=.6+R()*1.2;P[o.c].push(o)}
LY.forEach(function(l,i){
  var ns=i?1400:2300,nt=i?480:840,nd=i?340:540;
  for(var k=0;k<ns;k++)add({t:0,l:i,th:R()*TP,y:R(),c:pc()});
  for(k=0;k<nt;k++)add({t:1,l:i,th:R()*TP,r:Math.sqrt(R()),c:R()<.55?2:1});
  for(k=0;k<nd;k++)add({t:2,l:i,th:R()*TP,y:R(),c:R()<.7?2:1});
  for(k=0;k<240;k++)add({t:4,l:i,th:R()*TP,c:R()<.6?2:0});
});
for(var k=0;k<640;k++){var rr=R()<.75?.86+R()*.14:R()*.86;add({t:3,th:R()*TP,r:rr,c:R()<.5?0:R()<.5?2:1})}

// full-bleed ambient stars & starlight rain & bokeh
var stars=[];for(k=0;k<48;k++)stars.push({x:R(),y:R()*.88,r:.5+R()*1.2,ph:R()*TP,sp:1.2+R()*2.8});
var rain=[];function nr(y){return{x:R(),y:y,v:.035+R()*.08,s:.6+R()*1.5,ph:R()*TP,sp:2+R()*4,tr:R()<.3}}
for(k=0;k<150;k++)rain.push(nr(R()));
var bk=[];for(k=0;k<16;k++)bk.push({x:R(),y:R()*.92,r:.03+R()*.07,a:.03+R()*.055,ph:R()*TP,vx:(R()-.5)*.004});

// fireworks, shockwaves, wish stardust, heart halos, petals, ignition flares, interactive response state
var fw=[],rings=[],wishDust=[],meteors=[],embers=[],smoke=[],heartRings=[],petals=[],flares=[];
var cakeGlow=0,flameImpulse=0,burstCount=0,meteorTimer=1.4,comboTaps=0,lastTapTime=0;
var stageAura=0,stageAuraCol='255,212,170',starBoost=0,auroraWave=0;
var candlesLit=true,rotOffset=0,rotVel=0,tiltOffset=0,dragPrevX=0,dragPrevY=0,dragMoved=false;
var fxCounterEl=document.getElementById('p10FxCounter');
var fxDockEl=document.getElementById('p10FxDock');
var fxScheduledTimers=[];
function scheduleFx(fn,delay){
  var tid=setTimeout(function(){
    var idx=fxScheduledTimers.indexOf(tid);
    if(idx!==-1)fxScheduledTimers.splice(idx,1);
    if(running)fn();
  },delay);
  fxScheduledTimers.push(tid);
}
function pulseFxButton(btnEl){
  if(!btnEl||reduceMotion)return;
  btnEl.classList.remove('is-fx-pop');
  void btnEl.offsetWidth;
  btnEl.classList.add('is-fx-pop');
  if(fxDockEl){
    fxDockEl.classList.remove('is-dock-glow');
    void fxDockEl.offsetWidth;
    fxDockEl.classList.add('is-dock-glow');
  }
}
function spawnMeteor(opts){
  var o=opts||{};
  var dir=o.dir||(R()<.5?1:-1);
  var speedScale=o.fast?1.35:1;
  meteors.push({
    x:o.x!=null?o.x:W*(.12+R()*.78),
    y:o.y!=null?o.y:H*(.03+R()*.22),
    vx:dir*(W*(.28+R()*.22))*speedScale,
    vy:H*(.16+R()*.14)*speedScale,
    len:o.len||(58+R()*64),
    l:1,
    d:o.dur||(.75+R()*.45),
    w:o.w||2.1,
    glint:!!o.glint,
    col:o.col||(R()<.5?'255,230,178':'255,200,222')
  });
  if(meteors.length>20)meteors.splice(0,meteors.length-20);
}
function spawnHeartRing(x,y,maxScale,col){
  heartRings.push({x:x,y:y,s:maxScale*.16,maxS:maxScale,a:.95,col:col||'255,204,224',rot:(R()-.5)*.08});
  if(heartRings.length>6)heartRings.splice(0,heartRings.length-6);
}
function spawnPetals(count,edgeBias){
  var pCols=['#ffd6e4','#f7b4cd','#ffe4b5','#ff9ec0','#fff0f5'];
  for(var i=0;i<count;i++){
    var px;
    if(edgeBias){
      px=R()<.5?(W*(.04+R()*.26)):(W*(.70+R()*.26));
    } else {
      px=W*(.08+R()*.84);
    }
    petals.push({
      x:px,y:H*(-.03-R()*.14),
      vx:(R()-.5)*28,vy:42+R()*54,
      sz:4.5+R()*4.5,rot:R()*TP,vr:(R()-.5)*3.4,
      sway:R()*TP,l:1,d:2.2+R()*1.4,
      col:pCols[i%pCols.length]
    });
  }
  if(petals.length>56)petals.splice(0,petals.length-56);
}
function spawnFlare(x,y,maxR,col){
  flares.push({x:x,y:y,r:maxR*.22,maxR:maxR,l:1,d:.58,col:col||'255,226,162'});
  if(flares.length>8)flares.splice(0,flares.length-8);
}
var candleZone={cx:195,cy:320,rad:72,lx:150,ly:320,rx:240,ry:320};
var BELLS=[523.25,587.33,659.25,783.99,880,1046.5];

function playSparkle(isWish){
  try{
    var audioCtx=window.__getAudioContext?window.__getAudioContext():null;
    if(!audioCtx)return;
    var now=audioCtx.currentTime;
    var notes=isWish?[659.25,783.99,1046.5]:[BELLS[burstCount%BELLS.length]];
    notes.forEach(function(freq,idx){
      var tStart=now+idx*0.065;
      var o=audioCtx.createOscillator(),g=audioCtx.createGain();
      o.type='sine';
      o.frequency.setValueAtTime(freq,tStart);
      o.frequency.exponentialRampToValueAtTime(freq*1.015,tStart+0.35);
      g.gain.setValueAtTime(0.0001,tStart);
      g.gain.exponentialRampToValueAtTime(isWish?0.055:0.045,tStart+0.015);
      g.gain.exponentialRampToValueAtTime(0.0001,tStart+0.55);
      o.connect(g);g.connect(audioCtx.destination);
      o.start(tStart);o.stop(tStart+0.6);
    });
  }catch(e){}
}

function getLayout(){
  var U=Math.min(W,H*.64,520);
  var cx=W>=720?(W*.5-U*.27):(W*.5);
  var b0=W>=720?(H*.52+U*.12):(H*.58+U*.10);
  return {U:U,cx:cx,b0:b0};
}

function burst(x,y,mode,silent){
  burstCount++;
  var L=getLayout(),U=L.U;
  if(fxCounterEl)fxCounterEl.textContent=String(burstCount);
  var style=mode||(burstCount%5===0?'willow':(burstCount%4===0?'heart':(burstCount%2===0?'ring':'classic')));
  var hue=[[243,178,203],[255,214,224],[245,204,143],[255,148,188]];
  rings.push({x:x,y:y,r:6,maxR:U*(style==='heart'?.22:.16),a:.75,col:style==='heart'?'245,204,143':'243,178,203'});
  if(rings.length>8)rings.splice(0,rings.length-8);
  cakeGlow=Math.min(1,cakeGlow+(style==='heart'?.75:.45));
  flameImpulse=(R()<.5?-1:1)*(.85+R()*.45);
  if(!silent)playSparkle(style==='heart');

  if(style==='heart'){
    var nH=72;
    for(var i=0;i<nH;i++){
      var th=(i/nH)*TP;
      var hx=16*Math.pow(Math.sin(th),3);
      var hy=-(13*Math.cos(th)-5*Math.cos(2*th)-2*Math.cos(3*th)-Math.cos(4*th));
      var sc=U*.0082*(.85+R()*.22);
      fw.push({x:x,y:y,px:x,py:y,vx:hx*sc*1.15,vy:hy*sc*1.15,l:1,d:.72+R()*.35,col:hue[i%4],s:1.4+R()*1.5,gl:true});
    }
  } else if(style==='ring'){
    var n1=46,n2=34;
    for(var j=0;j<n1;j++){
      var a1=(j/n1)*TP+(R()-.5)*.08,v1=U*.28*(.9+R()*.18);
      fw.push({x:x,y:y,px:x,py:y,vx:Math.cos(a1)*v1,vy:Math.sin(a1)*v1,l:1,d:.62+R()*.32,col:hue[j%2],s:1.4+R()*1.4,gl:true});
    }
    for(var m=0;m<n2;m++){
      var a2=(m/n2)*TP,v2=U*.14*(.88+R()*.22);
      fw.push({x:x,y:y,px:x,py:y,vx:Math.cos(a2)*v2,vy:Math.sin(a2)*v2,l:1,d:.52+R()*.28,col:hue[2],s:1.2+R()*1.2,gl:false});
    }
  } else if(style==='willow'){
    var nw=96;
    for(var w=0;w<nw;w++){
      var aw=(w/nw)*TP+(R()-.5)*.08,vw=(.4+R()*1.85)*U*.22;
      fw.push({x:x,y:y,px:x,py:y,vx:Math.cos(aw)*vw,vy:Math.sin(aw)*vw-U*.04,l:1,d:1.05+R()*.55,col:w%3===0?[245,204,143]:hue[w%4],s:1.2+R()*1.7,gl:w%3===0});
    }
    rings.push({x:x,y:y,r:10,maxR:U*.24,a:.82,col:'245,204,143'});
  } else {
    var n=88;
    for(var k=0;k<n;k++){
      var a=R()*TP,v=(.35+R()*R()*2.3)*U*.2;
      fw.push({x:x,y:y,px:x,py:y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:1,d:.5+R()*.48,col:hue[k%4],s:1+R()*1.6,gl:k%4===0});
    }
  }
  if(fw.length>480)fw.splice(0,fw.length-480);
}

function spawnWish(cx,cy,U,extraCount){
  var n=extraCount||28;
  for(var i=0;i<n;i++){
    wishDust.push({
      x:cx+(R()-.5)*U*.18,y:cy+(R()-.5)*U*.08,
      vx:(R()-.5)*U*.055,vy:-U*(.13+R()*.20),
      s:1.3+R()*2.5,l:1,d:.95+R()*.65,
      star:i%5===0,
      col:i%3===0?'#fff5d6':(i%2?'#ffe6a8':'#ffd6e8')
    });
  }
  if(wishDust.length>130)wishDust.splice(0,wishDust.length-130);
}

function toggleCandles(triggerBurst){
  candlesLit=!candlesLit;
  var btnC=document.getElementById('p10BtnCandle');
  if(btnC){
    btnC.classList.toggle('is-blown',!candlesLit);
    btnC.classList.toggle('is-lit-pulse',candlesLit);
    pulseFxButton(btnC);
  }
  syncCandleVideos(true);
  var Lc2=getLayout();
  var g3=has3dVideo?get3dCakeGeom():null;
  var wicks=g3?[g3.leftWick,g3.rightWick]:[{x:candleZone.cx-Lc2.U*.03,y:candleZone.cy},{x:candleZone.cx+Lc2.U*.03,y:candleZone.cy}];
  var crown=g3?g3.crown:{x:candleZone.cx,y:candleZone.cy};
  if(!candlesLit){
    stageAura=0.85;stageAuraCol='224,186,238';starBoost=1.0;
    rings.push({x:crown.x,y:crown.y,r:10,maxR:Lc2.U*.34,a:.82,col:'235,212,248'});
    if(rings.length>16)rings.splice(0,rings.length-16);
    wicks.forEach(function(wk){
      for(var si=0;si<13;si++){
        smoke.push({x:wk.x+(R()-.5)*6,y:wk.y-si*3.2-R()*5,vx:(R()-.5)*14,vy:-24-si*2.6-R()*22,r:4.5+si*1.25+R()*4,l:1,d:1.35+R()*.75});
      }
      spawnWish(wk.x,wk.y,Lc2.U*.65,24);
    });
    if(smoke.length>48)smoke.splice(0,smoke.length-48);
    playSparkle(true);
    if(triggerBurst!==false&&!reduceMotion){
      spawnHeartRing(crown.x,crown.y-Lc2.U*.08,Lc2.U*.012,'255,212,232');
      burst(crown.x,crown.y-Lc2.U*.14,'heart',false);
      spawnPetals(24,true);
      scheduleFx(function(){
        burst(W*.20,H*.24,'willow',false);
        spawnMeteor({x:W*.86,y:H*.08,dir:-1,len:118,w:2.6,glint:true,col:'255,232,182'});
      },160);
      scheduleFx(function(){
        burst(W*.80,H*.24,'ring',false);
        spawnMeteor({x:W*.72,y:H*.04,dir:-1,len:128,w:2.8,glint:true,col:'255,204,228'});
      },320);
      scheduleFx(function(){
        spawnMeteor({x:W*.92,y:H*.16,dir:-1,len:106,w:2.4,glint:true,col:'255,238,196'});
      },480);
      if(typeof window.confetti==='function'){
        try{window.confetti({particleCount:68,spread:88,origin:{y:0.44},colors:['#f3b2cb','#f5cc8f','#ffd6e0','#fff0f5']});}catch(err){}
      }
    }
  } else {
    cakeGlow=1.35;
    flameImpulse=1.35;
    stageAura=0.95;stageAuraCol='255,216,144';
    wicks.forEach(function(wk){
      spawnFlare(wk.x,wk.y-6,Lc2.U*.18,'255,228,158');
      rings.push({x:wk.x,y:wk.y-4,r:4,maxR:Lc2.U*.22,a:.88,col:'255,224,152'});
      for(var ei=0;ei<18;ei++){
        var ang=-Math.PI*.5+(R()-.5)*1.8;
        var sp=34+R()*58;
        embers.push({x:wk.x+(R()-.5)*8,y:wk.y-6,vx:Math.cos(ang)*sp,vy:Math.sin(ang)*sp-16,s:1.3+R()*2.1,l:1,d:.75+R()*.5});
      }
      spawnWish(wk.x,wk.y,Lc2.U*.65,22);
    });
    if(embers.length>60)embers.splice(0,embers.length-60);
    if(rings.length>16)rings.splice(0,rings.length-16);
    if(!reduceMotion){
      burst(crown.x,crown.y-Lc2.U*.11,'willow',false);
      scheduleFx(function(){
        burst(W*.26,H*.26,'ring',false);
        burst(W*.74,H*.26,'ring',true);
      },200);
      spawnPetals(16,true);
    }
  }
}

var turnStart=0,turnDistance=0;var p10Dragging=false,p10LastTrail=0;
cv.addEventListener('pointerdown',function(e){
  p10Dragging=true;dragMoved=false;turnStart=getActiveCakeVideo()?.currentTime||0;turnDistance=0; try{cv.setPointerCapture(e.pointerId)}catch{}
  dragPrevX=e.clientX;dragPrevY=e.clientY;
  var r=cv.getBoundingClientRect();
  var x=e.clientX-r.left,y=e.clientY-r.top;
  var nowT=Date.now();
  if(nowT-lastTapTime<650)comboTaps++; else comboTaps=1;
  lastTapTime=nowT;
  var nearCandle=has3dVideo
    ?(Math.hypot(x-candleZone.lx,y-candleZone.ly)<=34||Math.hypot(x-candleZone.rx,y-candleZone.ry)<=34||Math.hypot(x-candleZone.cx,y-candleZone.cy)<=candleZone.rad*.75)
    :(Math.hypot(x-candleZone.cx,y-candleZone.cy)<=candleZone.rad);
  if(nearCandle){
    var L=getLayout();
    spawnWish(candleZone.lx,candleZone.ly,L.U*.55);
    spawnWish(candleZone.rx,candleZone.ry,L.U*.55);
    burst(candleZone.cx,candleZone.cy-L.U*.10,'heart',false);
    spawnMeteor();
  } else {
    burst(x,y,null,false);
  }
  if(comboTaps>=3||(burstCount>0&&burstCount%5===0)){
    comboTaps=0;
    var Lc=getLayout();
    setTimeout(function(){if(running)burst(W*.22,H*.26,'willow',false);},120);
    setTimeout(function(){if(running)burst(W*.78,H*.26,'heart',false);},280);
    setTimeout(function(){if(running){burst(candleZone.cx,candleZone.cy-Lc.U*.12,'ring',false);spawnMeteor();spawnMeteor();}},440);
    if(typeof window.confetti==='function'){
      try{window.confetti({particleCount:45,spread:80,origin:{y:0.45},colors:['#f3b2cb','#f5cc8f','#ffd6e0','#fff0f5']});}catch(err){}
    }
  }
});
cv.addEventListener('pointermove',function(e){
  if(!p10Dragging||reduceMotion)return;
  var dx=e.clientX-dragPrevX,dy=e.clientY-dragPrevY;
  dragPrevX=e.clientX;dragPrevY=e.clientY;
  if(Math.abs(dx)>2||Math.abs(dy)>2)dragMoved=true;
  if(has3dVideo && dragMoved){
    const movie=getActiveCakeVideo();
    turnDistance+=dx; if(movie && movie.readyState>=1 && Number.isFinite(movie.duration) && movie.duration>0){
      const length=movie.duration;
      movie.currentTime=((turnStart+turnDistance*length/Math.max(300,cakeBox.width*1.45))%length+length)%length;
    }
  }else if(!has3dVideo){
    rotVel=Math.max(-4.5,Math.min(4.5,rotVel+dx*0.018));
    tiltOffset=Math.max(-0.08,Math.min(0.11,tiltOffset+dy*0.0007));
  }
  var nowT=Date.now();if(nowT-p10LastTrail<36)return;p10LastTrail=nowT;
  var r=cv.getBoundingClientRect();
  var tx=e.clientX-r.left,ty=e.clientY-r.top;
  for(var k=0;k<3;k++){
    wishDust.push({x:tx+(R()-.5)*12,y:ty+(R()-.5)*12,vx:(R()-.5)*22,vy:-18-R()*26,s:1.1+R()*2,l:1,d:.55+R()*.35,col:k%2?'#ffe6a8':'#ffd6e8'});
  }
  if(wishDust.length>88)wishDust.splice(0,wishDust.length-88);
});
window.addEventListener('pointerup',function(){p10Dragging=false;});
window.addEventListener('pointercancel',function(){p10Dragging=false;});
var btnCandle=document.getElementById('p10BtnCandle');
if(btnCandle)btnCandle.addEventListener('click',function(ev){
  ev.stopPropagation();
  toggleCandles(true);if(!reduceMotion&&!candlesLit&&window.confetti)window.confetti({particleCount:75,spread:100});
});
var btnSalvo=document.getElementById('p10BtnSalvo');
if(btnSalvo)btnSalvo.addEventListener('click',function(ev){
  ev.stopPropagation();
  pulseFxButton(btnSalvo);
  var Ls=getLayout();
  stageAura=1.0;stageAuraCol='255,198,218';cakeGlow=Math.min(1.4,cakeGlow+.9);
  burst(W*.18,H*.24,'willow',false);
  burst(W*.82,H*.24,'willow',true);
  spawnFlare(W*.18,H*.24,Ls.U*.18,'255,214,228');
  spawnFlare(W*.82,H*.24,Ls.U*.18,'255,224,166');
  if(!reduceMotion){
    spawnPetals(28,true);
    scheduleFx(function(){
      burst(W*.50,H*.18,'ring',false);
      rings.push({x:W*.50,y:H*.18,r:8,maxR:Ls.U*.30,a:.9,col:'255,224,158'});
    },190);
    scheduleFx(function(){
      burst(W*.22,H*.40,'classic',false);
      burst(W*.78,H*.40,'classic',true);
    },380);
    scheduleFx(function(){
      burst(candleZone.cx,candleZone.cy-Ls.U*.13,'heart',false);
      spawnHeartRing(candleZone.cx,candleZone.cy-Ls.U*.10,Ls.U*.011,'255,214,162');
    },560);
    if(typeof window.confetti==='function'){
      try{window.confetti({particleCount:58,spread:86,origin:{y:0.38},colors:['#f3b2cb','#f5cc8f','#ffd6e0','#fff0f5']});}catch(err){}
    }
  }
});
var btnMeteor=document.getElementById('p10BtnMeteor');
if(btnMeteor)btnMeteor.addEventListener('click',function(ev){
  ev.stopPropagation();
  pulseFxButton(btnMeteor);
  playSparkle(true);
  starBoost=1.35;auroraWave=1.0;stageAura=0.72;stageAuraCol='245,214,174';
  if(!reduceMotion){
    var shower=[
      {x:.88,y:.05,len:142,w:3.0,col:'255,236,184',delay:0},
      {x:.66,y:.03,len:118,w:2.4,col:'255,204,228',delay:70},
      {x:.94,y:.15,len:156,w:3.1,col:'255,244,210',delay:140},
      {x:.52,y:.06,len:112,w:2.3,col:'255,220,236',delay:210},
      {x:.80,y:.11,len:168,w:3.2,col:'255,232,176',delay:290},
      {x:.96,y:.24,len:124,w:2.5,col:'255,200,224',delay:370},
      {x:.60,y:.02,len:148,w:2.8,col:'255,238,194',delay:460},
      {x:.86,y:.09,len:134,w:2.6,col:'255,214,234',delay:560},
      {x:.72,y:.16,len:152,w:2.9,col:'255,234,180',delay:670},
      {x:.92,y:.04,len:162,w:3.0,col:'255,242,208',delay:780},
      {x:.44,y:.04,len:108,w:2.2,col:'255,208,230',delay:890},
      {x:.78,y:.20,len:136,w:2.7,col:'255,230,178',delay:1010}
    ];
    shower.forEach(function(item){
      scheduleFx(function(){
        spawnMeteor({x:W*item.x,y:H*item.y,dir:-1,fast:true,len:item.len,w:item.w,glint:true,col:item.col,dur:.85+R()*.35});
      },item.delay);
    });
    spawnWish(W*.5,H*.18,getLayout().U*.9,30);
  }
});
var btnWish=document.getElementById('p10BtnWish');
if(btnWish)btnWish.addEventListener('click',function(ev){
  ev.stopPropagation();
  pulseFxButton(btnWish);
  var Lw=getLayout();
  cakeGlow=Math.min(1.4,cakeGlow+1.0);
  stageAura=1.0;stageAuraCol='255,190,218';
  spawnWish(candleZone.lx,candleZone.ly,Lw.U*.8,30);
  spawnWish(candleZone.rx,candleZone.ry,Lw.U*.8,30);
  spawnHeartRing(candleZone.cx,candleZone.cy-Lw.U*.04,Lw.U*.014,'255,196,222');
  spawnFlare(candleZone.cx,candleZone.cy-Lw.U*.08,Lw.U*.22,'255,218,174');
  burst(candleZone.cx,candleZone.cy-Lw.U*.12,'heart',false);
  if(!reduceMotion){
    spawnPetals(32,false);
    scheduleFx(function(){
      spawnHeartRing(candleZone.cx,candleZone.cy-Lw.U*.06,Lw.U*.0185,'255,224,166');
      burst(candleZone.cx,candleZone.cy-Lw.U*.10,'ring',false);
    },220);
    scheduleFx(function(){
      spawnWish(candleZone.cx,candleZone.cy+Lw.U*.16,Lw.U*.95,28);
      spawnMeteor({x:W*.84,y:H*.07,dir:-1,len:126,w:2.6,glint:true,col:'255,226,184'});
    },380);
    if(typeof window.confetti==='function'){
      try{window.confetti({particleCount:64,spread:82,origin:{y:0.52},colors:['#f3b2cb','#f5cc8f','#ffd6e0','#fff0f5','#ff8eb4']});}catch(err){}
    }
  }
});

function ell(x,y,rx,ry,a,lw){c.beginPath();c.ellipse(x,y,rx,ry,0,0,TP);c.lineWidth=lw;c.strokeStyle='rgba(255,244,248,'+a+')';c.stroke()}
function arc(x,y,rx,ry,a,lw){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI);c.lineWidth=lw;c.strokeStyle='rgba(255,244,248,'+a+')';c.stroke()}
function flame(x,y,h,t,ph){
  var fl=1+.12*Math.sin(t*9+ph)+.07*Math.sin(t*15+ph*2)+cakeGlow*.14;
  var sw=(Math.sin(t*3.1+ph)*.12+flameImpulse*.28)*h;
  var hh=h*fl;
  var g=c.createRadialGradient(x,y-hh*.4,0,x,y-hh*.4,hh*(2.6+cakeGlow*.8));
  g.addColorStop(0,'rgba(255,214,160,'+(.46+cakeGlow*.2)+')');g.addColorStop(.4,'rgba(243,178,203,'+(.18+cakeGlow*.1)+')');g.addColorStop(1,'rgba(232,155,184,0)');
  c.fillStyle=g;c.fillRect(x-hh*3.5,y-hh*3.6,hh*7,hh*7);
  c.beginPath();c.moveTo(x,y);
  c.bezierCurveTo(x-hh*.42,y-hh*.35,x-hh*.2+sw*.3,y-hh*.75,x+sw,y-hh*1.15);
  c.bezierCurveTo(x+hh*.22+sw*.3,y-hh*.75,x+hh*.42,y-hh*.35,x,y);
  var f=c.createLinearGradient(x,y,x,y-hh*1.15);
  f.addColorStop(0,'#ffb43a');f.addColorStop(.5,'#ffd877');f.addColorStop(1,'#fff6cf');
  c.fillStyle=f;c.fill();
  c.beginPath();c.ellipse(x,y-hh*.22,hh*.1,hh*.2,0,0,TP);c.fillStyle='rgba(255,255,240,.92)';c.fill();
}

var t0=performance.now(),last=t0,rafId=null,running=false,burstTimer=null;
function start(){
  if(running)return;
  running=true;rs();t0=performance.now();last=t0;
  if(cakeVid){
    if(!has3dVideo&&cakeVid.dataset&&cakeVid.dataset.src){
      has3dVideo=true;
      cakeErrRetries=0;
      if(cakeWrap)cakeWrap.classList.remove('poster-only');
    }
    if(cakeVidUnlit&&!hasUnlitVideo&&cakeVidUnlit.dataset&&cakeVidUnlit.dataset.src){
      hasUnlitVideo=true;
      cakeUnlitErrRetries=0;
    }
  }
  if(cakeVid&&has3dVideo){
    restoreCakePoster(cakeVid);
    if(cakeVidUnlit)restoreCakePoster(cakeVidUnlit);
    if(!reduceMotion){
      ensureLitHydrated(false,'auto');
      syncCakeVideoMotion(reduceMotion);
      if(isCakeVideoPlaying(cakeVid)&&cakeVid.readyState>=3){
        scheduleUnlitPrefetch();
      }
    } else {
      syncCakeVideoMotion(true);
    }
  }
  if(reduceMotion){frame(performance.now());return;}
  rafId=requestAnimationFrame(frame);
  burstTimer=setTimeout(function(){
    if(running){
      var L=getLayout();
      var g3=has3dVideo?get3dCakeGeom():null;
      var bx=g3?g3.crown.x:L.cx,by=g3?(g3.crown.y-L.U*.16):(L.b0-L.U*.28);
      burst(bx,by,'classic',true);
    }
  },550);
}
function stop(){
  running=false;
  unbindCakePlayRetry();
  stopCakeWatchdog();
  if(rafId){cancelAnimationFrame(rafId);rafId=null;}
  if(burstTimer){clearTimeout(burstTimer);burstTimer=null;}
  if(unlitHydrateTimer){clearTimeout(unlitHydrateTimer);unlitHydrateTimer=null;}
  if(candleSwapTimer){clearTimeout(candleSwapTimer);candleSwapTimer=null;}
  if(cakeErrTimer){clearTimeout(cakeErrTimer);cakeErrTimer=null;}
  if(cakeUnlitErrTimer){clearTimeout(cakeUnlitErrTimer);cakeUnlitErrTimer=null;}
  while(fxScheduledTimers.length){clearTimeout(fxScheduledTimers.pop());}
  if(cakeVid&&!cakeVid.paused){try{cakeVid.pause();}catch(e){}}
  if(cakeVidUnlit&&!cakeVidUnlit.paused){try{cakeVidUnlit.pause();}catch(e){}}
  fw.length=0;rings.length=0;wishDust.length=0;meteors.length=0;embers.length=0;smoke.length=0;heartRings.length=0;petals.length=0;flares.length=0;rotVel=0;tiltOffset=0;stageAura=0;starBoost=0;auroraWave=0;
  if(window.__clearAndShrinkCanvas)window.__clearAndShrinkCanvas(cv,c);
  else c.clearRect(0,0,W,H);
}

function frame(now){
  rafId=null;
  if(!running||(window.__isChapterActive&&!window.__isChapterActive('p10'))){return;}
  var t=(now-t0)/1000,dt=Math.min((now-last)/1000,.05);last=now;
  cakeGlow=Math.max(0,cakeGlow-dt*1.05);
  stageAura=Math.max(0,stageAura-dt*0.95);
  starBoost=Math.max(0,starBoost-dt*0.65);
  auroraWave=Math.max(0,auroraWave-dt*0.55);
  flameImpulse*=Math.pow(.08,dt);

  c.globalCompositeOperation='source-over';
  c.clearRect(0,0,W,H);
  var bgg=c.createRadialGradient(W*.5,H*.45,0,W*.5,H*.45,Math.max(W,H)*.75);
  bgg.addColorStop(0,'rgba(53,19,39,.14)');bgg.addColorStop(.6,'rgba(27,9,20,.24)');bgg.addColorStop(1,'rgba(14,4,11,.42)');
  c.fillStyle=bgg;c.fillRect(0,0,W,H);

  var L=getLayout(),U=L.U,cx=L.cx,b0=L.b0;
  rotOffset+=rotVel*dt;
  rotVel*=Math.pow(.18,dt);
  if(!p10Dragging)tiltOffset*=Math.pow(.22,dt);
  K=.3+tiltOffset;
  var fy=Math.sin(t*.9)*U*.006,br=.5+.5*Math.sin(t*1.3)+cakeGlow*.55,rot=t*.28+rotOffset;
  b0+=fy;

  c.globalCompositeOperation='lighter';
  // twinkling stars across full screen (boosted during meteor shower)
  for(var si=0;si<stars.length;si++){
    var stp=stars[si];
    var sa=Math.min(1,(.15+.45*(.5+.5*Math.sin(t*stp.sp+stp.ph)))*(1+starBoost*.65));
    var sr=stp.r*(1+starBoost*.35);
    c.globalAlpha=sa;c.fillStyle=starBoost>.25&&si%3===0?'#fff3cc':'#ffe8f0';
    c.beginPath();c.arc(stp.x*W,stp.y*H,sr,0,TP);c.fill();
  }
  c.globalAlpha=1;

  // subtle celebratory aurora / stage aura pulse (frames sky & cake without washing out text)
  if(auroraWave>0.01){
    var ag=c.createLinearGradient(0,0,W,H*.36);
    ag.addColorStop(0,'rgba(243,178,203,0)');
    ag.addColorStop(.35,'rgba(243,178,203,'+(auroraWave*.18).toFixed(3)+')');
    ag.addColorStop(.68,'rgba(245,204,143,'+(auroraWave*.22).toFixed(3)+')');
    ag.addColorStop(1,'rgba(245,204,143,0)');
    c.fillStyle=ag;c.fillRect(0,0,W,H*.42);
  }
  if(stageAura>0.01){
    var sag=c.createRadialGradient(W*.5,H*.46,U*.08,W*.5,H*.46,Math.max(W,H)*.62);
    sag.addColorStop(0,'rgba('+stageAuraCol+','+(stageAura*.20).toFixed(3)+')');
    sag.addColorStop(.55,'rgba('+stageAuraCol+','+(stageAura*.09).toFixed(3)+')');
    sag.addColorStop(1,'rgba('+stageAuraCol+',0)');
    c.fillStyle=sag;c.fillRect(0,0,W,H);
  }

  var g3=has3dVideo?get3dCakeGeom():null;
  var glowX=g3?g3.cakeCenter.x:cx,glowY=g3?g3.cakeCenter.y:(b0-U*.12);
  var litFactor=candlesLit?1:.55;

  // ambient glow aligned to live cake center
  var g=c.createRadialGradient(glowX,glowY,0,glowX,glowY,U*.62);
  g.addColorStop(0,'rgba(243,178,203,'+((.13+.05*br)*litFactor)+')');g.addColorStop(1,'rgba(232,155,184,0)');
  c.fillStyle=g;c.fillRect(0,0,W,H);
  g=c.createRadialGradient(W*.5,-H*.05,0,W*.5,-H*.05,H*.5);
  g.addColorStop(0,'rgba(243,178,203,.10)');g.addColorStop(1,'rgba(243,178,203,0)');
  c.fillStyle=g;c.fillRect(0,0,W,H);

  // bokeh across full screen
  bk.forEach(function(b){
    b.x+=b.vx*dt;if(b.x<-.1)b.x=1.1;if(b.x>1.1)b.x=-.1;
    var r=b.r*U,x=b.x*W,y=b.y*H,a=b.a*(.7+.3*Math.sin(t*.8+b.ph));
    var gg=c.createRadialGradient(x,y,r*.2,x,y,r);gg.addColorStop(0,'rgba(255,214,224,'+a*.5+')');gg.addColorStop(.85,'rgba(243,178,203,'+a+')');gg.addColorStop(1,'rgba(243,178,203,0)');
    c.fillStyle=gg;c.beginPath();c.arc(x,y,r,0,TP);c.fill();
  });

  var top=b0-(LY[0].h+LY[1].h)*U,fs=U*.125;
  var sx=cx-fs*.45,ty=top+U*.004,w2=fs*.46,w0=fs*.46;
  if(g3){
    candleZone.cx=g3.crown.x;candleZone.cy=g3.crown.y;candleZone.rad=g3.rad;
    candleZone.lx=g3.leftFlame.x;candleZone.ly=g3.leftFlame.y;
    candleZone.rx=g3.rightFlame.x;candleZone.ry=g3.rightFlame.y;
    if(candlesLit){
      var flR=Math.max(16,g3.boxWidth*0.115)*(1+cakeGlow*0.35);
      var flA=0.22+0.07*Math.sin(t*7.5)+cakeGlow*0.24;
      [g3.leftFlame,g3.rightFlame].forEach(function(fp){
        var rLocal=flR*(fp.scale||1);
        var fg=c.createRadialGradient(fp.x,fp.y,0,fp.x,fp.y,rLocal);
        fg.addColorStop(0,'rgba(255,232,170,'+flA.toFixed(3)+')');
        fg.addColorStop(0.42,'rgba(255,192,130,'+(flA*0.42).toFixed(3)+')');
        fg.addColorStop(1,'rgba(243,178,203,0)');
        c.fillStyle=fg;
        c.beginPath();c.arc(fp.x,fp.y,rLocal,0,TP);c.fill();
      });
    }
  } else {
    candleZone.cx=cx;candleZone.cy=ty-fs*.6;candleZone.rad=Math.max(48,fs*1.25);
    candleZone.lx=sx+w2*.5;candleZone.ly=ty-fs*.76;
    candleZone.rx=sx+w2-fs*.02+w0*.5;candleZone.ry=ty-fs*.76;
  }

  if(!has3dVideo&&!cakeWrap){
  // plate
  var py=b0+U*.014,pR=U*.245;
  g=c.createRadialGradient(cx,py,0,cx,py,pR);
  g.addColorStop(0,'rgba(255,214,224,.02)');g.addColorStop(.8,'rgba(255,214,224,'+(.10+cakeGlow*.06)+')');g.addColorStop(1,'rgba(255,214,224,0)');
  c.save();c.translate(cx,py);c.scale(1,K);c.translate(-cx,-py);c.fillStyle=g;c.beginPath();c.arc(cx,py,pR*1.08,0,TP);c.fill();c.restore();
  ell(cx,py,pR,pR*K,.14+.08*br,7);ell(cx,py,pR,pR*K,.55,1.3);ell(cx,py,pR*.93,pR*K*.93,.25,1);

  // outlines
  LY.forEach(function(l,i){
    var base=i?b0-LY[0].h*U:b0,Rr=l.R*U,h=l.h*U;
    arc(cx,base,Rr,Rr*K,.14+.08*br,6);arc(cx,base,Rr,Rr*K,.72,1.3);
    c.beginPath();c.moveTo(cx-Rr,base);c.lineTo(cx-Rr,base-h);c.moveTo(cx+Rr,base);c.lineTo(cx+Rr,base-h);
    c.lineWidth=1.2;c.strokeStyle='rgba(255,244,248,.58)';c.stroke();
    c.lineWidth=6;c.strokeStyle='rgba(243,178,203,'+(.09+.05*br)+')';c.stroke();
    ell(cx,base-h,Rr,Rr*K,.18+.08*br,6);ell(cx,base-h,Rr,Rr*K,.82,1.4);
  });

  // cake particles
  for(var ci=0;ci<4;ci++){
    c.fillStyle=PAL[ci];
    var arr=P[ci];
    for(var i=0;i<arr.length;i++){
      var p=arr[i],x,y,a,l,Rr,h,base,s;
      if(p.t===3){var ang=p.th+rot*.3;x=cx+pR*p.r*Math.cos(ang);y=py+pR*p.r*K*Math.sin(ang);a=.25+.75*Math.pow(.5+.5*Math.sin(t*p.sp+p.ph),2)}
      else{
        l=LY[p.l];Rr=l.R*U;h=l.h*U;base=p.l?b0-LY[0].h*U:b0;
        var an=p.th+rot;s=Math.sin(an);
        var tw=Math.pow(.5+.5*Math.sin(t*p.sp+p.ph),2);
        if(p.t===0){if(s<.03)continue;x=cx+Rr*Math.cos(an);y=base-p.y*h+Rr*K*s;
          var lt=.55+.45*Math.cos(an-1.9);a=(.25+.75*tw)*lt*Math.min(1,s*5)}
        else if(p.t===1){
          if(p.l===0&&p.r*l.R<LY[1].R*1.03)continue;
          x=cx+Rr*p.r*Math.cos(an);y=base-h+Rr*K*p.r*s;a=(.35+.65*tw)*.85}
        else if(p.t===2){if(s<.03)continue;
          var dl=Math.pow(Math.abs(Math.sin(p.th*7)),.8)*h*.28+h*.06;
          x=cx+Rr*Math.cos(an);y=base-h+p.y*dl+Rr*K*s;a=(.4+.6*tw)*Math.min(1,s*5)*(1-p.y*.35)}
        else{x=cx+Rr*Math.cos(an);y=base-h+Rr*K*s;a=(.3+.7*tw)*(s>0?1:.45)}
      }
      c.globalAlpha=Math.min(1,a*(.82+.22*br));
      var z=p.sz*(p.t===4?1.6:1);
      c.fillRect(x-z*.5,y-z*.5,z,z);
    }
  }
  c.globalAlpha=1;

  // candles "20"
  c.font='700 '+fs+'px Georgia,"Times New Roman",serif';c.textBaseline='alphabetic';c.textAlign='left';
  w2=c.measureText('2').width;w0=c.measureText('0').width;var tw0=w2+w0-fs*.02;sx=cx-tw0/2;

  g=c.createRadialGradient(cx,ty-fs*.4,0,cx,ty-fs*.4,fs*(1.35+cakeGlow*.45));
  g.addColorStop(0,'rgba(243,178,203,'+(.30+.09*br)+')');g.addColorStop(1,'rgba(243,178,203,0)');
  c.fillStyle=g;c.fillRect(cx-fs*1.8,ty-fs*2.2,fs*3.6,fs*2.8);
  [['2',sx],['0',sx+w2-fs*.02]].forEach(function(d){
    var lg=c.createLinearGradient(0,ty-fs*.75,0,ty);lg.addColorStop(0,'rgba(255,214,224,.58)');lg.addColorStop(1,'rgba(232,155,184,.2)');
    c.fillStyle=lg;c.fillText(d[0],d[1],ty);
    c.lineJoin='round';c.shadowColor='rgba(232,155,184,.9)';c.shadowBlur=fs*.22;c.strokeStyle='#f3b2cb';c.lineWidth=fs*.028;c.strokeText(d[0],d[1],ty);
    c.shadowBlur=0;c.lineWidth=fs*.01;c.strokeStyle='#fff0f5';c.strokeText(d[0],d[1],ty);
  });
  c.shadowBlur=0;
  if(candlesLit){
    flame(sx+w2*.5,ty-fs*.76,fs*.37,t,0);
    flame(sx+w2-fs*.02+w0*.5,ty-fs*.76,fs*.37,t,2.1);
  }
  }
  if(smoke.length){
    c.save();
    c.globalCompositeOperation='source-over';
    for(var smi=smoke.length-1;smi>=0;smi--){
      var sm=smoke[smi];sm.x+=sm.vx*dt+Math.sin(t*3.2+smi)*12*dt;sm.y+=sm.vy*dt;sm.r+=dt*11;sm.l-=dt/sm.d;
      if(sm.l<=0){smoke.splice(smi,1);continue;}
      var sa2=Math.max(0,sm.l*.22);
      var sg=c.createRadialGradient(sm.x,sm.y,0,sm.x,sm.y,sm.r);
      sg.addColorStop(0,'rgba(255,236,244,'+sa2.toFixed(3)+')');
      sg.addColorStop(.55,'rgba(235,205,222,'+(sa2*.45).toFixed(3)+')');
      sg.addColorStop(1,'rgba(235,205,222,0)');
      c.fillStyle=sg;
      c.beginPath();c.arc(sm.x,sm.y,sm.r,0,TP);c.fill();
    }
    c.restore();
  }
  c.globalAlpha=1;
  if(candlesLit&&!reduceMotion&&R()<.28){
    var useL=R()<.5;
    var ex=g3?(useL?g3.leftFlame.x:g3.rightFlame.x):(useL?(sx+w2*.5):(sx+w2-fs*.02+w0*.5));
    var ey=g3?(useL?g3.leftFlame.y-4:g3.rightFlame.y-4):(ty-fs*1.05);
    embers.push({x:ex+(R()-.5)*4,y:ey,vx:(R()-.5)*12,vy:-22-R()*28,s:.8+R()*1.4,l:1,d:.8+R()*.5});
    if(embers.length>26)embers.splice(0,embers.length-26);
  }
  for(var ei=embers.length-1;ei>=0;ei--){
    var em=embers[ei];em.x+=em.vx*dt+Math.sin(t*6+ei)*8*dt;em.y+=em.vy*dt;em.l-=dt/em.d;
    if(em.l<=0){embers.splice(ei,1);continue;}
    c.globalAlpha=Math.max(0,em.l*.85);c.fillStyle='#ffe8a8';
    c.beginPath();c.arc(em.x,em.y,em.s,0,TP);c.fill();
  }
  c.globalAlpha=1;
  meteorTimer-=dt;
  if(!reduceMotion&&meteorTimer<=0){meteorTimer=3.4+R()*3.2;spawnMeteor();}
  for(var mti=meteors.length-1;mti>=0;mti--){
    var mt=meteors[mti];mt.x+=mt.vx*dt;mt.y+=mt.vy*dt;mt.l-=dt/mt.d;
    if(mt.l<=0){meteors.splice(mti,1);continue;}
    var spd=Math.hypot(mt.vx,mt.vy)||1;
    var tx2=mt.x-(mt.vx/spd)*mt.len,ty2=mt.y-(mt.vy/spd)*mt.len;
    var mg=c.createLinearGradient(mt.x,mt.y,tx2,ty2);
    mg.addColorStop(0,'rgba('+mt.col+','+(mt.l*.98).toFixed(3)+')');
    mg.addColorStop(.35,'rgba('+mt.col+','+(mt.l*.55).toFixed(3)+')');
    mg.addColorStop(1,'rgba('+mt.col+',0)');
    c.strokeStyle=mg;c.lineWidth=mt.w||2.1;c.lineCap='round';
    c.beginPath();c.moveTo(mt.x,mt.y);c.lineTo(tx2,ty2);c.stroke();
    c.fillStyle='rgba(255,252,244,'+(mt.l*.95).toFixed(3)+')';
    c.beginPath();c.arc(mt.x,mt.y,(mt.w||2.1)*1.15,0,TP);c.fill();
    if(mt.glint){
      var gr=(mt.w||2.4)*4.2*mt.l;
      c.strokeStyle='rgba(255,244,218,'+(mt.l*.75).toFixed(3)+')';
      c.lineWidth=1.1;
      c.beginPath();
      c.moveTo(mt.x-gr,mt.y);c.lineTo(mt.x+gr,mt.y);
      c.moveTo(mt.x,mt.y-gr);c.lineTo(mt.x,mt.y+gr);
      c.stroke();
      if(R()<.45&&wishDust.length<125){
        wishDust.push({x:mt.x+(R()-.5)*4,y:mt.y+(R()-.5)*4,vx:-mt.vx*.04+(R()-.5)*14,vy:-mt.vy*.04+12,s:1.0+R()*1.6,l:.85,d:.45+R()*.3,col:'#fff0cc'});
      }
    }
  }

  // luminous heart-shaped wish rings
  for(var hri=heartRings.length-1;hri>=0;hri--){
    var hr=heartRings[hri];
    hr.s+=(hr.maxS-hr.s)*Math.min(1,dt*4.5);
    hr.a-=dt*0.92;
    if(hr.a<=0){heartRings.splice(hri,1);continue;}
    c.save();
    c.translate(hr.x,hr.y);
    c.rotate(hr.rot);
    c.beginPath();
    for(var hpt=0;hpt<=72;hpt++){
      var hth=(hpt/72)*TP;
      var hpx=16*Math.pow(Math.sin(hth),3)*hr.s;
      var hpy=-(13*Math.cos(hth)-5*Math.cos(2*hth)-2*Math.cos(3*hth)-Math.cos(4*hth))*hr.s;
      if(hpt===0)c.moveTo(hpx,hpy); else c.lineTo(hpx,hpy);
    }
    c.closePath();
    c.strokeStyle='rgba('+hr.col+','+(hr.a*.36).toFixed(3)+')';
    c.lineWidth=7.5;c.stroke();
    c.strokeStyle='rgba(255,246,250,'+(hr.a*.92).toFixed(3)+')';
    c.lineWidth=2.0;c.stroke();
    c.restore();
  }

  // ignition / burst 4-point star flares
  for(var fli=flares.length-1;fli>=0;fli--){
    var fl=flares[fli];
    fl.r+=(fl.maxR-fl.r)*Math.min(1,dt*9);
    fl.l-=dt/fl.d;
    if(fl.l<=0){flares.splice(fli,1);continue;}
    var fg2=c.createRadialGradient(fl.x,fl.y,0,fl.x,fl.y,fl.r);
    fg2.addColorStop(0,'rgba(255,252,240,'+(fl.l*.82).toFixed(3)+')');
    fg2.addColorStop(.38,'rgba('+fl.col+','+(fl.l*.42).toFixed(3)+')');
    fg2.addColorStop(1,'rgba('+fl.col+',0)');
    c.fillStyle=fg2;c.beginPath();c.arc(fl.x,fl.y,fl.r,0,TP);c.fill();
    c.strokeStyle='rgba(255,248,230,'+(fl.l*.88).toFixed(3)+')';
    c.lineWidth=1.6;
    c.beginPath();
    c.moveTo(fl.x-fl.r*.95,fl.y);c.lineTo(fl.x+fl.r*.95,fl.y);
    c.moveTo(fl.x,fl.y-fl.r*.95);c.lineTo(fl.x,fl.y+fl.r*.95);
    c.stroke();
  }

  // falling rose-gold celebration petals
  if(petals.length){
    c.save();
    c.globalCompositeOperation='source-over';
    for(var pti=petals.length-1;pti>=0;pti--){
      var pt=petals[pti];
      pt.x+=pt.vx*dt+Math.sin(t*2.8+pt.sway)*26*dt;
      pt.y+=pt.vy*dt;
      pt.rot+=pt.vr*dt;
      pt.l-=dt/pt.d;
      if(pt.l<=0||pt.y>H+24){petals.splice(pti,1);continue;}
      c.save();
      c.globalAlpha=Math.min(.88,pt.l*1.25);
      c.translate(pt.x,pt.y);
      c.rotate(pt.rot);
      c.fillStyle=pt.col;
      c.beginPath();
      c.ellipse(0,0,pt.sz,pt.sz*.54,0,0,TP);
      c.fill();
      c.restore();
    }
    c.restore();
  }

  // wish stardust rising from candles (with 4-point star sparkles)
  for(var wi=wishDust.length-1;wi>=0;wi--){
    var wd=wishDust[wi];
    wd.x+=wd.vx*dt+Math.sin(t*4+wi)*12*dt;wd.y+=wd.vy*dt;wd.l-=dt/wd.d;
    if(wd.l<=0){wishDust.splice(wi,1);continue;}
    c.globalAlpha=Math.max(0,wd.l);c.fillStyle=wd.col;
    if(wd.star){
      var sLen=wd.s*2.6;
      c.strokeStyle=wd.col;c.lineWidth=1.1;
      c.beginPath();
      c.moveTo(wd.x-sLen,wd.y);c.lineTo(wd.x+sLen,wd.y);
      c.moveTo(wd.x,wd.y-sLen);c.lineTo(wd.x,wd.y+sLen);
      c.stroke();
    }
    c.beginPath();c.arc(wd.x,wd.y,wd.s,0,TP);c.fill();
  }
  c.globalAlpha=1;

  // starlight rain across full width
  for(var ri=0;ri<rain.length;ri++){
    var r=rain[ri];r.y+=r.v*dt;r.x+=Math.sin(t*.5+r.ph)*dt*.006;
    if(r.y>1.02){rain[ri]=nr(-.02);continue}
    var fy2=r.y,al=Math.max(0,1-fy2*1.05)*(.35+.65*Math.pow(.5+.5*Math.sin(t*r.sp+r.ph),2)),X=r.x*W,Y=fy2*H;
    c.globalAlpha=al;c.fillStyle=r.s>1.5?'#ffd6e0':'#f3b2cb';
    if(r.tr){c.fillRect(X,Y,r.s*.8,r.s*5)}else c.fillRect(X-r.s/2,Y-r.s/2,r.s*1.4,r.s*1.4);
    if(r.s>1.8){c.globalAlpha=al*.25;c.beginPath();c.arc(X,Y,r.s*2.4,0,TP);c.fill()}
  }
  c.globalAlpha=1;

  // click shockwave rings
  for(var rgi=rings.length-1;rgi>=0;rgi--){
    var rg=rings[rgi];
    rg.r+=(rg.maxR-rg.r)*Math.min(1,dt*8);rg.a-=dt*1.5;
    if(rg.a<=0){rings.splice(rgi,1);continue;}
    c.strokeStyle='rgba('+rg.col+','+rg.a.toFixed(3)+')';c.lineWidth=1.8;
    c.beginPath();c.arc(rg.x,rg.y,rg.r,0,TP);c.stroke();
  }

  // fireworks with soft spark head glow
  for(var fi=fw.length-1;fi>=0;fi--){
    var f=fw[fi];f.px=f.x;f.py=f.y;f.vy+=U*.11*dt;f.vx*=.982;f.vy*=.982;f.x+=f.vx*dt;f.y+=f.vy*dt;f.l-=dt/f.d;
    if(f.l<=0){fw.splice(fi,1);continue}
    var cl=f.col,al2=Math.max(0,f.l*(.65+.35*Math.sin(t*36+fi)));
    c.strokeStyle='rgba('+cl[0]+','+cl[1]+','+cl[2]+','+al2+')';c.lineWidth=f.s;c.lineCap='round';
    c.beginPath();c.moveTo(f.px,f.py);c.lineTo(f.x,f.y);c.stroke();
    if(f.gl){
      c.fillStyle='rgba(255,244,248,'+(al2*.75)+')';
      c.beginPath();c.arc(f.x,f.y,f.s*1.35,0,TP);c.fill();
    }
  }
  if(running&&!reduceMotion&&( !window.__isChapterActive || window.__isChapterActive('p10') )){
    rafId=requestAnimationFrame(frame);
  }
}

if(window.__registerChapterPreload){
  window.__registerChapterPreload('p10',preloadCakeVideos);
}
if(window.__registerChapter){
  window.__registerChapter('p10',{
    enter:start,
    leave:stop,
    resize:function(){rs();if(reduceMotion)frame(performance.now());}
  });
}
}catch(e){}
})();


