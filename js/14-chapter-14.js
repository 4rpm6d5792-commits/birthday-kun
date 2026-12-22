

(function () {
  "use strict";
  try {
    var section = document.getElementById('p04');
    if (!section) return;
    var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    var FRAMES = [
      { key: 'recent-pigeons', code: 'FRAME 01A', title: '示例文字', story: '这里是示例段落。把这段文字换成你想写给对方的话，可以是祝福、回忆，或任何' },
      { key: 'recent-sakura-selfie', code: 'FRAME 02A', title: '示例文字', story: '这里是示例段落。把这段文字换成你想写给对方的话，可以是祝福、回忆，或任何你想表' },
      { key: 'recent-blue-hanfu', code: 'FRAME 03A', title: '章节示例', story: '这里是示例段落。把这段文字换成你想写给对方的话，可以是祝福、回忆，或任何你想表达的内' },
      { key: 'recent-night-arch', code: 'FRAME 04A', title: '示例文字', story: '这里是示例段落。把这段文字换成你想写给对方的话，可以是祝福、回忆，或任何你' },
      { key: null, isMystery: true, code: 'FRAME 05A', title: '场景示例', story: '这里是示例段落。把这段文字换成你想写给对方的话，可以是祝福、回忆，或任' }
    ];
    var photoKeys = [];
    var photoKeyIndexByFrame = {};
    FRAMES.forEach(function (f, i) {
      if (f.key) {
        photoKeyIndexByFrame[i] = photoKeys.length;
        photoKeys.push(f.key);
      }
    });

    var stage = document.getElementById('p04FilmStage');
    var assembly = document.getElementById('p04FilmAssembly');
    var shell = document.getElementById('p04FilmShell');
    var track = document.getElementById('p04FilmTrack');
    var rail = document.getElementById('p04FilmRail');
    var origSlides = rail ? Array.prototype.slice.call(rail.querySelectorAll('.p04-frame')) : [];
    var cloneSlides = [];
    var allSlides = origSlides.slice();

    var prevBtn = document.getElementById('p04PrevBtn');
    var nextBtn = document.getElementById('p04NextBtn');
    var playToggleBtn = document.getElementById('p04PlayToggle');
    var markersWrap = document.getElementById('p04Markers');
    var replayBtn = document.getElementById('p04ReplayBtn');
    var liveStatus = document.getElementById('p04LiveStatus');
    var counterEl = document.getElementById('p04ReelCounter');
    var noteCode = document.getElementById('p04NoteCode');
    var noteSeen = document.getElementById('p04NoteSeen');
    var noteStory = document.getElementById('p04NoteStory');
    var noteBarFill = document.getElementById('p04NoteBarFill');
    var noteSlip = document.getElementById('p04NoteSlip');

    var AUTO_SPEED = 38; /* px/s rightward marquee speed (30-50px/s) */
    var UI_SYNC_INTERVAL = 120; /* ms throttle for frame counter & note sync */

    var markers = [];
    var seen = { 0: true };
    var settledIndex = 0;
    var activeMarkerIndex = 0;
    var pendingTarget = null;
    var unfurlTimer = 0;
    var rafScroll = 0;
    var settleFallbackTimer = 0;
    var allSeenCelebrated = false;

    /* Marquee state */
    var marqueeMode = !reduced && !!track && !!rail && origSlides.length >= 2;
    var viewportW = 0;
    var frameW = 180;
    var stride = 180;
    var loopWidth = FRAMES.length * stride;
    var offset = 0;
    var hasPositioned = false;

    var chapterActive = false;
    var inViewport = true;
    var userPaused = false;
    var focusPaused = false;
    var isHolding = false;
    var isDragging = false;
    var rafMarquee = 0;
    var rafMeasure = 0;
    var lastFrameTime = 0;
    var lastUiSyncAt = 0;
    var autoBlend = 0;
    var resumeAt = 0;
    var momentumV = 0;
    var jumpAnim = null;
    var suppressClickUntil = 0;

    var io = null;
    var bodyObserver = null;
    var resizeObserver = null;

    /* Duplicate slides once in marquee mode for pixel-seamless looping */
    if (marqueeMode) {
      track.classList.add('is-marquee');
      origSlides.forEach(function (slide, idx) {
        var clone = slide.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        clone.setAttribute('data-clone', 'true');
        clone.removeAttribute('role');
        clone.removeAttribute('aria-roledescription');
        clone.removeAttribute('aria-label');
        var cloneBtn = clone.querySelector('.p04-frame-photo');
        if (cloneBtn) {
          cloneBtn.setAttribute('tabindex', '-1');
          cloneBtn.setAttribute('aria-hidden', 'true');
        }
        /* Deduplicate inline SVG gradient/filter IDs inside cloned slides */
        var svgDefs = clone.querySelectorAll('svg [id]');
        if (svgDefs.length) {
          var idMap = {};
          Array.prototype.forEach.call(svgDefs, function (el) {
            var oldId = el.getAttribute('id');
            if (!oldId) return;
            var newId = oldId + '-c' + idx;
            idMap[oldId] = newId;
            el.setAttribute('id', newId);
          });
          Array.prototype.forEach.call(clone.querySelectorAll('svg *'), function (el) {
            ['fill', 'stroke', 'filter', 'clip-path', 'mask'].forEach(function (attr) {
              var val = el.getAttribute(attr);
              if (!val || val.indexOf('url(#') === -1) return;
              var updated = val.replace(/url\(#([^)]+)\)/g, function (m, ref) {
                return idMap[ref] ? 'url(#' + idMap[ref] + ')' : m;
              });
              if (updated !== val) el.setAttribute(attr, updated);
            });
          });
        }
        rail.appendChild(clone);
        cloneSlides.push(clone);
      });
      allSlides = origSlides.concat(cloneSlides);
    }

    /* Build accessible marker buttons from original slide metadata */
    if (markersWrap && origSlides.length) {
      origSlides.forEach(function (slide, idx) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'p04-marker';
        btn.setAttribute('aria-label', slide.getAttribute('data-marker-name') || ('示例标题 ' + (idx + 1) + ' 占位标题'));
        btn.setAttribute('aria-current', idx === 0 ? 'true' : 'false');
        btn.innerHTML = '<span class="p04-marker-dot" aria-hidden="true"></span>';
        btn.addEventListener('click', function () {
          goToFrame(idx, true);
        });
        markersWrap.appendChild(btn);
        markers.push(btn);
      });
    }

    function bindPhotoLoad(img, btn) {
      if (!img || !btn) return;
      if (!img.__p04LoadBound) {
        img.__p04LoadBound = true;
        img.addEventListener('load', function () {
          if (img.naturalWidth > 0) btn.classList.add('is-loaded');
        });
        img.addEventListener('error', function () {
          btn.classList.remove('is-loaded');
        });
      }
      if (img.complete && img.naturalWidth > 0) {
        btn.classList.add('is-loaded');
      } else {
        btn.classList.remove('is-loaded');
      }
    }

    function hydratePhotos() {
      allSlides.forEach(function (s) {
        var btn = s.querySelector('.p04-frame-photo');
        var img = s.querySelector('img[data-photo-key]');
        if (!img) return;
        if (window.__resolvePhoto) {
          var src = window.__resolvePhoto(img.getAttribute('data-photo-key'));
          if (src && img.getAttribute('src') !== src) img.src = src;
        }
        bindPhotoLoad(img, btn);
      });
    }

    function updateFrameUI(idx, announce) {
      idx = ((idx % FRAMES.length) + FRAMES.length) % FRAMES.length;
      activeMarkerIndex = idx;
      seen[idx] = true;
      var seenCount = Object.keys(seen).length;
      var f = FRAMES[idx];

      allSlides.forEach(function (s) {
        var fIdx = parseInt(s.getAttribute('data-frame-idx'), 10);
        s.classList.toggle('is-current', fIdx === idx);
      });
      markers.forEach(function (m, i) {
        m.setAttribute('aria-current', i === idx ? 'true' : 'false');
      });

      if (counterEl) counterEl.textContent = 'FRAME 0' + (idx + 1) + ' / 0' + FRAMES.length;
      if (noteCode) noteCode.textContent = f.code + ' · ' + f.title;
      if (noteStory) noteStory.textContent = f.story;
      if (noteBarFill) noteBarFill.style.width = ((seenCount / FRAMES.length) * 100).toFixed(1) + '%';
      if (noteSeen) {
        if (seenCount >= FRAMES.length) {
          noteSeen.textContent = '示例文字';
          if (noteSlip) noteSlip.classList.add('is-complete');
          if (!allSeenCelebrated) {
            allSeenCelebrated = true;
            if (typeof window.confetti === 'function' && !reduced) {
              try {
                window.confetti({
                  particleCount: 38,
                  spread: 70,
                  origin: { y: 0.7 },
                  colors: ['#d6336c', '#f5c86c', '#ff8fab', '#fdf2f5']
                });
              } catch (e) {}
            }
          }
        } else {
          noteSeen.textContent = '章节示例 ' + seenCount + ' / ' + FRAMES.length + ' 占位标题';
        }
      }

      if (announce && liveStatus) {
        liveStatus.textContent = '示例标题 ' + (idx + 1) + ' 示例文字 ' + FRAMES.length + ' 示例文字' + f.title;
      }
    }

    /* ================= Marquee Geometry & Rendering ================= */
    function normalizeX(val) {
      if (loopWidth <= 0) return 0;
      var r = val % loopWidth;
      if (r >= 0) r -= loopWidth;
      return r;
    }

    var MOUTH_INSET = 20; /* px tucked behind the fixed left canister mouth lip */

    function opticalCenterX() {
      var inset = viewportW > 0 ? Math.min(MOUTH_INSET, viewportW * 0.12) : 0;
      return (viewportW + inset) * 0.5;
    }

    function centerOffsetForIndex(idx) {
      return normalizeX(opticalCenterX() - (idx * stride + frameW * 0.5));
    }

    function shortestDelta(from, to) {
      if (loopWidth <= 0) return 0;
      var d = (((to - from) % loopWidth) + loopWidth) % loopWidth;
      if (d > loopWidth * 0.5) d -= loopWidth;
      return d;
    }

    function getCenteredIndex() {
      if (!marqueeMode) return getNativeNearestIndex();
      if (stride <= 0) return 0;
      var centerPos = opticalCenterX() - offset - frameW * 0.5;
      var raw = Math.round(centerPos / stride);
      return ((raw % FRAMES.length) + FRAMES.length) % FRAMES.length;
    }

    function shiftBy(dx) {
      offset = normalizeX(offset + dx);
    }

    function applyTransform() {
      if (!marqueeMode || !rail) return;
      var x = Math.round(offset * 100) / 100;
      rail.style.transform = 'translate3d(' + x + 'px, 0, 0)';
    }

    function syncStripHeight() {
      if (!assembly || !origSlides.length) return;
      var firstStrip = origSlides[0].querySelector('.p04-frame-strip');
      if (!firstStrip) return;
      var h = Math.round(firstStrip.offsetHeight || firstStrip.getBoundingClientRect().height);
      if (h > 80) {
        assembly.style.setProperty('--p04-strip-h', h + 'px');
      }
    }

    function measureMarquee(keepPhase) {
      if (!marqueeMode || !track || !rail || !origSlides.length) return false;
      var vw = track.clientWidth;
      if (vw <= 0) return false;

      var oldLoop = loopWidth;
      /* Snap frame width to exact 30px sprocket pitch so top/bottom sprocket cutouts align seamlessly across frames */
      var desiredW = vw <= 360
        ? 180
        : Math.max(180, Math.min(210, Math.round((vw * 0.42) / 30) * 30));
      track.style.setProperty('--p04-frame-w', desiredW + 'px');

      viewportW = vw;
      frameW = origSlides[0].offsetWidth || desiredW;
      var measuredStride = origSlides.length > 1 ? (origSlides[1].offsetLeft - origSlides[0].offsetLeft) : frameW;
      stride = measuredStride > 0 ? measuredStride : frameW;
      var measuredLoop = cloneSlides.length ? (cloneSlides[0].offsetLeft - origSlides[0].offsetLeft) : (FRAMES.length * stride);
      loopWidth = measuredLoop > 0 ? measuredLoop : (FRAMES.length * stride);

      syncStripHeight();

      if (!hasPositioned) {
        offset = centerOffsetForIndex(0);
        hasPositioned = true;
      } else if (keepPhase && oldLoop > 0) {
        offset = normalizeX((offset / oldLoop) * loopWidth);
      } else {
        offset = normalizeX(offset);
      }

      applyTransform();
      return true;
    }

    function syncPausedVisual() {
      var paused = userPaused || !chapterActive || document.hidden || document.body.classList.contains('modal-open');
      if (stage) stage.classList.toggle('is-paused', userPaused);
      if (playToggleBtn) {
        playToggleBtn.setAttribute('aria-label', userPaused ? '示例标题' : '章节示例');
      }
      if (track && marqueeMode) {
        track.classList.toggle('is-animating', !paused && inViewport);
      }
    }

    function canRunMarquee() {
      if (!marqueeMode || !chapterActive || !inViewport || document.hidden) return false;
      if (window.__isChapterActive && !window.__isChapterActive('p04')) return false;
      if (document.body.classList.contains('modal-open')) return false;
      return true;
    }

    function needsTick() {
      if (!canRunMarquee()) return false;
      if (jumpAnim) return true;
      if (Math.abs(momentumV) > 10) return true;
      if (!userPaused && !focusPaused && !isDragging && !isHolding) return true;
      return false;
    }

    function stopMarquee() {
      if (rafMarquee) {
        cancelAnimationFrame(rafMarquee);
        rafMarquee = 0;
      }
      if (rafMeasure) {
        cancelAnimationFrame(rafMeasure);
        rafMeasure = 0;
      }
      lastFrameTime = 0;
      jumpAnim = null;
      momentumV = 0;
      if (track) track.classList.remove('is-animating', 'is-dragging');
    }

    function ensureMarqueeRunning() {
      syncPausedVisual();
      if (!needsTick()) {
        if (rafMarquee) {
          cancelAnimationFrame(rafMarquee);
          rafMarquee = 0;
        }
        lastFrameTime = 0;
        return;
      }
      if (!rafMarquee) {
        lastFrameTime = 0;
        rafMarquee = requestAnimationFrame(tickMarquee);
      }
    }

    function syncFrameUIThrottled(now, force) {
      if (!force && now - lastUiSyncAt < UI_SYNC_INTERVAL) return;
      var near = getCenteredIndex();
      if (near !== activeMarkerIndex) {
        lastUiSyncAt = now;
        updateFrameUI(near, false);
      }
    }

    function tickMarquee(now) {
      rafMarquee = 0;
      if (!canRunMarquee()) {
        lastFrameTime = 0;
        syncPausedVisual();
        return;
      }
      if (loopWidth <= 0) {
        if (!measureMarquee(false)) return;
      }

      var dt = lastFrameTime ? Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000)) : 0.016;
      lastFrameTime = now;

      if (jumpAnim) {
        var t = Math.min(1, (now - jumpAnim.startTime) / jumpAnim.duration);
        var eased = 1 - Math.pow(1 - t, 3);
        var nextPos = jumpAnim.delta * eased;
        var jumpStep = nextPos - jumpAnim.applied;
        jumpAnim.applied = nextPos;
        shiftBy(jumpStep);
        applyTransform();
        if (t >= 1) {
          var targetIdx = jumpAnim.targetIdx;
          jumpAnim = null;
          settledIndex = targetIdx;
          updateFrameUI(targetIdx, true);
          resumeAt = now + 950;
          autoBlend = 0;
        } else {
          syncFrameUIThrottled(now, false);
        }
      } else if (!isDragging) {
        if (Math.abs(momentumV) > 10) {
          shiftBy(momentumV * dt);
          momentumV *= Math.exp(-5.0 * dt);
          /* If flicked rightward, smoothly merge into steady rightward auto-scroll without stalling */
          if (!userPaused && !focusPaused && !isHolding && momentumV > 0 && momentumV <= AUTO_SPEED) {
            momentumV = 0;
            autoBlend = 1;
            resumeAt = now;
          } else if (Math.abs(momentumV) <= 12) {
            momentumV = 0;
            resumeAt = now + 180;
            autoBlend = 0;
          }
          applyTransform();
          syncFrameUIThrottled(now, false);
        } else if (!isHolding && !userPaused && !focusPaused) {
          if (now >= resumeAt) {
            autoBlend = Math.min(1, autoBlend + dt / 0.65);
            var smoothFactor = autoBlend * (2 - autoBlend);
            shiftBy(AUTO_SPEED * smoothFactor * dt);
            applyTransform();
            syncFrameUIThrottled(now, false);
          }
        }
      }

      if (needsTick()) {
        rafMarquee = requestAnimationFrame(tickMarquee);
      } else {
        lastFrameTime = 0;
        syncPausedVisual();
      }
    }

    /* ================= Navigation Helpers ================= */
    function getNativeNearestIndex() {
      if (!track || !origSlides.length) return 0;
      var center = track.scrollLeft + track.clientWidth / 2;
      var best = 0;
      var bestDist = Infinity;
      for (var i = 0; i < origSlides.length; i++) {
        var s = origSlides[i];
        var sc = s.offsetLeft + s.offsetWidth / 2;
        var d = Math.abs(sc - center);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      }
      return best;
    }

    function goToFrame(idx, announce) {
      var targetIdx = ((idx % FRAMES.length) + FRAMES.length) % FRAMES.length;
      if (marqueeMode) {
        if (loopWidth <= 0) measureMarquee(false);
        var targetOff = centerOffsetForIndex(targetIdx);
        var delta = shortestDelta(offset, targetOff);
        momentumV = 0;
        updateFrameUI(targetIdx, false);
        if (Math.abs(delta) < 1) {
          offset = targetOff;
          applyTransform();
          settledIndex = targetIdx;
          if (announce) updateFrameUI(targetIdx, true);
          resumeAt = performance.now() + 900;
          autoBlend = 0;
          ensureMarqueeRunning();
          return;
        }
        jumpAnim = {
          delta: delta,
          applied: 0,
          startTime: performance.now(),
          duration: 420,
          targetIdx: targetIdx
        };
        ensureMarqueeRunning();
        return;
      }

      /* Reduced-motion / native scroll-snap fallback */
      if (!track || !origSlides.length) return;
      var slide = origSlides[targetIdx];
      pendingTarget = targetIdx;
      updateFrameUI(targetIdx, false);
      var targetLeft = slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2;
      track.scrollTo({ left: Math.max(0, targetLeft), behavior: 'auto' });
      pendingTarget = null;
      settledIndex = targetIdx;
      updateFrameUI(targetIdx, !!announce);
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', function () {
        var base = jumpAnim ? jumpAnim.targetIdx : (pendingTarget !== null ? pendingTarget : getCenteredIndex());
        goToFrame(base - 1, true);
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        var base = jumpAnim ? jumpAnim.targetIdx : (pendingTarget !== null ? pendingTarget : getCenteredIndex());
        goToFrame(base + 1, true);
      });
    }

    if (playToggleBtn && marqueeMode) {
      playToggleBtn.addEventListener('click', function () {
        userPaused = !userPaused;
        if (userPaused) {
          jumpAnim = null;
          momentumV = 0;
        } else {
          resumeAt = performance.now();
          autoBlend = 0;
        }
        ensureMarqueeRunning();
      });
    }

    /* ================= Pointer Drag, Wheel & Keyboard ================= */
    if (track && marqueeMode) {
      var dragPtrId = null;
      var pointerDown = false;
      var startX = 0;
      var startY = 0;
      var lastX = 0;
      var lastDragT = 0;
      var dragVelocity = 0;

      track.addEventListener('dragstart', function (e) {
        e.preventDefault();
      });

      track.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        pointerDown = true;
        isHolding = true;
        isDragging = false;
        dragPtrId = e.pointerId;
        startX = e.clientX;
        startY = e.clientY;
        lastX = e.clientX;
        lastDragT = performance.now();
        dragVelocity = 0;
        momentumV = 0;
        jumpAnim = null;
      }, { passive: true });

      track.addEventListener('pointermove', function (e) {
        if (!pointerDown || e.pointerId !== dragPtrId) return;
        var dx = e.clientX - startX;
        var dy = e.clientY - startY;

        if (!isDragging) {
          if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy) * 1.15) {
            isDragging = true;
            track.classList.add('is-dragging');
            try { track.setPointerCapture(e.pointerId); } catch (err) {}
          } else if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx) * 1.2) {
            /* Vertical scroll intent: release hold so chapter scrolls naturally */
            pointerDown = false;
            isHolding = false;
            dragPtrId = null;
            resumeAt = performance.now() + 120;
            autoBlend = 0;
            ensureMarqueeRunning();
            return;
          } else {
            return;
          }
        }

        var now = performance.now();
        var stepX = e.clientX - lastX;
        var dtMs = Math.max(1, now - lastDragT);
        var instV = (stepX / dtMs) * 1000;
        dragVelocity = dragVelocity * 0.65 + instV * 0.35;
        lastX = e.clientX;
        lastDragT = now;

        shiftBy(stepX);
        applyTransform();
        syncFrameUIThrottled(now, false);
      }, { passive: true });

      function finishDrag(e) {
        if (!pointerDown || (e && e.pointerId !== dragPtrId)) return;
        var wasDragging = isDragging;
        var capturedId = dragPtrId;
        pointerDown = false;
        isHolding = false;
        isDragging = false;
        dragPtrId = null;
        track.classList.remove('is-dragging');
        if (wasDragging) {
          try { track.releasePointerCapture(capturedId); } catch (err) {}
          var now = performance.now();
          suppressClickUntil = now + 260;
          if (Math.abs(dragVelocity) > 45) {
            momentumV = Math.max(-850, Math.min(850, dragVelocity));
          } else {
            momentumV = 0;
          }
          resumeAt = now + 220;
          autoBlend = 0;
          var near = getCenteredIndex();
          if (near !== settledIndex) {
            settledIndex = near;
            updateFrameUI(near, true);
          }
        } else {
          resumeAt = performance.now() + 180;
          autoBlend = 0;
        }
        ensureMarqueeRunning();
      }

      window.addEventListener('pointerup', finishDrag, { passive: true });
      window.addEventListener('pointercancel', finishDrag, { passive: true });

      /* Trackpad / horizontal wheel scrolling without hijacking vertical scroll */
      track.addEventListener('wheel', function (e) {
        if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 1) return;
        e.preventDefault();
        jumpAnim = null;
        momentumV = 0;
        shiftBy(-e.deltaX);
        applyTransform();
        var now = performance.now();
        syncFrameUIThrottled(now, false);
        resumeAt = now + 600;
        autoBlend = 0;
        ensureMarqueeRunning();
      }, { passive: false });

      /* Pause while keyboard focus is inside the filmstrip */
      track.addEventListener('focusin', function () {
        focusPaused = true;
        ensureMarqueeRunning();
      });
      track.addEventListener('focusout', function (e) {
        if (e.relatedTarget && track.contains(e.relatedTarget)) return;
        focusPaused = false;
        resumeAt = performance.now() + 300;
        autoBlend = 0;
        ensureMarqueeRunning();
      });

      track.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          var baseL = jumpAnim ? jumpAnim.targetIdx : getCenteredIndex();
          goToFrame(baseL - 1, true);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          var baseR = jumpAnim ? jumpAnim.targetIdx : getCenteredIndex();
          goToFrame(baseR + 1, true);
        }
      });
    } else if (track) {
      /* Reduced-motion static draggable mode (native touch scroll + desktop mouse drag) */
      var onNativeScrollSettled = function () {
        var idx = getNativeNearestIndex();
        pendingTarget = null;
        var changed = idx !== settledIndex;
        settledIndex = idx;
        updateFrameUI(idx, changed);
      };

      track.addEventListener('scroll', function () {
        if (pendingTarget === null && !rafScroll) {
          rafScroll = requestAnimationFrame(function () {
            rafScroll = 0;
            var near = getNativeNearestIndex();
            if (near !== activeMarkerIndex) updateFrameUI(near, false);
          });
        }
        if (!('onscrollend' in window)) {
          if (settleFallbackTimer) clearTimeout(settleFallbackTimer);
          settleFallbackTimer = setTimeout(onNativeScrollSettled, 130);
        }
      }, { passive: true });

      if ('onscrollend' in window) {
        track.addEventListener('scrollend', onNativeScrollSettled);
      }

      /* Desktop mouse drag fallback in static reduced-motion mode */
      var rmDown = false;
      var rmDragged = false;
      var rmStartX = 0;
      var rmStartScroll = 0;
      track.addEventListener('pointerdown', function (e) {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        rmDown = true;
        rmDragged = false;
        rmStartX = e.clientX;
        rmStartScroll = track.scrollLeft;
      }, { passive: true });
      track.addEventListener('pointermove', function (e) {
        if (!rmDown) return;
        var dx = e.clientX - rmStartX;
        if (!rmDragged && Math.abs(dx) > 6) {
          rmDragged = true;
          track.classList.add('is-dragging');
        }
        if (rmDragged) track.scrollLeft = rmStartScroll - dx;
      }, { passive: true });
      var endRmDrag = function () {
        if (!rmDown) return;
        rmDown = false;
        track.classList.remove('is-dragging');
        if (rmDragged) suppressClickUntil = performance.now() + 240;
        rmDragged = false;
      };
      window.addEventListener('pointerup', endRmDrag, { passive: true });
      window.addEventListener('pointercancel', endRmDrag, { passive: true });
    }

    /* Click any film photo (original or seamless clone) to inspect in lightbox; mystery "?" frame gently pings & focuses */
    allSlides.forEach(function (slide) {
      var btn = slide.querySelector('.p04-frame-photo');
      var frameIdx = parseInt(slide.getAttribute('data-frame-idx'), 10) || 0;
      var isMystery = slide.getAttribute('data-mystery') === 'true' || !!(FRAMES[frameIdx] && FRAMES[frameIdx].isMystery);
      if (btn) {
        btn.addEventListener('click', function (e) {
          if (performance.now() < suppressClickUntil) {
            e.preventDefault();
            return;
          }
          if (isMystery) {
            goToFrame(frameIdx, true);
            btn.classList.remove('is-ping');
            void btn.offsetWidth;
            btn.classList.add('is-ping');
            setTimeout(function () { btn.classList.remove('is-ping'); }, 620);
            return;
          }
          var lbIdx = photoKeyIndexByFrame[frameIdx];
          if (typeof lbIdx === 'number' && window.__openPhotoLightbox) {
            window.__openPhotoLightbox(photoKeys, lbIdx);
          }
        });
      }
    });

    /* Horizontal videotape / filmstrip unfurl animation */
    function playUnfurl(resetPause) {
      if (!shell) return;
      if (unfurlTimer) {
        clearTimeout(unfurlTimer);
        unfurlTimer = 0;
      }
      if (resetPause) userPaused = false;
      settledIndex = 0;
      pendingTarget = null;
      jumpAnim = null;
      momentumV = 0;

      if (marqueeMode) {
        hasPositioned = false;
        measureMarquee(false);
      } else if (track) {
        track.scrollTo({ left: 0, behavior: 'auto' });
      }
      updateFrameUI(0, false);

      if (reduced) {
        shell.classList.remove('is-unfurling');
        shell.classList.add('is-unfurled');
        return;
      }
      shell.classList.remove('is-unfurling', 'is-unfurled');
      void shell.offsetWidth;
      shell.classList.add('is-unfurling');
      resumeAt = performance.now() + 260;
      autoBlend = 0;
      ensureMarqueeRunning();
      unfurlTimer = setTimeout(function () {
        unfurlTimer = 0;
        shell.classList.remove('is-unfurling');
        shell.classList.add('is-unfurled');
      }, 1250);
    }

    if (replayBtn) {
      replayBtn.addEventListener('click', function () {
        playUnfurl(true);
      });
    }

    /* Subtle projector warm dust canvas (runs only while p04 active & motion allowed) */
    var cv = document.getElementById('fx');
    var ctx = cv ? cv.getContext('2d') : null;
    var W = 0, H = 0, rafFx = 0, running = false, motes = [];
    function sizeFx() {
      if (!cv || !ctx) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = section.clientWidth || window.innerWidth;
      H = section.clientHeight || window.innerHeight;
      cv.width = Math.floor(W * dpr);
      cv.height = Math.floor(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!motes.length) {
        var count = W < 640 ? 14 : 22;
        for (var i = 0; i < count; i++) {
          motes.push({
            x: Math.random() * W,
            y: Math.random() * H * 0.65,
            r: 1.2 + Math.random() * 2.2,
            vx: (Math.random() - 0.5) * 0.22,
            vy: 0.14 + Math.random() * 0.24,
            a: 0.18 + Math.random() * 0.34,
            c: i % 3 === 0 ? '#e6be5c' : '#eb87a8'
          });
        }
      }
    }
    function tickFx() {
      rafFx = 0;
      if (!running || !ctx || (window.__isChapterActive && !window.__isChapterActive('p04'))) return;
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < motes.length; i++) {
        var m = motes[i];
        m.x += m.vx;
        m.y += m.vy;
        if (m.y > H) { m.y = -6; m.x = Math.random() * W; }
        if (m.x < -6) m.x = W + 6;
        if (m.x > W + 6) m.x = -6;
        ctx.globalAlpha = m.a;
        ctx.fillStyle = m.c;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      rafFx = requestAnimationFrame(tickFx);
    }
    function startFx() {
      if (reduced || !ctx || running) return;
      running = true;
      sizeFx();
      rafFx = requestAnimationFrame(tickFx);
    }
    function stopFx() {
      running = false;
      if (rafFx) { cancelAnimationFrame(rafFx); rafFx = 0; }
      if (unfurlTimer) { clearTimeout(unfurlTimer); unfurlTimer = 0; }
      if (settleFallbackTimer) { clearTimeout(settleFallbackTimer); settleFallbackTimer = 0; }
      if (rafScroll) { cancelAnimationFrame(rafScroll); rafScroll = 0; }
      if (window.__clearAndShrinkCanvas) window.__clearAndShrinkCanvas(cv, ctx);
      else if (ctx) ctx.clearRect(0, 0, W, H);
    }

    function connectObservers() {
      if (!marqueeMode) return;
      if (typeof IntersectionObserver === 'function' && shell && !io) {
        io = new IntersectionObserver(function (entries) {
          if (!entries || !entries.length) return;
          inViewport = entries[0].isIntersecting;
          if (inViewport) {
            resumeAt = performance.now() + 80;
            autoBlend = 0;
            ensureMarqueeRunning();
          } else {
            stopMarquee();
            syncPausedVisual();
          }
        }, { threshold: 0.05 });
        io.observe(shell);
      }
      if (typeof MutationObserver === 'function' && !bodyObserver) {
        bodyObserver = new MutationObserver(function () {
          if (!chapterActive) return;
          if (document.body.classList.contains('modal-open')) {
            stopMarquee();
            syncPausedVisual();
          } else {
            resumeAt = performance.now() + 180;
            autoBlend = 0;
            ensureMarqueeRunning();
          }
        });
        bodyObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
      }
      if (typeof ResizeObserver === 'function' && track && !resizeObserver) {
        resizeObserver = new ResizeObserver(function () {
          if (!chapterActive) return;
          measureMarquee(true);
        });
        resizeObserver.observe(track);
      }
    }

    function disconnectObservers() {
      if (io) { try { io.disconnect(); } catch (e) {} io = null; }
      if (bodyObserver) { try { bodyObserver.disconnect(); } catch (e) {} bodyObserver = null; }
      if (resizeObserver) { try { resizeObserver.disconnect(); } catch (e) {} resizeObserver = null; }
    }

    updateFrameUI(0, false);

    if (window.__registerChapter) {
      window.__registerChapter('p04', {
        enter: function () {
          chapterActive = true;
          inViewport = true;
          hydratePhotos();
          connectObservers();
          playUnfurl(false);
          if (marqueeMode) {
            rafMeasure = requestAnimationFrame(function () {
              rafMeasure = 0;
              if (!chapterActive) return;
              measureMarquee(true);
              ensureMarqueeRunning();
            });
          } else {
            syncStripHeight();
          }
          startFx();
        },
        leave: function () {
          chapterActive = false;
          disconnectObservers();
          stopMarquee();
          stopFx();
          syncPausedVisual();
        },
        resize: function () {
          sizeFx();
          if (marqueeMode) measureMarquee(true);
          else syncStripHeight();
        }
      });
    }
  } catch (e) {}
})();
