

(function () {
  "use strict";
  try {
  var section = document.getElementById("p12");
  var canvas = document.getElementById("p12-canvas");
  var wrap = document.getElementById("p12EnvelopeWrap");
  var envelope = document.getElementById("p12Envelope");
  var bcard = document.getElementById("p12Bcard");
  var title = document.getElementById("p12-title");
  var toggleBtn = document.getElementById("p12ToggleBtn");
  var burstBtn = document.getElementById("p12BurstBtn");
  if (!section || !canvas || !wrap) return;

  var ctx = canvas.getContext("2d");
  var W = 0, H = 0, dpr = 1;
  var particles = [];
  var ambient = [];
  var rafId = 0;
  var isOpen = false;
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function syncCanvasTop() { canvas.style.top = section.scrollTop + "px"; }
  section.addEventListener("scroll", syncCanvasTop, { passive: true });

  function playCardChime() {
    try {
      var audioCtx = window.__getAudioContext ? window.__getAudioContext() : null;
      if (!audioCtx) return;
      var notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach(function (f, i) {
        var now = audioCtx.currentTime + i * 0.08;
        var osc = audioCtx.createOscillator();
        var g = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
        osc.connect(g);
        g.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.6);
      });
    } catch (e) {}
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = section.clientWidth || window.innerWidth;
    H = section.clientHeight || window.innerHeight;
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function initAmbient() {
    ambient = [];
    for (var i = 0; i < 20; i++) {
      ambient.push({
        x: Math.random() * (W || 800),
        y: Math.random() * (H || 600),
        vx: (Math.random() - 0.5) * 0.4,
        vy: 0.35 + Math.random() * 0.65,
        r: 4 + Math.random() * 4.5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.035,
        color: ["#ff8fab", "#ffc2d4", "#ffd99c", "#ffffff"][i % 4]
      });
    }
  }

  function spawnCelebration(x, y, count) {
    var colors = ["#d6336c", "#ff7aa8", "#ffd166", "#ff9ebb", "#ffffff"];
    for (var i = 0; i < count; i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = 2 + Math.random() * 6;
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 2.2,
        g: 0.11,
        r: 3.5 + Math.random() * 4.5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.18,
        life: 1,
        decay: 0.013 + Math.random() * 0.01,
        color: colors[i % colors.length]
      });
    }
    if (particles.length > 200) particles.splice(0, particles.length - 200);
  }

  function tick() {
    rafId = 0;
    if (window.__isChapterActive && !window.__isChapterActive("p12")) return;
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < ambient.length; i++) {
      var a = ambient[i];
      a.x += a.vx + Math.sin(a.y * 0.01 + i) * 0.25;
      a.y += a.vy;
      a.rot += a.vrot;
      if (a.y > H + 12) { a.y = -10; a.x = Math.random() * W; }
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.translate(a.x, a.y);
      ctx.rotate(a.rot);
      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, a.r, a.r * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (var j = particles.length - 1; j >= 0; j--) {
      var p = particles[j];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.g;
      p.rot += p.vrot;
      p.life -= p.decay;
      if (p.life <= 0) { particles.splice(j, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.r, p.r * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    rafId = requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    particles.length = 0;
    if (window.__clearAndShrinkCanvas) window.__clearAndShrinkCanvas(canvas, ctx);
    else if (ctx) ctx.clearRect(0, 0, W, H);
  }

  function setCardOpen(open) {
    isOpen = !!open;
    wrap.classList.toggle("is-open", isOpen);
    if (envelope) envelope.setAttribute("aria-expanded", String(isOpen));
    if (bcard) bcard.setAttribute("aria-hidden", String(!isOpen));
    if (toggleBtn) toggleBtn.textContent = isOpen ? "章节示例" : "示例标题";
    if (isOpen && !document.getElementById('reader')) {
      playCardChime();
      if (!reduced) spawnCelebration(W * 0.5, H * 0.45, 48);
      if (typeof window.confetti === "function") {
        try {
          window.confetti({ particleCount: 45, spread: 70, origin: { y: 0.55 }, colors: ["#ff7aa8", "#ffd166", "#d6336c", "#fff0f5"] });
        } catch (e) {}
      }
    }
  }

  if (envelope) {
    envelope.addEventListener("click", function () { setCardOpen(true); });
    envelope.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setCardOpen(true); }
    });
  }
  if (toggleBtn) {
    toggleBtn.addEventListener("click", function () {
      if (isOpen && document.getElementById('fold')) document.getElementById('fold').click();
      else setCardOpen(!isOpen);
    });
  }
  if (burstBtn) {
    burstBtn.addEventListener("click", function () {
      if (!reduced) spawnCelebration(W * 0.5, H * 0.42, 42);
      if (typeof window.confetti === "function") {
        try {
          window.confetti({ particleCount: 40, spread: 75, origin: { y: 0.58 }, colors: ["#ff7aa8", "#ffd166", "#d6336c", "#fff0f5"] });
        } catch (e) {}
      }
    });
  }
  if (title) {
    function celebrateTitle() {
      if (!reduced) spawnCelebration(W * 0.5, H * 0.36, 36);
    }
    title.addEventListener("click", celebrateTitle);
    title.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); celebrateTitle(); }
    });
  }

  var restarts = section.querySelectorAll("[data-p12-restart]");
  restarts.forEach(function (el) {
    el.addEventListener("click", function (e) {
      e.preventDefault();
      if (typeof window.__flipGoTo === "function") window.__flipGoTo(0);
    });
  });

  if (window.__registerChapter) {
    window.__registerChapter("p12", {
      enter: function () {
        syncCanvasTop();
        resize();
        if (!ambient.length && !document.getElementById('reader')) initAmbient();
        if (!reduced && !rafId) rafId = requestAnimationFrame(tick);
      },
      leave: stopLoop,
      resize: resize
    });
  }
  } catch (e) {}
})();
