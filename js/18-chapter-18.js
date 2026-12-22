

(function () {
  'use strict';
  try {
  var section = document.getElementById('p08');
  if (!section) return;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var finePointer = !!(window.matchMedia && window.matchMedia('(pointer: fine)').matches);
  var visible = false;
  var HEART_COLORS = ['#ff4b7d', '#ff758c', '#ff8fab', '#ffc9d9', '#ffffff'];

  
  var cards = Array.prototype.slice.call(section.querySelectorAll('.blessing-card'));
  function checkOverflow() {
    cards.forEach(function (card) {
      var text = card.querySelector('.card-text');
      
      var isPlaceholder = text.textContent.trim().indexOf('章节示例') === 0;
      card.classList.toggle('is-placeholder', isPlaceholder);
      if (isPlaceholder) { card.classList.remove('no-overflow'); return; }
      if (card.classList.contains('is-expanded')) return;
      var overflowing = text.scrollHeight > text.clientHeight + 1;
      card.classList.toggle('no-overflow', !overflowing);
    });
  }

  
  function splitChars(el, cls, step, cap) {
    var text = el.textContent;
    el.textContent = '';
    Array.prototype.forEach.call(text, function (ch, i) {
      var s = document.createElement('span');
      s.className = cls;
      s.textContent = ch;
      s.style.transitionDelay = Math.min(i * step, cap) + 's';
      el.appendChild(s);
    });
  }
  if (!reduceMotion) {
    splitChars(document.getElementById('p08-title'), 't-letter', 0.09, 0.5);
    splitChars(section.querySelector('.p08-lead'), 'w-char', 0.02, 0.9);
  }

  
  function addRipple(el, e) {
    if (reduceMotion) return;
    var r = el.getBoundingClientRect();
    var d = Math.max(r.width, r.height);
    var rip = document.createElement('span');
    rip.className = 'ripple';
    rip.style.width = d + 'px'; rip.style.height = d + 'px';
    rip.style.left = (e.clientX - r.left) + 'px';
    rip.style.top = (e.clientY - r.top) + 'px';
    el.appendChild(rip);
    setTimeout(function () { rip.remove(); }, 650);
  }

  
  function drawHeart(ctx, x, y, s, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s / 10, s / 10);
    ctx.beginPath();
    ctx.moveTo(0, 3);
    ctx.bezierCurveTo(-6, -3, -12, 3, 0, 10);
    ctx.bezierCurveTo(12, 3, 6, -3, 0, 3);
    ctx.closePath();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }
  function drawPetal(ctx, x, y, rx, ry, rot, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  
  var burstCanvas = document.getElementById('p08-burst');
  var heartsCanvas = document.getElementById('p08-hearts');
  var burstCtx = burstCanvas ? burstCanvas.getContext('2d') : null;
  var particles = [];
  var swarm = [];
  var burstRunning = false;
  var burstRaf = 0;

  function syncCanvasTop() {
    var st = section.scrollTop + 'px';
    if (burstCanvas) burstCanvas.style.top = st;
    if (heartsCanvas) heartsCanvas.style.top = st;
  }
  section.addEventListener('scroll', syncCanvasTop, { passive: true });

  function sizeBurst() {
    if (!burstCanvas || !burstCtx) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    burstCanvas.width = Math.max(1, Math.floor(section.clientWidth * dpr));
    burstCanvas.height = Math.max(1, Math.floor(section.clientHeight * dpr));
    burstCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function burst(x, y, n) {
    if (reduceMotion || !burstCtx) return;
    syncCanvasTop();
    if (!burstCanvas.width || !burstCanvas.height) sizeBurst();
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 3.4;
      particles.push({
        x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.8,
        size: 4 + Math.random() * 7, rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.2, life: 1,
        kind: Math.random() < 0.5 ? 'heart' : 'petal',
        color: HEART_COLORS[Math.floor(Math.random() * HEART_COLORS.length)]
      });
    }
    if (particles.length > 220) particles.splice(0, particles.length - 220);
    if (!burstRunning) { burstRunning = true; burstRaf = requestAnimationFrame(tickBurst); }
  }
  function tickBurst() {
    burstRaf = 0;
    if (!burstCtx || (window.__isChapterActive && !window.__isChapterActive('p08'))) {
      burstRunning = false;
      return;
    }
    burstCtx.clearRect(0, 0, section.clientWidth, section.clientHeight);
    particles = particles.filter(function (p) { return p.life > 0; });
    particles.forEach(function (p) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.08; p.rot += p.vr; p.life -= 0.018;
      if (p.kind === 'heart') drawHeart(burstCtx, p.x, p.y, p.size, p.color, Math.max(0, p.life));
      else drawPetal(burstCtx, p.x, p.y, p.size, p.size * 0.6, p.rot, p.color, Math.max(0, p.life));
    });
    swarm = swarm.filter(function (p) { return p.life > 0; });
    swarm.forEach(function (p) {
      p.angle += 0.05; p.gap = Math.max(0, p.gap - 2); p.life -= 0.012;
      var x = p.cx + Math.cos(p.angle) * (p.rx + p.gap);
      var y = p.cy + Math.sin(p.angle) * (p.ry + p.gap);
      if (p.kind === 'heart') drawHeart(burstCtx, x, y, p.size, p.color, Math.max(0, p.life));
      else drawPetal(burstCtx, x, y, p.size, p.size * 0.6, p.angle, p.color, Math.max(0, p.life));
    });
    if (particles.length || swarm.length) burstRaf = requestAnimationFrame(tickBurst);
    else { burstRunning = false; burstCtx.clearRect(0, 0, section.clientWidth, section.clientHeight); }
  }
  function burstAtRect(el, n) {
    if (!el || !burstCanvas) return;
    syncCanvasTop();
    var r = el.getBoundingClientRect();
    var cr = burstCanvas.getBoundingClientRect();
    burst(r.left - cr.left + r.width / 2, r.top - cr.top + 12, n);
  }

  
  function spawnSwarm(el) {
    if (reduceMotion || !el || !burstCanvas) return;
    syncCanvasTop();
    if (!burstCanvas.width || !burstCanvas.height) sizeBurst();
    var r = el.getBoundingClientRect();
    var cr = burstCanvas.getBoundingClientRect();
    var cx = r.left - cr.left + r.width / 2;
    var cy = r.top - cr.top + r.height / 2;
    for (var i = 0; i < 16; i++) {
      var a = Math.random() * Math.PI * 2;
      swarm.push({
        cx: cx, cy: cy, angle: a,
        rx: r.width / 2 + 24, ry: r.height / 2 + 24,
        gap: 60 + Math.random() * 60,
        size: 4 + Math.random() * 6, life: 1,
        kind: Math.random() < 0.6 ? 'heart' : 'petal',
        color: HEART_COLORS[Math.floor(Math.random() * HEART_COLORS.length)]
      });
    }
    if (swarm.length > 64) swarm.splice(0, swarm.length - 64);
    if (!burstRunning) { burstRunning = true; burstRaf = requestAnimationFrame(tickBurst); }
  }

  var openedCards = new Set();
  var celebrated = false;
  cards.forEach(function (card) {
    card.addEventListener('pointerdown', function (e) { addRipple(card, e); });
    card.addEventListener('click', function () {
      var expanded = card.classList.toggle('is-expanded');
      card.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      var hint = card.querySelector('.card-hint-text');
      if (hint) hint.textContent = expanded ? '场景示例' : '章节示例';
      if (expanded) {
        burstAtRect(card, 30);
        spawnSwarm(card);
        openedCards.add(card.getAttribute('aria-controls'));
        
        if (openedCards.size === 3 && !celebrated) {
          celebrated = true;
          var w = section.clientWidth;
          setTimeout(function () { if (visible) burst(w * 0.25, 80, 40); }, 350);
          setTimeout(function () { if (visible) burst(w * 0.75, 80, 40); }, 550);
          setTimeout(function () { if (visible) burst(w * 0.5, 60, 50); }, 750);
        }
      } else checkOverflow();
    });
    
    if (finePointer && !reduceMotion) {
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        var rx = ((e.clientY - r.top) / r.height - 0.5) * -6;
        var ry = ((e.clientX - r.left) / r.width - 0.5) * 6;
        card.style.transform = 'perspective(800px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) translateZ(4px)';
      });
      card.addEventListener('pointerleave', function () { card.style.transform = ''; });
    }
  });

  
  var surprise = document.getElementById('p08-surprise');
  surprise.addEventListener('pointerdown', function (e) { addRipple(surprise, e); });
  surprise.addEventListener('click', function () {
    burstAtRect(surprise, 60);
    setTimeout(function () { if (visible) burstAtRect(surprise, 40); }, 300);
    surprise.classList.remove('is-popping');
    void surprise.offsetWidth; 
    surprise.classList.add('is-popping');
  });

  
  section.addEventListener('pointerdown', function (e) {
    if (reduceMotion || !burstCanvas) return;
    if (e.target.closest('button')) return;
    syncCanvasTop();
    var cr = burstCanvas.getBoundingClientRect();
    burst(e.clientX - cr.left, e.clientY - cr.top, 8);
  });

  section.classList.add('is-visible');
  var heartRaf = 0;
  var hearts = [];
  function buildHearts() {
    if (!heartsCanvas) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = section.clientWidth, h = section.clientHeight;
    heartsCanvas.width = Math.max(1, Math.floor(w * dpr));
    heartsCanvas.height = Math.max(1, Math.floor(h * dpr));
    heartsCanvas.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = window.innerWidth >= 1024 ? 22 : 14;
    if (!hearts.length) {
      for (var i = 0; i < n; i++) {
        hearts.push({
          x: Math.random() * w, y: Math.random() * h,
          size: 7 + Math.random() * 10, base: 0.25 + Math.random() * 0.45,
          phase: Math.random() * Math.PI * 2, speed: 0.5 + Math.random() * 0.5,
          vy: 0.15 + Math.random() * 0.35, sway: 8 + Math.random() * 14,
          kind: Math.random() < 0.3 ? 'petal' : 'heart', rot: Math.random() * Math.PI * 2,
          color: HEART_COLORS[Math.floor(Math.random() * HEART_COLORS.length)]
        });
      }
    }
    drawHearts(0);
  }
  function drawHearts(t) {
    if (!heartsCanvas) return;
    var ctx = heartsCanvas.getContext('2d');
    var w = section.clientWidth, h = section.clientHeight;
    ctx.clearRect(0, 0, w, h);
    for (var i = 0; i < hearts.length; i++) {
      var s = hearts[i];
      s.y -= s.vy; if (s.y < -20) { s.y = h + 20; s.x = Math.random() * w; }
      var x = s.x + Math.sin(t * 0.0006 * s.speed + s.phase) * s.sway;
      var alpha = reduceMotion ? s.base : s.base * (0.8 + 0.2 * Math.sin(t * 0.001 * s.speed + s.phase));
      if (s.kind === 'petal') drawPetal(ctx, x, s.y, s.size, s.size * 0.6, s.rot + t * 0.0002, s.color, alpha);
      else drawHeart(ctx, x, s.y, s.size, s.color, alpha);
    }
  }
  function tickHearts(t) {
    heartRaf = 0;
    if (reduceMotion || !visible || (window.__isChapterActive && !window.__isChapterActive('p08'))) return;
    drawHearts(t);
    heartRaf = requestAnimationFrame(tickHearts);
  }
  function startHeartLoop() {
    if (heartRaf || reduceMotion || !visible || document.hidden) return;
    heartRaf = requestAnimationFrame(tickHearts);
  }
  function stopAllLoops() {
    visible = false;
    if (heartRaf) { cancelAnimationFrame(heartRaf); heartRaf = 0; }
    if (burstRaf) { cancelAnimationFrame(burstRaf); burstRaf = 0; burstRunning = false; }
    particles = [];
    swarm = [];
    if (window.__clearAndShrinkCanvas) {
      window.__clearAndShrinkCanvas(heartsCanvas, heartsCanvas ? heartsCanvas.getContext('2d') : null);
      window.__clearAndShrinkCanvas(burstCanvas, burstCtx);
    }
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(checkOverflow);
  checkOverflow();

  
  var bgVideo = document.getElementById('p08-bg-video');
  var videoToggle = document.getElementById('p08VideoToggle');
  var videoSrcReady = false;
  var videoFailed = false;
  var videoUserPaused = false;
  var videoRetryBound = false;
  var videoErrTimer = 0;
  var videoWatchdogTimer = 0;
  var videoErrRetries = 0;
  var VIDEO_MAX_RETRIES = 4;
  var VIDEO_RETRY_DELAYS = [1000, 2500, 5000, 8000];
  var videoLastWatchTime = -1;
  var videoStuckTicks = 0;
  var motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  function isP08VideoPlaying() {
    return !!(bgVideo && !bgVideo.paused && !bgVideo.ended && bgVideo.readyState >= 2);
  }

  function syncVideoToggleUi(isPlaying) {
    if (!videoToggle) return;
    videoToggle.innerHTML = isPlaying
      ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="9" y1="6" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="18"/></svg>'
      : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="8 5 19 12 8 19 8 5"/></svg>';
    videoToggle.setAttribute('aria-label', isPlaying ? '场景示例' : '示例文字');
  }

  function clearVideoErrTimer() {
    if (videoErrTimer) { clearTimeout(videoErrTimer); videoErrTimer = 0; }
  }

  function stopVideoWatchdog() {
    if (videoWatchdogTimer) { clearInterval(videoWatchdogTimer); videoWatchdogTimer = 0; }
    videoLastWatchTime = -1;
    videoStuckTicks = 0;
  }

  function unbindVideoRetry() {
    if (!videoRetryBound) return;
    videoRetryBound = false;
    document.removeEventListener('touchend', onVideoRetryGesture, true);
    document.removeEventListener('click', onVideoRetryGesture, true);
    document.removeEventListener('WeixinJSBridgeReady', onVideoRetryGesture, false);
  }

  function onVideoRetryGesture(e) {
    if (!visible || videoUserPaused || reduceMotion) {
      unbindVideoRetry();
      return;
    }
    if (e && e.target && e.target.closest && e.target.closest('#p08VideoToggle')) return;
    if (isP08VideoPlaying()) {
      bgVideo.classList.add('is-ready');
      syncVideoToggleUi(true);
      unbindVideoRetry();
      return;
    }
    videoFailed = false;
    attachVideoSource(false, 'auto');
    startVideoPlayback();
  }

  function bindVideoRetry() {
    if (videoRetryBound || !visible || videoUserPaused || reduceMotion) return;
    videoRetryBound = true;
    document.addEventListener('touchend', onVideoRetryGesture, { capture: true, passive: true });
    document.addEventListener('click', onVideoRetryGesture, { capture: true, passive: true });
    document.addEventListener('WeixinJSBridgeReady', onVideoRetryGesture, false);
  }

  function startVideoWatchdog() {
    stopVideoWatchdog();
    if (!visible || videoUserPaused || reduceMotion || !bgVideo) return;
    videoWatchdogTimer = setInterval(function () {
      if (!visible || videoUserPaused || reduceMotion || (window.__isChapterActive && !window.__isChapterActive('p08'))) {
        stopVideoWatchdog();
        return;
      }
      var ct = (bgVideo.currentTime && isFinite(bgVideo.currentTime)) ? bgVideo.currentTime : 0;
      if (isP08VideoPlaying() && ct > videoLastWatchTime + 0.02) {
        videoLastWatchTime = ct;
        videoStuckTicks = 0;
        bgVideo.classList.add('is-ready');
        syncVideoToggleUi(true);
        unbindVideoRetry();
        return;
      }
      videoStuckTicks++;
      var broken = !!(bgVideo.error || bgVideo.networkState === 3 || bgVideo.networkState === 0 || (bgVideo.networkState === 1 && bgVideo.readyState === 0));
      if (broken || (videoStuckTicks >= 2 && bgVideo.readyState < 2 && bgVideo.networkState !== 2)) {
        attachVideoSource(true, 'auto');
      }
      if (bgVideo.paused || videoStuckTicks >= 2) {
        bindVideoRetry();
        startVideoPlayback();
      }
    }, 3500);
  }

  function bindVideoEventsOnce() {
    if (!bgVideo || bgVideo.__p08Bound) return;
    bgVideo.__p08Bound = true;
    bgVideo.muted = true;
    bgVideo.defaultMuted = true;
    bgVideo.loop = true;
    bgVideo.playsInline = true;
    bgVideo.setAttribute('muted', '');
    bgVideo.setAttribute('playsinline', '');
    bgVideo.setAttribute('webkit-playsinline', '');
    bgVideo.setAttribute('x5-playsinline', '');
    bgVideo.setAttribute('x5-video-player-type', 'h5-page');
    bgVideo.setAttribute('x5-video-orientation', 'portrait');
    if (reduceMotion) {
      bgVideo.removeAttribute('autoplay');
    }
    function onMediaReady() {
      videoFailed = false;
      bgVideo.style.display = '';
      bgVideo.classList.add('is-ready');
      if (visible && !videoUserPaused && !reduceMotion && (!window.__isChapterActive || window.__isChapterActive('p08'))) {
        if (!isP08VideoPlaying()) startVideoPlayback();
      } else if (window.__isChapterActive && !window.__isChapterActive('p08')) {
        try { bgVideo.pause(); } catch (e) {}
      }
    }
    bgVideo.addEventListener('loadeddata', onMediaReady);
    bgVideo.addEventListener('canplay', onMediaReady);
    bgVideo.addEventListener('canplaythrough', onMediaReady);
    bgVideo.addEventListener('playing', function () {
      if (!visible || videoUserPaused || reduceMotion || (window.__isChapterActive && !window.__isChapterActive('p08'))) {
        try { bgVideo.pause(); } catch (e) {}
        return;
      }
      clearVideoErrTimer();
      videoFailed = false;
      videoErrRetries = 0;
      videoStuckTicks = 0;
      unbindVideoRetry();
      bgVideo.style.display = '';
      bgVideo.classList.add('is-ready');
      syncVideoToggleUi(true);
    });
    bgVideo.addEventListener('timeupdate', function () {
      if (!visible) return;
      if (isP08VideoPlaying()) {
        videoStuckTicks = 0;
        bgVideo.classList.add('is-ready');
        syncVideoToggleUi(true);
        unbindVideoRetry();
      }
    });
    bgVideo.addEventListener('stalled', function () {
      if (visible && !videoUserPaused && !reduceMotion) bindVideoRetry();
    });
    bgVideo.addEventListener('waiting', function () {
      if (visible && !videoUserPaused && !reduceMotion) bindVideoRetry();
    });
    bgVideo.addEventListener('pause', function () {
      syncVideoToggleUi(false);
      if (visible && !videoUserPaused && !reduceMotion) bindVideoRetry();
    });
    bgVideo.addEventListener('error', function () {
      clearVideoErrTimer();
      bgVideo.classList.remove('is-ready');
      syncVideoToggleUi(false);
      if (!visible || videoUserPaused || reduceMotion) {
        videoSrcReady = false;
        return;
      }
      if (videoErrRetries < VIDEO_MAX_RETRIES) {
        var delay = VIDEO_RETRY_DELAYS[Math.min(videoErrRetries, VIDEO_RETRY_DELAYS.length - 1)];
        videoErrRetries++;
        bindVideoRetry();
        videoErrTimer = setTimeout(function () {
          videoErrTimer = 0;
          if (!visible || videoUserPaused || reduceMotion) return;
          attachVideoSource(true, 'auto');
          startVideoPlayback();
        }, delay);
        return;
      }
      videoFailed = true;
      bindVideoRetry();
    });
  }

  function restorePosterOnce() {
    if (!bgVideo) return;
    var dp = bgVideo.getAttribute('data-poster');
    if (dp && !bgVideo.getAttribute('poster')) {
      bgVideo.setAttribute('poster', dp);
    }
  }

  function attachVideoSource(forceReload, preloadMode) {
    if (!bgVideo) return false;
    restorePosterOnce();
    bindVideoEventsOnce();
    var dataSrc = bgVideo.getAttribute('data-src');
    if (!dataSrc) return false;
    var wantPreload = (preloadMode === 'meta') ? 'metadata' : 'auto';
    var curSrc = bgVideo.getAttribute('src') || '';
    var broken = !!(bgVideo.error || bgVideo.networkState === 3 || bgVideo.networkState === 0 || (bgVideo.networkState === 1 && bgVideo.readyState === 0));
    if (curSrc && !forceReload && !broken) {
      videoSrcReady = true;
      if (wantPreload === 'auto' && bgVideo.preload !== 'auto') bgVideo.preload = 'auto';
      return true;
    }
    bgVideo.style.display = '';
    bgVideo.removeAttribute('loading');
    bgVideo.preload = wantPreload;
    var target = (forceReload && videoErrRetries > 1) ? (dataSrc + (dataSrc.indexOf('?') === -1 ? '?' : '&') + 'rt=' + Date.now()) : dataSrc;
    bgVideo.src = target;
    videoSrcReady = true;
    try { bgVideo.load(); } catch (e) {}
    return true;
  }

  function preloadP08Video(mode) {
    restorePosterOnce();
    if (!bgVideo || reduceMotion) return;
    var effective = (mode === 'meta' || (window.__isSlowConnection && window.__isSlowConnection())) ? 'meta' : 'auto';
    if (!attachVideoSource(false, effective)) return;
    
    if (window.__isChapterActive && !window.__isChapterActive('p08')) {
      try { bgVideo.pause(); } catch (e) {}
    }
  }

  function startVideoPlayback() {
    if (!bgVideo || !videoSrcReady) return;
    if (window.__isChapterActive && !window.__isChapterActive('p08')) {
      try { bgVideo.pause(); } catch (e) {}
      return;
    }
    if (reduceMotion || videoUserPaused) {
      try { bgVideo.pause(); } catch (e) {}
      syncVideoToggleUi(false);
      return;
    }
    if (bgVideo.error || bgVideo.networkState === 3 || bgVideo.networkState === 0 || (bgVideo.networkState === 1 && bgVideo.readyState === 0)) {
      attachVideoSource(true, 'auto');
    }
    try {
      bgVideo.muted = true;
      if (bgVideo.readyState >= 2) bgVideo.classList.add('is-ready');
      var p = bgVideo.play();
      if (p && typeof p.then === 'function') {
        p.then(function () {
          if (!visible || videoUserPaused || reduceMotion) {
            try { bgVideo.pause(); } catch (e) {}
            return;
          }
          if (isP08VideoPlaying()) {
            unbindVideoRetry();
            bgVideo.classList.add('is-ready');
            syncVideoToggleUi(true);
          }
        }, function () {
          syncVideoToggleUi(false);
          bindVideoRetry();
        });
      }
    } catch (e) {
      syncVideoToggleUi(false);
      bindVideoRetry();
    }
  }

  function ensureP08VideoAndPlay() {
    if (!bgVideo) return;
    videoFailed = false;
    bgVideo.style.display = '';
    if (videoToggle) videoToggle.style.display = '';
    bindVideoEventsOnce();
    if (reduceMotion || videoUserPaused) {
      try { bgVideo.pause(); } catch (e) {}
      syncVideoToggleUi(false);
      return;
    }
    if (attachVideoSource(false, 'auto')) {
      bindVideoRetry();
      startVideoPlayback();
      startVideoWatchdog();
    }
  }

  function playP08Video() {
    if (!bgVideo) return;
    videoErrRetries = 0;
    videoFailed = false;
    ensureP08VideoAndPlay();
  }

  function pauseP08Video() {
    clearVideoErrTimer();
    stopVideoWatchdog();
    unbindVideoRetry();
    if (!bgVideo) return;
    try { bgVideo.pause(); } catch (e) {}
    syncVideoToggleUi(false);
  }

  if (motionQuery && typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', function (ev) {
      reduceMotion = !!ev.matches;
      if (reduceMotion) {
        if (bgVideo) bgVideo.removeAttribute('autoplay');
        pauseP08Video();
      } else if (window.__isChapterActive && window.__isChapterActive('p08') && !videoUserPaused) {
        ensureP08VideoAndPlay();
      }
    });
  }

  if (window.__registerChapterPreload) {
    window.__registerChapterPreload('p08', preloadP08Video);
  }

  if (videoToggle && bgVideo) {
    syncVideoToggleUi(!reduceMotion);
    videoToggle.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!videoSrcReady || bgVideo.paused || !isP08VideoPlaying()) {
        videoUserPaused = false;
        bgVideo.__userPaused = false;
        videoErrRetries = 0;
        videoFailed = false;
        ensureP08VideoAndPlay();
      } else {
        videoUserPaused = true;
        bgVideo.__userPaused = true;
        pauseP08Video();
      }
    });
  }

  if (window.__registerChapter) {
    window.__registerChapter('p08', {
      enter: function () {
        visible = true;
        section.classList.add('is-visible');
        syncCanvasTop();
        sizeBurst();
        buildHearts();
        checkOverflow();
        startHeartLoop();
        playP08Video();
      },
      leave: function () {
        stopAllLoops();
        pauseP08Video();
      },
      resize: function () { sizeBurst(); buildHearts(); checkOverflow(); }
    });
  }
  } catch (e) {}
})();
