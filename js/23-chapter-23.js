
(function(){
  try{
  var btn=document.getElementById('bgmBtn');
  var a=document.getElementById('bgm')||window.__gateBgmAudio;
  if(!btn||!a) return;

  var BGM_SRC='bgm.mp3';
  var rawAttrSrc=a.getAttribute('src')||'';
  if(rawAttrSrc && rawAttrSrc.indexOf('http')!==0 && rawAttrSrc.indexOf('data:')!==0){
    BGM_SRC=rawAttrSrc;
  } else {
    /* Normalize hardcoded cross-host absolute URL to same-origin bgm.mp3 so session cookie always attaches */
    if(!window.__gateBgmAudio || a!==window.__gateBgmAudio){
      a.setAttribute('src', BGM_SRC);
    }
  }
  try{
    a.loop=true;
    a.preload='auto';
    a.playsInline=true;
    a.setAttribute('preload','auto');
    a.setAttribute('playsinline','');
    a.setAttribute('webkit-playsinline','');
  }catch(e){}

  var userPaused=false;
  var autoBound=false;
  var isStarting=false;
  var startingFromGesture=false;
  var loadTimer=0;
  var retryTimer=0;
  var stallTimer=0;
  var errorRetries=0;
  var MAX_ERROR_RETRIES=4;
  var RETRY_DELAYS=[1500, 3500, 7000, 12000];
  var stallRetries=0;
  var lastTime=0;
  var clickRetried=false;
  var lastClickStartAt=0;
  var baseVolume=typeof a.volume==='number' && isFinite(a.volume) && a.volume>0 ? a.volume : 1;
  var fadeRaf=0;
  var activeTargetVol=baseVolume;

  function cancelVolumeFade(){
    if(fadeRaf){ cancelAnimationFrame(fadeRaf); fadeRaf=0; }
  }
  function setSafeVolume(v){
    var clamped=Math.max(0, Math.min(1, v));
    try{ a.volume=clamped; }catch(e){}
  }
  function fadeBgmVolume(targetVol, durationMs){
    cancelVolumeFade();
    var target=Math.max(0, Math.min(1, Number(targetVol)));
    activeTargetVol=target;
    var dur=Math.max(0, Number(durationMs)||0);
    
    if(a.paused || dur===0){
      setSafeVolume(target);
      return;
    }
    var startVol=typeof a.volume==='number' && isFinite(a.volume) ? a.volume : baseVolume;
    var startTime=(window.performance && performance.now) ? performance.now() : Date.now();
    function step(now){
      fadeRaf=0;
      if(a.paused){
        setSafeVolume(target);
        return;
      }
      var t=Math.min(1, ((now || Date.now()) - startTime) / dur);
      var eased=1 - Math.pow(1 - t, 3);
      setSafeVolume(startVol + (target - startVol) * eased);
      if(t < 1){
        fadeRaf=requestAnimationFrame(step);
      }
    }
    fadeRaf=requestAnimationFrame(step);
  }
  window.__fadeBgmVolume=fadeBgmVolume;
  window.__restoreBgmVolume=function(durationMs){
    fadeBgmVolume(baseVolume, durationMs);
  };
  window.__getBgmState=function(){
    return {
      paused: !!a.paused,
      userPaused: !!userPaused,
      readyState: a.readyState,
      networkState: a.networkState,
      currentTime: a.currentTime || 0,
      volume: a.volume,
      targetVolume: activeTargetVol
    };
  };

  var ICON_PAUSE='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><line x1="8" y1="6" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="18"/></svg>';
  var ICON_PLAY='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';

  function clearLoadTimer(){
    if(loadTimer){ clearTimeout(loadTimer); loadTimer=0; }
  }
  function clearRetryTimer(){
    if(retryTimer){ clearTimeout(retryTimer); retryTimer=0; }
  }
  function clearStallTimer(){
    if(stallTimer){ clearTimeout(stallTimer); stallTimer=0; }
  }
  function isActivelyPlaying(){
    return !a.paused && !a.ended && a.readyState>=2;
  }
  function setPlaying(){
    clearLoadTimer();
    clearRetryTimer();
    isStarting=false;
    startingFromGesture=false;
    errorRetries=0;
    stallRetries=0;
    btn.classList.remove('loading');
    btn.classList.add('playing');
    btn.innerHTML=ICON_PAUSE;
    btn.setAttribute('aria-label','\u6682\u505c\u80cc\u666f\u97f3\u4e50');
  }
  function setPaused(){
    clearLoadTimer();
    isStarting=false;
    startingFromGesture=false;
    btn.classList.remove('loading');
    btn.classList.remove('playing');
    btn.innerHTML=ICON_PLAY;
    btn.setAttribute('aria-label','\u64ad\u653e\u80cc\u666f\u97f3\u4e50 \u96c0\u8dc3');
  }
  function setLoading(){
    clearLoadTimer();
    btn.classList.remove('playing');
    btn.classList.add('loading');
    btn.textContent='\u2026';
    btn.setAttribute('aria-label','\u6b63\u5728\u52a0\u8f7d\u80cc\u666f\u97f3\u4e50');
    loadTimer=setTimeout(function(){
      loadTimer=0;
      if(!isActivelyPlaying()){
        setPaused();
        if(!userPaused) bindAutoListeners();
      }
    }, 12000);
  }
  function removeAutoListeners(){
    if(!autoBound) return;
    autoBound=false;
    document.removeEventListener('touchend', retryPlayFromGesture, true);
    document.removeEventListener('click', retryPlayFromGesture, true);
    document.removeEventListener('keydown', retryPlayFromGesture, true);
    document.removeEventListener('WeixinJSBridgeReady', retryPlayFromGesture, false);
  }
  function bindAutoListeners(){
    if(autoBound || userPaused) return;
    autoBound=true;
    /* Use capture-phase touchend/click (valid iOS Safari media-activation gestures; never touchstart/pointerdown which race and block touchend/click) */
    document.addEventListener('touchend', retryPlayFromGesture, {capture:true, passive:true});
    document.addEventListener('click', retryPlayFromGesture, {capture:true, passive:true});
    document.addEventListener('keydown', retryPlayFromGesture, {capture:true, passive:true});
    document.addEventListener('WeixinJSBridgeReady', retryPlayFromGesture, false);
  }

  function hasValidSourceAttr(){
    var s=a.getAttribute('src')||'';
    return !!(s && s.indexOf('data:')!==0);
  }

  function reloadSource(cacheBust, preserveTime){
    var resumeAt=(preserveTime && isFinite(lastTime) && lastTime>1) ? lastTime : 0;
    var target=cacheBust ? (BGM_SRC + (BGM_SRC.indexOf('?')===-1?'?':'&') + 'r=' + Date.now()) : BGM_SRC;
    try{
      a.preload='auto';
      a.src=target;
      a.load();
      if(resumeAt>0){
        a.addEventListener('loadedmetadata', function seekBack(){
          try{
            if(isFinite(a.duration) && resumeAt < a.duration - 1){
              a.currentTime=resumeAt;
            }
          }catch(e){}
        }, {once:true});
      }
    }catch(e){}
  }

  function scheduleErrorRecovery(){
    if(userPaused || document.hidden || retryTimer) return;
    if(errorRetries >= MAX_ERROR_RETRIES){
      bindAutoListeners();
      return;
    }
    var delay=RETRY_DELAYS[Math.min(errorRetries, RETRY_DELAYS.length-1)];
    errorRetries++;
    retryTimer=setTimeout(function(){
      retryTimer=0;
      if(userPaused || document.hidden || isActivelyPlaying()) return;
      reloadSource(errorRetries > 1, true);
      tryPlay(false, false);
    }, delay);
  }

  function armStallWatchdog(){
    clearStallTimer();
    if(userPaused || document.hidden) return;
    var snapTime=a.currentTime || 0;
    stallTimer=setTimeout(function(){
      stallTimer=0;
      if(userPaused || document.hidden || a.paused || a.ended) return;
      var nowTime=a.currentTime || 0;
      if(nowTime > snapTime + 0.05 && a.readyState >= 2){
        stallRetries=0;
        return;
      }
      /* Still stalled at the same timestamp on weak network */
      if(stallRetries < 2){
        stallRetries++;
        if(a.error || a.networkState===3 || (a.networkState===1 && a.readyState<2)){
          reloadSource(stallRetries > 1, true);
        }
        tryPlay(false, false);
      } else {
        setPaused();
        bindAutoListeners();
        scheduleErrorRecovery();
      }
    }, 7000);
  }

  function tryPlay(fromClick, fromGesture){
    if(userPaused && !fromClick) return;
    if(isActivelyPlaying()){
      removeAutoListeners();
      setPlaying();
      return;
    }

    /* Recover dead/errored media element without aborting a healthy in-flight load */
    var broken=!!(a.error || a.networkState===3 || !hasValidSourceAttr() || (a.currentSrc && a.currentSrc.indexOf('data:')===0));
    var idleEmpty=!!(a.networkState===0 && a.readyState===0);
    if(broken || idleEmpty){
      reloadSource(!!(fromClick && (a.error || a.networkState===3)), !!(lastTime > 1));
    }

    clearRetryTimer();
    isStarting=true;
    startingFromGesture=!!(fromClick || fromGesture);
    var pr;
    try{
      pr=a.play();
    }catch(err){
      isStarting=false;
      startingFromGesture=false;
      if(!userPaused) bindAutoListeners();
      if(fromClick) setPaused();
      return;
    }
    if(pr && pr.then){
      pr.then(function(){
        isStarting=false;
        startingFromGesture=false;
        if(userPaused){
          try{ a.pause(); }catch(e){}
          setPaused();
          return;
        }
        if(!a.paused){
          if(a.readyState>=2){
            removeAutoListeners();
            setPlaying();
          } else {
            armStallWatchdog();
          }
        }
      }, function(err){
        isStarting=false;
        startingFromGesture=false;
        var name=(err && err.name) ? err.name : '';
        /* On explicit user click, if source errored/unsupported/aborted, retry once with a fresh reload */
        if(fromClick && !clickRetried && (name==='NotSupportedError' || name==='AbortError' || a.error || a.networkState===3)){
          clickRetried=true;
          reloadSource(true, true);
          tryPlay(true, true);
          return;
        }
        if(!userPaused){
          bindAutoListeners();
          if(name!=='NotAllowedError'){
            scheduleErrorRecovery();
          }
        }
        if(fromClick){
          setPaused();
        } else {
          /* Autoplay blocked or not ready: never show fake playing state */
          if(!isActivelyPlaying()) setPaused();
        }
      });
    }
  }

  function retryPlayFromGesture(e){
    if(userPaused){ removeAutoListeners(); return; }
    if(isActivelyPlaying()){ removeAutoListeners(); setPlaying(); return; }
    if(e && e.target && e.target.closest && e.target.closest('#bgmBtn')) return;
    /* Never let a pending non-gesture autoplay attempt block a real user tap on iOS Safari */
    if(isStarting && startingFromGesture) return;
    errorRetries=0;
    tryPlay(false, true);
  }

  function onCanPlay(){
    if(userPaused || document.hidden) return;
    if(isActivelyPlaying()){
      removeAutoListeners();
      setPlaying();
      return;
    }
    if(!isStarting){
      tryPlay(false, false);
    }
  }

  /* Permanent lifecycle listeners (NEVER removed on playing) so background/foreground, bfcache & reconnect always resume */
  function onVis(){
    if(document.hidden){
      clearStallTimer();
      clearRetryTimer();
      return;
    }
    if(!userPaused && !isActivelyPlaying()){
      bindAutoListeners();
      if(!isStarting) tryPlay(false, false);
    }
  }
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('pageshow', function(){
    if(!document.hidden && !userPaused && !isActivelyPlaying()){
      bindAutoListeners();
      if(!isStarting) tryPlay(false, false);
    }
  });
  window.addEventListener('online', function(){
    if(!document.hidden && !userPaused && !isActivelyPlaying()){
      errorRetries=0;
      bindAutoListeners();
      if(!isStarting) tryPlay(false, false);
    }
  });

  a.addEventListener('canplay', onCanPlay);
  a.addEventListener('canplaythrough', onCanPlay);
  a.addEventListener('playing', function(){
    clearStallTimer();
    if(userPaused){
      try{ a.pause(); }catch(e){}
      setPaused();
      return;
    }
    removeAutoListeners();
    setPlaying();
  });
  a.addEventListener('timeupdate', function(){
    if(a.currentTime && isFinite(a.currentTime)){
      if(a.currentTime > lastTime + 0.05){
        clearStallTimer();
        stallRetries=0;
        errorRetries=0;
      }
      lastTime=a.currentTime;
    }
    if(!userPaused && isActivelyPlaying() && !btn.classList.contains('playing')){
      removeAutoListeners();
      setPlaying();
    }
  });
  a.addEventListener('waiting', function(){
    if(!userPaused && !a.paused) armStallWatchdog();
  });
  a.addEventListener('stalled', function(){
    if(!userPaused && !a.paused) armStallWatchdog();
  });
  a.addEventListener('pause', function(){
    clearStallTimer();
    if(!isStarting){
      setPaused();
      if(!userPaused && !document.hidden){
        bindAutoListeners();
      }
    }
  });
  a.addEventListener('ended', function(){
    clearStallTimer();
    if(!a.loop) setPaused();
  });
  a.addEventListener('error', function(){
    clearStallTimer();
    isStarting=false;
    startingFromGesture=false;
    setPaused();
    if(!userPaused){
      bindAutoListeners();
      scheduleErrorRecovery();
    }
  });

  /* Adopt seamless audio started during unlock if already playing or starting */
  if(window.__gateBgmAudio && window.__gateBgmAudio===a){
    if(isActivelyPlaying()){
      setPlaying();
    } else if(window.__gateBgmPlayPromise && window.__gateBgmPlayPromise.then){
      setLoading();
      isStarting=true;
      startingFromGesture=false;
      /* Keep gesture listeners armed while gate handoff buffers over slow network */
      bindAutoListeners();
      armStallWatchdog();
      window.__gateBgmPlayPromise.then(function(){
        isStarting=false;
        startingFromGesture=false;
        if(userPaused){ try{ a.pause(); }catch(e){} setPaused(); return; }
        if(isActivelyPlaying()){ removeAutoListeners(); setPlaying(); }
        else if(!a.paused){ armStallWatchdog(); bindAutoListeners(); }
        else { setPaused(); bindAutoListeners(); }
      }, function(){
        isStarting=false;
        startingFromGesture=false;
        setPaused();
        bindAutoListeners();
        scheduleErrorRecovery();
      });
    } else {
      bindAutoListeners();
      tryPlay(false, false);
    }
  } else {
    bindAutoListeners();
    tryPlay(false, false);
  }

  btn.addEventListener('click',function(){
    if(a.paused || (!isActivelyPlaying() && !btn.classList.contains('loading'))){
      /* Ignore accidental rapid double-tap within 800ms while already starting */
      if(isStarting && btn.classList.contains('loading') && (Date.now()-lastClickStartAt)<800) return;
      userPaused=false;
      clickRetried=false;
      errorRetries=0;
      stallRetries=0;
      lastClickStartAt=Date.now();
      clearRetryTimer();
      removeAutoListeners();
      setLoading();
      tryPlay(true, true);
    } else {
      userPaused=true;
      isStarting=false;
      startingFromGesture=false;
      clearRetryTimer();
      clearStallTimer();
      removeAutoListeners();
      try{ a.pause(); }catch(e){}
      setPaused();
    }
  });
  }catch(e){}
})();
