
  
  (function () {
    try {
    var section = document.getElementById('p03');
    if (!section) return;
    var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    section.classList.add('is-visible');

    var fxBox = document.getElementById('p03-hearts');
    var confettiCanvas = document.getElementById('p03-confetti');
    var confettiRaf = 0;
    var confettiTimer = 0;
    var activeParts = [];

    function syncLayers() {
      var st = section.scrollTop + 'px';
      if (confettiCanvas) confettiCanvas.style.top = st;
      if (fxBox) fxBox.style.top = st;
    }
    section.addEventListener('scroll', syncLayers, { passive: true });

    function stopConfetti() {
      if (confettiRaf) { cancelAnimationFrame(confettiRaf); confettiRaf = 0; }
      if (confettiTimer) { clearTimeout(confettiTimer); confettiTimer = 0; }
      activeParts = [];
      if (confettiCanvas) {
        var ctx = confettiCanvas.getContext('2d');
        if (window.__clearAndShrinkCanvas) window.__clearAndShrinkCanvas(confettiCanvas, ctx);
        else if (ctx) ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
      }
    }

    function ensureCanvas() {
      if (!confettiCanvas) return null;
      syncLayers();
      var r = section.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.max(1, Math.floor(r.width));
      var h = Math.max(1, Math.floor(r.height));
      if (confettiCanvas.width !== Math.floor(w * dpr) || confettiCanvas.height !== Math.floor(h * dpr)) {
        confettiCanvas.width = Math.floor(w * dpr);
        confettiCanvas.height = Math.floor(h * dpr);
      }
      var ctx = confettiCanvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { ctx: ctx, w: w, h: h };
    }

    /* Multi-species particle renderer for 5 distinct eggs: ribbon / star / lantern / heart / gift */
    function drawStar(ctx, r) {
      ctx.beginPath();
      for (var i = 0; i < 8; i++) {
        var ang = (i * Math.PI) / 4;
        var rad = i % 2 === 0 ? r : r * 0.4;
        if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      ctx.closePath();
      ctx.fill();
    }
    function drawHeart(ctx, r) {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.85);
      ctx.bezierCurveTo(-r * 1.35, 0, -r * 0.7, -r * 1.15, 0, -r * 0.25);
      ctx.bezierCurveTo(r * 0.7, -r * 1.15, r * 1.35, 0, 0, r * 0.85);
      ctx.closePath();
      ctx.fill();
    }
    function drawLantern(ctx, r) {
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(-r * 0.65, -r * 0.85, r * 1.3, r * 1.65, r * 0.45) : ctx.rect(-r * 0.65, -r * 0.85, r * 1.3, r * 1.65);
      ctx.fill();
      ctx.fillStyle = '#fff9df';
      ctx.beginPath();
      ctx.arc(0, r * 0.25, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
    function drawGift(ctx, r) {
      ctx.fillRect(-r * 0.7, -r * 0.55, r * 1.4, r * 1.2);
      ctx.fillStyle = '#fff5d6';
      ctx.fillRect(-r * 0.16, -r * 0.55, r * 0.32, r * 1.2);
      ctx.fillRect(-r * 0.7, -r * 0.12, r * 1.4, r * 0.28);
    }

    function runParticleLoop() {
      if (confettiRaf) return;
      function tick() {
        confettiRaf = 0;
        if (!confettiCanvas || (window.__isChapterActive && !window.__isChapterActive('p03'))) {
          stopConfetti();
          return;
        }
        var info = ensureCanvas();
        if (!info) return;
        var ctx = info.ctx;
        ctx.clearRect(0, 0, info.w, info.h);
        for (var i = activeParts.length - 1; i >= 0; i--) {
          var p = activeParts[i];
          p.age++;
          if (p.age >= p.maxAge) { activeParts.splice(i, 1); continue; }
          p.x += p.vx;
          p.y += p.vy;
          p.vy += p.g;
          p.vx *= 0.985;
          p.rot += p.vr;
          var alpha = 1 - Math.pow(p.age / p.maxAge, 1.8);
          ctx.save();
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.c;
          if (p.kind === 'ribbon') {
            ctx.fillRect(-p.s * 1.3, -p.s * 0.38, p.s * 2.6, p.s * 0.76);
          } else if (p.kind === 'star') {
            drawStar(ctx, p.s);
          } else if (p.kind === 'lantern') {
            drawLantern(ctx, p.s);
          } else if (p.kind === 'heart') {
            drawHeart(ctx, p.s);
          } else if (p.kind === 'gift') {
            drawGift(ctx, p.s);
          }
          ctx.restore();
        }
        if (activeParts.length > 0) {
          confettiRaf = requestAnimationFrame(tick);
        } else {
          ctx.clearRect(0, 0, info.w, info.h);
        }
      }
      confettiRaf = requestAnimationFrame(tick);
    }

    function spawnSurpriseBurst(x, y, kind, count) {
      if (reduced || !confettiCanvas || (window.__isChapterActive && !window.__isChapterActive('p03'))) return;
      ensureCanvas();
      var palettes = {
        ribbon:  ['#d6336c', '#f5c86c', '#ff8fab', '#3b5f9e', '#f7b2c4'],
        star:    ['#f5c86c', '#ffe299', '#e75480', '#d9a441'],
        lantern: ['#f5b95b', '#ffd98e', '#f29c6b', '#e75480'],
        heart:   ['#d6336c', '#ff7aa8', '#f288a8', '#c9366a'],
        gift:    ['#d6336c', '#e6be5c', '#3b5f9e', '#ff8fab']
      };
      var cols = palettes[kind] || palettes.ribbon;
      var n = count || 26;
      for (var i = 0; i < n; i++) {
        var ang = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.35;
        var spd = kind === 'lantern' ? (0.8 + Math.random() * 1.6) : (2.2 + Math.random() * 4.4);
        activeParts.push({
          kind: kind,
          x: x,
          y: y,
          vx: Math.cos(ang) * spd,
          vy: kind === 'lantern' ? (-1.4 - Math.random() * 1.8) : (Math.sin(ang) * spd - 2.6),
          g: kind === 'lantern' ? -0.012 : 0.12,
          s: kind === 'lantern' ? (6.5 + Math.random() * 3.5) : (kind === 'gift' ? 6.5 + Math.random() * 2.5 : 4.5 + Math.random() * 4),
          rot: kind === 'lantern' ? (Math.random() - 0.5) * 0.2 : Math.random() * Math.PI * 2,
          vr: kind === 'lantern' ? (Math.random() - 0.5) * 0.01 : (Math.random() - 0.5) * 0.16,
          c: cols[i % cols.length],
          age: 0,
          maxAge: kind === 'lantern' ? 92 : 68
        });
      }
      if (activeParts.length > 220) activeParts.splice(0, activeParts.length - 220);
      runParticleLoop();
    }

    function spawnGlowRing(x, y, color) {
      if (reduced || !fxBox) return;
      var ring = document.createElement('span');
      ring.className = 'p03-burst-ring';
      ring.style.left = x + 'px';
      ring.style.top = y + 'px';
      if (color) ring.style.borderColor = color;
      fxBox.appendChild(ring);
      setTimeout(function () { ring.remove(); }, 680);
    }

    /* Route travel animation + Fujian -> Henan map airplane animation */
    var travelBtn = document.getElementById('p03-travel');
    var flightSvgs = Array.prototype.slice.call(section.querySelectorAll('.p03-flight-svg'));
    var flightMaps = flightSvgs.map(function (svg) {
      var trail = svg.querySelector('.p03-fl-trail');
      var trailGlow = svg.querySelector('.p03-fl-trail-glow');
      var len = 460;
      try { if (trail && typeof trail.getTotalLength === 'function') len = trail.getTotalLength() || 460; } catch (e) {}
      if (trail) { trail.style.strokeDasharray = String(len); trail.style.strokeDashoffset = String(len); }
      if (trailGlow) { trailGlow.style.strokeDasharray = String(len); trailGlow.style.strokeDashoffset = String(len); }
      return {
        svg: svg,
        dep: svg.querySelector('.p03-fl-dep'),
        trail: trail,
        trailGlow: trailGlow,
        plane: svg.querySelector('.p03-fl-plane'),
        arrive: svg.querySelector('.p03-fl-arrive'),
        arrRing1: svg.querySelector('.p03-fl-arr-ring1'),
        arrRing2: svg.querySelector('.p03-fl-arr-ring2'),
        arrStar: svg.querySelector('.p03-fl-arr-star'),
        sparks: Array.prototype.slice.call(svg.querySelectorAll('.p03-fl-spark')),
        len: len
      };
    });

    /* Quadratic Bezier: Fujian (794,510) -> control (818,298) -> Henan Kaifeng (622,154) */
    var FP0 = { x: 794, y: 510 }, FP1 = { x: 818, y: 298 }, FP2 = { x: 622, y: 154 };
    function evalFlightBezier(t) {
      var mt = 1 - t;
      var x = mt * mt * FP0.x + 2 * mt * t * FP1.x + t * t * FP2.x;
      var y = mt * mt * FP0.y + 2 * mt * t * FP1.y + t * t * FP2.y;
      var dx = 2 * mt * (FP1.x - FP0.x) + 2 * t * (FP2.x - FP1.x);
      var dy = 2 * mt * (FP1.y - FP0.y) + 2 * t * (FP2.y - FP1.y);
      var deg = Math.atan2(dy, dx) * (180 / Math.PI);
      return { x: x, y: y, deg: deg };
    }
    function easeInOutCubic(x) {
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    }

    var FLIGHT_CYCLE_MS = 5400;
    var FLIGHT_MOVE_MS = 3200;
    var FLIGHT_BLOOM_MS = 1600;
    var flightRaf = 0;
    var flightStartMs = 0;

    function renderFlightFrame(elapsedMs) {
      if (!flightMaps.length) return;
      var cyc = ((elapsedMs % FLIGHT_CYCLE_MS) + FLIGHT_CYCLE_MS) % FLIGHT_CYCLE_MS;
      var isFlying = cyc <= FLIGHT_MOVE_MS;
      var rawT = isFlying ? (cyc / FLIGHT_MOVE_MS) : 1;
      var t = easeInOutCubic(Math.min(1, Math.max(0, rawT)));
      var pos = evalFlightBezier(t);
      var bloomElapsed = cyc - FLIGHT_MOVE_MS;
      var isBlooming = bloomElapsed > 0 && bloomElapsed <= FLIGHT_BLOOM_MS;
      var bloomT = isBlooming ? (bloomElapsed / FLIGHT_BLOOM_MS) : 0;
      var fadeOut = cyc > (FLIGHT_MOVE_MS + FLIGHT_BLOOM_MS)
        ? Math.max(0, 1 - (cyc - FLIGHT_MOVE_MS - FLIGHT_BLOOM_MS) / (FLIGHT_CYCLE_MS - FLIGHT_MOVE_MS - FLIGHT_BLOOM_MS))
        : 1;

      var planeAlpha = isFlying
        ? (rawT < 0.08 ? rawT / 0.08 : (rawT > 0.92 ? (1 - rawT) / 0.08 : 1))
        : 0;
      var planeScale = 0.96 + 0.36 * Math.sin(t * Math.PI);
      var trailAlpha = isFlying ? 0.94 : (isBlooming ? (1 - bloomT * 0.72) : fadeOut * 0.28);

      for (var m = 0; m < flightMaps.length; m++) {
        var fm = flightMaps[m];
        var dashOff = fm.len * (1 - t);
        if (fm.trail) {
          fm.trail.style.strokeDashoffset = dashOff.toFixed(1);
          fm.trail.setAttribute('opacity', trailAlpha.toFixed(3));
        }
        if (fm.trailGlow) {
          fm.trailGlow.style.strokeDashoffset = dashOff.toFixed(1);
          fm.trailGlow.setAttribute('opacity', (trailAlpha * 0.85).toFixed(3));
        }
        if (fm.dep) {
          if (isFlying && rawT < 0.28) {
            var dtDep = rawT / 0.28;
            fm.dep.setAttribute('r', (10 + dtDep * 36).toFixed(1));
            fm.dep.setAttribute('opacity', ((1 - dtDep) * 0.9).toFixed(3));
          } else {
            fm.dep.setAttribute('opacity', '0');
          }
        }
        if (fm.plane) {
          fm.plane.setAttribute('transform', 'translate(' + pos.x.toFixed(1) + ' ' + pos.y.toFixed(1) + ') rotate(' + pos.deg.toFixed(1) + ') scale(' + planeScale.toFixed(3) + ')');
          fm.plane.setAttribute('opacity', planeAlpha.toFixed(3));
        }
        for (var s = 0; s < fm.sparks.length; s++) {
          var sp = fm.sparks[s];
          var lag = (s + 1) * 0.036;
          var st = t - lag;
          if (isFlying && st > 0.01 && st < 0.99) {
            var spPos = evalFlightBezier(st);
            var spA = Math.min(1, planeAlpha) * (1 - s * 0.2) * (0.65 + 0.35 * Math.sin(elapsedMs * 0.015 + s * 1.7));
            sp.setAttribute('cx', spPos.x.toFixed(1));
            sp.setAttribute('cy', spPos.y.toFixed(1));
            sp.setAttribute('opacity', spA.toFixed(3));
          } else {
            sp.setAttribute('opacity', '0');
          }
        }
        if (fm.arrive) {
          if (isBlooming) {
            var bEase = 1 - Math.pow(1 - bloomT, 3);
            var bFade = bloomT < 0.2 ? (bloomT / 0.2) : Math.max(0, 1 - (bloomT - 0.2) / 0.8);
            fm.arrive.setAttribute('opacity', bFade.toFixed(3));
            if (fm.arrRing1) fm.arrRing1.setAttribute('r', (12 + bEase * 44).toFixed(1));
            if (fm.arrRing2) fm.arrRing2.setAttribute('r', (18 + bEase * 68).toFixed(1));
            if (fm.arrStar) {
              var starSc = 0.55 + Math.sin(Math.min(1, bloomT * 1.4) * Math.PI) * 0.85;
              fm.arrStar.setAttribute('transform', 'rotate(' + (bloomT * 52).toFixed(1) + ') scale(' + starSc.toFixed(3) + ')');
            }
          } else {
            fm.arrive.setAttribute('opacity', '0');
          }
        }
      }
    }

    function renderFlightStaticReduced() {
      var mid = evalFlightBezier(0.56);
      for (var m = 0; m < flightMaps.length; m++) {
        var fm = flightMaps[m];
        if (fm.trail) { fm.trail.style.strokeDashoffset = '0'; fm.trail.setAttribute('opacity', '0.78'); }
        if (fm.trailGlow) { fm.trailGlow.style.strokeDashoffset = '0'; fm.trailGlow.setAttribute('opacity', '0.45'); }
        if (fm.plane) {
          fm.plane.setAttribute('transform', 'translate(' + mid.x.toFixed(1) + ' ' + mid.y.toFixed(1) + ') rotate(' + mid.deg.toFixed(1) + ') scale(1.0)');
          fm.plane.setAttribute('opacity', '1');
        }
        if (fm.arrive) {
          fm.arrive.setAttribute('opacity', '0.85');
          if (fm.arrRing1) fm.arrRing1.setAttribute('r', '26');
          if (fm.arrRing2) fm.arrRing2.setAttribute('r', '38');
        }
      }
    }

    function stopFlightAnim() {
      if (flightRaf) { cancelAnimationFrame(flightRaf); flightRaf = 0; }
    }
    function startFlightAnim(resetPhase) {
      if (!flightMaps.length) return;
      if (reduced) { renderFlightStaticReduced(); return; }
      if (resetPhase || !flightStartMs) flightStartMs = performance.now();
      if (flightRaf) return;
      function tick(now) {
        flightRaf = 0;
        if (window.__isChapterActive && !window.__isChapterActive('p03')) return;
        renderFlightFrame(now - flightStartMs);
        flightRaf = requestAnimationFrame(tick);
      }
      renderFlightFrame(performance.now() - flightStartMs);
      flightRaf = requestAnimationFrame(tick);
    }

    function doTravel() {
      section.classList.remove('is-travelled');
      void section.offsetWidth;
      section.classList.add('is-travelled');
      startFlightAnim(true);
      var r = section.getBoundingClientRect();
      if (confettiTimer) clearTimeout(confettiTimer);
      confettiTimer = setTimeout(function () {
        confettiTimer = 0;
        spawnSurpriseBurst(r.width * 0.5, r.height * 0.28, 'ribbon', 34);
      }, reduced ? 0 : 900);
    }
    if (travelBtn) travelBtn.addEventListener('click', doTravel);

    /* Title gentle bounce */
    var titleEl = document.getElementById('p03-title');
    if (titleEl) titleEl.addEventListener('click', function () {
      titleEl.classList.remove('is-wiggling');
      void titleEl.offsetWidth;
      titleEl.classList.add('is-wiggling');
      var r = titleEl.getBoundingClientRect(), s = section.getBoundingClientRect();
      spawnSurpriseBurst(r.left - s.left + r.width / 2, r.top - s.top + 12, 'star', 14);
    });

    /* Native <dialog id="p03FlipModal"> with 3D flippable Map <-> Ticket card */
    var modal = document.getElementById('p03FlipModal');
    var modalCard = document.getElementById('p03ModalCard');
    var modalFlipBtn = document.getElementById('p03ModalFlipBtn');
    var modalCloseTop = document.getElementById('p03ModalCloseTop');
    var modalCloseBtn = document.getElementById('p03ModalCloseBtn');
    var modalMapImg = document.getElementById('p03ModalMapImg');
    var modalTicketImg = document.getElementById('p03ModalTicketImg');
    var ticketTop = document.getElementById('p03-ticket');
    var modalOpenBtn = document.getElementById('p03-modal-open-btn');

    function hydrateModalMedia() {
      if (modalMapImg && !modalMapImg.getAttribute('src')) {
        var mSrc = (window.__resolvePhoto && window.__resolvePhoto('map-kaifeng-fujian')) || 'photos/map-kaifeng-fujian.jpg';
        modalMapImg.src = mSrc;
      }
      if (modalTicketImg && !modalTicketImg.getAttribute('src')) {
        var tSrc = (window.__resolvePhoto && window.__resolvePhoto('ticket-kaifeng-fuqing')) || 'photos/ticket-kaifeng-fuqing.jpg';
        modalTicketImg.src = tSrc;
      }
    }

    function syncModalFlipUI() {
      if (!modalCard) return;
      var flipped = modalCard.classList.contains('is-flipped');
      modalCard.setAttribute('aria-pressed', String(flipped));
      if (modalFlipBtn) {
        modalFlipBtn.textContent = flipped ? '场景示例' : '占位标题';
      }
    }

    function toggleModalFlip() {
      if (!modalCard) return;
      modalCard.classList.toggle('is-flipped');
      syncModalFlipUI();
    }

    function openFlipModal() {
      if (!modal) return;
      hydrateModalMedia();
      if (modalCard) modalCard.classList.remove('is-flipped');
      syncModalFlipUI();
      if (window.__setModalOpen) window.__setModalOpen(true);
      if (typeof modal.showModal === 'function') {
        if (!modal.open) modal.showModal();
      } else {
        modal.setAttribute('open', '');
      }
    }

    function closeFlipModal() {
      if (!modal) return;
      if (typeof modal.close === 'function' && modal.open) modal.close();
      else modal.removeAttribute('open');
      if (window.__setModalOpen) window.__setModalOpen(false);
    }

    if (ticketTop) {
      ticketTop.addEventListener('click', function () {
        doTravel();
        openFlipModal();
      });
    }
    if (modalOpenBtn) modalOpenBtn.addEventListener('click', openFlipModal);
    if (modalFlipBtn) modalFlipBtn.addEventListener('click', toggleModalFlip);
    if (modalCard) {
      modalCard.addEventListener('click', toggleModalFlip);
      modalCard.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleModalFlip(); }
      });
    }
    if (modalCloseTop) modalCloseTop.addEventListener('click', closeFlipModal);
    if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeFlipModal);
    if (modal) {
      modal.addEventListener('close', function () {
        if (window.__setModalOpen) window.__setModalOpen(false);
      });
      /* Fallback light-dismiss for browsers without closedby="any" */
      if (!('closedBy' in HTMLDialogElement.prototype)) {
        var pressedOutside = false;
        function isOutsideDialog(ev) {
          var r = modal.getBoundingClientRect();
          return ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom;
        }
        modal.addEventListener('pointerdown', function (ev) { pressedOutside = isOutsideDialog(ev); });
        modal.addEventListener('pointerup', function (ev) { if (pressedOutside && isOutsideDialog(ev)) closeFlipModal(); });
      }
    }

    /* Inline Postcard Flip */
    var flip = document.getElementById('p03-flip');
    function toggleFlip() { if (flip) flip.classList.toggle('is-flipped'); }
    if (flip) {
      var sx = 0, sy = 0, dragging = false, held = false;
      flip.addEventListener('pointerdown', function (e) { held=true;flip.setPointerCapture(e.pointerId); sx = e.clientX; sy = e.clientY; dragging = false; });
      flip.addEventListener('pointermove', function (e) {
        if(!held)return;
        if (Math.abs(e.clientX - sx) > 6 || Math.abs(e.clientY - sy) > 6) dragging = true;
        if (dragging && !reduced && window.matchMedia('(pointer: fine)').matches) {
          flip.style.transition = 'none';
          flip.style.transform = 'rotateY(' + ((e.clientX - sx) * 0.18) + 'deg)';
        }
      });
      flip.addEventListener('pointerup', function () {
        held=false;
        flip.style.transition = '';
        flip.style.transform = '';
      });
      flip.addEventListener('click',function(e){
        if(!e.detail||!dragging)toggleFlip();
      });
      flip.addEventListener('pointercancel', function () {
        held=false;
        flip.style.transition = '';
        flip.style.transform = '';
      });
      flip.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleFlip(); } });
    }

    /* Twin-City Milestones (replaces empty counter with narrative progression) */
    var heartBtn = document.getElementById('p03-heart-btn');
    var heartCount = document.getElementById('p03-heart-count');
    var milestoneEl = document.getElementById('p03MilestoneLine');
    var milestones = [
      '这里是示例文字，可替换成你自己的内容。',
      '这里是示例文字，可替换成你自己的内容。',
      '这里是示例段落。把这段文字换成你想写给对方的话，可以是祝福、回忆，或任何你',
      '这里是示例段落。把这段文字换成你想写给对方的话，可以是祝福、回忆',
      '这里是示例文字，可替换成你自己的内容。'
    ];
    var mStep = 0;
    if (heartBtn) {
      heartBtn.addEventListener('click', function () {
        mStep = mStep >= milestones.length ? 1 : mStep + 1;
        if (heartCount) heartCount.textContent = String(mStep);
        if (milestoneEl) milestoneEl.textContent = milestones[mStep - 1];
        var r = heartBtn.getBoundingClientRect(), s = section.getBoundingClientRect();
        spawnSurpriseBurst(r.left - s.left + r.width / 2, r.top - s.top, mStep === 5 ? 'star' : 'heart', mStep === 5 ? 32 : 14);
      });
    }

    if (window.__registerChapter) {
      window.__registerChapter('p03', {
        enter: function () { section.classList.add('is-visible'); syncLayers(); startFlightAnim(true); },
        leave: function () { stopConfetti(); stopFlightAnim(); closeFlipModal(); }
      });
    }
    } catch (e) {}
  })();
