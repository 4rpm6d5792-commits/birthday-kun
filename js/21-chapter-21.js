
/* ================= P11: Realistic Sakura Gift Tree & Continuous Camera Engine ================= */
(function () {
  "use strict";
  try {
    var section = document.getElementById("p11");
    var viewport = document.getElementById("giftViewport");
    var cameraEl = document.getElementById("p11Camera");
    var treePhoto = document.getElementById("p11TreePhoto");
    var treeDepth = document.getElementById("p11TreeDepth");
    var treeSway = document.getElementById("p11TreeSway");
    var firefliesLayer = document.getElementById("p11Fireflies");
    var giftsLayer = document.getElementById("p11GiftsLayer");
    var canopyShimmer = document.getElementById("p11CanopyShimmer");
    var treeCueText = document.getElementById("p11TreeCueText");
    var canvas = document.getElementById("p11-fx");
    var hintEl = document.getElementById("giftHint");
    var progressEl = document.getElementById("p11Progress");
    var replayBtn = document.getElementById("p11Replay");
    var celebrateBanner = document.getElementById("p11CelebrateBanner");
    var modal = document.getElementById("p11Modal");
    var modalX = document.getElementById("p11ModalX");
    var tapZone = document.getElementById("p11CardTapzone");
    var modalBadge = document.getElementById("p11ModalBadge");
    var modalTitle = document.getElementById("p11ModalTitle");
    var nextBtn = document.getElementById("p11NextGift");
    var tapHint = document.getElementById("p11TapHint");
    if (!section || !viewport || !cameraEl || !canvas) return;

    var gifts = Array.prototype.slice.call(section.querySelectorAll(".p11-gift"));
    var charms = Array.prototype.slice.call(section.querySelectorAll(".p11-charm"));
    var canopyHalos = Array.prototype.slice.call(section.querySelectorAll(".p11-canopy-halo"));
    var fireflies = Array.prototype.slice.call(section.querySelectorAll(".p11-ff"));
    var photoSlots = modal ? Array.prototype.slice.call(modal.querySelectorAll(".p11-photo-slot")) : [];
    var msgSlots = modal ? Array.prototype.slice.call(modal.querySelectorAll(".p11-gift-msg")) : [];
    var CHIME_FREQS = [523.25, 587.33, 659.25, 783.99, 880.0, 987.77, 1046.5];
    var TREE_TAP_NOTES = [587.33, 659.25, 783.99, 880.0];
    var TREE_CUE_DEFAULT = "这里是示例文字，可替";
    var TREE_CUE_ALL_OPENED = "这里是示例文字，可替换成你自己的内容。";
    var TREE_CUE_COMBOS = [
      "示例文字",
      "这里是示例文字，可替",
      "这里是示例文字，可替换",
      "这里是示例文字，可"
    ];

    var P11_STORAGE_KEY = "ziyin_p11_six_v1";
    var opened = {};
    var activeGiftIdx = -1;
    var allCelebrated = false;
    var hasEnteredOnce = false;
    var isIntroPlaying = false;
    var isTransitioning = false;
    var isClosingProgrammatically = false;
    var tapCombo = 0;
    var treeTapTotal = 0;
    var lastTreeTapAt = 0;
    var comboResetTimer = 0;
    var cueResetTimer = 0;
    var shimmerTimer = 0;
    var reduced = Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

    /* Ensure tree photo loads immediately even if global lazy loader was bypassed */
    function ensureTreeLoaded() {
      if (!treePhoto) return;
      var lazy = treePhoto.getAttribute("data-lazy-src");
      if (lazy && !treePhoto.getAttribute("src")) {
        treePhoto.setAttribute("src", lazy);
      }
    }

    /* Detect real photo fills on data-gift-photo="1".."6" */
    function syncPhotoPlaceholders() {
      photoSlots.forEach(function (slot) {
        var img = slot.querySelector("img[data-gift-photo]");
        var src = img ? (img.getAttribute("src") || "").trim() : "";
        slot.classList.toggle("has-photo", src.length > 0);
      });
    }
    syncPhotoPlaceholders();

    function playChime(freq, peakGain) {
      try {
        var audioCtx = window.__getAudioContext ? window.__getAudioContext() : null;
        if (!audioCtx) return;
        var now = audioCtx.currentTime;
        var osc = audioCtx.createOscillator();
        var osc2 = audioCtx.createOscillator();
        var gain = audioCtx.createGain();
        osc.type = "sine";
        osc2.type = "triangle";
        osc.frequency.setValueAtTime(freq, now);
        osc2.frequency.setValueAtTime(freq * 1.5, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(peakGain || 0.1, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
        osc.connect(gain);
        osc2.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc2.start(now);
        osc.stop(now + 0.66);
        osc2.stop(now + 0.66);
      } catch (e) {}
    }

    /* ---- Timer & WAAPI Animation Registry (cleaned up strictly on leave) ---- */
    var timers = [];
    var activeAnims = [];
    var treeSwayAnim = null;
    var giftGustAnims = [];

    function schedule(fn, ms) {
      var id = setTimeout(function () {
        var idx = timers.indexOf(id);
        if (idx !== -1) timers.splice(idx, 1);
        fn();
      }, ms);
      timers.push(id);
      return id;
    }
    function cancelScheduled(id) {
      if (!id) return;
      clearTimeout(id);
      var idx = timers.indexOf(id);
      if (idx !== -1) timers.splice(idx, 1);
    }
    function clearAllTimers() {
      while (timers.length) clearTimeout(timers.pop());
      comboResetTimer = 0;
      cueResetTimer = 0;
      shimmerTimer = 0;
    }
    function trackAnim(anim) {
      if (!anim) return null;
      activeAnims.push(anim);
      var cleanup = function () {
        var idx = activeAnims.indexOf(anim);
        if (idx !== -1) activeAnims.splice(idx, 1);
      };
      if (anim.finished && typeof anim.finished.then === "function") {
        anim.finished.then(cleanup, cleanup);
      }
      return anim;
    }
    function cancelAllAnims() {
      while (activeAnims.length) {
        var a = activeAnims.pop();
        try { a.cancel(); } catch (e) {}
      }
      treeSwayAnim = null;
      giftGustAnims.length = 0;
    }

    /* ---- Top-Layer <dialog> Exit Support Detection (modern-web-guidance) ---- */
    var supportsDisplayTransition;
    function canTransitionDisplay() {
      if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
      if (!window.CSS || typeof window.CSS.supports !== "function" || !window.CSS.supports("transition-behavior", "allow-discrete") || !document.body) {
        return false;
      }
      var probe = document.createElement("div");
      probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;";
      document.body.appendChild(probe);
      void getComputedStyle(probe).display;
      probe.style.display = "none";
      supportsDisplayTransition = getComputedStyle(probe).display === "block";
      probe.remove();
      return supportsDisplayTransition;
    }
    function supportsTopLayerExit() {
      return Boolean(window.CSS && typeof window.CSS.supports === "function" && window.CSS.supports("overlay", "auto") && canTransitionDisplay());
    }

    /* Safari fallback for <dialog closedby="any"> */
    if (modal && (!window.HTMLDialogElement||!("closedBy" in HTMLDialogElement.prototype))) {
      var pressedOutside = false;
      var isOutsideDialog = function (e) {
        var r = modal.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      modal.addEventListener("pointerdown", function (e) {
        pressedOutside = isOutsideDialog(e);
      });
      modal.addEventListener("pointerup", function (e) {
        if (pressedOutside && isOutsideDialog(e) && modal.open) {
          closeGiftCard(true);
        }
        pressedOutside = false;
      });
    }

    /* ---- Tree Stage Sizing & Continuous Camera State ---- */
    var stageW = 366;
    var stageH = 488;
    var cam = { x: 0, y: 0, scale: 1 };
    var camRaf = 0;
    var camToken = 0;

    function applyCamera() {
      if (Math.abs(cam.scale - 1) < 0.0005 && Math.abs(cam.x) < 0.1 && Math.abs(cam.y) < 0.1) {
        cameraEl.style.transform = "translate3d(0px, 0px, 0) scale(1)";
      } else {
        cameraEl.style.transform = "translate3d(" + cam.x.toFixed(2) + "px, " + cam.y.toFixed(2) + "px, 0) scale(" + cam.scale.toFixed(4) + ")";
      }
    }

    function cancelCamera() {
      camToken++;
      if (camRaf) {
        cancelAnimationFrame(camRaf);
        camRaf = 0;
      }
    }

    function fitTree() {
      var treeBox = document.getElementById("giftTree");
      var headEl = section.querySelector(".p11-head");
      var footEl = section.querySelector(".p11-foot");
      var availW = Math.min((treeBox ? treeBox.clientWidth - 24 : window.innerWidth - 24), 520);
      var usedH = (headEl ? headEl.offsetHeight : 72) + (footEl ? footEl.offsetHeight : 96) + 104;
      var availH = Math.max(260, (section.clientHeight || window.innerHeight) - usedH);
      var ratio = 3 / 4;
      var sw = Math.min(availW, availH * ratio);
      if (sw < 210) sw = Math.min(availW, 260);
      var sh = sw / ratio;
      stageW = sw;
      stageH = sh;
      viewport.style.width = Math.round(sw) + "px";
      viewport.style.height = Math.round(sh) + "px";
      viewport.style.maxHeight = "none";
      if (activeGiftIdx >= 0 && modal && modal.open && !reduced) {
        var t = getGiftCameraTarget(activeGiftIdx);
        cam.x = t.x;
        cam.y = t.y;
        cam.scale = t.scale;
      }
      applyCamera();
    }

    function getGiftCameraTarget(idx) {
      var btn = gifts[idx];
      if (!btn) return { x: 0, y: 0, scale: 1 };
      var z = stageW < 380 ? 2.2 : 2.05;
      var gx = btn.offsetLeft;
      var gy = btn.offsetTop + btn.offsetHeight * 0.54;
      var rawX = (stageW * 0.5 - gx) * z;
      var rawY = (stageH * 0.5 - gy) * z;
      var maxX = stageW * (z - 1) * 0.5;
      var maxY = stageH * (z - 1) * 0.5;
      return {
        x: Math.max(-maxX, Math.min(maxX, rawX)),
        y: Math.max(-maxY, Math.min(maxY, rawY)),
        scale: z
      };
    }

    function easeInOutCubic(t) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    function animateCameraDirect(target, duration, onProgress, onDone) {
      cancelCamera();
      var token = camToken;
      if (reduced || duration <= 0) {
        cam.x = target.x;
        cam.y = target.y;
        cam.scale = target.scale;
        applyCamera();
        if (onProgress) onProgress(1);
        if (onDone) onDone();
        return;
      }
      var sx = cam.x, sy = cam.y, ss = cam.scale;
      var start = performance.now();
      function step(now) {
        if (token !== camToken) return;
        var u = Math.max(0, Math.min(1, (now - start) / duration));
        var e = easeInOutCubic(u);
        cam.x = sx + (target.x - sx) * e;
        cam.y = sy + (target.y - sy) * e;
        cam.scale = ss + (target.scale - ss) * e;
        applyCamera();
        if (onProgress) onProgress(u);
        if (u < 1) {
          camRaf = requestAnimationFrame(step);
        } else {
          camRaf = 0;
          if (onDone) onDone();
        }
      }
      camRaf = requestAnimationFrame(step);
    }

    /* Single continuous swoop: Gift A -> pull back through full panoramic tree (0,0,1) -> glide into Gift B */
    function animateCameraSwoop(target, duration, onProgress, onDone) {
      cancelCamera();
      var token = camToken;
      if (reduced || duration <= 0) {
        cam.x = target.x;
        cam.y = target.y;
        cam.scale = target.scale;
        applyCamera();
        if (onProgress) onProgress(1);
        if (onDone) onDone();
        return;
      }
      var x0 = cam.x, y0 = cam.y, s0 = cam.scale;
      var x2 = target.x, y2 = target.y, s2 = target.scale;
      var sPeak = Math.max(s0, s2, 1.01);
      var start = performance.now();
      function step(now) {
        if (token !== camToken) return;
        var u = Math.max(0, Math.min(1, (now - start) / duration));
        var p = 0.5 - 0.5 * Math.cos(Math.PI * u);
        var pull = Math.pow(Math.max(0, Math.sin(Math.PI * u)), 1.35);
        var baseS = s0 + (s2 - s0) * p;
        var curS = baseS * (1 - pull) + 1.0 * pull;
        var zFactor = Math.max(0, (curS - 1.0) / (sPeak - 1.0));
        var baseX = x0 + (x2 - x0) * p;
        var baseY = y0 + (y2 - y0) * p;
        cam.scale = curS;
        cam.x = baseX * zFactor;
        cam.y = baseY * zFactor;
        applyCamera();
        if (onProgress) onProgress(u);
        if (u < 1) {
          camRaf = requestAnimationFrame(step);
        } else {
          camRaf = 0;
          cam.x = x2;
          cam.y = y2;
          cam.scale = s2;
          applyCamera();
          if (onDone) onDone();
        }
      }
      camRaf = requestAnimationFrame(step);
    }

    /* ---- Pointermove Depth Parallax (Tree / Fireflies / Gifts, zero gyroscope permission) ---- */
    var parallax = { tx: 0, ty: 0, cx: 0, cy: 0, lastX: 99, lastY: 99 };

    function applyParallax(force) {
      if (reduced) return;
      if (!force && Math.abs(parallax.cx - parallax.lastX) < 0.0008 && Math.abs(parallax.cy - parallax.lastY) < 0.0008) {
        return;
      }
      parallax.lastX = parallax.cx;
      parallax.lastY = parallax.cy;
      if (treeDepth) {
        treeDepth.style.transform = "translate3d(" + (-parallax.cx * 6).toFixed(2) + "px, " + (-parallax.cy * 5).toFixed(2) + "px, 0) scale(1.06)";
      }
      if (firefliesLayer) {
        firefliesLayer.style.transform = "translate3d(" + (parallax.cx * 4).toFixed(2) + "px, " + (parallax.cy * 3.5).toFixed(2) + "px, 0)";
      }
      if (giftsLayer) {
        giftsLayer.style.transform = "translate3d(" + (parallax.cx * 10).toFixed(2) + "px, " + (parallax.cy * 8).toFixed(2) + "px, 0)";
      }
    }

    function resetParallax() {
      parallax.tx = 0;
      parallax.ty = 0;
      parallax.cx = 0;
      parallax.cy = 0;
      parallax.lastX = 0;
      parallax.lastY = 0;
      if (treeDepth) treeDepth.style.transform = reduced ? "" : "translate3d(0px, 0px, 0) scale(1.06)";
      if (firefliesLayer) firefliesLayer.style.transform = reduced ? "" : "translate3d(0px, 0px, 0)";
      if (giftsLayer) giftsLayer.style.transform = reduced ? "" : "translate3d(0px, 0px, 0)";
    }

    /* ---- Canvas Ambient Sakura Petals, Canopy Shower, Fireflies & Star Bursts ---- */
    var ctx = canvas.getContext("2d");
    var W = 0, H = 0, dpr = 1;
    var AMBIENT_PETAL_BASE = 15;
    var AMBIENT_PETAL_CELEBRATE = 24;
    var MAX_SHOWER_PETALS = 72;
    var PETAL_PALETTE = ["#ffb7ce", "#ffd8e6", "#ff96b8", "#fff3f7", "#f8a9c4"];
    var petals = [];
    var showerPetals = [];
    var targetPetalCount = AMBIENT_PETAL_BASE;
    var bursts = [];
    var rings = [];
    var rafId = 0;

    function resizeCanvas() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = section.clientWidth || window.innerWidth;
      H = section.clientHeight || window.innerHeight;
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fitTree();
    }

    function getViewportRectInSection() {
      var vr = viewport.getBoundingClientRect();
      var sr = section.getBoundingClientRect();
      return {
        left: vr.left - sr.left,
        top: vr.top - sr.top,
        width: vr.width || stageW || 360,
        height: vr.height || stageH || 480
      };
    }

    function makePetal(randomY) {
      return {
        x: Math.random() * (W || 420),
        y: randomY ? Math.random() * (H || 760) : (-12 - Math.random() * 48),
        vx: -0.26 + Math.random() * 0.52,
        vy: 0.36 + Math.random() * 0.58,
        r: 3.8 + Math.random() * 4.4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.036,
        flip: Math.random() * Math.PI * 2,
        vflip: 0.022 + Math.random() * 0.032,
        sway: Math.random() * Math.PI * 2,
        alpha: 0.42 + Math.random() * 0.42,
        color: PETAL_PALETTE[Math.floor(Math.random() * PETAL_PALETTE.length)]
      };
    }

    function setPetalDensity(count, randomY) {
      targetPetalCount = count;
      if (petals.length > count) petals.length = count;
      while (petals.length < count) petals.push(makePetal(randomY));
    }

    /* Spawn fluttering sakura petals directly from the tree canopy or a tap/gift spot */
    function spawnCanopyShower(originX, originY, count, spreadScale, withMotes) {
      if (reduced) return;
      var vr = getViewportRectInSection();
      var spread = spreadScale || 1;
      for (var i = 0; i < count; i++) {
        var fromSpot = typeof originX === "number" && typeof originY === "number" && i < count * 0.65;
        var sx = fromSpot
          ? originX + (Math.random() - 0.5) * 58 * spread
          : vr.left + (0.1 + Math.random() * 0.8) * vr.width;
        var sy = fromSpot
          ? originY + (Math.random() - 0.5) * 44 * spread
          : vr.top + (0.12 + Math.random() * 0.46) * vr.height;
        var isMote = Boolean(withMotes && i % 6 === 0);
        showerPetals.push({
          x: sx,
          y: sy,
          vx: (Math.random() - 0.5) * 2.1 * spread,
          vy: (fromSpot ? (-0.9 + Math.random() * 1.45) : (0.35 + Math.random() * 0.95)),
          g: isMote ? 0.008 : (0.018 + Math.random() * 0.016),
          maxVy: isMote ? 0.95 : (1.25 + Math.random() * 1.15),
          r: isMote ? (2.0 + Math.random() * 1.8) : (4.0 + Math.random() * 4.8),
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.075,
          flip: Math.random() * Math.PI * 2,
          vflip: 0.04 + Math.random() * 0.055,
          sway: Math.random() * Math.PI * 2,
          swayAmp: 0.35 + Math.random() * 0.55,
          life: 1,
          decay: isMote ? (0.008 + Math.random() * 0.006) : (0.0042 + Math.random() * 0.0038),
          kind: isMote ? "mote" : "petal",
          color: isMote ? "#ffe79e" : PETAL_PALETTE[Math.floor(Math.random() * PETAL_PALETTE.length)]
        });
      }
      if (showerPetals.length > MAX_SHOWER_PETALS) {
        showerPetals.splice(0, showerPetals.length - MAX_SHOWER_PETALS);
      }
    }

    function spawnRing(x, y, maxR, color) {
      rings.push({ x: x, y: y, r: 8, maxR: maxR || 78, alpha: 0.9, color: color || "#ffd578" });
      if (rings.length > 16) rings.splice(0, rings.length - 16);
    }

    function spawnBurst(x, y, count) {
      spawnRing(x, y, 92, "#ffd472");
      var colors = ["#ff7aa8", "#ffd472", "#d6336c", "#fff6db", "#ffa8c6", "#ffe3ee"];
      for (var i = 0; i < count; i++) {
        var ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        var spd = 2.0 + Math.random() * 5.6;
        bursts.push({
          x: x,
          y: y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.5,
          g: 0.11,
          size: 3 + Math.random() * 4.8,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.2,
          life: 1,
          decay: 0.015 + Math.random() * 0.014,
          kind: i % 3 === 0 ? "star" : (i % 3 === 1 ? "petal" : "dot"),
          color: colors[i % colors.length]
        });
      }
      if (bursts.length > 260) bursts.splice(0, bursts.length - 260);
    }

    function getGiftScreenPos(idx) {
      var btn = gifts[idx];
      if (!btn) return { x: W * 0.5, y: H * 0.45 };
      var r = btn.getBoundingClientRect();
      var sr = section.getBoundingClientRect();
      return {
        x: r.left - sr.left + r.width * 0.5,
        y: r.top - sr.top + r.height * 0.56
      };
    }

    function drawSakuraPetal(c, x, y, r, rot, flip) {
      var squash = 0.42 + 0.58 * Math.abs(Math.cos(flip));
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.scale(1, squash);
      c.beginPath();
      c.moveTo(0, r);
      c.bezierCurveTo(-r * 0.92, r * 0.35, -r * 0.78, -r * 0.76, -r * 0.18, -r * 0.95);
      c.lineTo(0, -r * 0.64);
      c.lineTo(r * 0.18, -r * 0.95);
      c.bezierCurveTo(r * 0.78, -r * 0.76, r * 0.92, r * 0.35, 0, r);
      c.closePath();
      c.fill();
      c.restore();
    }

    function drawStar(c, x, y, r, rot) {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.beginPath();
      for (var k = 0; k < 4; k++) {
        var a = (k * Math.PI) / 2;
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        c.lineTo(Math.cos(a + Math.PI / 4) * r * 0.36, Math.sin(a + Math.PI / 4) * r * 0.36);
      }
      c.closePath();
      c.fill();
      c.restore();
    }

    function tick() {
      rafId = 0;
      if (window.__isChapterActive && !window.__isChapterActive("p11")) return;
      if (!ctx) return;

      /* Smooth depth parallax inside the unified RAF loop */
      if (cam.scale > 1.05 || (modal && modal.open) || isIntroPlaying) {
        parallax.tx = 0;
        parallax.ty = 0;
      }
      parallax.cx += (parallax.tx - parallax.cx) * 0.1;
      parallax.cy += (parallax.ty - parallax.cy) * 0.1;
      if (Math.abs(parallax.cx) < 0.001 && parallax.tx === 0) parallax.cx = 0;
      if (Math.abs(parallax.cy) < 0.001 && parallax.ty === 0) parallax.cy = 0;
      applyParallax(false);

      ctx.clearRect(0, 0, W, H);

      if (petals.length < targetPetalCount && Math.random() < 0.16) {
        petals.push(makePetal(false));
      }

      for (var i = 0; i < petals.length; i++) {
        var p = petals[i];
        p.sway += 0.02;
        p.flip += p.vflip;
        p.x += p.vx + Math.sin(p.sway) * 0.38;
        p.y += p.vy;
        p.rot += p.vrot;
        if (p.y > H + 16) { p.y = -12; p.x = Math.random() * W; }
        if (p.x < -16) p.x = W + 12;
        if (p.x > W + 16) p.x = -12;
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        drawSakuraPetal(ctx, p.x, p.y, p.r, p.rot, p.flip);
        ctx.restore();
      }

      for (var sIdx = showerPetals.length - 1; sIdx >= 0; sIdx--) {
        var sp = showerPetals[sIdx];
        sp.sway += 0.048;
        sp.flip += sp.vflip;
        sp.vx *= 0.986;
        sp.vy = Math.min(sp.maxVy, sp.vy + sp.g);
        sp.x += sp.vx + Math.sin(sp.sway) * sp.swayAmp;
        sp.y += sp.vy;
        sp.rot += sp.vrot;
        sp.life -= sp.decay;
        if (sp.life <= 0 || sp.y > H + 24) {
          showerPetals.splice(sIdx, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.min(0.92, sp.life * 1.15);
        ctx.fillStyle = sp.color;
        if (sp.kind === "mote") {
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          drawSakuraPetal(ctx, sp.x, sp.y, sp.r, sp.rot, sp.flip);
        }
        ctx.restore();
      }

      for (var rIdx = rings.length - 1; rIdx >= 0; rIdx--) {
        var rg = rings[rIdx];
        rg.r += (rg.maxR - rg.r) * 0.14;
        rg.alpha -= 0.042;
        if (rg.alpha <= 0) { rings.splice(rIdx, 1); continue; }
        ctx.save();
        ctx.globalAlpha = rg.alpha;
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (var bIdx = bursts.length - 1; bIdx >= 0; bIdx--) {
        var b = bursts[bIdx];
        b.x += b.vx;
        b.y += b.vy;
        b.vy += b.g;
        b.vx *= 0.982;
        b.rot += b.vrot;
        b.life -= b.decay;
        if (b.life <= 0) { bursts.splice(bIdx, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.max(0, b.life);
        ctx.fillStyle = b.color;
        if (b.kind === "star") {
          drawStar(ctx, b.x, b.y, b.size * 1.45, b.rot);
        } else if (b.kind === "petal") {
          drawSakuraPetal(ctx, b.x, b.y, b.size, b.rot, b.rot * 0.7);
        } else {
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.size * 0.52, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      rafId = requestAnimationFrame(tick);
    }

    function startLoop() {
      if (reduced) return;
      if (!rafId) rafId = requestAnimationFrame(tick);
    }

    function stopLoop() {
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      cancelCamera();
      clearAllTimers();
      cancelAllAnims();
      isIntroPlaying = false;
      isTransitioning = false;
      tapCombo = 0;
      resetParallax();
      gifts.forEach(function (g) { g.classList.remove("p11-opening"); });
      fireflies.forEach(function (f) { f.classList.remove("p11-ff-flash"); });
      canopyHalos.forEach(function (h) { h.classList.remove("is-blooming"); });
      if (canopyShimmer) canopyShimmer.classList.remove("p11-shimmer-pop");
      section.classList.remove("p11-intro-full", "p11-intro-fast", "p11-zoomed");
      showerPetals.length = 0;
      bursts.length = 0;
      rings.length = 0;
      if (window.__clearAndShrinkCanvas) window.__clearAndShrinkCanvas(canvas, ctx);
      else if (ctx) ctx.clearRect(0, 0, W, H);
    }

    /* ---- Interactive Tree Motions: Sway + Shimmer + Fireflies + Coupled Gift Swing ---- */
    function triggerTreeSway(intensity, dir) {
      if (reduced || !treeSway || typeof treeSway.animate !== "function") return;
      if (treeSwayAnim) {
        try { treeSwayAnim.cancel(); } catch (e) {}
        treeSwayAnim = null;
      }
      var d = dir || 1;
      var amp = Math.min(3.0, 1.35 * intensity);
      treeSwayAnim = trackAnim(treeSway.animate([
        { rotate: "0deg", offset: 0 },
        { rotate: (d * amp).toFixed(2) + "deg", offset: 0.16 },
        { rotate: (-d * amp * 0.72).toFixed(2) + "deg", offset: 0.36 },
        { rotate: (d * amp * 0.44).toFixed(2) + "deg", offset: 0.58 },
        { rotate: (-d * amp * 0.2).toFixed(2) + "deg", offset: 0.78 },
        { rotate: "0deg", offset: 1 }
      ], {
        duration: Math.round(1050 + intensity * 220),
        easing: "ease-out"
      }));
    }

    function triggerCanopyShimmer() {
      if (reduced || !canopyShimmer) return;
      cancelScheduled(shimmerTimer);
      canopyShimmer.classList.remove("p11-shimmer-pop");
      void canopyShimmer.offsetWidth;
      canopyShimmer.classList.add("p11-shimmer-pop");
      shimmerTimer = schedule(function () {
        if (canopyShimmer) canopyShimmer.classList.remove("p11-shimmer-pop");
        shimmerTimer = 0;
      }, 960);
    }

    function triggerGiftsGust(level, tapNx, tapNy) {
      if (reduced) return;
      var baseAmp = 4.6 + Math.min(4, level) * 1.65;
      gifts.forEach(function (btn, idx) {
        if (btn.classList.contains("p11-opening") || typeof btn.animate !== "function") return;
        if (giftGustAnims[idx]) {
          try { giftGustAnims[idx].cancel(); } catch (e) {}
          giftGustAnims[idx] = null;
        }
        var gx = parseFloat(btn.style.getPropertyValue("--gx")) / 100 || 0.5;
        var gy = parseFloat(btn.style.getPropertyValue("--gy")) / 100 || 0.4;
        var dx = gx - tapNx;
        var dy = gy - tapNy;
        var dist = Math.sqrt(dx * dx + dy * dy);
        var proximity = Math.max(0.58, 1.15 - dist * 0.72);
        var amp = Math.min(12.5, baseAmp * proximity);
        var dir = dx === 0 ? (idx % 2 === 0 ? 1 : -1) : (dx > 0 ? 1 : -1);
        var delay = Math.round(Math.min(180, dist * 210));
        var dur = Math.round(1350 + level * 110 + (idx % 3) * 90);
        giftGustAnims[idx] = trackAnim(btn.animate([
          { rotate: "0deg", offset: 0 },
          { rotate: (dir * amp).toFixed(2) + "deg", offset: 0.14 },
          { rotate: (-dir * amp * 0.74).toFixed(2) + "deg", offset: 0.34 },
          { rotate: (dir * amp * 0.46).toFixed(2) + "deg", offset: 0.56 },
          { rotate: (-dir * amp * 0.22).toFixed(2) + "deg", offset: 0.78 },
          { rotate: "0deg", offset: 1 }
        ], {
          duration: dur,
          delay: delay,
          easing: "ease-out"
        }));
      });
    }

    function pulseFireflies(tapNx, tapNy, level) {
      if (reduced) return;
      fireflies.forEach(function (ff) {
        var fx = parseFloat(ff.style.getPropertyValue("--fx")) / 100 || 0.5;
        var fy = parseFloat(ff.style.getPropertyValue("--fy")) / 100 || 0.35;
        var dist = Math.sqrt((fx - tapNx) * (fx - tapNx) + (fy - tapNy) * (fy - tapNy));
        if (level < 3 && dist > 0.36 + level * 0.12) return;
        var delay = Math.round(dist * 240);
        schedule(function () {
          if (window.__isChapterActive && !window.__isChapterActive("p11")) return;
          ff.classList.add("p11-ff-flash");
          schedule(function () { ff.classList.remove("p11-ff-flash"); }, 760);
        }, delay);
      });
    }

    function setTreeCue(text, autoResetMs) {
      if (!treeCueText) return;
      cancelScheduled(cueResetTimer);
      treeCueText.textContent = text;
      if (autoResetMs > 0) {
        cueResetTimer = schedule(function () {
          if (treeCueText) {
            treeCueText.textContent = allCelebrated ? TREE_CUE_ALL_OPENED : TREE_CUE_DEFAULT;
          }
          cueResetTimer = 0;
        }, autoResetMs);
      }
    }

    function triggerTreeTap(clientX, clientY) {
      var now = performance.now();
      if (now - lastTreeTapAt < 200) return;
      lastTreeTapAt = now;

      tapCombo = Math.min(4, tapCombo + 1);
      treeTapTotal++;
      cancelScheduled(comboResetTimer);
      comboResetTimer = schedule(function () {
        tapCombo = 0;
        comboResetTimer = 0;
      }, 2400);

      setTreeCue(TREE_CUE_COMBOS[tapCombo - 1], 4200);
      if (reduced) return;

      var vr = viewport.getBoundingClientRect();
      var sr = section.getBoundingClientRect();
      var nx = Math.max(0, Math.min(1, (clientX - vr.left) / (vr.width || 1)));
      var ny = Math.max(0, Math.min(1, (clientY - vr.top) / (vr.height || 1)));
      var sx = clientX - sr.left;
      var sy = clientY - sr.top;
      var dir = nx < 0.5 ? 1 : -1;

      playChime(TREE_TAP_NOTES[(tapCombo - 1) % TREE_TAP_NOTES.length], 0.042);
      triggerTreeSway(0.85 + tapCombo * 0.38, dir);
      triggerCanopyShimmer();
      triggerGiftsGust(tapCombo, nx, ny);
      pulseFireflies(nx, ny, tapCombo);

      spawnRing(sx, sy, 52 + tapCombo * 14, tapCombo >= 3 ? "#ffe094" : "#ffbfd4");
      spawnCanopyShower(sx, sy, 10 + tapCombo * 5, 0.72 + tapCombo * 0.22, tapCombo >= 3);
      if (tapCombo >= 2) {
        spawnCanopyShower(null, null, 6 + tapCombo * 4, 1.0 + tapCombo * 0.14, tapCombo >= 3);
      }
    }

    function lightCanopyHalo(idx, bloomNow) {
      var halo = canopyHalos[idx];
      if (!halo) return;
      halo.classList.add("is-lit");
      if (bloomNow && !reduced) {
        halo.classList.remove("is-blooming");
        void halo.offsetWidth;
        halo.classList.add("is-blooming");
        schedule(function () { halo.classList.remove("is-blooming"); }, 980);
      }
    }

    /* ---- Entrance Choreography (Full 3.15s first visit / Fast 0.9s repeat / Instant reduced-motion / Skippable) ---- */
    function skipEntrance() {
      if (!isIntroPlaying) return;
      clearAllTimers();
      cancelAllAnims();
      isIntroPlaying = false;
      section.classList.remove("p11-intro-full", "p11-intro-fast");
      section.classList.add("gift-entered");
      setPetalDensity(allCelebrated ? AMBIENT_PETAL_CELEBRATE : AMBIENT_PETAL_BASE, true);
      if (!reduced) {
        var vr = getViewportRectInSection();
        spawnRing(vr.left + vr.width * 0.5, vr.top + vr.height * 0.4, 96, "#ffe4a0");
        spawnCanopyShower(null, null, 12, 0.9, false);
        startLoop();
      }
    }

    function playEntrance(forceFull) {
      ensureTreeLoaded();
      resizeCanvas();
      clearAllTimers();
      cancelAllAnims();
      cancelCamera();
      cam.x = 0; cam.y = 0; cam.scale = 1;
      applyCamera();
      resetParallax();
      isTransitioning = false;
      tapCombo = 0;
      gifts.forEach(function (g) { g.classList.remove("p11-opening"); });
      fireflies.forEach(function (f) { f.classList.remove("p11-ff-flash"); });
      if (canopyShimmer) canopyShimmer.classList.remove("p11-shimmer-pop");
      section.classList.remove("p11-intro-full", "p11-intro-fast", "gift-entered", "p11-zoomed");
      void section.offsetWidth;

      var useFull = Boolean(forceFull || !hasEnteredOnce);
      hasEnteredOnce = true;

      if (reduced) {
        isIntroPlaying = false;
        section.classList.add("gift-entered");
        return;
      }

      isIntroPlaying = true;
      showerPetals.length = 0;

      if (useFull) {
        petals.length = 0;
        setPetalDensity(4, false);
        section.classList.add("p11-intro-full");
        startLoop();

        /* Canopy petal cascade waves + gentle waking breeze as blossoms appear */
        schedule(function () {
          if (window.__isChapterActive && !window.__isChapterActive("p11")) return;
          spawnCanopyShower(null, null, 18, 0.95, false);
          triggerTreeSway(0.62, 1);
        }, 620);
        schedule(function () {
          if (window.__isChapterActive && !window.__isChapterActive("p11")) return;
          spawnCanopyShower(null, null, 16, 1.05, true);
          setPetalDensity(10, false);
        }, 980);
        schedule(function () {
          if (window.__isChapterActive && !window.__isChapterActive("p11")) return;
          spawnCanopyShower(null, null, 14, 0.9, false);
          setPetalDensity(allCelebrated ? AMBIENT_PETAL_CELEBRATE : AMBIENT_PETAL_BASE, false);
        }, 1340);

        /* Soft canvas sparkle ring as each of the gifts settles from branch (staggered 135ms) */
        gifts.forEach(function (_, gi) {
          schedule(function () {
            if (window.__isChapterActive && !window.__isChapterActive("p11")) return;
            var pt = getGiftScreenPos(gi);
            spawnRing(pt.x, pt.y, 44, "#ffe296");
          }, 1460 + gi * 135);
        });

        /* Finish entrance choreography -> enter calm living ambient mode */
        schedule(function () {
          isIntroPlaying = false;
          section.classList.remove("p11-intro-full");
          section.classList.add("gift-entered");
        }, 3150);
      } else {
        setPetalDensity(allCelebrated ? AMBIENT_PETAL_CELEBRATE : AMBIENT_PETAL_BASE, true);
        section.classList.add("p11-intro-fast");
        startLoop();
        schedule(function () {
          if (window.__isChapterActive && !window.__isChapterActive("p11")) return;
          spawnCanopyShower(null, null, 12, 0.85, false);
        }, 180);
        schedule(function () {
          isIntroPlaying = false;
          section.classList.remove("p11-intro-fast");
          section.classList.add("gift-entered");
        }, 900);
      }
    }

    /* ---- Progress Persistence (localStorage, silent fallback if unavailable) ---- */
    function loadOpenedState() {
      try {
        if (typeof window.tripStorage === "undefined") return;
        var raw = window.tripStorage.getItem(P11_STORAGE_KEY);
        if (!raw) return;
        var parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return;
        parsed.forEach(function (val) {
          var idx = Number(val);
          if (typeof idx === "number" && isFinite(idx) && Math.floor(idx) === idx && idx >= 0 && idx < gifts.length) {
            opened[idx] = true;
          }
        });
      } catch (e) {}
    }

    function saveOpenedState() {
      try {
        if (typeof window.tripStorage === "undefined") return;
        var list = [];
        for (var i = 0; i < gifts.length; i++) {
          if (opened[i]) list.push(i);
        }
        window.tripStorage.setItem(P11_STORAGE_KEY, JSON.stringify(list));
      } catch (e) {}
    }

    
    function countOpened() {
      var n = 0;
      for (var i = 0; i < gifts.length; i++) if (opened[i]) n++;
      return n;
    }

    function findNextUnopened(fromIdx) {
      for (var i = fromIdx + 1; i < gifts.length; i++) {
        if (!opened[i]) return i;
      }
      for (var j = 0; j < fromIdx; j++) {
        if (!opened[j]) return j;
      }
      return -1;
    }

    function updateProgressUI() {
      var cnt = countOpened();
      if (progressEl) progressEl.textContent = "章节示例 " + cnt + " / " + gifts.length;
      charms.forEach(function (ch, ci) {
        ch.classList.toggle("lit", !!opened[ci]);
      });
      canopyHalos.forEach(function (halo, hi) {
        halo.classList.toggle("is-lit", !!opened[hi]);
      });
      if (cnt === gifts.length && allCelebrated) {
        if (hintEl) hintEl.textContent = "这里是示例文字，可替换成你自己的内容。";
        if (celebrateBanner) celebrateBanner.hidden = false;
      }
    }

    function triggerAllOpenedCelebration() {
      if (allCelebrated || countOpened() < gifts.length) return;
      allCelebrated = true;
      section.classList.add("all-opened");
      if (celebrateBanner) celebrateBanner.hidden = false;
      if (hintEl) hintEl.textContent = "这里是示例文字，可替换成你自己的内容。";
      setTreeCue(TREE_CUE_ALL_OPENED, 0);
      canopyHalos.forEach(function (_, hi) { lightCanopyHalo(hi, true); });
      setPetalDensity(AMBIENT_PETAL_CELEBRATE, false);
      if (!reduced) {
        triggerTreeSway(1.3, 1);
        triggerCanopyShimmer();
        triggerGiftsGust(3, 0.5, 0.38);
        pulseFireflies(0.5, 0.36, 4);
        spawnCanopyShower(null, null, 28, 1.35, true);
        spawnBurst(W * 0.28, H * 0.36, 34);
        spawnBurst(W * 0.72, H * 0.36, 34);
        schedule(function () {
          if (window.__isChapterActive && !window.__isChapterActive("p11")) return;
          spawnCanopyShower(null, null, 26, 1.3, true);
          spawnBurst(W * 0.5, H * 0.30, 48);
        }, 300);
        schedule(function () {
          if (window.__isChapterActive && !window.__isChapterActive("p11")) return;
          spawnCanopyShower(null, null, 24, 1.25, true);
          spawnBurst(W * 0.36, H * 0.48, 28);
          spawnBurst(W * 0.64, H * 0.48, 28);
        }, 640);
      }
      CHIME_FREQS.forEach(function (fq, fi) {
        schedule(function () {
          if (window.__isChapterActive && !window.__isChapterActive("p11")) return;
          playChime(fq);
        }, fi * 90);
      });
      if (typeof window.confetti === "function") {
        try {
          window.confetti({ particleCount: 55, spread: 80, origin: { x: 0.25, y: 0.52 }, colors: ["#ff7aa8", "#ffd472", "#d6336c", "#fff0f5"] });
          window.confetti({ particleCount: 55, spread: 80, origin: { x: 0.75, y: 0.52 }, colors: ["#ff7aa8", "#ffd472", "#d6336c", "#fff0f5"] });
        } catch (e) {}
      }
    }

    /* ---- Gift Box Open Pop + Photo Card Modal ---- */
    function popGiftBox(idx) {
      var btn = gifts[idx];
      if (!btn) return;
      gifts.forEach(function (g) { g.classList.remove("p11-opening"); });
      void btn.offsetWidth;
      btn.classList.add("p11-opening");
      opened[idx] = true;
      saveOpenedState();
      btn.classList.add("is-opened");
      updateProgressUI();
      lightCanopyHalo(idx, true);
      playChime(CHIME_FREQS[idx % CHIME_FREQS.length]);

      var pt = getGiftScreenPos(idx);
      if (!reduced) {
        triggerTreeSway(0.75, idx % 2 === 0 ? -1 : 1);
        spawnRing(pt.x, pt.y, 108, "#ffe296");
        spawnCanopyShower(pt.x, pt.y - 10, 22, 1.05, true);
        spawnBurst(pt.x, pt.y, 42);
        schedule(function () {
          if (window.__isChapterActive && !window.__isChapterActive("p11")) return;
          spawnBurst(pt.x, pt.y - 16, 20);
        }, 120);
      }
      if (typeof window.confetti === "function") {
        try {
          var rect = btn.getBoundingClientRect();
          window.confetti({
            particleCount: 22,
            spread: 56,
            origin: {
              x: Math.min(0.85, Math.max(0.15, (rect.left + rect.width / 2) / (window.innerWidth || 390))),
              y: Math.min(0.8, Math.max(0.2, (rect.top + rect.height / 2) / (window.innerHeight || 844)))
            },
            colors: ["#ff7aa8", "#ffd472", "#d6336c", "#fff0f5"]
          });
        } catch (e) {}
      }
    }

    function openGiftCard(idx) {
      if (!modal) return;
      activeGiftIdx = idx;
      var num = idx + 1;
      opened[idx] = true;
      saveOpenedState();
      if (gifts[idx]) gifts[idx].classList.add("is-opened");
      updateProgressUI();
      syncPhotoPlaceholders();

      if (modalBadge) modalBadge.textContent = "场景示例" + num + " / 0" + gifts.length;
      if (modalTitle) modalTitle.textContent = "示例标题 " + num + " 示例文字";

      photoSlots.forEach(function (slot) {
        slot.hidden = slot.getAttribute("data-gift-slot") !== String(num);
      });
      msgSlots.forEach(function (msg) {
        msg.hidden = msg.getAttribute("data-gift-msg") !== String(num);
      });

      var nextUnopened = findNextUnopened(idx);
      if (nextBtn) {
        if (nextUnopened !== -1) {
          nextBtn.textContent = "示例标题";
        } else if (!allCelebrated) {
          nextBtn.textContent = "这里是示例文字，可替";
        } else if (idx < gifts.length - 1) {
          nextBtn.textContent = "示例标题";
        } else {
          nextBtn.textContent = "示例标题";
        }
      }
      if (tapHint) {
        tapHint.textContent = (nextUnopened !== -1 || (allCelebrated && idx < gifts.length - 1))
          ? "这里是示例文字，可替换成你"
          : "这里是示例文字，可";
      }

      modal.removeAttribute("data-closing");
      modal.hidden = false;
      if (window.__setModalOpen) window.__setModalOpen(true);
      if (!modal.open) {
        if (typeof modal.showModal === "function") {
          modal.showModal();
        } else {
          modal.setAttribute("open", "");
        }
      }
      isTransitioning = false;
    }

    function hideDialogAnimated(done) {
      if (!modal || !modal.open) {
        if (modal) modal.hidden = true;
        if (window.__setModalOpen) window.__setModalOpen(false);
        if (done) done();
        return;
      }
      if (reduced) {
        modal.removeAttribute("data-closing");
        isClosingProgrammatically = true;
        if (typeof modal.close === "function") modal.close();
        else modal.removeAttribute("open");
        isClosingProgrammatically = false;
        modal.hidden = true;
        if (window.__setModalOpen) window.__setModalOpen(false);
        if (done) done();
        return;
      }
      if (supportsTopLayerExit()) {
        isClosingProgrammatically = true;
        modal.close();
        isClosingProgrammatically = false;
        if (window.__setModalOpen) window.__setModalOpen(false);
        var settled = false;
        var finish = function () {
          if (settled) return;
          settled = true;
          if (!modal.open) modal.hidden = true;
          if (done) done();
        };
        try {
          var anims = typeof modal.getAnimations === "function" ? modal.getAnimations({ subtree: true }) : [];
          if (anims.length > 0) {
            Promise.allSettled(anims.map(function (a) { return a.finished; })).then(finish);
            schedule(finish, 320);
          } else {
            schedule(finish, 260);
          }
        } catch (e) {
          schedule(finish, 260);
        }
        return;
      }
      /* Fallback for Safari / Firefox without overlay/display exit transition */
      modal.setAttribute("data-closing", "");
      var finished = false;
      var finishFallback = function () {
        if (finished) return;
        finished = true;
        if (!modal.hasAttribute("data-closing")) return;
        modal.removeAttribute("data-closing");
        if (modal.open) {
          isClosingProgrammatically = true;
          if (typeof modal.close === "function") modal.close();
          else modal.removeAttribute("open");
          isClosingProgrammatically = false;
        }
        modal.hidden = true;
        if (window.__setModalOpen) window.__setModalOpen(false);
        if (done) done();
      };
      try {
        var anims2 = typeof modal.getAnimations === "function" ? modal.getAnimations({ subtree: true }) : [];
        if (anims2.length > 0) {
          Promise.allSettled(anims2.map(function (a) { return a.finished; })).then(finishFallback);
          schedule(finishFallback, 320);
        } else {
          schedule(finishFallback, 240);
        }
      } catch (e) {
        schedule(finishFallback, 240);
      }
    }

    function returnToPanorama(checkCelebrate) {
      isTransitioning = true;
      gifts.forEach(function (g) { g.classList.remove("p11-opening"); });
      activeGiftIdx = -1;
      animateCameraDirect({ x: 0, y: 0, scale: 1 }, reduced ? 0 : 720, null, function () {
        isTransitioning = false;
        section.classList.remove("p11-zoomed");
        if (checkCelebrate && countOpened() === gifts.length && !allCelebrated) {
          triggerAllOpenedCelebration();
        }
      });
    }

    function closeGiftCard(pullBackCamera) {
      if (!modal || !modal.open) return;
      hideDialogAnimated(function () {
        if (pullBackCamera) returnToPanorama(true);
      });
    }

    /* ---- Focus Any Gift (from panorama or jumping between gifts) ---- */
    function focusGiftFromTree(idx) {
      if(document.getElementById("orchard")){skipEntrance();openGiftCard(idx);return}
      if (idx < 0 || idx >= gifts.length) return;
      if (isIntroPlaying) skipEntrance();
      isTransitioning = true;
      section.classList.add("p11-zoomed");
      parallax.tx = 0;
      parallax.ty = 0;
      var target = getGiftCameraTarget(idx);
      var fromZoomed = cam.scale > 1.15;
      var popped = false;

      var runMotion = fromZoomed ? animateCameraSwoop : animateCameraDirect;
      var dur = reduced ? 0 : (fromZoomed ? 1150 : 740);
      var popAt = fromZoomed ? 0.78 : 0.62;

      runMotion(target, dur, function (u) {
        if (!popped && u >= popAt) {
          popped = true;
          popGiftBox(idx);
        }
      }, function () {
        if (!popped) {
          popped = true;
          popGiftBox(idx);
        }
        schedule(function () {
          if (gifts[idx]) gifts[idx].classList.remove("p11-opening");
          openGiftCard(idx);
        }, reduced ? 0 : 210);
      });
    }

    /* ---- Seamless "Next Gift" Transition (Card close -> Pull back to whole tree -> Zoom next unopened -> Open) ---- */
    function advanceToNextGift() {
      if (isTransitioning || activeGiftIdx < 0) return;
      isTransitioning = true;

      var nextIdx = findNextUnopened(activeGiftIdx);
      if (nextIdx === -1 && allCelebrated && activeGiftIdx < gifts.length - 1) {
        nextIdx = activeGiftIdx + 1;
      }

      if (nextIdx === -1) {
        /* All opened: close card -> glide back to panoramic view -> celebrate! */
        hideDialogAnimated(function () {
          returnToPanorama(true);
        });
        return;
      }

      if(window.flyGift){
        hideDialogAnimated(function(){isTransitioning=false;window.flyGift(nextIdx)});
        return;
      }
      /* Close current card, then start ONE continuous camera swoop through panoramic tree to nextIdx */
      var target = getGiftCameraTarget(nextIdx);
      var popped = false;
      var swoopStarted = false;

      var startSwoop = function () {
        if (swoopStarted) return;
        swoopStarted = true;
        gifts.forEach(function (g) { g.classList.remove("p11-opening"); });
        animateCameraSwoop(target, reduced ? 0 : 1240, function (u) {
          if (!popped && u >= 0.80) {
            popped = true;
            popGiftBox(nextIdx);
          }
        }, function () {
          if (!popped) {
            popped = true;
            popGiftBox(nextIdx);
          }
          schedule(function () {
            if (gifts[nextIdx]) gifts[nextIdx].classList.remove("p11-opening");
            openGiftCard(nextIdx);
          }, reduced ? 0 : 200);
        });
      };

      /* Overlap camera start slightly as card finishes receding so there is zero pause/cut */
      if (!reduced) schedule(startSwoop, 140);
      hideDialogAnimated(function () {
        if (!swoopStarted) startSwoop();
      });
    }

    /* ---- Event Listeners ---- */
    gifts.forEach(function (btn, idx) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        if (modal && modal.open) {
          hideDialogAnimated(function () { focusGiftFromTree(idx); });
        } else {
          focusGiftFromTree(idx);
        }
      });
    });

    charms.forEach(function (ch) {
      ch.addEventListener("click", function (e) {
        e.stopPropagation();
        var ci = parseInt(ch.getAttribute("data-charm"), 10);
        if (!isNaN(ci) && gifts[ci]) {
          if (modal && modal.open) {
            hideDialogAnimated(function () { focusGiftFromTree(ci); });
          } else {
            focusGiftFromTree(ci);
          }
        }
      });
    });

    if (replayBtn) {
      replayBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        playChime(659.25);
        if (modal && modal.open) {
          closeGiftCard(false);
        }
        playEntrance(true);
      });
    }

    if (modalX) {
      modalX.addEventListener("click", function (e) {
        e.stopPropagation();
        closeGiftCard(true);
      });
    }

    if (tapZone) {
      tapZone.addEventListener("click", function (e) {
        e.stopPropagation();
        advanceToNextGift();
      });
    }

    if (modal) {
      /* Intercept native Esc / light-dismiss cancel so exit animates & camera returns to panorama */
      modal.addEventListener("cancel", function (e) {
        e.preventDefault();
        closeGiftCard(true);
      });
      modal.addEventListener("close", function () {
        modal.returnValue = "";
        if (window.__setModalOpen) window.__setModalOpen(false);
        if (!isClosingProgrammatically) {
          schedule(function () {
            if (!modal.open) modal.hidden = true;
          }, supportsTopLayerExit() ? 260 : 0);
          if (activeGiftIdx >= 0 && !isTransitioning) {
            returnToPanorama(true);
          }
        }
      });
    }

    /* ---- Tap Anywhere to Skip Intro (capture phase, excluding replay button) ---- */
    section.addEventListener("click", function (e) {
      if (!isIntroPlaying) return;
      if (e.target && e.target.closest && e.target.closest("#p11Replay, .p11-gift, [data-charm]")) return;
      e.stopPropagation();
      e.preventDefault();
      skipEntrance();
    }, true);

    /* ---- Tree Tap (canopy / trunk) & Pointermove Depth Parallax ---- */
    var vpTapDown = { x: 0, y: 0, active: false };

    viewport.addEventListener("pointerdown", function (e) {
      if (e.target && e.target.closest && e.target.closest(".p11-gift, button, dialog")) {
        vpTapDown.active = false;
        return;
      }
      vpTapDown.active = true;
      vpTapDown.x = e.clientX;
      vpTapDown.y = e.clientY;
    }, { passive: true });

    viewport.addEventListener("pointermove", function (e) {
      if (reduced || isIntroPlaying || cam.scale > 1.05 || (modal && modal.open)) return;
      var vr = viewport.getBoundingClientRect();
      if (!vr.width || !vr.height) return;
      var nx = ((e.clientX - vr.left) / vr.width) * 2 - 1;
      var ny = ((e.clientY - vr.top) / vr.height) * 2 - 1;
      parallax.tx = Math.max(-1, Math.min(1, nx));
      parallax.ty = Math.max(-1, Math.min(1, ny));
    }, { passive: true });

    viewport.addEventListener("pointerleave", function () {
      parallax.tx = 0;
      parallax.ty = 0;
    }, { passive: true });

    viewport.addEventListener("pointercancel", function () {
      vpTapDown.active = false;
      parallax.tx = 0;
      parallax.ty = 0;
    }, { passive: true });

    viewport.addEventListener("pointerup", function (e) {
      if (e.pointerType === "touch") {
        parallax.tx = 0;
        parallax.ty = 0;
      }
    }, { passive: true });

    viewport.addEventListener("click", function (e) {
      if (isIntroPlaying || isTransitioning || (modal && modal.open)) return;
      if (e.target && e.target.closest && e.target.closest(".p11-gift, button, dialog")) return;
      if (vpTapDown.active) {
        var dx = e.clientX - vpTapDown.x;
        var dy = e.clientY - vpTapDown.y;
        vpTapDown.active = false;
        if (dx * dx + dy * dy > 256) return;
      }
      e.stopPropagation();
      triggerTreeTap(e.clientX, e.clientY);
    });

    section.addEventListener("click", function (e) {
      if (e.target && e.target.closest && e.target.closest("button, dialog, #giftViewport")) return;
      if (reduced || isIntroPlaying) return;
      var sr = section.getBoundingClientRect();
      spawnCanopyShower(e.clientX - sr.left, e.clientY - sr.top, 8, 0.7, false);
    });

    window.__giftTree = {
      openGift: function (n) { focusGiftFromTree(Math.max(0, Math.min(gifts.length - 1, n - 1))); },
      nextGift: advanceToNextGift,
      closeGift: function () { closeGiftCard(true); },
      replay: function () { playEntrance(true); },
      skipIntro: skipEntrance,
      tapTree: function () {
        var vr = viewport.getBoundingClientRect();
        triggerTreeTap(vr.left + vr.width * 0.5, vr.top + vr.height * 0.45);
      },
      getState: function () {
        return {
          openedCount: countOpened(),
          opened: Object.keys(opened).map(Number),
          activeGiftIdx: activeGiftIdx,
          allCelebrated: allCelebrated,
          hasEnteredOnce: hasEnteredOnce,
          isIntroPlaying: isIntroPlaying,
          treeTapTotal: treeTapTotal,
          tapCombo: tapCombo,
          cam: { x: cam.x, y: cam.y, scale: cam.scale },
          modalOpen: Boolean(modal && modal.open)
        };
      }
    };

    loadOpenedState();
    gifts.forEach(function (btn, idx) {
      btn.classList.toggle("is-opened", !!opened[idx]);
    });
    if (countOpened() === gifts.length) {
      allCelebrated = true;
      section.classList.add("all-opened");
      if (celebrateBanner) celebrateBanner.hidden = false;
      setTreeCue(TREE_CUE_ALL_OPENED, 0);
    }
    updateProgressUI();

    if (window.__registerChapter) {
      window.__registerChapter("p11", {
        enter: function () { playEntrance(false); },
        leave: function () {
          stopLoop();
          cam.x = 0; cam.y = 0; cam.scale = 1;
          applyCamera();
          activeGiftIdx = -1;
          if (modal) {
            modal.removeAttribute("data-closing");
            isClosingProgrammatically = true;
            if (modal.open && typeof modal.close === "function") modal.close();
            isClosingProgrammatically = false;
            modal.hidden = true;
          }
          if (window.__setModalOpen) window.__setModalOpen(false);
        },
        resize: resizeCanvas
      });
    }
  } catch (e) {}
})();
