
(function () {
  try {
  var section = document.getElementById('p05');
  var canvas = document.getElementById('p05-petal');
  if (!section || !canvas) return;
  var ctx = canvas.getContext('2d');
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var finePointer = !!(window.matchMedia && window.matchMedia('(pointer: fine)').matches);
  var likesList = section.querySelector('.p05-likes');
  if (likesList) likesList.classList.add('hearts-in');

  function syncCanvasTop() {
    canvas.style.top = section.scrollTop + 'px';
  }
  section.addEventListener('scroll', syncCanvasTop, { passive: true });

  
  function burst(x, y, kinds, n) {
    if (reduced) return;
    var rect = section.getBoundingClientRect();
    var st = section.scrollTop;
    for (var i = 0; i < n; i++) {
      var s = document.createElement('span');
      s.className = 'fx ' + kinds[i % kinds.length];
      var ang = Math.random() * Math.PI * 2;
      var dist = 34 + Math.random() * 64;
      s.style.left = (x - rect.left) + 'px';
      s.style.top = (y - rect.top + st) + 'px';
      s.style.setProperty('--dx', (Math.cos(ang) * dist).toFixed(0) + 'px');
      s.style.setProperty('--dy', (Math.sin(ang) * dist).toFixed(0) + 'px');
      s.style.setProperty('--rot', (Math.random() * 260 - 130).toFixed(0) + 'deg');
      s.addEventListener('animationend', function () { this.remove(); });
      section.appendChild(s);
    }
  }
  function ring(x, y) {
    if (reduced) return;
    var rect = section.getBoundingClientRect();
    var s = document.createElement('span');
    s.className = 'fx fx-ring';
    s.style.left = (x - rect.left) + 'px';
    s.style.top = (y - rect.top + section.scrollTop) + 'px';
    s.addEventListener('animationend', function () { this.remove(); });
    section.appendChild(s);
  }
  function rise(x, y, n) {
    if (reduced) return;
    var rect = section.getBoundingClientRect();
    var st = section.scrollTop;
    for (var i = 0; i < n; i++) {
      var s = document.createElement('span');
      s.className = 'fx fx-rise ' + (i % 2 ? 'fx-heart' : 'fx-petal');
      s.style.left = (x - rect.left + (Math.random() * 120 - 60)) + 'px';
      s.style.top = (y - rect.top + st) + 'px';
      s.style.setProperty('--dx', (Math.random() * 60 - 30).toFixed(0) + 'px');
      s.addEventListener('animationend', function () { this.remove(); });
      section.appendChild(s);
    }
  }
  function rain() {
    if (reduced) return;
    var h = section.clientHeight;
    var st = section.scrollTop;
    for (var i = 0; i < 24; i++) {
      var s = document.createElement('span');
      s.className = 'fx fx-fall ' + (i % 2 ? 'fx-petal' : 'fx-heart');
      s.style.left = (Math.random() * 100) + '%';
      s.style.top = (st - 20) + 'px';
      s.style.setProperty('--sway', (Math.random() * 80 - 40).toFixed(0) + 'px');
      s.style.setProperty('--fall', (h + 40) + 'px');
      s.style.setProperty('--rot', (Math.random() * 360 - 180).toFixed(0) + 'deg');
      s.style.setProperty('--dur', (1.6 + Math.random() * 0.9).toFixed(2) + 's');
      s.addEventListener('animationend', function () { this.remove(); });
      section.appendChild(s);
    }
  }
  function atEvent(e) { return { x: e.clientX, y: e.clientY }; }

  var rainBtn = document.getElementById('p05-rain-btn');
  if (rainBtn) {
    rainBtn.addEventListener('click', function (e) {
      var p = atEvent(e);
      burst(p.x, p.y, ['fx-petal', 'fx-heart', 'fx-dot'], 16);
      rise(p.x, p.y + 40, 10);
      rain();
    });
  }
  var photo = document.getElementById('p05-photo');
  var fanEl = document.getElementById('p05PhotoFan');
  var p05ZoomBtn = document.getElementById('p05ZoomBtn');
  var p05FanKeys = ['recent-sanxiaxiang'];

  function hydrateImgKey(imgEl, key) {
    if (!imgEl || !key) return;
    imgEl.setAttribute('data-photo-key', key);
    if (window.__resolvePhoto) {
      var s = window.__resolvePhoto(key);
      if (s) imgEl.src = s;
    }
  }

  if (fanEl && photo) {
    fanEl.querySelectorAll('.p05-fan-side').forEach(function (sideBtn) {
      sideBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var mainKey = photo.getAttribute('data-fan-key');
        var sideKey = sideBtn.getAttribute('data-fan-key');
        if (!mainKey || !sideKey || mainKey === sideKey) return;
        photo.setAttribute('data-fan-key', sideKey);
        sideBtn.setAttribute('data-fan-key', mainKey);
        hydrateImgKey(photo.querySelector('img'), sideKey);
        hydrateImgKey(sideBtn.querySelector('img'), mainKey);
        photo.classList.remove('is-swapping');
        void photo.offsetWidth;
        photo.classList.add('is-swapping');
        var p = atEvent(e);
        burst(p.x, p.y, ['fx-petal', 'fx-heart', 'fx-dot'], 14);
      });
    });
  }
  if (p05ZoomBtn && photo) {
    p05ZoomBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var curKey = photo.getAttribute('data-fan-key') || p05FanKeys[0];
      var idx = p05FanKeys.indexOf(curKey);
      if (window.__openPhotoLightbox) window.__openPhotoLightbox(p05FanKeys, idx >= 0 ? idx : 0);
    });
  }
  if (photo) {
    function tapP05Main(e) {
      if (e && e.target && e.target.closest && e.target.closest('.polaroid-zoom-pill')) return;
      if(p05ZoomBtn)p05ZoomBtn.click();
    }
    photo.addEventListener('click', tapP05Main);
    photo.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapP05Main(null); } });
    photo.addEventListener('animationend', function () { photo.classList.remove('wobble'); photo.classList.remove('is-swapping'); });
  }
  var titleBtn = document.getElementById('p05-title-btn');
  if (titleBtn) {
    titleBtn.addEventListener('click', function (e) {
      var p = atEvent(e);
      ring(p.x, p.y);
      burst(p.x, p.y, ['fx-heart', 'fx-petal', 'fx-dot'], 14);
      titleBtn.classList.remove('pop');
      void titleBtn.offsetWidth;
      titleBtn.classList.add('pop');
    });
    titleBtn.addEventListener('animationend', function () { titleBtn.classList.remove('pop'); });
  }
  var likes = section.querySelectorAll('.p05-like');
  likes.forEach(function(btn) {
    btn.addEventListener('click', function() {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('aria-pressed') !== 'true'));
    });
  });
  section.addEventListener('click' , function (e) {
    if (reduced) return;
    if (e.target.closest('button')) return;
    var p = atEvent(e);
    burst(p.x, p.y, ['fx-petal', 'fx-heart', 'fx-dot'], 8);
  });

  var W = 0, H = 0, dpr = 1, parts = [], running = false, raf = 0;
  var pointer = { x: 0, y: 0 };
  var ema = 16, scaled = false;

  function count() { return window.innerWidth >= 1024 ? 180 : 100; }
  function make(n) {
    parts = [];
    var colors = ['#e85a9a', '#d6336c', '#ff7eb6', '#c9a227'];
    for (var i = 0; i < n; i++) {
      var layer = Math.random() < 0.55 ? 0 : (Math.random() < 0.7 ? 1 : 2);
      parts.push({
        x: Math.random(), y: Math.random(),
        r: layer === 2 ? 3.2 + Math.random() * 2 : 1.4 + Math.random() * 1.8,
        depth: [0.25, 0.6, 1][layer],
        drift: 0.00005 + Math.random() * 0.00014,
        phase: Math.random() * Math.PI * 2,
        speed: 0.4 + Math.random() * 0.9,
        rot: Math.random() * Math.PI,
        rotSpeed: (Math.random() - 0.5) * 0.0006,
        kind: Math.random() < 0.55 ? 'petal' : (Math.random() < 0.7 ? 'dot' : 'heart'),
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = section.clientWidth; H = section.clientHeight;
    canvas.width = Math.floor(W * dpr); canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!parts.length) make(count());
  }
  function drawHeart(x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y + r * 0.9);
    ctx.bezierCurveTo(x - r * 1.4, y, x - r * 0.7, y - r * 1.1, x, y - r * 0.3);
    ctx.bezierCurveTo(x + r * 0.7, y - r * 1.1, x + r * 1.4, y, x, y + r * 0.9);
    ctx.closePath(); ctx.fill();
  }
  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    var px = pointer.x * 14, py = pointer.y * 10;
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      var y = (p.y - p.drift * t * 0.06) % 1; if (y < 0) y += 1;
      var x = p.x * W + px * p.depth;
      var yy = y * H + py * p.depth;
      var a = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * 0.0006 * p.speed + p.phase));
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (p.kind === 'petal') {
        ctx.save();
        ctx.translate(x, yy);
        ctx.rotate(p.rot + t * p.rotSpeed);
        ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (p.kind === 'heart') {
        drawHeart(x, yy, p.r);
      } else {
        ctx.beginPath(); ctx.arc(x, yy, p.r * 0.55, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  function loop(t) {
    raf = 0;
    if (!running || (window.__isChapterActive && !window.__isChapterActive('p05'))) return;
    var now = performance.now();
    if (loop.last) {
      var dt = now - loop.last;
      ema = ema * 0.95 + dt * 0.05;
      if (!scaled && ema > 26 && parts.length > 80) { parts.length = Math.floor(parts.length * 0.6); scaled = true; }
    }
    loop.last = now;
    draw(t);
    raf = requestAnimationFrame(loop);
  }
  function start() {
    syncCanvasTop();
    resize();
    if (reduced) { draw(0); return; }
    if (running) return;
    running = true; loop.last = 0;
    raf = requestAnimationFrame(loop);
  }
  function stop() {
    running = false;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (window.__clearAndShrinkCanvas) window.__clearAndShrinkCanvas(canvas, ctx);
    else if (ctx) ctx.clearRect(0, 0, W, H);
  }

  if (finePointer && !reduced) {
    section.addEventListener('pointermove', function (e) {
      if (!running) return;
      pointer.x = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.y = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
    if (photo && photo.parentElement) {
      var stage = photo.parentElement;
      stage.addEventListener('pointermove', function (e) {
        var r = photo.getBoundingClientRect();
        var rx = ((e.clientY - r.top) / r.height - 0.5) * -6;
        var ry = ((e.clientX - r.left) / r.width - 0.5) * 6;
        photo.style.transform = 'rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)';
      });
      stage.addEventListener('pointerleave', function () { photo.style.transform = ''; });
    }
  }
  if (window.__registerChapter) {
    window.__registerChapter('p05', {
      enter: start,
      leave: stop,
      resize: function () { resize(); if (reduced) draw(0); }
    });
  }
  } catch (e) {}
})();
